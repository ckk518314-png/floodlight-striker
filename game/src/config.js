// Floodlight Striker — shared constants for the rain-night street pitch.
export const VIEW = { w: 1280, h: 720 };

// Pitch rectangle in canvas pixels. Goals sit on the left/right lines.
export const PITCH = { x: 92, y: 118, w: 1096, h: 520 };
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;
export const GOAL = { depth: 34, mouth: 132 }; // mouth = goal opening height

export const TEAMS = [
  {
    id: 0, name: "CYAN COMETS", short: "CYN",
    shirt: "#19d3e6", shirtDark: "#0b7f96", shorts: "#062b3a",
    socks: "#bffbff", skin: ["#f2c49b", "#c98a5e", "#8a5a3b", "#f7d7b5", "#a06a42"],
    hair: ["#1b1b22", "#3a2415", "#0d0d10", "#5a3a1a", "#22242c"],
    glow: "rgba(25,211,230,.55)",
  },
  {
    id: 1, name: "MAGENTA VIPERS", short: "MAG",
    shirt: "#f43f9e", shirtDark: "#9c1c63", shorts: "#2b0620",
    socks: "#ffd3ec", skin: ["#e8b58c", "#b97a52", "#7c4f30", "#f2cfa8", "#96603c"],
    hair: ["#12060e", "#2c1608", "#1c1c24", "#472a12", "#0d0d10"],
    glow: "rgba(244,63,158,.55)",
  },
];

// 5-a-side formation anchors, as fractions of the pitch (x from own goal).
export const FORMATION = [
  { role: "GK", fx: 0.035, fy: 0.50, pace: 0.82 },
  { role: "DF", fx: 0.22, fy: 0.28, pace: 0.94 },
  { role: "DF", fx: 0.22, fy: 0.72, pace: 0.94 },
  { role: "MF", fx: 0.42, fy: 0.50, pace: 1.00 },
  { role: "FW", fx: 0.60, fy: 0.50, pace: 1.05 },
];

export const DIFFICULTY = [
  { label: "STREET", aiPace: 0.86, aiPress: 0.55, aiShot: 0.62, gkReach: 0.80 },
  { label: "PRO", aiPace: 0.97, aiPress: 0.80, aiShot: 0.82, gkReach: 0.95 },
  { label: "LEGEND", aiPace: 1.08, aiPress: 1.05, aiShot: 1.00, gkReach: 1.10 },
];

export const MATCH_SECONDS = 90;
export const QUICK_SECONDS = 30;
export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 8;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
