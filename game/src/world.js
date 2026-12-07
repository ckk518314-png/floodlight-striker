// Match world: players, ball physics, rules, scoring and the match clock.
import {
  PITCH, GOAL, TEAMS, FORMATION, DIFFICULTY,
  MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS, clamp, dist,
} from "./config.js";

let nextId = 1;

export function makePlayer(team, idx) {
  const f = FORMATION[idx];
  return {
    id: nextId++, team, idx, role: f.role, pace: f.pace,
    x: 0, y: 0, vx: 0, vy: 0, face: team === 0 ? 0 : Math.PI,
    homeFx: f.fx, homeFy: f.fy,
    stamina: 1, kickCd: 0, tackleCd: 0, stun: 0, dive: 0,
    runPhase: Math.random() * Math.PI * 2,
    number: [1, 4, 5, 8, 9][idx],
    skin: TEAMS[team].skin[idx], hair: TEAMS[team].hair[idx],
    think: Math.random() * 0.2, intent: { x: 0, y: 0, sprint: false },
  };
}

export class World {
  constructor(audio) {
    this.audio = audio;
    this.state = "menu"; // menu | countdown | play | goal | fulltime
    this.paused = false;
    this.difficulty = 1;
    this.matchLength = MATCH_SECONDS;
    this.resetMatch();
  }

  resetMatch() {
    this.players = [];
    for (let t = 0; t < 2; t++)
      for (let i = 0; i < FORMATION.length; i++) this.players.push(makePlayer(t, i));
    this.ball = {
      x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, z: 0, vz: 0,
      owner: null, lastTouch: 0, shotBy: -1, passTarget: null, trail: [],
    };
    this.score = [0, 0];
    this.shots = [0, 0];
    this.possessionTime = [0, 0];
    this.clock = this.matchLength;
    this.elapsed = 0;
    this.controlled = this.players[4]; // cyan forward
    this.charge = 0;
    this.charging = false;
    this.banner = null;
    this.bannerT = 0;
    this.countdownT = 0;
    this.goalT = 0;
    this.lastScorer = -1;
    this.kickoffTeam = 0;
    this.confetti = [];
    this.rain = Array.from({ length: 170 }, () => ({
      x: Math.random() * 1280, y: Math.random() * 720,
      v: 620 + Math.random() * 380, len: 12 + Math.random() * 16,
    }));
    this.splashes = [];
    this.placeKickoff(0);
  }

