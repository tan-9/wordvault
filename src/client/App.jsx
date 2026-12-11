import { useEffect, useRef } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Grid from "./components/Grid.jsx";
import Display from "./components/Display.jsx";
import DisplayFormedWords from "./components/DisplayFormedWords.jsx";
import Timer from "./components/Timer.jsx";
import DisplayScore from "./components/DisplayScore.jsx";
import GameRoom from "./components/GameRoom.jsx";
import { useNavigate, useLocation } from "react-router-dom";
import { useGame } from "./context/GameContext.jsx";

const App = () => {
  const { socket, isTimerActive, isGameplayed } = useGame();

  useEffect(() => {
    const onRoomError = ({ message }) => {
      toast.error(message, { toastId: message });
    };
    socket.on("error", onRoomError);

    return () => {
      socket.off("error", onRoomError);
    };
  }, [socket]);

  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const checkedInitialLocation = useRef(false);

  useEffect(() => {
    if (checkedInitialLocation.current) return;
    checkedInitialLocation.current = true;

    const isReload =
      performance.getEntriesByType("navigation")[0]?.type === "reload";
    const isRoomLocation =
      pathname === "/room" || new URLSearchParams(search).has("roomId");

    if (isReload && isRoomLocation) {
      navigate("/", { replace: true });
    }
  }, [navigate, pathname, search]);

  return (
    <div className="flex min-h-screen flex-col items-center overflow-x-hidden supports-[height:100dvh]:min-h-dvh">
      <ToastContainer />
      <div
        className={`my-auto flex w-full flex-col items-center py-4 ${isTimerActive ? "max-w-3xl px-2" : "max-w-xl px-4"}`}
      >
        {!isGameplayed && <GameRoom />}

        {isTimerActive && (
          <div className="flex flex-col justify-center items-center w-full">
            <div className="game-grid-frame bg-postcard-paper mb-3 px-6 py-3 w-48 flex flex-col items-center justify-center">
              <Timer />
            </div>
            <div className="game-grid-frame flex flex-col items-center justify-center w-full max-w-5xl bg-postcard-paper shadow-xl shadow-blush-300/20 border border-blush-100 p-2 mt-8 md:p-4">
              <div className="flex flex-col md:flex-row justify-between w-full gap-4">
                <div className="flex flex-col items-center md:items-start w-full min-w-0 md:flex-1">
                  <div className="h-12 text-2xl text-center tracking-widest self-center justify-center overflow-hidden mb-2">
                    <Display />
                  </div>
                  <div className="game-grid-frame w-full p-2 flex flex-col items-center overflow-hidden">
                    <div className="w-full max-w-full justify-center">
                      <Grid />
                    </div>
                  </div>
                </div>
                <div className="game-grid-frame flex flex-col items-start w-full md:w-64 lg-w-72 bg-[#d2f2dd] text-[#382331] md:p-4 p-4 flex-shrink-0">
                  <h2 className="mb-4 font-serif text-xl font-semibold">
                    Words Formed:
                  </h2>
                  <DisplayFormedWords />
                </div>
              </div>
            </div>
          </div>
        )}

        {isGameplayed && !isTimerActive && <DisplayScore />}
      </div>
    </div>
  );
};

export default App;
