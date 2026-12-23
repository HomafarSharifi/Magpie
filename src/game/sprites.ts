// All art is authored as character grids and baked to canvases at load time.

export type Palette = Record<string, string>;
export type Kind = "hunter" | "guard" | "archer" | "fighter" | "champion";
export type View = "down" | "up" | "side";

const INK = "#15191c";

// ---------------------------------------------------------------- characters
// 14 wide. 13 rows of body followed by 3 rows of legs.

const LEGS_FRONT = [
  ["...kbbkkbbk...", "...kbbkkbbk...", "...kkk..kkk..."],
  ["...kbbkkbbk...", "...kkkkkbbk...", "........kkk..."],
  ["...kbbkkbbk...", "...kbbkkkkk...", "...kkk........"],
];
const LEGS_SIDE = [
  ["....kbbbbk....", "....kbbbbk....", "....kkkkkk...."],
  ["...kbbkbbk....", "..kbbk.kbbk...", "..kkk...kkk..."],
  ["....kbbbbk....", "....kkbbkk....", "......kk......"],
];

const GUARD_BODY = {
  down: ["..kaaaaaaaak..", ".kmmaaccaammk.", ".kmmaaccaammk.", ".kskaaaaaaksk.", "..kkbbbbbbkk.."],
  side: ["...kaaaaaak...", "...kaammaak...", "...kaammaak...", "...kaasskak...", "...kkbbbbkk..."],
  up: ["..kaaaaaaaak..", ".kmmaaaaaammk.", ".kmmaaaaaammk.", ".kskaaaaaaksk.", "..kkbbbbbbkk.."],
};
const FIGHTER_BODY = {
  down: [".kssaassaassk.", ".kssaaaaaassk.", "kssksaaaaskssk", "ksskrrrrrrkssk", ".kkkbbbbbbkkk."],
  side: ["..ksaassaak...", "..kaassssak...", "..kaasssask...", "..krrsskrrk...", "..kkbbbbbkk..."],
  up: [".kssaassaassk.", ".kssaaaaaassk.", "kssksaaaaskssk", "ksskrrrrrrkssk", ".kkkbbbbbbkkk."],
};

