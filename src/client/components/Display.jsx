import { useGame } from "../context/GameContext.jsx";

const Display = () => {
  const { selectedLetters } = useGame();

  const word = selectedLetters.map((letter) => letter.letter).join("");

  if (!word) return null;

  return (
    <div className="flex justify-center items-center">
      <div className="game-grid-frame min-w-[8ch] bg-[#d2f2dd] px-6 py-1 font-fredoka font-semibold tracking-[0.15em] text-plum">
        {word}
      </div>
    </div>
  );
};

export default Display;
