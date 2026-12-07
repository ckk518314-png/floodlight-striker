// Canvas rendering: floodlit stadium, wet pitch, kits, ball and weather.
import { VIEW, PITCH, GOAL, TEAMS, PLAYER_RADIUS, BALL_RADIUS, clamp } from "./config.js";

const crowdDots = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const palette = ["#7dd7f0", "#f0a6d2", "#e8ecf5", "#ffd94d", "#8fb7ff", "#c9f2d8"];
  for (let i = 0; i < 2600; i++) {
    const top = rnd() < 0.62;
    crowdDots.push({
      x: rnd() * VIEW.w,
      y: top ? 8 + rnd() * 86 : 648 + rnd() * 62,
      r: 1.4 + rnd() * 2.2,
      c: palette[Math.floor(rnd() * palette.length)],
      tw: rnd() * Math.PI * 2,
    });
  }
}

const puddles = [
  { x: 300, y: 250, rx: 74, ry: 15 }, { x: 640, y: 520, rx: 96, ry: 18 },
  { x: 950, y: 300, rx: 82, ry: 16 }, { x: 470, y: 430, rx: 58, ry: 12 },
  { x: 820, y: 560, rx: 64, ry: 13 }, { x: 180, y: 540, rx: 54, ry: 11 },
  { x: 1080, y: 480, rx: 60, ry: 12 }, { x: 640, y: 205, rx: 70, ry: 13 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

export function drawStadium(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, "#0a1c3d");
  sky.addColorStop(0.55, "#071426");
  sky.addColorStop(1, "#040b18");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Stands.
  ctx.fillStyle = "#0d2147";
  ctx.fillRect(0, 0, VIEW.w, 104);
  ctx.fillStyle = "#0a1936";
  ctx.fillRect(0, 640, VIEW.w, 80);
  for (const d of crowdDots) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2.4 + d.tw);
    ctx.globalAlpha = 0.5 + twinkle * 0.5;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y + Math.sin(time * 3 + d.tw) * 1.1, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ad boards.
  const boards = ["FLOODLIGHT", "RAIN LEAGUE", "STREET CUP", "NIGHT SOCCER", "COMETS", "VIPERS"];
  ctx.font = "800 17px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let i = 0; i < 6; i++) {
    const x = 28 + i * 208;
    ctx.fillStyle = i % 2 ? "#123a6e" : "#3d1140";
    roundRect(ctx, x, 652, 192, 34, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(140,220,255,.45)";
    ctx.stroke();
    ctx.fillStyle = "#eaf6ff";
    ctx.fillText(boards[i], x + 96, 675);
  }

  // Floodlight towers and beams.
  for (const fx of [70, VIEW.w - 70]) {
    const beam = ctx.createRadialGradient(fx, 58, 8, fx, 58, 560);
    beam.addColorStop(0, "rgba(220,245,255,.34)");
    beam.addColorStop(1, "rgba(220,245,255,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = "#1a2c4e";
    ctx.fillRect(fx - 4, 58, 8, 58);
    ctx.fillStyle = "#dcefff";
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.arc(fx - 20 + c * 20, 38 + r * 20, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    ctx.strokeStyle = "rgba(160,220,255,.7)";
    ctx.strokeRect(fx - 32, 24, 64, 48);
  }
}

export function drawPitch(ctx) {
  // Apron and striped wet grass.
  ctx.fillStyle = "#0a4d2e";
  roundRect(ctx, PITCH.x - 46, PITCH.y - 16, PITCH.w + 92, PITCH.h + 32, 18);
  ctx.fill();
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? "#0e6b3c" : "#0b5c34";
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  const sheen = ctx.createLinearGradient(0, PITCH.y, 0, PITCH.bottom);
  sheen.addColorStop(0, "rgba(190,235,255,.16)");
  sheen.addColorStop(0.5, "rgba(190,235,255,.02)");
  sheen.addColorStop(1, "rgba(0,20,40,.18)");
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  // Puddles with floodlight reflections.
  for (const p of puddles) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.rx);
    g.addColorStop(0, "rgba(205,240,255,.5)");
    g.addColorStop(0.7, "rgba(130,200,240,.22)");
    g.addColorStop(1, "rgba(130,200,240,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Markings.
  ctx.strokeStyle = "rgba(245,252,255,.92)";
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f5fcff";
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? gx : gx - 132, PITCH.cy - 148, 132, 296);
    ctx.strokeRect(
      side === 0 ? gx : gx - 52, PITCH.cy - 82, 52, 164);
    ctx.beginPath();
    ctx.arc(gx + dir * 92, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 132, PITCH.cy, 54,
      side === 0 ? -0.93 : Math.PI - 0.93,
      side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    drawGoal(ctx, gx, dir);
  }

  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.right, PITCH.y, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI], [PITCH.x, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, gx, dir) {
  const x0 = dir > 0 ? gx - GOAL.depth : gx;
  const y0 = PITCH.cy - GOAL.mouth / 2;
  ctx.fillStyle = "rgba(230,248,255,.14)";
  ctx.fillRect(x0, y0, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = "rgba(220,245,255,.4)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + (GOAL.depth / 4) * i, y0);
    ctx.lineTo(x0 + (GOAL.depth / 4) * i, y0 + GOAL.mouth);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + (GOAL.mouth / 8) * i);
    ctx.lineTo(x0 + GOAL.depth, y0 + (GOAL.mouth / 8) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, y0);
  ctx.lineTo(gx, y0 + GOAL.mouth);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (const py of [y0, y0 + GOAL.mouth]) {
    ctx.beginPath();
    ctx.arc(gx, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayer(ctx, p, world, time) {
  const kit = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const bob = speed > 30 ? Math.abs(Math.sin(p.runPhase)) * 3 : Math.sin(time * 2 + p.id) * 0.8;
  const diveLean = p.dive > 0 ? (p.y < PITCH.cy ? -1 : 1) * 14 : 0;

  // Wet shadow + reflection.
  ctx.fillStyle = "rgba(0,10,20,.42)";
  ctx.beginPath();
  ctx.ellipse(p.x + 5, p.y + 17, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kit.glow;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 20, 15, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const isControlled = world.controlled === p && p.team === 0;
  if (isControlled) {
    ctx.strokeStyle = "#ffe94d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 21 + Math.sin(time * 6) * 2, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffe94d";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 40 - Math.sin(time * 6) * 3);
    ctx.lineTo(p.x - 8, p.y - 52 - Math.sin(time * 6) * 3);
    ctx.lineTo(p.x + 8, p.y - 52 - Math.sin(time * 6) * 3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(1.14, 1.14);
  ctx.rotate(clamp(diveLean / 40, -0.5, 0.5));
  const swing = speed > 30 ? Math.sin(p.runPhase) * 9 : 0;
  const fx = Math.cos(p.face), fy = Math.sin(p.face);

  // Legs and boots.
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const hipX = -fy * side * 6, hipY = 8 + fx * side * 2;
    const footX = hipX + fx * swing * side + -fy * side * 3;
    const footY = 20 + fy * swing * side * 0.4;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.fillStyle = "#10131c";
    ctx.beginPath();
    ctx.ellipse(footX + fx * 3, footY + 2, 6, 3.4, p.face, 0, Math.PI * 2);
    ctx.fill();
    // Sock band.
    ctx.strokeStyle = kit.socks;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hipX + (footX - hipX) * 0.55, hipY + (footY - hipY) * 0.55);
    ctx.lineTo(hipX + (footX - hipX) * 0.78, hipY + (footY - hipY) * 0.78);
    ctx.stroke();
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 6;
  }

  // Shorts.
  ctx.fillStyle = kit.shorts;
  roundRect(ctx, -11, 2, 22, 13, 5);
  ctx.fill();

  // Arms.
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 5.5;
  for (const side of [-1, 1]) {
    const shX = -fy * side * 12, shY = -8 + fx * side * 2;
    const handX = shX + fx * -swing * side * 0.8 - fy * side * 4;
    const handY = 6 + fy * -swing * side * 0.3;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    // Sleeve.
    ctx.strokeStyle = kit.shirtDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(shX + (handX - shX) * 0.4, shY + (handY - shY) * 0.4);
    ctx.stroke();
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 5.5;
  }
  if (p.role === "GK") {
    ctx.fillStyle = "#ffd94d";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-fy * side * 17, 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Torso with sash stripe.
  const torso = ctx.createLinearGradient(-13, -16, 13, 8);
  torso.addColorStop(0, kit.shirt);
  torso.addColorStop(1, kit.shirtDark);
  ctx.fillStyle = torso;
  roundRect(ctx, -13, -16, 26, 24, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, -13, -16, 26, 24, 8);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.beginPath();
  ctx.moveTo(-13, 2);
  ctx.lineTo(13, -12);
  ctx.lineTo(13, -4);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(p.number), 0, 2);

  // Head and hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(fx * 2, -24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(fx * 2 - fx * 1.5, -27, 8.6, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.restore();

  if (p.stun > 0) {
    ctx.fillStyle = "#ffe94d";
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✦ ✦", p.x, p.y - 38);
  }
}

export function drawBall(ctx, world) {
  const b = world.ball;
  for (const t of b.trail) {
    ctx.globalAlpha = clamp(t.life * 1.6, 0, 0.4);
    ctx.fillStyle = "#dff6ff";
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_RADIUS * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ground shadow shrinks as the ball rises.
  const shadowScale = clamp(1 - b.z / 190, 0.35, 1);
  ctx.fillStyle = "rgba(0,10,20,.45)";
  ctx.beginPath();
  ctx.ellipse(b.x + 4, b.y + 7, BALL_RADIUS * shadowScale + 2, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const by = b.y - b.z;
  const grad = ctx.createRadialGradient(b.x - 3, by - 3, 1, b.x, by, BALL_RADIUS + 1);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.75, "#e8f2f8");
  grad.addColorStop(1, "#9fb6c4");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14202e";
  const spin = (b.x + b.y) * 0.05;
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 4.6, by + Math.sin(a) * 4.6, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(b.x, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWeather(ctx, world) {
  ctx.strokeStyle = "rgba(190,230,255,.42)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const d of world.rain) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.16, d.y + d.len);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(210,245,255,.8)";
  for (const s of world.splashes) {
    ctx.globalAlpha = clamp(s.life * 2.4, 0, 0.85);
    ctx.beginPath();
    ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillStyle = c.hue;
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawAim(ctx, world, mouse) {
  const p = world.controlled;
  if (!p || world.ball.owner !== p || world.state !== "play") return;
  const angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
  const power = world.charging ? world.charge : 0.25;
  const len = 52 + power * 86;
  ctx.save();
  ctx.strokeStyle = world.charging ? "#ffe94d" : "rgba(255,255,255,.55)";
  ctx.lineWidth = world.charging ? 5 : 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(angle) * 24, p.y + Math.sin(angle) * 24);
  ctx.lineTo(p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
