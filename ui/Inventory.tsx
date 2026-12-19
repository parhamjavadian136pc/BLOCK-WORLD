import { useEffect, useState, type MouseEvent } from "react";
import { INV_SIZE, ITEMS, RECIPES, type ArmorSlot } from "../game/data";
import type { Game, Snapshot } from "../game/engine";
import { ItemIcon } from "./Pixel";
import { Slot } from "./Hud";

export function Inventory({
  game,
  snap,
  refresh,
  onClose,
}: {
  game: Game;
  snap: Snapshot;
  refresh: () => void;
  onClose: () => void;
}) {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [hover, setHover] = useState<number | null>(null);
  const slotSize = Math.max(34, Math.min(48, Math.floor((window.innerWidth - 72) / 9 - 3)));

  useEffect(() => {
    const f = (e: PointerEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", f);
    return () => window.removeEventListener("pointermove", f);
  }, []);

  const counts: Record<number, number> = {};
  snap.inv.forEach((s) => {
    if (s) counts[s.id] = (counts[s.id] || 0) + s.n;
  });

  const click = (i: number, e: MouseEvent, right: boolean) => {
    const item = snap.inv[i];
    if (!right && !e.shiftKey && item && ITEMS[item.id]?.armorSlot) game.equipArmorFromInventory(i);
    else if (e.shiftKey && !right) game.quickMove(i);
    else game.clickSlot(i, right);
    refresh();
  };

  const hovered = hover !== null ? snap.inv[hover] : null;
  const mainIdx = Array.from({ length: INV_SIZE - 9 }, (_, i) => i + 9);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden bg-black/70 p-2" onContextMenu={(e) => e.preventDefault()}>
      <div className="panel flex max-h-[94dvh] w-[96vw] max-w-[760px] flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:gap-4 lg:p-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="panel-title">Inventory</h2>
            <button
              className="mc-btn mc-danger px-3 py-2 text-xs"
              style={{ minHeight: 42, touchAction: "manipulation" }}
              onClick={onClose}
            >
              بستن ✕
            </button>
          </div>

          <div className="mb-3 rounded border border-white/15 bg-black/20 p-2">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-200">ARMOR · زره</div>
            <div className="flex flex-wrap gap-2">
              {([["head", "کلاه"], ["chest", "سینه"], ["legs", "پا"], ["feet", "کفش"]] as [ArmorSlot, string][]).map(([slot, label]) => (
                <div key={slot} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-slate-300">{label}</span>
                  <Slot size={slotSize} slot={snap.armor[slot]} onClick={() => { game.unequipArmor(slot); refresh(); }} />
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-slate-400">برای پوشیدن زره، روی آیتم زره در کوله‌پشتی بزن؛ برای درآوردن، روی خانهٔ زره بزن.</p>
          </div>

          <div className="grid grid-cols-9 gap-1">
            {mainIdx.map((i) => (
              <Slot
                key={i}
                size={slotSize}
                slot={snap.inv[i]}
                onClick={(e) => click(i, e, false)}
                onContext={(e) => click(i, e, true)}
                onHover={(h) => setHover(h ? i : null)}
              />
            ))}
          </div>

          <div className="my-2 h-1 rounded bg-black/30" />

          <div className="grid grid-cols-9 gap-1">
            {snap.inv.slice(0, 9).map((s, i) => (
              <Slot
                key={i}
                size={slotSize}
                slot={s}
                index={i}
                selected={i === snap.sel}
                onClick={(e) => click(i, e, false)}
                onContext={(e) => click(i, e, true)}
                onHover={(h) => setHover(h ? i : null)}
              />
            ))}
          </div>

          <div className="mt-2 min-h-9 text-xs leading-5 text-slate-100">
            {hovered ? (
              <>
                <div className="font-bold text-amber-200">{ITEMS[hovered.id].name}</div>
                <div className="text-slate-300">{ITEMS[hovered.id].desc}</div>
              </>
            ) : (
              <div className="text-slate-300">برای جابه‌جایی آیتم‌ها روی خانه‌ها بزن. آیتم زره را لمس کن تا بپوشی؛ برای انتقال سریع در کامپیوتر Shift را نگه دار.</div>
            )}
          </div>
        </div>

        <div className="w-full min-w-0 lg:w-[300px] lg:shrink-0">
          <h2 className="panel-title mb-2">Crafting Table · میز ساخت ۳×۳</h2>
          <p className="mb-2 text-[10px] text-slate-300">چیدمان مواد را مثل جدول ساخت ماینکرفت ببین و روی دستور روشن بزن.</p>
          <div className="craft-list flex max-h-[36dvh] flex-col gap-2 overflow-y-auto pr-1 lg:max-h-[500px]">
            {RECIPES.map((r, i) => {
              const ok = r.ins.every(([id, n]) => (counts[id] || 0) >= n);
              return (
                <button
                  key={i}
                  disabled={!ok}
                  className={"recipe " + (ok ? "recipe-ok" : "recipe-no")}
                  style={{ minHeight: 82, width: "100%", touchAction: "manipulation", padding: 6 }}
                  onClick={() => { game.craft(i); refresh(); }}
                  title={ITEMS[r.out].desc}
                >
                  <div className="grid shrink-0 grid-cols-3 gap-[2px] rounded bg-black/70 p-[3px]" style={{ width: 66, height: 66 }}>
                    {r.pattern.map((id, cell) => (
                      <div key={cell} className="flex items-center justify-center rounded-sm border border-white/10 bg-[#55596a]" style={{ width: 19, height: 19 }}>
                        {id !== null && <ItemIcon id={id} size={17} />}
                      </div>
                    ))}
                  </div>
                  <span className="shrink-0 text-lg font-black text-amber-200">➜</span>
                  <div className="slot-mini shrink-0">
                    <ItemIcon id={r.out} size={32} />
                    {r.n > 1 && <span className="slot-count">{r.n}</span>}
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="text-xs font-bold text-white">{ITEMS[r.out].name}</div>
                    <div className="mt-1 flex flex-col gap-0.5 text-[10px] leading-4">
                      {r.ins.map(([id, n]) => (
                        <span key={id} className={(counts[id] || 0) >= n ? "text-emerald-300" : "text-red-300"}>
                          {n}× {ITEMS[id].name} ({counts[id] || 0})
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {snap.cursor && (
        <div className="pointer-events-none fixed z-50" style={{ left: pos.x - 16, top: pos.y - 16 }}>
          <ItemIcon id={snap.cursor.id} size={36} />
          {snap.cursor.n > 1 && <span className="slot-count">{snap.cursor.n}</span>}
        </div>
      )}
    </div>
  );
}
