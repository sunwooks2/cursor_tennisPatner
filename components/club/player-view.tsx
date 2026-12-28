"use client";

import { ClubFace } from "@/components/club/club-face";
import { TYPE_SHORT, type ClubPlayer } from "@/lib/club";
import {
  MIN_RANKED,
  MIN_TOGETHER,
  findChemistry,
  winRate,
  type ClubStats,
  type Outcome,
  type PlayerClubStats,
  type Relation,
  type WinRecord,
} from "@/lib/club-stats";
import { formatDoubleFaultAmount } from "@/lib/double-fault-totals";
import { ALL_TITLES } from "@/lib/player-titles";
import { getTitleArt } from "@/lib/title-art";
import type { MatchType } from "@/lib/types";

export function RecentOutcomes({ outcomes }: { outcomes: Outcome[] }) {
  return (
    <span className="club-outcomes" aria-label={`최근 ${outcomes.slice(-5).join(" ")}`}>
      {outcomes.slice(-5).map((outcome, i) => (
        <i key={i} data-win={outcome === "승" || undefined} aria-hidden>
          {outcome}
        </i>
      ))}
    </span>
  );
}

const formatRecord = ({ played, wins, losses }: WinRecord) => {
  const ties = played - wins - losses;
  return [wins && `${wins}승`, losses && `${losses}패`, ties && `${ties}무`].filter(Boolean).join(" ");
};

const TITLE_NAME = new Map(ALL_TITLES.map(({ id, title }) => [id, title]));

