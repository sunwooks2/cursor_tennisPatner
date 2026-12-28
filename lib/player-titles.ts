import { makeMatchKey, type MatchScores } from "@/lib/match-scores";
import type { ScheduleMatch } from "@/lib/types";

/**
 * 오늘의 칭호: 기록으로 받을 수 있는 칭호를 모두 뽑고, 겹치지 않으면서
 * 재미 점수(weight) 합이 가장 커지도록 한 명당 하나씩 배정.
 */
export interface PlayerTitle {
  player: string;
  id: string;
  title: string;
  /** 기록 근거 */
  fact: string;
  /** 한 줄 드립 */
  joke: string;
  matches: number;
}

interface PlayerRecord {
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  conceded: number;
  doubleFaults: number;
  bestMargin: number;
  worstMargin: number;
  closeWins: number;
  closeLosses: number;
  bagels: number;
  mixedWins: number;
  partners: number;
  firstResult: number;
  lastResult: number;
  /** 쉬지 않고 이어 뛴 최대 경기 수 */
  longestRun: number;
  /** 경기 사이 최대 휴식 시간대 수 */
  longestRest: number;
  playsFirstSlot: boolean;
  playsLastSlot: boolean;
  /** 첫 출전 시간대 (0부터) */
  firstSlot: number;
  winStreak: number;
  /** 바로 뒤에 승리가 나온 가장 긴 연패 */
  escapedStreak: number;
  /** 3경기 이상을 승·패 번갈아 가며 기록 */
  alternates: boolean;
  sixOnes: number;
  sixFours: number;
  minPoints: number;
  /** 진 경기를 빼고 가장 많이 나온 스코어와 횟수 (0:6 두 번 같은 기록으로 놀리지 않도록) */
  repeatedScore: string;
  repeatedCount: number;
  /** 모든 경기의 스코어가 다름 */
  allScoresDiffer: boolean;
  mixedMatches: number;
  /** 승리한 경기 유형(남복·여복·혼복) 수 */
  typesWon: number;
  opponents: number;
  samePartner: number;
  samePartnerWins: number;
  /** 졌던 상대를 나중에 다시 만나 이김 */
  avenged: boolean;
  isAce: boolean;
  sharesAce: boolean;
  isRunnerUp: boolean;
  /** 가장 많이 뛴 사람보다 적게 뜀 */
  fewerMatches: boolean;
  /** 전체 1등을 상대로 이긴·만난 횟수, 같은 팀으로 이긴 횟수 */
  beatAce: number;
  metAce: number;
  wonWithAce: number;
}

/** 순위표와 같은 기준: 다승, 적은 패, 다득점, 다출전 순 */
const strength = (r: PlayerRecord) => r.wins * 1e6 - r.losses * 1e4 + r.points + r.matches / 100;

const maxCount = (values: string[]): [string, number] => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce<[string, number]>((best, item) => (item[1] > best[1] ? item : best), ["", 0]);
};

interface TitleContext {
  matchMinutes: number;
}

interface TitleRule {
  id: string;
  title: string;
  joke: string;
  weight: number | ((r: PlayerRecord) => number);
  /** 놀리는 칭호: 스위치로 끌 수 있고, 전패한 사람에게는 주지 않음 */
  tease?: boolean;
  /** 더블폴트를 기록한 날에만 사용 */
  needsDoubleFaults?: boolean;
  when: (r: PlayerRecord) => boolean;
  /** 있으면 when을 만족하는 사람 중 이 값이 가장 큰 사람만 (동률은 모두 후보) */
  most?: (r: PlayerRecord) => number;
  fact: (r: PlayerRecord, ctx: TitleContext) => string;
}

const perMatch = (value: number, r: PlayerRecord) => (value / r.matches).toFixed(1);

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

