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

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${S}/>`;
const ring = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${S}/>`;
const turn = (angle: number, x: number, y: number, inner: string) => `<g transform="rotate(${angle} ${x} ${y})">${inner}</g>`;
const crown = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${shape("M-44 0l-8-46 28 20 24-32 24 32 28-20-8 46Z", "#ffd23e")}</g>`;
const racket = (x: number, y: number, angle: number, color: string) =>
  turn(angle, x, y, line(`M${x} ${y + 40}v44`, 11) + `<ellipse cx="${x}" cy="${y}" rx="32" ry="40" fill="#fff" stroke="${INK}" stroke-width="15"/><ellipse cx="${x}" cy="${y}" rx="32" ry="40" fill="none" stroke="${color}" stroke-width="7"/>` + line(`M${x - 24} ${y - 14}h48M${x - 26} ${y + 6}h52M${x - 12} ${y - 32}v64M${x + 10} ${y - 32}v64`, 2.5));
const sweat = (x: number, y: number) => shape(`M${x} ${y - 16}q-14 23 0 28 14-5 0-28Z`, "#7cc7ff");

const MORE_ART: Record<string, string> = {
  king: rect(30, 118, 210, 78, "#4fb286") + line("M30 157h210M135 118v78M62 118v78M208 118v78", 4, "#fff") + ball(135, 100, 50) + face("cool", 135, 102) + crown(135, 58, 0.9),
  boss: shape("M84 84C50 70 44 40 58 14 66 40 88 48 108 56ZM186 84c34-14 40-44 26-70-8 26-30 34-50 42Z", "#e2432e") + ball(135, 122, 66) + face("angry", 135, 118) + shape("M112 142h12l-6 14ZM146 142h12l-6 14Z", "#fff"),
  cheat: shape("M74 70h122c36 0 56 98 34 112-22 10-36-34-54-34H94c-18 0-32 44-54 34C18 168 38 70 74 70Z", "#5a4390") + line("M86 90v32M70 106h32", 12, "#fff") + dot(178, 92, 8, "#ffd23e") + dot(194, 108, 8, "#ff6b57") + dot(162, 108, 8, "#7cc7ff") + dot(178, 124, 8, "#d6ff33") + ball(135, 46, 24),
  silver: rect(96, 104, 78, 92, "#ffd23e") + rect(18, 134, 78, 62, "#cfd9e4") + rect(174, 152, 78, 44, "#d98a3d") + label(135, 164, 44, "1") + label(57, 182, 36, "2") + label(213, 186, 28, "3") + ball(57, 92, 40) + face("wink", 57, 92) + crown(135, 98, 0.6),
  train: rect(92, 62, 142, 92, "#ff6b57", 12) + rect(176, 78, 40, 34, "#bfe6ff") + shape("M36 100h60v54H36Z", "#ffd23e") + rect(50, 66, 20, 36, "#39455a") + ring(62, 168, 19, "#fff") + ring(122, 168, 19, "#fff") + ring(172, 168, 19, "#fff") + ring(218, 168, 19, "#fff") + line("M14 194h242", 6) + dot(56, 42, 12, "#fff") + dot(36, 24, 16, "#fff") + ball(134, 94, 24),
  surf: shape("M10 196C16 92 84 26 164 40c54 10 62 66 22 74 6-34-44-34-54 2-10 40 40 56 124 54v26Z", "#7cc7ff") + shape("M98 170q70 24 134-22-52-4-134 22Z", "#ff6b57") + ball(172, 116, 36) + face("cool", 172, 116) + line("M42 150q8-34 30-56", 6, "#fff"),
  escape: rect(34, 24, 202, 172, "#8b98ad", 8) + `<rect x="54" y="44" width="162" height="132" fill="#ffe48a" ${S}/>` + line("M76 44v132M196 44v132", 9) + line("M112 44q-22 60 0 132M160 44q22 60 0 132", 9) + ball(136, 116, 40) + face("open", 136, 112),
  yoyo: line("M196 14v44q0 30-30 60", 4) + rect(178, 6, 36, 18, "#ffb09e") + turn(-20, 118, 136, ring(118, 136, 62, "#ff6b57") + ring(118, 136, 40, "#fff") + ball(118, 136, 28)) + line("M218 96v72M206 112l12-16 12 16M206 152l12 16 12-16", 6),
  medal: shape("M84 10h38l26 66-30 14ZM186 10h-38l-26 66 30 14Z", "#3569d4") + ring(135, 134, 62, "#ffd23e") + ring(135, 134, 45, "#ffe48a") + label(135, 152, 52, "1"),
  bowl: shape("M34 104h202q-6 84-66 92h-70q-60-8-66-92Z", "#e2432e") + `<ellipse cx="135" cy="104" rx="101" ry="26" fill="#ffe48a" ${S}/>` + ball(135, 88, 34) + face("happy", 135, 88) + line("M86 48q-10-14 0-28M184 48q10-14 0-28", 6, "#fff") + label(135, 172, 36, "1승"),
  average: line("M135 40v146M92 190h86", 9) + line("M42 72 228 72", 9) + shape("M12 126h64q-6 32-32 32t-32-32ZM194 126h64q-6 32-32 32t-32-32Z", "#ffd23e") + line("M44 74 14 126M44 74l30 52M226 74l-30 52M226 74l30 52", 4) + label(44, 118, 30, "승") + label(226, 118, 30, "패") + ball(135, 40, 25),
  noodles: ring(135, 112, 90, "#fff") + `<path d="M135 40a72 72 0 0 0 0 144Z" fill="#6b3f22"/><path d="M135 40a72 72 0 0 1 0 144Z" fill="#ff6b57"/>` + line("M135 28q18 42 0 84t0 84", 8, "#fff") + line("M84 82q26 12 36 0M80 112q22 12 40 0M90 144q18 10 32 0", 6, "#ffe48a") + line("M154 78q20 12 34 0M154 112q22 12 42 0M152 146q18 10 30 0", 6, "#ffe48a") + ring(135, 112, 90, "none"),
  profit: line("M34 24v168h210", 8) + rect(54, 142, 34, 48, "#7ea6ff") + rect(102, 112, 34, 78, "#7ea6ff") + rect(150, 82, 34, 108, "#7ea6ff") + line("M50 112 104 76l40 14 76-62", 9, "#e2432e") + line("M196 26h26v26", 9, "#e2432e") + ball(214, 148, 30),
  invest: shape("M46 118c0-46 40-66 88-66s88 24 88 66c0 28-14 46-34 56v24h-28v-14h-52v14H80v-24c-20-10-34-28-34-56Z", "#ffb0c8") + shape("M76 66 70 34l34 18Z", "#ffb0c8") + `<ellipse cx="62" cy="126" rx="20" ry="16" fill="#ff8fb0" ${S}/>` + dot(56, 126, 3) + dot(68, 126, 3) + dot(98, 104, 6) + line("M126 60h40", 7) + ball(146, 28, 20) + line("M222 110q22-4 18-26", 5),
  delivery: rect(20, 66, 136, 98, "#fff") + shape("M156 92h48l36 38v34h-84Z", "#ffd23e") + shape("M172 104h28l20 24h-48Z", "#bfe6ff") + ring(66, 170, 22, "#8b98ad") + ring(196, 170, 22, "#8b98ad") + label(88, 128, 38, "승리") + line("M2 92h12M-6 118h20M2 144h12", 6),
  exp: label(135, 52, 40, "LV.UP", "#ffd23e") + rect(26, 146, 218, 40, "#fff", 20) + `<rect x="34" y="154" width="172" height="24" rx="12" fill="#4fb286"/>` + ball(135, 100, 38) + face("open", 135, 98) + star(54, 98, 18) + star(216, 98, 18),
  bloom: line("M135 116v74", 9, "#2f7d5b") + shape("M135 176q-46 0-54-34 42-4 54 34ZM135 164q42 0 50-32-40-4-50 32Z", "#4fb286") + [0, 60, 120, 180, 240, 300].map((a) => turn(a, 135, 78, `<ellipse cx="135" cy="34" rx="20" ry="24" fill="#ffc2da" ${S}/>`)).join("") + ball(135, 78, 32) + face("happy", 135, 78),
  couple: racket(88, 82, 24, "#3569d4") + racket(182, 82, -24, "#ff5f7e") + heart(135, 56, 1.8, "#ff5f7e") + ball(135, 158, 26),
  knife: rect(48, 112, 174, 54, "#e2432e", 27) + turn(-50, 74, 116, shape("M66 116V44q8-14 16 0v72Z", "#dfe7ef")) + turn(0, 135, 114, shape("M126 112V42h18v70Z", "#dfe7ef") + line("M126 58h9M126 74h9", 4)) + turn(48, 196, 116, shape("M188 116V50l8-14 8 14v66Z", "#dfe7ef")) + ball(135, 139, 19) + dot(72, 139, 6, "#fff") + dot(198, 139, 6, "#fff"),
  espresso: shape("M66 86h118v46q0 46-46 46h-26q-46 0-46-46Z", "#fff") + line("M184 98q40-6 40 22t-44 24", 9) + `<ellipse cx="125" cy="86" rx="59" ry="15" fill="#6b3f22" ${S}/>` + `<ellipse cx="125" cy="188" rx="92" ry="12" fill="#dfe7ef" ${S}/>` + line("M100 58q-12-14 0-28M126 56q12-16 0-32M152 58q-12-14 0-28", 6) + face("cool", 125, 134),
  wanted: rect(58, 8, 154, 194, "#f3dfae", 4) + label(135, 46, 32, "WANTED") + rect(82, 60, 106, 88, "#fff", 2) + ball(135, 110, 34) + face("cool", 135, 110) + crown(135, 82, 0.5) + line("M82 60l106 88M188 60 82 148", 8, "#e2432e") + label(135, 186, 26, "검거 완료"),
  passenger: rect(18, 46, 234, 118, "#4fb286", 16) + [34, 90, 146].map((x) => rect(x, 64, 44, 44, "#bfe6ff", 4)).join("") + rect(204, 64, 34, 84, "#bfe6ff", 4) + ball(112, 92, 20) + ball(56, 92, 20) + line("M18 126h180", 5, "#fff") + ring(72, 168, 22, "#fff") + ring(188, 168, 22, "#fff"),
  dice: turn(-14, 92, 120, rect(44, 72, 96, 96, "#fff", 16) + dot(68, 96, 8) + dot(116, 96, 8) + dot(92, 120, 8) + dot(68, 144, 8) + dot(116, 144, 8)) + turn(16, 190, 92, rect(150, 52, 80, 80, "#ff6b57", 14) + dot(190, 92, 11, "#fff")) + ball(200, 174, 24) + sweat(236, 150),
  boomerang: shape("M56 180C30 96 74 34 176 28c26 0 28 34 4 38-62 8-88 44-82 102 2 26-34 36-42 12Z", "#d98a3d") + line("M66 150l28-8M82 88l26 18M150 38l6 28", 6, "#fff") + ball(178, 138, 44) + face("angry", 178, 138) + line("M226 64q22 26 14 56M246 104l-7 18-16-10", 6),
  stamp: rect(28, 34, 214, 162, "#fff", 10) + [[74, 82], [135, 82], [196, 82], [74, 148], [135, 148]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="#e2432e" stroke-width="6"/>` + label(x, y + 7, 20, "격파", "#e2432e")).join("") + ball(196, 148, 24),
  buddy: ball(84, 124, 56) + face("happy", 84, 124) + ball(186, 124, 56) + face("happy", 186, 124) + shape("M54 58q82-40 162 0l-6 20q-76-34-150 0Z", "#e2432e") + label(135, 62, 22, "단짝", "#fff"),
  puzzle: shape("M30 62h72c-10-32 42-32 32 0h2v44c-32-10-32 42 0 32v52H30Z", "#7ea6ff") + shape("M136 62h104v128H136v-52c-32 10-32-42 0-32Z", "#ffd23e") + face("wink", 80, 142) + face("happy", 190, 130),
  ticket: turn(-8, 135, 112, shape("M28 58h214v34q-22 0-22 20t22 20v34H28v-34q22 0 22-20T28 92Z", "#ffd23e") + line("M180 64v14M180 90v14M180 116v14M180 142v14", 5) + label(114, 104, 28, "대기번호") + label(114, 146, 40, "012")) + ball(214, 184, 24),
  candy: shape("M80 112 28 74l4 40-8 36ZM190 112l52-38-4 40 8 36Z", "#ff9d8a") + ring(135, 112, 58, "#ff5f7e") + line("M96 84q32 20 28 82M136 56q32 38 24 106", 10, "#fff") + ring(135, 112, 58, "none") + label(135, 34, 32, "1개만"),
  textbook: shape("M135 56Q86 26 26 44v138q60-18 109 12 49-30 109-12V44q-60-18-109 12Z", "#fff") + line("M135 56v138", 5) + line("M46 76q36-6 68 8M46 102q36-6 68 8M46 128q36-6 68 8", 5, "#8b98ad") + label(190, 134, 46, "6:4", "#e2432e") + ball(190, 72, 18),
  clockout: ring(112, 104, 82, "#fff") + line("M112 36v10M112 162v10M44 104h10M170 104h10", 6) + line("M112 104V54M112 104v46", 8) + dot(112, 104, 8) + rect(164, 132, 80, 58, "#c98545", 8) + line("M188 130v-14h32v14M164 158h80", 6),
  delete: rect(28, 62, 214, 112, "#dfe7ef", 18) + rect(44, 52, 182, 98, "#fff", 14) + label(135, 118, 46, "DEL", "#e2432e") + ball(214, 40, 22) + line("M18 30l18 14M10 58h20M46 14l8 18", 6),
  wall: rect(22, 62, 226, 134, "#e2694f", 2) + line("M22 95h226M22 129h226M22 162h226M80 62v33M146 62v33M208 62v33M52 95v34M116 95v34M180 95v34M80 129v33M146 129v33M208 129v33M52 162v34M116 162v34M180 162v34", 5) + ball(135, 38, 26) + rect(86, 95, 98, 67, "#ffb09e", 4) + face("flat", 135, 126),
  sword: turn(40, 135, 108, shape("M121 140V22l14-22 14 22v118Z", "#dfe7ef") + line("M135 20v110", 4, "#8b98ad") + rect(92, 138, 86, 18, "#ffd23e") + rect(126, 156, 18, 44, "#c98545")) + label(66, 60, 34, "ATK") + label(208, 184, 34, "99+"),
  receipt: shape("M76 10h118v186l-20-14-20 14-19-14-20 14-19-14-20 14Z", "#fff") + label(135, 46, 24, "영수증") + line("M94 66h50M94 90h50M94 114h50M160 66h16M160 90h16M160 114h16", 5, "#8b98ad") + line("M94 134h82", 4) + label(135, 166, 24, "본전 완료", "#e2432e") + ball(214, 166, 24),
  breakeven: rect(66, 14, 138, 184, "#39455a", 14) + rect(82, 32, 106, 44, "#d6ff33", 4) + label(158, 68, 40, "0") + [100, 135, 170].flatMap((x) => [104, 138, 172].map((y) => rect(x - 13, y - 12, 26, 22, x === 170 ? "#ff8a3d" : "#fff", 4))).join(""),
  rich: shape("M104 62C48 92 28 196 74 198h122c46-2 26-106-30-136Z", "#4fb286") + shape("M96 28q39 20 78 0l-14 36h-50Z", "#4fb286") + line("M100 64h70", 9, "#ffd23e") + ball(135, 134, 38) + label(135, 148, 40, "+") + ring(40, 186, 15, "#ffd23e") + ring(232, 186, 15, "#ffd23e"),
  final: shape("M84 20h102v56q0 54-51 60-51-6-51-60Z", "#ffd23e") + line("M84 40H50q0 46 42 52M186 40h34q0 46-42 52", 8) + shape("M122 134h26v28h-26ZM88 162h94v32H88Z", "#ffd23e") + line("M94 80h20l10-22 16 40 10-18h26", 6, "#e2432e") + sweat(36, 60) + sweat(234, 64),
  card: turn(-14, 96, 118, rect(50, 48, 92, 132, "#fff", 10) + label(74, 84, 30, "5") + heart(96, 122, 1.2, "#e2432e")) + turn(12, 180, 108, rect(134, 40, 92, 132, "#fff", 10) + label(160, 78, 30, "6") + ball(182, 116, 25)) + star(136, 26, 16),
  almost: rect(26, 90, 184, 48, "#fff", 24) + `<rect x="34" y="98" width="158" height="32" rx="16" fill="#4fb286"/>` + label(112, 66, 44, "99%") + ball(224, 114, 30) + label(135, 184, 26, "로딩 중…"),
  cake: shape("M36 112 214 74v98L36 192Z", "#ffe9c9") + shape("M36 112 150 48q56 0 64 26Z", "#fff") + line("M36 150 214 124", 9, "#ff5f7e") + shape("M150 60c-22-14-14-36 4-34 18-2 24 22-4 34Z", "#e2432e") + line("M232 28v64M222 28v20q10 12 20 0V28M232 92v86", 6),
  copy: rect(38, 26, 108, 130, "#fff", 8) + label(66, 100, 44, "C", "#8b98ad") + rect(84, 58, 108, 138, "#fff", 8) + label(138, 144, 56, "V") + line("M104 80h66M104 164h66", 5, "#8b98ad") + ball(216, 60, 30),
  buffet: `<ellipse cx="135" cy="176" rx="116" ry="20" fill="#dfe7ef" ${S}/>` + shape("M42 168a93 93 0 0 1 186 0Z", "#fff") + ring(135, 66, 12, "#ffd23e") + ball(92, 138, 18) + ball(135, 116, 18) + ball(178, 138, 18),
  umbrella: shape("M26 112a109 96 0 0 1 218 0q-18-18-36 0-18-18-37 0-18-18-36 0-18-18-36 0-18-18-37 0-18-18-36 0Z", "#3569d4") + line("M135 112v64q0 22 20 20 14-2 14-18", 8) + line("M135 16V6", 8) + ball(84, 164, 30) + face("happy", 84, 164) + sweat(232, 150) + sweat(20, 150),
  eraser: rect(30, 128, 210, 68, "#fff", 4) + line("M48 150h54M48 174h40", 5) + line("M130 162h84", 10, "#dfe7ef") + turn(-28, 156, 92, rect(108, 60, 104, 60, "#ff9d8a", 10) + `<rect x="108" y="60" width="54" height="60" rx="10" fill="#3569d4" ${S}/>`) + dot(214, 176, 4) + dot(226, 166, 3) + dot(202, 182, 3),
  bread: shape("M52 92C28 40 92 22 135 28c44-6 108 12 84 64v90q0 14-14 14H66q-14 0-14-14Z", "#d98a3d") + shape("M70 94C52 60 98 46 135 48c38-2 84 12 66 46v72q0 12-12 12H82q-12 0-12-12Z", "#ffe48a") + label(135, 152, 88, "0"),
  gem: shape("M84 32h102l40 46-91 106L44 78Z", "#7cc7ff") + line("M44 78h182M84 32l22 46 29 106M186 32l-22 46-29 106M106 78l29-46 29 46", 5) + label(135, 130, 40, "1", "#fff") + star(42, 34, 14) + star(234, 130, 14),
  handshake: ball(72, 88, 48) + face("happy", 72, 88) + ball(198, 88, 48) + face("happy", 198, 88) + shape("M30 146h66l40 14 38-14h66v36h-62l-40 14-46-14H30Z", "#ffd9b8") + line("M112 162l24 20M132 156l24 20", 5) + label(135, 48, 40, "="),
  parcel: shape("M44 70 135 34l91 36v98l-91 34-91-34Z", "#d9a066") + line("M44 70l91 34 91-34M135 104v98", 5) + shape("M80 56l90 34v28l24-10V80l-90-34Z", "#ffe9c9") + label(88, 154, 24, "반송", "#e2432e") + ball(214, 34, 22),
  gift: rect(48, 92, 174, 104, "#e2432e", 4) + rect(38, 66, 194, 34, "#ff6b57", 4) + `<rect x="120" y="66" width="30" height="130" fill="#ffd23e" ${S}/>` + shape("M135 64C92 66 70 18 100 14c22 0 32 28 35 50 3-22 13-50 35-50 30 4 8 52-35 50Z", "#ffd23e") + label(84, 158, 32, "+1", "#fff") + label(186, 158, 32, "+1", "#fff"),
  clean: rect(92, 78, 90, 118, "#7cc7ff", 14) + rect(112, 48, 50, 32, "#fff", 4) + shape("M84 24h74v26H98Z", "#ff6b57") + line("M66 26 38 14M64 38H34M66 50 38 62", 6) + ball(137, 136, 32) + star(222, 70, 20, "#fff") + star(48, 128, 16, "#fff") + star(216, 158, 13, "#fff"),
  second: ball(135, 122, 66) + label(135, 142, 58, "2nd") + crown(135, 62, 0.8) + star(38, 100, 16) + star(232, 100, 16),
  human: rect(30, 40, 210, 140, "#fff", 12) + rect(52, 92, 40, 40, "#fff", 5) + line("M60 110l12 14 28-34", 9, "#4fb286") + label(166, 104, 22, "로봇이") + label(166, 132, 22, "아닙니다") + ball(216, 42, 26) + sweat(240, 14),
  sandwich: shape("M38 76q97-84 194 0v18H38Z", "#f0b56c") + shape("M30 104q14-16 28 0t28 0 28 0 28 0 28 0 28 0 28 0 14 0v14H30Z", "#6fcf6a") + rect(38, 116, 194, 20, "#e2432e", 6) + rect(38, 134, 194, 16, "#ffd23e", 4) + rect(38, 150, 194, 38, "#f0b56c", 14) + label(135, 78, 34, "승") + label(135, 181, 30, "승"),
  crispy: ring(135, 112, 86, "#c9772b") + `<path d="M135 26a86 86 0 0 1 0 172q-34-24-20-60 20-26 0-58 0-36 20-54Z" fill="#fff6df" ${S}/>` + label(74, 126, 40, "패", "#fff") + label(174, 128, 46, "승") + dot(80, 70, 4) + dot(98, 164, 4) + dot(58, 146, 4),
  finish: line("M50 14v184", 9) + shape("M54 22h166v92H54Z", "#fff") + [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].filter((c) => (r + c) % 2 === 0).map((c) => `<rect x="${55 + c * 33}" y="${23 + r * 30}" width="33" height="30" fill="${INK}"/>`)).join("") + ball(168, 154, 42) + face("open", 168, 152),
  alarm: ring(82, 52, 26, "#ff6b57") + ring(188, 52, 26, "#ff6b57") + line("M84 176l-20 22M186 176l20 22", 9) + ball(135, 118, 72) + face("open", 135, 120) + line("M22 76 6 66M20 104H0M248 76l16-10M250 104h20", 6),
  stairs: shape("M20 196v-34h56v-36h56V90h56V54h62v142Z", "#7ea6ff") + line("M34 122 96 60M72 58h26v26", 8, "#e2432e") + ball(218, 24, 25) + star(160, 60, 15),
  iron: line("M50 112h170", 14) + rect(34, 60, 30, 104, "#39455a", 8) + rect(206, 60, 30, 104, "#39455a", 8) + rect(14, 80, 20, 64, "#8b98ad", 6) + rect(236, 80, 20, 64, "#8b98ad", 6) + ball(135, 112, 50) + face("angry", 135, 110) + sweat(96, 40) + sweat(178, 40),
  hammock: line("M30 24v174M240 24v174", 11, "#8a5a2b") + ball(135, 104, 42) + face("sleepy", 135, 98) + shape("M30 74q105 126 210 0-24 96-105 100T30 74Z", "#ff6b57") + label(196, 58, 34, "Z") + label(220, 34, 24, "z"),
  mic: ring(92, 72, 50, "#8b98ad") + line("M58 50l68 46M50 78l46 40M76 28l64 42M124 34 68 114M94 24 48 90", 4) + turn(-42, 130, 112, rect(116, 104, 30, 104, "#39455a", 10)) + rect(150, 24, 104, 62, "#fff", 14) + shape("M166 84l-10 24 34-22Z", "#fff") + `<path d="M164 82h28v8h-28Z" fill="#fff"/>` + label(202, 64, 24, "아깝다!"),
  celebrity: shape("M96 120h78l72 78H24Z", "#e2432e") + line("M58 112v52M212 112v52", 7, "#ffd23e") + ring(58, 106, 9, "#ffd23e") + ring(212, 106, 9, "#ffd23e") + ball(135, 90, 54) + face("cool", 135, 90) + star(50, 42, 18) + star(222, 42, 18),
  door: rect(58, 10, 126, 188, "#ffe48a", 4) + shape("M58 10l76 24v178l-76-14Z", "#c98545") + dot(120, 122, 7, "#ffd23e") + ball(194, 150, 40) + face("wink", 194, 150) + line("M212 92l20-26M232 104l28-14", 7) + line("M30 198h212", 6),
  openrun: rect(32, 58, 206, 140, "#fff", 4) + shape("M22 24h226l12 44H10Z", "#e2432e") + line("M68 26 58 66M112 26l-4 40M158 26l4 40M202 26l10 40", 6, "#fff") + rect(50, 92, 170, 32, "#d6ff33", 4) + label(135, 117, 24, "OPEN") + ball(90, 170, 30) + face("open", 90, 166) + line("M20 160h22M12 180h28", 6) + label(180, 178, 34, "1번"),
};

