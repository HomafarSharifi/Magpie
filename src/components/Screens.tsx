import { useEffect, useRef, type ReactNode } from "react";
import type { Snapshot, UpgradeId } from "../game/engine";
import type { IconName } from "../game/sprites";
import { cn } from "../utils/cn";
import { SKILLS } from "./Controls";
import { PixelIcon } from "./PixelIcon";

const fmt = (n: number) => n.toLocaleString("en-US");

function Button({ children, onClick, primary, focus }: { children: ReactNode; onClick: () => void; primary?: boolean; focus?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-14 rounded-lg border-2 px-6 py-3 text-2xl leading-none shadow-md transition duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]",
        primary ? "border-[#ffd36b] bg-gold text-ink hover:bg-[#ffcf5c]" : "border-[#527366] bg-raise text-bone hover:border-gold hover:bg-[#37604f]",
      )}
    >
      {children}
    </button>
  );
}

function Keys({ k }: { k: string }) {
  return <kbd className="bg-bone px-1.5 font-pixel text-xl leading-6 text-ink">{k}</kbd>;
}

export function TitleScreen({ best, gold, touch, onPlay, onShop }: { best: number; gold: number; touch: boolean; onPlay: () => void; onShop: () => void }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-end overflow-y-auto">
      <div className="border-t-4 border-gold bg-ink px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 sm:px-10 sm:pt-7">
        <div className="mx-auto grid max-w-5xl items-end gap-x-14 gap-y-5 landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div>
            <h1 className="text-[5.5rem] leading-[0.72] text-gold sm:text-[8rem]">Magpie</h1>
            <p className="mt-4 max-w-sm text-2xl leading-6 text-bone">
              Learn the kit in a guided first vault, then hunt through shifting rooms for gems, upgrades, and a higher score.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Button primary focus onClick={onPlay}>Start hunting</Button>
              <Button onClick={onShop}>Shop · {fmt(gold)} gold</Button>
              {best > 0 && <span className="text-2xl text-sage tabular-nums">Best {fmt(best)}</span>}
            </div>
          </div>
          <div>
            <ul className="grid gap-x-6 gap-y-2.5">
              {SKILLS.map((s) => (
                <li key={s.name} className="grid grid-cols-[30px_1fr] items-center gap-3 text-xl leading-5 sm:text-2xl sm:leading-6">
                  <PixelIcon name={s.icon} className="justify-self-center" />
                  <span className="text-sage">
                    <b className="mr-2 font-normal text-bone">{s.name}</b>
                    {!touch && (
                      <span className="mr-2">
                        <Keys k={s.key} />
                      </span>
                    )}
                    {s.use}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xl leading-6 text-sage">
              {touch ? (
                "Left thumb moves, right thumb fights."
              ) : (
                <>
                  Move with the arrow keys. Skills: <Keys k="Q W E S" /> or <Keys k="Z X C V" />.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Overlay({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink/70 p-3" role="dialog" aria-modal="true" aria-label={label}>
      <div className="px-box drop-in w-full max-w-xl bg-panel p-5 [--edge:#0b1412] sm:p-7 short:max-w-3xl short:p-4">{children}</div>
    </div>
  );
}

export function PauseScreen({ onResume, onQuit, onShop, gold, touch }: { onResume: () => void; onQuit: () => void; onShop: () => void; gold: number; touch: boolean }) {
  return (
    <Overlay label="Paused">
      <h2 className="text-6xl leading-10 text-gold">Paused</h2>
      <ul className="mt-5 grid gap-2 text-2xl leading-6 text-sage">
        {SKILLS.map((s) => (
          <li key={s.name}>
            {!touch && <Keys k={s.key} />} <span className="text-bone">{s.name}</span> {s.use}
          </li>
        ))}
        {!touch && (
          <li>
            <Keys k="P" /> pause <Keys k="M" /> sound
          </li>
        )}
      </ul>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button primary focus onClick={onResume}>
          Resume
        </Button>
        <Button onClick={onShop}>Shop · {fmt(gold)} gold</Button>
        <Button onClick={onQuit}>Quit to title</Button>
      </div>
    </Overlay>
  );
}

export function ShopScreen({ s, onBuy, onBack }: { s: Snapshot; onBuy: (skill: 0 | 1 | 2 | 3) => void; onBack: () => void }) {
  return (
    <Overlay label="Shop">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-6xl leading-10 text-gold">Shop</h2>
          <p className="mt-2 text-2xl text-sage">Elixir of Mastery · improve one skill per dose</p>
        </div>
        <p className="text-4xl tabular-nums">{fmt(s.gold)} gold</p>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {(["Knife", "Sword", "Dagger", "Bomb"] as const).map((name, i) => {
          const rank = s.skillRanks[i];
          const cost = 35 + rank * 30;
          const disabled = rank >= 5 || s.gold < cost;
          const effect = ["Faster recovery", "+1 hit damage", "+1 throw damage", "Larger blast"][i];
          return (
            <button
              key={name}
              type="button"
              disabled={disabled}
              onClick={() => onBuy(i as 0 | 1 | 2 | 3)}
              className={cn("min-h-20 rounded-lg border-2 px-4 py-3 text-left transition duration-150", disabled ? "cursor-not-allowed border-[#354b43] bg-ink/60 opacity-50" : "border-[#527366] bg-raise hover:-translate-y-0.5 hover:border-gold hover:bg-[#37604f] active:translate-y-0")}
            >
              <span className="flex items-center justify-between gap-2 text-2xl text-bone"><b className="font-normal">{name} · rank {rank}/5</b><span className="text-xl text-gold">BUY</span></span>
              <span className="block text-xl text-sage">{effect} · {fmt(cost)} gold</span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button primary focus onClick={onBack}>Back</Button>
      </div>
    </Overlay>
  );
}

const UPGRADE_ICONS: Record<UpgradeId, IconName> = {
  heart: "heart", daggers: "dagger", bombs: "bomb", sword: "sword", knife: "knife", boots: "boot", blast: "bomb",
};

export function ClearScreen({ s, touch, onPick, onElixir }: { s: Snapshot; touch: boolean; onPick: (id: UpgradeId) => void; onElixir: (skill: 0 | 1 | 2 | 3) => void }) {
  const t = s.tally!;
  const rows: [string, string][] = [
    ["Gold taken", fmt(t.gold)],
    ["Takedowns", fmt(t.takedowns)],
    ["Time bonus", `+${fmt(t.timeBonus)}`],
    ["Stealth bonus", `+${fmt(t.unseenBonus)}`],
  ];
  return (
    <Overlay label={`Level ${s.level} cleared`}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-5xl leading-9 text-gold sm:text-6xl sm:leading-10">Level {s.level} cleared</h2>
        <p className="text-4xl leading-8 tabular-nums">{fmt(s.score)}</p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-xl leading-6 sm:text-2xl">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <dt className="text-sage">{k}</dt>
            <dd className={cn("tabular-nums", v.startsWith("+") && v !== "+0" && "text-teal")}>{v}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-4 border-2 border-gold bg-ink/60 p-3" aria-label="Vault shop">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-3xl leading-7 text-gold">Vault shop · Elixir of Mastery</h3>
          <p className="text-2xl tabular-nums">{fmt(s.gold)} gold</p>
        </div>
        <p className="mt-1 text-xl leading-5 text-sage">Buy skill ranks with gold. Gems are worth 10 gold each. Rank up to five times.</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["Knife", "Sword", "Dagger", "Bomb"] as const).map((name, i) => {
            const rank = s.skillRanks[i];
            const cost = 35 + rank * 30;
            const disabled = rank >= 5 || s.gold < cost;
            const effect = ["Faster recovery", "+1 hit damage", "+1 throw damage", "Larger blast"][i];
            return (
              <button
                key={name}
                type="button"
                disabled={disabled}
                onClick={() => onElixir(i as 0 | 1 | 2 | 3)}
                aria-label={`Buy Elixir of Mastery for ${name}, rank ${rank + 1}, costs ${cost} gold${disabled ? ", unavailable" : ""}`}
                className={cn("min-h-16 rounded-lg border-2 px-2 py-1 text-left transition duration-150", disabled ? "cursor-not-allowed border-[#354b43] bg-ink/60 opacity-50" : "border-[#527366] bg-raise hover:-translate-y-0.5 hover:border-gold hover:bg-[#37604f]")}
              >
                <b className="block text-xl font-normal text-bone">{name} · {rank}/5</b>
                <span className="block text-lg leading-5 text-sage">{effect} · {fmt(cost)}g</span>
              </button>
            );
          })}
        </div>
      </section>
      <h3 className="mt-5 short:mt-3 text-2xl leading-6">Pick one upgrade for level {s.level + 1}</h3>
      <div className="mt-2 grid gap-1.5 short:grid-cols-3">
        {s.offers.map((u, i) => (
          <button
            key={u.id}
            type="button"
            onClick={() => onPick(u.id)}
            className="grid min-h-14 grid-cols-[36px_1fr_auto] items-center gap-3 rounded-lg border-2 border-[#527366] bg-raise px-3 py-1.5 text-left transition duration-150 hover:-translate-y-0.5 hover:border-gold hover:bg-[#37604f] active:translate-y-0"
          >
            <PixelIcon name={UPGRADE_ICONS[u.id]} className="justify-self-center" />
            <span className="text-xl leading-5 text-sage sm:text-2xl sm:leading-6">
              <b className="block font-normal text-bone">{u.name}</b>
              {u.text}
            </span>
            {!touch && <Keys k={String(i + 1)} />}
          </button>
        ))}
      </div>
    </Overlay>
  );
}

export function OverScreen({ s, onRetry, onQuit }: { s: Snapshot; onRetry: () => void; onQuit: () => void }) {
  return (
    <Overlay label="Game over">
      <h2 className="text-6xl leading-10 text-[#ff8a6b]">Caught</h2>
      <p className="mt-3 text-2xl leading-6 text-sage">
        They got you on level {s.level}, in the {s.place}.
      </p>
      <p className="mt-5 text-7xl leading-12 tabular-nums">{fmt(s.score)}</p>
      <p className={cn("mt-2 text-2xl leading-6 tabular-nums", s.newBest ? "text-gold" : "text-sage")}>
        {s.newBest ? "Your best run yet" : `Best ${fmt(s.best)}`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button primary focus onClick={onRetry}>
          Try again
        </Button>
        <Button onClick={onQuit}>Quit to title</Button>
      </div>
    </Overlay>
  );
}
