import { useEffect, useState, type MouseEvent } from "react";
import { ITEMS } from "../game/data";
import type { Settings, Snapshot } from "../game/engine";
import { Bubble, Drumstick, Heart, ItemIcon } from "./Pixel";
import { getQuestProgress, QUESTS } from "../game/quests";

export function Slot({
  slot,
  selected,
  onClick,
  onContext,
  size = 48,
  index,
  onHover,
}: {
  slot: { id: number; n: number } | null;
  selected?: boolean;
  onClick?: (e: MouseEvent) => void;
  onContext?: (e: React.MouseEvent) => void;
  size?: number;
  index?: number;
  onHover?: (h: boolean) => void;
}) {
  return (
    <div
      className={"slot" + (selected ? " slot-sel" : "")}
      style={{ width: size, height: size, touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContext?.(e);
      }}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
    >
      {index !== undefined && <span className="slot-key">{index + 1}</span>}
      {slot && (
        <>
          <ItemIcon id={slot.id} size={size - 16} />
          {slot.n > 1 && <span className="slot-count">{slot.n}</span>}
        </>
      )}
    </div>
  );
}

export function Hud({
  snap,
  settings,
  onSelectSlot,
  onOpenInventory,
  onPause,
  onOpenAdmin,
  onZoomChange,
}: {
  snap: Snapshot;
  settings: Settings;
  onSelectSlot: (index: number) => void;
  onOpenInventory: () => void;
  onPause: () => void;
  onOpenAdmin: () => void;
  onZoomChange: (direction: "in" | "out") => void;
}) {
  const [showName, setShowName] = useState(false);
  const [compactLayout, setCompactLayout] = useState(false);
  useEffect(() => {
    const updateLayout = () => setCompactLayout(window.innerWidth <= 900);
    updateLayout();
    window.addEventListener("resize", updateLayout);
    return () => window.removeEventListener("resize", updateLayout);
  }, []);
  const selItem = snap.inv[snap.sel];
  useEffect(() => {
    setShowName(true);
    const t = setTimeout(() => setShowName(false), 1600);
    return () => clearTimeout(t);
  }, [snap.sel, selItem?.id]);

  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => {
    if (!snap.toast) return;
    setToast({ text: snap.toast, key: snap.toastKey });
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [snap.toastKey, snap.toast]);

  const hearts = Array.from({ length: 10 }, (_, i) => Math.max(0, Math.min(2, snap.health - i * 2)));
  const food = Array.from({ length: 10 }, (_, i) => Math.max(0, Math.min(2, snap.hunger - i * 2)));
  const low = snap.health <= 6;
  const bubbles = snap.underwater || snap.breath < 10 ? Math.ceil(snap.breath) : 0;
  const night = snap.daylight < 0.4;
  const isDusk = snap.daylight >= 0.4 && snap.daylight < 0.85;

  const { index: questIndex, quest, progress: questProgress, percent: questPercent } = getQuestProgress(snap.stats);

  return (
    <div className="pointer-events-none fixed inset-0 select-none">
      {/* info */}
      <div className="hud-panel absolute left-3 top-3 px-3 py-2 text-sm leading-5">
        <div className="font-bold tracking-wider text-amber-200">
          {night ? "☾" : isDusk ? "◐" : "☼"} DAY {snap.day} · {snap.clock}
        </div>
        <div className="text-slate-200">{snap.altitude >= 0 ? `Altitude +${snap.altitude}` : `Depth ${-snap.altitude}`}</div>
        {settings.showFps && <div className="text-emerald-300">{snap.fps} FPS</div>}
        {snap.isAdmin && <div className="mt-1 font-black text-emerald-300">★ ADMIN</div>}
      </div>
      <div className="hud-panel absolute right-3 top-3 w-44 max-w-[42vw] px-3 py-2 text-xs leading-5 text-slate-200">
        <div>Mined: {snap.stats.mined}</div>
        <div>Slain: {snap.stats.kills}</div>
        <div className="mt-2 border-t border-white/20 pt-2">
          {quest ? (
            <>
              <div className="flex items-center justify-between gap-2 font-bold text-amber-200">
                <span>QUEST {questIndex + 1}/{QUESTS.length}</span>
                <span>{questProgress}/{quest.goal}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded bg-black/50">
                <div className="h-full rounded bg-emerald-400 transition-all duration-200" style={{ width: `${questPercent}%` }} />
              </div>
              <div className="mt-1 font-bold text-white">{quest.title}</div>
              <div className="text-slate-300">{quest.objective}</div>
            </>
          ) : (
            <div className="font-bold text-emerald-300">ALL MISSIONS COMPLETE!</div>
          )}
        </div>
        <div className="mt-1 text-[10px] leading-4 text-slate-400">Touch: tap a block to aim</div>
      </div>

      {toast && (
        <div key={toast.key} className="toast absolute left-1/2 top-16 max-w-[90vw] -translate-x-1/2 px-4 py-2 text-center text-sm font-bold text-white">
          {toast.text}
        </div>
      )}

      <div className="mobile-zoom-controls pointer-events-auto absolute left-3 top-24 flex flex-col gap-1">
        <button className="mc-btn px-3 py-1 text-lg" style={{ minWidth: 42, minHeight: 38, touchAction: "manipulation" }} onClick={() => onZoomChange("in")} aria-label="Zoom in">＋</button>
        <button className="mc-btn px-3 py-1 text-lg" style={{ minWidth: 42, minHeight: 38, touchAction: "manipulation" }} onClick={() => onZoomChange("out")} aria-label="Zoom out">−</button>
      </div>

      <div className="pointer-events-auto absolute right-3 top-32 flex gap-2">
        <button className="mc-btn mc-green px-3 py-2 text-xs" style={{ minHeight: 44, touchAction: "manipulation" }} onClick={onOpenInventory}>کوله‌پشتی</button>
        <button className="mc-btn px-3 py-2 text-xs" style={{ minHeight: 44, touchAction: "manipulation" }} onClick={onPause}>مکث</button>
        <button className="mc-btn px-3 py-2 text-xs" style={{ minHeight: 44, touchAction: "manipulation" }} onClick={onOpenAdmin}>کد</button>
      </div>

      {/* bottom bar */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
        <div className={"mb-1 h-5 text-sm font-bold text-white transition-opacity duration-500 " + (showName && selItem ? "opacity-100" : "opacity-0")} style={{ textShadow: "2px 2px 0 #000" }}>
          {selItem ? ITEMS[selItem.id].name : ""}
        </div>
        <div className="flex w-full items-end justify-between px-1">
          <div className="flex gap-[2px]">
            {hearts.map((v, i) => (
              <div key={i} style={{ transform: low ? `translateY(${((snap.hurt * 10 + i) % 2) * 2}px)` : undefined }}>
                <Heart value={v} />
              </div>
            ))}
          </div>
          <div className="flex flex-row-reverse gap-[2px]">
            {food.map((v, i) => (
              <Drumstick key={i} value={v} />
            ))}
          </div>
        </div>
        <div className="flex h-5 items-center justify-end gap-[2px] self-end">
          {Array.from({ length: bubbles }, (_, i) => (
            <Bubble key={i} />
          ))}
        </div>
        <div className={"hotbar pointer-events-auto flex gap-1 p-1" + (compactLayout ? " mobile-hotbar" : "")} style={compactLayout ? { transform: "translateX(-35px)" } : undefined}>
          {snap.inv.slice(0, 9).map((s, i) => (
            <Slot key={i} slot={s} selected={i === snap.sel} index={i} size={compactLayout ? 32 : 48} onClick={() => onSelectSlot(i)} />
          ))}
        </div>
      </div>
    </div>
  );
}