const MORE_COLOR_OF: Record<string, keyof typeof PALETTES> = {
  king: "yellow", boss: "plum", cheat: "lime", silver: "sky", train: "mint", surf: "yellow", escape: "coral", yoyo: "sky", medal: "pink", bowl: "mint",
  average: "sky", noodles: "mint", profit: "lime", invest: "lime", delivery: "sky", exp: "plum", bloom: "sky", couple: "yellow", knife: "sky", espresso: "coral",
  wanted: "coral", passenger: "yellow", dice: "mint", boomerang: "sky", stamp: "blue", buddy: "sky", puzzle: "pink", ticket: "blue", candy: "mint", textbook: "pink",
  clockout: "lime", delete: "yellow", wall: "sky", sword: "coral", receipt: "blue", breakeven: "pink", rich: "yellow", final: "blue", card: "mint", almost: "yellow",
  cake: "mint", copy: "coral", buffet: "coral", umbrella: "yellow", eraser: "mint", bread: "pink", gem: "plum", handshake: "mint", parcel: "sky", gift: "lime",
  clean: "pink", second: "plum", human: "blue", sandwich: "sky", crispy: "yellow", finish: "coral", alarm: "sky", stairs: "yellow", iron: "coral", hammock: "sky",
  mic: "yellow", celebrity: "plum", door: "sky", openrun: "blue",
};

