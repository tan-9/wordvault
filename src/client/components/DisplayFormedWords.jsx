import { useGame } from "../context/GameContext.jsx";

const DisplayFormedWords = () => {
  const { validWords, totalScore } = useGame();

  return (
    <div className="flex w-full flex-col items-center justify-center font-mono text-sm tabular-nums">
      <div className="flex flex-row items-center gap-2 mb-4 flex-shrink-0">
        <div>Total Score:</div>
        <div className="game-grid-frame font-semibold text-lg text-plum bg-white px-3 py-0.5">
          {totalScore}
        </div>
      </div>
      <div className="w-full flex flex-col gap-1.5 max-h-96 overflow-y-auto pr-1">
        {validWords.map(({ word, score }, idx) => (
          <div
            key={idx}
            className="game-grid-frame flex flex-row justify-between items-center bg-white/60 px-3 py-1"
          >
            <span className="text-plum">{word}</span>
            <span className="font-semibold text-plum">{score}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DisplayFormedWords;