  homePos(p) {
    const fx = p.team === 0 ? p.homeFx : 1 - p.homeFx;
    return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + p.homeFy * PITCH.h };
  }

  placeKickoff(teamWithBall) {
    for (const p of this.players) {
      const h = this.homePos(p);
      p.x = h.x; p.y = h.y; p.vx = 0; p.vy = 0; p.stun = 0; p.dive = 0;
      p.face = p.team === 0 ? 0 : Math.PI;
    }
    const fw = this.players[teamWithBall * 5 + 4];
    const mf = this.players[teamWithBall * 5 + 3];
    fw.x = PITCH.cx + (teamWithBall === 0 ? -26 : 26);
    fw.y = PITCH.cy;
    mf.x = PITCH.cx + (teamWithBall === 0 ? -95 : 95);
    mf.y = PITCH.cy + 46;
    this.ball.x = PITCH.cx; this.ball.y = PITCH.cy;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.owner = fw; this.ball.passTarget = null; this.ball.shotBy = -1;
    this.ball.lastTouch = teamWithBall;
    this.charge = 0; this.charging = false;
    if (teamWithBall === 0) this.controlled = fw;
  }

  startMatch() {
    this.resetMatch();
    this.state = "countdown";
    this.countdownT = 2.4;
    this.audio.unlock();
    this.audio.whistle(1);
  }

  goalX(team) { return team === 0 ? PITCH.right : PITCH.x; } // goal they attack
  ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.right; }

  showBanner(text, sub, seconds = 1.6) {
    this.banner = { text, sub };
    this.bannerT = seconds;
  }

  kick(player, angle, power, lift = 0) {
    const b = this.ball;
    b.owner = null;
    b.x = player.x + Math.cos(angle) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    b.y = player.y + Math.sin(angle) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    b.vx = Math.cos(angle) * power;
    b.vy = Math.sin(angle) * power;
    b.vz = lift;
    b.lastTouch = player.team;
    player.kickCd = 0.35;
    player.face = angle;
    this.audio.thump(clamp(power / 900, 0.15, 1));
  }

  passTo(player, mate) {
    const lead = 0.32;
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    const d = dist(player.x, player.y, tx, ty);
    const angle = Math.atan2(ty - player.y, tx - player.x);
    this.ball.passTarget = mate;
    this.ball.shotBy = -1;
    this.kick(player, angle, clamp(d * 2.1, 300, 640));
  }

  shoot(player, angle, power01) {
    this.ball.passTarget = null;
    this.ball.shotBy = player.team;
    this.shots[player.team]++;
    this.kick(player, angle, 520 + power01 * 520, 90 + power01 * 190);
    if (power01 > 0.72) this.audio.crowdSwell(0.35);
  }

  switchControlled() {
    const mine = this.players.filter((p) => p.team === 0 && p.role !== "GK");
    let best = null, bestD = Infinity;
    for (const p of mine) {
      if (p === this.controlled) continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      this.controlled = best;
      this.audio.uiClick();
    }
  }

  tryTackle(player) {
    if (player.tackleCd > 0 || player.stun > 0) return;
    player.tackleCd = 0.8;
    const b = this.ball;
    player.vx += Math.cos(player.face) * 260;
    player.vy += Math.sin(player.face) * 260;
    if (b.owner && b.owner.team !== player.team &&
        dist(player.x, player.y, b.owner.x, b.owner.y) < 46) {
      const victim = b.owner;
      victim.stun = 0.55;
      b.owner = player;
      b.lastTouch = player.team;
      b.passTarget = null;
      this.controlled = player.team === 0 ? player : this.controlled;
      this.audio.thump(0.6);
      this.audio.crowdSwell(0.3);
    }
  }

  scoreGoal(team) {
    if (this.state !== "play") return; // one goal, counted once
    this.score[team]++;
    this.lastScorer = team;
    this.state = "goal";
    this.goalT = 3.0;
    this.ball.owner = null;
    // Let the ball settle in the net instead of flying through the stands.
    this.ball.vx *= 0.16;
    this.ball.vy *= 0.3;
    this.ball.vz = 0;
    this.ball.z = 0;
    this.audio.goalRoar();
    this.showBanner("GOAL!", `${TEAMS[team].name}  ${this.score[0]} — ${this.score[1]}`, 2.8);
    const gx = this.goalX(team);
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: gx + (Math.random() - 0.5) * 160,
        y: PITCH.cy + (Math.random() - 0.5) * 220,
        vx: (Math.random() - 0.5) * 260,
        vy: -140 - Math.random() * 260,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
        life: 2.2 + Math.random(), team,
        hue: [TEAMS[team].shirt, "#ffffff", "#ffd94d", TEAMS[1 - team].shirt][i % 4],
      });
    }
  }

  restartAfterOut(kind, teamWithBall, x, y) {
    const b = this.ball;
    b.x = clamp(x, PITCH.x + 24, PITCH.right - 24);
    b.y = clamp(y, PITCH.y + 24, PITCH.bottom - 24);
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.shotBy = -1; b.passTarget = null;
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== teamWithBall || p.role === "GK") continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    best.x = b.x - (teamWithBall === 0 ? 24 : -24);
    best.y = b.y;
    b.owner = best;
    b.lastTouch = teamWithBall;
    if (teamWithBall === 0) this.controlled = best;
    this.audio.whistle(1);
    this.showBanner(kind, `${TEAMS[teamWithBall].name} ball`, 1.1);
  }

  updateBall(dt) {
    const b = this.ball;
    b.trail.push({ x: b.x, y: b.y - b.z, life: 0.28 });
    if (b.trail.length > 22) b.trail.shift();
    for (const t of b.trail) t.life -= dt;
    b.trail = b.trail.filter((t) => t.life > 0);

    if (b.owner) {
      const o = b.owner;
      const ahead = PLAYER_RADIUS + BALL_RADIUS + 3;
      const tx = o.x + Math.cos(o.face) * ahead;
      const ty = o.y + Math.sin(o.face) * ahead;
      b.x += (tx - b.x) * Math.min(1, dt * 16);
      b.y += (ty - b.y) * Math.min(1, dt * 16);
      b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
      this.possessionTime[o.team] += dt;
      return;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 620 * dt;
      if (b.z <= 0) { b.z = 0; b.vz = 0; this.splash(b.x, b.y, 5); }
    }
    const friction = b.z > 0 ? 0.35 : 1.15;
    const damp = Math.exp(-friction * dt);
    b.vx *= damp; b.vy *= damp;
    if (this.state !== "play") return; // menu/goal: physics only, no rules

    // Goal posts ping.
    for (const gx of [PITCH.x, PITCH.right]) {
      for (const gy of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        if (dist(b.x, b.y, gx, gy) < BALL_RADIUS + 5 && Math.hypot(b.vx, b.vy) > 180) {
          b.vx = -b.vx * 0.62;
          b.vy += (b.y - gy) * 4;
          b.shotBy = -1;
          this.audio.postPing();
          this.audio.crowdSwell(0.5);
          this.showBanner("OFF THE POST!", "So close under the floodlights", 1.2);
        }
      }
    }

    // Goals.
    const inMouth = Math.abs(b.y - PITCH.cy) < GOAL.mouth / 2 && b.z < 46;
    if (inMouth && b.x > PITCH.right + 6) return this.scoreGoal(0);
    if (inMouth && b.x < PITCH.x - 6) return this.scoreGoal(1);

    // Out of bounds.
    if (b.y < PITCH.y - 4 || b.y > PITCH.bottom + 4) {
      const team = 1 - b.lastTouch;
      return this.restartAfterOut("THROW-IN", team, b.x, b.y < PITCH.y ? PITCH.y + 26 : PITCH.bottom - 26);
    }
    if (b.x < PITCH.x - 4 || b.x > PITCH.right + 4) {
      const defendingTeam = b.x < PITCH.x ? 0 : 1;
      if (b.lastTouch === defendingTeam) {
        const cx = b.x < PITCH.x ? PITCH.x + 30 : PITCH.right - 30;
        const cy = b.y < PITCH.cy ? PITCH.y + 30 : PITCH.bottom - 30;
        return this.restartAfterOut("CORNER", 1 - defendingTeam, cx, cy);
      }
      const gx = defendingTeam === 0 ? PITCH.x + 90 : PITCH.right - 90;
      return this.restartAfterOut("GOAL KICK", defendingTeam, gx, PITCH.cy);
    }

    // Collection / interception / goalkeeper save.
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of this.players) {
      if (p.kickCd > 0 || p.stun > 0) continue;
      const reach = PLAYER_RADIUS + BALL_RADIUS + (p.role === "GK" ? 10 * DIFFICULTY[this.difficulty].gkReach : 4);
      if (dist(p.x, p.y, b.x, b.y) > reach || b.z > 40) continue;

      const isShotOnGoal = b.shotBy >= 0 && b.shotBy !== p.team;
      if (p.role === "GK" && isShotOnGoal && speed > 330) {
        p.dive = 0.55;
        const away = p.team === 0 ? 1 : -1;
        b.vx = away * (240 + Math.random() * 160);
        b.vy = (b.y < PITCH.cy ? -1 : 1) * (180 + Math.random() * 180);
        b.vz = 130;
        b.shotBy = -1;
        b.lastTouch = p.team;
        p.kickCd = 0.5;
        this.audio.saveThud();
        this.showBanner("SAVED!", `${TEAMS[p.team].name} keeper keeps it out`, 1.2);
        this.splash(b.x, b.y, 12);
        return;
      }
      if (speed > 620 && b.shotBy >= 0) continue; // too hot to trap
      b.owner = p;
      b.passTarget = null;
      b.shotBy = -1;
      b.lastTouch = p.team;
      p.face = Math.atan2(b.vy, b.vx) || p.face;
      if (p.team === 0 && p.role !== "GK") this.controlled = p;
      if (p.role === "GK") p.kickCd = 0.2;
      return;
    }
  }

  splash(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.splashes.push({
        x, y, vx: (Math.random() - 0.5) * 130, vy: -30 - Math.random() * 70,
        life: 0.32 + Math.random() * 0.2,
      });
    }
  }

  movePlayer(p, tx, ty, sprint, dt, paceScale = 1) {
    if (p.stun > 0) { tx = 0; ty = 0; }
    const wantsSprint = sprint && p.stamina > 0.04 && (tx || ty);
    const base = 224 * p.pace * paceScale;
    const top = base * (wantsSprint ? 1.33 : 1);
    const accel = 1500;
    p.vx += clamp(tx * top - p.vx, -accel * dt, accel * dt);
    p.vy += clamp(ty * top - p.vy, -accel * dt, accel * dt);
    p.x = clamp(p.x + p.vx * dt, PITCH.x + 8, PITCH.right - 8);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + 8, PITCH.bottom - 8);
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 24) {
      p.face = Math.atan2(p.vy, p.vx);
      p.runPhase += dt * speed * 0.055;
      if (Math.random() < dt * speed * 0.012) this.splash(p.x, p.y + 12, 2);
    }
    if (wantsSprint) p.stamina = clamp(p.stamina - dt * 0.24, 0, 1);
    else p.stamina = clamp(p.stamina + dt * 0.13, 0, 1);
  }

  separatePlayers() {
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_RADIUS * 1.55;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }

  updateAmbient(dt) {
    for (const drop of this.rain) {
      drop.y += drop.v * dt;
      drop.x -= drop.v * 0.16 * dt;
      if (drop.y > 730) { drop.y = -20; drop.x = Math.random() * 1400; }
      if (drop.x < -20) drop.x = 1300;
    }
    for (const s of this.splashes) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt;
    }
    this.splashes = this.splashes.filter((s) => s.life > 0);
    for (const c of this.confetti) {
      c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt;
      c.vy += 300 * dt; c.vx *= Math.exp(-1.4 * dt); c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 740);
    if (this.bannerT > 0) this.bannerT -= dt;
    for (const p of this.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.stun = Math.max(0, p.stun - dt);
      p.dive = Math.max(0, p.dive - dt);
    }
  }

  tickClock(dt) {
    if (this.state !== "play") return;
    this.elapsed += dt;
    this.clock = Math.max(0, this.matchLength - this.elapsed);
    if (this.clock <= 0) {
      this.state = "fulltime";
      this.banner = null;
      this.bannerT = 0;
      this.audio.whistle(3);
      this.audio.crowdSwell(0.8);
    }
  }

  resultText() {
    if (this.score[0] > this.score[1]) return "CYAN COMETS WIN";
    if (this.score[1] > this.score[0]) return "MAGENTA VIPERS WIN";
    return "HONOURS EVEN";
  }
}
