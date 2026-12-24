/** 칭호 카드 그림. viewBox 270×220 기준의 SVG 조각 (사용자 입력은 들어가지 않음) */
const INK = "#182433";
const S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d: string, w = 5, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}" ${S}/>`;
const dot = (x: number, y: number, r: number, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const label = (x: number, y: number, size: number, text: string, fill = INK) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" fill="${fill}">${text}</text>`;

const ball = (x = 135, y = 125, r = 62) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#d6ff33" stroke="${INK}" stroke-width="5"/>` +
  `<path d="M${x - r * 0.62} ${y - r * 0.74}Q${x - r * 0.24} ${y} ${x - r * 0.62} ${y + r * 0.74}M${x + r * 0.62} ${y - r * 0.74}Q${x + r * 0.24} ${y} ${x + r * 0.62} ${y + r * 0.74}" fill="none" stroke="#fff" stroke-width="${Math.max(3, r / 11)}"/>`;

type Mood = "happy" | "open" | "sleepy" | "angry" | "cool" | "wink" | "flat";
const face = (mood: Mood, x = 135, y = 125) => {
  const smile = line(`M${x - 13} ${y + 15}q13 13 26 0`);
  const eyes = dot(x - 19, y - 6, 6) + dot(x + 19, y - 6, 6);
  switch (mood) {
    case "happy":
      return line(`M${x - 27} ${y - 5}q8-10 16 0M${x + 11} ${y - 5}q8-10 16 0`) + smile;
    case "open":
      return eyes + `<path d="M${x - 14} ${y + 12}h28q0 20-14 20t-14-20Z" fill="${INK}"/>`;
    case "sleepy":
      return line(`M${x - 27} ${y - 5}h16M${x + 11} ${y - 5}h16`) + `<circle cx="${x}" cy="${y + 20}" r="6" fill="${INK}"/>`;
    case "angry":
      return eyes + line(`M${x - 30} ${y - 22}l17 8M${x + 30} ${y - 22}l-17 8M${x - 12} ${y + 20}h24`);
    case "cool":
      return `<path d="M${x - 40} ${y - 16}h80l-5 20q-15 8-29 0l-4-10h-4l-4 10q-14 8-29 0Z" fill="${INK}"/>` + smile;
    case "wink":
      return dot(x - 19, y - 6, 6) + line(`M${x + 11} ${y - 5}q8-8 16 0`) + smile;
    default:
      return eyes + line(`M${x - 10} ${y + 20}h20`);
  }
};
const star = (x: number, y: number, r: number, fill = "#ffd23e") => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 ? r * 0.48 : r;
    return `${(x + Math.cos(angle) * radius).toFixed(1)} ${(y + Math.sin(angle) * radius).toFixed(1)}`;
  });
  return shape(`M${points.join("L")}Z`, fill);
};
const heart = (x: number, y: number, s: number, fill: string) =>
  shape(`M${x} ${y + 9 * s}C${x - 26 * s} ${y - 8 * s} ${x - 10 * s} ${y - 24 * s} ${x} ${y - 9 * s}C${x + 10 * s} ${y - 24 * s} ${x + 26 * s} ${y - 8 * s} ${x} ${y + 9 * s}Z`, fill);

const WING =
  "M0 0C20-52 62-66 92-52 84-40 80-34 72-30 84-28 86-20 78-10 66-8 60-6 54-4 62 4 58 14 46 18 28 24 10 18 0 0Z";
const SEEDS = [[78, 66, 20], [112, 42, 70], [158, 40, -30], [196, 68, 40], [210, 112, -60], [192, 158, 15], [146, 182, 80], [98, 172, -25], [68, 130, 50], [92, 92, -50]]
  .map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.5" fill="#fff6df" transform="rotate(${a} ${x} ${y})"/>`)
  .join("");
