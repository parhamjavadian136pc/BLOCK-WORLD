import { useEffect, useState } from "react";
import { INV_SIZE, ITEMS, RECIPES } from "../game/data";
import type { Game, Snapshot } from "../game/engine";
import { ItemIcon } from "./Pixel";
import { Slot } from "./Hud";

export function Inventory({ game, snap, refresh }: { game: Game; snap: Snapshot; refresh: () => void }) {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const f = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", f);
    return () => window.removeEventListener("mousemove", f);
  }, []);

  const counts: Record<number, number> = {};
  snap.inv.forEach((s) => {
    if (s) counts[s.id] = (counts[s.id] || 0) + s.n;
  });

  const click = (i: number, e: React.MouseEvent, right: boolean) => {
    if (e.shiftKey && !right) game.quickMove(i);
    else game.clickSlot(i, right);
    refresh();
  };

  const hovered = hover !== null ? snap.inv[hover] : null;
  const mainIdx = Array.from({ length: INV_SIZE - 9 }, (_, i) => i + 9);

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-2" onContextMenu={(e) => e.preventDefault()}>
      <div className="panel flex max-h-[96vh] max-w-[98vw] flex-col gap-4 overflow-auto p-4 md:flex-row">
        <div>
          <h2 className="panel-title mb-2">Inventory</h2>
          <div className="grid grid-cols-9 gap-1">
            {mainIdx.map((i) => (
              <Slot key={i} slot={snap.inv[i]} onClick={(e) => click(i, e, false)} onContext={(e) => click(i, e, true)} onHover={(h) => setHover(h ? i : null)} />
            ))}
          </div>
          <div className="my-2 h-1 rounded bg-black/30" />
          <div className="grid grid-cols-9 gap-1">
            {snap.inv.slice(0, 9).map((s, i) => (
              <Slot key={i} slot={s} index={i} selected={i === snap.sel} onClick={(e) => click(i, e, false)} onContext={(e) => click(i, e, true)} onHover={(h) => setHover(h ? i : null)} />
            ))}
          </div>
          <div className="mt-3 h-12 text-sm text-slate-100">
            {hovered ? (
              <>
                <div className="font-bold text-amber-200">{ITEMS[hovered.id].name}</div>
                <div className="text-slate-300">{ITEMS[hovered.id].desc}</div>
              </>
            ) : (
              <div className="text-slate-400">Click to pick up / swap · Right-click splits stacks · Shift-click moves to hotbar · Hotbar = bottom row (keys 1–9)</div>
            )}
          </div>
        </div>

        <div className="w-full md:w-[330px]">
          <h2 className="panel-title mb-2">Crafting</h2>
          <div className="craft-list flex max-h-[420px] flex-col gap-1 overflow-y-auto pr-1">
            {RECIPES.map((r, i) => {
              const ok = r.ins.every(([id, n]) => (counts[id] || 0) >= n);
              return (
                <button
                  key={i}
                  disabled={!ok}
                  className={"recipe " + (ok ? "recipe-ok" : "recipe-no")}
                  onClick={() => {
                    game.craft(i);
                    refresh();
                  }}
                  title={ITEMS[r.out].desc}
                >
                  <div className="slot-mini">
                    <ItemIcon id={r.out} size={32} />
                    {r.n > 1 && <span className="slot-count">{r.n}</span>}
                  </div>
                  <div className="flex-1 text-left">
                    <div className="text-sm font-bold text-white">{ITEMS[r.out].name}</div>
                    <div className="flex flex-wrap gap-x-2 text-xs">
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
