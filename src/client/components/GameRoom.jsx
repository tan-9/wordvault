import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useGame } from "../context/GameContext.jsx";
import { useCreateRoom } from "../hooks/useCreateRoom";
import { useJoinRoom } from "../hooks/useJoinRoom";

const GameRoom = () => {
  const {
    socket,
    hasJoinedRoom,
    roomId,
    setRoomId,
    playerName,
    setPlayerName,
    setPlayerToken,
    playSound,
  } = useGame();
  const [manualRoomCode, setManualRoomCode] = useState("");
  const [players, setPlayers] = useState([]);
  const [inRoom, setInRoom] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [searchParams] = useSearchParams();
  const { mutateAsync: createRoomMutation, isPending: isCreatingRoom } =
    useCreateRoom();
  const { mutateAsync: joinRoomMutation } = useJoinRoom();

  const inviteRoomId = searchParams.get("roomId")?.trim();
  const roomToJoin = inviteRoomId || manualRoomCode.trim();
  const roomLink = `${window.location.origin}/wordvault/#/room?roomId=${roomId}`;

  const copyToclipboard = async () => {
    try {
      await navigator.clipboard.writeText(roomLink);
      toast.success("Room link copied.", { toastId: "room-link-copied" });
    } catch {
      toast.error("Couldn't copy the room link.", {
        toastId: "room-link-copy-error",
      });
    }
  };

  const createRoom = async () => {
    try {
      const data = await createRoomMutation(playerName);
      setRoomId(data.roomId);
      setPlayerToken(data.playerToken);
      setInRoom(true);
    } catch (error) {
      toast.error(
        error.status
          ? error.message
          : "Couldn't create the room. Please try again.",
      );
    }
  };

  const joinRoom = async () => {
    try {
      const data = await joinRoomMutation({
        roomId: roomToJoin,
        player: playerName,
      });
      setPlayerToken(data.playerToken);
      setInRoom(true);
      setRoomId(roomToJoin);
    } catch (error) {
      const message = error.status
        ? error.message
        : "Couldn't connect to the room. Please try again.";
      toast.error(message, { toastId: message });
    }
  };

  const startGame = () => {
    if (!socket.connected || !hasJoinedRoom) return;
    setIsStartingGame(true);
    socket.emit("start_game", { roomId });
  };

  useEffect(() => {
    const onPlayersUpdated = ({ players }) => setPlayers(players);
    const resetStarting = () => setIsStartingGame(false);
    socket.on("update_players", onPlayersUpdated);
    socket.on("error", resetStarting);
    socket.on("disconnect", resetStarting);

    return () => {
      socket.off("update_players", onPlayersUpdated);
      socket.off("error", resetStarting);
      socket.off("disconnect", resetStarting);
    };
  }, [socket]);

  if (!inRoom) {
    return (
      <div className="font-poppins flex flex-col gap-4 p-6">
        <div className="text-center text-[21px] font-fredoka font-semibold text-plum">
          {inviteRoomId ? `Join Room ${inviteRoomId}` : "Start a New Game"}
        </div>
        <input
          type="text"
          placeholder="Enter a username"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          className="font-poppins text-lg w-full px-4 py-3 rounded-full border-2 border-blush-200 outline-none focus:border-blush-400 sm:text-base"
        />
        {!inviteRoomId && (
          <button
            onClick={() => {
              playSound();
              createRoom();
            }}
            disabled={!playerName || isCreatingRoom}
            className="font-fredoka font-medium py-[14px] w-full rounded-full bg-gradient-to-br from-blush-300 to-blush-500 text-white text-lg shadow-md shadow-blush-300/40 border-none cursor-pointer transition-transform duration-200 hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 sm:text-base sm:py-3"
          >
            Create Room and Join
          </button>
        )}
        {!isCreatingRoom && (
          <>
            {!inviteRoomId && (
              <input
                type="text"
                placeholder="Have a code?"
                value={manualRoomCode}
                onChange={(e) => setManualRoomCode(e.target.value)}
                className="font-poppins text-lg w-full px-4 py-3 rounded-full border-2 border-mint-200 outline-none focus:border-mint-300 sm:text-base"
              />
            )}
            <button
              onClick={() => {
                playSound();
                joinRoom();
              }}
              disabled={!playerName.trim() || !roomToJoin}
              className="font-fredoka font-medium py-[14px] w-full rounded-full bg-gradient-to-br from-mint-200 to-mint-300 text-plum text-lg shadow-md shadow-mint-300/40 border-none cursor-pointer transition-transform duration-200 hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 sm:text-base sm:py-3"
            >
              Join Room
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="font-poppins flex flex-col gap-4 p-6">
      <div className="text-lg break-all flex items-center gap-2 sm:text-base text-plum">
        Room ID: <b>{roomId}</b>
        <button
          onClick={copyToclipboard}
          className="w-7 h-7 ml-1.5 bg-transparent border-none cursor-pointer p-0"
          aria-label="Copy room link"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            width="18"
            height="18"
          >
            <path d="M12 6a2 2 0 1 0-1.994-1.842L5.323 6.5a2 2 0 1 0 0 3l4.683 2.342a2 2 0 1 0 .67-1.342L5.995 8.158a2.03 2.03 0 0 0 0-.316L10.677 5.5c.353.311.816.5 1.323.5Z" />
          </svg>
        </button>
      </div>
      <div className="text-lg">
        <h3 className="my-2 font-fredoka text-plum">Waiting for players...</h3>
        <ul className="text-[17px] w-full p-0 list-none text-center flex flex-col gap-1">
          {players.map((p, idx) => (
            <li
              key={idx}
              className="bg-[#fff5f8] text-plum rounded-full px-3 py-1 inline-block"
            >
              <i>{p}</i>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col items-center w-full">
        <button
          onClick={() => {
            playSound();
            startGame();
          }}
          disabled={!hasJoinedRoom || isStartingGame}
          className="font-fredoka py-[14px] w-full max-w-[200px] rounded-full bg-gradient-to-br from-blush-300 to-blush-500 text-white text-lg font-semibold shadow-md shadow-blush-300/40 border-none cursor-pointer transition-transform duration-200 hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 sm:text-base sm:py-3"
        >
          {!hasJoinedRoom ? "Connecting..." : isStartingGame ? "Starting..." : "START"}
        </button>
      </div>
    </div>
  );
};

export default GameRoom;
