import type React from "react";
import { getIcon } from "../game/sprites";

const HEART = [".XX...XX.", "XhXX.XXXX", "XXXXXXXXX", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", "...XXX...", "....X...."];
const MEAT = ["....MMM.", "...MMMMM", "...MhMMM", "...MMMM.", "..bMM...", ".bb.....", "bb......"];
const BUBBLE = ["..XXX..", ".XhXXX.", "XhXXXXX", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX.."];

function Pix({ map, colors, size, full, split }: { map: string[]; colors: Record<string, string>; size: number; full: number; split?: number }) {
  const w = map[0].length;
  const h = map.length;
  const rects: React.ReactElement[] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === ".") continue;
      let c = colors[ch];
      if (full === 0 || (full === 1 && split !== undefined && x >= split)) c = ch === "b" ? "#6b6b6b" : "#3a2a2a";
      rects.push(<rect key={x + "-" + y} x={x} y={y} width={1.02} height={1.02} fill={c} />);
    }
  });
  return (
    <svg width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" style={{ display: "block", filter: "drop-shadow(0 1px 0 rgba(0,0,0,.6))" }}>
      {rects}
    </svg>
  );
}

export function Heart({ value, size = 20 }: { value: number; size?: number }) {
  return <Pix map={HEART} colors={{ X: "#e32a35", h: "#ff9aa0" }} size={size} full={value} split={5} />;
}
export function Drumstick({ value, size = 20 }: { value: number; size?: number }) {
  return <Pix map={MEAT} colors={{ M: "#c9692b", h: "#f0a35e", b: "#f2ead8" }} size={size} full={value} split={5} />;
}
export function Bubble({ size = 16 }: { size?: number }) {
  return <Pix map={BUBBLE} colors={{ X: "#5bb8ff", h: "#d6efff" }} size={size} full={2} />;
}

export function ItemIcon({ id, size = 32 }: { id: number; size?: number }) {
  return <img src={getIcon(id)} width={size} height={size} alt="" draggable={false} style={{ imageRendering: "pixelated", width: size, height: size }} />;
}
