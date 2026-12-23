import type { Snapshot } from "../game/engine";
import { cn } from "../utils/cn";
import { PixelIcon } from "./PixelIcon";

export function Hud({
  s, muted, onMute, onPause,
}: {
  s: Snapshot;
  muted: boolean;
  onMute: () => void;
  onPause: () => void;
}) {
  return (
    <div className="hud-text pointer-events-none absolute inset-x-0 top-0 pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pt-[max(10px,env(safe-area-inset-top))]">
      <div className="flex items-start justify-between gap-3">
        <div className="px-box min-w-0 bg-ink/80 px-2 py-1.5 [--edge:transparent]">
          <div className="flex flex-wrap gap-1" role="img" aria-label={`${s.hp} of ${s.maxHp} hearts`}>
            {Array.from({ length: s.maxHp }, (_, i) => (
              <PixelIcon key={i} name={i < s.hp ? "heart" : "heartEmpty"} />
            ))}
          </div>
          <div className="mt-1.5 flex items-center gap-4 text-2xl leading-6 tabular-nums">
            <span className="flex items-center gap-1.5" aria-label={`${s.gems} of ${s.gemsTotal} gems`}>
              <PixelIcon name="gem" />
              {s.gems}/{s.gemsTotal}
            </span>
            <span className="flex items-center gap-1.5" aria-label={`${s.gold} gold`}>
              <PixelIcon name="coin" />
              {s.gold}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-1">
          <div className="px-box bg-ink/80 px-2 py-1 text-right [--edge:transparent]">
            <div className="text-4xl leading-7 tabular-nums">
              {s.mult > 1 && <span className="mr-2 text-2xl text-gold">x{s.mult}</span>}
              {s.score.toLocaleString("en-US")}
            </div>
            <div className={cn("mt-1 text-xl leading-6", s.hunted ? "text-[#ff8a6b]" : "text-bone")}>
              {s.hunted ? "Hunted!" : `Level ${s.level}`}
            </div>
          </div>
          <div className="pointer-events-auto flex flex-col sm:flex-row">
            <button type="button" onClick={onPause} aria-label="Pause" className="grid h-10 w-10 place-items-center rounded-lg border-2 border-[#527366] bg-panel shadow-md transition hover:border-gold hover:bg-raise active:scale-95">
              <span className="flex gap-1" aria-hidden="true">
                <i className="h-4 w-1.5 bg-bone" />
                <i className="h-4 w-1.5 bg-bone" />
              </span>
            </button>
            <button
              type="button"
              onClick={onMute}
              aria-label={muted ? "Turn sound on" : "Turn sound off"}
              className="grid h-10 w-10 place-items-center rounded-lg border-2 border-[#527366] bg-panel shadow-md transition hover:border-gold hover:bg-raise active:scale-95"
            >
              <svg viewBox="0 0 12 12" className="h-6 w-6" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="#f6f1dd" d="M1 4h2v4H1zM3 3h1v6H3zM4 2h1v8H4z" />
                {muted ? (
                  <path fill="#ff8a6b" d="M7 4h1v1H7zM8 5h1v1H8zM9 6h1v1H9zM10 7h1v1h-1zM10 4h1v1h-1zM9 5h1v1H9zM8 6h1v1H8zM7 7h1v1H7z" />
                ) : (
                  <path fill="#f6f1dd" d="M7 4h1v4H7zM9 2h1v1H9zM10 3h1v6h-1zM9 9h1v1H9z" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div aria-live="polite" className="mt-3 flex justify-center">
        {s.hint && (
          <p key={s.hint} className="px-box drop-in max-w-md bg-ink px-3 py-1 text-center text-2xl leading-6 [text-shadow:none]">
            {s.hint}
          </p>
        )}
      </div>
      {s.lesson && (
        <div className="pointer-events-none mx-auto mt-2 max-w-md border-2 border-gold bg-ink/90 px-3 py-2 text-center text-xl leading-5 text-bone sm:text-2xl sm:leading-6">
          <span className="block text-gold">Practice vault</span>
          {s.lesson}
        </div>
      )}
    </div>
  );
}
