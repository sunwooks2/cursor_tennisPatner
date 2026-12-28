"use client";

import { useCallback, useEffect, useRef } from "react";
import { fetchEventSchedule, type PersistedManualSchedule } from "@/lib/schedule-api";
import type { SlotOrder } from "@/lib/slot-order";

const POLL_MS = 30_000;

/**
 * 시간대 순서(와 칭호 설정)를 이벤트별로 서버에 저장하고, 다른 사람이 바꾼 순서·선수 배정을 주기적으로 받아옴.
 * 저장 중이거나 paused(점수 입력·끌기 중)일 때는 받아온 값을 적용하지 않음.
 */
export function useSharedSlotOrder({
  eventId,
  active,
  paused,
  onRemoteOrder,
  onRemoteHideTease,
  onRemoteTitle,
  onRemoteManual,
}: {
  eventId: string | null;
  active: boolean;
  paused: boolean;
  onRemoteOrder: (order: SlotOrder | null) => void;
  onRemoteHideTease: (hide: boolean) => void;
  onRemoteTitle: (title: string) => void;
  onRemoteManual: (payload: PersistedManualSchedule) => void;
}) {
  const savingCountRef = useRef(0);
  /** 받아오는 사이 저장이 있었으면 옛 값이므로 버림 */
  const saveVersionRef = useRef(0);
  const pausedRef = useRef(paused);
  const onRemoteOrderRef = useRef(onRemoteOrder);
  const onRemoteHideTeaseRef = useRef(onRemoteHideTease);
  const onRemoteTitleRef = useRef(onRemoteTitle);
  const onRemoteManualRef = useRef(onRemoteManual);
  pausedRef.current = paused;
  onRemoteOrderRef.current = onRemoteOrder;
  onRemoteHideTeaseRef.current = onRemoteHideTease;
  onRemoteTitleRef.current = onRemoteTitle;
  onRemoteManualRef.current = onRemoteManual;

  const refresh = useCallback(async () => {
    if (!eventId || pausedRef.current || savingCountRef.current > 0) return;
    const version = saveVersionRef.current;
    try {
      const payload = await fetchEventSchedule(eventId);
      if (!payload || pausedRef.current || savingCountRef.current > 0) return;
      if (version !== saveVersionRef.current) return;
      if (payload.mode === "manual") onRemoteManualRef.current(payload);
      onRemoteOrderRef.current(payload.slotOrder ?? null);
      onRemoteHideTeaseRef.current(payload.hideTeaseTitles === true);
      if (payload.title !== undefined) onRemoteTitleRef.current(payload.title);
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
    async (task: () => Promise<unknown>) => {
      savingCountRef.current += 1;
      saveVersionRef.current += 1;
      try {
        await task();
      } finally {
        savingCountRef.current -= 1;
      }
    },
    []
  );

  return { save };
}
