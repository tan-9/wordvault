import unittest
from unittest.mock import patch

from flask import Flask
from flask_socketio import SocketIO

from routes.rooms import rooms_bp
from routes.words import words_bp
from sockets.gameEvents import register_socket_events
from state import rooms, set_emit_full_player_list


class PlayerActionsTest(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        self.app.register_blueprint(rooms_bp)
        self.app.register_blueprint(words_bp)
        self.io = SocketIO(self.app, async_mode="threading")
        register_socket_events(self.io)
        self.addCleanup(set_emit_full_player_list, None)
        self.http = self.app.test_client()
        self.alice = self.create_room("Alice")
        self.room_id = self.alice["roomId"]
        self.room = rooms[self.room_id]
        self.bob = self.http.post("/join-game-room", json={
            "roomId": self.room_id, "player": "Bob",
        }).get_json()
        timer = patch.object(self.io, "start_background_task")
        self.schedule = timer.start()
        self.addCleanup(timer.stop)

    def create_room(self, player):
        member = self.http.post("/create-room", json={"player": player}).get_json()
        self.addCleanup(rooms.pop, member["roomId"], None)
        return member

    def connect(self):
        socket = self.io.test_client(self.app)
        self.addCleanup(lambda: socket.disconnect() if socket.is_connected() else None)
        return socket

    def bind(self, socket, member):
        joined = socket.emit("join_room", {
            "roomId": self.room_id, "playerToken": member["playerToken"],
        }, callback=True)
        self.assertIs(joined, True)

    def submit(self, member, word, **fields):
        return self.http.post("/check_word",
                              json={"roomId": self.room_id, "word": word, **fields},
                              headers={"Authorization": f"Bearer {member['playerToken']}"})

    def test_start_requires_verified_socket_in_target_room(self):
        socket = self.connect()
        joined = socket.emit("join_room", {"roomId": self.room_id, "player": "Bob"}, callback=True)
        self.assertIsNot(joined, True)
        socket.emit("start_game", {"roomId": self.room_id})
        self.schedule.assert_not_called()
        self.assertFalse(self.room["in_progress"])

        self.bind(socket, self.bob)
        other = self.create_room("Charlie")
        socket.emit("start_game", {"roomId": other["roomId"]})
        self.schedule.assert_not_called()
        socket.emit("start_game", {"roomId": self.room_id})
        self.schedule.assert_called_once()
        self.assertTrue(self.room["in_progress"])
        socket.emit("stop_game", {"roomId": self.room_id})
        self.assertTrue(self.room["in_progress"])

    def test_leave_revokes_only_the_bound_player_across_connections(self):
        bob = self.connect()
        second_tab = self.connect()
        self.bind(bob, self.bob)
        self.bind(second_tab, self.bob)
        bob.emit("leave_room", {"roomId": self.room_id, "player": "Alice"})
        self.assertEqual(self.room["players"], ["Alice"])
        self.assertNotIn(self.bob["playerToken"], self.room["members"])
        second_tab.emit("start_game", {"roomId": self.room_id})
        self.schedule.assert_not_called()
        self.assertEqual(self.submit(self.bob, "CAT").status_code, 403)

        alice = self.connect()
        self.bind(alice, self.alice)
        alice.emit("start_game", {"roomId": self.room_id})
        self.assertNotIn("game_started", [event["name"] for event in second_tab.get_received()])

    def test_only_the_authenticated_round_player_receives_points(self):
        socket = self.connect()
        self.bind(socket, self.alice)
        socket.emit("start_game", {"roomId": self.room_id})
        other = self.create_room("Charlie")
        self.assertEqual(self.submit(other, "CAT").status_code, 403)
        response = self.submit(self.bob, "CAT", player="Alice")
        self.assertTrue(response.get_json()["is_Valid"])
        self.assertEqual(self.room["scores"], {"Alice": 0, "Bob": response.get_json()["score"]})
        self.assertEqual(self.room["words"]["Alice"], [])

    def test_reconnect_requires_a_fresh_binding(self):
        first = self.connect()
        self.bind(first, self.alice)
        first.disconnect()
        again = self.connect()
        again.emit("start_game", {"roomId": self.room_id})
        self.schedule.assert_not_called()
        self.bind(again, self.alice)
        again.emit("start_game", {"roomId": self.room_id})
        self.schedule.assert_called_once()
