"use client";

import { useState } from "react";
import {
  GENDER_LABEL,
  createPlayer,
  nameKey,
  type Club,
  type ClubOp,
  type ClubPlayer,
  type Gender,
} from "@/lib/club";

export interface UnknownName {
  name: string;
  gender: Gender;
}

const NEW = "new";
const GUEST = "guest";
const SAME = "same:";

/** 선욱 ↔ 강선욱처럼 성만 빠진 이름이면 같은 사람으로 추천 (한 명일 때만) */
function guess({ name, gender }: UnknownName, players: ClubPlayer[]): string {
  const matches = players.filter((p) => {
    if (p.gender !== gender) return false;
    const [short, long] = p.name.length < name.length ? [p.name, name] : [name, p.name];
    return short.length >= 2 && long.endsWith(short);
  });
  return matches.length === 1 ? matches[0].id : NEW;
}

/** 등록되지 않은 이름이 누구인지 고르기 */
export function useNameMatcher(club: Club, names: UnknownName[]) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  const keyOf = (item: UnknownName) => nameKey(item.name, item.gender);
  const choiceOf = (item: UnknownName) => choices[keyOf(item)] ?? guess(item, club.players);

  const buildOps = (): ClubOp[] => {
    const created = new Map<string, ClubPlayer>();
    for (const item of names) {
      if (choiceOf(item) === NEW) {
        created.set(keyOf(item), createPlayer(item.name, item.gender, club.players.length + created.size));
      }
    }
    const aliases: Array<{ id: string; name: string }> = [];
    const guests: string[] = [];
    for (const item of names) {
      const choice = choiceOf(item);
      if (choice === NEW) continue;
      if (choice === GUEST) guests.push(keyOf(item));
      else if (choice.startsWith(SAME)) created.get(choice.slice(SAME.length))?.aliases.push(item.name);
      else aliases.push({ id: choice, name: item.name });
    }
    return [
      ...(created.size ? [{ type: "savePlayers" as const, players: [...created.values()] }] : []),
      ...(aliases.length ? [{ type: "addAliases" as const, aliases }] : []),
      ...(guests.length ? [{ type: "addGuests" as const, guests }] : []),
    ];
  };

  const list = (
    <ul className="club-match-names">
      {names.map((item) => {
        const key = keyOf(item);
        const sameTargets = names.filter(
          (other) => other.gender === item.gender && other.name !== item.name && choiceOf(other) === NEW
        );
        const choice = choiceOf(item);
        return (
          <li key={key}>
            <span>
              <strong>{item.name}</strong>
              <small>{GENDER_LABEL[item.gender]}</small>
            </span>
            <select
              aria-label={`${item.name} 님은 누구인가요`}
              value={choice}
              onChange={(e) => {
                const value = e.target.value;
                setChoices((prev) => {
                  const next = { ...prev, [key]: value };
                  // 이 사람과 같다고 골라 둔 이름은 다시 새 선수로
                  if (value !== NEW) {
                    for (const other of Object.keys(next)) if (next[other] === SAME + key) next[other] = NEW;
                  }
                  return next;
                });
              }}
            >
              <option value={NEW}>새 선수로 등록</option>
              {club.players
                .filter((p) => p.gender === item.gender)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} 선수예요
                  </option>
                ))}
              {sameTargets.map((other) => (
                <option key={keyOf(other)} value={SAME + keyOf(other)}>
                  {other.name}님과 같은 사람
                </option>
              ))}
              <option value={GUEST}>손님 (기록 안 함)</option>
            </select>
          </li>
        );
      })}
    </ul>
  );

  return { list, buildOps };
}
