"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from "react";

const LONG_PRESS_MS = 350;
const TOUCH_MOVE_TOLERANCE = 8;
const MOUSE_DRAG_THRESHOLD = 4;
const AUTO_SCROLL_EDGE = 72;
const AUTO_SCROLL_SPEED = 12;
const CLICK_SUPPRESS_MS = 400;

export type SlotDropPosition = "before" | "after";

interface DragState {
  from: string;
  over: string;
}

interface PendingDrag {
  time: string;
  startX: number;
  startY: number;
  input: "mouse" | "touch";
  timer: number | null;
}

function slotTimeAtPoint(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-slot-time]");
  return el?.dataset.slotTime ?? null;
}

/**
 * 대진표 시간대 끌어서 옮기기.
 * - 마우스: 누른 채 조금 움직이면 시작
 * - 터치: 꾹 누르면(LONG_PRESS_MS) 시작, 그 전에 움직이면 스크롤로 취급
 * 놓을 시간대는 data-slot-time 속성을 가진 요소로 찾음.
 */
export function useSlotDrag({
  times,
  enabled,
  onMove,
}: {
  times: readonly string[];
  enabled: boolean;
  onMove: (fromTime: string, toTime: string) => void;
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const suppressClickUntilRef = useRef(0);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const updateDrag = useCallback((next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const clearPending = useCallback(() => {
    const pending = pendingRef.current;
    if (pending?.timer != null) window.clearTimeout(pending.timer);
    pendingRef.current = null;
  }, []);

  const startDrag = useCallback(
    (time: string) => {
      clearPending();
      updateDrag({ from: time, over: time });
      navigator.vibrate?.(20);
    },
    [clearPending, updateDrag]
  );

  const trackPointer = useCallback(
    (x: number, y: number) => {
      pointerRef.current = { x, y };
      const current = dragRef.current;
      if (!current) return;
      const over = slotTimeAtPoint(x, y);
      if (over && over !== current.over) updateDrag({ ...current, over });
    },
    [updateDrag]
  );

  const finishDrag = useCallback(() => {
    clearPending();
    const current = dragRef.current;
    if (!current) return;
    updateDrag(null);
    suppressClickUntilRef.current = Date.now() + CLICK_SUPPRESS_MS;
    if (current.over !== current.from) onMoveRef.current(current.from, current.over);
  }, [clearPending, updateDrag]);

  useEffect(() => {
    if (!enabled) {
      clearPending();
      updateDrag(null);
    }
  }, [enabled, clearPending, updateDrag]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const pending = pendingRef.current;
      if (pending?.input === "mouse" && !dragRef.current) {
        const moved = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (moved >= MOUSE_DRAG_THRESHOLD) startDrag(pending.time);
      }
      if (dragRef.current) {
        e.preventDefault();
        trackPointer(e.clientX, e.clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const pending = pendingRef.current;
      if (pending?.input === "touch" && !dragRef.current) {
        const moved = Math.hypot(touch.clientX - pending.startX, touch.clientY - pending.startY);
        if (moved > TOUCH_MOVE_TOLERANCE) clearPending();
        return;
      }
      if (dragRef.current) {
        e.preventDefault();
        trackPointer(touch.clientX, touch.clientY);
      }
    };
    const onEnd = () => {
      if (dragRef.current) finishDrag();
      else clearPending();
    };
    const onClickCapture = (e: MouseEvent) => {
      if (Date.now() < suppressClickUntilRef.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    window.addEventListener("click", onClickCapture, true);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
      window.removeEventListener("click", onClickCapture, true);
    };
  }, [clearPending, finishDrag, startDrag, trackPointer]);

  // 끄는 동안 화면 위/아래 가장자리에 가면 자동 스크롤
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const step = () => {
      const { x, y } = pointerRef.current;
      let delta = 0;
      if (y < AUTO_SCROLL_EDGE) delta = -AUTO_SCROLL_SPEED;
      else if (y > window.innerHeight - AUTO_SCROLL_EDGE) delta = AUTO_SCROLL_SPEED;
      if (delta !== 0) {
        window.scrollBy(0, delta);
        trackPointer(x, y);
      }
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [dragging, trackPointer]);

  const onMouseDown = useCallback(
    (time: string, e: ReactMouseEvent) => {
      if (!enabled || e.button !== 0) return;
      e.preventDefault();
      clearPending();
      pointerRef.current = { x: e.clientX, y: e.clientY };
      pendingRef.current = { time, startX: e.clientX, startY: e.clientY, input: "mouse", timer: null };
    },
    [enabled, clearPending]
  );

  const onTouchStart = useCallback(
    (time: string, e: ReactTouchEvent) => {
      if (!enabled || e.touches.length !== 1) return;
      const touch = e.touches[0];
      clearPending();
      pointerRef.current = { x: touch.clientX, y: touch.clientY };
      const timer = window.setTimeout(() => startDrag(time), LONG_PRESS_MS);
      pendingRef.current = {
        time,
        startX: touch.clientX,
        startY: touch.clientY,
        input: "touch",
        timer,
      };
    },
    [enabled, clearPending, startDrag]
  );

  const dropPosition = (time: string): SlotDropPosition | null => {
    if (!drag || drag.over !== time || drag.over === drag.from) return null;
    return times.indexOf(drag.from) < times.indexOf(drag.over) ? "after" : "before";
  };

  return {
    draggingTime: drag?.from ?? null,
    dropPosition,
    onMouseDown,
    onTouchStart,
  };
}
