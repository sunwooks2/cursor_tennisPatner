"use client";

import {
  FormEvent,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  generateSchedule,
  formatMatchText,
  validateInput,
} from "@/lib/schedule";
import {
  exportElementAsImage,
  exportPrintLayoutAsLandscapeImage,
  isMobileDevice,
} from "@/lib/export-image";
import { FeedbackButton } from "@/components/feedback-form";
import { ScheduleExportActions } from "@/components/schedule-export-actions";
import { GenerationToast } from "@/components/generation-toast";
import { MatchTypeIcon } from "@/components/match-type-icon";
import { TennisBallIcon } from "@/components/tennis-ball-icon";
import { NumberStepper } from "@/components/number-stepper";
import { PlayerMatchCountSummary } from "@/components/player-match-count-summary";
import { PlayerDoubleFaultStats } from "@/components/player-double-fault-stats";
import { PlayerScoreRanking } from "@/components/player-score-ranking";
import { AllTitlesSheet } from "@/components/all-titles-sheet";
import { BracketTitle } from "@/components/bracket-title";
import { ClubHomeCard } from "@/components/club/club-home-card";
import { MatchRequestBanner } from "@/components/match-request";
import { readKnownClubs, updateClub } from "@/lib/club-api";
import { describeEvent } from "@/lib/club-event";
import { RECENT_HASH, RecentBrackets } from "@/components/recent-brackets";
import { ScoreMomentToasts, type QueuedMoment } from "@/components/score-moment-toast";
import { MyPlayerSheet } from "@/components/my-player-sheet";
import { TUTORIAL_HASH, TutorialButton } from "@/components/tutorial";
import { NextStepHint } from "@/components/next-step-hint";
import { BracketTools } from "@/components/bracket-tools";
import { InstallAppButton } from "@/components/install-app-button";
import { MatchesCompleteDialog } from "@/components/matches-complete-dialog";
import { PlayerTitleSection } from "@/components/player-title-section";
import { PlayerTitleSheet } from "@/components/player-title-sheet";
import { ScoreRankingHeader } from "@/components/score-ranking-header";
import { TeamScoreSummary } from "@/components/team-score-summary";
import { MobileScheduleByTime } from "@/components/mobile-schedule-by-time";
import { PlayerHighlightChips } from "@/components/player-highlight-chips";
import { CollapsibleSection } from "@/components/collapsible-section";
import { PlayerStatsBars } from "@/components/player-stats-bars";
import { PlayerStatsPrint } from "@/components/player-stats-print";
import { TeamRosterForm } from "@/components/team-roster-form";
import {
  applyTeamRosterDefaultsForTypes,
  DEFAULT_FREE_DOUBLES_COUNT,
  DEFAULT_INPUT,
  formatTeamSummary,
  parseInputFromSearchParams,
  resizeNames,
} from "@/lib/parse-schedule-input";
import { formatMaxCourtsHint } from "@/lib/court-capacity";
import { MatchScoreSheet, type ScoreEditorTarget } from "@/components/match-score-sheet";
import { countClubPlayers, MIN_CLUB_PLAYERS, PlayerRegistrationSheet } from "@/components/player-registration-sheet";
import { ManualMatchSheet, type ManualMatchTarget } from "@/components/manual-match-sheet";
import { getScoreForSlot, ScheduleSlotCell } from "@/components/schedule-slot-cell";
import { createEventId, makeMatchKey, type MatchScores } from "@/lib/match-scores";
import {
  areAllMatchesScored,
  computeFreeScoreRankingGroups,
  computeTeamScoreRankingGroups,
  hasRecordedScores,
  hasScoreRankingEntries,
} from "@/lib/player-score-totals";
import {
  computeFreeDoubleFaultGroups,
  computeTeamDoubleFaultGroups,
  hasDoubleFaultEntries,
  hasRecordedDoubleFaults,
} from "@/lib/double-fault-totals";
import { computeTeamScoreTotals } from "@/lib/team-score-totals";
import { useMatchScores } from "@/lib/use-match-scores";
import {
  buildScheduleSearchParams,
  buildScheduleShareUrl,
  parseEventIdFromSearchParams,
  shareScheduleLink,
} from "@/lib/share-link";
import { isRestSlotForPlayer } from "@/lib/match-highlight";
import {
  applySlotOrder,
  formatSlotOrder,
  isIdentitySlotOrder,
  moveSlot,
  parseSlotOrder,
  resolveSlotOrder,
  type SlotOrder,
} from "@/lib/slot-order";
import { useSlotDrag, type SlotDropPosition } from "@/lib/use-slot-drag";
import { useSharedSlotOrder } from "@/lib/use-shared-slot-order";
import { RestTimeView } from "@/components/rest-time-view";
import { getFilterChipClass } from "@/lib/match-theme";
import {
  getGenerationFeedbackMessage,
  type GenerationFeedbackType,
} from "@/lib/generation-feedback";
import { hasSeenCompletion, markCompletionSeen } from "@/lib/completion-notice";
import { GUEST, findMyMoments, findMyNextMatch, readLastName, readMyPlayer, saveMyPlayer } from "@/lib/my-player";
import { findScoreMoments } from "@/lib/score-moments";
import { findLongRuns, scoreFairness } from "@/lib/fair-schedule";
import { findFairestInBackground } from "@/lib/find-fairest";
import { summarizeMatchCounts, summarizePairs } from "@/lib/fairness-summary";
import { normalizeBracketTitle } from "@/lib/bracket-title";
import { detectInstallEnvironment } from "@/lib/install-app";
import { describeInput, rememberBracket } from "@/lib/recent-brackets";
import { computePlayerTitles } from "@/lib/player-titles";
import { formatPlayerShortName, getTeamNameForPlayer } from "@/lib/team-stats";
import { trackEvent } from "@/lib/track-event";
import { fetchEventRoster, saveEventRoster } from "@/lib/roster-api";
import {
  fetchEventSchedule,
  saveEventSchedule,
  updateManualSchedule,
  type PersistedManualSchedule,
} from "@/lib/schedule-api";
import { loadWithRetry } from "@/lib/with-retry";
import { buildRegistrationFields, mergeRosterIntoInput, rosterFromInput } from "@/lib/roster";
import {
  applyManualSchedule,
  isTeamStyleSchedule,
  layoutOfInput,
  parseManualSchedule,
  rebuildManualGenerated,
  validateManualMatchAssignment,
} from "@/lib/schedule-manual";
import { typesNeedFemale, typesNeedMale } from "@/lib/match-type-gender";
import { hasAllMatchTypes } from "@/lib/schedule-common";
import { endTimeFor, getDurationHours } from "@/lib/schedule-duration";
import { DurationStepper } from "@/components/duration-stepper";
import type {
  CourtFilter,
  GeneratedSchedule,
  ManualLayout,
  MatchType,
  ScheduleInput,
  ScheduleMatch,
  ScheduleMode,
} from "@/lib/types";

const TYPE_OPTIONS: { value: MatchType; label: string }[] = [
  { value: "WD", label: "여자복식" },
  { value: "MD", label: "남자복식" },
  { value: "MXD", label: "혼합복식" },
];

const MODE_OPTIONS: { value: ScheduleMode; label: string }[] = [
  { value: "free", label: "기본" },
  { value: "team", label: "팀전" },
  { value: "manual", label: "수동" },
];

const MANUAL_LAYOUT_OPTIONS: { value: ManualLayout; label: string }[] = [
  { value: "free", label: "기본" },
  { value: "team", label: "팀전" },
];

/** 이 화면에서 만든 대진. 이전 대진으로 돌아갈 때 사용 */
interface BracketSnapshot {
  input: ScheduleInput;
  seed: number;
  eventId: string | null;
  generated: GeneratedSchedule;
  slotOrder: SlotOrder | null;
  hideTeaseTitles: boolean;
}

const MAX_HISTORY = 20;
const MAX_QUEUED_MOMENTS = 6;

/** 인원 구성이 같으면 지금 등록된 이름을 옮겨, 이전 대진으로 가도 이름이 사라지지 않게 함 */
function carryNames(target: ScheduleInput, current: ScheduleInput): ScheduleInput {
  const shape = (input: ScheduleInput) =>
    JSON.stringify([
      layoutOfInput(input),
      input.maleNames.length,
      input.femaleNames.length,
      input.teamA.maleNames.length,
      input.teamA.femaleNames.length,
      input.teamB.maleNames.length,
      input.teamB.femaleNames.length,
    ]);
  if (shape(target) !== shape(current)) return target;
  const { maleNames, femaleNames, teamA, teamB } = current;
  return { ...target, maleNames, femaleNames, teamA, teamB };
}

/** 최신 대진표 기준으로 배정할 수 없을 때 */
class ManualValidationError extends Error {}

