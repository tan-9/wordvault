import { createContext, useContext, useState, useEffect, useMemo } from "react";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import useAudio from "../hooks/useAudio";
import { useValidateWord } from "../hooks/useValidateWord";

const GameContext = createContext(null);

const socket = io(import.meta.env.VITE_BACKEND_URL, {
  transports: ["websocket"],
});

export const GameProvider = ({ children }) => {
  const [roomId, setRoomId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [playerToken, setPlayerToken] = useState("");
  const [roundEndsAt, setRoundEndsAt] = useState(0);
  const [isTimerActive, setisTimerActive] = useState(false);
  const [isGameplayed, setIsGameplayed] = useState(false);
  const [hasJoinedRoom, setHasJoinedRoom] = useState(false);
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [foundWords, setFoundWords] = useState([]);
  const [validWords, setValidWords] = useState([]);
  const [grid, setGrid] = useState([]);
  const [pendingWord, setPendingWord] = useState("");

  const totalScore = useMemo(
    () => validWords.reduce((sum, w) => sum + w.score, 0),
    [validWords],
  );

  const { data: validationResult, error: validationError } = useValidateWord(
    pendingWord,
    playerName,
    roomId,
    playerToken,
  );

  useEffect(() => {
    if (!pendingWord) return;
    if (validationError) {
      const message = validationError.status
        ? validationError.message
        : "Couldn't check the word. Please try again.";
      toast.error(message, { toastId: message });
    } else if (!validationResult) {
      return;
    } else if (validationResult.is_Valid) {
      setValidWords((prev) =>
        prev.some((item) => item.word === pendingWord)
          ? prev
          : [...prev, { word: pendingWord, score: validationResult.score }],
      );
    }
    setPendingWord("");
  }, [pendingWord, validationResult, validationError]);

  const addWord = (word) => {
    setPendingWord(word);
  };

  const playSound = useAudio("button_click.wav");

  const resetGame = () => {
    setSelectedLetters([]);
    setFoundWords([]);
    setValidWords([]);
  };

  useEffect(() => {
    if (!roomId || !playerToken) return;
    const joinSocketRoom = () =>
      socket.emit("join_room", { roomId, playerToken });
    socket.on("connect", joinSocketRoom);
    if (socket.connected) joinSocketRoom();
    return () => socket.off("connect", joinSocketRoom);
  }, [roomId, playerToken]);

  useEffect(() => {
    socket.on("game_started", ({ grid, durationSeconds }) => {
      resetGame();
      setRoundEndsAt(performance.now() + durationSeconds * 1000);
      setGrid(
        grid.map((row) =>
          row.map((letter) => (letter === "Q" ? "QU" : letter)),
        ),
      );
      setisTimerActive(true);
      setIsGameplayed(true);
    });

    socket.on("game_stopped", () => {
      setisTimerActive(false);
      setIsGameplayed(true);
    });

    return () => {
      socket.off("game_started");
      socket.off("game_stopped");
    };
  }, []);

  return (
    <GameContext.Provider
      value={{
        socket,
        roomId,
        setRoomId,
        playerName,
        setPlayerName,
        playerToken,
        setPlayerToken,
        roundEndsAt,
        isTimerActive,
        setisTimerActive,
        isGameplayed,
        setIsGameplayed,
        hasJoinedRoom,
        setHasJoinedRoom,
        selectedLetters,
        setSelectedLetters,
        foundWords,
        setFoundWords,
        totalScore,
        validWords,
        setValidWords,
        grid,
        setGrid,
        playSound,
        resetGame,
        addWord,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => useContext(GameContext);
