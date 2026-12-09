from flask import Blueprint, request, jsonify
from twl06 import check
from logic.scoring import calc_score
from state import rooms, request_member
from time import monotonic

words_bp = Blueprint('words', __name__)


@words_bp.route('/check_word', methods=['POST'])
def check_word():
    data = request.json
    word = data.get('word', '')
    roomId = data.get('roomId', '')

    if roomId not in rooms:
        return jsonify({'error': 'Room not found'}), 404

    room = rooms[roomId]
    player = request_member(room, request)
    if player is None:
        return jsonify({'error': 'Room membership required'}), 403
    submitted_at = monotonic()
    if not room["in_progress"] or submitted_at >= room["deadline"]:
        return jsonify({'error': 'Word submissions are closed'}), 409
    if request.authorization.token not in room["round_members"]:
        return jsonify({'error': 'Round participation required'}), 403

    isValid = len(word) > 2 and check(word.lower())

    if isValid:
        score = calc_score(word)

        if not any(w["word"] == word for w in room["words"][player]):
            word_data = {"word": word, "score": score}
            room["words"][player].append(word_data)
            room["scores"][player] += score
            capture = room.get("_round_capture")
            if capture is not None:
                capture.record_word(player, word, score, submitted_at)

        return jsonify({'word': word, 'is_Valid': isValid, 'score': score, 'total_score': room["scores"][player]})

    return jsonify({
        'word': word,
        'is_Valid': isValid,
        'score': 0
    })
