"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  fetchEventSchedule,
  saveEventSchedule,
  type PersistedSchedulePayload,
} from "@/lib/schedule-api";
import type { SlotOrder } from "@/lib/slot-order";

const POLL_MS = 30_000;

/**
 * 시간대 순서를 이벤트별로 서버에 저장하고, 다른 사람이 바꾼 순서를 주기적으로 받아옴.
 * 저장 중이거나 paused(점수 입력·끌기 중)일 때는 받아온 값을 적용하지 않음.
 */
export function useSharedSlotOrder({
  eventId,
  active,
  paused,
  onRemoteOrder,
}: {
  eventId: string | null;
  active: boolean;
  paused: boolean;
  onRemoteOrder: (order: SlotOrder | null) => void;
}) {
  const savingCountRef = useRef(0);
  const pausedRef = useRef(paused);
  const onRemoteOrderRef = useRef(onRemoteOrder);
  pausedRef.current = paused;
  onRemoteOrderRef.current = onRemoteOrder;

  const refresh = useCallback(async () => {
    if (!eventId || pausedRef.current || savingCountRef.current > 0) return;
    try {
      const payload = await fetchEventSchedule(eventId);
      if (!payload || pausedRef.current || savingCountRef.current > 0) return;
      onRemoteOrderRef.current(payload.slotOrder ?? null);
    } catch {
      // 시트 미설정·네트워크 오류 시 현재 순서 유지
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !active) return;

    const interval = window.setInterval(() => {
      void refresh();
    }, POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [eventId, active, refresh]);

  const save = useCallback(
    async (payload: PersistedSchedulePayload) => {
      if (!eventId) return;
      savingCountRef.current += 1;
      try {
        await saveEventSchedule(eventId, payload);
      } finally {
        savingCountRef.current -= 1;
      }
    },
    [eventId]
  );

  return { save };
}
