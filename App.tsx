import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { DEFAULT_SETTINGS, Game, type Settings, type Snapshot } from "./game/engine";
import { Hud } from "./ui/Hud";
import { Inventory } from "./ui/Inventory";
import { ConfirmReset, GameOver, MainMenu, PauseMenu, SettingsPanel } from "./ui/Menus";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const uiRef = useRef({ showSettings: false, confirmReset: false });
  uiRef.current = { showSettings, confirmReset };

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
  const touchAction = (button: "left" | "right", down: boolean) => {
    const g = gameRef.current;
    if (!g || mode !== "play") return;
    g.mouse.x = g.w * 0.5;
    g.mouse.y = g.h * 0.48;
    g.mouse.inside = true;
    g.mouse[button] = down;
  };
  const touchButtonStyle: CSSProperties = {
    width: 54, height: 54, borderRadius: 14, border: "2px solid #d6d3d1",
    background: "rgba(20, 25, 32, .78)", color: "white", fontWeight: 800,
    fontSize: 13, touchAction: "none", userSelect: "none", WebkitUserSelect: "none"
  };

  return (
    <div className="game-root fixed inset-0 overflow-hidden bg-black">
      <canvas ref={canvasRef} className="block h-full w-full" style={{ imageRendering: "pixelated", cursor: mode === "play" ? "crosshair" : "default" }} />

      {snap && game && mode === "play" && (
        <div className="mobile-controls" style={{ position: "absolute", inset: 0, pointerEvents: "none", display: "flex", justifyContent: "space-between", alignItems: "flex-end", padding: "18px", zIndex: 30 }}>
          <div style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); holdKey("KeyA", true); }} onPointerUp={() => holdKey("KeyA", false)} onPointerCancel={() => holdKey("KeyA", false)} onPointerLeave={() => holdKey("KeyA", false)}>◀</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); holdKey("KeyD", true); }} onPointerUp={() => holdKey("KeyD", false)} onPointerCancel={() => holdKey("KeyD", false)} onPointerLeave={() => holdKey("KeyD", false)}>▶</button>
          </div>
          <div style={{ display: "flex", gap: 8, pointerEvents: "auto", alignItems: "flex-end" }}>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); touchAction("left", true); }} onPointerUp={() => touchAction("left", false)} onPointerCancel={() => touchAction("left", false)} onPointerLeave={() => touchAction("left", false)}>شکستن</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); touchAction("right", true); }} onPointerUp={() => touchAction("right", false)} onPointerCancel={() => touchAction("right", false)} onPointerLeave={() => touchAction("right", false)}>ساختن</button>
            <button style={touchButtonStyle} onPointerDown={e => { e.preventDefault(); holdKey("Space", true); }} onPointerUp={() => holdKey("Space", false)} onPointerCancel={() => holdKey("Space", false)} onPointerLeave={() => holdKey("Space", false)}>پرش</button>
          </div>
        </div>
      )}
      {snap && game && (
        <>
          {inGame && (mode === "play" || mode === "inventory" || mode === "paused") && <Hud snap={snap} settings={settings} />}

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

          {mode === "inventory" && <Inventory game={game} snap={snap} refresh={refresh} />}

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
          {confirmReset && <ConfirmReset onYes={doReset} onNo={() => setConfirmReset(false)} />}
        </>
      )}
    </div>
  );
}
