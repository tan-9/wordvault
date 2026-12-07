import unittest
from unittest.mock import patch

from flask import Flask
from flask_socketio import SocketIO

from routes.rooms import rooms_bp
from routes.words import words_bp
from sockets import gameEvents
from state import rooms, set_emit_full_player_list


class RoundPrivacyTest(unittest.TestCase):
    def test_words_stay_private_until_server_finishes_round(self):
        app = Flask(__name__)
        app.register_blueprint(rooms_bp)
        app.register_blueprint(words_bp)
        socketio = SocketIO(app, async_mode="threading")
        gameEvents.register_socket_events(socketio)
        self.addCleanup(set_emit_full_player_list, None)
        client = app.test_client()
        created = client.post("/create-room", json={"player": "Alice"}).get_json()
        room_id = created["roomId"]
        self.addCleanup(rooms.pop, room_id, None)
        room_url = f"/room/{room_id}"
        results_url = f"/game-results/{room_id}"

        def join(name):
            return client.post("/join-game-room", json={"roomId": room_id, "player": name}).get_json()

        def headers(member):
            return {"Authorization": f"Bearer {member['playerToken']}"}

        bob = join("Bob")
        alice_headers = headers(created)
        self.assertEqual(client.get(results_url, headers=alice_headers).status_code, 409)
        socket = socketio.test_client(app)
        self.addCleanup(socket.disconnect)
        socket.emit("join_room", {"roomId": room_id, "playerToken": created["playerToken"]})
        with patch.object(socketio, "start_background_task") as schedule:
            socket.emit("start_game", {"roomId": room_id})
        finish, *args = schedule.call_args.args

        response = client.post("/check_word", json={"roomId": room_id, "word": "CAT"}, headers=headers(bob))
        self.assertTrue(response.get_json()["is_Valid"])
        alice_view = client.get(room_url, headers=alice_headers).get_json()
        self.assertEqual(alice_view["words"], {"Alice": []})
        self.assertEqual(alice_view["scores"], {"Alice": 0})
        self.assertEqual(client.get(room_url).status_code, 403)
        self.assertEqual(client.get(results_url, headers=headers(bob)).status_code, 409)
        bob_view = client.get(room_url, headers=headers(bob)).get_json()
        self.assertEqual(bob_view["words"]["Bob"][0]["word"], "CAT")

        with patch.object(gameEvents, "monotonic", return_value=rooms[room_id]["deadline"]):
            finish(*args)
        for event in socket.get_received():
            if event["name"] == "game_stopped":
                self.assertEqual(event["args"], [{"in_progress": False}])
                break
        else:
            self.fail("The server did not announce the end of the round")

        for member in (created, bob):
            results = client.get(results_url, headers=headers(member)).get_json()
            self.assertEqual(results["words"], {"Alice": [], "Bob": bob_view["words"]["Bob"]})
        self.assertEqual(client.get(results_url).status_code, 403)
        late_joiner = headers(join("Charlie"))
        self.assertEqual(client.get(results_url, headers=late_joiner).status_code, 403)
        self.assertEqual(client.get(room_url, headers=late_joiner).get_json()["words"], {"Charlie": []})
