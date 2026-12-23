import type { Kind } from "./sprites";

export const T = 16;
export const FLOOR = 0;
export const WALL = 1;
export const CRACKED = 2;
export const CRATE = 3;
export const SPIKES = 4;

export type PickupType = "coin" | "bar" | "gem" | "heart" | "dagger" | "bomb";
export type EnemyKind = Exclude<Kind, "hunter">;

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  gx: number;
  gy: number;
  links: number[];
  dist: number;
}

export interface Theme {
  name: string;
  floor: string[];
  grout: string;
  speck: string;
  top: string;
  topEdge: string;
  brick: string;
  brickLight: string;
  brickDark: string;
  banner: string;
}

export const THEMES: Theme[] = [
  {
    name: "Moss Cellars",
    floor: ["#98a883", "#91a17d", "#a0af8a"], grout: "#7f8f6e", speck: "#6b8a54",
    top: "#1f332c", topEdge: "#35534a", brick: "#567466", brickLight: "#728f7e", brickDark: "#3a5448", banner: "#e2a62d",
  },
  {
    name: "Copper Works",
    floor: ["#cfa074", "#c7986c", "#d5a87d"], grout: "#b08258", speck: "#5d9c8c",
    top: "#36201f", topEdge: "#5b3831", brick: "#8a4f3c", brickLight: "#ab6b50", brickDark: "#61342b", banner: "#3aa592",
  },
  {
    name: "Salt Keep",
    floor: ["#b7c4c9", "#aebcc2", "#c0ccd0"], grout: "#96a6ae", speck: "#dfe8e8",
    top: "#223647", topEdge: "#3c586d", brick: "#5b7e94", brickLight: "#7b9db0", brickDark: "#3f5c70", banner: "#d8492f",
  },
  {
    name: "Ember Vault",
    floor: ["#8c7468", "#856d62", "#947c6f"], grout: "#6f5a51", speck: "#e07a35",
    top: "#331716", topEdge: "#5e2b24", brick: "#9e4630", brickLight: "#c46240", brickDark: "#6f2d23", banner: "#f0c869",
  },
];

export interface Spawn {
  kind: EnemyKind;
  x: number;
  y: number;
  room: Room;
}
export interface LoosePickup {
  type: PickupType;
  x: number;
  y: number;
  hue: number;
}
export interface Deco {
  type: "torch" | "banner";
  tx: number;
  ty: number;
}

export interface Level {
  n: number;
  w: number;
  h: number;
  tiles: Uint8Array;
  rooms: Room[];
  start: { x: number; y: number };
  exit: { x: number; y: number };
  spawns: Spawn[];
  pickups: LoosePickup[];
  deco: Deco[];
  gemsTotal: number;
  theme: Theme;
  par: number;
}

export const solid = (t: number) => t === WALL || t === CRACKED || t === CRATE;

/** Feet position for something standing on a tile. */
export const tileX = (tx: number) => tx * T + T / 2;
export const tileY = (ty: number) => ty * T + 12;

function gridFor(n: number): [number, number] {
  if (n <= 1) return [2, 2];
  if (n <= 3) return [3, 2];
  if (n <= 6) return [3, 3];
  if (n <= 9) return [4, 3];
  return [4, 4];
}

export function enemyCounts(n: number): Record<EnemyKind, number> {
  return {
    guard: Math.min(2 + Math.floor(n * 0.8), 10),
    archer: n >= 2 ? Math.min(Math.floor(n / 2), 6) : 0,
    fighter: Math.min(1 + Math.floor((n - 1) / 2), 7),
    champion: n >= 4 ? Math.min(Math.floor((n - 1) / 3), 3) : 0,
  };
}

