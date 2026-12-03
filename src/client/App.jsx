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
  const {
    socket,
    isTimerActive,
    isGameplayed,
    setIsGameplayed,
    playSound,
    resetGame,
  } = useGame();

  useEffect(() => {
    const onRoomError = ({ message }) => {
      toast.error(message, { toastId: message });
    };
    socket.on("error", onRoomError);

    return () => {
      socket.off("error", onRoomError);
      socket.off("connect");
      socket.off("disconnect");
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
    <div className="min-h-screen flex flex-col items-center bg-cream bg-bgImg overflow-x-hidden">
      <ToastContainer />
      <div
        className={`flex flex-col items-center py-4 ${isTimerActive ? "w-full max-w-3xl px-2" : "px-4"}`}
      >
        {!isGameplayed && (
          <div>
            <header className="text-center">
              <h1 className="font-fredoka font-semibold text-5xl mb-4 text-plum">
                WordVault
              </h1>
              <p className="font-poppins text-lg text-plum/70">
                Drag to connect letters and form words!
              </p>
            </header>
            <div className="bg-white shadow-lg shadow-blush-300/30 border border-blush-200 rounded-3xl mt-12">
              <GameRoom />
            </div>
          </div>
        )}

        {isTimerActive && (
          <div className="flex flex-col justify-center items-center w-full">
            <div className="bg-blush-100 border border-blush-200 rounded-full mt-5 mb-3 px-6 py-3 w-48 flex flex-col items-center justify-center">
              <Timer />
            </div>
            <div className="flex flex-col items-center justify-center w-full max-w-5xl bg-white shadow-xl shadow-blush-300/20 border border-blush-100 rounded-3xl p-2 mt-8 md:p-4">
              <div className="flex flex-col md:flex-row justify-between w-full gap-4">
                <div className="flex flex-col items-center md:items-start w-full min-w-0 md:flex-1">
                  <div className="h-12 text-2xl text-center tracking-widest self-center justify-center overflow-hidden mb-2">
                    <Display />
                  </div>
                  <div className="w-full p-2 rounded-2xl flex bg-gradient-to-br from-[#fff5f8] to-[#ffe4ec] flex-col items-center overflow-hidden">
                    <div className="w-full max-w-full justify-center">
                      <Grid />
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-start w-full md:w-64 lg-w-72 bg-mint-100 md:p-4 p-4 rounded-2xl flex-shrink-0">
                  <h2 className="text-base md:text-lg font-semibold mb-4 font-fredoka text-plum">
                    Words Formed:
                  </h2>
                  <DisplayFormedWords />
                </div>
              </div>
            </div>
          </div>
        )}

        {isGameplayed && !isTimerActive && (
          <div className="ml-1 mt-3 flex flex-col gap-4 text-center">
            <DisplayScore />
            <button
              onClick={() => {
                playSound();
                resetGame();
                setIsGameplayed(false);
              }}
              className="mt-[6px] inline-block cursor-pointer rounded-[100px] border-none
                bg-[linear-gradient(145deg,#ff9dc4,#ff6fa8)] px-[25px] py-[15px]
                font-fredoka text-[16px] font-semibold text-white shadow-[0_4px_10px_rgba(255,111,168,0.35)]"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
