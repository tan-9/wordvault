import random
import string
from flask import Blueprint, request, jsonify
from state import rooms, emit_full_player_list, issue_player_token, request_member

rooms_bp = Blueprint('rooms', __name__)


@rooms_bp.after_request
def prevent_room_caching(response):
    response.cache_control.no_store = True
    return response


@rooms_bp.route('/create-room', methods=['POST'])
def create_room():
    data = request.json
    player = data.get("player")
    if not isinstance(player, str) or not player.strip():
        return jsonify({"error": "A player name is required"}), 400

    def generate_room_id():
        return ''.join(random.choices(string.digits, k=5))

    roomId = generate_room_id()

    while roomId in rooms:
        roomId = generate_room_id()

    rooms[roomId] = {
        "players": [player],
        "members": {},
        "round_members": set(),
        "words": {player: []},
        "scores": {player: 0},
        "grid": [],
        "in_progress": False
    }

    token = issue_player_token(rooms[roomId], player)
    return jsonify({'roomId': roomId, 'playerToken': token}), 201


@rooms_bp.route('/join-game-room', methods=['POST'])
def joinroom():
    data = request.json
    roomId = data.get("roomId")
    player = data.get("player")
    if not isinstance(player, str) or not player.strip():
        return jsonify({"error": "A player name is required"}), 400

    if roomId not in rooms:
        return jsonify({"error": "room not found"}), 404

    if rooms[roomId]["in_progress"]:
        return jsonify({"error": "Game already in progress. You can join after this round."}), 409

    if player in rooms[roomId]["players"]:
        return jsonify({"error": "Player already in room"}), 400

    rooms[roomId]["players"].append(player)

    token = issue_player_token(rooms[roomId], player)
    emit_full_player_list(roomId)
    return jsonify({"message": f"{player} joined room {roomId}", "playerToken": token}), 200


@rooms_bp.route('/room/<roomId>', methods=['GET'])
def get_room(roomId):
    if roomId not in rooms:
        return jsonify({"error": "Room not found"}), 404
    room = rooms[roomId]
    player = request_member(room, request)
    if player is None:
        return jsonify({"error": "Room membership required"}), 403

    view = {key: room[key] for key in ("players", "grid", "in_progress")}
    if request.authorization.token not in room["round_members"]:
        view.update(words={player: []}, scores={player: 0})
    elif room["in_progress"]:
        view["words"] = {player: room["words"][player]}
        view["scores"] = {player: room["scores"][player]}
    else:
        view.update(words=room["words"], scores=room["scores"])
    return jsonify(view)


@rooms_bp.route('/game-results/<roomId>', methods=['GET'])
def get_game_results(roomId):
    if roomId not in rooms:
        return jsonify({"error": "Room not found"}), 404
    room = rooms[roomId]
    if request_member(room, request) is None:
        return jsonify({"error": "Room membership required"}), 403
    if room["in_progress"] or not room["round_members"]:
        return jsonify({"error": "Results are available after the round ends"}), 409
    if request.authorization.token not in room["round_members"]:
        return jsonify({"error": "Results are for players in this round"}), 403
    return jsonify(players=list(room["scores"]), words=room["words"], scores=room["scores"])
