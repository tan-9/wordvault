import secrets

rooms = {}


def issue_player_token(room, player):
    token = secrets.token_urlsafe(32)
    room["members"][token] = player
    return token


def member_name(room, token):
    if isinstance(token, str):
        player = room["members"].get(token)
        if player is not None and player in room["players"]:
            return player


def request_member(room, request):
    auth = request.authorization
    if auth and auth.type.lower() == "bearer":
        return member_name(room, auth.token)

_emit_full_player_list = None


def set_emit_full_player_list(fn):
    global _emit_full_player_list
    _emit_full_player_list = fn


def emit_full_player_list(roomId):
    if _emit_full_player_list is not None:
        _emit_full_player_list(roomId)
