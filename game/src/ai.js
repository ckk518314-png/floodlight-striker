// Team AI: support runs, pressing, passing lanes, shooting and goalkeeping.
import { PITCH, DIFFICULTY, clamp, dist } from "./config.js";

function steer(world, p, tx, ty, sprint, dt, paceScale = 1) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 7) { world.movePlayer(p, 0, 0, false, dt, paceScale); return; }
  const ease = clamp(d / 70, 0.25, 1);
  world.movePlayer(p, (dx / d) * ease, (dy / d) * ease, sprint, dt, paceScale);
}

function nearestOpponent(world, p) {
  let best = null, bestD = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) { bestD = d; best = q; }
  }
  return { player: best, distance: bestD };
}

function bestPass(world, p) {
  const attackDir = p.team === 0 ? 1 : -1;
  let best = null, bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== p.team || mate === p || mate.role === "GK") continue;
    const forward = (mate.x - p.x) * attackDir;
    const openness = nearestOpponent(world, mate).distance;
    const lane = dist(p.x, p.y, mate.x, mate.y);
    const score = forward * 1.15 + openness * 0.9 - lane * 0.22 + Math.random() * 36;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function carrierDecision(world, p, dt) {
  const diff = DIFFICULTY[world.difficulty];
  const attackDir = p.team === 0 ? 1 : -1;
  const goalX = world.goalX(p.team);
  const goalDist = Math.abs(goalX - p.x);
  const pressure = nearestOpponent(world, p).distance;
  p.think -= dt;

  // Dribble toward goal, veering away from the nearest presser.
  let tx = goalX, ty = PITCH.cy + Math.sin(world.elapsed * 0.7 + p.id) * 70;
  const foe = nearestOpponent(world, p).player;
  if (foe && pressure < 120) {
    ty += (p.y < foe.y ? -1 : 1) * 90;
    tx -= attackDir * 30;
  }
  steer(world, p, tx, ty, goalDist < 420, dt, p.team === 1 ? diff.aiPace : 0.97);

  if (p.think > 0 || p.kickCd > 0) return;
  p.think = 0.28 + Math.random() * 0.3;

  const angleToGoal = Math.atan2(PITCH.cy + (Math.random() - 0.5) * 86 - p.y, goalX - p.x);
  if (goalDist < 330 && Math.abs(p.y - PITCH.cy) < 235) {
    const quality = p.team === 1 ? diff.aiShot : 0.86;
    if (Math.random() < quality) {
      world.shoot(p, angleToGoal, clamp(0.45 + (330 - goalDist) / 420, 0.4, 0.95));
      return;
    }
  }
  if (pressure < 88 || Math.random() < 0.34) {
    const mate = bestPass(world, p);
    if (mate) world.passTo(p, mate);
  }
}

function goalkeeper(world, p, dt) {
  const diff = DIFFICULTY[world.difficulty];
  const ownX = world.ownGoalX(p.team);
  const inward = p.team === 0 ? 1 : -1;
  const ballThreat = Math.abs(world.ball.x - ownX) < 360;
  const tx = ownX + inward * (ballThreat ? 52 : 34);
  const ty = clamp(
    PITCH.cy + (world.ball.y - PITCH.cy) * 0.62,
    PITCH.cy - 92, PITCH.cy + 92,
  );
  steer(world, p, tx, ty, ballThreat, dt, p.team === 1 ? diff.aiPace : 0.98);
  p.face = Math.atan2(world.ball.y - p.y, world.ball.x - p.x);

  // Distribution: roll it out to a defender once settled.
  if (world.ball.owner === p) {
    p.think -= dt;
    if (p.think <= 0) {
      p.think = 0.7;
      const mate = bestPass(world, p);
      if (mate) world.passTo(p, mate);
    }
  }
}

function offBall(world, p, dt) {
  const diff = DIFFICULTY[world.difficulty];
  const owner = world.ball.owner;
  const myTeamHasBall = owner && owner.team === p.team;
  const attackDir = p.team === 0 ? 1 : -1;
  const home = world.homePos(p);
  const ballPull = clamp((world.ball.x - PITCH.cx) / PITCH.w, -0.5, 0.5);

  let tx = home.x + ballPull * 210 + (myTeamHasBall ? attackDir * 55 : -attackDir * 26);
  let ty = home.y + (world.ball.y - PITCH.cy) * 0.22;

  // Closest defender presses the carrier; the next one screens the lane.
  if (owner && owner.team !== p.team) {
    const defenders = world.players
      .filter((q) => q.team === p.team && q.role !== "GK")
      .sort((a, b) =>
        dist(a.x, a.y, owner.x, owner.y) - dist(b.x, b.y, owner.x, owner.y));
    const rank = defenders.indexOf(p);
    const pressRange = p.team === 1 ? 520 * diff.aiPress : 430;
    if (rank === 0 && dist(p.x, p.y, owner.x, owner.y) < pressRange) {
      tx = owner.x; ty = owner.y;
      if (dist(p.x, p.y, owner.x, owner.y) < 42 && Math.random() < dt * 2.6) {
        p.face = Math.atan2(owner.y - p.y, owner.x - p.x);
        world.tryTackle(p);
      }
    } else if (rank === 1) {
      tx = (owner.x + world.ownGoalX(p.team)) / 2;
      ty = (owner.y + PITCH.cy) / 2;
    }
  }

  // Chase a loose ball if nearest on the team.
  if (!owner && world.ball.passTarget?.team !== p.team) {
    const chasers = world.players
      .filter((q) => q.team === p.team && q.role !== "GK")
      .sort((a, b) =>
        dist(a.x, a.y, world.ball.x, world.ball.y) -
        dist(b.x, b.y, world.ball.x, world.ball.y));
    if (chasers[0] === p) { tx = world.ball.x; ty = world.ball.y; }
  }
  if (world.ball.passTarget === p) {
    tx = world.ball.x + world.ball.vx * 0.12;
    ty = world.ball.y + world.ball.vy * 0.12;
  }

  tx = clamp(tx, PITCH.x + 18, PITCH.right - 18);
  ty = clamp(ty, PITCH.y + 18, PITCH.bottom - 18);
  const urgent = dist(p.x, p.y, tx, ty) > 190;
  steer(world, p, tx, ty, urgent, dt, p.team === 1 ? diff.aiPace : 0.96);
}

export function updateAI(world, dt, humanPlayer) {
  for (const p of world.players) {
    if (p === humanPlayer) continue;
    if (p.role === "GK") { goalkeeper(world, p, dt); continue; }
    if (world.ball.owner === p) carrierDecision(world, p, dt);
    else offBall(world, p, dt);
  }
}
