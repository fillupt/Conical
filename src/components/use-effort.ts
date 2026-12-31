import { useLayoutEffect, useRef, useState } from "react";
import { advanceFatigue, type Patient } from "@/lib/instrument";

// Count only visible, active exam time. Restart the clock on either side of a pause.
export function useEffort(person: Patient, demand: number, paused: boolean) {
  const [fatigue, set] = useState(0);
  const elapsed = useRef(0);
  const currentDemand = useRef(demand);
  useLayoutEffect(() => {
    currentDemand.current = demand;
  }, [demand]);
  useLayoutEffect(() => {
    if (paused) return;
    const portrait = matchMedia("(orientation: portrait)");
    let last = performance.now();
    const tick = () => {
      const now = performance.now(),
        dt = (now - last) / 1000;
      last = now;
      if (document.hidden || portrait.matches || document.querySelector("dialog[open]")) return;
      elapsed.current += dt;
      const value = currentDemand.current;
      set((f) => advanceFatigue(person, value, f, dt));
    };
    const reset = () => {
      last = performance.now();
    };
    portrait.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    const timer = window.setInterval(tick, 160);
    return () => {
      clearInterval(timer);
      portrait.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [person, paused]);
  return {
    fatigue,
    elapsed,
    resetEffort: () => {
      elapsed.current = 0;
      set(0);
    },
  };
}

export function useRetMotion() {
  const [progress, set] = useState(1);
  const running = progress < 1;
  useLayoutEffect(() => {
    if (!running) return;
    const portrait = matchMedia("(orientation: portrait)");
    let last = performance.now();
    const reset = () => {
      last = performance.now();
    };
    portrait.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    const timer = window.setInterval(() => {
      const now = performance.now(),
        dt = now - last;
      last = now;
      if (!document.hidden && !portrait.matches) set((t) => Math.min(1, t + dt / 1500));
    }, 50);
    return () => {
      clearInterval(timer);
      portrait.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [running]);
  return {
    running,
    progress,
    animate: () => {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) set(0);
    },
  };
}