const badge = (x: number, y: number, text: string, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="40" fill="${fill}" ${S}/>` + label(x, y + 14, 40, text);

const ART: Record<string, string> = {
  ace: ball(135, 138) + face("cool", 135, 138) + shape("M88 78l-8-52 30 22 25-34 25 34 30-22-8 52Z", "#ffd23e"),
  undefeated: ball() + face("flat") + label(214, 74, 58, "?") + label(52, 92, 40, "?"),
  half:
    shape("M150 34c44 0 66 34 60 70-6 34-40 52-74 48l-22 22-24-24 20-24c-10-44 6-92 40-92Z", "#f0a83c") +
    `<path d="M150 36c42 0 62 32 57 66-6 32-38 50-70 46Z" fill="#e2432e"/>` + line("M150 36 137 148") +
    shape("M90 150l24 24-20 18c2 16-20 20-24 6-14-4-10-24 4-24Z", "#fff6df"),
  one:
    `<circle cx="135" cy="112" r="88" fill="#fff" ${S}/><circle cx="135" cy="112" r="62" fill="#ff6b57" ${S}/>` + ball(135, 112, 36) + label(135, 128, 44, "1"),
  collector: badge(62, 128, "승", "#d6ff33") + badge(208, 128, "패", "#ff9d8a") + badge(135, 84, "무", "#ffffff") + star(135, 178, 18),
  peace: line("M196 200V40", 8) + shape("M196 42c-30-16-50 14-84 0v56c34 14 54-16 84 0Z", "#fff") + ball(104, 150, 50) + face("happy", 104, 150),
  mixed: ball(88, 134, 52) + face("happy", 88, 134) + ball(186, 134, 52) + face("wink", 186, 134) + heart(137, 58, 1.7, "#ff5f7e"),
  revenge: ball() + face("angry") + shape("M74 92q61-26 122 0l-3 17q-58-24-116 0Z", "#e2432e") + shape("M192 96l34-16-6 24 22 10-46 2Z", "#e2432e"),
  bagel:
    `<circle cx="137" cy="112" r="92" fill="#d98a3d" ${S}/>` + line("M72 92A72 72 0 0 1 150 38", 12, "#f0b56c") + SEEDS + dot(137, 112, 36) + ball(137, 112, 30),
  curse:
    shape("M62 205V104a73 73 0 0 1 146 0V205l-24-18-24 18-25-18-24 18-25-18Z", "#fff") + line("M100 84l18 12M170 84l-18 12", 6) + dot(112, 108, 7) + dot(158, 108, 7) + label(135, 166, 42, "5:6"),
  steel: heart(135, 122, 4.6, "#aebccb") + line("M88 72q8-10 20-8", 9, "#fff") + [[78, 92], [192, 92], [135, 146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${INK}" stroke-width="4"/>`).join("") + line("M108 108h18l8-16 12 30 8-14h14", 5),
  bulldozer:
    shape("M88 60h62v62H88Z", "#ffd23e") + shape("M100 72h38v28h-38Z", "#bfe6ff") + shape("M62 112h126v36H62Z", "#ffd23e") + shape("M196 92h20q-10 34 16 72h-36Z", "#aebccb") + line("M186 132h12", 9) +
    `<rect x="54" y="146" width="136" height="42" rx="21" fill="${INK}"/>` + dot(78, 167, 11, "#fff") + dot(122, 167, 11, "#fff") + dot(166, 167, 11, "#fff") + ball(242, 172, 18),
  salt:
    shape("M96 76h78l12 116q-51 16-102 0Z", "#fff") + shape("M96 76q39-58 78 0Z", "#aebccb") + dot(122, 58, 4) + dot(136, 52, 4) + dot(150, 58, 4) + face("flat", 135, 128) + label(135, 186, 24, "SALT") + dot(214, 72, 4) + dot(228, 96, 4) + dot(212, 118, 4),
  vending:
    `<rect x="72" y="18" width="126" height="184" rx="10" fill="#ff6b57" ${S}/><rect x="86" y="34" width="70" height="104" rx="4" fill="#eaf6ff" ${S}/>` +
    [[106, 56], [138, 56], [106, 88], [138, 88], [106, 119], [138, 119]].map(([x, y]) => ball(x, y, 11)).join("") + dot(178, 60, 6, "#fff") + dot(178, 82, 6, "#fff") + `<rect x="92" y="156" width="86" height="28" rx="4" fill="${INK}"/>` + ball(135, 172, 14),
  coaster:
    line("M14 190Q48 190 72 104T126 50Q156 50 172 118T256 150", 9) + line("M40 176v28M72 106v98M106 56v148M150 64v140M182 142v62M222 158v46", 4) + `<g transform="rotate(-62 70 92)">` + shape("M46 78h52v24H46Z", "#ff6b57") + `</g>` + ball(56, 74, 19) + ball(136, 30, 17),
  steady:
    line("M24 178h222", 6) + line("M44 178V62M44 178", 6) + line("M58 122H228", 8, "#ff6b57") + [76, 126, 176, 226].map((x) => ball(x, 122, 19)).join(""),
  angel:
    `<g transform="translate(182 118)">${shape(WING, "#fff")}</g><g transform="translate(88 118) scale(-1 1)">${shape(WING, "#fff")}</g>` + ball() + face("happy") +
    `<ellipse cx="135" cy="38" rx="44" ry="12" fill="none" stroke="${INK}" stroke-width="15"/><ellipse cx="135" cy="38" rx="44" ry="12" fill="none" stroke="#ffd23e" stroke-width="7"/>`,
  server: ball(135, 96) + face("flat", 135, 96) + line("M92 88h28v18H98ZM150 88h28l-6 18h-22ZM120 92h30", 4) + shape("M122 152h26l-6 16 12 34-19 14-19-14 12-34Z", "#3569d4"),
  greedy: shape("M54 124C30 82 74 66 66 26c38 14 42 40 40 54 14-14 12-30 10-40 46 26 56 60 40 84Z", "#ff8a3d") + ball(142, 138, 58) + face("angry", 142, 138) + ball(222, 60, 22),
  dfwin: ball() + face("cool") + star(48, 62, 24) + star(224, 58, 28) + label(135, 48, 40, "DF×"),
  slowstart: ball(135, 132) + face("sleepy", 135, 132) + label(202, 70, 44, "Z") + label(230, 38, 30, "z") + shape("M78 104q12-48 64-46 40 2 50 40Z", "#7ea6ff") + dot(76, 106, 11, "#fff"),
  battery:
    `<rect x="42" y="68" width="172" height="96" rx="14" fill="#fff" ${S}/><rect x="214" y="98" width="18" height="36" rx="5" fill="${INK}"/><rect x="56" y="82" width="24" height="68" rx="5" fill="#e2432e"/>` + face("sleepy", 148, 114),
  nonstop: ball(150, 122) + face("open", 150, 122) + shape("M92 92q58-28 116 0l-3 16q-55-22-110 0Z", "#ff6b57") + line("M18 92h52M8 124h56M24 156h48", 7) + shape("M224 74q-14 22 0 26 14-4 0-26Z", "#7cc7ff"),
  bench: ball(135, 92, 56) + face("cool", 135, 92) + shape("M34 146h202v18H34Z", "#c98545") + line("M58 166v36M212 166v36", 8) + line("M34 126h36M200 126h36", 12, "#c98545"),
  social: ball(68, 138, 44) + face("wink", 68, 138) + ball(202, 138, 44) + face("open", 202, 134) + ball(135, 112, 56) + face("happy", 135, 112) + star(66, 56, 18) + star(208, 56, 18),
  opener: line("M135 18v24M62 46l16 20M208 46l-16 20M26 108l24 8M244 108l-24 8", 8) + shape("M68 164a67 67 0 0 1 134 0Z", "#ffb52e") + face("happy", 135, 136) + line("M20 166h230M48 190h174", 7),
  closer: shape("M168 26a86 86 0 1 0 54 138A74 74 0 0 1 168 26Z", "#ffe48a") + line("M92 108h16") + dot(104, 134, 5) + star(208, 62, 17, "#fff") + star(238, 112, 11, "#fff"),
  attendance:
    `<rect x="60" y="22" width="150" height="176" rx="8" fill="#fff" ${S}/>` + line("M86 60h98M86 88h98M86 116h60", 6) + line("M84 40h50", 6) + `<circle cx="174" cy="154" r="28" fill="#e2432e" ${S}/>` + line("M161 154l10 11 17-21", 7, "#fff"),
  sweat: ball() + face("happy") + [[62, 56], [208, 60], [224, 120]].map(([x, y]) => shape(`M${x} ${y - 18}q-16 26 0 32 16-6 0-32Z`, "#7cc7ff")).join(""),
  energy: ball() + face("open") + shape("M222 26l-32 48h22l-12 40 42-54h-24l16-34Z", "#ffd23e") + shape("M52 40l-24 40h18l-8 32 32-44H52l10-28Z", "#ffd23e"),
  dark:
    shape("M76 204C70 140 84 92 124 64l-2-34 28 24c42 10 58 46 76 78l-18 24-42-14c-8 22 6 38 10 62Z", "#39455a") + dot(158, 92, 6, "#fff") + line("M122 66C92 88 80 122 82 160", 9, "#8b98ad"),
  form: ball(135, 118, 56) + face("wink", 135, 118) + line("M42 40h34M42 40v32M228 40h-34M228 40v32M42 198h34M42 198v-32M228 198h-34M228 198v-32", 8) + star(196, 74, 16),
  manner: ball(135, 142, 56) + face("happy", 135, 142) + `<rect x="98" y="18" width="74" height="56" ${S} fill="${INK}"/><rect x="98" y="56" width="74" height="14" fill="#e2432e"/>` + line("M80 80h110", 11),
  snack: shape("M135 22 226 186q-91 28-182 0Z", "#fff") + shape("M98 128h74v72q-37 6-74 0Z", "#2b3a37") + dot(118, 100, 6) + dot(152, 100, 6) + line("M125 112q10 9 20 0", 4),
  legend: shape("M88 34h94v54q0 48-47 54-47-6-47-54Z", "#ffd23e") + line("M88 52H56q0 44 38 48M182 52h32q0 44-38 48", 8) + shape("M122 142h26v26h-26ZM92 168h86v28H92Z", "#ffd23e") + star(135, 84, 24, "#fff"),
  captain: ball(96, 126, 56) + face("open", 96, 126) + shape("M150 112l66-38v96l-66-36Z", "#ff6b57") + line("M232 88l20-14M236 122h24M232 154l20 14", 7),
};

