// Scoreboard, clock, stamina, menus, banners and the full-time panel.
import { VIEW, TEAMS, DIFFICULTY, clamp } from "./config.js";
import { roundRect } from "./render.js";

function panel(ctx, x, y, w, h, fill = "rgba(5,16,36,.88)") {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(130,215,255,.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function clockText(world) {
  const total = world.matchLength;
  const matchMinute = Math.min(90, Math.floor((world.elapsed / total) * 90));
  const left = Math.ceil(world.clock);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return { main: `${mm}:${ss}`, minute: `${matchMinute}'` };
}

export function drawScoreboard(ctx, world) {
  const w = 560, x = (VIEW.w - w) / 2, y = 14;
  panel(ctx, x, y, w, 66);
  ctx.textAlign = "center";

  // Team chips.
  for (const side of [0, 1]) {
    const cx = side === 0 ? x + 118 : x + w - 118;
    ctx.fillStyle = TEAMS[side].shirt;
    roundRect(ctx, cx - 86, y + 10, 172, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#04101f";
    ctx.font = "900 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(TEAMS[side].name, cx, y + 31);
    ctx.fillStyle = "rgba(225,245,255,.9)";
    ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
    const poss = world.possessionTime[0] + world.possessionTime[1] > 0
      ? Math.round((world.possessionTime[side] /
          (world.possessionTime[0] + world.possessionTime[1])) * 100)
      : 50;
    ctx.fillText(`shots ${world.shots[side]} · possession ${poss}%`, cx, y + 57);
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, VIEW.w / 2, y + 40);
  const clock = clockText(world);
  ctx.fillStyle = world.clock <= 10 && world.state === "play" ? "#ff5d5d" : "#ffe94d";
  ctx.font = "900 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${clock.main}  ·  ${clock.minute}`, VIEW.w / 2, y + 62);

  // Momentum / possession bar under the board.
  const total = world.possessionTime[0] + world.possessionTime[1];
  const share = total > 0 ? world.possessionTime[0] / total : 0.5;
  ctx.fillStyle = TEAMS[1].shirtDark;
  roundRect(ctx, x + 60, y + 72, w - 120, 7, 4);
  ctx.fill();
  ctx.fillStyle = TEAMS[0].shirt;
  roundRect(ctx, x + 60, y + 72, (w - 120) * share, 7, 4);
  ctx.fill();
}

export function drawStaminaAndCharge(ctx, world) {
  const p = world.controlled;
  if (!p) return;
  const x = 22, y = 96;
  panel(ctx, x, y, 228, 56, "rgba(5,16,36,.78)");
  ctx.textAlign = "left";
  ctx.fillStyle = "#dff4ff";
  ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`#${p.number} ${p.role} · STAMINA`, x + 14, y + 21);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundRect(ctx, x + 14, y + 29, 200, 11, 6);
  ctx.fill();
  ctx.fillStyle = p.stamina > 0.3 ? "#37e08b" : "#ffb02e";
  roundRect(ctx, x + 14, y + 29, 200 * clamp(p.stamina, 0, 1), 11, 6);
  ctx.fill();

  if (world.charging) {
    const bx = VIEW.w / 2 - 130, by = VIEW.h - 74;
    panel(ctx, bx, by, 260, 44, "rgba(20,16,4,.85)");
    ctx.fillStyle = "#ffe94d";
    ctx.font = "900 14px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SHOT POWER", VIEW.w / 2, by + 18);
    ctx.fillStyle = "rgba(255,255,255,.18)";
    roundRect(ctx, bx + 16, by + 25, 228, 10, 5);
    ctx.fill();
    const grad = ctx.createLinearGradient(bx, 0, bx + 260, 0);
    grad.addColorStop(0, "#37e08b");
    grad.addColorStop(0.65, "#ffe94d");
    grad.addColorStop(1, "#ff5d5d");
    ctx.fillStyle = grad;
    roundRect(ctx, bx + 16, by + 25, 228 * clamp(world.charge, 0, 1), 10, 5);
    ctx.fill();
  }
}

export function drawBanner(ctx, world, time) {
  if (!world.banner || world.bannerT <= 0) return;
  const pop = 1 + Math.max(0, world.bannerT - 2.55) * 0.35;
  ctx.save();
  ctx.translate(VIEW.w / 2, 250);
  ctx.scale(pop, pop);
  ctx.textAlign = "center";
  ctx.font = "900 76px 'Segoe UI', system-ui, sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(3,10,24,.85)";
  ctx.strokeText(world.banner.text, 0, 0);
  const grad = ctx.createLinearGradient(-260, -60, 260, 10);
  grad.addColorStop(0, "#19d3e6");
  grad.addColorStop(0.5, "#ffffff");
  grad.addColorStop(1, "#f43f9e");
  ctx.fillStyle = grad;
  ctx.fillText(world.banner.text, 0, 0);
  ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
  ctx.lineWidth = 6;
  ctx.strokeText(world.banner.sub, 0, 40);
  ctx.fillStyle = "#ffe94d";
  ctx.fillText(world.banner.sub, 0, 40);
  ctx.restore();
}

export function drawCountdown(ctx, world) {
  const n = Math.ceil(world.countdownT);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(3,10,24,.35)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.font = "900 120px 'Segoe UI', system-ui, sans-serif";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "rgba(3,10,24,.9)";
  const label = world.countdownT > 0.45 ? String(Math.max(1, n - 0)) : "PLAY!";
  ctx.strokeText(label, VIEW.w / 2, 400);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, VIEW.w / 2, 400);
  ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#ffe94d";
  ctx.fillText("CYAN COMETS  vs  MAGENTA VIPERS", VIEW.w / 2, 448);
}

