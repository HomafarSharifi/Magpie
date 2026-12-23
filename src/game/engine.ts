import type { Sfx } from "./audio";
import {
  CRACKED, CRATE, FLOOR, SPIKES, T, WALL, generateLevel, solid, tileX, tileY,
  type EnemyKind, type Level, type PickupType, type Room,
} from "./level";

export type Phase = "title" | "playing" | "paused" | "shop" | "cleared" | "over";
export type Skill = 0 | 1 | 2 | 3; // knife, sword, dagger, bomb
export type EnemyState = "patrol" | "search" | "chase" | "windup" | "strike" | "recover" | "stagger";
export type UpgradeId = "heart" | "daggers" | "bombs" | "sword" | "knife" | "boots" | "blast";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  dir: number;
  aim: number;
  state: EnemyState;
  t: number;
  wait: number;
  detect: number;
  lost: number;
  path: number[];
  repath: number;
  tx: number;
  ty: number;
  room: Room;
  walk: number;
  moving: boolean;
  flash: number;
  mark: number;
  struck: boolean;
  dead: boolean;
}

export interface Pickup {
  type: PickupType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  age: number;
  gone: boolean;
}
export interface Shot {
  type: "dagger" | "bolt";
  mine: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  gone: boolean;
}
export interface Bomb {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  beep: number;
}
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
}
export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
export interface Blast {
  x: number;
  y: number;
  r: number;
  t: number;
}

export interface Tally {
  gold: number;
  gems: number;
  takedowns: number;
  timeBonus: number;
  unseenBonus: number;
  score: number;
}
export interface Upgrade {
  id: UpgradeId;
  name: string;
  text: string;
}

export interface Snapshot {
  phase: Phase;
  level: number;
  place: string;
  score: number;
  best: number;
  newBest: boolean;
  hp: number;
  maxHp: number;
  gems: number;
  gemsTotal: number;
  gold: number;
  daggers: number;
  bombs: number;
  mult: number;
  exitOpen: boolean;
  hunted: boolean;
  hint: string;
  lesson: string;
  skillRanks: [number, number, number, number];
  tally: Tally | null;
  offers: Upgrade[];
}

interface Stats {
  hp: number;
  speed: number;
  r: number; // sight range
  fov: number; // half-angle
  reach: number;
  windup: number;
  recover: number;
  lunge: number;
  dmg: number;
  score: number;
}

const STATS: Record<EnemyKind, Stats> = {
  guard: { hp: 3, speed: 52, r: 74, fov: 0.62, reach: 25, windup: 0.46, recover: 0.75, lunge: 90, dmg: 1, score: 50 },
  archer: { hp: 2, speed: 46, r: 104, fov: 0.42, reach: 110, windup: 0.75, recover: 1.1, lunge: 0, dmg: 1, score: 75 },
  fighter: { hp: 5, speed: 60, r: 62, fov: 1.15, reach: 34, windup: 0.36, recover: 0.6, lunge: 185, dmg: 1, score: 100 },
  champion: { hp: 11, speed: 50, r: 78, fov: 1.0, reach: 44, windup: 0.6, recover: 0.7, lunge: 220, dmg: 2, score: 500 },
};

const ALL_UPGRADES: Upgrade[] = [
  { id: "heart", name: "Iron heart", text: "One more heart, and heal to full" },
  { id: "daggers", name: "Wider belt", text: "Carry 3 more daggers" },
  { id: "bombs", name: "Bomb satchel", text: "Carry 1 more bomb" },
  { id: "boots", name: "Soft boots", text: "Move 8% faster" },
];

export const angDiff = (a: number, b: number) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const hyp = Math.hypot;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Hints wait until the level title has faded. */
const BANNER_TIME = 2.1;
const FIRST_LEVEL_LESSONS = [
  "Move around the vault with the arrow keys or left stick.",
  "Use your knife (Q) for a close takedown from behind.",
  "Use your sword (W) for a wide, strong swing and to parry bolts.",
  "Throw a dagger (E) at an enemy from a distance.",
  "Throw a bomb (S). It damages nearby enemies and breaks cracked walls.",
  "Defeat a guard with the tools you have learned.",
  "Collect every gem, then follow the arrow to the hatch.",
];

const BEST_KEY = "magpie.best";
const GOLD_KEY = "magpie.gold";
const RANKS_KEY = "magpie.elixir-ranks";
const loadGold = () => {
  try { return Math.max(0, Number(localStorage.getItem(GOLD_KEY)) || 0); } catch { return 0; }
};
const saveGold = (n: number) => {
  try { localStorage.setItem(GOLD_KEY, String(n)); } catch { /* private mode: wallet stays for this session */ }
};
const loadRanks = (): [number, number, number, number] => {
  try {
    const raw = JSON.parse(localStorage.getItem(RANKS_KEY) ?? "[]") as number[];
    return [0, 1, 2, 3].map((i) => Math.max(0, Math.min(5, Math.floor(raw[i] || 0)))) as [number, number, number, number];
  } catch { return [0, 0, 0, 0]; }
};
const loadBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};
const saveBest = (n: number) => {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    /* private mode: the score just will not persist */
  }
};

export const SPIKE_PERIOD = 2.6;
/** 0 = down, 1 = about to rise, 2 = up */
export const spikeState = (time: number, tx: number) => {
  const p = (time + (tx % 2) * 0.12) % SPIKE_PERIOD;
  return p > 1.75 ? 2 : p > 1.4 ? 1 : 0;
};

export class Game {
  phase: Phase = "title";
  level: Level;
  time = 0;
  levelTime = 0;
  score = 0;
  best = loadBest();
  newBest = false;

  p = {
    x: 0, y: 0, kx: 0, ky: 0, dir: Math.PI / 2, hp: 5, maxHp: 5, inv: 0, walk: 0, moving: false,
    hidden: true, dying: 0, slow: 0,
  };
  kit = { daggers: 3, daggerCap: 6, bombs: 1, bombCap: 3, sword: 2, knifeCd: 0.28, speed: 76, blast: 34 };
  skillRanks: [number, number, number, number] = loadRanks();
  cd: number[] = [0, 0, 0, 0];
  cdMax: number[] = [0.28, 0.58, 0.32, 0.8];
  swing = { type: 0 as 0 | 1, t: 0, max: 1, dir: 0 };