const PALETTES = {
  sky: ["#9fd8ff", "#10283c"],
  lime: ["#ccff00", "#2a3800"],
  plum: ["#5a4390", "#ffffff"],
  coral: ["#ffb09e", "#4a1208"],
  yellow: ["#ffdf6b", "#3d2c00"],
  mint: ["#9be8c8", "#06352a"],
  pink: ["#ffc2da", "#4d0d2a"],
  blue: ["#2f5fd0", "#ffffff"],
} as const;

const COLOR_OF: Record<string, keyof typeof PALETTES> = {
  ace: "blue", undefeated: "pink", half: "yellow", one: "mint", collector: "sky", peace: "sky", mixed: "pink", revenge: "coral",
  bagel: "lime", curse: "plum", steel: "coral", bulldozer: "mint", salt: "sky", vending: "yellow", coaster: "mint", steady: "sky",
  angel: "sky", server: "mint", greedy: "pink", dfwin: "coral", slowstart: "plum", battery: "yellow", nonstop: "mint", bench: "yellow",
  social: "coral", opener: "sky", closer: "blue", attendance: "mint", sweat: "coral", energy: "plum", dark: "pink", form: "yellow",
  manner: "mint", snack: "coral", legend: "blue", captain: "sky",
};

export function getTitleArt(id: string): { svg: string; background: string; color: string } {
  const [background, color] = PALETTES[COLOR_OF[id] ?? "sky"];
  return { svg: ART[id] ?? ball() + face("happy"), background, color };
}
