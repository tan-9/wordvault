import argparse
import json
from functools import lru_cache

from logic.gridGenerator import _king_neighbors
from round_telemetry import connect_to_tidb
from twl06 import END, children

DICTIONARY_VERSION = "TWL06"
SOLVER_VERSION = "adjacent_paths_v1"
continuations = lru_cache(maxsize=32_768)(children)


def solve_board(board):
    size = len(board)
    tiles = [("qu" if tile == "Q" else tile.lower()) for row in board for tile in row]
    neighbors = [
        [nr * size + nc for nr, nc in _king_neighbors(row, col, size)]
        for row in range(size)
        for col in range(size)
    ]
    found = set()

    def walk(index, visited, word):
        word += tiles[index]
        next_letters = continuations(word)
        if len(word) >= 3 and END in next_letters:
            found.add(word)
        visited |= 1 << index
        for neighbor in neighbors[index]:
            if not visited & (1 << neighbor) and tiles[neighbor][0] in next_letters:
                walk(neighbor, visited, word)

    for index in range(len(tiles)):
        walk(index, 0, "")
    return sorted(found)


def save_solution(connection, round_id, words):
    from pymysql.err import IntegrityError

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """INSERT INTO baseline_solutions
                   (round_id, dictionary_version, solver_version, words, word_count)
                   VALUES (%s, %s, %s, %s, %s)""",
                (round_id, DICTIONARY_VERSION, SOLVER_VERSION, json.dumps(words), len(words)),
            )
    except IntegrityError as error:
        # A concurrent backfill or round-end task has already stored this version.
        if error.args[0] != 1062:
            raise
        connection.rollback()
        return False
    connection.commit()
    return True


def solve_completed_round(round_id, board, run_solver):
    words = run_solver(board)
    with connect_to_tidb() as connection:
        if save_solution(connection, round_id, words):
            print(f"Baseline solution saved: {round_id} ({len(words)} words)", flush=True)


def solve_pending_rounds(limit):
    with connect_to_tidb() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """SELECT r.round_id, r.board
                   FROM baseline_rounds r
                   LEFT JOIN baseline_solutions s
                     ON s.round_id = r.round_id
                    AND s.dictionary_version = %s AND s.solver_version = %s
                   WHERE s.round_id IS NULL
                   ORDER BY r.started_at_utc, r.round_id LIMIT %s""",
                (DICTIONARY_VERSION, SOLVER_VERSION, limit),
            )
            rows = cursor.fetchall()
        connection.commit()
        saved = 0
        for round_id, board_json in rows:
            words = solve_board(json.loads(board_json))
            saved += save_solution(connection, round_id, words)
        return saved


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Solve saved WordVault baseline rounds.")
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if args.limit < 1:
        parser.error("--limit must be positive")
    print(f"Solved {solve_pending_rounds(args.limit)} rounds.")
