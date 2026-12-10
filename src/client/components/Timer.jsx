import { useState, useEffect } from "react";
import { useGame } from "../context/GameContext.jsx";

const Timer = () => {
  const { roundEndsAt, isTimerActive, setisTimerActive } = useGame();
  const [timeLeft, setTimeLeft] = useState(() =>
    Math.max(0, Math.ceil((roundEndsAt - performance.now()) / 1000)),
  );

  useEffect(() => {
    if (!isTimerActive) return;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((roundEndsAt - performance.now()) / 1000),
      );
      setTimeLeft(remaining);

      if (remaining === 0) {
        setisTimerActive(false);
      }
    };

    tick(); // sync immediately on start
    const interval = setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isTimerActive, roundEndsAt, setisTimerActive]);

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col gap-2 items-center">
      <div className="font-mono text-lg font-semibold tabular-nums text-plum">
        {isTimerActive ? `⏳ ${formatTime(timeLeft)}` : "Press Start to Begin"}
      </div>
    </div>
  );
};

export default Timer;