/** "선수이신가요?" 창의 그림 (viewBox 270×220) */
export const PLAYER_SHEET_ART = {
  hello:
    racket(222, 74, 24, "#ff6b57") + line("M178 128q18 4 24-14", 9) + line("M78 136Q52 134 42 108", 9) + line("M22 98q-6-12 2-22M34 86q-4-10 2-18", 5) +
    ball(128, 128, 60) + face("open", 128, 130) + shape("M74 100q6-46 54-46t54 46q-54-20-108 0Z", "#3569d4") + shape("M170 92q34-2 42 14-24 6-42-4Z", "#3569d4") + dot(128, 54, 7, "#fff"),
  me: ball(135, 118, 62) + face("wink", 135, 118) + crown(135, 66, 0.8) + star(48, 84, 17) + star(222, 84, 17) + star(210, 164, 11, "#fff") + star(58, 160, 11, "#fff"),
  passerby:
    line("M112 172l-14 26h-14M156 172l20 22 12-8", 9) + ball(135, 118, 58) + dot(118, 112, 6) + dot(156, 112, 6) + line("M126 128q11 12 22 0", 5) +
    `<ellipse cx="135" cy="72" rx="62" ry="13" fill="#ffd23e" ${S}/>` + shape("M100 70q2-40 35-40t35 40q-35 10-70 0Z", "#ffd23e") + line("M101 62q34 10 68 0", 8, "#e2432e") + line("M30 112h30M22 138h32M34 164h26", 6) + label(222, 84, 44, "♪"),
};

