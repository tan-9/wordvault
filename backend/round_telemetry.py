import json
import logging
import os
import ssl
from dataclasses import dataclass, field
from datetime import datetime, timezone
from hashlib import sha256
from uuid import uuid4

REQUIRED_TIDB_SETTINGS = ("TIDB_HOST", "TIDB_USER", "TIDB_PASSWORD")


@dataclass
class PlayerCapture:
    player_id: str
    submissions: list[tuple[str, int, int]] = field(default_factory=list)
    left_early: bool = False


@dataclass
class RoundCapture:
    board: tuple[tuple[str, ...], ...]
    seed_words: tuple[str, ...]
    generator_version: str
    started_monotonic: float
    duration_seconds: int
    players: dict[str, PlayerCapture]
    round_id: str = field(default_factory=lambda: uuid4().hex)
    started_at_utc: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def record_word(self, player, word, points, submitted_at):
        elapsed_ms = int((submitted_at - self.started_monotonic) * 1000)
        self.players[player].submissions.append((word.lower(), points, elapsed_ms))


def capture_round(board, seed_words, generator_version, started, duration, members):
    return RoundCapture(
        board=tuple(tuple(row) for row in board),
        seed_words=tuple(seed_words),
        generator_version=generator_version,
        started_monotonic=started,
        duration_seconds=duration,
        players={
            name: PlayerCapture(sha256(token.encode()).hexdigest())
            for token, name in members.items()
        },
    )


def connect_to_tidb():
    import pymysql

    return pymysql.connect(
        host=os.environ["TIDB_HOST"],
        port=int(os.getenv("TIDB_PORT", "4000")),
        user=os.environ["TIDB_USER"],
        password=os.environ["TIDB_PASSWORD"],
        database=os.getenv("TIDB_DATABASE", "wordvault"),
        ssl=ssl.create_default_context(),
        connect_timeout=5,
        read_timeout=5,
        write_timeout=5,
    )


def check_tidb_connection():
    try:
        with connect_to_tidb() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
    except Exception:
        logging.getLogger(__name__).exception("Baseline recording: TiDB connection check failed")
    else:
        print("Baseline recording: TiDB connection verified", flush=True)


def save_round(capture, scores):
    player_rows = []
    submission_rows = []
    for name, player in capture.players.items():
        player_rows.append((
            capture.round_id, player.player_id, scores[name], player.left_early,
        ))
        submission_rows.extend(
            (capture.round_id, player.player_id, number, word, points, elapsed_ms)
            for number, (word, points, elapsed_ms) in enumerate(player.submissions, start=1)
        )

    with connect_to_tidb() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """INSERT INTO baseline_rounds
                   (round_id, generator_version, started_at_utc, duration_seconds, board, seed_words)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (capture.round_id, capture.generator_version, capture.started_at_utc,
                 capture.duration_seconds, json.dumps(capture.board), json.dumps(capture.seed_words)),
            )
            cursor.executemany(
                """INSERT INTO baseline_players (round_id, player_id, score, left_early)
                   VALUES (%s, %s, %s, %s)""",
                player_rows,
            )
            if submission_rows:
                cursor.executemany(
                    """INSERT INTO baseline_submissions
                       (round_id, player_id, submission_number, word, points, elapsed_ms)
                       VALUES (%s, %s, %s, %s, %s, %s)""",
                    submission_rows,
                )
        connection.commit()
