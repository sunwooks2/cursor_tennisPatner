"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClubFace } from "@/components/club/club-face";
import { ImportSheet, UnknownNamesSheet } from "@/components/club/import-sheet";
import { EditPlayerSheet, RegisterPlayersSheet } from "@/components/club/player-sheets";
import { ChemistryView, PlayerView, RecentOutcomes } from "@/components/club/player-view";
import { isClubId, type Club, type ClubEvent, type ClubOp, type ClubResults } from "@/lib/club";
import {
  fetchClub,
  forgetClub,
  readClubCache,
  readKnownClubs,
  rememberClub,
  saveClubResults,
  updateClub,
  writeClubCache,
  type KnownClub,
} from "@/lib/club-api";
import { isSettled, loadEventResult, needsRefresh } from "@/lib/club-event";
import { MIN_RANKED, computeClubStats, winRate } from "@/lib/club-stats";
import { formatDoubleFaultAmount } from "@/lib/double-fault-totals";
import { MATCH_REQUEST_ART } from "@/lib/title-art";
import { trackEvent } from "@/lib/track-event";

const CHICKEN_WON = 22_000;
type SheetName = "register" | "import" | "unknown" | "edit";

/** 화면 이동은 주소의 # 뒤로 기억해, 뒤로 가기가 자연스럽게 됨 */
function useClubRoute() {
  const [route, setRoute] = useState<{ view: "home" | "player" | "chemistry"; id: string }>({ view: "home", id: "" });
  useEffect(() => {
    const sync = () => {
      const [, kind, id] = window.location.hash.match(/^#(player|chemistry)-([0-9a-z]+)$/) ?? [];
      setRoute(kind ? { view: kind as "player" | "chemistry", id } : { view: "home", id: "" });
      window.scrollTo(0, 0);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}

export function ClubPage({ id }: { id: string }) {
  const [club, setClub] = useState<Club | null>(null);
  const [results, setResults] = useState<ClubResults>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [failedEvents, setFailedEvents] = useState<string[]>([]);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [otherClubs, setOtherClubs] = useState<KnownClub[]>([]);
  const route = useClubRoute();
  const resultsRef = useRef(results);
  resultsRef.current = results;

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 2400);
  };

  const mergeResults = useCallback((next: ClubResults) => {
    resultsRef.current = { ...resultsRef.current, ...next };
    setResults(resultsRef.current);
  }, []);

  /** 점수를 다시 읽어 화면을 바꾸고, 달라진 결과만 저장 */
  const refreshEvents = useCallback(
    async (events: ClubEvent[]) => {
      const changed: ClubResults = {};
      const failed: string[] = [];
      const waiting = [...events];
      const work = async () => {
        for (let event = waiting.shift(); event; event = waiting.shift()) {
          try {
            const { result } = await loadEventResult(event.q);
            const previous = resultsRef.current[event.eid];
            const same = previous && JSON.stringify({ ...previous, at: 0 }) === JSON.stringify({ ...result, at: 0 });
            if (!same || isSettled(event)) changed[event.eid] = result;
            mergeResults({ [event.eid]: result });
          } catch {
            failed.push(event.eid);
          }
        }
      };
      await Promise.all([work(), work()]);
      setFailedEvents(failed);
      // 저장이 실패해도 화면은 최신이고, 다음에 열 때 다시 저장함
      if (Object.keys(changed).length > 0) await saveClubResults(id, changed).catch(() => {});
    },
    [id, mergeResults]
  );

  const load = useCallback(async () => {
    if (!isClubId(id)) {
      setLoadError("클럽 링크가 올바르지 않아요.");
      return;
    }
    setLoadError(null);
    setRefreshing(true);
    const cached = readClubCache(id);
    if (cached) {
      setClub(cached.club);
      mergeResults(cached.results);
    }
    try {
      const data = await fetchClub(id);
      setClub(data.club);
      mergeResults(data.results);
      rememberClub(data.club);
      setOtherClubs(readKnownClubs().filter((c) => c.id !== id));
      await refreshEvents(data.club.events.filter((event) => needsRefresh(event, data.results[event.eid])));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "클럽 기록을 불러오지 못했어요.");
    } finally {
      setRefreshing(false);
    }
  }, [id, mergeResults, refreshEvents]);

  useEffect(() => {
    trackEvent("클럽 보기");
    void load();
  }, [load]);

  useEffect(() => {
    if (club) {
      writeClubCache(club, results);
      document.title = club.name;
    }
  }, [club, results]);

  const stats = useMemo(
    () => (club ? computeClubStats(club, results, new Date().getFullYear()) : null),
    [club, results]
  );

  const save = async (ops: ClubOp[]) => {
    if (ops.length === 0) return;
    const saved = await updateClub(id, ops);
    setClub(saved);
    rememberClub(saved);
  };

  if (!club || !stats) {
    return (
      <main className="club-main">
        {loadError ? (
          <section className="club-panel club-empty-small">
            <ClubFace face={5} />
            <p>{loadError}</p>
            <button type="button" className="btn btn-primary" onClick={() => void load()}>
              다시 열기
            </button>
            <a href="/">대진표 생성기로 가기</a>
          </section>
        ) : (
          <section className="club-empty-small" role="status">
            <ClubFace face={1} className="club-bounce" />
            <p>선수들 부르는 중</p>
          </section>
        )}
      </main>
    );
  }

  const selected = route.id ? stats.players.find((s) => s.player.id === route.id) : undefined;
  const goBack = () => {
    window.location.hash = route.view === "chemistry" ? `player-${route.id}` : "";
  };

  const share = async () => {
    trackEvent("클럽 공유");
    const url = `${window.location.origin}/club/${id}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `🎾 ${club.name}`, text: `${club.name} 선수 기록 보러 오세요.`, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast("클럽 링크를 복사했어요!");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) showToast("공유하지 못했어요.");
    }
  };

  const status = refreshing ? "최신 점수 확인 중" : loadError ? "저장된 기록을 보여주고 있어요" : null;

  return (
    <main className="club-main">
      {selected ? (
        <>
          <button type="button" className="club-back" onClick={goBack}>
            ‹ {route.view === "chemistry" ? `${selected.player.name} 선수` : club.name}
          </button>
          {route.view === "player" ? (
            <PlayerView
              stats={selected}
              all={stats.players}
              onEdit={() => setSheet("edit")}
              onChemistry={() => {
                trackEvent("케미 보기");
                window.location.hash = `chemistry-${selected.player.id}`;
              }}
            />
          ) : (
            <ChemistryView stats={selected} club={stats} />
          )}
        </>
      ) : (
        <>
          <a href="/" className="club-back">
            ‹ 대진표 만들기
          </a>
          <header className="club-head">
            <div>
              <h1 className="club-title">{club.name}</h1>
              <p className="club-note" role="status">
                {status ?? `선수 ${club.players.length}명 · ${stats.matches}경기`}
              </p>
            </div>
            <button type="button" className="btn btn-secondary btn-compact" onClick={() => void share()}>
              클럽 공유
            </button>
          </header>

          {club.players.length === 0 && club.events.length === 0 ? (
            <section className="club-panel club-empty">
              <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: MATCH_REQUEST_ART.versus }} />
              <h2>우리 선수들을 불러볼까요?</h2>
              <p>예전 대진을 합치면 이름과 기록이 한 번에 들어와요.</p>
              <button type="button" className="btn btn-primary club-wide-btn" onClick={() => setSheet("import")}>
                옛날 대진 합치기
              </button>
              <button type="button" className="btn btn-secondary club-wide-btn" onClick={() => setSheet("register")}>
                선수 이름 직접 적기
              </button>
            </section>
          ) : (
            <>
              <section className="club-pot">
                <div>
                  <small>올해 벌금통</small>
                  <strong>{formatDoubleFaultAmount(stats.yearDoubleFaults)}</strong>
                </div>
                <p>
                  더블폴트 {stats.yearDoubleFaults}개
                  <br />
                  <b>{describePot(stats.yearDoubleFaults * 500)}</b>
                </p>
              </section>

              {stats.unknown.length > 0 && (
                <button type="button" className="club-notice" onClick={() => setSheet("unknown")}>
                  <span>
                    <strong>
                      {stats.unknown
                        .slice(0, 3)
                        .map((u) => u.name)
                        .join(", ")}
                      {stats.unknown.length > 3 ? ` 외 ${stats.unknown.length - 3}명` : ""}
                    </strong>
                    <small>아직 등록되지 않은 이름이에요</small>
                  </span>
                  <b>확인하기</b>
                </button>
              )}

              {stats.players.length > 0 && (
                <ul className="club-panel club-list">
                  {stats.players.map((item) => (
                    <li key={item.player.id}>
                      <a href={`#player-${item.player.id}`}>
                        <ClubFace face={item.player.face} />
                        <span className="club-list__name">
                          <strong>{item.player.name}</strong>
                          {item.player.nick && <small>{item.player.nick}</small>}
                        </span>
                        {item.played >= MIN_RANKED ? (
                          <>
                            <RecentOutcomes outcomes={item.outcomes} />
                            <b className="club-list__rate">{winRate(item)}%</b>
                          </>
                        ) : (
                          <small className="club-list__wait">
                            {item.played === 0 ? "첫 경기 대기 중" : `기록 쌓는 중 ${item.played}/${MIN_RANKED}경기`}
                          </small>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p className="club-note club-note--center">{MIN_RANKED}경기부터 승률이 보여요.</p>

              <div className="club-duo">
                <button type="button" className="btn btn-secondary club-wide-btn" onClick={() => setSheet("import")}>
                  옛날 대진 합치기
                </button>
                <button type="button" className="btn btn-primary club-wide-btn" onClick={() => setSheet("register")}>
                  선수 등록
                </button>
              </div>

              {club.events.length > 0 && (
                <EventList
                  events={club.events}
                  results={results}
                  failed={failedEvents}
                  onSave={save}
                  onReload={async (event) => {
                    await refreshEvents([event]);
                    showToast("점수를 다시 불러왔어요!");
                  }}
                  onError={showToast}
                />
              )}
            </>
          )}

          <footer className="club-footer">
            <p>링크를 아는 사람은 누구나 기록을 보고 고칠 수 있어요.</p>
            {otherClubs.map((other) => (
              <a key={other.id} href={`/club/${other.id}`}>
                {other.name} 클럽 열기
              </a>
            ))}
            <button
              type="button"
              className="club-text-btn"
              onClick={() => {
                if (!window.confirm("이 기기의 첫 화면에서 클럽을 지울까요? 기록은 그대로 있고, 클럽 링크로 다시 열 수 있어요.")) return;
                forgetClub(id);
                window.location.assign("/");
              }}
            >
              이 기기에서 클럽 지우기
            </button>
          </footer>
        </>
      )}

      {sheet === "register" && <RegisterPlayersSheet club={club} onSave={save} onClose={() => setSheet(null)} />}
      {sheet === "unknown" && (
        <UnknownNamesSheet club={club} names={stats.unknown} onSave={save} onClose={() => setSheet(null)} />
      )}
      {sheet === "edit" && selected && (
        <EditPlayerSheet
          player={selected.player}
          onSave={save}
          onRemoved={() => {
            setSheet(null);
            window.location.hash = "";
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "import" && (
        <ImportSheet
          club={club}
          onSave={async (ops, loaded) => {
            await save(ops);
            mergeResults(loaded);
            trackEvent("클럽 대진 합치기", { count: Object.keys(loaded).length });
            // 결과는 대진에서 다시 읽을 수 있어, 저장이 실패해도 다음에 열 때 채워짐
            void saveClubResults(id, loaded).catch(() => {});
            showToast("기록을 합쳤어요!");
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {toast && (
        <div className="club-toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

function describePot(won: number): string {
  if (won === 0) return "아직 깨끗해요";
  const chickens = Math.floor(won / CHICKEN_WON);
  return chickens > 0
    ? `치킨 ${chickens}마리 확보!`
    : `치킨까지 ${(CHICKEN_WON - won).toLocaleString("ko-KR")}원`;
}

function EventList({
  events,
  results,
  failed,
  onSave,
  onReload,
  onError,
}: {
  events: ClubEvent[];
  results: ClubResults;
  failed: string[];
  onSave: (ops: ClubOp[]) => Promise<void>;
  onReload: (event: ClubEvent) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (eid: string, task: () => Promise<void>) => {
    setBusy(eid);
    try {
      await task();
    } catch (error) {
      onError(error instanceof Error ? error.message : "저장하지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <details className="club-panel club-events">
      <summary>모임 {events.length}번의 기록</summary>
      <ul>
        {[...events]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((event) => {
            const result = results[event.eid];
            const names = result?.names.map(([name]) => name) ?? [];
            const title =
              event.title ||
              (names.length > 2 ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}명` : "이름 없는 대진");
            return (
              <li key={event.eid}>
                <div>
                  <a href={`/?${event.q}`}>{title}</a>
                  <small>
                    {failed.includes(event.eid)
                      ? "점수를 불러오지 못했어요"
                      : result
                        ? result.matches.length > 0
                          ? `${result.total}경기 중 ${result.matches.length}경기 기록`
                          : "아직 점수가 없어요"
                        : "불러오는 중"}
                  </small>
                </div>
                <div className="club-events__tools">
                  <input
                    type="date"
                    aria-label={`${title} 날짜`}
                    value={event.date}
                    disabled={busy === event.eid}
                    onChange={(e) => {
                      const date = e.target.value;
                      if (date) void run(event.eid, () => onSave([{ type: "setEventDate", eid: event.eid, date }]));
                    }}
                  />
                  <button type="button" disabled={busy === event.eid} onClick={() => void run(event.eid, () => onReload(event))}>
                    점수 새로고침
                  </button>
                  <button
                    type="button"
                    disabled={busy === event.eid}
                    onClick={() => {
                      if (window.confirm(`"${title}" 기록을 클럽에서 뺄까요? 대진표는 지워지지 않아요.`)) {
                        void run(event.eid, () => onSave([{ type: "removeEvent", eid: event.eid }]));
                      }
                    }}
                  >
                    빼기
                  </button>
                </div>
              </li>
            );
          })}
      </ul>
    </details>
  );
}