export function generateLevel(n: number): Level {
  const rnd = Math.random;
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <V,>(a: V[]) => a[Math.floor(rnd() * a.length)];
  const shuffle = <V,>(a: V[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const [cols, rows] = gridFor(n);
  const CW = 14;
  const CH = 12;
  const w = cols * CW + 2;
  const h = rows * CH + 2;
  const tiles = new Uint8Array(w * h).fill(WALL);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? WALL : tiles[y * w + x]);
  const carve = (x: number, y: number, cw: number, ch: number) => {
    for (let j = y; j < y + ch; j++) for (let i = x; i < x + cw; i++) tiles[j * w + i] = FLOOR;
  };

  // Rooms, one per grid cell.
  const rooms: Room[] = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const rw = ri(8, 11);
      const rh = ri(6, 8);
      const x = gx * CW + 2 + ri(0, CW - 2 - rw);
      const y = gy * CH + 3 + ri(0, CH - 3 - rh);
      rooms.push({ x, y, w: rw, h: rh, gx, gy, links: [], dist: -1 });
      carve(x, y, rw, rh);
    }
  }

  // Spanning tree plus a few loops, so there is usually a second way round.
  const link = (a: number, b: number) => {
    const A = rooms[a];
    const B = rooms[b];
    if (A.links.includes(b)) return;
    A.links.push(b);
    B.links.push(a);
    const acx = A.x + Math.floor(A.w / 2) - 1;
    const acy = A.y + Math.floor(A.h / 2) - 1;
    const bcx = B.x + Math.floor(B.w / 2) - 1;
    const bcy = B.y + Math.floor(B.h / 2) - 1;
    if (A.gy === B.gy) {
      const [l, r, ly, ry] = A.gx < B.gx ? [A, B, acy, bcy] : [B, A, bcy, acy];
      const mid = Math.floor((l.x + l.w + r.x) / 2) - 1;
      carve(l.x + l.w - 1, ly, mid - (l.x + l.w) + 3, 2);
      carve(mid, Math.min(ly, ry), 2, Math.abs(ly - ry) + 2);
      carve(mid, ry, r.x - mid + 1, 2);
    } else {
      const [t, b2, tx, bx] = A.gy < B.gy ? [A, B, acx, bcx] : [B, A, bcx, acx];
      const mid = Math.floor((t.y + t.h + b2.y) / 2) - 1;
      carve(tx, t.y + t.h - 1, 2, mid - (t.y + t.h) + 3);
      carve(Math.min(tx, bx), mid, Math.abs(tx - bx) + 2, 2);
      carve(bx, mid, 2, b2.y - mid + 1);
    }
  };
  const neighbours = (i: number) => {
    const r = rooms[i];
    const out: number[] = [];
    if (r.gx > 0) out.push(i - 1);
    if (r.gx < cols - 1) out.push(i + 1);
    if (r.gy > 0) out.push(i - cols);
    if (r.gy < rows - 1) out.push(i + cols);
    return out;
  };
  const startIdx = pick([0, cols - 1, (rows - 1) * cols, rows * cols - 1]);
  const visited = new Set([startIdx]);
  const stack = [startIdx];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const next = shuffle(neighbours(cur).filter((i) => !visited.has(i)))[0];
    if (next === undefined) {
      stack.pop();
      continue;
    }
    visited.add(next);
    link(cur, next);
    stack.push(next);
  }
  for (let i = 0; i < rooms.length; i++) {
    for (const j of neighbours(i)) if (j > i && rnd() < 0.4) link(i, j);
  }

  // Room distance from the start decides where the exit goes.
  rooms[startIdx].dist = 0;
  const queue = [startIdx];
  while (queue.length) {
    const i = queue.shift()!;
    for (const j of rooms[i].links) {
      if (rooms[j].dist < 0) {
        rooms[j].dist = rooms[i].dist + 1;
        queue.push(j);
      }
    }
  }
  const startRoom = rooms[startIdx];
  const exitRoom = rooms.reduce((a, b) => (b.dist > a.dist ? b : a));

  const used = new Set<number>();
  const key = (x: number, y: number) => y * w + x;
  const centre = (r: Room) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });
  const start = centre(startRoom);
  const exit = centre(exitRoom);
  for (const p of [start, exit]) {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) used.add(key(p.x + i, p.y + j));
  }

  // Pillars: free-standing cover. A clear ring around each keeps rooms connected.
  for (const r of rooms) {
    const tries = r === startRoom ? 2 : 7;
    for (let k = 0; k < tries; k++) {
      const pw = rnd() < 0.4 ? 2 : 1;
      const px = ri(r.x + 1, r.x + r.w - 1 - pw);
      const py = ri(r.y + 1, r.y + r.h - 2);
      let ok = true;
      for (let j = py - 1; j <= py + 1 && ok; j++)
        for (let i = px - 1; i <= px + pw && ok; i++) if (at(i, j) !== FLOOR) ok = false;
      for (let i = px; i < px + pw; i++) if (used.has(key(i, py))) ok = false;
      if (ok) for (let i = px; i < px + pw; i++) tiles[key(i, py)] = WALL;
    }
  }

  const pickups: LoosePickup[] = [];
  const drop = (type: PickupType, tx: number, ty: number, hue = 0) => {
    used.add(key(tx, ty));
    pickups.push({ type, x: tileX(tx), y: tileY(ty), hue });
  };

  // Sealed side vaults behind cracked brick. Only a bomb opens them.
  let vaults = Math.min(1 + Math.floor(n / 3), 3);
  for (const r of shuffle([...rooms])) {
    if (vaults <= 0) break;
    for (let k = 0; k < 14; k++) {
      const vx = ri(r.x, r.x + r.w - 3);
      const vy = r.y - 4;
      if (vy < 1) break;
      let ok = true;
      for (let j = vy - 1; j < r.y && ok; j++)
        for (let i = vx - 1; i <= vx + 3 && ok; i++) if (i < 1 || i > w - 2 || j < 0 || at(i, j) !== WALL) ok = false;
      if (!ok || at(vx + 1, r.y) !== FLOOR) continue;
      carve(vx, vy, 3, 3);
      tiles[key(vx + 1, r.y - 1)] = CRACKED;
      used.add(key(vx + 1, r.y));
      for (let i = 0; i < 3; i++) {
        drop("bar", vx + i, vy);
        drop(i === 1 ? "heart" : "coin", vx + i, vy + 1);
      }
      vaults--;
      break;
    }
  }

  const freeIn = (r: Room, pad = 0) => {
    for (let k = 0; k < 60; k++) {
      const x = ri(r.x + pad, r.x + r.w - 1 - pad);
      const y = ri(r.y + pad, r.y + r.h - 1 - pad);
      if (at(x, y) === FLOOR && !used.has(key(x, y))) return { x, y };
    }
    return null;
  };

  // Gems: one per room first, furthest rooms preferred.
  const others = rooms.filter((r) => r !== startRoom);
  const gemsWanted = Math.min(8, 2 + Math.floor(n / 2));
  const gemRooms: Room[] = [];
  while (gemRooms.length < gemsWanted) gemRooms.push(...shuffle([...others]).slice(0, gemsWanted - gemRooms.length));
  let gemsTotal = 0;
  gemRooms.forEach((r, i) => {
    const p = freeIn(r);
    if (!p) return;
    drop("gem", p.x, p.y, i % 3);
    gemsTotal++;
  });

  // Gold: short trails and the odd bar.
  for (const r of rooms) {
    const trails = r === startRoom ? 1 : ri(1, 2);
    for (let k = 0; k < trails; k++) {
      const p = freeIn(r);
      if (!p) continue;
      const [dx, dy] = pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
      const len = ri(3, 5);
      for (let i = 0; i < len; i++) {
        const x = p.x + dx * i;
        const y = p.y + dy * i;
        if (at(x, y) !== FLOOR || used.has(key(x, y))) break;
        drop("coin", x, y);
      }
    }
    if (r !== startRoom && rnd() < 0.45) {
      const p = freeIn(r);
      if (p) drop("bar", p.x, p.y);
    }
  }

  // Spike strips.
  if (n >= 3) {
    for (const r of others) {
      if (rnd() > 0.35 + n * 0.03) continue;
      const p = freeIn(r, 1);
      if (!p) continue;
      const len = ri(2, 4);
      for (let i = 0; i < len; i++) {
        const x = p.x + i;
        if (at(x, p.y) !== FLOOR || used.has(key(x, p.y))) break;
        tiles[key(x, p.y)] = SPIKES;
        used.add(key(x, p.y));
      }
    }
  }

  // Crates hug the walls and may never cut the map in two.
  const reach = () => {
    const seen = new Uint8Array(w * h);
    const q = [key(start.x, start.y)];
    seen[q[0]] = 1;
    let count = 0;
    while (q.length) {
      const c = q.pop()!;
      count++;
      for (const d of [1, -1, w, -w]) {
        const v = c + d;
        if (!seen[v] && !solid(tiles[v])) {
          seen[v] = 1;
          q.push(v);
        }
      }
    }
    return count;
  };
  let open = reach();
  for (const r of rooms) {
    for (let k = 0; k < 7; k++) {
      const x = ri(r.x, r.x + r.w - 1);
      const y = ri(r.y, r.y + r.h - 1);
      if (at(x, y) !== FLOOR || used.has(key(x, y))) continue;
      if (at(x - 1, y) !== WALL && at(x + 1, y) !== WALL && at(x, y - 1) !== WALL) continue;
      tiles[key(x, y)] = CRATE;
      const now = reach();
      if (now !== open - 1) tiles[key(x, y)] = FLOOR;
      else {
        open = now;
        used.add(key(x, y));
      }
    }
  }

  // Enemies: gem rooms get cover first, then everything else round-robin.
  const order = [...new Set([...gemRooms, ...shuffle([...others])])];
  const counts = enemyCounts(n);
  const list: EnemyKind[] = [];
  (["champion", "guard", "fighter", "archer", "guard"] as EnemyKind[]).forEach((k) => {
    const c = k === "guard" ? Math.ceil(counts.guard / 2) : counts[k];
    for (let i = 0; i < c && (k !== "guard" || list.filter((q) => q === "guard").length < counts.guard); i++) list.push(k);
  });
  const spawns: Spawn[] = [];
  list.forEach((kind, i) => {
    const room = order[i % order.length];
    const p = freeIn(room) ?? centre(room);
    spawns.push({ kind, x: tileX(p.x), y: tileY(p.y), room });
  });

  // Wall dressing.
  const deco: Deco[] = [];
  for (const r of rooms) {
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (at(x, r.y - 1) !== WALL || at(x, r.y) === WALL) continue;
      const m = (x - r.x) % 4;
      if (m === 1) deco.push({ type: "torch", tx: x, ty: r.y - 1 });
      else if (m === 3 && rnd() < 0.5) deco.push({ type: "banner", tx: x, ty: r.y - 1 });
    }
  }

  return {
    n, w, h, tiles, rooms, spawns, pickups, deco, gemsTotal,
    start: { x: tileX(start.x), y: tileY(start.y) },
    exit: { x: tileX(exit.x), y: exit.y * T + T / 2 },
    theme: THEMES[Math.floor((n - 1) / 2) % THEMES.length],
    par: 40 + rooms.length * 10,
  };
}
