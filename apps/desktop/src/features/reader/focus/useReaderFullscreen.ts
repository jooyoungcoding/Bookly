import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export interface ReaderFullscreenState {
  isFocusMode: boolean;
  enterFocusMode: () => Promise<void>;
  exitFocusMode: () => Promise<void>;
  toggleFocusMode: () => Promise<void>;
}

export function useReaderFullscreen(): ReaderFullscreenState {
  const [isFocusMode, setIsFocusMode] = useState(false);
  const focusRef = useRef(false);
  const usedDomFullscreenRef = useRef(false);

  const applyNativeFullscreen = useCallback(async (enable: boolean) => {
    if (isTauri()) {
      try {
        await getCurrentWindow().setFullscreen(enable);
        usedDomFullscreenRef.current = false;
        return;
      } catch {
        // Fallback to browser Fullscreen API if capability requires app restart
      }
    }

    try {
      if (enable && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        usedDomFullscreenRef.current = Boolean(document.fullscreenElement);
      } else if (!enable) {
        usedDomFullscreenRef.current = false;
        if (document.fullscreenElement) {
          await document.exitFullscreen?.();
        }
      }
    } catch {
      // Ignore fullscreen rejection and still expand reader viewport
      usedDomFullscreenRef.current = false;
    }
  }, []);

  const enterFocusMode = useCallback(async () => {
    if (focusRef.current) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    focusRef.current = true;
    setIsFocusMode(true);
    await applyNativeFullscreen(true);
  }, [applyNativeFullscreen]);

  const exitFocusMode = useCallback(async () => {
    if (!focusRef.current) return;
    focusRef.current = false;
    setIsFocusMode(false);
    await applyNativeFullscreen(false);
  }, [applyNativeFullscreen]);

  const toggleFocusMode = useCallback(async () => {
    if (focusRef.current) {
      await exitFocusMode();
    } else {
      await enterFocusMode();
    }
  }, [enterFocusMode, exitFocusMode]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (
        usedDomFullscreenRef.current &&
        !document.fullscreenElement &&
        focusRef.current
      ) {
        usedDomFullscreenRef.current = false;
        focusRef.current = false;
        setIsFocusMode(false);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      if (focusRef.current) {
        focusRef.current = false;
        usedDomFullscreenRef.current = false;
        void applyNativeFullscreen(false);
      }
    };
  }, [applyNativeFullscreen]);

  return {
    isFocusMode,
    enterFocusMode,
    exitFocusMode,
    toggleFocusMode,
  };
}