/** 사용법 안내 그림 (viewBox 270×220) */
export const TUTORIAL_ART = {
  hello: ball(120, 122, 60) + face("open", 120, 124) + shape("M66 88q54-26 108 0l-3 17q-51-22-102 0Z", "#ff6b57") + line("M176 134q24-6 28-32", 9) + rect(196, 40, 62, 62, "#fff", 14) + label(227, 86, 44, "?"),
  settings:
    rect(24, 34, 138, 158, "#fff", 12) + rect(66, 20, 54, 26, "#ffd23e", 8) + label(60, 84, 21, "코트") + label(60, 122, 21, "시간") + label(60, 160, 21, "인원") +
    [77, 115, 153].map((y) => line(`M96 ${y}h12M130 ${y}h14M137 ${y - 7}v14`, 5) + dot(119, y, 5, "#e2432e")).join("") + ball(208, 134, 48) + face("happy", 208, 136),
  create: ball(135, 84, 52) + face("open", 135, 84) + line("M88 104Q66 118 74 142M182 104q22 14 14 38", 9) + rect(38, 142, 194, 54, "#ccff00", 16) + label(135, 179, 30, "대진 생성") + star(46, 66, 19) + star(224, 62, 22) + star(238, 112, 11, "#fff"),
  names:
    ball(84, 124, 52) + face("wink", 84, 124) + turn(-6, 190, 82, rect(140, 54, 104, 48, "#fff", 10) + label(192, 87, 26, "민준")) + turn(5, 194, 150, rect(144, 124, 104, 48, "#ffc2da", 10) + label(196, 157, 26, "서연")) +
    turn(38, 124, 176, shape("M112 128h20v50l-10 18-10-18Z", "#ffd23e") + rect(112, 116, 20, 16, "#ff6b57", 4)),
  share: rect(24, 22, 96, 176, "#39455a", 16) + rect(34, 40, 76, 138, "#cfe8ff", 6) + rect(44, 56, 56, 34, "#ffe14d", 8) + ball(72, 73, 11) + rect(44, 104, 42, 22, "#fff", 8) + rect(58, 138, 42, 22, "#ffe14d", 8) + line("M134 84h34M156 70l14 14-14 14", 7) + ball(212, 124, 48) + face("cool", 212, 122) + crown(212, 82, 0.62),
};

