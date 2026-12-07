// Floodlight Striker entry point: game loop, human controls, state flow.
import { VIEW, MATCH_SECONDS, QUICK_SECONDS, clamp, dist } from "./config.js";
import { World } from "./world.js";
import { updateAI } from "./ai.js";
import { Input } from "./input.js";
import { MatchAudio } from "./audio.js";
import {
  drawStadium, drawPitch, drawPlayer, drawBall, drawWeather, drawAim,
} from "./render.js";
import {
  drawScoreboard, drawStaminaAndCharge, drawBanner,
  drawCountdown, drawMenu, drawFulltime, drawPaused,
} from "./hud.js";

const canvas = document.getElementById("pitch");
const ctx = canvas.getContext("2d");
const audio = new MatchAudio();
const world = new World(audio);
const input = new Input(canvas);
let lastTime = performance.now() / 1000;
let menuDemoT = 0;

function aimAngle(player) {
  return Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);
}

function bestPassTarget(player) {
  const angle = aimAngle(player);
  let best = null, bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== 0 || mate === player || mate.role === "GK") continue;
    const toMate = Math.atan2(mate.y - player.y, mate.x - player.x);
    let diff = Math.abs(toMate - angle) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const d = dist(player.x, player.y, mate.x, mate.y);
    const score = -diff * 260 - d * 0.12 + (mate.x - player.x) * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function humanTurn(dt) {
  const p = world.controlled;
  if (!p) return;
  const hasBall = world.ball.owner === p;

  if (input.switchPressed) {
    if (world.ball.owner && world.ball.owner.team === 1) {
      p.face = Math.atan2(world.ball.owner.y - p.y, world.ball.owner.x - p.x);
      if (dist(p.x, p.y, world.ball.owner.x, world.ball.owner.y) < 58) {
        world.tryTackle(p);
      } else {
        world.switchControlled();
      }
    } else if (!hasBall) {
      world.switchControlled();
    }
  }

  const me = world.controlled;
  world.movePlayer(me, input.moveX, input.moveY, input.sprint, dt, 1.02);
  if (world.ball.owner === me && (input.moveX || input.moveY)) {
    // Face travel, but keep the aim marker honest when standing still.
    me.face = Math.atan2(input.moveY, input.moveX);
  }

  if (world.ball.owner === me) {
    if (input.passPressed) {
      const mate = bestPassTarget(me);
      if (mate) world.passTo(me, mate);
    }
    if (input.shootHeld) {
      world.charging = true;
      world.charge = clamp(world.charge + dt * 1.35, 0, 1);
      me.face = aimAngle(me);
    } else if (world.charging) {
      world.shoot(me, aimAngle(me), 0.3 + world.charge * 0.7);
      world.charging = false;
      world.charge = 0;
    }
  } else {
    world.charging = false;
    world.charge = 0;
  }
}

function menuKeys() {
  if (input.wasPressed("1")) world.difficulty = 0;
  if (input.wasPressed("2")) world.difficulty = 1;
  if (input.wasPressed("3")) world.difficulty = 2;
  if (input.wasPressed("t")) {
    world.matchLength = world.matchLength === MATCH_SECONDS ? QUICK_SECONDS : MATCH_SECONDS;
    world.clock = world.matchLength;
  }
  const kickOffClicked = input.mouse.clicked &&
    input.mouse.x > VIEW.w / 2 - 200 && input.mouse.x < VIEW.w / 2 + 200 &&
    input.mouse.y > 486 && input.mouse.y < 556;
  if (input.wasPressed("enter", " ") || kickOffClicked) {
    audio.unlock();
    world.startMatch();
  }
}

function fulltimeKeys() {
  const rematchClicked = input.mouse.clicked &&
    input.mouse.x > VIEW.w / 2 - 180 && input.mouse.x < VIEW.w / 2 + 180 &&
    input.mouse.y > 458 && input.mouse.y < 518;
  if (input.wasPressed("enter", " ") || rematchClicked) world.startMatch();
  if (input.wasPressed("escape")) {
    world.state = "menu";
    world.resetMatch();
  }
}

function step(dt) {
  input.update();
  if (input.wasPressed("m")) {
    audio.unlock();
    const muted = audio.toggleMute();
    world.showBanner(muted ? "MUTED" : "SOUND ON", "Rain, crowd and whistle", 0.8);
  }

  if (world.state === "menu") {
    menuKeys();
    // Attract mode: both teams drift behind the menu panel.
    menuDemoT += dt;
    if (world.state === "menu") {
      updateAI(world, dt * 0.55, null);
      world.updateBall(dt * 0.55);
      world.separatePlayers();
      if (world.state !== "menu") { world.state = "menu"; world.resetMatch(); }
    }
  } else if (world.state === "countdown") {
    world.countdownT -= dt;
    if (world.countdownT <= 0) {
      world.state = "play";
      audio.whistle(1);
    }
  } else if (world.state === "play") {
    if (input.wasPressed("p", "escape")) world.paused = !world.paused;
    if (input.wasPressed("r")) { world.paused = false; world.startMatch(); }
    if (!world.paused) {
      humanTurn(dt);
      updateAI(world, dt, world.controlled);
      world.separatePlayers();
      world.updateBall(dt);
      world.tickClock(dt);
    }
  } else if (world.state === "goal") {
    world.goalT -= dt;
    for (const p of world.players) {
      const celebrate = p.team === world.lastScorer;
      world.movePlayer(
        p,
        celebrate ? Math.sin(menuDemoT * 6 + p.id) * 0.4 : 0,
        celebrate ? -0.55 : 0,
        false, dt, 0.7,
      );
    }
    world.updateBall(dt);
    if (world.goalT <= 0) {
      if (world.clock <= 0.05) {
        world.state = "fulltime";
        audio.whistle(3);
      } else {
        world.placeKickoff(1 - world.lastScorer);
        world.state = "countdown";
        world.countdownT = 1.15;
      }
    }
  } else if (world.state === "fulltime") {
    fulltimeKeys();
  }

  menuDemoT += dt;
  world.updateAmbient(dt);
  input.endFrame();
}

function draw(time) {
  drawStadium(ctx, time);
  drawPitch(ctx);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, world, time);
  drawBall(ctx, world);
  drawAim(ctx, world, input.mouse);
  drawWeather(ctx, world);
  drawScoreboard(ctx, world);
  if (world.state === "play" || world.state === "goal") drawStaminaAndCharge(ctx, world);
  drawBanner(ctx, world, time);
  if (world.state === "countdown") drawCountdown(ctx, world);
  if (world.state === "menu") drawMenu(ctx, world, time);
  if (world.state === "fulltime") drawFulltime(ctx, world);
  if (world.paused && world.state === "play") drawPaused(ctx);
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = clamp(now - lastTime, 0, 0.05);
  lastTime = now;
  step(dt);
  draw(now);
  requestAnimationFrame(frame);
}

// Small public handle so automated play-tests can read match state.
window.FloodlightStriker = { world, input, audio };
requestAnimationFrame(frame);
