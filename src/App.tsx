import { useCallback, useEffect, useRef, useState } from "react";
import { Joystick, SkillBar } from "./components/Controls";
import { Hud } from "./components/Hud";
import { ClearScreen, OverScreen, PauseScreen, ShopScreen, TitleScreen } from "./components/Screens";
import { synth } from "./game/audio";
import { Game, type Skill, type Snapshot, type UpgradeId } from "./game/engine";
import { Renderer } from "./game/render";

const STEP = 1 / 60;

const MOVE_KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
};
const SKILL_KEYS: Record<string, Skill> = {
  KeyQ: 0, KeyW: 1, KeyE: 2, KeyS: 3, KeyZ: 0, KeyX: 1, KeyC: 2, KeyV: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
};

const same = (a: Snapshot, b: Snapshot) => (Object.keys(a) as (keyof Snapshot)[]).every((k) =>
  k === "skillRanks" ? a.skillRanks.every((rank, i) => rank === b.skillRanks[i]) : a[k] === b[k],
);

export default function App() {
  const [game] = useState(() => new Game((n) => synth.play(n)));
  const [snap, setSnap] = useState<Snapshot>(() => game.snapshot());
  const [touch, setTouch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [muted, setMuted] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const covers = useRef<(HTMLSpanElement | null)[]>([]);
  const touchRef = useRef(touch);
  const clearedAt = useRef(0);
  touchRef.current = touch;

  const start = useCallback(() => {
    synth.unlock();
    game.start();
  }, [game]);
  const pick = useCallback(
    (id: UpgradeId) => {
      synth.play("click");
      game.takeUpgrade(id);
    },
    [game],
  );
  const buyElixir = useCallback((skill: Skill) => {
    synth.play(game.buyElixir(skill) ? "pickup" : "empty");
  }, [game]);
  const openShop = useCallback(() => game.openShop(), [game]);
  const closeShop = useCallback(() => game.closeShop(), [game]);
  const toggleMute = useCallback(() => {
    synth.setMuted(!synth.muted);
    setMuted(synth.muted);
  }, []);

  // Frame loop: fixed simulation step, one draw per display frame.
  useEffect(() => {
    const el = canvas.current!;
    const renderer = new Renderer(el);
    renderer.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ratio = 1;
    const resize = () => {
      ratio = renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let shown: Snapshot | null = null;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      while (acc >= STEP) {
        game.update(STEP);
        acc -= STEP;
      }
      const tall = window.innerHeight > window.innerWidth;
      const inPlay = game.phase !== "title";
      renderer.insetTop = Math.round((inPlay ? (tall ? 92 : 74) : 0) / ratio);
      // Phones held sideways: keep the hunter out from under the thumbs.
      const sides = inPlay && touchRef.current && !tall;
      renderer.insetLeft = Math.round((sides ? 140 : 0) / ratio);
      renderer.insetRight = Math.round((sides ? 180 : 0) / ratio);
      renderer.insetBottom = Math.round((inPlay ? (touchRef.current ? (tall ? 180 : 0) : 78) : window.innerHeight * 0.4) / ratio);
      renderer.draw(game, dt);
      if (game.phase === "playing") synth.music(game.hunted);

      for (let i = 0; i < 4; i++) {
        const c = covers.current[i];
        if (c) c.style.transform = `scaleY(${game.cdMax[i] ? game.cd[i] / game.cdMax[i] : 0})`;
      }
      const next = game.snapshot();
      if (!shown || !same(shown, next)) {
        if (next.phase === "cleared" && shown?.phase !== "cleared") clearedAt.current = now;
        shown = next;
        setSnap(next);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [game]);

  // Keyboard.
  useEffect(() => {
    const keys = new Set<string>();
    const steer = () => {
      let x = 0;
      let y = 0;
      for (const k of keys) {
        x += MOVE_KEYS[k][0];
        y += MOVE_KEYS[k][1];
      }
      game.move = { x: Math.sign(x), y: Math.sign(y) };
    };
    const release = () => {
      keys.clear();
      game.move = { x: 0, y: 0 };
      game.held = [false, false, false, false];
    };
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space" && game.phase === "playing") e.preventDefault();
      synth.unlock();
      if (e.code === "KeyM" && !e.repeat) return toggleMute();
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (game.phase === "playing") {
          release();
          game.pause();
        } else game.resume();
        return;
      }
      if (game.phase === "cleared") {
        const i = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
        // Short grace period so a skill key pressed at the hatch does not choose for you.
        if (i >= 0 && !e.repeat && game.offers[i] && performance.now() - clearedAt.current > 500) pick(game.offers[i].id);
      }
      if (e.code in MOVE_KEYS) {
        keys.add(e.code);
        steer();
        if (game.phase === "playing") {
          e.preventDefault();
          setTouch(false);
        }
      }
      if (e.code in SKILL_KEYS && game.phase === "playing") {
        e.preventDefault();
        const s = SKILL_KEYS[e.code];
        game.held[s] = true;
        if (!e.repeat) game.press(s);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (keys.delete(e.code)) steer();
      if (e.code in SKILL_KEYS) game.held[SKILL_KEYS[e.code]] = false;
    };
    const away = () => {
      release();
      game.pause();
    };
    const hidden = () => document.hidden && away();
    const pointer = (e: PointerEvent) => {
      synth.unlock();
      if (e.pointerType === "touch") setTouch(true);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    window.addEventListener("pointerdown", pointer);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away);
      window.removeEventListener("pointerdown", pointer);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [game, pick, toggleMute]);

  const inLevel = snap.phase === "playing" || snap.phase === "paused";

  return (
    <main className="fixed inset-0 overflow-hidden bg-ink font-pixel text-bone">
      <canvas ref={canvas} className="game-surface absolute left-0 top-0 block max-w-none" aria-label="Magpie game view" role="img" />
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {snap.phase === "playing" && `Level ${snap.level}, ${snap.place}. Health ${snap.hp} of ${snap.maxHp}. Gems ${snap.gems} of ${snap.gemsTotal}. ${snap.exitOpen ? "Exit open." : "Collect every gem to open the exit."} ${snap.hunted ? "Enemies are hunting you." : "Not currently hunted."} ${snap.lesson}`}
        {snap.phase === "paused" && "Game paused."}
        {snap.phase === "shop" && `Shop. You have ${snap.gold} gold. Elixir of Mastery upgrades skills.`}
        {snap.phase === "cleared" && `Level ${snap.level} cleared. Choose an upgrade to continue.`}
        {snap.phase === "over" && `Game over. Score ${snap.score}.`}
      </div>

      {inLevel && (
        <>
          {touch && <Joystick game={game} />}
          <SkillBar game={game} daggers={snap.daggers} bombs={snap.bombs} touch={touch} covers={covers} />
          <Hud s={snap} muted={muted} onMute={toggleMute} onPause={() => game.pause()} />
          <div
            key={snap.level}
            className="level-banner hud-text pointer-events-none absolute inset-x-0 top-28 text-center short:top-20"
            aria-hidden="true"
          >
            <div className="text-7xl leading-12 text-gold">Level {snap.level}</div>
            <div className="mt-2 text-3xl leading-7">{snap.place}</div>
          </div>
        </>
      )}

      {snap.phase === "title" && <TitleScreen best={snap.best} gold={snap.gold} touch={touch} onPlay={start} onShop={openShop} />}
      {snap.phase === "paused" && <PauseScreen touch={touch} gold={snap.gold} onResume={() => game.resume()} onQuit={() => game.quit()} onShop={openShop} />}
      {snap.phase === "shop" && <ShopScreen s={snap} onBuy={buyElixir} onBack={closeShop} />}
      {snap.phase === "cleared" && <ClearScreen s={snap} touch={touch} onPick={pick} onElixir={buyElixir} />}
      {snap.phase === "over" && <OverScreen s={snap} onRetry={start} onQuit={() => game.quit()} />}
    </main>
  );
}