/** 교류전 신청 그림 (viewBox 270×220) */
export const MATCH_REQUEST_ART = {
  versus:
    ball(74, 126, 54) + face("angry", 74, 128) + shape("M24 104q8-46 50-46t50 46q-50-20-100 0Z", "#3569d4") + dot(74, 56, 7, "#fff") +
    ball(196, 126, 54) + face("cool", 196, 126) + shape("M146 104q8-46 50-46t50 46q-50-20-100 0Z", "#e2432e") + dot(196, 56, 7, "#fff") +
    star(135, 62, 27) + star(112, 26, 10, "#fff") + star(160, 22, 10, "#fff"),
  sent:
    ball(150, 104, 56) + face("open", 150, 100) + turn(-8, 96, 170, rect(44, 138, 104, 66, "#fff", 10) + line("M48 144l48 36 48-36", 7) + dot(96, 178, 12, "#e2432e")) +
    line("M18 96h30M10 124h26M20 152h20", 6) + star(226, 46, 18) + star(232, 170, 12, "#fff"),
};

const FACES: Mood[] = ["happy", "open", "wink", "cool", "sleepy", "flat"];
/** 이름 옆에 붙는 작은 공 얼굴 (viewBox 67 50 136 136) */
export const getBallFace = (index: number): string => ball(135, 118, 62) + face(FACES[index % FACES.length], 135, 118);

export function getTitleArt(id: string): { svg: string; background: string; color: string } {
  const [background, color] = PALETTES[COLOR_OF[id] ?? MORE_COLOR_OF[id] ?? "sky"];
  return { svg: ART[id] ?? MORE_ART[id] ?? ball() + face("happy"), background, color };
}
