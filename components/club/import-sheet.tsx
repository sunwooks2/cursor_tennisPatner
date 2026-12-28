"use client";

import { useState } from "react";
import { ClubSheet } from "@/components/club/club-sheet";
import { useNameMatcher, type UnknownName } from "@/components/club/name-matcher";
import { buildNameIndex, nameKey, type Club, type ClubEvent, type ClubOp, type ClubResults } from "@/lib/club";
import { describeEvent, loadEventResult } from "@/lib/club-event";
import { isBracketQuery, readRecentBrackets } from "@/lib/recent-brackets";

const MAX_AT_ONCE = 20;

/** 붙여넣은 글의 대진 주소를 모두 찾음 */
function findQueries(text: string): URLSearchParams[] {
  return (text.match(/https?:\/\/\S+/g) ?? []).flatMap((candidate) => {
    try {
      const url = new URL(candidate);
      return url.host === window.location.host && isBracketQuery(url.searchParams) ? [url.searchParams] : [];
    } catch {
      return [];
    }
  });
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "저장하지 못했어요.");

interface Loaded {
  events: Array<Omit<ClubEvent, "page">>;
  results: ClubResults;
  unknown: UnknownName[];
  failed: number;
}

interface ImportSheetProps {
  club: Club;
  onSave: (ops: ClubOp[], results: ClubResults) => Promise<unknown>;
  onClose: () => void;
}

/** 옛날 대진 합치기: 대진 고르기 → 이름 확인 → 저장 */
export function ImportSheet({ club, onSave, onClose }: ImportSheetProps) {
  const [recent] = useState(() =>
    readRecentBrackets().filter((b) => !club.events.some((e) => e.eid === b.eventId))
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [links, setLinks] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const pasted = findQueries(links);
  const count = picked.length + pasted.length;

  const load = async () => {
    setError(null);
    const events = new Map<string, Omit<ClubEvent, "page">>();
    for (const params of pasted) events.set(params.get("eid")!, describeEvent(params));
    for (const item of recent) {
      if (picked.includes(item.eventId)) {
        events.set(item.eventId, describeEvent(new URLSearchParams(item.query), item.title));
      }
    }
    const targets = [...events.values()].slice(0, MAX_AT_ONCE);
    if (targets.length === 0) {
      setError("이 앱에서 만든 대진 링크를 찾지 못했어요. 카톡에서 링크를 다시 복사해주세요.");
      return;
    }

    const next: Loaded = { events: [], results: {}, unknown: [], failed: 0 };
    const index = buildNameIndex(club.players);
    const unknown = new Map<string, UnknownName>();
    for (const [i, event] of targets.entries()) {
      setProgress(`대진 읽는 중 ${i + 1}/${targets.length}`);
      try {
        const { result, title } = await loadEventResult(event.q);
        next.events.push({ ...event, title: title || event.title });
        next.results[event.eid] = result;
        for (const [name, gender] of result.names) {
          const key = nameKey(name, gender);
          if (!index.has(key) && !club.guests.includes(key)) unknown.set(key, { name, gender });
        }
      } catch {
        next.failed += 1;
      }
    }
    setProgress(null);
    if (next.events.length === 0) {
      setError("대진을 불러오지 못했어요. 잠시 후 다시 해주세요.");
      return;
    }
    next.unknown = [...unknown.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
    setLoaded(next);
  };

  if (loaded) return <ConfirmStep club={club} loaded={loaded} onSave={onSave} onClose={onClose} />;

  return (
    <ClubSheet
      title="옛날 대진 합치기"
      description="예전에 친 경기도 선수 기록에 들어가요."
      busy={progress !== null}
      error={error}
      onClose={onClose}
    >
      {recent.length > 0 && (
        <fieldset className="club-recent">
          <legend>이 기기에서 본 대진</legend>
          {recent.map((item) => (
            <label key={item.eventId}>
              <input
                type="checkbox"
                checked={picked.includes(item.eventId)}
                onChange={(e) =>
                  setPicked((prev) =>
                    e.target.checked ? [...prev, item.eventId] : prev.filter((id) => id !== item.eventId)
                  )
                }
              />
              <span>
                <strong>{item.title || item.names.slice(0, 4).join(", ") || "이름 없는 대진"}</strong>
                <small>
                  {item.startTime}~{item.endTime} · {item.playerCount}명
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="club-form">
        <label>
          <span>{recent.length > 0 ? "다른 대진 링크" : "대진 링크"}</span>
          <textarea
            rows={3}
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            placeholder="카톡에 있는 대진 링크를 붙여넣어 주세요. 여러 개도 괜찮아요."
          />
        </label>
        <button
          type="button"
          disabled={progress !== null || (count === 0 && !links.trim())}
          className="score-sheet-action-btn score-sheet-action-btn--primary"
          onClick={() => void load()}
        >
          {progress ?? (count > 0 ? `${count}개 불러오기` : "불러오기")}
        </button>
      </div>
    </ClubSheet>
  );
}

function ConfirmStep({ club, loaded, onSave, onClose }: ImportSheetProps & { loaded: Loaded }) {
  const { list, buildOps } = useNameMatcher(club, loaded.unknown);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = Object.values(loaded.results).reduce((sum, r) => sum + r.matches.length, 0);

  return (
    <ClubSheet
      title={`대진 ${loaded.events.length}개, ${matches}경기 찾았어요!`}
      description={
        loaded.unknown.length > 0
          ? "처음 보는 이름이에요. 누구인지 확인해주세요."
          : "모두 등록된 선수예요. 바로 합칠 수 있어요."
      }
      busy={busy}
      error={error ?? (loaded.failed > 0 ? `${loaded.failed}개는 불러오지 못해 빼고 합쳐요.` : null)}
      onClose={onClose}
    >
      {list}
      <button
        type="button"
        disabled={busy}
        className="score-sheet-action-btn score-sheet-action-btn--primary mt-3 w-full"
        onClick={() => {
          setBusy(true);
          setError(null);
          onSave([...buildOps(), { type: "addEvents", events: loaded.events }], loaded.results).then(
            onClose,
            (err) => {
              setError(messageOf(err));
              setBusy(false);
            }
          );
        }}
      >
        {busy ? "합치는 중" : "기록 합치기"}
      </button>
    </ClubSheet>
  );
}

/** 새 대진에서 들어온 모르는 이름 정리 */
export function UnknownNamesSheet({
  club,
  names,
  onSave,
  onClose,
}: {
  club: Club;
  names: UnknownName[];
  onSave: (ops: ClubOp[]) => Promise<unknown>;
  onClose: () => void;
}) {
  // 저장하는 동안 목록이 바뀌지 않게 열 때의 이름으로 고정
  const [fixed] = useState(names);
  const { list, buildOps } = useNameMatcher(club, fixed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <ClubSheet
      title="누구인지 알려주세요"
      description="대진에는 있는데 아직 등록되지 않은 이름이에요."
      busy={busy}
      error={error}
      onClose={onClose}
    >
      {list}
      <button
        type="button"
        disabled={busy}
        className="score-sheet-action-btn score-sheet-action-btn--primary mt-3 w-full"
        onClick={() => {
          setBusy(true);
          setError(null);
          onSave(buildOps()).then(onClose, (err) => {
            setError(messageOf(err));
            setBusy(false);
          });
        }}
      >
        {busy ? "저장 중" : "저장"}
      </button>
    </ClubSheet>
  );
}