const BODIES: Record<Kind, Record<View, string[]>> = {
  hunter: {
    down: [
      "....kkkkkk....", "...kaaaaaak...", "..kaaAAAAaak..", "..kaabbbbaak..", "..kabssssbak..",
      "..kasessesak..", "..kassssssak..", "...kassssak...", "..kttttttttk..", ".kaawwwwwwaak.",
      ".kaawwwwwwaak.", ".kskawwwwaksk.", "..kkbbbbbbkk..",
    ],
    side: [
      "....kkkkkk....", "...kaaaaaak...", "..kaaAAAaaak..", "..kaaaabbbbk..", "..kaaabssssk..",
      "..kaabssessk..", "..kaabsssssk..", "...kaabsssk...", "..tkttttttk...", "..tkaawwwwk...",
      "...kaaawwwk...", "...kasskwwk...", "...kkbbbbkk...",
    ],
    up: [
      "....kkkkkk....", "...kaaaaaak...", "..kaaAAAAaak..", "..kaaaaaaaak..", "..kaaaaaaaak..",
      "..kaaaaaaaak..", "..kbaaaaaabk..", "...kbbbbbbk...", "..kttttttttk..", ".kaaabttbaaak.",
      ".kaaabttbaaak.", ".kskaabbaaksk.", "..kkbbbbbbkk..",
    ],
  },
  guard: {
    down: [
      "....kkkkkk....", "...kmmmmmmk...", "..kmmMMMMmmk..", "..kmmmmmmmmk..", "..knnnnnnnnk..",
      "..kssennessk..", "..ksssnnsssk..", "...kssssssk...", ...GUARD_BODY.down,
    ],
    side: [
      "....kkkkkk....", "...kmmmmmmk...", "..kmMMmmmmmk..", "..kmmmmmmmmk..", "..knnnnnnnnk..",
      "..kmmsssensk..", "..kmmsssnssk..", "...ksssssk....", ...GUARD_BODY.side,
    ],
    up: [
      "....kkkkkk....", "...kmmmmmmk...", "..kmmMMMMmmk..", "..kmmmmmmmmk..", "..knnnnnnnnk..",
      "..kmmmmmmmmk..", "..knmmmmmmnk..", "...knnnnnnk...", ...GUARD_BODY.up,
    ],
  },
  archer: {
    down: [
      "......kk......", ".....kaak.....", "....kaaaak....", "..kkaaaaaakk..", ".kaabbbbbbaak.",
      "..kksesseskk..", "...kssssssk...", "....kssssk....", ...GUARD_BODY.down,
    ],
    side: [
      "....kk........", "...kaakk......", "...kaaaakk....", "..kkaaaaaakk..", ".kaabbbbbbaak.",
      "..kksssseskk..", "...kssssssk...", "....kssssk....", ...GUARD_BODY.side,
    ],
    up: [
      "......kk......", ".....kaak.....", "....kaaaak....", "..kkaaaaaakk..", ".kaabbbbbbaak.",
      "..kkhhhhhhkk..", "...khhhhhhk...", "....khhhhk....", ...GUARD_BODY.up,
    ],
  },
  fighter: {
    down: [
      "......kk......", ".....khhk.....", "...kkhhhhkk...", "..khhhhhhhhk..", "..krrrrrrrrk..",
      "..ksessssesk..", "..khsssssshk..", "...khhhhhhk...", ...FIGHTER_BODY.down,
    ],
    side: [
      "....kk........", "...khhk.......", "...khhhhkk....", "..khhhhhhhhk..", "..krrrrrrrrk..",
      "..khhsssessk..", "..khhssssssk..", "...khhhhhhk...", ...FIGHTER_BODY.side,
    ],
    up: [
      "......kk......", ".....khhk.....", "...kkhhhhkk...", "..khhhhhhhhk..", "..krrrrrrrrk..",
      "..khhhhhhhhk..", "..khhhhhhhhk..", "...kshhhhsk...", ...FIGHTER_BODY.up,
    ],
  },
  champion: {
    down: [
      ".kk..kkkk..kk.", ".kwk.kggk.kwk.", ".kwwkggggkwwk.", "..kkggggggkk..", "..kggggggggk..",
      "..kgekkkkegk..", "..kggkggkggk..", "...kggkkggk...", ...FIGHTER_BODY.down,
    ],
    side: [
      ".kk...kkkk....", ".kwk.kggggk...", ".kwwkggggggk..", "..kkgggggggk..", "..kggggggggk..",
      "..kggggkkekk..", "..kggggggkgk..", "...kgggkkkk...", ...FIGHTER_BODY.side,
    ],
    up: [
      ".kk..kkkk..kk.", ".kwk.kggk.kwk.", ".kwwkggggkwwk.", "..kkggggggkk..", "..kggggggggk..",
      "..kggggggggk..", "..kggggggggk..", "...kggggggk...", ...FIGHTER_BODY.up,
    ],
  },
};

const PALETTES: Record<Kind, Palette> = {
  hunter: { k: INK, a: "#2f4566", A: "#5f88ad", b: "#22304a", s: "#f0c39a", e: INK, t: "#35c2a8", w: "#f6f1dd" },
  guard: { k: INK, a: "#d8492f", b: "#4a3a3a", c: "#f2b632", m: "#a9b7bd", M: "#e4ecec", n: "#6c7d87", s: "#e5b088", e: INK },
  archer: { k: INK, a: "#6d8f34", b: "#4c6526", c: "#f3ead0", m: "#a8703d", s: "#e5b088", e: INK, h: "#7b4a2a" },
  fighter: { k: INK, a: "#8a5230", b: "#5b3a5a", r: "#e8a52e", s: "#c98a5e", h: "#3b2620", e: INK },
  champion: { k: INK, a: "#7d1f2b", b: "#2c2430", r: "#f2b632", s: "#b9765a", g: "#d99a26", w: "#f3ead0", e: "#ff5a3c" },
};