  enemies: Enemy[] = [];
  pickups: Pickup[] = [];
  shots: Shot[] = [];
  bombs: Bomb[] = [];
  parts: Particle[] = [];
  popups: Popup[] = [];
  blasts: Blast[] = [];
  /** Tiles changed since the renderer last looked. */
  dirty: number[] = [];

  gems = 0;
  gold = loadGold();
  levelGold = 0;
  takedowns = 0;
  alerts = 0;
  chain = 0;
  chainT = 0;
  exitOpen = false;
  tally: Tally | null = null;
  offers: Upgrade[] = [];

  move = { x: 0, y: 0 };
  held = [false, false, false, false];
  private queued = -1;
  private queuedT = 0;
  private freeze = 0;
  private nextId = 1;
  shake = 0;
  hint = "";
  private hintT = 0;
  private hinted = new Set<string>();
  private lessonStep = 0;
  private shopReturn: "title" | "paused" = "title";

  constructor(private sfx: (n: Sfx) => void) {
    this.level = generateLevel(4);
    this.load(this.level);
    this.p.hidden = true;
  }

  // ------------------------------------------------------------ flow control

  start() {
    this.score = 0;
    this.newBest = false;
    this.hinted.clear();
    this.lessonStep = 0;
    Object.assign(this.p, { hp: 5, maxHp: 5 });
    this.kit = { daggers: 3, daggerCap: 6, bombs: 1, bombCap: 3, sword: 2, knifeCd: 0.28, speed: 76, blast: 34 };
    this.applySkillRanks();
    this.load(generateLevel(1));
    this.phase = "playing";
    this.say("goal", "Practice vault: follow each lesson, then collect every gem");
  }

  private load(level: Level) {
    this.level = level;
    this.levelTime = 0;
    this.hint = "";
    this.hintT = 0;
    this.gems = 0;
    this.levelGold = 0;
    this.takedowns = 0;
    this.alerts = 0;
    this.chain = 0;
    this.exitOpen = false;
    this.tally = null;
    this.shots = [];
    this.bombs = [];
    this.parts = [];
    this.popups = [];
    this.blasts = [];
    this.dirty = [];
    this.shake = 0;
    this.freeze = 0;
    this.cd = [0, 0, 0, 0];
    this.queued = -1;
    this.swing.t = 0;
    Object.assign(this.p, {
      x: level.start.x, y: level.start.y, kx: 0, ky: 0, dir: Math.PI / 2, inv: 1, walk: 0,
      moving: false, hidden: false, dying: 0, slow: 0,
    });
    this.pickups = level.pickups.map((q) => ({ ...q, vx: 0, vy: 0, age: Math.random() * 3, gone: false }));
    const bonus = Math.floor((level.n - 1) / 4);
    this.enemies = level.spawns.map((s) => {
      const hp = STATS[s.kind].hp + (s.kind === "champion" ? bonus * 3 : bonus);
      const dir = Math.random() * Math.PI * 2;
      return {
        id: this.nextId++, kind: s.kind, x: s.x, y: s.y, kx: 0, ky: 0, hp, maxHp: hp, dir, aim: dir,
        state: "patrol", t: 0, wait: Math.random() * 1.5, detect: 0, lost: 0, path: [], repath: 0,
        tx: 0, ty: 0, room: s.room, walk: Math.random() * 4, moving: false, flash: 0, mark: 0,
        struck: false, dead: false,
      };
    });
  }

  takeUpgrade(id: UpgradeId) {
    if (this.phase !== "cleared") return;
    const k = this.kit;
    this.p.hp = Math.min(this.p.maxHp, this.p.hp + 2);
    if (id === "heart") this.p.hp = ++this.p.maxHp;
    if (id === "daggers") k.daggerCap += 3;
    if (id === "bombs") k.bombCap += 1;
    if (id === "sword") k.sword += 1;
    if (id === "knife") k.knifeCd *= 0.75;
    if (id === "boots") k.speed *= 1.08;
    if (id === "blast") k.blast += 9;
    k.daggers = k.daggerCap;
    k.bombs = k.bombCap;
    this.load(generateLevel(this.level.n + 1));
    this.phase = "playing";
    const n = this.level.n;
    if (n === 2) this.say("archer", "Archers here. A sword swing sends bolts back");
    else if (n === 3) this.say("spikes", "Watch the floor for spikes");
    else if (n === 4) this.say("champion", "A horned champion guards this vault");
  }

  buyElixir(skill: Skill) {
    if (this.phase !== "cleared" && this.phase !== "shop") return false;
    const rank = this.skillRanks[skill];
    const cost = 35 + rank * 30;
    if (rank >= 5 || this.gold < cost) return false;
    this.gold -= cost;
    saveGold(this.gold);
    this.skillRanks[skill]++;
    try { localStorage.setItem(RANKS_KEY, JSON.stringify(this.skillRanks)); } catch { /* ranks stay for this session */ }
    this.applySkillRanks();
    return true;
  }

  private applySkillRanks() {
    this.kit.knifeCd = Math.max(0.12, 0.28 * Math.pow(0.88, this.skillRanks[0]));
    this.kit.sword = 2 + this.skillRanks[1];
    this.kit.blast = 34 + this.skillRanks[3] * 7;
  }

  pause() {
    if (this.phase === "playing" && !this.p.dying) this.phase = "paused";
  }
  resume() {
    if (this.phase === "paused") this.phase = "playing";
  }
  openShop() {
    if (this.phase !== "title" && this.phase !== "paused") return;
    this.shopReturn = this.phase;
    this.phase = "shop";
  }
  closeShop() {
    if (this.phase === "shop") this.phase = this.shopReturn;
  }
  quit() {
    this.recordBest();
    this.load(generateLevel(4));
    this.p.hidden = true;
    this.phase = "title";
    this.hint = "";
  }

  press(s: Skill) {
    if (this.phase !== "playing") return;
    this.queued = s;
    this.queuedT = 0.18;
  }

