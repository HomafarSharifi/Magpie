import { useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Game, Skill } from "../game/engine";
import type { IconName } from "../game/sprites";
import { cn } from "../utils/cn";
import { PixelIcon } from "./PixelIcon";

export const SKILLS: { icon: IconName; name: string; key: string; use: string }[] = [
  { icon: "knife", name: "Knife", key: "Q", use: "Fast. One-hit takedown from close behind" },
  { icon: "sword", name: "Sword", key: "W", use: "Wide swing. Sends bolts back" },
  { icon: "dagger", name: "Dagger", key: "E", use: "Throw it, then pick it up again" },
  { icon: "bomb", name: "Bomb", key: "S", use: "Clears crowds and cracked walls" },
];

const RADIUS = 46;

/** Floating thumb-stick: it recentres wherever the thumb lands. */
export function Joystick({ game }: { game: Game }) {
  const zone = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [stick, setStick] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null);

  const place = (e: PointerEvent) => {
    let dx = e.clientX - origin.current.x;
    let dy = e.clientY - origin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx = (dx / d) * RADIUS;
      dy = (dy / d) * RADIUS;
    }
    const box = zone.current!.getBoundingClientRect();
    setStick({ ox: origin.current.x - box.left, oy: origin.current.y - box.top, x: dx, y: dy });
    const m = Math.hypot(dx, dy) / RADIUS;
    // Small dead zone, then full speed from two thirds out.
    const k = m < 0.18 ? 0 : Math.min(1, m / 0.66) / (m || 1);
    game.move = { x: (dx / RADIUS) * k, y: (dy / RADIUS) * k };
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id.current) return;
    id.current = null;
    game.move = { x: 0, y: 0 };
    setStick(null);
  };

  return (
    <div
      ref={zone}
      className="game-surface pointer-events-auto absolute bottom-0 left-0 h-[62%] w-1/2"
      onPointerDown={(e) => {
        if (id.current !== null) return;
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = { x: e.clientX, y: e.clientY };
        place(e);
      }}
      onPointerMove={(e) => e.pointerId === id.current && place(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div
        className={cn(
          "absolute h-[104px] w-[104px] -translate-x-1/2 -translate-y-1/2 border-4 border-ink bg-ink/50",
          !stick && "bottom-[max(28px,env(safe-area-inset-bottom))] left-[84px] translate-y-0",
        )}
        style={stick ? { left: stick.ox, top: stick.oy } : undefined}
      >
        <div
          className="absolute left-1/2 top-1/2 h-11 w-11 border-4 border-ink bg-bone"
          style={{ transform: `translate(calc(-50% + ${stick?.x ?? 0}px), calc(-50% + ${stick?.y ?? 0}px))` }}
        />
      </div>
    </div>
  );
}

/** The four skills. On touch devices these are the attack buttons. */
export function SkillBar({
  game, daggers, bombs, touch, covers,
}: {
  game: Game;
  daggers: number;
  bombs: number;
  touch: boolean;
  covers: RefObject<(HTMLSpanElement | null)[]>;
}) {
  const down = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    game.held[i] = true;
    game.press(i as Skill);
  };
  const up = (i: number) => () => {
    game.held[i] = false;
  };
  return (
    <div
      className={cn(
        "game-surface pointer-events-auto absolute",
        touch
          ? "bottom-[max(16px,env(safe-area-inset-bottom))] right-[max(12px,env(safe-area-inset-right))] grid grid-cols-2 gap-1.5"
          : "bottom-4 left-1/2 flex -translate-x-1/2 gap-2",
      )}
    >
      {SKILLS.map((s, i) => {
        const ammo = i === 2 ? daggers : i === 3 ? bombs : null;
        const out = ammo === 0;
        return (
          <button
            key={s.name}
            type="button"
            tabIndex={-1}
            aria-label={ammo === null ? s.name : `${s.name}, ${ammo} left`}
            onPointerDown={down(i)}
            onPointerUp={up(i)}
            onPointerCancel={up(i)}
            onLostPointerCapture={up(i)}
            onClick={(e) => e.detail === 0 && game.press(i as Skill)}
            onContextMenu={(e) => e.preventDefault()}
            className={cn(
              "px-box px-btn relative flex items-center justify-center overflow-hidden bg-panel",
              touch ? "h-[68px] w-[68px]" : "h-16 w-[72px]",
            )}
          >
            <span
              ref={(el) => {
                covers.current[i] = el;
              }}
              className="absolute inset-0 origin-bottom bg-raise"
              style={{ transform: "scaleY(0)" }}
            />
            <PixelIcon name={s.icon} scale={3} className={cn("relative", out && "opacity-35")} />
            {!touch && <span className="absolute left-1.5 top-0 text-lg leading-6 text-sage">{s.key}</span>}
            {ammo !== null && (
              <span
                className={cn(
                  "hud-text absolute bottom-0 right-1.5 leading-6 tabular-nums",
                  touch ? "text-2xl" : "text-xl",
                  out ? "text-coral" : "text-bone",
                )}
              >
                {ammo}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
