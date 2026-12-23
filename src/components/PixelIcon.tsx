import { useEffect, useRef } from "react";
import { getArt, type IconName } from "../game/sprites";

/** Draws one of the game's own sprites, so the interface and the world share art. */
export function PixelIcon({ name, scale = 2, className }: { name: IconName; scale?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = getArt().icons[name];
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, art.width, art.height);
    g.drawImage(art, 0, 0);
  }, [art]);
  return (
    <canvas
      ref={ref}
      width={art.width}
      height={art.height}
      aria-hidden="true"
      className={className}
      style={{ width: art.width * scale, height: art.height * scale }}
    />
  );
}