  private recordBest() {
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      saveBest(this.best);
    }
  }

  private say(id: string, text: string) {
    if (this.hinted.has(id)) return;
    this.hinted.add(id);
    this.hint = text;
    this.hintT = 4.5;
  }

  // ------------------------------------------------------------------- world

  tile(tx: number, ty: number) {
    const l = this.level;
    return tx < 0 || ty < 0 || tx >= l.w || ty >= l.h ? WALL : l.tiles[ty * l.w + tx];
  }
  private blocked(x: number, y: number) {
    const x0 = Math.floor((x - 4.5) / T);
    const x1 = Math.floor((x + 4.4) / T);
    const y0 = Math.floor((y - 7) / T);
    const y1 = Math.floor((y - 0.1) / T);
    return solid(this.tile(x0, y0)) || solid(this.tile(x1, y0)) || solid(this.tile(x0, y1)) || solid(this.tile(x1, y1));
  }
  /** Moves a body, sliding along walls. Returns true if it hit something. */
  private slide(b: { x: number; y: number }, dx: number, dy: number) {
    let hit = false;
    if (!this.blocked(b.x + dx, b.y)) b.x += dx;
    else hit = true;
    if (!this.blocked(b.x, b.y + dy)) b.y += dy;
    else hit = true;
    return hit;
  }
  sight(x0: number, y0: number, x1: number, y1: number) {
    const d = hyp(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) {
      const f = i / n;
      if (solid(this.tile(Math.floor((x0 + (x1 - x0) * f) / T), Math.floor((y0 + (y1 - y0) * f) / T)))) return false;
    }
    return true;
  }
  /** Sight line wide enough for a body to walk down. */
  private walkable(x0: number, y0: number, x1: number, y1: number) {
    const d = hyp(x1 - x0, y1 - y0) || 1;
    const ox = (-(y1 - y0) / d) * 5.5;
    const oy = ((x1 - x0) / d) * 5.5;
    return this.sight(x0 + ox, y0 + oy, x1 + ox, y1 + oy) && this.sight(x0 - ox, y0 - oy, x1 - ox, y1 - oy);
  }

  private findPath(x0: number, y0: number, x1: number, y1: number): number[] {
    const { w, tiles } = this.level;
    const s = Math.floor((y0 - 4) / T) * w + Math.floor(x0 / T);
    const g = Math.floor((y1 - 4) / T) * w + Math.floor(x1 / T);
    if (s === g || g < 0 || g >= tiles.length || solid(tiles[g])) return [];
    const from = new Int32Array(tiles.length).fill(-1);
    from[g] = g;
    const q = [g];
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      if (c === s) break;
      for (const d of [1, -1, w, -w]) {
        const v = c + d;
        if (v >= 0 && v < tiles.length && from[v] < 0 && !solid(tiles[v])) {
          from[v] = c;
          q.push(v);
        }
      }
    }
    if (from[s] < 0) return [];
    const out: number[] = [];
    let c = s;
    while (c !== g) {
      c = from[c];
      out.push(c);
    }
    return out;
  }

  private burst(x: number, y: number, n: number, colors: string[], speed: number, life = 0.45, size = 2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      const l = life * (0.5 + Math.random() * 0.5);
      this.parts.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l,
        size: Math.random() < 0.4 ? size + 1 : size, color: colors[i % colors.length], drag: 4,
      });
    }
  }
  private pop(x: number, y: number, text: string, color = "#fff4d2") {
    this.popups.push({ x, y, text, color, life: 0.9 });
  }

  // ------------------------------------------------------------------ update

  update(dt: number) {
    if (this.phase !== "playing" && this.phase !== "title") return;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 14);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    if (this.phase === "playing") {
      this.levelTime += dt;
      if (this.hintT > 0 && this.levelTime > BANNER_TIME && (this.hintT -= dt) <= 0) this.hint = "";
      if (this.p.dying > 0) {
        this.p.dying -= dt;
        if (this.p.dying <= 0) {
          this.recordBest();
          this.phase = "over";
          this.sfx("over");
          return;
        }
      } else this.updatePlayer(dt);
      if (this.phase !== "playing") return;
    }
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.updateShots(dt);
    this.updateBombs(dt);
    if (this.phase === "playing") this.updatePickups(dt);
    else for (const q of this.pickups) q.age += dt;

    for (const q of this.parts) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx -= q.vx * q.drag * dt;
      q.vy -= q.vy * q.drag * dt;
      q.life -= dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const q of this.popups) {
      q.y -= 18 * dt;
      q.life -= dt;
    }
    this.popups = this.popups.filter((q) => q.life > 0);
    for (const b of this.blasts) b.t += dt;
    this.blasts = this.blasts.filter((b) => b.t < 0.35);
  }

  // ------------------------------------------------------------------ player

  private updatePlayer(dt: number) {
    const p = this.p;
    p.inv = Math.max(0, p.inv - dt);
    p.slow = Math.max(0, p.slow - dt);
    this.swing.t = Math.max(0, this.swing.t - dt);
    for (let i = 0; i < 4; i++) this.cd[i] = Math.max(0, this.cd[i] - dt);
    if (this.chainT > 0 && (this.chainT -= dt) <= 0) this.chain = 0;

    let { x: mx, y: my } = this.move;
    const m = hyp(mx, my);
    if (m > 1) {
      mx /= m;
      my /= m;
    }
    p.moving = m > 0.15;
    if (this.level.n === 1 && this.lessonStep === 0 && p.moving) this.advanceLesson();
    if (p.moving) {
      if (this.swing.t <= 0) p.dir = Math.atan2(my, mx);
      const s = this.kit.speed * (p.slow > 0 ? 0.45 : 1);
      this.slide(p, mx * s * dt, my * s * dt);
      p.walk += dt * 9 * Math.min(1, m);
    } else p.walk = 0;
    this.slide(p, p.kx * dt, p.ky * dt);
    p.kx -= p.kx * 9 * dt;
    p.ky -= p.ky * 9 * dt;

    if (this.queuedT > 0) this.queuedT -= dt;
    let want = this.queuedT > 0 ? this.queued : -1;
    if (want < 0) want = this.held[0] ? 0 : this.held[1] ? 1 : -1;
    if (want >= 0 && this.cd[want] <= 0 && this.swing.t <= 0.04) {
      this.queued = -1;
      this.queuedT = 0;
      this.useSkill(want as Skill);
    }

    const tx = Math.floor(p.x / T);
    const ty = Math.floor((p.y - 3) / T);
    if (this.tile(tx, ty) === SPIKES && spikeState(this.time, tx) === 2) this.hurtPlayer(1, p.x, p.y + 4, 60);

    const ex = this.level.exit;
    const exd = hyp(p.x - ex.x, p.y - 4 - ex.y);
    if (exd < 9 && this.exitOpen && (this.level.n !== 1 || this.lessonStep >= 6)) this.clearLevel();
    else if (exd < 14 && (!this.exitOpen || (this.level.n === 1 && this.lessonStep < 6)))
      this.say("locked", this.level.n === 1 && this.lessonStep < 6 ? "Finish the practice steps before leaving" : "The hatch is barred until you hold every gem");

    if (this.level.n === 1) {
      for (const e of this.enemies) {
        const d = hyp(e.x - p.x, e.y - p.y);
        if (d < 84 && e.state === "patrol" && this.levelTime > 4.8 && this.sight(e.x, e.y - 5, p.x, p.y - 5))
          this.say("sneak", "Stay out of the sight cones. Knife from behind for an instant takedown");
      }
    }
    for (let dx = -3; dx <= 3; dx++) {
      if (this.levelTime > 8 && this.tile(tx + dx, ty - 1) === CRACKED) this.say("crack", "That wall is cracked. A bomb would open it");
    }
  }

  /** Nudges aim toward a visible enemy close to where the player is facing. */
  private assist(range: number, cone: number) {
    const p = this.p;
    let best = p.dir;
    let score = Infinity;
    for (const e of this.enemies) {
      const d = hyp(e.x - p.x, e.y - p.y);
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      const off = Math.abs(angDiff(a, p.dir));
      if (d > range || off > cone || !this.sight(p.x, p.y - 5, e.x, e.y - 5)) continue;
      const s = d + off * 40;
      if (s < score) {
        score = s;
        best = a;
      }
    }
    return best;
  }

  private useSkill(s: Skill) {
    const p = this.p;
    const k = this.kit;
    if (s === 0 || s === 1) {
      const knife = s === 0;
      const dir = this.assist(knife ? 34 : 38, knife ? 1.45 : 1.2);
      p.dir = dir;
      this.cd[s] = this.cdMax[s] = knife ? k.knifeCd : 0.58;
      this.swing = { type: s, t: knife ? 0.12 : 0.2, max: knife ? 0.12 : 0.2, dir };
      p.slow = knife ? 0.05 : 0.2;
      this.sfx(knife ? "stab" : "swing");
      this.melee(knife ? 19 : 28, knife ? 0.65 : 1.3, dir, s);
      if (this.level.n === 1 && this.lessonStep === (knife ? 1 : 2)) this.advanceLesson();
    } else if (s === 2) {
      if (k.daggers <= 0) {
        this.cd[2] = this.cdMax[2] = 0.3;
        this.pop(p.x, p.y - 20, "NO DAGGERS");
        this.sfx("empty");
        return;
      }
      k.daggers--;
      const dir = this.assist(140, 0.42);
      p.dir = dir;
      this.cd[2] = this.cdMax[2] = 0.32;
      this.shots.push({
        type: "dagger", mine: true, x: p.x + Math.cos(dir) * 5, y: p.y - 5 + Math.sin(dir) * 5,
        vx: Math.cos(dir) * 240, vy: Math.sin(dir) * 240, life: 0.75, gone: false,
      });
      if (this.level.n === 1 && this.lessonStep === 3) this.advanceLesson();
      this.sfx("throw");
    } else {
      if (k.bombs <= 0) {
        this.cd[3] = this.cdMax[3] = 0.3;
        this.pop(p.x, p.y - 20, "NO BOMBS");
        this.sfx("empty");
        return;
      }
      k.bombs--;
      this.cd[3] = this.cdMax[3] = 0.8;
      this.bombs.push({
        x: p.x, y: p.y - 2, z: 6, vx: Math.cos(p.dir) * 92, vy: Math.sin(p.dir) * 92, vz: 70, fuse: 0.95, beep: 0,
      });
      if (this.level.n === 1 && this.lessonStep === 4) this.advanceLesson();
      this.sfx("throw");
    }
  }

  private melee(reach: number, half: number, dir: number, s: 0 | 1) {
    const p = this.p;
    const py = p.y - 5;
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = hyp(e.x - p.x, e.y - 5 - py);
      if (d > reach + (s === 0 ? 8 : 4)) continue;
      if (d > 9 && Math.abs(angDiff(Math.atan2(e.y - 5 - py, e.x - p.x), dir)) > half) continue;
      if (!this.sight(p.x, py, e.x, e.y - 5)) continue;
      const unaware = e.state === "patrol" || e.state === "search";
      const behind = Math.abs(angDiff(Math.atan2(py - (e.y - 5), p.x - e.x), e.dir)) > 1.35;
      if (s === 0 && unaware && behind && d <= 23) {
        this.sfx("backstab");
        this.hurtEnemy(e, e.kind === "champion" ? 6 : 99, dir, 40, true);
      } else this.hurtEnemy(e, s === 0 ? 1 : this.kit.sword, dir, s === 0 ? 60 : 170, false, s === 1);
      hits++;
    }
    if (s === 1) {
      for (const q of this.shots) {
        if (q.mine || hyp(q.x - p.x, q.y - py) > reach + 6) continue;
        q.mine = true;
        q.vx = Math.cos(dir) * 220;
        q.vy = Math.sin(dir) * 220;
        q.life = 0.9;
        this.sfx("clang");
        this.pop(q.x, q.y - 6, "PARRY", "#9df0dd");
        this.burst(q.x, q.y, 6, ["#fff4d2", "#9df0dd"], 80, 0.25, 1);
      }
    }
    const seen = new Set<number>();
    for (const r of [8, 15, reach - 4]) {
      for (const o of [-0.5, 0, 0.5]) {
        const tx = Math.floor((p.x + Math.cos(dir + o) * r) / T);
        const ty = Math.floor((py + Math.sin(dir + o) * r) / T);
        const key = ty * this.level.w + tx;
        if (this.tile(tx, ty) === CRATE && !seen.has(key)) {
          seen.add(key);
          this.breakCrate(tx, ty);
        }
      }
    }
    if (hits) {
      this.freeze = s === 1 ? 0.05 : 0.03;
      this.shake = Math.max(this.shake, s === 1 ? 2.5 : 1.2);
    }
  }

  private setTile(tx: number, ty: number, v: number) {
    const i = ty * this.level.w + tx;
    this.level.tiles[i] = v;
    this.dirty.push(i);
  }

  private breakCrate(tx: number, ty: number) {
    this.setTile(tx, ty, FLOOR);
    const x = tileX(tx);
    const y = tileY(ty);
    this.sfx("crate");
    this.burst(x, y - 4, 10, ["#a8703d", "#7b4a2a", "#d19a5e"], 90, 0.5);
    const r = Math.random();
    const { daggers, daggerCap, bombs, bombCap } = this.kit;
    if (r < 0.14 && this.p.hp < this.p.maxHp) this.spill("heart", x, y, 1);
    else if (r < 0.4 && daggers < daggerCap) this.spill("dagger", x, y, 2);
    else if (r < 0.58 && bombs < bombCap) this.spill("bomb", x, y, 1);
    else if (r < 0.9) this.spill("coin", x, y, 1 + Math.floor(Math.random() * 3));
  }

  private spill(type: PickupType, x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 25 + Math.random() * 35;
      this.pickups.push({ type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, hue: 0, age: 0, gone: false });
    }
  }

  private hurtPlayer(dmg: number, fx: number, fy: number, force: number) {
    const p = this.p;
    if (p.inv > 0 || p.dying > 0 || this.phase !== "playing") return false;
    p.hp = Math.max(0, p.hp - dmg);
    this.hint = "Hit! Move away or break line of sight";
    this.hintT = 1.6;
    p.inv = 1.1;
    const a = Math.atan2(p.y - fy, p.x - fx);
    p.kx = Math.cos(a) * force;
    p.ky = Math.sin(a) * force;
    this.chain = 0;
    this.shake = 4;
    this.freeze = 0.07;
    this.sfx("hurt");
    this.burst(p.x, p.y - 7, 10, ["#e8472f", "#ffd9c7"], 90);
    if (p.hp <= 0) {
      p.dying = 1.1;
      this.burst(p.x, p.y - 7, 26, ["#2f4566", "#f6f1dd", "#35c2a8"], 110, 0.9);
    }
    return true;
  }

  // ----------------------------------------------------------------- enemies

  private addScore(base: number) {
    const v = base * this.mult;
    this.score += v;
    return v;
  }
  get mult() {
    return Math.min(4, 1 + Math.floor(this.chain / 6));
  }

  private hurtEnemy(e: Enemy, dmg: number, dir: number, force: number, sneak: boolean, heavy = false) {
    if (e.dead) return;
    e.hp -= dmg;
    e.flash = 0.12;
    const big = e.kind === "champion";
    e.kx = Math.cos(dir) * force * (big ? 0.35 : 1);
    e.ky = Math.sin(dir) * force * (big ? 0.35 : 1);
    this.burst(e.x, e.y - 7, 5, ["#fff4d2", "#e8472f"], 80, 0.3);
    if (e.hp <= 0) {
      e.dead = true;
      this.takedowns++;
      if (this.level.n === 1 && this.lessonStep === 5) this.advanceLesson();
      this.chain += 2;
      this.chainT = 4;
      const v = this.addScore(STATS[e.kind].score * (sneak ? 2 : 1));
      this.pop(e.x, e.y - 20, `+${v}`, sneak ? "#9df0dd" : "#ffe58a");
      if (sneak) this.pop(e.x, e.y - 28, "SILENT", "#9df0dd");
      else this.sfx("kill");
      this.burst(e.x, e.y - 7, 18, ["#fff4d2", "#a9b7bd", "#d8492f", "#15191c"], 110, 0.6);
      this.spill("coin", e.x, e.y, big ? 8 : 1 + Math.floor(Math.random() * 3));
      if (big) this.spill("bar", e.x, e.y, 3);
      const r = Math.random();
      if (big || (r < 0.12 && this.p.hp < this.p.maxHp)) this.spill("heart", e.x, e.y, big ? 2 : 1);
      else if (r < 0.32) this.spill("bomb", e.x, e.y, 1);
      return;
    }
    this.sfx("hit");
    const wasCalm = e.state === "patrol" || e.state === "search";
    if (wasCalm) this.alert(e);
    const breaks = !big && (e.kind !== "fighter" || heavy) && e.state !== "strike";
    if (breaks) {
      e.state = "stagger";
      e.t = heavy ? 0.34 : 0.2;
    }
  }

  private alert(e: Enemy) {
    if (e.state !== "patrol" && e.state !== "search") return;
    e.state = "chase";
    e.detect = 1;
    e.lost = 0;
    e.mark = 0.8;
    e.path = [];
    e.repath = 0;
    e.t = 0.18;
    e.tx = this.p.x;
    e.ty = this.p.y;
    this.alerts++;
    this.sfx("alert");
    // Later garrisons shout for help.
    if (this.level.n >= 3) {
      for (const o of this.enemies) {
        if (o !== e && !o.dead && o.state === "patrol" && hyp(o.x - e.x, o.y - e.y) < 78 && this.sight(o.x, o.y - 5, e.x, e.y - 5)) {
          o.state = "search";
          o.tx = this.p.x;
          o.ty = this.p.y;
          o.wait = 0;
          o.path = [];
          o.repath = 0;
        }
      }
    }
  }

  private noise(x: number, y: number, r: number) {
    for (const e of this.enemies) {
      if (e.dead || (e.state !== "patrol" && e.state !== "search")) continue;
      if (hyp(e.x - x, e.y - y) > r) continue;
      e.state = "search";
      e.tx = x;
      e.ty = y;
      e.wait = 0;
      e.path = [];
      e.repath = 0;
    }
  }

  sightRange(e: Enemy) {
    return STATS[e.kind].r + Math.min(this.level.n, 10) * 1.6;
  }
  sightFov(e: Enemy) {
    return STATS[e.kind].fov;
  }

  private canSee(e: Enemy) {
    const p = this.p;
    if (p.hidden || p.dying > 0) return false;
    const d = hyp(p.x - e.x, p.y - e.y);
    if (d > this.sightRange(e) * (e.state === "chase" ? 1.6 : 1)) return false;
    const fov = e.state === "chase" ? Math.PI : STATS[e.kind].fov;
    if (Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.dir)) > fov) return false;
    return this.sight(e.x, e.y - 5, p.x, p.y - 5);
  }

  private turn(e: Enemy, to: number, rate: number, dt: number) {
    const d = angDiff(to, e.dir);
    e.dir += clamp(d, -rate * dt, rate * dt);
  }

  /** Walks along e.path, cutting corners where a straight line is clear. */
  private follow(e: Enemy, speed: number, dt: number) {
    const w = this.level.w;
    while (e.path.length > 1) {
      const n = e.path[1];
      if (!this.walkable(e.x, e.y - 4, tileX(n % w), tileY(Math.floor(n / w)) - 4)) break;
      e.path.shift();
    }
    if (!e.path.length) return false;
    const n = e.path[0];
    if (this.step(e, tileX(n % w), tileY(Math.floor(n / w)), speed, dt)) e.path.shift();
    return e.path.length > 0;
  }
  private step(e: Enemy, x: number, y: number, speed: number, dt: number) {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = hyp(dx, dy);
    if (d < 2) return true;
    const s = Math.min(d, speed * dt);
    this.slide(e, (dx / d) * s, (dy / d) * s);
    this.turn(e, Math.atan2(dy, dx), 7, dt);
    e.moving = true;
    e.walk += dt * speed * 0.13;
    return false;
  }

  private updateEnemy(e: Enemy, dt: number) {
    const st = STATS[e.kind];
    const p = this.p;
    const n = this.level.n;
    const pace = 1 + Math.min(0.3, (n - 1) * 0.03);
    e.moving = false;
    e.flash = Math.max(0, e.flash - dt);
    e.mark = Math.max(0, e.mark - dt);
    if (Math.abs(e.kx) + Math.abs(e.ky) > 2) {
      this.slide(e, e.kx * dt, e.ky * dt);
      e.kx -= e.kx * 9 * dt;
      e.ky -= e.ky * 9 * dt;
    }
    const sees = this.canSee(e);
    const d = hyp(p.x - e.x, p.y - e.y);
    const toP = Math.atan2(p.y - e.y, p.x - e.x);

    switch (e.state) {
      case "patrol":
      case "search": {
        if (sees) {
          const near = 1 - d / (this.sightRange(e) * 1.15);
          e.detect += dt * (0.8 + near * 2.2) * (1 + Math.min(0.35, n * 0.025)) * (e.state === "search" ? 1.35 : 1);
          this.turn(e, toP, 2.4, dt);
          if (e.detect >= 1) {
            this.alert(e);
            if (n === 1) this.say("spotted", "Spotted! Break line of sight, or stand and fight");
            break;
          }
          if (e.detect > 0.2) break;
        } else e.detect = Math.max(0, e.detect - dt * 0.6);

        if (e.state === "search") {
          if (e.repath <= 0 && !e.path.length && e.wait <= 0) {
            e.path = this.findPath(e.x, e.y, e.tx, e.ty);
            e.repath = 1;
            if (!e.path.length) e.wait = 2.4;
          }
          if (e.path.length) {
            if (!this.follow(e, st.speed * 0.8, dt)) e.wait = 2.4;
          } else {
            e.wait -= dt;
            e.dir += Math.sin(this.time * 2.4 + e.id) * 2.2 * dt;
            if (e.wait <= 0) {
              e.state = "patrol";
              e.repath = 0;
              e.wait = 0.4;
            }
          }
          break;
        }
        if (e.path.length) {
          if (!this.follow(e, e.kind === "fighter" ? 20 : 27 * pace, dt)) e.wait = 0.8 + Math.random() * 1.8;
        } else {
          e.wait -= dt;
          e.dir += Math.sin(this.time * 1.7 + e.id * 2) * 1.1 * dt;
          if (e.wait <= 0) {
            // Mostly their own room, sometimes a neighbour's.
            const rooms = this.level.rooms;
            const r = e.kind !== "champion" && Math.random() < 0.25 ? rooms[e.room.links[Math.floor(Math.random() * e.room.links.length)]] : e.room;
            const tx = r.x + Math.floor(Math.random() * r.w);
            const ty = r.y + Math.floor(Math.random() * r.h);
            if (r.dist > 0 || n > 3) e.path = this.findPath(e.x, e.y, tileX(tx), tileY(ty));
            e.wait = 0.5;
          }
        }
        break;
      }
      case "chase": {
        if (e.t > 0) {
          e.t -= dt;
          this.turn(e, toP, 10, dt);
          break;
        }
        if (sees) {
          e.lost = 0;
          e.tx = p.x;
          e.ty = p.y;
        } else {
          e.lost += dt;
          if (e.lost < 0.6) {
            e.tx = p.x;
            e.ty = p.y;
          }
          if (e.lost > 3.2 || p.dying > 0) {
            e.state = "search";
            e.detect = 0.3;
            e.path = [];
            e.wait = 0;
            e.repath = 0;
            break;
          }
        }
        if (sees && d < st.reach && !(e.kind === "archer" && d < 24)) {
          e.state = "windup";
          e.t = st.windup / Math.min(1.25, pace);
          e.aim = toP;
          break;
        }
        const speed = st.speed * pace;
        if (e.kind === "archer" && sees && d < 48) {
          const bx = e.x - Math.cos(toP) * 20;
          const by = e.y - Math.sin(toP) * 20;
          this.step(e, bx, by, speed * 0.9, dt);
          this.turn(e, toP, 14, dt);
          if (d < 24 && Math.random() < dt * 1.2) {
            e.state = "windup";
            e.t = st.windup;
            e.aim = toP;
          }
          break;
        }
        if (sees && this.walkable(e.x, e.y - 4, p.x, p.y - 4)) {
          e.path = [];
          e.repath = 0;
          this.step(e, p.x, p.y, speed, dt);
        } else {
          e.repath -= dt;
          if (e.repath <= 0) {
            e.path = this.findPath(e.x, e.y, e.tx, e.ty);
            e.repath = 0.35;
          }
          this.follow(e, speed, dt);
        }
        break;
      }
      case "windup": {
        // Aim tracks early, then locks: that is the player's window to sidestep.
        if (e.t > 0.2) e.aim += clamp(angDiff(toP, e.aim), -3 * dt, 3 * dt);
        e.dir = e.aim;
        e.t -= dt;
        if (e.t <= 0) {
          if (e.kind === "archer") {
            const s = 135 + n * 3;
            this.shots.push({
              type: "bolt", mine: false, x: e.x + Math.cos(e.aim) * 7, y: e.y - 5 + Math.sin(e.aim) * 7,
              vx: Math.cos(e.aim) * s, vy: Math.sin(e.aim) * s, life: 1.6, gone: false,
            });
            this.sfx("bolt");
            e.state = "recover";
            e.t = st.recover;
          } else {
            e.state = "strike";
            e.t = e.kind === "champion" ? 0.24 : 0.17;
            e.struck = false;
            this.sfx("swing");
          }
        }
        break;
      }
      case "strike": {
        this.slide(e, Math.cos(e.aim) * st.lunge * dt, Math.sin(e.aim) * st.lunge * dt);
        const hx = e.x + Math.cos(e.aim) * 9;
        const hy = e.y + Math.sin(e.aim) * 9;
        const hr = e.kind === "champion" ? 15 : 11;
        if (!e.struck && hyp(p.x - hx, p.y - hy) < hr && !p.hidden && this.sight(e.x, e.y - 5, p.x, p.y - 5)) {
          e.struck = this.hurtPlayer(st.dmg, e.x, e.y, 190);
        }
        e.t -= dt;
        if (e.t <= 0) {
          e.state = "recover";
          e.t = st.recover / Math.min(1.25, pace);
        }
        break;
      }
      case "recover":
      case "stagger":
        e.t -= dt;
        if (e.t <= 0) {
          e.state = "chase";
          e.t = 0;
        }
        break;
    }
  }

  private separate() {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      for (let j = i + 1; j < es.length; j++) {
        const dx = es[j].x - es[i].x;
        const dy = es[j].y - es[i].y;
        const d = hyp(dx, dy);
        if (d >= 11 || d < 0.01) continue;
        const push = (11 - d) * 0.25;
        this.slide(es[i], (-dx / d) * push, (-dy / d) * push);
        this.slide(es[j], (dx / d) * push, (dy / d) * push);
      }
    }
  }

  // ------------------------------------------------- projectiles and pickups

  private updateShots(dt: number) {
    for (const s of this.shots) {
      for (let k = 0; k < 2 && !s.gone; k++) {
        const nx = s.x + (s.vx * dt) / 2;
        const ny = s.y + (s.vy * dt) / 2;
        const tx = Math.floor(nx / T);
        const ty = Math.floor(ny / T);
        const t = this.tile(tx, ty);
        if (solid(t)) {
          s.gone = true;
          if (t === CRATE && s.mine) this.breakCrate(tx, ty);
          this.burst(s.x, s.y, 4, ["#fff4d2", "#9db4bd"], 60, 0.25, 1);
          if (s.type === "dagger") this.leaveDagger(s);
          break;
        }
        s.x = nx;
        s.y = ny;
        if (s.mine) {
          for (const e of this.enemies) {
            if (e.dead || hyp(e.x - s.x, e.y - 6 - s.y) > 9) continue;
            const calm = e.state === "patrol";
            this.hurtEnemy(e, (calm ? 4 : 2) + this.skillRanks[2], Math.atan2(s.vy, s.vx), 70, calm);
            s.gone = true;
            this.shake = Math.max(this.shake, 1);
            if (s.type === "dagger") this.leaveDagger(s);
            break;
          }
        } else if (hyp(this.p.x - s.x, this.p.y - 6 - s.y) < 7 && !this.p.hidden && this.p.inv <= 0) {
          this.hurtPlayer(1, s.x - s.vx, s.y - s.vy, 120);
          s.gone = true;
        }
      }
      s.life -= dt;
      if (s.life <= 0 && !s.gone) {
        s.gone = true;
        if (s.type === "dagger") this.leaveDagger(s);
      }
    }
    this.shots = this.shots.filter((s) => !s.gone);
  }

  /** Thrown daggers land on the floor and can be collected again. */
  private leaveDagger(s: Shot) {
    const l = hyp(s.vx, s.vy) || 1;
    let x = s.x;
    let y = s.y + 4;
    for (let i = 0; i < 6 && this.blocked(x, y); i++) {
      x -= (s.vx / l) * 4;
      y -= (s.vy / l) * 4;
    }
    if (this.blocked(x, y)) {
      x = this.p.x;
      y = this.p.y;
    }
    this.pickups.push({ type: "dagger", x, y, vx: (-s.vx / l) * 14, vy: (-s.vy / l) * 14, hue: 0, age: 0, gone: false });
  }

  private updateBombs(dt: number) {
    for (const b of this.bombs) {
      const g = b.z > 0 ? 0 : 6;
      const nx = b.x + b.vx * dt;
      const ny = b.y + b.vy * dt;
      if (solid(this.tile(Math.floor(nx / T), Math.floor(b.y / T)))) b.vx *= -0.3;
      else b.x = nx;
      if (solid(this.tile(Math.floor(b.x / T), Math.floor(ny / T)))) b.vy *= -0.3;
      else b.y = ny;
      b.vx -= b.vx * g * dt;
      b.vy -= b.vy * g * dt;
      b.vz -= 330 * dt;
      b.z += b.vz * dt;
      if (b.z < 0) {
        b.z = 0;
        b.vz = b.vz < -40 ? -b.vz * 0.35 : 0;
      }
      b.fuse -= dt;
      b.beep -= dt;
      if (b.beep <= 0) {
        b.beep = 0.16;
        this.sfx("fuse");
        this.parts.push({ x: b.x + 2, y: b.y - b.z - 9, vx: 0, vy: -14, life: 0.3, max: 0.3, size: 1, color: "#ffb13c", drag: 0 });
      }
      if (b.fuse <= 0) this.explode(b.x, b.y);
    }
    this.bombs = this.bombs.filter((b) => b.fuse > 0);
  }

  private explode(x: number, y: number) {
    const r = this.kit.blast;
    this.blasts.push({ x, y, r, t: 0 });
    this.sfx("boom");
    this.shake = 7;
    this.freeze = 0.05;
    this.burst(x, y, 34, ["#fff4d2", "#f2b632", "#e8632f", "#4a3a3a"], 170, 0.7, 2);
    for (const e of this.enemies) {
      const d = hyp(e.x - x, e.y - 4 - y);
      if (d < r + 5) this.hurtEnemy(e, 4, Math.atan2(e.y - y, e.x - x), 220, false, true);
    }
    if (hyp(this.p.x - x, this.p.y - 4 - y) < r * 0.75) this.hurtPlayer(1, x, y, 230);
    const n = Math.ceil(r / T) + 1;
    const cx = Math.floor(x / T);
    const cy = Math.floor(y / T);
    for (let ty = cy - n; ty <= cy + n; ty++) {
      for (let tx = cx - n; tx <= cx + n; tx++) {
        // Distance to the nearest edge of the tile, so walls beside the blast count.
        const dx = x - clamp(x, tx * T, tx * T + T);
        const dy = y - clamp(y, ty * T, ty * T + T);
        if (hyp(dx, dy) > r) continue;
        const t = this.tile(tx, ty);
        if (t === CRATE) this.breakCrate(tx, ty);
        if (t === CRACKED) {
          this.setTile(tx, ty, FLOOR);
          this.burst(tx * T + 8, ty * T + 8, 14, [this.level.theme.brick, this.level.theme.brickLight], 110, 0.7, 3);
          this.pop(tx * T + 8, ty * T - 4, "VAULT OPEN", "#ffe58a");
          this.sfx("open");
        }
      }
    }
    this.noise(x, y, 130);
  }

  private updatePickups(dt: number) {
    const p = this.p;
    if (p.dying > 0) return;
    for (const q of this.pickups) {
      q.age += dt;
      if (q.vx || q.vy) {
        if (!this.blocked(q.x + q.vx * dt, q.y)) q.x += q.vx * dt;
        if (!this.blocked(q.x, q.y + q.vy * dt)) q.y += q.vy * dt;
        q.vx -= q.vx * 6 * dt;
        q.vy -= q.vy * 6 * dt;
      }
      if (q.age < 0.25) continue;
      if (q.type === "heart" && p.hp >= p.maxHp) continue;
      if (q.type === "dagger" && this.kit.daggers >= this.kit.daggerCap) continue;
      if (q.type === "bomb" && this.kit.bombs >= this.kit.bombCap) continue;
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const d = hyp(dx, dy);
      if (d < 26 && d > 1 && this.sight(p.x, p.y - 4, q.x, q.y - 4)) {
        const s = Math.min(d, (150 - d * 3) * dt);
        q.x += (dx / d) * s;
        q.y += (dy / d) * s;
      }
      if (d < 9) this.collect(q);
    }
    this.pickups = this.pickups.filter((q) => !q.gone);
  }

  private collect(q: Pickup) {
    q.gone = true;
    const p = this.p;
    const treasure = q.type === "coin" || q.type === "bar" || q.type === "gem";
    if (treasure) {
      this.chain++;
      this.chainT = 4;
      const worth = { coin: 10, bar: 50, gem: 250 }[q.type as "coin" | "bar" | "gem"];
      const v = this.addScore(worth);
      this.pop(q.x, q.y - 14, `+${v}`, q.type === "gem" ? "#9df0dd" : "#ffe58a");
      this.burst(q.x, q.y - 4, q.type === "gem" ? 16 : 5, ["#fff4d2", q.type === "gem" ? "#3ed6b5" : "#f2b632"], q.type === "gem" ? 90 : 50, 0.4, 1);
      this.sfx(q.type as Sfx);
      if (q.type === "gem") {
        this.gems++;
        this.gold += 10;
        this.levelGold += 10;
        if (this.gems >= this.level.gemsTotal) {
          this.exitOpen = true;
          this.sfx("open");
          this.hinted.delete("exit");
          this.say("exit", "The hatch is open. Follow the arrow");
        }
      } else {
        const g = q.type === "bar" ? 5 : 1;
        this.gold += g;
        this.levelGold += g;
      }
      saveGold(this.gold);
      return;
    }
    this.sfx("pickup");
    if (q.type === "heart") p.hp = Math.min(p.maxHp, p.hp + 1);
    if (q.type === "dagger") this.kit.daggers++;
    if (q.type === "bomb") this.kit.bombs++;
  }

  private clearLevel() {
    const timeBonus = Math.max(0, Math.round(this.level.par - this.levelTime)) * 5;
    // Keep stealth valuable while avoiding an all-or-nothing reward for one alert.
    const unseenBonus = Math.max(0, 500 - this.alerts * 100);
    this.score += timeBonus + unseenBonus;
    this.tally = {
      gold: this.levelGold, gems: this.gems, takedowns: this.takedowns, timeBonus, unseenBonus, score: this.score,
    };
    this.recordBest();
    const pool = ALL_UPGRADES.filter((u) => {
      if (u.id === "heart") return this.p.maxHp < 9;
      if (u.id === "boots") return this.kit.speed < 100;
      return true;
    });
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.offers = pool.slice(0, 3);
    this.held = [false, false, false, false];
    this.hint = "";
    this.phase = "cleared";
    this.sfx("clear");
  }

  private advanceLesson() {
    this.lessonStep = Math.min(FIRST_LEVEL_LESSONS.length - 1, this.lessonStep + 1);
    if (this.lessonStep === 5 && this.takedowns > 0) this.lessonStep = 6;
    this.hint = FIRST_LEVEL_LESSONS[this.lessonStep];
    this.hintT = 4.5;
  }

  get hunted() {
    return this.enemies.some((e) => e.state !== "patrol" && e.state !== "search");
  }

  snapshot(): Snapshot {
    return {
      phase: this.phase, level: this.level.n, place: this.level.theme.name, score: this.score,
      best: Math.max(this.best, this.score), newBest: this.newBest, hp: this.p.hp, maxHp: this.p.maxHp,
      gems: this.gems, gemsTotal: this.level.gemsTotal, gold: this.gold, daggers: this.kit.daggers,
      bombs: this.kit.bombs, mult: this.mult, exitOpen: this.exitOpen, hunted: this.phase === "playing" && this.hunted,
      lesson: this.level.n === 1 ? FIRST_LEVEL_LESSONS[this.lessonStep] : "",
      skillRanks: [...this.skillRanks] as [number, number, number, number],
      hint: this.levelTime > BANNER_TIME ? this.hint : "", tally: this.tally, offers: this.offers,
    };
  }
}