// ------------------------------------------------------------- items & icons

export const ICONS = {
  knife: {
    rows: [
      "...........", "........kk.", ".......kwwk", "......kwwk.", ".....kwwk..", "....kwwk...",
      "..kkwwk....", "..khkk.....", ".khhk......", "khhk.......", ".kk........",
    ],
    pal: { k: INK, w: "#e9f1ef", h: "#b5673a" },
  },
  sword: {
    rows: [
      "..........kkk", ".........kwwk", "........kwmwk", ".......kwmwk.", "......kwmwk..", ".....kwmwk...",
      ".kk.kwmwk....", ".kgkwmwk.....", "..kggwk......", "..khggk......", ".khhkggk.....", "khhk.kkk.....", ".kk..........",
    ],
    pal: { k: INK, w: "#eef5f3", m: "#9db4bd", g: "#f2b632", h: "#35a893" },
  },
  dagger: {
    rows: [
      "....kk.......", ".w.kgk.......", "..kkgkkkkkkk.", "w.hhgwwwwwwwk", "..kkgkmmmmmk.", ".w.kgkkkkkk..", "....kk.......",
    ],
    pal: { k: INK, w: "#eef5f3", m: "#9db4bd", g: "#f2b632", h: "#b5673a" },
  },
  bomb: {
    rows: [
      ".......kk..", "......kgrk.", ".....kk.kk.", "...kkkk....", "..kbbbbk...", ".kbwwbbbk..",
      "kbwwbbbbbk.", "kbwbbbbbbk.", "kbbbbbbbbk.", ".kbbbbbbk..", "..kkkkkk...",
    ],
    pal: { k: INK, b: "#47566b", w: "#a9bccb", g: "#f2b632", r: "#ff6a3c" },
  },
  heart: {
    rows: [".kk...kk.", "krrk.krrk", "krwrkrrrk", "krrrrrrrk", ".krrrrrk.", "..krrrk..", "...krk...", "....k...."],
    pal: { k: INK, r: "#e8472f", w: "#ffd9c7" },
  },
  heartEmpty: {
    rows: [".kk...kk.", "krrk.krrk", "krwrkrrrk", "krrrrrrrk", ".krrrrrk.", "..krrrk..", "...krk...", "....k...."],
    pal: { k: INK, r: "#3d5049", w: "#3d5049" },
  },
  gem: {
    rows: [
      "..kkkkkkk..", ".kwcccccdk.", "kwcccccccdk", "kccwcccdddk", ".kccwccddk.", "..kcccddk..", "...kccdk...", "....kck....", ".....k.....",
    ],
    pal: { k: INK, w: "#ffffff", c: "#3ed6b5", d: "#1b8f86" },
  },
  coin: {
    rows: ["..kkkk..", ".kyyggk.", "kyggggok", "kygoogok", "kygoogok", "kyggggok", ".kggook.", "..kkkk.."],
    pal: { k: INK, y: "#ffe58a", g: "#f2b632", o: "#b8751a" },
  },
  coin1: {
    rows: ["...kk...", "..kygk..", ".kyggok.", ".kyggok.", ".kyggok.", ".kyggok.", "..kgok..", "...kk..."],
    pal: { k: INK, y: "#ffe58a", g: "#f2b632", o: "#b8751a" },
  },
  coin2: {
    rows: ["...kk...", "..kyok..", "..kyok..", "..kyok..", "..kyok..", "..kyok..", "..kyok..", "...kk..."],
    pal: { k: INK, y: "#ffe58a", g: "#f2b632", o: "#b8751a" },
  },
  bar: {
    rows: ["...kkkkkkk..", "..kyyyyyggk.", ".kyyyyyggok.", "kkkkkkkkgook", "kggggggkook.", "kooooookok..", "kkkkkkkkk..."],
    pal: { k: INK, y: "#ffe58a", g: "#f2b632", o: "#b8751a" },
  },
  boot: {
    rows: ["..kkkk.....", "..khhk.....", "..khhk.....", "..khhkk....", "..khhhhkk..", "..khhhhhhk.", "..kggggggk.", "..kkkkkkkk."],
    pal: { k: INK, h: "#b5673a", g: "#f2b632" },
  },
} satisfies Record<string, { rows: string[]; pal: Palette }>;

