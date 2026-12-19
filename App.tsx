import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { DEFAULT_SETTINGS, Game, type Settings, type Snapshot } from "./game/engine";
import { Hud } from "./ui/Hud";
import { Inventory } from "./ui/Inventory";
import { AdminCodePanel, ConfirmReset, GameOver, MainMenu, PauseMenu, SettingsPanel, Victory } from "./ui/Menus";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const uiRef = useRef({ showSettings: false, showAdmin: false, confirmReset: false });
  uiRef.current = { showSettings, showAdmin, confirmReset };

  useEffect(() => {
    const game = new Game(canvasRef.current!);
    gameRef.current = game;
    (window as unknown as { __game: Game }).__game = game;
    setSettings(game.settings);
    setSnap(game.snapshot());
    const iv = setInterval(() => setSnap(game.snapshot()), 90);

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.code !== "Escape") return;
      const ui = uiRef.current;
      if (e.code === "Escape") {
        e.preventDefault();
        if (ui.confirmReset) setConfirmReset(false);
        else if (ui.showAdmin) setShowAdmin(false);
        else if (ui.showSettings) setShowSettings(false);
        else if (game.mode === "play") game.pause();
        else if (game.mode === "paused") game.resume();
        else if (game.mode === "inventory") game.closeInventory();
      } else if (e.code === "KeyE" && !ui.showSettings && !ui.confirmReset) {
        game.toggleInventory();
      }
      setSnap(game.snapshot());
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(iv);
      window.removeEventListener("keydown", onKey);
      game.dispose();
    };
  }, []);

  const refresh = useCallback(() => {
    if (gameRef.current) setSnap(gameRef.current.snapshot());
  }, []);

  const game = gameRef.current;
  const changeSettings = (s: Settings) => {
    setSettings(s);
    game?.applySettings(s);
  };
  const changeZoom = (direction: "in" | "out") => {
    const levels = ["far", "normal", "close"] as const;
    const current = levels.indexOf(settings.zoom);
    const next = Math.max(0, Math.min(levels.length - 1, current + (direction === "in" ? 1 : -1)));
    changeSettings({ ...settings, zoom: levels[next] });
  };
  const doReset = () => {
    game?.resetWorld();
    setConfirmReset(false);
    setShowSettings(false);
    refresh();
  };

  const mode = snap?.mode ?? "menu";
  const inGame = mode !== "menu";
  const holdKey = (code: string, down: boolean) => {
    const g = gameRef.current;
    if (!g) return;
    if (down) g.keys.add(code);
    else g.keys.delete(code);
  };
  const updateAim = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || e.pointerType === "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    g.mouse.x = ((e.clientX - rect.left) / rect.width) * g.w;
    g.mouse.y = ((e.clientY - rect.top) / rect.height) * g.h;
    g.mouse.inside = true;
  };

  const touchAction = (button: "left" | "right", down: boolean) => {
    const g = gameRef.current;
    if (!g || mode !== "play") return;
    // Keep the last tapped world position. Tap a block to aim, then hold an action button.
    g.mouse[button] = down;
  };

  const openInventory = () => {
    gameRef.current?.toggleInventory();
    refresh();
  };
  const pauseGame = () => {
    gameRef.current?.pause();
    refresh();
  };
  const selectHotbarSlot = (index: number) => {
    const g = gameRef.current;
    if (!g || g.mode !== "play") return;
    g.sel = index;
    refresh();
  };
  const closeInventory = () => {
    gameRef.current?.closeInventory();
    refresh();
  };
  const touchButtonStyle: CSSProperties = {
    width: 62, height: 58, borderRadius: 14, border: "2px solid #d6d3d1",
    background: "rgba(20, 25, 32, .86)", color: "white", fontWeight: 800,
    fontSize: 13, touchAction: "none", userSelect: "none", WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent"
  };

  return (
    <div className="game-root fixed inset-0 overflow-hidden bg-black">
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        style={{ imageRendering: "pixelated", cursor: mode === "play" ? "crosshair" : "default", touchAction: "none" }}
        onPointerDown={(e) => { if (e.pointerType !== "mouse") { e.preventDefault(); updateAim(e); } }}
        onPointerMove={updateAim}
        onContextMenu={(e) => e.preventDefault()}
      />

      {snap && game && mode === "play" && (
        <div className="mobile-controls" style={{ position: "absolute", inset: 0, pointerEvents: "none", display: "flex", justifyContent: "space-between", alignItems: "flex-end", padding: "18px", zIndex: 30 }}>
          <div style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); holdKey("KeyA", true); }} onPointerUp={() => holdKey("KeyA", false)} onPointerCancel={() => holdKey("KeyA", false)} onLostPointerCapture={() => holdKey("KeyA", false)}>◀</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); holdKey("KeyD", true); }} onPointerUp={() => holdKey("KeyD", false)} onPointerCancel={() => holdKey("KeyD", false)} onLostPointerCapture={() => holdKey("KeyD", false)}>▶</button>
          </div>
          <div style={{ display: "flex", gap: 8, pointerEvents: "auto", alignItems: "flex-end" }}>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); touchAction("left", true); }} onPointerUp={() => touchAction("left", false)} onPointerCancel={() => touchAction("left", false)} onLostPointerCapture={() => touchAction("left", false)}>شکستن</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); touchAction("right", true); }} onPointerUp={() => touchAction("right", false)} onPointerCancel={() => touchAction("right", false)} onLostPointerCapture={() => touchAction("right", false)}>گذاشتن</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); holdKey("Space", true); }} onPointerUp={() => holdKey("Space", false)} onPointerCancel={() => holdKey("Space", false)} onLostPointerCapture={() => holdKey("Space", false)}>پرش</button>
          </div>
        </div>
      )}
      {snap && game && (
        <>
          {inGame && (mode === "play" || mode === "inventory" || mode === "paused") && (
            <Hud
              snap={snap}
              settings={settings}
              onSelectSlot={selectHotbarSlot}
              onOpenInventory={openInventory}
              onPause={pauseGame}
              onOpenAdmin={() => setShowAdmin(true)}
              onZoomChange={changeZoom}
            />
          )}

          {mode === "menu" && (
            <MainMenu
              snap={snap}
              onNew={(seed) => {
                game.newGame(seed);
                refresh();
              }}
              onContinue={() => {
                if (!game.continueGame()) game.newGame();
                refresh();
              }}
              onSettings={() => setShowSettings(true)}
            />
          )}

          {mode === "inventory" && <Inventory game={game} snap={snap} refresh={refresh} onClose={closeInventory} />}

          {mode === "paused" && (
            <PauseMenu
              seed={snap.seed}
              onResume={() => {
                game.resume();
                refresh();
              }}
              onSettings={() => setShowSettings(true)}
              onQuit={() => {
                game.quitToMenu();
                refresh();
              }}
              onReset={() => setConfirmReset(true)}
            />
          )}

          {mode === "won" && (
            <Victory
              snap={snap}
              onNewWorld={() => { game.newGame(); refresh(); }}
              onQuit={() => { game.quitToMenu(); refresh(); }}
            />
          )}

          {mode === "dead" && (
            <GameOver
              snap={snap}
              onRespawn={() => {
                game.respawn();
                refresh();
              }}
              onQuit={() => {
                game.quitToMenu();
                refresh();
              }}
            />
          )}

          {showSettings && <SettingsPanel settings={settings} onChange={changeSettings} onClose={() => setShowSettings(false)} onReset={() => setConfirmReset(true)} />}
          {showAdmin && <AdminCodePanel isAdmin={snap.isAdmin} onUnlock={(code) => { const ok = game.activateAdmin(code); if (ok) { setShowAdmin(false); refresh(); } return ok; }} onClose={() => setShowAdmin(false)} />}
          {confirmReset && <ConfirmReset onYes={doReset} onNo={() => setConfirmReset(false)} />}
        </>
      )}
    </div>
  );
}