const TITLE_RULES: TitleRule[] = [
  // 승패
  { id: "ace", title: "오늘 라켓에 뭐 발랐냐", joke: "도핑 검사 대신 라켓 검사 들어갑니다.", weight: 10,
    when: (r) => r.wins > 0, most: strength,
    fact: (r) => `${r.wins}승 ${r.losses}패, 오늘의 최다승.` },
  { id: "undefeated", title: "지는 법을 까먹음", joke: "아는 사람은 연락 바랍니다.", weight: 9,
    when: (r) => r.losses === 0 && r.wins >= 2, fact: (r) => `${r.wins}승 무패.` },
  { id: "half", title: "반반 치킨", joke: "무 많이 주세요.", weight: 6,
    when: (r) => r.wins > 0 && r.wins === r.losses, fact: (r) => `${r.wins}승 ${r.losses}패.` },
  { id: "one", title: "한 놈만 팬다", joke: "선택과 집중의 교과서.", weight: 6,
    when: (r) => r.wins === 1 && r.losses >= 1, fact: () => "오늘의 1승, 제대로 챙김." },
  { id: "collector", title: "승무패 수집가", joke: "도감 완성을 축하합니다.", weight: 8,
    when: (r) => r.wins > 0 && r.losses > 0 && r.ties > 0, fact: () => "승, 무, 패를 하루에 다 모음." },
  { id: "peace", title: "평화주의자", joke: "우리 싸우지 말아요.", weight: 8,
    when: (r) => r.ties > 0, most: (r) => r.ties, fact: (r) => `무승부 ${r.ties}번, 오늘의 최다.` },
  { id: "mixed", title: "혼복 스페셜리스트", joke: "누구랑 붙여놔도 이깁니다.", weight: 6,
    when: (r) => r.mixedWins > 0, most: (r) => r.mixedWins, fact: (r) => `혼복 ${r.mixedWins}승, 오늘의 혼복 최다승.` },
  { id: "revenge", title: "다음에 두고 보자", joke: "복수전 일정 잡는 중.", weight: 5, tease: true,
    when: (r) => r.wins === 0, fact: () => "첫 승은 다음 대회로 예약." },
  // 점수
  { id: "bagel", title: "베이글 장인", joke: "상대는 아직 배가 고픕니다.", weight: 9,
    when: (r) => r.bagels > 0, fact: (r) => `6:0 승리 ${r.bagels}번.` },
  { id: "curse", title: "5:6의 저주", joke: "실력 문제 아님. 굿이 필요함.", weight: (r) => (r.closeLosses > 1 ? 9 : 7), tease: true,
    when: (r) => r.closeLosses > 0, most: (r) => r.closeLosses, fact: (r) => `한 점 차 패배 ${r.closeLosses}번.` },
  { id: "steel", title: "심장이 강철", joke: "심박수 측정 불가.", weight: 8,
    when: (r) => r.closeWins > 0, most: (r) => r.closeWins, fact: (r) => `한 점 차 승리 ${r.closeWins}번.` },
  { id: "bulldozer", title: "불도저", joke: "지나간 자리에 공만 남음.", weight: 7,
    when: (r) => r.bestMargin >= 4, most: (r) => r.bestMargin, fact: (r) => `최대 ${r.bestMargin}점 차 승리.` },
  { id: "salt", title: "짠물 수비", joke: "점수 안 주기로 소문난 집.", weight: 7,
    when: (r) => r.conceded / r.matches < 4, most: (r) => -r.conceded / r.matches,
    fact: (r) => `경기당 ${perMatch(r.conceded, r)}점만 내줌.` },
  { id: "vending", title: "점수 자판기", joke: "누르면 나옵니다.", weight: 7,
    when: (r) => r.points > 0, most: (r) => r.points, fact: (r) => `총 ${r.points}점, 오늘의 최다 득점.` },
  { id: "coaster", title: "롤러코스터", joke: "안전바를 내려주세요.", weight: 7,
    when: (r) => r.bestMargin >= 3 && r.worstMargin <= -3,
    fact: (r) => `${r.bestMargin}점 차로 이기고 ${-r.worstMargin}점 차로 짐.` },
  { id: "steady", title: "꾸준함의 아이콘", joke: "기복이라는 단어를 모릅니다.", weight: 2,
    when: (r) => r.points / r.matches >= 3, fact: (r) => `경기당 ${perMatch(r.points, r)}점.` },
  // 더블폴트
  { id: "angel", title: "기부천사", joke: "상대팀이 감사 인사 전해달래요.", weight: 9, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= 3, most: (r) => r.doubleFaults, fact: (r) => `더블폴트 ${r.doubleFaults}개 무상 기부.` },
  { id: "server", title: "서브 공무원", joke: "정시에, 정확히, 들어갑니다.", weight: 8, needsDoubleFaults: true,
    when: (r) => r.doubleFaults <= 1, most: (r) => -r.doubleFaults / r.matches,
    fact: (r) => `${r.matches}경기 동안 더블폴트 ${r.doubleFaults}개.` },
  { id: "greedy", title: "욕심쟁이 세컨서브", joke: "세컨도 퍼스트처럼. 후퇴는 없다.", weight: 5, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= r.matches * 2, fact: (r) => `경기당 더블폴트 ${perMatch(r.doubleFaults, r)}개.` },
  { id: "dfwin", title: "더블폴트 해도 이김", joke: "핸디캡 주고 시작하는 편.", weight: 8, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= r.matches && r.wins > r.losses,
    fact: (r) => `더블폴트 ${r.doubleFaults}개 하고도 ${r.wins}승.` },
  // 흐름·출전
  { id: "slowstart", title: "시동 늦게 걸림", joke: "예열이 좀 필요한 타입.", weight: 8,
    when: (r) => r.firstResult < 0 && r.lastResult > 0, fact: () => "첫 경기는 졌지만 마지막은 승리." },
  { id: "battery", title: "초반 스퍼트형", joke: "보조배터리 구합니다.", weight: 7, tease: true,
    when: (r) => r.firstResult > 0 && r.lastResult < 0, fact: () => "첫 경기 승리, 막판 방전." },
  { id: "nonstop", title: "쉬는 게 뭐죠", joke: "물은 마셨는지 확인 바람.", weight: (r) => (r.longestRun > 2 ? 6 : 3),
    when: (r) => r.longestRun >= 2, most: (r) => r.longestRun, fact: (r) => `안 쉬고 ${r.longestRun}경기 연속 출전.` },
  { id: "bench", title: "벤치 사장님", joke: "이 자리 제 겁니다.", weight: 5, tease: true,
    when: (r) => r.longestRest >= 2, most: (r) => r.longestRest,
    fact: (r, ctx) => `한 번에 ${r.longestRest * ctx.matchMinutes}분 휴식.` },
  { id: "social", title: "인싸 파트너", joke: "연락처가 부족합니다.", weight: 5,
    when: (r) => r.partners >= 3, most: (r) => r.partners, fact: (r) => `파트너 ${r.partners}명과 호흡.` },
  { id: "opener", title: "개막전의 주인공", joke: "코트는 제가 데워놨습니다.", weight: 4,
    when: (r) => r.playsFirstSlot, fact: () => "첫 타임부터 출전." },
  { id: "closer", title: "코트 마감조", joke: "불은 제가 끄고 갈게요.", weight: 4,
    when: (r) => r.playsLastSlot, fact: () => "마지막 타임까지 뜀." },
  { id: "attendance", title: "개근상", joke: "출석부에 빈칸이 없습니다.", weight: 4,
    when: () => true, most: (r) => r.matches, fact: (r) => `${r.matches}경기, 오늘의 최다 출전.` },
  // 승패 (추가)
  { id: "king", title: "오늘 코트 주인", joke: "임대료는 승리로 받습니다.", weight: 10,
    when: (r) => r.isAce, fact: (r) => `${r.wins}승 ${r.losses}패, ${r.sharesAce ? "공동" : "전체"} 1등.` },
  { id: "boss", title: "최종 보스", joke: "여기까지 오느라 고생했다.", weight: 10,
    when: (r) => r.isAce, fact: (r) => `${r.wins}승 ${r.losses}패, ${r.sharesAce ? "공동" : "전체"} 1등.` },
  { id: "cheat", title: "치트키 쓴 사람", joke: "위위아래아래 누르는 거 봤습니다.", weight: 10,
    when: (r) => r.isAce, fact: (r) => `${r.wins}승 ${r.losses}패, ${r.sharesAce ? "공동" : "전체"} 1등.` },
  { id: "silver", title: "1등 바로 옆자리", joke: "1등은 피곤하니까요.", weight: 8,
    when: (r) => r.isRunnerUp, fact: (r) => `${r.wins}승 ${r.losses}패, 전체 2등.` },
  { id: "train", title: "연승 열차", joke: "내릴 문이 없습니다.", weight: 9,
    when: (r) => r.winStreak >= 3, most: (r) => r.winStreak, fact: (r) => `${r.winStreak}연승 달성.` },
  { id: "surf", title: "기세 탔다", joke: "지금 말 걸면 안 됩니다.", weight: 6,
    when: (r) => r.winStreak >= 2, fact: (r) => `${r.winStreak}연승으로 흐름 탐.` },
  { id: "escape", title: "연패 탈출", joke: "두 번 지니까 길이 보임.", weight: 8,
    when: (r) => r.escapedStreak >= 2, fact: (r) => `${r.escapedStreak}연패 뒤에 승리.` },
  { id: "yoyo", title: "승패 요요", joke: "올라갔다 내려갔다, 다음은 위.", weight: 8,
    when: (r) => r.alternates, fact: (r) => `${r.matches}경기 내내 이겼다 졌다 반복.` },
  { id: "medal", title: "1승도 승이다", joke: "명함에 적어도 됩니다.", weight: 6,
    when: (r) => r.wins === 1 && r.losses >= 1, fact: () => "귀한 1승 획득." },
  { id: "bowl", title: "1승 맛집", joke: "메뉴는 하나, 맛은 확실.", weight: 6,
    when: (r) => r.wins === 1 && r.losses >= 1, fact: () => "오늘의 메뉴는 1승 하나." },
  { id: "average", title: "인간 평균", joke: "통계청에서 연락 왔습니다.", weight: 6,
    when: (r) => r.wins > 0 && r.wins === r.losses, fact: (r) => `이긴 만큼 짐. ${r.wins}승 ${r.losses}패.` },
  { id: "noodles", title: "짬짜면", joke: "하나만 고르기 아쉬웠음.", weight: 6,
    when: (r) => r.wins > 0 && r.wins === r.losses, fact: (r) => `승 ${r.wins}그릇, 패 ${r.losses}그릇.` },
  { id: "profit", title: "흑자 달성", joke: "주주 여러분 감사합니다.", weight: 5,
    when: (r) => r.wins > r.losses, fact: (r) => `${r.wins}승 ${r.losses}패, 남는 장사.` },
  { id: "invest", title: "오늘은 투자한 날", joke: "수익은 다음 대회에 납니다.", weight: 5, tease: true,
    when: (r) => r.losses > r.wins, fact: (r) => `${r.wins}승 ${r.losses}패, 장기 투자 중.` },
  { id: "delivery", title: "승리 배송 중", joke: "판매자가 상품을 준비하고 있어요.", weight: 6, tease: true,
    when: (r) => r.wins === 0, fact: () => "첫 승이 곧 도착합니다." },
  { id: "exp", title: "경험치 독식", joke: "레벨업까지 한 경기 남음.", weight: 4,
    when: (r) => r.wins <= 1 && r.losses > r.wins, fact: (r) => `${r.matches}경기 뛰고 경험치 가득.` },
  { id: "bloom", title: "늦게 피는 꽃", joke: "원래 이런 꽃이 오래 갑니다.", weight: 4,
    when: (r) => r.losses > r.wins, fact: (r) => `${r.matches}경기로 물 듬뿍 줌.` },
  { id: "couple", title: "혼복 무패 조합", joke: "이 조합 반칙 아닌가요?", weight: 8,
    when: (r) => r.mixedMatches >= 2 && r.mixedWins === r.mixedMatches, fact: (r) => `혼복 ${r.mixedMatches}경기 전부 승리.` },
  { id: "knife", title: "어디 둬도 이김", joke: "다용도실에 꼭 필요한 인재.", weight: 8,
    when: (r) => r.typesWon >= 2, most: (r) => r.typesWon, fact: (r) => `경기 유형 ${r.typesWon}가지에서 다 이겨봄.` },
  { id: "espresso", title: "짧고 굵게", joke: "에스프레소 같은 사람.", weight: 8,
    when: (r) => r.fewerMatches && r.wins > r.losses, fact: (r) => `${r.matches}경기만 뛰고 ${r.wins}승.` },
  // 맞대결
  { id: "wanted", title: "1등 잡은 사람", joke: "현상금은 어디서 받죠?", weight: 10,
    when: (r) => r.beatAce > 0, fact: () => "전체 1등을 이겨버림." },
  { id: "passenger", title: "버스 승객", joke: "기사님, 감사합니다.", weight: 8, tease: true,
    when: (r) => r.wonWithAce > 0, fact: (r) => `전체 1등과 한 팀으로 ${r.wonWithAce}승.` },
  { id: "dice", title: "대진운이 잘못함", joke: "추첨한 사람 나오세요.", weight: 8,
    when: (r) => r.metAce >= 2, most: (r) => r.metAce, fact: (r) => `전체 1등을 ${r.metAce}번이나 만남.` },
  { id: "boomerang", title: "복수 성공", joke: "받은 건 돌려드립니다.", weight: 9,
    when: (r) => r.avenged, fact: () => "졌던 상대를 다시 만나 이김." },
  { id: "stamp", title: "도장 깨기", joke: "다음 도장은 어디죠?", weight: 5,
    when: (r) => r.opponents >= 4, most: (r) => r.opponents, fact: (r) => `상대 ${r.opponents}명과 맞대결.` },
  { id: "buddy", title: "영혼의 단짝", joke: "이제 눈빛만 봐도 압니다.", weight: 6,
    when: (r) => r.samePartner >= 2, most: (r) => r.samePartner, fact: (r) => `같은 파트너와 ${r.samePartner}경기.` },
  { id: "puzzle", title: "이 조합 해체 금지", joke: "계약서 가져오겠습니다.", weight: 8,
    when: (r) => r.samePartnerWins >= 2, most: (r) => r.samePartnerWins, fact: (r) => `같은 파트너와 ${r.samePartnerWins}승.` },
  { id: "ticket", title: "파트너 부자", joke: "번호표 뽑고 기다려주세요.", weight: 5,
    when: (r) => r.partners >= 3 && r.partners === r.matches, fact: (r) => `매 경기 새 파트너, 총 ${r.partners}명.` },
  // 점수 (추가)
  { id: "candy", title: "딱 하나만 줌", joke: "정 없어 보일까 봐.", weight: 8,
    when: (r) => r.sixOnes > 0, fact: (r) => `6:1 승리 ${r.sixOnes}번.` },
  { id: "textbook", title: "정석대로 이김", joke: "참고서에 실릴 예정.", weight: 6,
    when: (r) => r.sixFours > 0, fact: (r) => `6:4 승리 ${r.sixFours}번.` },
  { id: "clockout", title: "칼퇴 요정", joke: "야근은 안 합니다.", weight: 7,
    when: (r) => r.bestMargin >= 4, most: (r) => r.bestMargin, fact: (r) => `${r.bestMargin}점 차로 빠르게 끝냄.` },
  { id: "delete", title: "순간 삭제", joke: "상대는 눈만 깜빡였을 뿐.", weight: 7,
    when: (r) => r.bestMargin >= 4, fact: (r) => `${r.bestMargin}점 차 승리.` },
  { id: "wall", title: "벽이랑 친 기분", joke: "넘어가질 않습니다.", weight: 7,
    when: (r) => r.conceded / r.matches < 4, most: (r) => -r.conceded / r.matches,
    fact: (r) => `경기당 ${perMatch(r.conceded, r)}점만 내줌.` },
  { id: "sword", title: "공격력 만렙", joke: "방어력은 묻지 마세요.", weight: 7,
    when: (r) => r.points > 0, most: (r) => r.points / r.matches, fact: (r) => `경기당 ${perMatch(r.points, r)}점 득점.` },
  { id: "receipt", title: "코트비 다 뽑음", joke: "사장님이 울고 계십니다.", weight: 6,
    when: () => true, most: (r) => r.points + r.conceded, fact: (r) => `오늘 총 ${r.points + r.conceded}게임을 뜀.` },
  { id: "breakeven", title: "본전치기", joke: "벌지도 잃지도 않았습니다.", weight: 8,
    when: (r) => r.points === r.conceded && r.wins + r.losses > 0, fact: (r) => `${r.points}점 따고 ${r.conceded}점 내줌.` },
  { id: "rich", title: "득실차 부자", joke: "이자만으로 먹고삽니다.", weight: 8,
    when: (r) => r.points > r.conceded, most: (r) => r.points - r.conceded, fact: (r) => `득실차 +${r.points - r.conceded}, 오늘의 1위.` },
  { id: "final", title: "매 경기가 결승전", joke: "보는 사람이 더 힘듦.", weight: 9,
    when: (r) => r.matches >= 2 && r.bestMargin <= 1 && r.worstMargin >= -1, fact: (r) => `${r.matches}경기 전부 한 점 차 이내.` },
  { id: "card", title: "한 끗 차이로 이김", joke: "밑장은 안 뺐습니다.", weight: 7,
    when: (r) => r.closeWins > 0, fact: (r) => `한 점 차 승리 ${r.closeWins}번.` },
  { id: "almost", title: "거의 다 이김", joke: "'거의'가 문제입니다.", weight: 7, tease: true,
    when: (r) => r.closeLosses > 0, fact: (r) => `한 점 차 패배 ${r.closeLosses}번.` },
  { id: "cake", title: "한 입 남기고 뺏김", joke: "딸기는 아껴 먹지 맙시다.", weight: 6, tease: true,
    when: (r) => r.closeLosses > 0, fact: (r) => `한 점 차 패배 ${r.closeLosses}번.` },
  { id: "copy", title: "복붙 장인", joke: "Ctrl+C, Ctrl+V.", weight: 8,
    when: (r) => r.repeatedCount >= 2, most: (r) => r.repeatedCount, fact: (r) => `${r.repeatedScore} 스코어만 ${r.repeatedCount}번.` },
  { id: "buffet", title: "스코어 뷔페", joke: "한 접시씩 다 먹어봄.", weight: 6,
    when: (r) => r.matches >= 3 && r.allScoresDiffer, fact: (r) => `${r.matches}경기 점수가 전부 다름.` },
  { id: "umbrella", title: "득점 보험", joke: "보험사가 탐내는 인재.", weight: 6,
    when: (r) => r.minPoints >= 3, most: (r) => r.minPoints, fact: (r) => `모든 경기 ${r.minPoints}점 이상 보장.` },
  { id: "eraser", title: "한 경기만 지워줘", joke: "그 경기는 없던 걸로.", weight: 7, tease: true,
    when: (r) => r.worstMargin <= -4, fact: (r) => `${-r.worstMargin}점 차 패배, 기억에서 삭제.` },
  { id: "bread", title: "빵점도 빵이다", joke: "빵집 오픈 예정.", weight: 7, tease: true,
    when: (r) => r.minPoints === 0, fact: () => "0점 경기, 갓 구웠습니다." },
  { id: "gem", title: "소중한 1점", joke: "가보로 물려줄 예정.", weight: 7, tease: true,
    when: (r) => r.minPoints === 1, fact: () => "1점 낸 경기, 그 1점이 명품." },
  { id: "handshake", title: "비긴 걸로 합시다", joke: "둘 다 이긴 거 아닌가요?", weight: 7,
    when: (r) => r.ties > 0, fact: (r) => `무승부 ${r.ties}번.` },
  // 더블폴트 (추가)
  { id: "parcel", title: "서브 오배송", joke: "주소는 맞는데 네트에 걸림.", weight: 9, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= 3, most: (r) => r.doubleFaults, fact: (r) => `더블폴트 ${r.doubleFaults}개, 반품 불가.` },
  { id: "gift", title: "점수 선물 세트", joke: "포장까지 해드렸습니다.", weight: 7, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= 3, fact: (r) => `더블폴트 ${r.doubleFaults}개 드림.` },
  { id: "clean", title: "서브 청정구역", joke: "먼지 한 톨 없습니다.", weight: 7, needsDoubleFaults: true,
    when: (r) => r.doubleFaults === 0, fact: (r) => `${r.matches}경기 더블폴트 0개.` },
  { id: "second", title: "세컨서브 장인", joke: "두 번째가 진짜입니다.", weight: 6, needsDoubleFaults: true,
    when: (r) => r.doubleFaults === 0, fact: () => "더블폴트 0개, 실수 없음." },
  { id: "human", title: "사람인 거 인증", joke: "로봇인 줄 알았잖아요.", weight: 6, needsDoubleFaults: true,
    when: (r) => r.doubleFaults === 1, fact: () => "더블폴트 딱 1개." },
  // 흐름 (추가)
  { id: "sandwich", title: "승리 샌드위치", joke: "가운데는 묻지 않기로.", weight: 8,
    when: (r) => r.matches >= 3 && r.firstResult > 0 && r.lastResult > 0 && r.losses > 0, fact: () => "첫 경기도 마지막 경기도 승리." },
  { id: "crispy", title: "겉패속승", joke: "겉은 졌고 속은 이겼습니다.", weight: 7, tease: true,
    when: (r) => r.firstResult < 0 && r.lastResult < 0 && r.wins > 0, fact: () => "처음과 끝은 패배, 가운데는 승리." },
  { id: "finish", title: "마지막은 승리로", joke: "끝이 좋으면 다 좋은 겁니다.", weight: 5,
    when: (r) => r.lastResult > 0, fact: () => "막판 승리로 기분 좋게 퇴근." },
  { id: "alarm", title: "첫판부터 이김", joke: "몸 풀 시간도 안 줌.", weight: 5,
    when: (r) => r.firstResult > 0, fact: () => "첫 경기부터 바로 승리." },
  { id: "stairs", title: "갈수록 세짐", joke: "한 시간만 더 했으면 우승.", weight: 7,
    when: (r) => r.lastResult - r.firstResult >= 3, most: (r) => r.lastResult - r.firstResult,
    fact: (r) => `첫 경기 ${signed(r.firstResult)}점, 마지막 ${signed(r.lastResult)}점.` },
  { id: "iron", title: "체력 괴물", joke: "산소통은 장식입니다.", weight: 6,
    when: (r) => r.longestRun >= 3, fact: (r) => `안 쉬고 ${r.longestRun}경기 연속 출전.` },
  { id: "hammock", title: "휴식도 전략", joke: "혼자 작전타임 길게 씀.", weight: 5, tease: true,
    when: (r) => r.longestRest >= 2, fact: (r, ctx) => `한 번에 ${r.longestRest * ctx.matchMinutes}분 휴식.` },
  { id: "mic", title: "벤치 해설위원", joke: "편파 해설로 유명합니다.", weight: 5, tease: true,
    when: (r) => r.longestRest >= 2, fact: (r, ctx) => `${r.longestRest * ctx.matchMinutes}분 쉬며 관전.` },
  { id: "celebrity", title: "주인공은 늦게 옴", joke: "레드카펫 깔아주세요.", weight: 5,
    when: (r) => r.firstSlot >= 1, most: (r) => r.firstSlot, fact: (r) => `${r.firstSlot + 1}번째 타임에 첫 등장.` },
  { id: "door", title: "먼저 일어납니다", joke: "뒤풀이 자리는 맡아놨음.", weight: 4,
    when: (r) => !r.playsLastSlot, fact: (r) => `${r.matches}경기 깔끔하게 끝내고 퇴장.` },
  { id: "openrun", title: "오픈런 성공", joke: "대기번호 1번입니다.", weight: 4,
    when: (r) => r.playsFirstSlot, fact: () => "문 열자마자 첫 타임 출전." },
  // 예비: 누구나 받을 수 있어 칭호 없는 사람이 생기지 않게 함
  { id: "sweat", title: "땀은 배신 안 함", joke: "내일 근육통이 증명합니다.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 완주.` },
  { id: "energy", title: "코트의 활력소", joke: "이 사람 있으면 안 심심함.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 내내 에너지 담당.` },
  { id: "dark", title: "다크호스", joke: "다음 대회 대진표를 긴장시킴.", weight: 1,
    when: () => true, fact: () => "오늘은 전력을 숨겼음." },
  { id: "form", title: "폼은 이미 프로", joke: "사진은 무조건 잘 나옴.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 모두 자세 하나로 압도.` },
  { id: "manner", title: "매너 플레이어", joke: "이런 분과 또 치고 싶습니다.", weight: 1,
    when: () => true, fact: () => "나이스 샷은 상대에게도." },
  { id: "snack", title: "간식 원정대", joke: "테니스는 거들 뿐.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 뛰고 당 충전 완료.` },
  { id: "legend", title: "전설의 시작", joke: "이 카드, 나중에 비싸집니다.", weight: 1,
    when: () => true, fact: () => "훗날 오늘을 1화라고 부름." },
  { id: "captain", title: "파이팅 대장", joke: "옆 코트까지 들렸습니다.", weight: 1,
    when: () => true, fact: () => "목소리만큼은 우승." },
];

const LAST_RESORT = TITLE_RULES.filter((rule) => rule.weight === 1);

function buildRecords(schedule: ScheduleMatch[], matchScores: MatchScores) {
  const played = schedule.filter(
    (m) => !m.empty && m.teamA && m.teamB && matchScores[makeMatchKey(m.time, m.court)]
  );
  const slots = [...new Set(played.map((m) => m.time))].sort();
  const games = new Map<
    string,
    Array<{ slot: number; type: string | undefined; own: number; opp: number; partner: string; rivals: string[]; df: number }>
  >();

  for (const match of played) {
    const score = matchScores[makeMatchKey(match.time, match.court)];
    for (const side of ["teamA", "teamB"] as const) {
      const players = match[side]!;
      players.forEach((player, i) => {
        if (!player.trim()) return;
        const list = games.get(player) ?? [];
        list.push({
          slot: slots.indexOf(match.time),
          type: match.type,
          own: side === "teamA" ? score.a : score.b,
          opp: side === "teamA" ? score.b : score.a,
          partner: players[1 - i].trim(),
          rivals: match[side === "teamA" ? "teamB" : "teamA"]!.filter((name) => name.trim()),
          df: score.df?.[side][i] ?? 0,
        });
        games.set(player, list);
      });
    }
  }

  const records = new Map<string, PlayerRecord>();
  for (const [player, list] of games) {
    list.sort((a, b) => a.slot - b.slot);
    const margins = list.map((g) => g.own - g.opp);
    const count = (test: (margin: number, i: number) => boolean) => margins.filter(test).length;
    const sum = (pick: (g: (typeof list)[number]) => number) => list.reduce((n, g) => n + pick(g), 0);

    let run = 1;
    let longestRun = 1;
    let longestRest = 0;
    for (let i = 1; i < list.length; i += 1) {
      const gap = list[i].slot - list[i - 1].slot;
      run = gap === 1 ? run + 1 : 1;
      longestRun = Math.max(longestRun, run);
      longestRest = Math.max(longestRest, gap - 1);
    }

    let streak = 0;
    let winStreak = 0;
    let lossRun = 0;
    let escapedStreak = 0;
    for (const m of margins) {
      streak = m > 0 ? streak + 1 : 0;
      winStreak = Math.max(winStreak, streak);
      if (m > 0) escapedStreak = Math.max(escapedStreak, lossRun);
      lossRun = m < 0 ? lossRun + 1 : 0;
    }
    const [repeatedScore, repeatedCount] = maxCount(
      list.filter((g) => g.own >= g.opp).map((g) => `${g.own}:${g.opp}`)
    );
    const lostTo = new Set<string>();
    let avenged = false;
    list.forEach((g, i) => {
      if (margins[i] > 0 && g.rivals.some((name) => lostTo.has(name))) avenged = true;
      if (margins[i] < 0) g.rivals.forEach((name) => lostTo.add(name));
    });

    records.set(player, {
      matches: list.length,
      wins: count((m) => m > 0),
      losses: count((m) => m < 0),
      ties: count((m) => m === 0),
      points: sum((g) => g.own),
      conceded: sum((g) => g.opp),
      doubleFaults: sum((g) => g.df),
      bestMargin: Math.max(...margins),
      worstMargin: Math.min(...margins),
      closeWins: count((m) => m === 1),
      closeLosses: count((m) => m === -1),
      bagels: list.filter((g) => g.own === 6 && g.opp === 0).length,
      mixedWins: count((m, i) => m > 0 && list[i].type === "MXD"),
      partners: new Set(list.map((g) => g.partner).filter(Boolean)).size,
      firstResult: margins[0],
      lastResult: margins[margins.length - 1],
      longestRun,
      longestRest,
      playsFirstSlot: list[0].slot === 0,
      playsLastSlot: list[list.length - 1].slot === slots.length - 1,
      firstSlot: list[0].slot,
      winStreak,
      escapedStreak,
      alternates:
        margins.length >= 3 && margins.every((m, i) => m !== 0 && (i === 0 || m > 0 !== margins[i - 1] > 0)),
      sixOnes: list.filter((g) => g.own === 6 && g.opp === 1).length,
      sixFours: list.filter((g) => g.own === 6 && g.opp === 4).length,
      minPoints: Math.min(...list.map((g) => g.own)),
      repeatedScore,
      repeatedCount,
      allScoresDiffer: new Set(list.map((g) => `${g.own}:${g.opp}`)).size === list.length,
      mixedMatches: list.filter((g) => g.type === "MXD").length,
      typesWon: new Set(list.filter((g) => g.own > g.opp).map((g) => g.type)).size,
      opponents: new Set(list.flatMap((g) => g.rivals)).size,
      samePartner: maxCount(list.map((g) => g.partner).filter(Boolean))[1],
      samePartnerWins: maxCount(list.filter((g) => g.own > g.opp).map((g) => g.partner).filter(Boolean))[1],
      avenged,
      isAce: false,
      sharesAce: false,
      isRunnerUp: false,
      fewerMatches: false,
      beatAce: 0,
      metAce: 0,
      wonWithAce: 0,
    });
  }

  // 다른 사람과 비교해야 나오는 기록
  const all = [...records.values()].filter((r) => r.wins > 0);
  const levels = [...new Set(all.map(strength))].sort((a, b) => b - a);
  const mostMatches = Math.max(0, ...[...records.values()].map((r) => r.matches));
  const aceCount = all.filter((r) => strength(r) === levels[0]).length;
  const isAce = (name: string) => records.get(name)?.isAce === true;
  for (const r of records.values()) {
    r.isAce = r.wins > 0 && strength(r) === levels[0];
    r.sharesAce = r.isAce && aceCount > 1;
    r.isRunnerUp = r.wins > 0 && strength(r) === levels[1] && aceCount === 1;
    r.fewerMatches = r.matches < mostMatches;
  }
  for (const [player, list] of games) {
    const r = records.get(player)!;
    if (r.isAce) continue;
    for (const g of list) {
      if (g.rivals.some(isAce)) {
        r.metAce += 1;
        if (g.own > g.opp) r.beatAce += 1;
      }
      if (g.own > g.opp && isAce(g.partner)) r.wonWithAce += 1;
    }
  }
  return records;
}

/** 헝가리안 알고리즘. cost는 행 ≤ 열이어야 하며, 행마다 배정된 열 번호를 돌려줌 */
function minCostAssignment(cost: number[][]): number[] {
  const n = cost.length;
  const m = cost[0]?.length ?? 0;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(m + 1).fill(0);
  const rowOf = new Array<number>(m + 1).fill(0);
  const way = new Array<number>(m + 1).fill(0);

  for (let i = 1; i <= n; i += 1) {
    rowOf[0] = i;
    let col = 0;
    const minv = new Array<number>(m + 1).fill(Infinity);
    const used = new Array<boolean>(m + 1).fill(false);
    do {
      used[col] = true;
      const row = rowOf[col];
      let delta = Infinity;
      let next = 0;
      for (let j = 1; j <= m; j += 1) {
        if (used[j]) continue;
        const reduced = cost[row - 1][j - 1] - u[row] - v[j];
        if (reduced < minv[j]) {
          minv[j] = reduced;
          way[j] = col;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          next = j;
        }
      }
      for (let j = 0; j <= m; j += 1) {
        if (used[j]) {
          u[rowOf[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      col = next;
    } while (rowOf[col] !== 0);
    do {
      const prev = way[col];
      rowOf[col] = rowOf[prev];
      col = prev;
    } while (col !== 0);
  }

  const result = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j += 1) {
    if (rowOf[j] > 0) result[rowOf[j] - 1] = j - 1;
  }
  return result;
}

const NOT_ELIGIBLE = 1000;

/** 문자열마다 고정된 0~1 값 (FNV-1a) */
function stableRandom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

export function computePlayerTitles(
  schedule: ScheduleMatch[],
  matchScores: MatchScores,
  { matchMinutes, allowTease, eventKey }: { matchMinutes: number; allowTease: boolean; eventKey: string }
): Map<string, PlayerTitle> {
  const records = buildRecords(schedule, matchScores);
  // 이름순으로 고정해, 같은 점수면 누가 언제 열어도 같은 칭호가 나오게 함
  const players = [...records.keys()].sort();
  const result = new Map<string, PlayerTitle>();
  if (players.length === 0) return result;

  const hasDoubleFaults = players.some((p) => records.get(p)!.doubleFaults > 0);
  const rules = TITLE_RULES.filter(
    (rule) => (allowTease || !rule.tease) && (hasDoubleFaults || !rule.needsDoubleFaults)
  );

  const weights = rules.map((rule) => {
    const eligible = players.filter((player) => rule.when(records.get(player)!));
    const best = rule.most ? Math.max(...eligible.map((p) => rule.most!(records.get(p)!))) : null;
    return new Map(
      eligible
        .filter((p) => best === null || rule.most!(records.get(p)!) === best)
        .filter((p) => !rule.tease || records.get(p)!.losses < records.get(p)!.matches)
        .map((p) => {
          const record = records.get(p)!;
          return [p, typeof rule.weight === "function" ? rule.weight(record) : rule.weight];
        })
    );
  });

  // 대진마다 다른 칭호가 나오도록 섞음. 같은 대진은 누가 언제 열어도 같음
  const shuffled = weights.map((w, i) => {
    const { id, weight } = rules[i];
    const spread = weight === 1 ? 4 : 6;
    return new Map(
      [...w].map(([player, base]) => [
        player,
        base * 0.6 + stableRandom(`${eventKey}/${id}`) * spread + stableRandom(`${eventKey}/${id}/${player}`) * 0.4,
      ])
    );
  });

  // 칭호보다 사람이 많아도 배정되도록 빈 열을 붙임
  const cost = players.map((player) => [
    ...shuffled.map((w) => (w.has(player) ? -w.get(player)! : NOT_ELIGIBLE)),
    ...players.map(() => NOT_ELIGIBLE),
  ]);

  let spare = 0;
  minCostAssignment(cost).forEach((col, row) => {
    const player = players[row];
    const record = records.get(player)!;
    // 인원이 아주 많아 칭호가 동나면 예비 칭호를 돌려 씀
    const rule =
      col < rules.length && weights[col].has(player)
        ? rules[col]
        : LAST_RESORT[spare++ % LAST_RESORT.length];
    result.set(player, {
      player,
      id: rule.id,
      title: rule.title,
      fact: rule.fact(record, { matchMinutes }),
      joke: rule.joke,
      matches: record.matches,
    });
  });
  return result;
}

export const ALL_TITLES = TITLE_RULES.map(({ id, title, joke }) => ({ id, title, joke }));
