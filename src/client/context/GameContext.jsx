import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import useAudio from "../hooks/useAudio";
import { useValidateWord } from "../hooks/useValidateWord";
import { useWordFeedback } from "../hooks/useWordFeedback";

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
  const [joinedMembership, setJoinedMembership] = useState(null);
  const hasJoinedRoom =
    joinedMembership?.roomId === roomId &&
    joinedMembership.playerToken === playerToken;
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [foundWords, setFoundWords] = useState([]);
  const [validWords, setValidWords] = useState([]);
  const [grid, setGrid] = useState([]);
  const roundVersion = useRef(0);
  const { mutateAsync: validate } = useValidateWord();
  const { prepareAudio, playVerdict } = useWordFeedback();

  const totalScore = useMemo(
    () => validWords.reduce((sum, w) => sum + w.score, 0),
    [validWords],
  );

  const addWord = async (word) => {
    if (!word || !roomId || !playerToken || !isTimerActive) return;
    const version = roundVersion.current;
    const roundIsCurrent = () =>
      version === roundVersion.current && performance.now() < roundEndsAt;
    if (!roundIsCurrent()) return;
    prepareAudio();
    let result;
    try {
      result = await validate({ word, roomId, token: playerToken });
    } catch (error) {
      if (!roundIsCurrent()) return;
      const message = error.status
        ? error.message
        : "Couldn't check the word. Please try again.";
      toast.error(message, { toastId: message });
      return;
    }
    if (!roundIsCurrent()) return;
    if (result.is_Valid) {
      setValidWords((prev) =>
        prev.some((item) => item.word === word)
          ? prev
          : [...prev, { word, score: result.score }],
      );
    }
    playVerdict(result.is_Valid);
  };

  const playSound = useAudio("button_click.wav");

  const resetGame = () => {
    roundVersion.current += 1;
    setSelectedLetters([]);
    setFoundWords([]);
    setValidWords([]);
  };

  useEffect(() => {
    if (!roomId || !playerToken) return;
    let active = true;
    const joinSocketRoom = () => {
      const socketId = socket.id;
      socket.emit("join_room", { roomId, playerToken }, (joined) => {
        if (
          active &&
          socket.connected &&
          socket.id === socketId &&
          joined === true
        ) {
          setJoinedMembership({ roomId, playerToken });
        }
      });
    };
    const onDisconnect = () => setJoinedMembership(null);
    socket.on("connect", joinSocketRoom);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) joinSocketRoom();
    return () => {
      active = false;
      socket.off("connect", joinSocketRoom);
      socket.off("disconnect", onDisconnect);
    };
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
      roundVersion.current += 1;
      setisTimerActive(false);
      setIsGameplayed(true);
    });

    return () => {
      roundVersion.current += 1;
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
