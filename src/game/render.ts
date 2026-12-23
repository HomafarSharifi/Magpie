import { spikeState, type Enemy, type Game } from "./engine";
import { CRACKED, CRATE, SPIKES, T, WALL, type Level } from "./level";
import { drawText, getArt, type Art, type CharSet } from "./sprites";

type G = CanvasRenderingContext2D;

const INK = "#15191c";

const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Hard-edged line plotted pixel by pixel, so rotated weapons stay crisp. */
function line(g: G, x0: number, y0: number, x1: number, y1: number, color: string, w = 1) {
  g.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n - (w - 1) / 2);
    const y = Math.round(y0 + ((y1 - y0) * i) / n - (w - 1) / 2);
    g.fillRect(x, y, w, w);
  }
}
function weapon(g: G, x: number, y: number, a: number, from: number, to: number, color: string, w: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  line(g, x + c * from, y + s * from, x + c * to, y + s * to, INK, w + 2);
  line(g, x + c * from, y + s * from, x + c * (to - 1), y + s * (to - 1), color, w);
}

export class Renderer {
  private g: G;
  private art: Art;
  private map: HTMLCanvasElement | null = null;
  private mapLevel: Level | null = null;
  private dither: Record<string, CanvasPattern> = {};
  camX = 0;
  camY = 0;
  private snap = true;
  /** Low-res pixels covered by touch controls or HUD, kept clear of the action. */
  insetTop = 0;
  insetBottom = 0;
  insetLeft = 0;
  insetRight = 0;
  calm = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.art = getArt();
  }

  /** Picks an integer pixel scale so every art pixel lands on whole device pixels. */
  resize(cssW: number, cssH: number, dpr: number) {
    const dw = Math.round(cssW * dpr);
    const dh = Math.round(cssH * dpr);
    const scale = Math.max(1, Math.floor(Math.min(dw / 184, dh / 190)));
    this.canvas.width = Math.ceil(dw / scale);
    this.canvas.height = Math.ceil(dh / scale);
    this.canvas.style.width = `${(this.canvas.width * scale) / dpr}px`;
    this.canvas.style.height = `${(this.canvas.height * scale) / dpr}px`;
    this.g.imageSmoothingEnabled = false;
    this.snap = true;
    return scale / dpr;
  }

  private pattern(color: string) {
    if (!this.dither[color]) {
      const c = document.createElement("canvas");
      c.width = c.height = 4;
      const g = c.getContext("2d")!;
      g.fillStyle = color;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) g.fillRect(x, y, 1, 1);
      this.dither[color] = this.g.createPattern(c, "repeat")!;
    }
    return this.dither[color];
  }

  // --------------------------------------------------------------- tile bake

  private wallish(l: Level, x: number, y: number) {
    if (x < 0 || y < 0 || x >= l.w || y >= l.h) return true;
    const t = l.tiles[y * l.w + x];
    return t === WALL || t === CRACKED;
  }
  private paintTile(g: G, l: Level, tx: number, ty: number) {
    const th = l.theme;
    const x = tx * T;
    const y = ty * T;
    const t = l.tiles[ty * l.w + tx];
    const r = (s: number) => hash(tx, ty, s);
    if (this.wallish(l, tx, ty)) {
      if (this.wallish(l, tx, ty + 1)) {
        g.fillStyle = th.top;
        g.fillRect(x, y, T, T);
        if (r(1) < 0.12) {
          g.fillStyle = th.topEdge;
          g.fillRect(x + 3 + Math.floor(r(2) * 8), y + 4 + Math.floor(r(3) * 7), 3, 1);
        }
        const open = (dx: number, dy: number) => !this.wallish(l, tx + dx, ty + dy) || (this.wallish(l, tx + dx, ty + dy) && !this.wallish(l, tx + dx, ty + dy + 1));
        g.fillStyle = th.topEdge;
        if (open(0, 1)) g.fillRect(x, y + T - 2, T, 2);
        if (open(0, -1)) g.fillRect(x, y, T, 2);
        if (open(-1, 0)) g.fillRect(x, y, 2, T);
        if (open(1, 0)) g.fillRect(x + T - 2, y, 2, T);
        return;
      }
      // Front face: three courses of brick.
      g.fillStyle = th.brickDark;
      g.fillRect(x, y, T, T);
      g.fillStyle = th.topEdge;
      g.fillRect(x, y, T, 2);
      for (let row = 0; row < 3; row++) {
        const yy = y + 3 + row * 4;
        const off = row % 2 ? 4 : 0;
        for (let k = -1; k < 3; k++) {
          const bx = Math.max(x, x + k * 8 + off);
          const ex = Math.min(x + T, x + k * 8 + off + 7);
          if (ex <= bx) continue;
          g.fillStyle = hash(tx * 3 + k, ty * 5 + row, 7) < 0.2 ? th.brickLight : th.brick;
          g.fillRect(bx, yy, ex - bx, 3);
          g.fillStyle = th.brickLight;
          g.fillRect(bx, yy, ex - bx, 1);
        }
      }
      if (t === CRACKED) {
        g.fillStyle = INK;
        for (const [cx, cy, w, h] of [[7, 2, 2, 3], [5, 5, 3, 2], [4, 7, 2, 3], [8, 5, 3, 1], [10, 6, 2, 3], [6, 9, 3, 2], [8, 11, 2, 4], [12, 9, 2, 1], [2, 9, 2, 1]])
          g.fillRect(x + cx, y + cy, w, h);
        g.fillStyle = "#f2d58a";
        g.fillRect(x + 7, y + 3, 1, 1);
        g.fillRect(x + 6, y + 6, 1, 1);
        g.fillRect(x + 8, y + 12, 1, 1);
      }
      return;
    }

    g.fillStyle = th.floor[Math.floor(r(0) * th.floor.length)];
    g.fillRect(x, y, T, T);
    g.fillStyle = th.grout;
    g.fillRect(x, y + T - 1, T, 1);
    g.fillRect(x + (ty % 2 ? 15 : 7), y, 1, T);
    if (r(4) < 0.1) {
      g.fillRect(x + 3, y + 4, 2, 1);
      g.fillRect(x + 5, y + 5, 1, 3);
      g.fillRect(x + 6, y + 8, 3, 1);
    }
    if (r(5) < 0.16) {
      g.fillStyle = th.speck;
      const sx = Math.floor(r(6) * 10);
      const sy = Math.floor(r(7) * 10);
      g.fillRect(x + sx, y + sy, 2, 1);
      g.fillRect(x + sx + 2, y + sy + 1, 2, 2);
      g.fillRect(x + sx + 1, y + sy + 4, 1, 1);
    }
    if (this.wallish(l, tx, ty - 1)) {
      g.fillStyle = th.grout;
      g.fillRect(x, y, T, 3);
    }
    if (t === SPIKES) {
      g.fillStyle = th.grout;
      g.fillRect(x + 1, y + 1, 14, 13);
      g.fillStyle = INK;
      for (const [a, b] of [[3, 4], [9, 4], [6, 8], [12, 8], [3, 12], [9, 12]]) g.fillRect(x + a, y + b, 2, 1);
    }
    if (t === CRATE) {
      g.fillStyle = INK;
      g.fillRect(x + 1, y, 14, 15);
      g.fillStyle = "#c98d4f";
      g.fillRect(x + 2, y + 1, 12, 5);
      g.fillStyle = "#a8703d";
      g.fillRect(x + 2, y + 6, 12, 8);
      g.fillStyle = "#7b4a2a";
      g.fillRect(x + 2, y + 6, 12, 1);
      g.fillRect(x + 7, y + 7, 1, 7);
      g.fillRect(x + 2, y + 3, 12, 1);
      g.fillStyle = "#e2b076";
      g.fillRect(x + 2, y + 1, 12, 1);
      g.fillRect(x + 3, y + 8, 1, 5);
      g.fillStyle = "#6c7d87";
      g.fillRect(x + 2, y + 10, 12, 2);
    }
  }

  private bakeMap(l: Level) {
    const c = document.createElement("canvas");
    c.width = l.w * T;
    c.height = l.h * T;
    const g = c.getContext("2d")!;
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) this.paintTile(g, l, x, y);
    this.map = c;
    this.mapLevel = l;
    this.snap = true;
  }

  // ------------------------------------------------------------------- frame

  draw(game: Game, dt: number) {
    const g = this.g;
    const l = game.level;
    if (this.mapLevel !== l) {
      this.bakeMap(l);
      game.dirty.length = 0;
    }
    if (game.dirty.length) {
      const mg = this.map!.getContext("2d")!;
      for (const i of game.dirty) {
        const cx = i % l.w;
        const cy = Math.floor(i / l.w);
        for (let y = cy - 1; y <= cy + 1; y++)
          for (let x = cx - 1; x <= cx + 1; x++) if (x >= 0 && y >= 0 && x < l.w && y < l.h) this.paintTile(mg, l, x, y);
      }
      game.dirty.length = 0;
    }

    const vw = this.canvas.width;
    const vh = this.canvas.height;
    this.moveCamera(game, vw, vh, dt);
    const amp = this.calm ? 0 : game.shake;
    const ox = -Math.round(this.camX + (Math.random() - 0.5) * amp);
    const oy = -Math.round(this.camY + (Math.random() - 0.5) * amp);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = l.theme.top;
    g.fillRect(0, 0, vw, vh);
    g.setTransform(1, 0, 0, 1, ox, oy);
    g.drawImage(this.map!, 0, 0);

    const on = (x: number, y: number, m = 20) => x + ox > -m && x + ox < vw + m && y + oy > -m && y + oy < vh + m;

    this.drawDeco(game, on);
    this.drawSpikes(game, on);
    this.drawHatch(game);
    for (const e of game.enemies) if ((e.state === "patrol" || e.state === "search") && on(e.x, e.y, 130)) this.drawCone(game, e);
    this.drawPickups(game, on);

    // Characters, sorted so lower ones overlap higher ones.
    const p = game.p;
    const items: { y: number; draw: () => void }[] = game.enemies.filter((e) => on(e.x, e.y, 40)).map((e) => ({ y: e.y, draw: () => this.drawEnemy(game, e) }));
    if (!p.hidden && p.dying <= 0) items.push({ y: p.y, draw: () => this.drawPlayer(game) });
    for (const b of game.bombs) {
      items.push({
        y: b.y,
        draw: () => {
          this.shadow(b.x, b.y, 4);
          const im = this.art.icons.bomb;
          const flash = b.fuse < 0.35 && Math.floor(b.fuse * 20) % 2 === 0;
          g.drawImage(im, Math.round(b.x - 5), Math.round(b.y - b.z - 10));
          if (flash) {
            g.fillStyle = "#ff6a3c";
            g.fillRect(Math.round(b.x - 3), Math.round(b.y - b.z - 6), 6, 4);
          }
        },
      });
    }
    items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());

    for (const s of game.shots) {
      const a = Math.atan2(s.vy, s.vx);
      if (s.type === "dagger") {
        weapon(g, s.x, s.y, a, -4, 5, "#eef5f3", 1);
        weapon(g, s.x, s.y, a, -5, -2, "#f2b632", 1);
      } else {
        weapon(g, s.x, s.y, a, -5, 5, s.mine ? "#9df0dd" : "#ff6a3c", 1);
      }
    }
    for (const q of game.parts) {
      g.fillStyle = q.color;
      const z = q.life < q.max * 0.35 ? 1 : q.size;
      g.fillRect(Math.round(q.x), Math.round(q.y), z, z);
    }
    for (const b of game.blasts) this.drawBlast(b.x, b.y, b.r, b.t / 0.35);
    for (const e of game.enemies) this.drawMarks(e);
    for (const q of game.popups) if (q.life > 0.12) drawText(g, q.text, q.x, q.y, q.color);

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (game.phase === "playing" || game.phase === "paused") this.drawCompass(game, vw, vh);
    if (p.inv > 0.85 && p.hp > 0 && game.levelTime > 0.5 && !this.calm) {
      g.fillStyle = this.pattern("#d8492f");
      g.fillRect(0, 0, vw, 5);
      g.fillRect(0, vh - 5, vw, 5);
      g.fillRect(0, 0, 5, vh);
      g.fillRect(vw - 5, 0, 5, vh);
    }
  }

  private moveCamera(game: Game, vw: number, vh: number, dt: number) {
    const l = game.level;
    const usable = vh - this.insetBottom - this.insetTop;
    const wide = vw - this.insetLeft - this.insetRight;
    let fx: number;
    let fy: number;
    if (game.p.hidden) {
      // Title screen: drift around the vault.
      const w = l.w * T;
      const h = l.h * T;
      fx = w / 2 + Math.sin(game.time * 0.09) * Math.max(0, w / 2 - vw / 2);
      fy = h / 2 + Math.cos(game.time * 0.07) * Math.max(0, h / 2 - usable / 2);
    } else {
      fx = game.p.x + (game.p.moving ? Math.cos(game.p.dir) * 14 : 0);
      fy = game.p.y + (game.p.moving ? Math.sin(game.p.dir) * 10 : 0);
    }
    let cx = fx - this.insetLeft - wide / 2;
    let cy = fy - this.insetTop - usable / 2;
    const mw = l.w * T;
    const mh = l.h * T;
    cx = mw <= wide ? (mw - wide) / 2 - this.insetLeft : Math.max(-this.insetLeft, Math.min(mw - vw + this.insetRight, cx));
    cy = mh <= usable ? (mh - usable) / 2 - this.insetTop : Math.max(-this.insetTop, Math.min(mh - vh + this.insetBottom, cy));
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 7);
    this.camX += (cx - this.camX) * k;
    this.camY += (cy - this.camY) * k;
    this.snap = false;
  }

  private shadow(x: number, y: number, r: number) {
    const g = this.g;
    g.fillStyle = "rgba(15,20,22,0.32)";
    const X = Math.round(x);
    const Y = Math.round(y);
    g.fillRect(X - r, Y - 1, r * 2, 2);
    g.fillRect(X - r + 1, Y - 2, r * 2 - 2, 4);
  }

  private drawDeco(game: Game, on: (x: number, y: number) => boolean) {
    const g = this.g;
    for (const d of game.level.deco) {
      const x = d.tx * T;
      const y = d.ty * T;
      if (!on(x, y)) continue;
      if (d.type === "torch") {
        const f = Math.floor(game.time * 9 + d.tx * 3) % 3;
        g.fillStyle = INK;
        g.fillRect(x + 6, y + 7, 4, 6);
        g.fillStyle = "#a8703d";
        g.fillRect(x + 7, y + 8, 2, 4);
        g.fillStyle = "#e8632f";
        g.fillRect(x + 5, y + 3, 6, 4);
        g.fillRect(x + 6 + (f % 2), y + 1, 3, 2);
        g.fillStyle = "#ffd75e";
        g.fillRect(x + 6 + (f === 1 ? 1 : 0), y + 3 + (f === 2 ? 1 : 0), 3, 3);
        if (game.tile(d.tx, d.ty + 1) !== CRATE) {
          g.fillStyle = this.pattern("rgba(255,215,94,0.35)");
          g.fillRect(x + 1, y + T, 14, 4 + f);
        }
      } else {
        g.fillStyle = INK;
        g.fillRect(x + 3, y + 1, 10, 13);
        g.fillStyle = game.level.theme.banner;
        g.fillRect(x + 4, y + 2, 8, 9);
        g.fillRect(x + 4, y + 11, 3, 2);
        g.fillRect(x + 9, y + 11, 3, 2);
        g.fillStyle = "#f6f1dd";
        g.fillRect(x + 7, y + 4, 2, 5);
        g.fillRect(x + 6, y + 5, 4, 2);
      }
    }
  }

  private drawSpikes(game: Game, on: (x: number, y: number) => boolean) {
    const g = this.g;
    const { w, h, tiles } = game.level;
    if (game.level.n < 3) return;
    for (let i = 0; i < w * h; i++) {
      if (tiles[i] !== SPIKES) continue;
      const tx = i % w;
      const x = tx * T;
      const y = Math.floor(i / w) * T;
      if (!on(x, y)) continue;
      const s = spikeState(game.time, tx);
      if (!s) continue;
      const len = s === 2 ? 5 : 1;
      for (const [a, b] of [[3, 4], [9, 4], [6, 8], [12, 8], [3, 12], [9, 12]]) {
        g.fillStyle = INK;
        g.fillRect(x + a - 1, y + b - len, 4, len + 1);
        g.fillStyle = s === 2 ? "#eef5f3" : "#ff8a5c";
        g.fillRect(x + a, y + b - len + (s === 2 ? 1 : 0), 1, len);
        g.fillStyle = "#9db4bd";
        if (s === 2) g.fillRect(x + a + 1, y + b - len + 2, 1, len - 2);
      }
    }
  }

  private drawHatch(game: Game) {
    const g = this.g;
    const x = Math.round(game.level.exit.x - 10);
    const y = Math.round(game.level.exit.y - 10);
    g.fillStyle = INK;
    g.fillRect(x, y, 20, 20);
    if (game.exitOpen) {
      const pulse = Math.floor(game.time * 5) % 2;
      g.fillStyle = "#f2b632";
      g.fillRect(x + 1, y + 1, 18, 18);
      g.fillStyle = "#0c1112";
      g.fillRect(x + 3, y + 3, 14, 14);
      ["#ffe58a", "#d99a26", "#9a6420", "#5a3b18"].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(x + 3, y + 13 - i * 3, 14, 2);
      });
      g.fillStyle = this.pattern("rgba(255,229,138,0.55)");
      g.fillRect(x - 3 - pulse, y - 3 - pulse, 26 + pulse * 2, 26 + pulse * 2);
    } else {
      g.fillStyle = "#6c7d87";
      g.fillRect(x + 1, y + 1, 18, 18);
      g.fillStyle = "#1d2528";
      g.fillRect(x + 3, y + 3, 14, 14);
      g.fillStyle = "#a9b7bd";
      for (let i = 0; i < 3; i++) g.fillRect(x + 5 + i * 4, y + 3, 2, 14);
      g.fillStyle = "#6c7d87";
      g.fillRect(x + 3, y + 9, 14, 2);
      g.drawImage(this.art.gems[1], x + 5, y + 5);
    }
  }

  private drawCone(game: Game, e: Enemy) {
    const g = this.g;
    const r = game.sightRange(e);
    const f = game.sightFov(e);
    const ey = e.y - 5;
    g.beginPath();
    g.moveTo(e.x, ey);
    const rays = 22;
    for (let i = 0; i <= rays; i++) {
      const a = e.dir - f + (2 * f * i) / rays;
      const c = Math.cos(a);
      const s = Math.sin(a);
      let d = 4;
      while (d < r) {
        const t = game.tile(Math.floor((e.x + c * d) / T), Math.floor((ey + s * d) / T));
        if (t === WALL || t === CRACKED || t === CRATE) break;
        d += 3;
      }
      g.lineTo(e.x + c * d, ey + s * d);
    }
    g.closePath();
    const hot = e.detect > 0.05;
    g.fillStyle = hot ? "rgba(232,71,47,0.22)" : e.state === "search" ? "rgba(242,182,50,0.2)" : "rgba(255,250,225,0.2)";
    g.fill();
    g.fillStyle = this.pattern(hot ? "rgba(232,71,47,0.55)" : e.state === "search" ? "rgba(255,190,60,0.55)" : "rgba(255,250,225,0.4)");
    g.fill();
  }

  private drawPickups(game: Game, on: (x: number, y: number) => boolean) {
    const g = this.g;
    const { icons, gems } = this.art;
    for (const q of game.pickups) {
      if (!on(q.x, q.y)) continue;
      const bob = Math.round(Math.sin(q.age * 4) * 1.2);
      let im: HTMLCanvasElement;
      if (q.type === "coin") {
        const f = Math.floor(q.age * 7) % 4;
        im = f === 0 ? icons.coin : f === 2 ? icons.coin2 : icons.coin1;
      } else if (q.type === "gem") im = gems[q.hue];
      else im = icons[q.type];
      const x = Math.round(q.x - im.width / 2);
      const y = Math.round(q.y - im.height - 1 - (q.type === "gem" ? 2 + bob : 0));
      this.shadow(q.x, q.y, q.type === "coin" ? 3 : 5);
      g.drawImage(im, x, y);
      if ((q.type === "gem" || q.type === "bar") && Math.floor(q.age * 3) % 4 === 0) {
        const sx = x + (q.type === "gem" ? 8 : 3);
        g.fillStyle = "#ffffff";
        g.fillRect(sx, y - 2, 1, 5);
        g.fillRect(sx - 2, y, 5, 1);
      }
    }
  }

  private frame(set: CharSet, dir: number, moving: boolean, walk: number) {
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    const view = Math.abs(c) > Math.abs(s) * 0.95 ? (c > 0 ? set.right : set.left) : s > 0 ? set.down : set.up;
    return view[moving ? [1, 0, 2, 0][Math.floor(walk) % 4] : 0];
  }

  private drawPlayer(game: Game) {
    const g = this.g;
    const p = game.p;
    if (p.inv > 0 && game.levelTime > 1 && Math.floor(p.inv * 14) % 2 === 0) return;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const im = this.frame(this.art.chars.hunter, p.dir, p.moving, p.walk);
    const bob = p.moving && Math.floor(p.walk) % 2 === 0 ? 1 : 0;
    const sw = game.swing;
    const up = Math.sin(p.dir) < -0.5;
    this.shadow(x, y, 6);
    const blade = () => {
      if (sw.t <= 0) return;
      const f = 1 - sw.t / sw.max;
      if (sw.type === 0) {
        const ext = f < 0.5 ? f * 2 : 2 - f * 2;
        weapon(g, x, y - 5, sw.dir, 5, 11 + ext * 9, "#e9f1ef", 2);
        weapon(g, x, y - 5, sw.dir, 4, 8, "#b5673a", 1);
        return;
      }
      const a = sw.dir - 1.35 + f * 2.7;
      // Trailing arc, thinning out behind the blade.
      for (let i = 0; i < 16; i++) {
        const b = a - i * 0.09;
        if (b < sw.dir - 1.4) break;
        g.fillStyle = i < 4 ? "#ffffff" : i < 9 ? "#9df0dd" : "#35c2a8";
        const n = i < 9 ? 3 : 2;
        for (let r = 0; r < n; r++) {
          const R = 26 - r * 3;
          g.fillRect(Math.round(x + Math.cos(b) * R), Math.round(y - 5 + Math.sin(b) * R), 2, 2);
        }
      }
      weapon(g, x, y - 5, a, 6, 25, "#eef5f3", 2);
      weapon(g, x, y - 5, a, 5, 9, "#f2b632", 2);
    };
    if (up) blade();
    g.drawImage(im, x - 7, y - 16 + bob);
    if (!up) blade();
  }

  private drawEnemy(game: Game, e: Enemy) {
    const g = this.g;
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const wind = e.state === "windup";
    const flash = e.flash > 0 || (wind && e.t < 0.2 && Math.floor(e.t * 30) % 2 === 0);
    const im = this.frame((flash ? this.art.flash : this.art.chars)[e.kind], e.dir, e.moving, e.walk);
    const bob = e.moving && Math.floor(e.walk) % 2 === 0 ? 1 : 0;
    const shake = wind && e.kind !== "archer" ? Math.round(Math.sin(game.time * 60)) : 0;
    this.shadow(x, y, e.kind === "fighter" || e.kind === "champion" ? 7 : 6);
    const up = Math.sin(e.dir) < -0.5;
    const arm = () => {
      const armed = wind || e.state === "strike";
      const a = armed ? e.aim : e.dir;
      const off = e.state === "strike" ? 8 : wind ? -5 : 0;
      const hx = x - Math.sin(a) * 4;
      const hy = y - 5 + Math.cos(a) * 3;
      if (e.kind === "guard") {
        weapon(g, hx, hy, a, -6 + off, 12 + off, "#a8703d", 1);
        weapon(g, hx, hy, a, 11 + off, 16 + off, "#eef5f3", 2);
      } else if (e.kind === "archer") {
        weapon(g, x, y - 5, a, 3, 10, "#a8703d", 1);
        const bx = x + Math.cos(a) * 8;
        const by = y - 5 + Math.sin(a) * 8;
        const sx = -Math.sin(a) * 5;
        const sy = Math.cos(a) * 5;
        line(g, bx + sx - Math.cos(a) * 2, by + sy - Math.sin(a) * 2, bx, by, INK, 2);
        line(g, bx - sx - Math.cos(a) * 2, by - sy - Math.sin(a) * 2, bx, by, INK, 2);
        if (wind) {
          // Dotted aim line.
          g.fillStyle = "#e8472f";
          for (let d = 14; d < 120; d += 5) {
            const px = x + Math.cos(a) * d;
            const py = y - 5 + Math.sin(a) * d;
            const t = game.tile(Math.floor(px / T), Math.floor(py / T));
            if (t === WALL || t === CRACKED || t === CRATE) break;
            g.fillRect(Math.round(px), Math.round(py), 2, 2);
          }
        }
      } else {
        const big = e.kind === "champion";
        const sweep = e.state === "strike" ? 0 : wind ? -1.9 : -0.9;
        const L = big ? 21 : 17;
        weapon(g, hx, hy, a + sweep, 2, L + (e.state === "strike" ? 3 : 0), big ? "#ffcf5c" : "#cfdadd", big ? 3 : 2);
        weapon(g, hx, hy, a + sweep, 0, 5, "#7b4a2a", 1);
      }
    };
    if (up) arm();
    g.drawImage(im, x - 7 + shake, y - 16 + bob);
    if (!up) arm();
  }

  private drawMarks(e: Enemy) {
    const g = this.g;
    const x = Math.round(e.x);
    const y = Math.round(e.y) - 27;
    if (e.mark > 0) {
      drawText(g, "!", x, y - 5 + Math.round(Math.max(0, e.mark - 0.65) * 20), "#ff6a3c", 2);
      return;
    }
    const calm = e.state === "patrol" || e.state === "search";
    if (calm && e.detect > 0.04) {
      g.fillStyle = INK;
      g.fillRect(x - 7, y + 4, 14, 4);
      g.fillStyle = "#ffd75e";
      g.fillRect(x - 6, y + 5, Math.round(12 * Math.min(1, e.detect)), 2);
    } else if (e.state === "search") drawText(g, "?", x, y, "#ffd75e", 2);
    else if (e.hp < e.maxHp) {
      g.fillStyle = INK;
      g.fillRect(x - 8, y + 5, 16, 4);
      g.fillStyle = "#e8472f";
      g.fillRect(x - 7, y + 6, Math.max(1, Math.round((14 * e.hp) / e.maxHp)), 2);
    }
  }

  private drawBlast(x: number, y: number, r: number, f: number) {
    const g = this.g;
    const ring = (rad: number, color: string) => {
      g.fillStyle = color;
      for (let j = -rad; j <= rad; j += 2) {
        const half = Math.floor(Math.sqrt(rad * rad - j * j) / 2) * 2;
        g.fillRect(Math.round(x - half), Math.round(y + j), half * 2, 2);
      }
    };
    const R = Math.round((r * Math.min(1, 0.45 + f * 1.4)) / 2) * 2;
    if (f < 0.25) ring(R, "#fff4d2");
    else if (f < 0.55) {
      ring(R, "#e8632f");
      ring(Math.round((R * 0.7) / 2) * 2, "#ffd75e");
    } else {
      g.fillStyle = this.pattern("rgba(74,58,58,0.85)");
      g.beginPath();
      g.arc(x, y, R, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Edge-of-screen pointer to the nearest gem, or the hatch once it opens. */
  private drawCompass(game: Game, vw: number, vh: number) {
    const g = this.g;
    const p = game.p;
    let tx = game.level.exit.x;
    let ty = game.level.exit.y;
    let im: HTMLCanvasElement | null = null;
    if (!game.exitOpen) {
      let best = Infinity;
      for (const q of game.pickups) {
        if (q.type !== "gem") continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < best) {
          best = d;
          tx = q.x;
          ty = q.y;
          im = this.art.gems[q.hue];
        }
      }
      if (!im) return;
    }
    const sx = tx - this.camX;
    const sy = ty - this.camY;
    const top = this.insetTop + 12;
    const bot = vh - this.insetBottom - 14;
    const left = this.insetLeft + 16;
    const right = vw - this.insetRight - 16;
    if (sx > left - 10 && sx < right + 10 && sy > top - 6 && sy < bot + 8) return;
    const x = Math.max(left, Math.min(right, sx));
    const y = Math.max(top, Math.min(bot, sy));
    const a = Math.atan2(sy - y, sx - x);
    const push = Math.floor(game.time * 3) % 2;
    const ax = x + Math.cos(a) * (9 + push);
    const ay = y + Math.sin(a) * (9 + push);
    const c = game.exitOpen ? "#f2b632" : "#fff4d2";
    for (const o of [2.5, -2.5]) line(g, ax, ay, ax + Math.cos(a + o) * 6, ay + Math.sin(a + o) * 6, INK, 4);
    for (const o of [2.5, -2.5]) line(g, ax, ay, ax + Math.cos(a + o) * 6, ay + Math.sin(a + o) * 6, c, 2);
    if (im) g.drawImage(im, Math.round(x - 5), Math.round(y - 4));
    else {
      g.fillStyle = INK;
      g.fillRect(Math.round(x - 5), Math.round(y - 5), 10, 10);
      g.fillStyle = "#f2b632";
      g.fillRect(Math.round(x - 4), Math.round(y - 4), 8, 8);
      g.fillStyle = "#5a3b18";
      g.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
    }
  }
}