export function TournamentGenerator() {
  const searchParams = useSearchParams();
  const [input, setInput] = useState<ScheduleInput>(DEFAULT_INPUT);
  const [seed, setSeed] = useState(Date.now());
  const [rawGenerated, setGenerated] = useState<GeneratedSchedule | null>(null);
  /** 시간대 순서 변경 (null이면 생성된 순서) */
  const [slotOrder, setSlotOrder] = useState<SlotOrder | null>(null);
  /** 놀리는 칭호 끄기 (이벤트에 저장돼 모두에게 적용) */
  const [hideTeaseTitles, setHideTeaseTitles] = useState(false);
  /** 대진 이름 (이벤트에 저장돼 모두에게 적용) */
  const [bracketTitle, setBracketTitle] = useState("");
  const [isInstalledApp, setIsInstalledApp] = useState(false);
  const [savingTease, setSavingTease] = useState(false);
  const [titlePlayer, setTitlePlayer] = useState<string | null>(null);
  const [allTitlesOpen, setAllTitlesOpen] = useState(false);
  const [completeNoticeOpen, setCompleteNoticeOpen] = useState(false);
  const completionShownRef = useRef<string | null>(null);
  const [courtFilter, setCourtFilter] = useState<CourtFilter>("ALL");
  const [highlightedPlayer, setHighlightedPlayer] = useState<string | null>(null);
  /** 이 기기에서 고른 선수. 게스트는 GUEST, 고른 적 없으면 null */
  const [myChoice, setMyChoice] = useState<{ eventId: string; player: string | null } | null>(null);
  /** 만든 순서대로 쌓인 대진. 지금 보는 칸은 떠날 때 채움 */
  const [history, setHistory] = useState<{ items: Array<BracketSnapshot | null>; index: number }>({
    items: [],
    index: -1,
  });
  const [findingFair, setFindingFair] = useState(false);
  /** 이 화면에서 공유까지 마친 대진 */
  const [sharedEventId, setSharedEventId] = useState<string | null>(null);
  /** 선수등록에서 정한 클럽 연결 (연결하지 않기로 했으면 clubId가 null) */
  const [clubLink, setClubLink] = useState<{ eventId: string; clubId: string | null } | null>(null);
  const [mySheetOpen, setMySheetOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExcelExporting, setIsExcelExporting] = useState(false);
  const [isPrintExporting, setIsPrintExporting] = useState(false);
  const [generationToast, setGenerationToast] = useState<{ message: string; id: number } | null>(
    null
  );
  const [resultsPulse, setResultsPulse] = useState(false);
  /** 대진을 만든 직후 통계 두 칸을 은은하게 강조 */
  const [statsGlow, setStatsGlow] = useState(false);
  const statsGlowTimerRef = useRef<number | undefined>(undefined);
  const [generateFlash, setGenerateFlash] = useState<GenerationFeedbackType | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [rosterSaving, setRosterSaving] = useState(false);
  const [scoreEditor, setScoreEditor] = useState<ScoreEditorTarget | null>(null);
  const [manualEditor, setManualEditor] = useState<ManualMatchTarget | null>(null);
  const [manualSaving, setManualSaving] = useState(false);
  const [sharedLoadError, setSharedLoadError] = useState<string | null>(null);
  const actionBtnRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const printExportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef(input);
  const seedRef = useRef(seed);
  /** 지금 대진을 만들 때 쓴 설정. 만든 뒤 화면의 설정을 바꿔도 유지됨 */
  const generatedInputRef = useRef(input);
  const rosterSnapshotRef = useRef("");
  const rawGeneratedRef = useRef(rawGenerated);
  const bracketTitleRef = useRef(bracketTitle);
  bracketTitleRef.current = bracketTitle;
  inputRef.current = input;
  seedRef.current = seed;
  rawGeneratedRef.current = rawGenerated;

  const triggerGenerationFeedback = useCallback(
    (type: GenerationFeedbackType, result: GeneratedSchedule) => {
      setGenerationToast({
        message: getGenerationFeedbackMessage(type, result),
        id: Date.now(),
      });
      setResultsPulse(true);
      window.clearTimeout(statsGlowTimerRef.current);
      setStatsGlow(result.playerStats.some((stat) => stat.totalMatches > 0));
      statsGlowTimerRef.current = window.setTimeout(() => setStatsGlow(false), 5000);
      setGenerateFlash(type);
      window.setTimeout(() => setResultsPulse(false), 1000);
      window.setTimeout(() => setGenerateFlash(null), 400);
      window.setTimeout(() => {
        actionBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    },
    []
  );

  const runGenerate = useCallback(
    (
      nextInput: ScheduleInput,
      nextSeed: number,
      feedback?: GenerationFeedbackType,
      nextEventId?: string | null
    ) => {
      const error = validateInput(nextInput);
      if (error) {
        alert(error);
        return;
      }
      const result = generateSchedule(nextInput, nextSeed);
      const eid = nextEventId ?? createEventId();
      if (nextSeed !== seedRef.current) {
        setSlotOrder(null);
        setHideTeaseTitles(false);
      }
      setTitlePlayer(null);
      setAllTitlesOpen(false);
      setCompleteNoticeOpen(false);
      setInput(nextInput);
      generatedInputRef.current = nextInput;
      setSeed(nextSeed);
      setEventId(eid);
      setCourtFilter("ALL");
      setHighlightedPlayer(null);
      setScoreEditor(null);
      setManualEditor(null);
      setGenerated(result);
      if (nextInput.mode === "manual") {
        void saveEventSchedule(eid, {
          mode: "manual",
          manualLayout: nextInput.manualLayout,
          schedule: result.schedule,
          ...(bracketTitleRef.current ? { title: bracketTitleRef.current } : {}),
        }).catch(() => {});
      }
      if (feedback) {
        triggerGenerationFeedback(feedback, result);
      }
    },
    [triggerGenerationFeedback]
  );

  const { scores: rawMatchScores, loaded: scoresLoaded, saving: scoreSaving, save: saveScore, clear: clearScore } =
    useMatchScores(eventId);

  // 화면에는 시간대 순서를 바꾼 대진·점수를 보여주고, 저장은 원래 시간 기준
  const slotOrderView = useMemo(
    () => (rawGenerated ? applySlotOrder(rawGenerated, rawMatchScores, slotOrder) : null),
    [rawGenerated, rawMatchScores, slotOrder]
  );
  const generated = slotOrderView?.generated ?? null;
  const matchScores = slotOrderView?.scores ?? rawMatchScores;
  const toOriginalTime = slotOrderView?.toOriginalTime ?? ((time: string) => time);

  useEffect(() => {
    if (initialized) return;
    let cancelled = false;

    async function init() {
      const { input: parsedInput, seed: parsedSeed } = parseInputFromSearchParams(searchParams);
      const parsedEventId = parseEventIdFromSearchParams(searchParams);
      let mergedInput = parsedInput;
      let rosterLoaded = false;
      /** 서버에 저장된 시간대 순서 (undefined면 저장된 값 없음 → 링크의 so 사용) */
      let serverSlotOrder: SlotOrder | null | undefined;
      let serverHideTease = false;
      setBracketTitle(
        parsedEventId ? (normalizeBracketTitle(searchParams.get("name")) ?? "") : ""
      );
      /** 자동 대진에서 선수를 바꿔 저장해 둔 배정 */
      let serverManualSchedule: ScheduleMatch[] | null = null;

      // 명단과 대진표를 동시에 요청해 대기 시간을 줄임
      const needsSchedule = parsedInput.mode === "manual" || searchParams.has("seed");
      const persistedPromise =
        parsedEventId && needsSchedule
          ? loadWithRetry(() => fetchEventSchedule(parsedEventId))
          : null;

      if (parsedEventId) {
        const rosterResult = await loadWithRetry(() => fetchEventRoster(parsedEventId));
        if (cancelled) return;
        if (rosterResult.ok && rosterResult.value) {
          mergedInput = mergeRosterIntoInput(parsedInput, rosterResult.value);
          rosterSnapshotRef.current = JSON.stringify(rosterResult.value);
          rosterLoaded = true;
        } else if (!rosterResult.ok && parsedInput.mode === "manual") {
          // 이름 없는 대진표를 보여주면 잘못 저장될 수 있어 막음 (자동 대진은 링크만으로 다시 만들 수 있어 계속 진행)
          setSharedLoadError("선수 명단을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
          setInitialized(true);
          return;
        }
      }

      setInput(mergedInput);
      if (parsedEventId) {
        setEventId(parsedEventId);
      }

      const validationError = validateInput(mergedInput);
      const isManualShared = mergedInput.mode === "manual" && parsedEventId;
      const isAutoShared =
        searchParams.has("seed") && mergedInput.mode !== "manual" && Boolean(parsedEventId);

      if (isManualShared) {
        if (validationError) {
          setSharedLoadError(
            rosterLoaded
              ? validationError
              : "선수 등록 정보를 불러오지 못했습니다. 공유 링크를 다시 확인하거나 잠시 후 다시 시도해주세요."
          );
        } else {
          try {
            const base = generateSchedule(mergedInput, parsedSeed);
            let schedule = base.schedule;
            const persistedResult = await persistedPromise;
            if (cancelled) return;
            // 실패했을 때 빈 대진표를 보여주면 저장된 대진표를 덮어쓸 수 있음
            if (persistedResult && !persistedResult.ok) throw new Error("schedule_load_failed");
            const persisted = persistedResult?.value;
            if (persisted?.mode === "manual") {
              const parsed = parseManualSchedule(persisted.schedule);
              if (parsed) schedule = parsed;
              serverSlotOrder = persisted.slotOrder ?? null;
              setHideTeaseTitles(persisted.hideTeaseTitles === true);
              if (persisted.title !== undefined) setBracketTitle(persisted.title);
            }
            setSeed(parsedSeed);
            setGenerated(rebuildManualGenerated(base, schedule, mergedInput));
          } catch {
            setSharedLoadError("저장된 대진표를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
          }
        }
      } else if (searchParams.has("seed") && mergedInput.mode !== "manual" && !validationError) {
        if (parsedEventId) {
          // 순서 불러오기 실패 시 링크의 순서 사용
          const persistedResult = await persistedPromise;
          if (cancelled) return;
          if (persistedResult?.ok && persistedResult.value) {
            serverSlotOrder = persistedResult.value.slotOrder ?? null;
            serverHideTease = persistedResult.value.hideTeaseTitles === true;
            if (persistedResult.value.title !== undefined) setBracketTitle(persistedResult.value.title);
            if (persistedResult.value.mode === "manual") {
              serverManualSchedule = parseManualSchedule(persistedResult.value.schedule);
            }
          }
        }
        runGenerate(mergedInput, parsedSeed, undefined, parsedEventId);
        if (serverManualSchedule) {
          const saved = serverManualSchedule;
          setGenerated((prev) => (prev ? applyManualSchedule(prev, saved, mergedInput) : prev));
        }
        setHideTeaseTitles(serverHideTease);
      } else if (isAutoShared && validationError) {
        setSharedLoadError(validationError);
      }
      setSlotOrder(
        serverSlotOrder !== undefined ? serverSlotOrder : parseSlotOrder(searchParams.get("so"))
      );
      setInitialized(true);
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [initialized, runGenerate, searchParams]);

  useEffect(() => {
    if (!eventId || !generated) return;

    const refreshRoster = async () => {
      try {
        const roster = await fetchEventRoster(eventId);
        const snapshot = roster ? JSON.stringify(roster) : "";
        if (snapshot === rosterSnapshotRef.current) return;
        rosterSnapshotRef.current = snapshot;
        if (!roster) return;

        const merged = mergeRosterIntoInput(inputRef.current, roster);
        if (rawGeneratedRef.current?.mode === "manual") {
          setInput(merged);
          generatedInputRef.current = merged;
          setGenerated((prev) =>
            prev ? rebuildManualGenerated(prev, prev.schedule, merged) : prev
          );
          return;
        }
        runGenerate(merged, seedRef.current, undefined, eventId);
      } catch {
        // ignore background refresh errors
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshRoster();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [eventId, generated, runGenerate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    trackEvent("page_view", {
      shared: params.has("seed") || (params.get("mode") === "manual" && params.has("eid")),
      mode: params.get("mode") === "team" ? "team" : params.get("mode") === "manual" ? "manual" : "free",
    });
  }, []);

  const schedule = generated?.schedule ?? [];
  const courtCount = input.courtCount;

  const slotMap = useMemo(() => {
    const map = new Map<string, typeof schedule>();
    for (const item of schedule) {
      if (!map.has(item.time)) map.set(item.time, []);
      map.get(item.time)!.push(item);
    }
    return map;
  }, [schedule]);

  const courtFilterOptions = useMemo(
    () => [
      { value: "ALL" as const, label: "전체" },
      ...Array.from({ length: courtCount }, (_, i) => ({
        value: i + 1,
        label: `코트${i + 1}`,
      })),
    ],
    [courtCount]
  );

  const visibleCourts = useMemo(
    () =>
      courtFilter === "ALL"
        ? Array.from({ length: courtCount }, (_, i) => i + 1)
        : [courtFilter],
    [courtCount, courtFilter]
  );

  const takeSnapshot = (): BracketSnapshot | null =>
    rawGenerated
      ? { input: generatedInputRef.current, seed, eventId, generated: rawGenerated, slotOrder, hideTeaseTitles }
      : null;

  /** 모드를 바꾸면 화면의 대진이 지워지므로, 돌아올 수 있게 기록에 남김 */
  const stashCurrent = () => {
    const current = takeSnapshot();
    if (!current) return;
    setHistory(({ items, index }) => ({
      items: items.map((item, i) => (i === index ? current : item)),
      index,
    }));
  };

  /** 지금 대진을 기록에 남기고 새 대진을 만듦 */
  const generateNew = (nextInput: ScheduleInput, nextSeed: number, feedback: GenerationFeedbackType) => {
    if (validateInput(nextInput)) {
      runGenerate(nextInput, nextSeed, feedback);
      return;
    }
    const current = takeSnapshot();
    setHistory(({ items, index }) => {
      const kept = items
        .map((item, i) => (i === index && current ? current : item))
        .filter((item): item is BracketSnapshot => item !== null)
        .slice(-(MAX_HISTORY - 1));
      return { items: [...kept, null], index: kept.length };
    });
    runGenerate(nextInput, nextSeed, feedback);
  };

  const handleHistoryMove = (step: -1 | 1) => {
    const target = history.items[history.index + step];
    const current = takeSnapshot();
    if (!target || !current) return;
    trackEvent(step < 0 ? "이전 대진" : "다음 대진");
    const nextInput = carryNames(target.input, current.input);
    const schedule = rebuildManualGenerated(target.generated, target.generated.schedule, nextInput).schedule;
    const restored =
      target.generated.mode === "manual"
        ? applyManualSchedule(target.generated, schedule, nextInput)
        : generateSchedule(nextInput, target.seed);
    setHistory(({ items, index }) => ({
      items: items.map((item, i) => (i === index ? current : item)),
      index: index + step,
    }));
    setInput(nextInput);
    generatedInputRef.current = nextInput;
    setSeed(target.seed);
    setEventId(target.eventId);
    setGenerated(restored);
    setSlotOrder(target.slotOrder);
    setHideTeaseTitles(target.hideTeaseTitles);
    setCourtFilter("ALL");
    setHighlightedPlayer(null);
    setTitlePlayer(null);
    setAllTitlesOpen(false);
    setCompleteNoticeOpen(false);
    setScoreEditor(null);
    setManualEditor(null);
  };

  /** 여러 대진을 비교해 지금보다 고르게 섞인 대진으로 바꿈 */
  const handleFindFair = async () => {
    if (!rawGenerated || findingFair) return;
    const error = validateInput(input);
    if (error) {
      alert(error);
      return;
    }
    if (
      rawGenerated.mode === "manual" &&
      !window.confirm("직접 바꾼 선수 배정은 새 대진에 옮겨지지 않습니다. 더 공평한 대진을 찾을까요?")
    ) {
      return;
    }
    trackEvent("공평한 대진 찾기");
    setFindingFair(true);
    const startedFrom = rawGenerated;
    try {
      const best = await findFairestInBackground(input, Date.now());
      // 찾는 동안 다른 대진으로 바뀌었으면 덮어쓰지 않음
      if (rawGeneratedRef.current !== startedFrom || inputRef.current !== input) return;
      const sameSettings = JSON.stringify(input) === JSON.stringify(generatedInputRef.current);
      if (sameSettings && best.score >= scoreFairness(startedFrom)) {
        setGenerationToast({ message: `${best.tried}개와 비교해도 지금이 제일 공평해요!`, id: Date.now() });
        return;
      }
      generateNew(input, best.seed, "fair");
      setGenerationToast({ message: `${best.tried}개 중 가장 공평한 대진이에요!`, id: Date.now() });
    } catch {
      alert("공평한 대진을 찾지 못했습니다. 다시 시도해주세요.");
    } finally {
      setFindingFair(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    trackEvent("대진 생성", {
      mode: input.mode,
      courtCount: input.courtCount,
      ...(input.mode === "free"
        ? { maleCount: input.maleCount, femaleCount: input.femaleCount }
        : {
            teamA: input.teamA.name,
            teamB: input.teamB.name,
            teamAMales: input.teamA.maleCount,
            teamAFemales: input.teamA.femaleCount,
            teamBMales: input.teamB.maleCount,
            teamBFemales: input.teamB.femaleCount,
          }),
    });
    generateNew(input, Date.now(), "create");
  };

  const handleRegenerate = () => {
    if (!generated) {
      alert("먼저 대진을 생성해주세요.");
      return;
    }
    if (generated.mode === "manual") {
      const isGrid = input.mode === "manual";
      if (
        !window.confirm(
          isGrid
            ? "배정한 선수 정보가 모두 지워집니다. 격자를 초기화할까요?"
            : "직접 바꾼 선수 배정이 모두 지워집니다. 다시 생성할까요?"
        )
      ) {
        return;
      }
      trackEvent(isGrid ? "격자 초기화" : "다시 생성");
    } else {
      trackEvent("다시 생성");
    }
    generateNew(input, Date.now(), "regenerate");
  };

  /** 대진을 클럽 기록에 연결. 점수는 클럽을 열 때 이 대진에서 읽어 감 */
  const linkToClub = (clubId: string, linkedInput: ScheduleInput) => {
    if (!eventId) return;
    const params = buildScheduleSearchParams(linkedInput, seed, eventId, slotOrder, bracketTitle);
    updateClub(clubId, [{ type: "addEvents", events: [describeEvent(params, bracketTitle)] }]).then(
      () => trackEvent("클럽에 대진 연결"),
      () =>
        setGenerationToast({ message: "클럽 기록에 연결하지 못했어요. 다시 공유해주세요.", id: Date.now() })
    );
  };

  /** 선수등록에서 고른 값이 있으면 그대로, 없으면 등록 선수가 충분할 때만 연결 */
  const findClubToLink = (): string | null => {
    if (clubLink?.eventId === eventId) return clubLink.clubId;
    const club = readKnownClubs()[0];
    return club && countClubPlayers(buildRegistrationFields(input), club.players) >= MIN_CLUB_PLAYERS
      ? club.id
      : null;
  };

  const handleShare = async () => {
    if (!generated) {
      alert("먼저 대진을 생성해주세요.");
      return;
    }

    trackEvent("공유");
    if (!eventId) {
      alert("이벤트 ID가 없습니다. 대진을 다시 생성해주세요.");
      return;
    }

    // 공유 링크로 연 수동 대진은 이미 저장돼 있어, 오래된 화면 내용으로 덮어쓰지 않음
    const alreadySaved = generated.mode === "manual" && isScheduleViewMode;

    if (!alreadySaved) {
      try {
        const roster = rosterFromInput(input);
        await saveEventRoster(eventId, roster);
        rosterSnapshotRef.current = JSON.stringify(roster);
      } catch {
        alert("선수 등록 정보 저장에 실패했습니다.");
        return;
      }
    }

    const localManual = localManualPayload();
    if (localManual && !alreadySaved) {
      try {
        // 이미 저장된 대진표가 있으면 그대로 두고, 없을 때만 화면의 대진표를 저장
        await updateManualSchedule(eventId, localManual, (latest) => latest);
      } catch {
        alert("대진표 저장에 실패했습니다.");
        return;
      }
    }

    const url = buildScheduleShareUrl(input, seed, eventId, slotOrder, bracketTitle);
    rememberCurrentBracket();
    // 남이 공유한 대진을 다시 공유할 때는 내 클럽에 넣지 않음
    const clubId = isScheduleViewMode ? null : findClubToLink();
    if (clubId) linkToClub(clubId, input);
    try {
      const result = await shareScheduleLink(url, bracketTitle);
      setSharedEventId(eventId);
      if (result === "shared") {
        alert("공유했습니다.");
      } else {
        alert("공유 링크를 복사했습니다.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      alert("공유에 실패했습니다.");
    }
  };

  const handleRegistrationSave = async (nextInput: ScheduleInput, clubId: string | null) => {
    if (!eventId) {
      throw new Error("이벤트 ID가 없습니다. 대진을 다시 생성해주세요.");
    }

    setRosterSaving(true);
    try {
      let localManual = localManualPayload();
      if (!localManual && (await fetchEventSchedule(eventId))?.mode === "manual") {
        // 다른 사람이 방금 선수를 바꾼 자동 대진
        localManual = toManualPayload();
      }
      const roster = rosterFromInput(nextInput);
      await saveEventRoster(eventId, roster);
      rosterSnapshotRef.current = JSON.stringify(roster);
      if (rawGenerated && localManual) {
        // 저장된 대진표의 선수 이름도 함께 바꿈
        const saved = await updateManualSchedule(eventId, localManual, (latest) => ({
          ...latest,
          schedule: rebuildManualGenerated(
            rawGenerated,
            parseManualSchedule(latest.schedule) ?? rawGenerated.schedule,
            nextInput
          ).schedule,
        }));
        setInput(nextInput);
        generatedInputRef.current = nextInput;
        applySavedManual(saved, nextInput);
      } else {
        runGenerate(nextInput, seed, undefined, eventId);
      }
      trackEvent("선수등록 저장");
      setClubLink({ eventId, clubId });
      // 공유 전 대진은 다시 만들 수도 있어, 공유할 때 연결함
      if (clubId && (isScheduleViewMode || sharedEventId === eventId)) linkToClub(clubId, nextInput);
      if (!isScheduleViewMode) {
        // 다음 할 일인 대진공유 버튼이 보이게 올려줌
        window.setTimeout(() => actionBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      }
    } finally {
      setRosterSaving(false);
    }
  };

  const handleEditManual = (target: ManualMatchTarget) => {
    trackEvent("수동배정", { time: target.time, court: target.court });
    setManualEditor(target);
  };

  /** 직접 배정했거나 선수를 바꾼 대진이면, 서버에 저장된 대진표가 없을 때 기준으로 쓸 현재 화면의 배정 */
  const localManualPayload = (): PersistedManualSchedule | null =>
    rawGenerated?.mode === "manual" ? toManualPayload() : null;

  /** 현재 화면의 배정 (자동 대진 포함) */
  const toManualPayload = (): PersistedManualSchedule | null =>
    rawGenerated
      ? {
          mode: "manual",
          manualLayout: rawGenerated.manualLayout ?? layoutOfInput(input),
          schedule: rawGenerated.schedule,
          slotOrder,
          hideTeaseTitles,
          ...(bracketTitle ? { title: bracketTitle } : {}),
        }
      : null;

  /** 저장된 최신 대진표(다른 사람이 바꾼 내용 포함)를 화면에 반영 */
  const applySavedManual = (saved: PersistedManualSchedule, nextInput: ScheduleInput) => {
    if (!rawGenerated) return;
    const schedule = parseManualSchedule(saved.schedule) ?? rawGenerated.schedule;
    setGenerated(applyManualSchedule(rawGenerated, schedule, nextInput));
    setSlotOrder(saved.slotOrder ?? null);
    setHideTeaseTitles(saved.hideTeaseTitles === true);
    if (saved.title !== undefined) setBracketTitle(saved.title);
  };

  /** 최신 대진표에서 한 칸만 바꿔 저장. 성공하면 화면도 최신으로 갱신 */
  const saveManualCell = async (
    time: string,
    court: number,
    cell: ScheduleMatch,
    validate?: (schedule: ScheduleMatch[]) => string | null
  ) => {
    // 자동 대진은 처음 선수를 바꿀 때 전체 배정을 함께 저장
    const localManual = toManualPayload();
    if (!rawGenerated || !localManual) return;
    const replaceCell = (latest: PersistedManualSchedule): PersistedManualSchedule => {
      const schedule = parseManualSchedule(latest.schedule) ?? rawGenerated.schedule;
      const error = validate?.(schedule);
      if (error) throw new ManualValidationError(error);
      return {
        ...latest,
        schedule: schedule.map((match) =>
          match.time === time && match.court === court ? cell : match
        ),
      };
    };
    if (!eventId) {
      applySavedManual(replaceCell(localManual), input);
      return;
    }
    await sharedSlotOrder.save(async () => {
      applySavedManual(await updateManualSchedule(eventId, localManual, replaceCell), input);
    });
  };

  const handleManualSave = async (payload: {
    type: MatchType;
    teamA: [string, string];
    teamB: [string, string];
  }) => {
    if (!rawGenerated || !manualEditor) return;
    const targetTime = toOriginalTime(manualEditor.time);

    const { court } = manualEditor;
    const validate = (schedule: ScheduleMatch[]) =>
      validateManualMatchAssignment(
        schedule,
        targetTime,
        court,
        payload.type,
        payload.teamA,
        payload.teamB,
        rawGenerated.males
      );
    const error = validate(rawGenerated.schedule);
    if (error) {
      alert(error);
      return;
    }

    setManualSaving(true);
    try {
      const teamA: [string, string] = [payload.teamA[0].trim(), payload.teamA[1].trim()];
      const teamB: [string, string] = [payload.teamB[0].trim(), payload.teamB[1].trim()];
      const hasPlayers = teamA.some(Boolean) || teamB.some(Boolean);

      await saveManualCell(
        targetTime,
        court,
        hasPlayers
          ? { time: targetTime, court, type: payload.type, teamA, teamB }
          : { time: targetTime, court, pending: true },
        validate
      );
      setManualEditor(null);
      trackEvent("수동배정 저장");
    } catch (error) {
      alert(
        error instanceof ManualValidationError
          ? `다른 사람이 대진표를 바꿔서 저장하지 못했습니다. ${error.message}`
          : "저장하지 못했습니다. 잠시 후 다시 시도해주세요."
      );
    } finally {
      setManualSaving(false);
    }
  };

  const handleManualClear = async () => {
    if (!rawGenerated || !manualEditor) return;
    const targetTime = toOriginalTime(manualEditor.time);

    setManualSaving(true);
    try {
      const { court } = manualEditor;
      await saveManualCell(targetTime, court, { time: targetTime, court, pending: true });
      setManualEditor(null);
      // 점수가 없으면 삭제할 것도 없음
      if (rawMatchScores[makeMatchKey(targetTime, court)]) await clearScore(targetTime, court);
    } catch {
      alert("비우지 못했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setManualSaving(false);
    }
  };

  const handleImageDownload = async () => {
    if (!generated) {
      alert("먼저 대진을 생성해주세요.");
      return;
    }
    if (!exportRef.current) return;

    trackEvent("이미지저장");
    setIsExporting(true);
    try {
      const filename = `tennis-schedule-${input.startTime.replace(":", "")}.png`;
      await exportElementAsImage(exportRef.current, filename);
    } catch {
      alert("이미지 저장에 실패했습니다.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExcelDownload = async () => {
    if (!generated) {
      alert("먼저 대진을 생성해주세요.");
      return;
    }

    setIsExcelExporting(true);
    trackEvent("엑셀저장");
    try {
      const { downloadPrintLayoutExcel } = await import("@/lib/download-excel");
      const filename = `tennis-schedule-${input.startTime.replace(":", "")}.xlsx`;
      await downloadPrintLayoutExcel(input, generated, slotMap, filename);
    } catch {
      alert("엑셀 저장에 실패했습니다.");
    } finally {
      setIsExcelExporting(false);
    }
  };

  const handlePrint = async () => {
    if (!generated) {
      alert("먼저 대진을 생성해주세요.");
      return;
    }

    trackEvent("인쇄", { mobile: isMobileDevice() });

    if (isMobileDevice()) {
      if (!printExportRef.current) return;

      setIsPrintExporting(true);
      try {
        const filename = `tennis-schedule-print-${input.startTime.replace(":", "")}.png`;
        await exportPrintLayoutAsLandscapeImage(printExportRef.current, filename, { pixelRatio: 2 });
      } catch {
        alert("인쇄용 이미지 저장에 실패했습니다.");
      } finally {
        setIsPrintExporting(false);
      }
      return;
    }

    window.print();
  };

  const toggleType = (type: MatchType) => {
    setInput((prev) => {
      const exists = prev.types.includes(type);
      const types = exists ? prev.types.filter((t) => t !== type) : [...prev.types, type];
      const needMale = typesNeedMale(types);
      const needFemale = typesNeedFemale(types);
      const adding = !exists;

      const isFreeStyle = prev.mode === "free" || (prev.mode === "manual" && prev.manualLayout === "free");

      if (isFreeStyle) {
        let maleCount = needMale ? prev.maleCount : 0;
        let femaleCount = needFemale ? prev.femaleCount : 0;
        let maleNames = needMale ? prev.maleNames : [];
        let femaleNames = needFemale ? prev.femaleNames : [];

        if (adding && type === "MD" && maleCount === 0) {
          maleCount = DEFAULT_FREE_DOUBLES_COUNT;
          maleNames = resizeNames(maleNames, maleCount);
        }
        if (adding && type === "WD" && femaleCount === 0) {
          femaleCount = DEFAULT_FREE_DOUBLES_COUNT;
          femaleNames = resizeNames(femaleNames, femaleCount);
        }

        return { ...prev, types, maleCount, maleNames, femaleCount, femaleNames };
      }

      let teamA = { ...prev.teamA };
      let teamB = { ...prev.teamB };

      if (!needMale) {
        teamA = { ...teamA, maleCount: 0, maleNames: [] };
        teamB = { ...teamB, maleCount: 0, maleNames: [] };
      }
      if (!needFemale) {
        teamA = { ...teamA, femaleCount: 0, femaleNames: [] };
        teamB = { ...teamB, femaleCount: 0, femaleNames: [] };
      }

      const teamDefaults = applyTeamRosterDefaultsForTypes(teamA, teamB, types);
      return { ...prev, types, ...teamDefaults };
    });
  };

  /** 시작시간을 바꾸면 진행시간을 유지한 채 종료시간을 옮김 */
  const handleStartTimeChange = (startTime: string) => {
    setInput((prev) => {
      const hours = getDurationHours(prev.startTime, prev.endTime);
      return {
        ...prev,
        startTime,
        endTime: startTime && hours ? endTimeFor(startTime, hours) : prev.endTime,
      };
    });
  };

  const handleDurationHoursChange = (hours: number) => {
    setInput((prev) => ({ ...prev, endTime: endTimeFor(prev.startTime, hours) }));
  };

  const handleEndTimeChange = (endTime: string) => {
    setInput((prev) => ({ ...prev, endTime }));
  };

  const handleMaleCountChange = (maleCount: number) => {
    setInput((prev) => ({
      ...prev,
      maleCount,
      maleNames: resizeNames(prev.maleNames, maleCount),
    }));
  };

  const handleFemaleCountChange = (femaleCount: number) => {
    setInput((prev) => ({
      ...prev,
      femaleCount,
      femaleNames: resizeNames(prev.femaleNames, femaleCount),
    }));
  };

  const handleModeChange = (mode: ScheduleMode) => {
    stashCurrent();
    setInput((prev) => {
      if (mode === "team") {
        const teamDefaults = applyTeamRosterDefaultsForTypes(prev.teamA, prev.teamB, prev.types);
        return { ...prev, mode, ...teamDefaults };
      }
      if (mode === "manual") {
        return { ...prev, mode, manualLayout: prev.manualLayout ?? "free" };
      }
      return { ...prev, mode };
    });
    setHighlightedPlayer(null);
    setGenerated(null);
  };

  const handleManualLayoutChange = (layout: ManualLayout) => {
    stashCurrent();
    setInput((prev) => {
      if (layout === "team") {
        const teamDefaults = applyTeamRosterDefaultsForTypes(prev.teamA, prev.teamB, prev.types);
        return { ...prev, manualLayout: layout, ...teamDefaults };
      }
      return { ...prev, manualLayout: layout };
    });
    setHighlightedPlayer(null);
    setGenerated(null);
  };

  const handleHighlightPlayer = (player: string | null) => {
    setHighlightedPlayer(player);
    if (player) trackEvent("내경기 하이라이트", { player });
  };

  const trackMatchCountSectionToggle = (open: boolean) => {
    trackEvent(open ? "참가자별 경기횟수 펼침" : "참가자별 경기횟수 접기");
  };

  const trackPairStatsSectionToggle = (open: boolean) => {
    trackEvent(open ? "페어상대 통계 펼침" : "페어상대 통계 접기");
  };

  const handleEditScore = (target: ScoreEditorTarget) => {
    trackEvent("점수입력", { time: target.time, court: target.court });
    setScoreEditor(target);
  };

  const slotDraggingRef = useRef(false);
  const sharedSlotOrder = useSharedSlotOrder({
    eventId,
    active: !!rawGenerated,
    paused: !!scoreEditor || !!manualEditor,
    onRemoteOrder: (order) => {
      if (slotDraggingRef.current) return;
      const slotCount = rawGenerated?.slots.length ?? 0;
      setSlotOrder((prev) =>
        formatSlotOrder(resolveSlotOrder(prev, slotCount)) ===
        formatSlotOrder(resolveSlotOrder(order, slotCount))
          ? prev
          : order
      );
    },
    onRemoteHideTease: setHideTeaseTitles,
    onRemoteTitle: setBracketTitle,
    onRemoteManual: (payload) => {
      if (slotDraggingRef.current) return;
      const remote = parseManualSchedule(payload.schedule);
      if (!remote) return;
      setGenerated((prev) => {
        if (!prev) return prev;
        const isSame =
          prev.mode === "manual" &&
          JSON.stringify(parseManualSchedule(prev.schedule)) === JSON.stringify(remote);
        return isSame ? prev : applyManualSchedule(prev, remote, inputRef.current);
      });
    },
  });

  /** 바뀐 순서를 이벤트에 저장해 링크를 가진 모든 사람에게 반영 */
  const persistSlotOrder = async (order: SlotOrder | null) => {
    if (!eventId || !rawGenerated) return;
    try {
      const localManual = localManualPayload();
      await sharedSlotOrder.save(() =>
        localManual
          ? // 다른 사람이 배정한 내용을 덮어쓰지 않도록 최신 대진에 순서만 반영
            updateManualSchedule(eventId, localManual, (latest) => ({ ...latest, slotOrder: order }))
          : saveEventSchedule(eventId, { mode: "auto", slotOrder: order, hideTeaseTitles })
      );
    } catch {
      alert("시간대 순서를 저장하지 못했습니다. 다른 사람에게는 반영되지 않을 수 있습니다.");
    }
  };

  /** 놀리는 칭호 설정을 이벤트에 저장해 모두에게 같은 칭호가 보이게 함 */
  const handleToggleTease = async (allow: boolean) => {
    if (!eventId || !rawGenerated) return;
    const hide = !allow;
    setHideTeaseTitles(hide);
    setSavingTease(true);
    trackEvent(allow ? "놀리는 카드 켜기" : "놀리는 카드 끄기");
    try {
      const localManual = localManualPayload();
      await sharedSlotOrder.save(() =>
        localManual
          ? updateManualSchedule(eventId, localManual, (latest) => ({ ...latest, hideTeaseTitles: hide }))
          : saveEventSchedule(eventId, { mode: "auto", slotOrder, hideTeaseTitles: hide })
      );
    } catch {
      setHideTeaseTitles(!hide);
      alert("카드 설정을 저장하지 못했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSavingTease(false);
    }
  };

  /** 대진 이름을 이벤트에 저장해 링크를 가진 모두에게 보여줌 */
  const handleTitleSave = async (title: string): Promise<boolean> => {
    if (!eventId || !rawGenerated) return false;
    try {
      const localManual = localManualPayload();
      await sharedSlotOrder.save(() =>
        localManual
          ? updateManualSchedule(eventId, localManual, (latest) => ({ ...latest, title }))
          : saveEventSchedule(eventId, { mode: "auto", slotOrder, hideTeaseTitles, title })
      );
      setBracketTitle(title);
      trackEvent("대진 이름 저장");
      return true;
    } catch {
      alert("대진 이름을 저장하지 못했습니다. 잠시 후 다시 시도해주세요.");
      return false;
    }
  };

  const handleMoveSlot = (fromTime: string, toTime: string) => {
    if (!generated) return;
    const from = generated.slots.indexOf(fromTime);
    const to = generated.slots.indexOf(toTime);
    if (from < 0 || to < 0 || from === to) return;
    const next = moveSlot(resolveSlotOrder(slotOrder, generated.slots.length), from, to);
    setSlotOrder(next);
    setScoreEditor(null);
    setManualEditor(null);
    void persistSlotOrder(next);
    trackEvent("시간대 이동", { from: fromTime, to: toTime });
  };

  const handleResetSlotOrder = () => {
    setSlotOrder(null);
    void persistSlotOrder(null);
    trackEvent("시간대 순서 초기화");
  };

  const slotDrag = useSlotDrag({
    times: generated?.slots ?? [],
    enabled: !!generated && !isExporting && !isPrintExporting,
    onMove: handleMoveSlot,
  });
  slotDraggingRef.current = slotDrag.draggingTime !== null;
  const slotOrderChanged = !isIdentitySlotOrder(slotOrder);
  const slotDropClass = (time: string) => {
    const position: SlotDropPosition | null = slotDrag.dropPosition(time);
    return position ? `slot-drop-${position}` : "";
  };
  const slotTimeHandleProps = (time: string) => ({
    onMouseDown: (e: ReactMouseEvent) => slotDrag.onMouseDown(time, e),
    onTouchStart: (e: ReactTouchEvent) => slotDrag.onTouchStart(time, e),
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
    title: "끌어서 시간대 순서 바꾸기",
  });

  const highlightPlayers = useMemo(
    () => generated?.playerStats.map((s) => s.player) ?? [],
    [generated?.playerStats]
  );

  const playerScoreRankingGroups = useMemo(() => {
    if (!generated || !hasRecordedScores(matchScores)) return [];
    if (isTeamStyleSchedule(generated) && generated.teamInfo) {
      return computeTeamScoreRankingGroups(
        generated.schedule,
        matchScores,
        generated.teamInfo
      );
    }
    return [
      computeFreeScoreRankingGroups(
        generated.schedule,
        matchScores,
        generated.males,
        generated.females
      ),
    ];
  }, [generated, matchScores]);

  const showScoreRankings =
    playerScoreRankingGroups.length > 0 && hasScoreRankingEntries(playerScoreRankingGroups);

  const teamScoreTotals = useMemo(() => {
    if (!generated?.teamInfo || !hasRecordedScores(matchScores)) return [];
    return computeTeamScoreTotals(generated.schedule, matchScores, generated.teamInfo);
  }, [generated, matchScores]);

  const allMatchesScored = useMemo(() => {
    if (!generated) return false;
    return areAllMatchesScored(generated.schedule, matchScores);
  }, [generated, matchScores]);

  const playerTitles = useMemo(
    () =>
      generated && allMatchesScored
        ? computePlayerTitles(generated.schedule, matchScores, {
            matchMinutes: input.matchMinutes,
            allowTease: !hideTeaseTitles,
            eventKey: eventId ?? "",
          })
        : null,
    [generated, matchScores, allMatchesScored, input.matchMinutes, hideTeaseTitles, eventId]
  );
  const selectedTitle = titlePlayer ? playerTitles?.get(titlePlayer) : undefined;
  const titleList = useMemo(
    () =>
      playerTitles && generated
        ? [...generated.males, ...generated.females].flatMap((player) => playerTitles.get(player) ?? [])
        : null,
    [playerTitles, generated]
  );
  const playableMatches = schedule.filter((m) => !m.empty && m.teamA && m.teamB);
  const scoredMatchCount = playableMatches.filter((m) =>
    getScoreForSlot(matchScores, m.time, m.court)
  ).length;
  const getTitleDisplayName = (player: string) =>
    generated?.teamInfo
      ? formatPlayerShortName(player, getTeamNameForPlayer(player, generated.teamInfo))
      : player;

  // 마지막 점수가 들어오면(다른 사람이 입력한 경우 포함) 기기마다 한 번 알림
  const editorOpen = !!scoreEditor || !!manualEditor || registrationOpen || mySheetOpen;

  const isScheduleViewMode =
    searchParams.has("seed") ||
    (searchParams.get("mode") === "manual" && searchParams.has("eid"));

  // 공유받은 대진에서 내가 누구인지 (이 기기에만 저장)
  const chosen = myChoice && myChoice.eventId === eventId ? myChoice.player : null;
  const me =
    isScheduleViewMode && chosen && generated && [...generated.males, ...generated.females].includes(chosen)
      ? chosen
      : null;
  const lastName = useMemo(() => (mySheetOpen ? readLastName() : null), [mySheetOpen]);
  const mySuggestion = useMemo(() => {
    if (!mySheetOpen || !generated || !lastName || me) return null;
    const found = [...generated.males, ...generated.females].filter((p) => getTitleDisplayName(p) === lastName);
    return found.length === 1 ? { player: found[0], name: lastName } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 이름 표시는 generated에서만 나옴
  }, [mySheetOpen, generated, lastName, me]);

  useEffect(() => {
    if (eventId) setMyChoice({ eventId, player: readMyPlayer(eventId) });
  }, [eventId]);

  // 처음 연 대진이면 한 번 물어봄. 고른 이름이 명단에서 사라졌을 때(이름 변경)도 다시 물어봄
  const hasNamedPlayers = useMemo(() => describeInput(input).names.length > 0, [input]);
  /** 막 만든 대진에 아직 이름이 없으면 선수등록으로 안내 */
  const longRuns = useMemo(
    () => (generated && !isScheduleViewMode ? findLongRuns(generated) : null),
    [generated, isScheduleViewMode]
  );
  const suggestShare =
    !isScheduleViewMode &&
    !!generated &&
    !!eventId &&
    hasNamedPlayers &&
    sharedEventId !== eventId &&
    generated.schedule.some((m) => !m.empty && m.teamA && m.teamB);
  const suggestRegistration = !isScheduleViewMode && !!generated && !!eventId && !hasNamedPlayers;
  const shouldAskPlayer =
    isScheduleViewMode &&
    initialized &&
    !!generated &&
    scoresLoaded &&
    myChoice?.eventId === eventId &&
    chosen !== GUEST &&
    !me &&
    hasNamedPlayers;
  const askedPlayerRef = useRef<string | null>(null);
  useEffect(() => {
    if (!shouldAskPlayer || !eventId || askedPlayerRef.current === eventId) return;
    // 카카오톡은 곧 기본 브라우저로 넘어가므로 거기서 물어봄
    if (detectInstallEnvironment().startsWith("kakao")) return;
    const timer = window.setInterval(() => {
      // 다른 창이 떠 있으면 닫힐 때까지 기다림
      if (document.querySelector('[role="dialog"]')) return;
      window.clearInterval(timer);
      askedPlayerRef.current = eventId;
      // 이미 끝난 대진이면 이 창이 완료 창을 대신함 (고르면 바로 결과 카드)
      if (allMatchesScored) markCompletionSeen(eventId);
      setMySheetOpen(true);
    }, 700);
    return () => window.clearInterval(timer);
  }, [shouldAskPlayer, eventId, allMatchesScored]);

  const chooseMyPlayer = (player: string, name: string) => {
    if (!eventId) return;
    saveMyPlayer(eventId, player, name);
    setMyChoice({ eventId, player });
    setMySheetOpen(false);
    setHighlightedPlayer(null);
    if (player !== GUEST && allMatchesScored) setTitlePlayer(player);
    trackEvent(player === GUEST ? "게스트 선택" : "선수 선택");
  };
  const closeMySheet = useCallback(() => setMySheetOpen(false), []);
  const myNext = me && generated ? findMyNextMatch(generated, matchScores, me) : null;
  useEffect(() => {
    if (!eventId || !allMatchesScored || editorOpen) return;
    if (completionShownRef.current === eventId || hasSeenCompletion(eventId)) return;
    // 곧 이름을 물어볼 거면 창이 두 번 뜨지 않게 함
    const willAsk =
      shouldAskPlayer &&
      askedPlayerRef.current !== eventId &&
      !detectInstallEnvironment().startsWith("kakao");
    if (willAsk) return;
    completionShownRef.current = eventId;
    markCompletionSeen(eventId);
    setCompleteNoticeOpen(true);
  }, [eventId, allMatchesScored, editorOpen, shouldAskPlayer]);

  // 새 점수가 들어오면(다른 사람이 입력한 경우 포함) 1등 교체 같은 소식을 잠깐 보여줌
  const [scoreMoments, setScoreMoments] = useState<QueuedMoment[]>([]);
  const momentBatchRef = useRef(0);
  const momentBaseRef = useRef<{ eventId: string; scores: MatchScores } | null>(null);
  useEffect(() => {
    if (!eventId || !rawGenerated || !scoresLoaded) return;
    const base = momentBaseRef.current;
    if (base?.eventId !== eventId) {
      momentBaseRef.current = { eventId, scores: rawMatchScores };
      setScoreMoments([]);
      return;
    }
    // 입력 중이거나 화면을 안 보고 있으면 기준을 그대로 두고, 돌아왔을 때 비교
    if (editorOpen || document.visibilityState !== "visible") return;
    momentBaseRef.current = { eventId, scores: rawMatchScores };
    if (allMatchesScored) {
      setScoreMoments([]);
      return;
    }
    // 내 차례는 화면에 보이는(순서를 바꾼) 대진 기준으로 셈
    const mine = me
      ? findMyMoments(
          applySlotOrder(rawGenerated, rawMatchScores, slotOrder).generated,
          applySlotOrder(rawGenerated, base.scores, slotOrder).scores,
          applySlotOrder(rawGenerated, rawMatchScores, slotOrder).scores,
          me
        )
      : [];
    const everyone = findScoreMoments(rawGenerated, base.scores, rawMatchScores, {
      allowTease: !hideTeaseTitles,
    });
    // 내 소식을 먼저 다 보여준 다음 전체 소식을 보여줌
    const found = [...mine, ...everyone];
    if (found.length === 0) return;
    // 점수를 연달아 넣어도 아직 못 본 소식이 사라지지 않게 뒤에 이어 붙임
    momentBatchRef.current += 1;
    const batch = momentBatchRef.current;
    setScoreMoments((prev) =>
      [...prev, ...found.map((m) => ({ ...m, key: `${batch}-${m.id}` }))].slice(-MAX_QUEUED_MOMENTS)
    );
    trackEvent("경기 소식", { moments: found.map((m) => m.id.split("-")[0]).join(",") });
  }, [eventId, rawGenerated, scoresLoaded, rawMatchScores, editorOpen, allMatchesScored, hideTeaseTitles, me, slotOrder]);
  const closeScoreMoment = useCallback(
    (key: string) => setScoreMoments((prev) => prev.filter((m) => m.key !== key)),
    []
  );

  const closeCompleteNotice = useCallback(() => setCompleteNoticeOpen(false), []);
  const closeTitleSheet = useCallback(() => setTitlePlayer(null), []);
  const closeAllTitles = useCallback(() => setAllTitlesOpen(false), []);
  const showResultSection = (sectionId: string) => {
    setCompleteNoticeOpen(false);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const doubleFaultGroups = useMemo(() => {
    if (!generated || !hasRecordedDoubleFaults(matchScores)) return [];
    if (isTeamStyleSchedule(generated) && generated.teamInfo) {
      return computeTeamDoubleFaultGroups(
        generated.schedule,
        matchScores,
        generated.males,
        generated.teamInfo
      );
    }
    return [computeFreeDoubleFaultGroups(generated.schedule, matchScores, generated.males, generated.females)];
  }, [generated, matchScores]);

  const showDoubleFaultStats =
    doubleFaultGroups.length > 0 && hasDoubleFaultEntries(doubleFaultGroups);

  /** 이 기기의 "최근 본 대진"에 넣음 */
  const rememberCurrentBracket = () => {
    if (!eventId || !generated) return;
    rememberBracket({
      eventId,
      query: buildScheduleSearchParams(input, seed, eventId, null, bracketTitle).toString(),
      title: bracketTitle,
      ...describeInput(input),
      viewedAt: Date.now(),
    });
  };
  const hasBracket = !!generated;

  useEffect(() => {
    if (isScheduleViewMode && initialized && hasBracket) rememberCurrentBracket();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 대진을 열었을 때와 이름·명단이 바뀔 때만 기록
  }, [isScheduleViewMode, initialized, hasBracket, eventId, bracketTitle, input]);

  useEffect(() => {
    setIsInstalledApp(detectInstallEnvironment() === "installed");
  }, []);

  const showFreeRoster =
    input.mode === "free" || (input.mode === "manual" && input.manualLayout === "free");
  const showTeamRoster =
    input.mode === "team" || (input.mode === "manual" && input.manualLayout === "team");

  const highlightActive = !!highlightedPlayer && !isExporting;

  const needsMale = input.types.includes("MD") || input.types.includes("MXD");
  const needsFemale = input.types.includes("WD") || input.types.includes("MXD");
  const maxCourtsHint = formatMaxCourtsHint(input);

  const matchCount = generated?.schedule.filter((m) => !m.empty).length ?? 0;
  const teamSummary =
    generated && isTeamStyleSchedule(generated) && generated.teamInfo
      ? formatTeamSummary(
          generated.teamInfo.teamAName,
          generated.teamInfo.teamBName,
          input.teamA.maleCount,
          input.teamA.femaleCount,
          input.teamB.maleCount,
          input.teamB.femaleCount,
          matchCount,
          generated.teamInfo.teamATotalMatches,
          generated.teamInfo.teamBTotalMatches
        )
      : null;

  return (
    <main className="mx-auto w-full max-w-[1120px] p-4">
      <header className="no-print mb-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="app-title mb-0 flex min-w-0 items-center gap-2">
            <span className="app-title-icon">
              <TennisBallIcon className="h-[1.35rem] w-[1.35rem]" />
            </span>
            <span className="app-title-text">테니스 대진표 생성기</span>
          </h1>
          <div className="flex shrink-0 items-center gap-1.5">
            <InstallAppButton />
            <FeedbackButton />
          </div>
        </div>
      </header>

      {!isScheduleViewMode && (
        <div className="home-cards no-print">
          <ClubHomeCard />
          <MatchRequestBanner />
        </div>
      )}

      {!isScheduleViewMode && <RecentBrackets />}

      {/* 설치한 앱에는 뒤로 가기 버튼이 없어 목록으로 가는 길을 둠 */}
      {isScheduleViewMode && isInstalledApp && (
        <a href={`/${RECENT_HASH}`} className="no-print btn btn-ghost btn-compact mb-3 inline-flex">
          ‹ 최근 본 대진
        </a>
      )}

      {!isScheduleViewMode && (
      <section className="no-print mb-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
        <div className="mode-segment-row mb-3">
          <div className="mode-segmented">
            {MODE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => handleModeChange(value)}
                className={`mode-segment ${input.mode === value ? "mode-segment--active" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
          <TutorialButton />
          {input.mode === "manual" && (
            <div className="mode-segmented mode-segmented--compact">
              {MANUAL_LAYOUT_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleManualLayoutChange(value)}
                  className={`mode-segment mode-segment--compact ${input.manualLayout === value ? "mode-segment--active" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mb-3">
          <p className="mb-2 text-xs font-semibold text-[var(--muted)]">경기 유형</p>
          <div className="type-chip-group">
            {TYPE_OPTIONS.map(({ value, label }) => {
              const active = input.types.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={(e) => {
                    toggleType(value);
                    e.currentTarget.blur();
                  }}
                  className={`type-chip ${active ? "type-chip--active" : ""}`}
                  aria-pressed={active}
                >
                  <span>{label}</span>
                  <MatchTypeIcon type={value} />
                </button>
              );
            })}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-3">
          <div className="setup-grid setup-grid--pair col-span-full">
            <DurationStepper
              startTime={input.startTime}
              endTime={input.endTime}
              onChange={handleDurationHoursChange}
            />
            <NumberStepper
              label="코트 수"
              value={input.courtCount}
              min={1}
              highlighted={!!maxCourtsHint}
              onChange={(courtCount) => setInput((prev) => ({ ...prev, courtCount }))}
            />
          </div>
          <div className="setup-grid col-span-full">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.92rem]">시작시간</span>
              <input
                type="time"
                required
                value={input.startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="form-control-input w-full rounded-lg border border-[var(--line)] bg-white px-2 py-2.5 text-[0.92rem]"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.92rem]">종료시간</span>
              <input
                type="time"
                required
                value={input.endTime}
                onChange={(e) => handleEndTimeChange(e.target.value)}
                className="form-control-input w-full rounded-lg border border-[var(--line)] bg-white px-2 py-2.5 text-[0.92rem]"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.92rem]">한 경기(분)</span>
              <input
                type="number"
                min={10}
                step={5}
                required
                value={input.matchMinutes}
                onChange={(e) => setInput((prev) => ({ ...prev, matchMinutes: Number(e.target.value) }))}
                className="form-control-input w-full rounded-lg border border-[var(--line)] bg-white px-2 py-2.5 text-[0.92rem] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </label>
          </div>
          {showFreeRoster && (needsFemale || needsMale) && (
            <div className="setup-grid setup-grid--pair col-span-full">
              {needsFemale && (
                <NumberStepper
                  label="여성 인원"
                  value={input.femaleCount}
                  min={0}
                  highlighted={!!maxCourtsHint}
                  onChange={handleFemaleCountChange}
                />
              )}
              {needsMale && (
                <NumberStepper
                  label="남성 인원"
                  value={input.maleCount}
                  min={0}
                  highlighted={!!maxCourtsHint}
                  onChange={handleMaleCountChange}
                />
              )}
            </div>
          )}
          {maxCourtsHint && (
            <p className="court-capacity-hint col-span-full">{maxCourtsHint}</p>
          )}
          {showFreeRoster ? (
            input.mode === "manual" &&
            (needsMale || needsFemale) && (
              <p className="col-span-full m-0 text-sm text-[var(--muted)]">
                빈 대진표가 만들어지면 코트·시간을 눌러 선수를 배정하세요.
              </p>
            )
          ) : showTeamRoster ? (
            <div className="col-span-full space-y-3">
              <TeamRosterForm
                roster={input.teamA}
                showMale={needsMale}
                showFemale={needsFemale}
                highlighted={!!maxCourtsHint}
                onChange={(teamA) => setInput((prev) => ({ ...prev, teamA }))}
              />
              <TeamRosterForm
                roster={input.teamB}
                showMale={needsMale}
                showFemale={needsFemale}
                highlighted={!!maxCourtsHint}
                onChange={(teamB) => setInput((prev) => ({ ...prev, teamB }))}
              />
              {input.mode === "team" ? (
                <p className="m-0 text-sm text-[var(--muted)]">
                  팀 인원이 다르면 인원이 적은 팀 선수에게 경기가 더 많이 배정될 수 있어요.
                </p>
              ) : (
                <p className="m-0 text-sm text-[var(--muted)]">
                  빈 대진표가 만들어지면 코트·시간을 눌러 선수를 배정하세요.
                </p>
              )}
            </div>
          ) : null}

          {input.mode !== "manual" && hasAllMatchTypes(input.types) && (
            <div className="setup-grid setup-grid--pair col-span-full">
              <NumberStepper
                label="인당 최소 혼복"
                value={input.mxdMin ?? null}
                min={1}
                emptyLabel="자동"
                onChange={(mxdMin) =>
                  setInput((prev) => ({
                    ...prev,
                    mxdMin,
                    mxdMax:
                      mxdMin !== null && prev.mxdMax != null && prev.mxdMax < mxdMin
                        ? mxdMin
                        : prev.mxdMax,
                  }))
                }
              />
              <NumberStepper
                label="인당 최대 혼복"
                value={input.mxdMax ?? null}
                min={1}
                emptyLabel="자동"
                onChange={(mxdMax) =>
                  setInput((prev) => ({
                    ...prev,
                    mxdMax,
                    mxdMin:
                      mxdMax !== null && prev.mxdMin != null && prev.mxdMin > mxdMax
                        ? mxdMax
                        : prev.mxdMin,
                  }))
                }
              />
            </div>
          )}

          <div ref={actionBtnRef} className="action-btn-row col-span-full">
            <button
              type="submit"
              className={`btn btn-primary ${generateFlash === "create" ? "generation-btn-flash" : ""}`}
            >
              {input.mode === "manual" ? "격자 생성" : "대진 생성"}
            </button>
            <button
              type="button"
              onClick={handleRegenerate}
              className={`btn btn-secondary ${generateFlash === "regenerate" ? "generation-btn-flash" : ""}`}
            >
              {input.mode === "manual" ? "격자 초기화" : "다시 생성"}
            </button>
            <ScheduleExportActions
              onShare={handleShare}
              onImageDownload={handleImageDownload}
              onExcelDownload={handleExcelDownload}
              onPrint={handlePrint}
              isExporting={isExporting}
              isExcelExporting={isExcelExporting}
              isPrintExporting={isPrintExporting}
              shareHintId={suggestShare ? "share-hint" : undefined}
            />
          </div>
          {suggestShare && (
            <NextStepHint id="share-hint" className="register-hint--share">
              이제 대진공유로 카톡에 보내세요!
            </NextStepHint>
          )}
          {generated && (
            <BracketTools
              onFindFair={input.mode === "manual" ? null : () => void handleFindFair()}
              findingFair={findingFair}
              position={history.index + 1}
              total={history.items.length}
              onMove={handleHistoryMove}
            >
              {longRuns && (
                <p className="bracket-tools__notice">
                  {getTitleDisplayName(longRuns.players[0])}님
                  {longRuns.players.length > 1 && ` 외 ${longRuns.players.length - 1}명`}이 {longRuns.run}경기를 쉬지 않고
                  이어 뛰어요.
                </p>
              )}
            </BracketTools>
          )}
        </form>
      </section>
      )}

      {mySheetOpen && generated && (
        <MyPlayerSheet
          generated={generated}
          suggestion={mySuggestion}
          selected={me}
          finished={allMatchesScored}
          onSelect={chooseMyPlayer}
          onGuest={() => chooseMyPlayer(GUEST, "")}
          onClose={closeMySheet}
        />
      )}

      {scoreMoments.length > 0 && !editorOpen && (
        <ScoreMomentToasts moments={scoreMoments} onClose={closeScoreMoment} />
      )}

      {generationToast && (
        <GenerationToast
          key={generationToast.id}
          message={generationToast.message}
          onClose={() => setGenerationToast(null)}
        />
      )}

      {isScheduleViewMode && !initialized && (
        <section
          role="status"
          className="no-print mb-3 flex flex-col items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-10"
        >
          <span
            aria-hidden="true"
            className="h-8 w-8 animate-spin rounded-full border-[3px] border-[var(--line)] border-t-[var(--muted)]"
          />
          <p className="m-0 text-sm font-semibold text-[var(--muted)]">대진표 불러오는 중…</p>
        </section>
      )}

      {isScheduleViewMode && initialized && !generated && sharedLoadError && (
        <section className="no-print mb-3 rounded-xl border border-[#f5c6c6] bg-[#fff5f5] p-4">
          <p className="m-0 text-sm font-semibold text-[#c0392b]">공유 대진표를 불러오지 못했습니다.</p>
          <p className="m-0 mt-1 text-sm text-[var(--muted)]">{sharedLoadError}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSharedLoadError(null);
                setInitialized(false);
              }}
            >
              다시 시도
            </button>
            <a href={`/${TUTORIAL_HASH}`} className="btn btn-ghost inline-flex">
              나도 생성하기
            </a>
          </div>
        </section>
      )}

      {isScheduleViewMode && generated && (
        <section className="schedule-view-toolbar no-print mb-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
          <ScheduleExportActions
            className="schedule-view-toolbar__exports"
            onShare={handleShare}
            onImageDownload={handleImageDownload}
            onExcelDownload={handleExcelDownload}
            onPrint={handlePrint}
            isExporting={isExporting}
            isExcelExporting={isExcelExporting}
            isPrintExporting={isPrintExporting}
          />
          {/* 보던 대진의 선수·이벤트가 남지 않도록 페이지를 새로 엶 */}
          <a
            href={`/${TUTORIAL_HASH}`}
            className="btn btn-primary schedule-view-toolbar__create"
            onClick={() => trackEvent("나도 생성하기")}
          >
            나도 생성하기
          </a>
        </section>
      )}

      {generated && (
        <div
          ref={exportRef}
          className={`screen-only ${resultsPulse ? "generation-results-pulse" : ""}`}
        >
          {!isScheduleViewMode && (
            <>
              <CollapsibleSection
                title="참가자별 경기 횟수"
                summary={summarizeMatchCounts(generated.playerStats)}
                className={`mb-2 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 ${statsGlow ? "stats-glow" : ""}`}
                onOpenChange={trackMatchCountSectionToggle}
              >
                <PlayerMatchCountSummary
                  stats={generated.playerStats}
                  males={generated.males}
                  highlightedPlayer={highlightedPlayer}
                  onHighlightPlayer={handleHighlightPlayer}
                />
              </CollapsibleSection>
              <CollapsibleSection
                title="페어/상대 통계"
                summary={summarizePairs(generated.playerStats)}
                className={`mb-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 ${statsGlow ? "stats-glow stats-glow--second" : ""}`}
                onOpenChange={trackPairStatsSectionToggle}
              >
                <PlayerStatsBars
                  stats={generated.playerStats}
                  males={generated.males}
                  mode={generated.mode}
                  teamInfo={generated.teamInfo}
                  highlightedPlayer={highlightedPlayer}
                  onHighlightPlayer={handleHighlightPlayer}
                />
              </CollapsibleSection>
            </>
          )}

          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <BracketTitle key={eventId} title={bracketTitle} onSave={handleTitleSave} />
              {eventId && (
                <button
                  type="button"
                  className={`btn btn-primary btn-compact shrink-0 ${suggestRegistration ? "register-highlight" : ""}`}
                  aria-describedby={suggestRegistration ? "register-hint" : undefined}
                  onClick={() => {
                    trackEvent("선수등록");
                    setRegistrationOpen(true);
                  }}
                >
                  선수등록
                </button>
              )}
            </div>
            {suggestRegistration && (
              <NextStepHint id="register-hint" className="export-exclude">
                {input.mode === "manual"
                  ? "선수등록을 먼저 하면 이름을 골라 배정할 수 있어요!"
                  : "선수등록하고 이름으로 한눈에 보세요!"}
              </NextStepHint>
            )}
            {isScheduleViewMode && (
              <div className="my-player-bar export-exclude">
                {me ? (
                  <>
                    <p>
                      <strong>{getTitleDisplayName(me)}님</strong>
                      <button type="button" className="my-player-bar__change" onClick={() => setMySheetOpen(true)}>
                        변경
                      </button>
                      <br />
                      {myNext
                        ? `${myNext.slotsAhead === 0 ? "지금 차례" : "다음 경기"} ${myNext.time} 코트${myNext.court} · ${getTitleDisplayName(myNext.partner)}님과`
                        : allMatchesScored
                          ? "모든 경기가 끝났어요."
                          : "내 경기를 모두 마쳤어요."}
                    </p>
                    {allMatchesScored ? (
                      <button type="button" className="btn btn-primary btn-compact" onClick={() => setTitlePlayer(me)}>
                        내 카드 보기
                      </button>
                    ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-compact"
                      aria-pressed={highlightedPlayer === me}
                      onClick={() => setHighlightedPlayer((prev) => (prev === me ? null : me))}
                    >
                      {highlightedPlayer === me ? "전체 보기" : "내 경기만"}
                    </button>
                    )}
                  </>
                ) : (
                  <>
                    <p>
                      {allMatchesScored
                        ? "내 이름을 고르면 결과 카드를 보여드려요."
                        : "내 이름을 고르면 차례를 알려드려요."}
                    </p>
                    <button type="button" className="btn btn-ghost btn-compact" onClick={() => setMySheetOpen(true)}>
                      이름 고르기
                    </button>
                  </>
                )}
              </div>
            )}
            <PlayerHighlightChips
              players={highlightPlayers}
              selectedPlayer={highlightedPlayer}
              onSelect={handleHighlightPlayer}
              mode={generated.mode}
              teamInfo={generated.teamInfo}
              males={generated.males}
            />
            {courtCount > 1 && (
              <div className="export-exclude mb-3">
                <div className="flex flex-wrap gap-1.5">
                  {courtFilterOptions.map(({ value, label }) => (
                    <button
                      key={String(value)}
                      type="button"
                      onClick={() => setCourtFilter(value)}
                      className={`rounded-full border px-3 py-1.5 text-[0.86rem] ${getFilterChipClass(courtFilter === value)}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="export-exclude mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="m-0 text-xs text-[var(--muted)]">
                <span className="hidden md:inline">시간을 끌어서 시간대 순서를 바꿀 수 있어요.</span>
                <span className="md:hidden">시간대를 꾹 눌러 끌면 순서를 바꿀 수 있어요.</span>
              </p>
              {slotOrderChanged && (
                <button type="button" className="btn btn-compact shrink-0" onClick={handleResetSlotOrder}>
                  순서 초기화
                </button>
              )}
            </div>

            <div
              className={`hidden overflow-x-auto md:block ${slotDrag.draggingTime ? "slot-dragging-active" : ""}`.trim()}
            >
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)]">
                    <th className="min-w-[90px] p-2 text-left text-sm font-semibold text-[var(--muted)]">
                      시간
                    </th>
                    {visibleCourts.map((court) => (
                      <th
                        key={court}
                        className="min-w-[160px] p-2 text-left text-sm font-semibold text-[var(--muted)]"
                      >
                        코트{court}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...slotMap.entries()].map(([time, list]) => {
                    const isRest =
                      highlightActive &&
                      isRestSlotForPlayer(list, highlightedPlayer, visibleCourts);

                    const dropClass = slotDropClass(time);
                    const rowClass = slotDrag.draggingTime === time ? "opacity-45" : "";
                    const timeLabel = (
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden className="slot-drag-handle__grip export-exclude">
                          ⋮⋮
                        </span>
                        {time}
                      </span>
                    );

                    if (isRest) {
                      return (
                        <tr
                          key={time}
                          data-slot-time={time}
                          className={`border-b border-[var(--line)] bg-[#f8fafc] ${rowClass}`.trim()}
                        >
                          <th
                            className={`schedule-desktop-time slot-drag-handle p-2 text-left text-sm font-semibold text-[var(--muted)] ${dropClass}`.trim()}
                            {...slotTimeHandleProps(time)}
                          >
                            {timeLabel}
                          </th>
                          <td
                            colSpan={visibleCourts.length}
                            className={`schedule-desktop-cell p-2 align-middle ${dropClass}`.trim()}
                          >
                            <RestTimeView />
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={time}
                        data-slot-time={time}
                        className={`border-b border-[var(--line)] ${rowClass}`.trim()}
                      >
                        <th
                          className={`schedule-desktop-time slot-drag-handle p-2 text-left text-sm font-semibold ${dropClass}`.trim()}
                          {...slotTimeHandleProps(time)}
                        >
                          {timeLabel}
                        </th>
                        {visibleCourts.map((court) => {
                          const match = list.find((x) => x.court === court);
                          return (
                            <td
                              key={court}
                              className={`schedule-desktop-cell p-2 align-middle ${dropClass}`.trim()}
                            >
                              <ScheduleSlotCell
                                className="p-1"
                                time={time}
                                court={court}
                                match={match}
                                teamInfo={generated.teamInfo}
                                highlightedPlayer={highlightActive ? highlightedPlayer : null}
                                score={getScoreForSlot(matchScores, time, court)}
                                manualMode
                                onEditScore={handleEditScore}
                                onEditManual={handleEditManual}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-2.5 md:hidden">
              <MobileScheduleByTime
                slots={[...slotMap.entries()]}
                visibleCourts={visibleCourts}
                teamInfo={generated.teamInfo}
                highlightedPlayer={highlightedPlayer}
                highlightActive={highlightActive}
                matchScores={matchScores}
                manualMode
                onEditScore={handleEditScore}
                onEditManual={handleEditManual}
                draggingTime={slotDrag.draggingTime}
                dropClassFor={slotDropClass}
                onSlotTouchStart={slotDrag.onTouchStart}
                onSlotMouseDown={slotDrag.onMouseDown}
              />
            </div>
          </section>

          {showScoreRankings && (
            <section
              id="score-ranking"
              className="mt-3 scroll-mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5"
            >
              <ScoreRankingHeader />
              {teamScoreTotals.length > 0 && (
                <TeamScoreSummary teams={teamScoreTotals} allMatchesComplete={allMatchesScored} />
              )}
              <PlayerScoreRanking
                groups={playerScoreRankingGroups}
                males={generated.males}
                teamMode={isTeamStyleSchedule(generated)}
                highlightedPlayer={highlightedPlayer}
                onHighlightPlayer={handleHighlightPlayer}
              />
            </section>
          )}

          {showScoreRankings && (
            <PlayerTitleSection
              titles={titleList}
              scoredCount={scoredMatchCount}
              totalCount={playableMatches.length}
              allowTease={!hideTeaseTitles}
              savingTease={savingTease}
              getDisplayName={getTitleDisplayName}
              onSelect={(player) => {
                trackEvent("결과 카드 보기", { player });
                setTitlePlayer(player);
              }}
              onShowAll={() => {
                trackEvent("전체 카드 보기");
                setAllTitlesOpen(true);
              }}
              onToggleTease={(allow) => void handleToggleTease(allow)}
            />
          )}

          {showDoubleFaultStats && (
            <section className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
              <p className="mb-2 text-xs font-semibold text-[var(--muted)]">더블폴트 통계</p>
              <PlayerDoubleFaultStats
                groups={doubleFaultGroups}
                males={generated.males}
                teamMode={isTeamStyleSchedule(generated)}
                highlightedPlayer={highlightedPlayer}
                onHighlightPlayer={handleHighlightPlayer}
              />
            </section>
          )}

          {isScheduleViewMode && (
            <CollapsibleSection
              title="참가자별 경기 횟수"
              className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5"
              onOpenChange={trackMatchCountSectionToggle}
            >
              <PlayerMatchCountSummary
                stats={generated.playerStats}
                males={generated.males}
                highlightedPlayer={highlightedPlayer}
                onHighlightPlayer={handleHighlightPlayer}
              />
            </CollapsibleSection>
          )}

          {isScheduleViewMode && (
            <CollapsibleSection
              title="참가자별 페어/상대 통계"
              className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5"
              onOpenChange={trackPairStatsSectionToggle}
            >
              <PlayerStatsBars
                stats={generated.playerStats}
                males={generated.males}
                mode={generated.mode}
                teamInfo={generated.teamInfo}
                highlightedPlayer={highlightedPlayer}
                onHighlightPlayer={handleHighlightPlayer}
              />
            </CollapsibleSection>
          )}
        </div>
      )}

      {generated && (
        <div ref={printExportRef} className="print-only hidden" aria-hidden>
          <div className="print-content">
            <header className="print-header">
              <h1 className="print-title">
                {bracketTitle
                  ? bracketTitle
                  : isTeamStyleSchedule(generated)
                  ? "테니스 팀전 대진표"
                  : input.mode === "manual"
                    ? "테니스 대진표 (수동)"
                    : "테니스 대진표"}
              </h1>
              <p className="print-meta">
                {input.startTime} ~ {input.endTime} · 코트 {input.courtCount} · 경기 {input.matchMinutes}분
              </p>
              {teamSummary ? (
                <p className="print-meta">{teamSummary}</p>
              ) : (
                <p className="print-meta">
                  남 {input.maleCount} / 여 {input.femaleCount}
                </p>
              )}
              <p className="print-participants">
                {isTeamStyleSchedule(generated) && generated.teamInfo ? (
                  <>
                    <span>
                      <strong>{generated.teamInfo.teamAName}</strong>{" "}
                      {generated.teamInfo.teamAMales.length > 0 && (
                        <>남 {generated.teamInfo.teamAMales.join(", ")}</>
                      )}
                      {generated.teamInfo.teamAMales.length > 0 &&
                        generated.teamInfo.teamAFemales.length > 0 &&
                        " · "}
                      {generated.teamInfo.teamAFemales.length > 0 && (
                        <>여 {generated.teamInfo.teamAFemales.join(", ")}</>
                      )}
                    </span>
                    <span className="print-participants-sep"> / </span>
                    <span>
                      <strong>{generated.teamInfo.teamBName}</strong>{" "}
                      {generated.teamInfo.teamBMales.length > 0 && (
                        <>남 {generated.teamInfo.teamBMales.join(", ")}</>
                      )}
                      {generated.teamInfo.teamBMales.length > 0 &&
                        generated.teamInfo.teamBFemales.length > 0 &&
                        " · "}
                      {generated.teamInfo.teamBFemales.length > 0 && (
                        <>여 {generated.teamInfo.teamBFemales.join(", ")}</>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    {generated.males.length > 0 && (
                      <span>
                        <strong>남</strong> {generated.males.join(", ")}
                      </span>
                    )}
                    {generated.males.length > 0 && generated.females.length > 0 && (
                      <span className="print-participants-sep"> · </span>
                    )}
                    {generated.females.length > 0 && (
                      <span>
                        <strong>여</strong> {generated.females.join(", ")}
                      </span>
                    )}
                  </>
                )}
              </p>
            </header>

            <section className="print-block">
              <h2 className="print-heading">대진표</h2>
              <table className="print-table print-schedule-table">
                <thead>
                  <tr>
                    <th>시간</th>
                    {Array.from({ length: courtCount }, (_, i) => (
                      <th key={i}>코트{i + 1}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...slotMap.entries()].map(([time, list]) => (
                    <tr key={time}>
                      <th className="print-time-cell">{time}</th>
                      {Array.from({ length: courtCount }, (_, i) => {
                        const court = i + 1;
                        const match = list.find((x) => x.court === court);
                        return (
                          <td key={court}>
                            {match && !match.empty ? formatMatchText(match, generated.teamInfo) : "-"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="print-block">
              <h2 className="print-heading">참가자별 페어/상대 통계</h2>
              <PlayerStatsPrint
                stats={generated.playerStats}
                mode={generated.mode}
                teamInfo={generated.teamInfo}
              />
            </section>
          </div>
        </div>
      )}

      <ManualMatchSheet
        target={manualEditor}
        types={input.types}
        males={generated?.males ?? []}
        females={generated?.females ?? []}
        teamInfo={generated?.teamInfo}
        schedule={generated?.schedule ?? []}
        saving={manualSaving}
        onClose={() => setManualEditor(null)}
        onSave={handleManualSave}
        onClear={handleManualClear}
      />

      <MatchScoreSheet
        target={scoreEditor}
        teamInfo={generated?.teamInfo}
        initialScore={
          scoreEditor ? getScoreForSlot(matchScores, scoreEditor.time, scoreEditor.court) : undefined
        }
        saving={scoreSaving}
        onClose={() => setScoreEditor(null)}
        onSave={async (a, b, df) => {
          if (!scoreEditor) return;
          await saveScore(toOriginalTime(scoreEditor.time), scoreEditor.court, a, b, df);
        }}
        onClear={async () => {
          if (!scoreEditor) return;
          await clearScore(toOriginalTime(scoreEditor.time), scoreEditor.court);
        }}
      />

      {selectedTitle && (
        <PlayerTitleSheet
          title={selectedTitle}
          displayName={getTitleDisplayName(selectedTitle.player)}
          onClose={closeTitleSheet}
          onShare={() => trackEvent("결과 카드 공유", { title: selectedTitle.title })}
        />
      )}

      {allTitlesOpen && titleList && (
        <AllTitlesSheet
          titles={titleList}
          getDisplayName={getTitleDisplayName}
          onClose={closeAllTitles}
          onShare={() => trackEvent("전체 카드 공유", { count: titleList.length })}
        />
      )}

      {completeNoticeOpen && allMatchesScored && !editorOpen && (
        <MatchesCompleteDialog
          onClose={closeCompleteNotice}
          onShowRanking={() => showResultSection("score-ranking")}
          onShowTitles={() => {
            if (!me) return showResultSection("player-titles");
            setCompleteNoticeOpen(false);
            setTitlePlayer(me);
          }}
          myName={me ? getTitleDisplayName(me) : null}
        />
      )}

      <PlayerRegistrationSheet
        open={registrationOpen}
        input={input}
        saving={rosterSaving}
        onClose={() => setRegistrationOpen(false)}
        onSave={handleRegistrationSave}
      />
    </main>
  );
}
