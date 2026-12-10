import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useGame } from "../context/GameContext.jsx";
import { useCreateRoom } from "../hooks/useCreateRoom";
import { useJoinRoom } from "../hooks/useJoinRoom";
import "./postcard.css";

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
  const { mutateAsync: joinRoomMutation, isPending: isJoiningRoom } =
    useJoinRoom();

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

  const addressedRoom = inRoom ? roomId : inviteRoomId;
  const busy = isCreatingRoom || isJoiningRoom;

  return (
    <article className="postcard mt-3 w-full" aria-labelledby="room-heading">
      <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-6">
        <header className="flex items-baseline justify-between gap-3 border-b border-[#dcccbf] pb-2 font-mono text-xs text-[#735066]">
          <span className="font-semibold uppercase tracking-widest">
            WordVault Post Office
          </span>
          <span className="shrink-0 text-right">
            {new Date().toLocaleDateString(undefined, { dateStyle: "medium" })}
          </span>
        </header>

        <div className="mt-5 flex items-center justify-between gap-3">
          <h1
            id="room-heading"
            className="min-w-0 break-words font-serif text-3xl italic text-plum sm:text-4xl"
          >
            {inRoom
              ? `Room ${addressedRoom}`
              : inviteRoomId
                ? "You’re invited!"
                : "Start a game"}
          </h1>
          <span
            aria-hidden="true"
            className="postcard-stamp w-20 shrink-0 sm:w-24"
          />
        </div>

        {!inRoom ? (
          <>
            <p className="mt-1 text-sm">
              Drag to connect letters and form words.
            </p>
            <form
              className="mt-5"
              onSubmit={(event) => {
                event.preventDefault();
                if (busy || !playerName.trim()) return;
                playSound();
                if (inviteRoomId) joinRoom();
                else createRoom();
              }}
            >
              <label className="block font-serif text-lg" htmlFor="player-name">
                Your name
              </label>
              <div className="mt-1 flex items-center gap-2 sm:gap-3">
                <input
                  id="player-name"
                  className="postcard-field flex-1"
                  autoComplete="nickname"
                  required
                  value={playerName}
                  onChange={(event) => setPlayerName(event.target.value)}
                />
                <button
                  type="submit"
                  className="postcard-action shrink-0 whitespace-nowrap"
                  disabled={busy || !playerName.trim()}
                >
                  <span aria-hidden="true">✉</span>
                  {inviteRoomId
                    ? isJoiningRoom
                      ? "Joining…"
                      : "Join room"
                    : isCreatingRoom
                      ? "Creating…"
                      : "Create room"}
                </button>
              </div>
            </form>
            {!inviteRoomId && (
              <form
                className="mt-5 border-t-2 border-dashed border-[#d9c4b7] pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (busy || !playerName.trim() || !roomToJoin) return;
                  playSound();
                  joinRoom();
                }}
              >
                <label className="block font-serif text-lg" htmlFor="room-code">
                  Have a room code?
                </label>
                <div className="mt-1 flex flex-wrap items-end gap-3">
                  <input
                    id="room-code"
                    className="postcard-field flex-[1_1_10rem]"
                    placeholder="Room code"
                    inputMode="numeric"
                    required
                    value={manualRoomCode}
                    onChange={(event) => setManualRoomCode(event.target.value)}
                  />
                  <button
                    type="submit"
                    className="postcard-action"
                    disabled={busy || !playerName.trim() || !roomToJoin}
                  >
                    Join room
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <>
            <h2 className="mb-1 mt-5 font-serif text-xl font-semibold">
              Players{" "}
              <span className="font-mono text-xs font-normal">
                · {players.length}
              </span>
            </h2>
            {players.length ? (
              <ul>
                {players.map((player) => (
                  <li
                    key={player}
                    className="break-words border-b border-[#decec2] py-2 font-mono text-sm"
                  >
                    {player}
                    {player === playerName && " (you)"}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm" role="status">
                Waiting for players…
              </p>
            )}
            <footer className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={copyToclipboard}
                className="min-h-11 font-mono text-sm text-plum underline underline-offset-4"
              >
                Invite friends!
              </button>
              <button
                type="button"
                className="postcard-action"
                onClick={() => {
                  playSound();
                  startGame();
                }}
                disabled={!hasJoinedRoom || isStartingGame}
              >
                <span aria-hidden="true">✉</span>
                {!hasJoinedRoom
                  ? "Connecting…"
                  : isStartingGame
                    ? "Starting…"
                    : "Start game"}
              </button>
            </footer>
          </>
        )}
      </div>
    </article>
  );
};

export default GameRoom;