export type IconName = keyof typeof ICONS;

export const GEM_HUES: Palette[] = [
  { k: INK, w: "#ffffff", c: "#ff5e57", d: "#b2243a" },
  { k: INK, w: "#ffffff", c: "#3ed6b5", d: "#1b8f86" },
  { k: INK, w: "#ffffff", c: "#58b4ff", d: "#2463b8" },
];

// -------------------------------------------------------------------- baking

export function bake(rows: string[], pal: Palette, flip = false, solid?: string): HTMLCanvasElement {
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = rows.length;
  const g = c.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      g.fillStyle = solid ?? pal[ch] ?? "#ff00ff";
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  return c;
}

export interface CharSet {
  down: HTMLCanvasElement[];
  up: HTMLCanvasElement[];
  right: HTMLCanvasElement[];
  left: HTMLCanvasElement[];
}

export interface Art {
  chars: Record<Kind, CharSet>;
  flash: Record<Kind, CharSet>;
  icons: Record<IconName, HTMLCanvasElement>;
  gems: HTMLCanvasElement[];
}

function bakeChar(kind: Kind, solid?: string): CharSet {
  const pal = PALETTES[kind];
  const b = BODIES[kind];
  const frames = (view: View, legs: string[][], flip = false) =>
    legs.map((l) => bake([...b[view], ...l], pal, flip, solid));
  return {
    down: frames("down", LEGS_FRONT),
    up: frames("up", LEGS_FRONT),
    right: frames("side", LEGS_SIDE),
    left: frames("side", LEGS_SIDE, true),
  };
}

let cached: Art | null = null;

export function getArt(): Art {
  if (cached) return cached;
  const kinds: Kind[] = ["hunter", "guard", "archer", "fighter", "champion"];
  const chars = {} as Art["chars"];
  const flash = {} as Art["flash"];
  for (const k of kinds) {
    chars[k] = bakeChar(k);
    flash[k] = bakeChar(k, "#fffaf0");
  }
  const icons = {} as Art["icons"];
  for (const name of Object.keys(ICONS) as IconName[]) icons[name] = bake(ICONS[name].rows, ICONS[name].pal);
  cached = { chars, flash, icons, gems: GEM_HUES.map((p) => bake(ICONS.gem.rows, p)) };
  return cached;
}

// --------------------------------------------------------- 3x5 bitmap lettering

const GLYPHS: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
  "9": "111101111001110", "+": "000010111010000", "-": "000000111000000", "!": "010010010000010", "?": "110001010000010",
};

export function drawText(g: CanvasRenderingContext2D, text: string, cx: number, y: number, color: string, scale = 1) {
  const s = text.toUpperCase();
  const x0 = Math.round(cx - (s.length * 4 * scale - scale) / 2);
  for (const pass of [0, 1]) {
    g.fillStyle = pass === 0 ? INK : color;
    for (let i = 0; i < s.length; i++) {
      const bits = GLYPHS[s[i]];
      if (!bits) continue;
      for (let b = 0; b < 15; b++) {
        if (bits[b] !== "1") continue;
        const x = x0 + (i * 4 + (b % 3)) * scale;
        const yy = Math.round(y) + Math.floor(b / 3) * scale;
        if (pass === 0) g.fillRect(x - 1, yy - 1, scale + 2, scale + 2);
        else g.fillRect(x, yy, scale, scale);
      }
    }
  }
}