export function drawMenu(ctx, world, time) {
  ctx.fillStyle = "rgba(3,10,24,.52)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 760, h = 470, x = (VIEW.w - w) / 2, y = 118;
  panel(ctx, x, y, w, h, "rgba(5,16,36,.92)");
  ctx.textAlign = "center";

  ctx.font = "900 64px 'Segoe UI', system-ui, sans-serif";
  const grad = ctx.createLinearGradient(x, y, x + w, y + 90);
  grad.addColorStop(0, "#19d3e6");
  grad.addColorStop(0.55, "#ffffff");
  grad.addColorStop(1, "#f43f9e");
  ctx.fillStyle = grad;
  ctx.fillText("FLOODLIGHT STRIKER", VIEW.w / 2, y + 82);
  ctx.fillStyle = "#cfeaff";
  ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Rain-night 5-a-side street soccer · Cyan Comets vs Magenta Vipers", VIEW.w / 2, y + 118);

  // Difficulty pills.
  DIFFICULTY.forEach((d, i) => {
    const px = VIEW.w / 2 - 252 + i * 176, py = y + 142;
    const active = world.difficulty === i;
    ctx.fillStyle = active ? "#ffe94d" : "rgba(255,255,255,.12)";
    roundRect(ctx, px, py, 160, 42, 21);
    ctx.fill();
    ctx.fillStyle = active ? "#201a04" : "#dff4ff";
    ctx.font = "900 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${i + 1} · ${d.label}`, px + 80, py + 28);
  });

  ctx.fillStyle = "#eaf6ff";
  ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif";
  const lines = [
    "WASD / arrows — move        Mouse — aim passes & shots",
    "X or right-click — pass      Hold Z or click — charge shot",
    "Shift — sprint (stamina)     Space — switch / tackle",
    "P — pause      M — mute      T — 90s / 30s match",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 232 + i * 34));

  const pulse = 1 + Math.sin(time * 4) * 0.025;
  ctx.save();
  ctx.translate(VIEW.w / 2, y + 398);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#37e08b";
  roundRect(ctx, -190, -30, 380, 58, 29);
  ctx.fill();
  ctx.fillStyle = "#04240f";
  ctx.font = "900 25px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`▶  KICK OFF · ${world.matchLength}s`, 0, 9);
  ctx.restore();
  ctx.fillStyle = "rgba(210,238,255,.85)";
  ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Press Enter or click Kick Off", VIEW.w / 2, y + 448);
}

export function drawFulltime(ctx, world) {
  ctx.fillStyle = "rgba(3,10,24,.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 380, x = (VIEW.w - w) / 2, y = 160;
  panel(ctx, x, y, w, h, "rgba(5,16,36,.94)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe94d";
  ctx.font = "900 30px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FULL TIME", VIEW.w / 2, y + 58);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 54px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(world.resultText(), VIEW.w / 2, y + 124);
  ctx.font = "900 72px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, VIEW.w / 2, y + 208);
  ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(TEAMS[0].name, VIEW.w / 2 - 170, y + 244);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].name, VIEW.w / 2 + 170, y + 244);
  const total = world.possessionTime[0] + world.possessionTime[1];
  const poss = total > 0 ? Math.round((world.possessionTime[0] / total) * 100) : 50;
  ctx.fillStyle = "#dff4ff";
  ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `Shots ${world.shots[0]} — ${world.shots[1]}   ·   Possession ${poss}% — ${100 - poss}%`,
    VIEW.w / 2, y + 288);
  ctx.fillStyle = "#37e08b";
  roundRect(ctx, VIEW.w / 2 - 170, y + 308, 340, 50, 25);
  ctx.fill();
  ctx.fillStyle = "#04240f";
  ctx.font = "900 21px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("↻  REMATCH — press Enter", VIEW.w / 2, y + 341);
}

export function drawPaused(ctx) {
  ctx.fillStyle = "rgba(3,10,24,.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 64px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("PAUSED", VIEW.w / 2, 360);
  ctx.font = "700 21px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#ffe94d";
  ctx.fillText("Press P to resume · R to restart", VIEW.w / 2, 402);
}
