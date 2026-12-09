import logging
import os
import random
from functools import partial
from time import monotonic

from flask import request
from flask_socketio import join_room, leave_room, emit
from logic.gridGenerator import build_ngram_model, generate_grid, seed_tiles
from round_telemetry import REQUIRED_TIDB_SETTINGS, capture_round, check_tidb_connection, save_round
from solve_baseline_rounds import solve_board, solve_completed_round
from state import member_name, rooms, set_emit_full_player_list
from twl06 import check

GRID_SIZE = 6
ROUND_SECONDS = 60
GENERATOR_VERSION = "v1"

_WORD_LIST_PATH = os.path.join(
    os.path.dirname(__file__), "..", "logic", "word-lists", "allWords.txt"
)

with open(_WORD_LIST_PATH) as f:
    _LETTER_MODEL = build_ngram_model(line.strip() for line in f)


def _load_seed_words():
    path = os.path.join(os.path.dirname(_WORD_LIST_PATH), "seedWords.txt")
    with open(path, encoding="utf-8-sig") as source:
        words = dict.fromkeys(line.strip().upper() for line in source if line.strip())
    eligible = []
    for word in words:
        # Any two eligible words must fit even if they share no tiles.
        if 0 < len(seed_tiles(word)) <= GRID_SIZE ** 2 // 2 and check(word.lower()):
            eligible.append(word)
        else:
            logging.getLogger(__name__).warning("Skipping unplayable seed word %s", word)
    return tuple(eligible)

_SEED_WORDS = _load_seed_words()

def _draw_words(room):
    deck = room.setdefault("_seed_deck", [])
    drawn = []
    for _ in range(min(2, len(_SEED_WORDS))):
        if not deck:
            deck.extend(_SEED_WORDS)
            random.shuffle(deck)
            # With an odd-sized pool the new cycle can start mid-draw.
            if deck[-1] in drawn:
                deck[0], deck[-1] = deck[-1], deck[0]
        drawn.append(deck.pop())
    return drawn


def register_socket_events(socketio):
    # A socket has one active game membership. Multiple sockets may share a player.
    bindings = {}
    missing_settings = [name for name in REQUIRED_TIDB_SETTINGS if not os.getenv(name)]
    capture_enabled = not missing_settings
    run_solver = solve_board
    if capture_enabled:
        if socketio.async_mode == "eventlet":
            from eventlet import tpool

            run_solver = partial(tpool.execute, solve_board)
        print("Baseline recording enabled. Checking TiDB connection.", flush=True)
        socketio.start_background_task(check_tidb_connection)
    else:
        print(f"Baseline recording disabled. Missing {', '.join(missing_settings)}.", flush=True)

    def bound_token(roomId, room):
        binding = bindings.get(request.sid)
        if binding and binding[0] == roomId and member_name(room, binding[1]) is not None:
            return binding[1]

    def emit_full_player_list(roomId):
        socketio.emit('update_players', {'players': rooms[roomId]["players"]}, room=roomId)

    set_emit_full_player_list(emit_full_player_list)

    def finish_round(roomId, room, deadline):
        socketio.sleep(max(0, deadline - monotonic()))
        if rooms.get(roomId) is not room or room["deadline"] != deadline:
            return

        room["in_progress"] = False
        capture = room.pop("_round_capture", None)
        scores = room["scores"].copy()
        socketio.emit('game_stopped', {'in_progress': False}, to=roomId)
        if capture is None:
            return

        try:
            save_round(capture, scores)
        except Exception:
            logging.getLogger(__name__).exception(
                "Could not save baseline round %s", capture.round_id
            )
            return

        print(f"Baseline round saved: {capture.round_id}", flush=True)
        try:
            solve_completed_round(capture.round_id, capture.board, run_solver)
        except Exception:
            logging.getLogger(__name__).exception(
                "Could not save baseline solution for round %s", capture.round_id
            )

    @socketio.on('start_game')
    def on_start_game(data=None):
        roomId = data.get('roomId') if isinstance(data, dict) else None
        if not isinstance(roomId, str) or roomId not in rooms:
            emit('error', {'message': 'Room not found'})
            return

        if bound_token(roomId, rooms[roomId]) is None:
            emit('error', {'message': 'Join the room before starting.'})
            return

        if rooms[roomId]["in_progress"]:
            emit("error", {"message": "Game already in progress"})
            return

        room = rooms[roomId]
        drawn_words = _draw_words(room)
        grid, _, _ = generate_grid(size=GRID_SIZE, models=_LETTER_MODEL,
                                   drawn_words=drawn_words)
        room["grid"] = grid
        room["round_members"] = set(room["members"])
        room["words"] = {player: [] for player in room["players"]}
        room["scores"] = {player: 0 for player in room["players"]}
        room["in_progress"] = True
        started = monotonic()
        room["deadline"] = started + ROUND_SECONDS
        if capture_enabled:
            room["_round_capture"] = capture_round(
                grid, drawn_words, GENERATOR_VERSION, started, ROUND_SECONDS, room["members"]
            )
        socketio.start_background_task(finish_round, roomId, room, room["deadline"])
        socketio.emit('game_started', {'grid': grid, 'durationSeconds': ROUND_SECONDS}, room=roomId)

    @socketio.on('join_room')
    def on_join(data=None):
        roomId = data.get('roomId') if isinstance(data, dict) else None

        if not isinstance(roomId, str) or roomId not in rooms:
            emit('error', {'message': 'Room not found'})
            return

        token = data.get('playerToken')
        player = member_name(rooms[roomId], token)
        if player is None:
            emit('error', {'message': 'Join the room before connecting.'})
            return

        previous = bindings.get(request.sid)
        if previous and previous[0] != roomId:
            leave_room(previous[0])
        join_room(roomId)
        bindings[request.sid] = (roomId, token)
        emit_full_player_list(roomId)
        emit('player_joined', {'player_name': player}, room=roomId)
        return True

    @socketio.on('leave_room')
    def on_leave(data=None):
        roomId = data.get('roomId') if isinstance(data, dict) else None
        room = rooms.get(roomId) if isinstance(roomId, str) else None
        token = bound_token(roomId, room) if room is not None else None
        if token is None:
            emit('error', {'message': 'Join the room before leaving.'})
            return

        player = room["members"].pop(token)
        room["players"].remove(player)
        capture = room.get("_round_capture")
        if capture is not None and monotonic() < room["deadline"]:
            capture.players[player].left_early = True
        for sid, binding in list(bindings.items()):
            if binding == (roomId, token):
                del bindings[sid]
                leave_room(roomId, sid=sid)

        if not room["players"]:
            del rooms[roomId]
        else:
            emit_full_player_list(roomId)

    @socketio.on("connect")
    def handle_connect():
        print("A user connected:", request.sid)

    @socketio.on("disconnect")
    def handle_disconnect(reason=None):
        bindings.pop(request.sid, None)
        print("A user disconnected:", request.sid)