export function PlayerView({
  stats,
  all,
  onEdit,
  onChemistry,
}: {
  stats: PlayerClubStats;
  all: PlayerClubStats[];
  onEdit: () => void;
  onChemistry: () => void;
}) {
  const { player } = stats;
  const ranked = stats.played >= MIN_RANKED;
  const faultRank =
    stats.doubleFaults > 0 ? all.filter((s) => s.doubleFaults > stats.doubleFaults).length + 1 : null;

  return (
    <>
      <section className="club-hero" data-gender={player.gender}>
        <ClubFace face={player.face} />
        <div>
          {player.nick && <p>{player.nick}</p>}
          <h1>{player.name}</h1>
          {stats.played === 0 ? (
            <p className="club-hero__wait">첫 경기를 기다리는 중</p>
          ) : (
            <>
              <p className="club-hero__rate">{ranked ? `${winRate(stats)}%` : `${stats.played}/${MIN_RANKED}`}</p>
              <p>
                {ranked ? `${stats.played}경기 · ${formatRecord(stats)}` : `기록 쌓는 중 · ${formatRecord(stats)}`}
              </p>
            </>
          )}
        </div>
        <button type="button" onClick={onEdit}>
          수정
        </button>
      </section>

      {stats.played > 0 && (
        <>
          <div className="club-row">
            <strong>최근 {Math.min(5, stats.outcomes.length)}경기</strong>
            <RecentOutcomes outcomes={stats.outcomes} />
          </div>

          <section className="club-panel club-types">
            {(Object.keys(TYPE_SHORT) as MatchType[])
              .filter((type) => stats.types[type].played > 0)
              .map((type) => {
                const record = stats.types[type];
                return (
                  <div key={type}>
                    <strong>{TYPE_SHORT[type]}</strong>
                    <span className="club-bar">
                      <i style={{ width: `${winRate(record)}%` }} />
                    </span>
                    <span>
                      {record.played}경기 <b>{winRate(record)}%</b>
                    </span>
                  </div>
                );
              })}
          </section>

          <section className="club-fine">
            <div>
              <small>누적 더블폴트 {stats.doubleFaults}개</small>
              <strong>
                {stats.doubleFaults > 0
                  ? `벌금 ${formatDoubleFaultAmount(stats.doubleFaults)} 기부 중`
                  : "벌금 0원, 서브가 깨끗해요!"}
              </strong>
            </div>
            {faultRank !== null && faultRank <= 3 && <span>멤버 중 {faultRank}위</span>}
          </section>

          <div className="club-duo">
            <div className="club-panel">
              <small>최다 연승</small>
              <strong>{stats.bestStreak > 0 ? `${stats.bestStreak}연승` : "도전 중"}</strong>
            </div>
            <div className="club-panel">
              <small>모임 출석</small>
              <strong>{stats.events}번</strong>
            </div>
          </div>

          <button type="button" className="btn btn-primary club-wide-btn" onClick={onChemistry}>
            {player.name}님의 케미 보기
          </button>

          <div className="club-row">
            <strong>모은 결과 카드</strong>
            <span>
              {ALL_TITLES.length}장 중 {stats.titles.length}장
            </span>
          </div>
          {stats.titles.length > 0 ? (
            <ul className="club-cards">
              {stats.titles.map((id) => {
                const art = getTitleArt(id);
                return (
                  <li key={id}>
                    <span style={{ background: art.background }}>
                      <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: art.svg }} />
                    </span>
                    <small>{TITLE_NAME.get(id)}</small>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="club-note">모든 경기에 점수가 들어간 날마다 한 장씩 받아요.</p>
          )}
        </>
      )}
    </>
  );
}

function PairCard({ tone, title, text, me, relation }: {
  tone: "good" | "bad";
  title: string;
  text: string;
  me: ClubPlayer;
  relation: Relation;
}) {
  return (
    <section className="club-pair" data-tone={tone}>
      <h2>{title}</h2>
      <div>
        <span className="club-pair__faces">
          <ClubFace face={me.face} />
          <ClubFace face={relation.player.face} />
        </span>
        <span className="club-pair__names">
          <strong>
            {me.name} · {relation.player.name}
          </strong>
          <small>
            {relation.played}경기 {formatRecord(relation)}
          </small>
        </span>
        <b>{winRate(relation)}%</b>
      </div>
      <p>{text}</p>
    </section>
  );
}

function RivalCard({ title, text, relation }: { title: string; text: string; relation: Relation }) {
  return (
    <section className="club-panel club-rival">
      <small>{title}</small>
      <div>
        <ClubFace face={relation.player.face} />
        <span>
          <strong>{relation.player.name}</strong>
          <small>{formatRecord(relation)}</small>
        </span>
      </div>
      <p>{text}</p>
    </section>
  );
}

export function ChemistryView({ stats, club }: { stats: PlayerClubStats; club: ClubStats }) {
  const { player } = stats;
  const { best, worst, nemesis, prey } = findChemistry(stats);
  const topPairs = club.pairs.filter((pair) => pair.wins > pair.losses).slice(0, 3);

  return (
    <>
      <h1 className="club-title">{player.name}님의 케미</h1>
      <p className="club-note">{MIN_TOGETHER}경기 이상 만난 사람만 나와요.</p>

      {best && (
        <PairCard tone="good" title="환상의 페어" text="둘이 붙어 있으면 상대가 한숨 쉬어요." me={player} relation={best} />
      )}
      {worst && (
        <PairCard tone="bad" title="아직 친해지는 중" text="우승 말고 우정을 쌓고 있어요." me={player} relation={worst} />
      )}
      {(nemesis || prey) && (
        <div className="club-duo">
          {nemesis && <RivalCard title="천적" text="만나면 라켓이 무거워져요" relation={nemesis} />}
          {prey && <RivalCard title="단골 맛집" text="만나면 항상 배불러요" relation={prey} />}
        </div>
      )}
      {!best && !worst && !nemesis && !prey && (
        <section className="club-panel club-empty-small">
          <ClubFace face={4} />
          <p>
            아직 케미를 알아보는 중이에요.
            <br />몇 번 더 같이 치면 나타나요!
          </p>
        </section>
      )}

      {topPairs.length > 0 && (
        <>
          <div className="club-row">
            <strong>500원 멤버 최고의 페어</strong>
          </div>
          <ol className="club-panel club-list">
            {topPairs.map((pair, i) => (
              <li key={pair.players.map((p) => p.id).join()} className="club-list__pair">
                <b>{i + 1}</b>
                <span className="club-pair__faces">
                  {pair.players.map((p) => (
                    <ClubFace key={p.id} face={p.face} />
                  ))}
                </span>
                <span className="club-list__name">
                  <strong>{pair.players.map((p) => p.name).join(" · ")}</strong>
                  <small>{formatRecord(pair)}</small>
                </span>
                <b className="club-list__rate">{winRate(pair)}%</b>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
