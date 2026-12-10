import { useGame } from "../context/GameContext.jsx";
import { useGameResult } from "../hooks/useGameResult";
import "./postcard.css";

const postmarkDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function renderWordList(words, label) {
  if (!words.length) {
    return <p className="py-2 text-sm">No words found this round.</p>;
  }

  return (
    <div
      className="postcard-words"
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <ul>
        {words.map(({ word, score }) => (
          <li
            key={word}
            className="flex justify-between gap-4 border-b border-[#decec2] py-2"
          >
            <span className="min-w-0 break-words font-semibold uppercase tracking-wider">
              {word}
            </span>
            <span className="shrink-0 tabular-nums">
              {score} {score === 1 ? "pt" : "pts"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RoundResults() {
  const {
    totalScore,
    validWords,
    roomId,
    playerToken,
    playerName,
    roundEndsAt,
  } = useGame();
  const { data, error, isLoading } = useGameResult(
    roomId,
    playerToken,
    roundEndsAt,
  );

  if (error) {
    return (
      <p role="alert">
        Couldn&apos;t load game results. {error.status && error.message}
      </p>
    );
  }
  if (isLoading) {
    return <p role="status">Loading game results…</p>;
  }

  const words = data?.words[playerName] ?? validWords;
  const score = data?.scores[playerName] ?? totalScore;
  const players = [...(data?.players ?? [])].sort(
    (a, b) => data.scores[b] - data.scores[a],
  );
  const endedAt = new Date(performance.timeOrigin + roundEndsAt);

  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[#dcccbf] pb-2 font-mono text-xs text-[#735066]">
        <span className="font-semibold uppercase tracking-widest">
          WordVault Post Office
        </span>
        <time dateTime={endedAt.toISOString()}>
          {postmarkDate.format(endedAt)}
        </time>
      </header>
      <div className="my-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="postcard-greeting"
            className="break-words font-serif text-3xl italic text-plum sm:text-4xl"
          >
            Dear {playerName},
          </h2>
        </div>
        <p className="shrink-0 text-right text-plum">
          <strong className="block font-serif text-3xl">{score}</strong>
          <span className="font-mono text-xs uppercase tracking-widest">
            points
          </span>
        </p>
      </div>
      <h3 className="font-serif text-xl font-semibold">
        Your words{" "}
        <span className="font-mono text-xs font-normal">
          · {words.length} found
        </span>
      </h3>
      {renderWordList(words, "Your words and points")}

      {players.length > 1 && (
        <section className="mt-5 border-t-2 border-dashed border-[#d9c4b7] pt-4">
          <h3 className="mb-2 font-serif text-xl font-semibold">
            Final standings
          </h3>
          <ol className="space-y-1.5">
            {players.map((player) => {
              const ownRow = player === playerName;
              const playerScore = data.scores[player];
              const playerWords = data.words[player];
              const rank =
                players.findIndex((name) => data.scores[name] === playerScore) +
                1;
              const standing = (
                <>
                  <span
                    className="font-mono text-xs"
                    aria-label={`Rank ${rank}`}
                  >
                    {String(rank).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-semibold">
                    {player}
                    {ownRow && " (you)"}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {playerScore} pts
                  </span>
                </>
              );
              return (
                <li key={player}>
                  {ownRow ? (
                    <div className="postcard-standing rounded border border-[#e4cfcb] bg-[#fbefed]">
                      {standing}
                    </div>
                  ) : (
                    <details className="postcard-envelope rounded border border-[#c7d3bd] bg-[#f3f5e9]">
                      <summary className="postcard-standing cursor-pointer list-none">
                        {standing}
                        <span className="shrink-0 text-xs">
                          {playerWords.length}{" "}
                          {playerWords.length === 1 ? "word" : "words"}{" "}
                          <span className="postcard-chevron" aria-hidden="true">
                            ▾
                          </span>
                        </span>
                      </summary>
                      <div className="mx-3 mb-2 border-t border-[#c7d3bd]">
                        {renderWordList(
                          playerWords,
                          `${player}'s words and points`,
                        )}
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </>
  );
}

const DisplayScore = () => {
  const { playSound, resetGame, setIsGameplayed } = useGame();

  function playAgain() {
    playSound();
    resetGame();
    setIsGameplayed(false);
  }

  return (
    <article className="postcard mt-3 w-full" aria-label="Round results">
      <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-6">
        <RoundResults />
        <footer className="mt-5 flex justify-end">
          <button type="button" onClick={playAgain} className="postcard-action">
            <span aria-hidden="true">✉</span> Play Again
          </button>
        </footer>
      </div>
    </article>
  );
};

export default DisplayScore;
