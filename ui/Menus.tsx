import { useState, type ReactNode } from "react";
import type { Settings, Snapshot } from "../game/engine";
import { sfx } from "../game/audio";

const click = () => {
  sfx.init();
  sfx.click();
};

export function Btn({ children, onClick, disabled, variant }: { children: ReactNode; onClick: () => void; disabled?: boolean; variant?: "danger" | "green" }) {
  return (
    <button
      className={"mc-btn " + (variant ? "mc-" + variant : "")}
      disabled={disabled}
      onClick={() => {
        click();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

const CONTROLS: [string, string][] = [
  ["A / D", "Move left / right"],
  ["SHIFT", "Run"],
  ["SPACE", "Jump / swim up"],
  ["Left mouse", "Mine blocks · attack"],
  ["Right mouse", "Place block · eat"],
  ["Touch screen", "Tap a block to aim"],
  ["Touch buttons", "Hold to move, jump, break or place"],
  ["Hotbar", "Tap a slot to select an item"],
  ["Bag / Pause", "Use the buttons on the game HUD"],
  ["1 – 9 / Wheel", "Select hotbar slot on computer"],
  ["E / ESC", "Inventory / pause on computer"],
];

export function Controls() {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {CONTROLS.map(([k, v]) => (
        <div key={k} className="contents">
          <kbd className="kbd">{k}</kbd>
          <span className="text-slate-200">{v}</span>
        </div>
      ))}
    </div>
  );
}

const TITLE_A = ["#9be564", "#7fd44b", "#66c23a", "#58b030", "#4a9c28"];
const TITLE_B = ["#ffd166", "#ffbb4d", "#ffa63a", "#ff9130", "#f27d26"];

export function MainMenu({
  snap,
  onNew,
  onContinue,
  onSettings,
}: {
  snap: Snapshot;
  onNew: (seed: string) => void;
  onContinue: () => void;
  onSettings: () => void;
}) {
  const [seed, setSeed] = useState("");
  const [help, setHelp] = useState(false);
  return (
    <div className="main-menu absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-black/50 via-black/10 to-black/60 p-4">
      <h1 className="title mb-1 text-center">
        <span className="block sm:inline">
          {"BLOCK".split("").map((c, i) => (
            <span key={i} style={{ color: TITLE_A[i] }} className="title-letter" >
              {c}
            </span>
          ))}
        </span>
        <span className="hidden sm:inline">&nbsp;</span>
        <span className="block sm:inline">
          {"WORLD".split("").map((c, i) => (
            <span key={i} style={{ color: TITLE_B[i] }} className="title-letter">
              {c}
            </span>
          ))}
        </span>
        <span className="block sm:ml-3 sm:inline-block sm:align-middle" style={{ fontSize: "clamp(0.85rem, 2vw, 1.15rem)", letterSpacing: "0.12em", color: "#ffe08a", textShadow: "2px 2px 0 #000" }}>
          نسخه دوم
        </span>
      </h1>
      <p className="menu-subtitle mb-6 text-center text-sm font-bold tracking-[0.3em] text-sky-100" style={{ textShadow: "2px 2px 0 #000" }}>
        MINE · CRAFT · SURVIVE
      </p>
      {!help ? (
        <div className="menu-buttons flex w-72 flex-col gap-3">
          <Btn variant="green" onClick={onContinue} disabled={!snap.hasSave}>
            Continue
          </Btn>
          <Btn onClick={() => onNew(seed)}>New Game</Btn>
          <input
            className="seed-input"
            placeholder="World seed (optional)"
            value={seed}
            maxLength={24}
            onChange={(e) => setSeed(e.target.value)}
          />
          <Btn onClick={onSettings}>Settings</Btn>
          <Btn onClick={() => setHelp(true)}>How to Play</Btn>
        </div>
      ) : (
        <div className="panel max-h-[90dvh] w-[min(92vw,420px)] overflow-y-auto p-5">
          <h2 className="panel-title mb-3">Controls</h2>
          <Controls />
          <p className="mt-3 text-xs text-slate-300">
            Collect wood → craft planks & sticks → make a pickaxe → mine stone, coal, iron & gold. Craft torches to light caves and swords to fight the monsters that spawn at night!
          </p>
          <div className="mt-4">
            <Btn onClick={() => setHelp(false)}>Back</Btn>
          </div>
        </div>
      )}
      <div className="absolute bottom-3 text-xs text-slate-300/80">Progress is saved automatically in your browser.</div>
    </div>
  );
}

export function PauseMenu({ onResume, onSettings, onQuit, onReset, seed }: { onResume: () => void; onSettings: () => void; onQuit: () => void; onReset: () => void; seed: string }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4">
      <div className="panel flex max-h-[96vh] w-80 flex-col gap-3 overflow-y-auto p-5">
        <h2 className="panel-title text-center text-xl">Game Paused</h2>
        <Btn variant="green" onClick={onResume}>
          Resume
        </Btn>
        <Btn onClick={onSettings}>Settings</Btn>
        <Btn onClick={onQuit}>Save &amp; Quit to Menu</Btn>
        <Btn variant="danger" onClick={onReset}>
          Reset World
        </Btn>
        <div className="text-center text-xs text-slate-400">World seed: {seed}</div>
        <div className="mt-1 border-t border-white/10 pt-3">
          <Controls />
        </div>
      </div>
    </div>
  );
}

export function SettingsPanel({ settings, onChange, onClose, onReset }: { settings: Settings; onChange: (s: Settings) => void; onClose: () => void; onReset: () => void }) {
  const Toggle = ({ label, k }: { label: string; k: "particles" | "showFps" | "shake" }) => (
    <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-white">
      {label}
      <button
        className={"toggle " + (settings[k] ? "toggle-on" : "")}
        onClick={() => {
          click();
          onChange({ ...settings, [k]: !settings[k] });
        }}
      >
        {settings[k] ? "ON" : "OFF"}
      </button>
    </label>
  );
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="panel flex w-96 max-w-full flex-col gap-4 p-5">
        <h2 className="panel-title text-center text-xl">Settings</h2>
        <label className="flex flex-col gap-1 text-sm text-white">
          <span className="flex justify-between">
            Sound volume <span className="text-amber-200">{Math.round(settings.volume * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => onChange({ ...settings, volume: parseFloat(e.target.value) })}
            onMouseUp={click}
            className="accent-amber-400"
          />
        </label>
        <div className="flex items-center justify-between gap-4 text-sm text-white">
          View zoom
          <div className="flex gap-1">
            {(["far", "normal", "close"] as const).map((z) => (
              <button
                key={z}
                className={"toggle " + (settings.zoom === z ? "toggle-on" : "")}
                onClick={() => {
                  click();
                  onChange({ ...settings, zoom: z });
                }}
              >
                {z.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <Toggle label="Particles" k="particles" />
        <Toggle label="Screen shake" k="shake" />
        <Toggle label="Show FPS" k="showFps" />
        <div className="border-t border-white/10 pt-3">
          <Btn variant="danger" onClick={onReset}>
            Reset World (delete save)
          </Btn>
        </div>
        <Btn onClick={onClose}>Done</Btn>
      </div>
    </div>
  );
}

export function ConfirmReset({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="panel flex w-80 flex-col gap-3 p-5 text-center">
        <h2 className="panel-title text-xl">Reset World?</h2>
        <p className="text-sm text-slate-200">This permanently deletes your saved world, inventory and progress, and generates a brand-new world.</p>
        <Btn variant="danger" onClick={onYes}>
          Yes, delete everything
        </Btn>
        <Btn onClick={onNo}>Cancel</Btn>
      </div>
    </div>
  );
}

export function AdminCodePanel({ isAdmin, onUnlock, onClose }: { isAdmin: boolean; onUnlock: (code: string) => boolean; onClose: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
      <div className="panel flex w-[min(92vw,380px)] flex-col gap-3 p-5">
        <h2 className="panel-title text-center text-xl">Admin Console</h2>
        {isAdmin ? (
          <div className="rounded border border-emerald-400/40 bg-emerald-950/40 p-3 text-center text-sm text-emerald-200">
            ADMIN MODE فعال است؛ آسیب نمی‌بینی، گرسنه نمی‌شوی و بلوک‌ها تمام نمی‌شوند.
          </div>
        ) : (
          <>
            <p className="text-xs leading-5 text-slate-300">کد دسترسی را وارد کن تا حالت ادمین در این دنیای تک‌نفره فعال شود.</p>
            <input
              className="seed-input w-full"
              type="password"
              autoComplete="off"
              placeholder="Admin access code"
              value={code}
              onChange={(e) => { setCode(e.target.value); setError(""); }}
            />
            {error && <p className="text-xs text-red-300">{error}</p>}
            <Btn variant="green" onClick={() => { if (!onUnlock(code)) setError("کد اشتباه است. دوباره امتحان کن."); }}>فعال‌کردن ادمین</Btn>
            <p className="text-[10px] leading-4 text-slate-400">این قفل برای بازی آفلاین است و امنیت سرور آنلاین محسوب نمی‌شود.</p>
          </>
        )}
        <Btn onClick={onClose}>بستن</Btn>
      </div>
    </div>
  );
}

export function Victory({ snap, onNewWorld, onQuit }: { snap: Snapshot; onNewWorld: () => void; onQuit: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-cyan-950/80 p-4">
      <div className="panel flex w-[min(92vw,440px)] flex-col items-center gap-4 p-6 text-center">
        <div className="text-5xl" aria-hidden="true">💎</div>
        <h1 className="title text-center" style={{ fontSize: "clamp(2rem,7vw,3.3rem)", color: "#8df5f0" }}>DIAMOND FOUND!</h1>
        <h2 className="panel-title text-xl">ماجراجویی تمام شد!</h2>
        <p className="text-sm leading-6 text-slate-100">الماس را پیدا کردی و از معدن بیرون آوردی. این پایان بازی BLOCK WORLD – نسخه دوم است. آفرین، قهرمان!</p>
        <div className="flex w-full flex-col gap-2">
          <Btn variant="green" onClick={onNewWorld}>شروع دنیای جدید</Btn>
          <Btn onClick={onQuit}>بازگشت به منوی اصلی</Btn>
        </div>
        <div className="text-xs text-slate-400">روز {snap.day} · بلوک‌های استخراج‌شده: {snap.stats.mined}</div>
      </div>
    </div>
  );
}

export function GameOver({ snap, onRespawn, onQuit }: { snap: Snapshot; onRespawn: () => void; onQuit: () => void }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-red-950/70 p-4">
      <div className="flex w-80 flex-col items-center gap-3">
        <h1 className="title text-center" style={{ fontSize: "3rem", color: "#ff4747" }}>
          YOU DIED
        </h1>
        <div className="panel w-full p-4 text-sm text-slate-100">
          <div className="flex justify-between">
            <span>Days survived</span>
            <b className="text-amber-200">{snap.day}</b>
          </div>
          <div className="flex justify-between">
            <span>Blocks mined</span>
            <b className="text-amber-200">{snap.stats.mined}</b>
          </div>
          <div className="flex justify-between">
            <span>Monsters slain</span>
            <b className="text-amber-200">{snap.stats.kills}</b>
          </div>
          <div className="flex justify-between">
            <span>Items crafted</span>
            <b className="text-amber-200">{snap.stats.crafted}</b>
          </div>
        </div>
        <div className="flex w-full flex-col gap-3">
          <Btn variant="green" onClick={onRespawn}>
            Respawn
          </Btn>
          <Btn onClick={onQuit}>Main Menu</Btn>
        </div>
      </div>
    </div>
  );
}
