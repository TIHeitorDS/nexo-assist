"use client";

import { useCallback, useEffect, useRef } from "react";

const TYPING_IDLE_STOP_MS = 2_500;
const TYPING_HEARTBEAT_MS = 2_500;
const TYPING_ENDPOINT = "/api/chat/typing";

function postTypingStatus(
  isTyping: boolean,
  options?: { useBeacon?: boolean },
): void {
  const payload = JSON.stringify({ isTyping });

  if (
    options?.useBeacon &&
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon(TYPING_ENDPOINT, blob)) {
      return;
    }
  }

  void fetch(TYPING_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: !isTyping,
  }).catch(() => {
    // Indicador de digitação é efêmero; ignora falhas transitórias de rede.
  });
}

export function useEmployeeTyping({ disabled }: { disabled: boolean }) {
  const isTypingRef = useRef(false);
  const lastSentAtRef = useRef(0);
  const idleTimerRef = useRef<number | null>(null);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const stopTyping = useCallback(
    (options?: { useBeacon?: boolean }) => {
      clearIdleTimer();
      if (!isTypingRef.current) return;

      isTypingRef.current = false;
      lastSentAtRef.current = 0;
      postTypingStatus(false, options);
    },
    [clearIdleTimer],
  );

  const handleDraftChange = useCallback(
    (value: string) => {
      if (disabled || value.trim().length === 0) {
        stopTyping();
        return;
      }

      const now = Date.now();
      if (
        !isTypingRef.current ||
        now - lastSentAtRef.current >= TYPING_HEARTBEAT_MS
      ) {
        isTypingRef.current = true;
        lastSentAtRef.current = now;
        postTypingStatus(true);
      }

      clearIdleTimer();
      idleTimerRef.current = window.setTimeout(() => {
        stopTyping();
      }, TYPING_IDLE_STOP_MS);
    },
    [clearIdleTimer, disabled, stopTyping],
  );

  useEffect(() => {
    if (disabled) {
      stopTyping();
    }
  }, [disabled, stopTyping]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        stopTyping({ useBeacon: true });
      }
    };

    const handlePageHide = () => {
      stopTyping({ useBeacon: true });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      stopTyping({ useBeacon: true });
    };
  }, [stopTyping]);

  return {
    handleDraftChange,
    stopTyping,
  };
}
