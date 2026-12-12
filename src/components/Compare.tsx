"use client";
import { useRef, useState } from "react";
import { useFileUrl } from "@/lib/hooks";
import type { Photo } from "@/lib/types";

/** Drag-to-compare slider: before on the left, after on the right. */
export function CompareSlider({ before, after }: { before: Photo; after: Photo }) {
  const b = useFileUrl(before.fileId);
  const a = useFileUrl(after.fileId);
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div ref={box} className="relative aspect-[4/3] w-full touch-none select-none overflow-hidden rounded-[22px] bg-fill"
      onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); move(e.clientX); }}
      onPointerMove={(e) => e.buttons && move(e.clientX)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {a && <img src={a} alt="After" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {b && <img src={b} alt="Before" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} draggable={false} />}
      <div className="absolute bottom-0 top-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }}>
        <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm font-bold text-ink shadow-lg">⇆</div>
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">BEFORE</span>
      <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">AFTER</span>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Compare position" className="sr-only" />
    </div>
  );
}
