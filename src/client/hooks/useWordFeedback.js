import { useEffect, useRef } from "react";

function playTone(context, type, frequency, start, duration, volume) {
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = type;
  tone.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  tone.connect(gain);
  gain.connect(context.destination);
  tone.onended = () => {
    tone.disconnect();
    gain.disconnect();
  };
  tone.start(start);
  tone.stop(start + duration);
}

export function useWordFeedback() {
  const audio = useRef(null);

  useEffect(
    () => () => {
      audio.current?.close().catch(() => {});
      audio.current = null;
    },
    [],
  );

  // Unlock audio during the swipe. The server verdict arrives after the gesture.
  function prepareAudio() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio.current ??= new AudioContext();
      if (audio.current.state !== "running") {
        audio.current.resume().catch(() => {});
      }
    } catch {
      // Audio can be unavailable even when the browser exposes the API.
    }
  }

  function playVerdict(valid) {
    if (!valid) navigator.vibrate?.([90, 40, 120]);
    const context = audio.current;
    if (context?.state !== "running") return;
    const now = context.currentTime;
    if (valid) {
      // E5, G5, C6: two quick pickups land on the high tonic.
      playTone(context, "triangle", 659.25, now, 0.085, 0.13);
      playTone(context, "triangle", 783.99, now + 0.055, 0.09, 0.13);
      playTone(context, "sine", 1046.5, now + 0.12, 0.16, 0.15);
    } else {
      playTone(context, "triangle", 155, now, 0.11, 0.2);
      playTone(context, "triangle", 110, now + 0.13, 0.13, 0.18);
    }
  }

  return { prepareAudio, playVerdict };
}
