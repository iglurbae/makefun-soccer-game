// The brains: teammates hold a shape and support the carrier, opponents press the
// ball and mark runners, and keepers guard their line and dive at shots. The AI only
// picks a target point for each player; physics.js does the moving.
import {
  PITCH,
  PITCH_BOTTOM,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
} from './config.js';
import { clamp, distance, keeperDive } from './physics.js';

/** The player on `team` nearest the ball. */
export function nearestToBall(players, team, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/**
 * Where a teammate should stand: their formation spot, shifted up the pitch with
 * the ball, and pulled toward the carrier when the team has it, so a pass always
 * has a runner to hit.
 */
export function supportTarget(player, ball, teamAttack) {
  const shift = (ball.x - PITCH_CENTRE_X) * 0.28 * teamAttack;
  let x = clamp(player.homeX + shift, PITCH_LEFT + 30, PITCH_RIGHT - 30);
  let y = player.homeY + (ball.y - PITCH_CENTRE_Y) * 0.22;
  if (ball.owner && ball.owner.team === player.team) {
    const spread = player.role === 'FW' ? 0.45 : 0.22;
    x += (player.homeX - ball.x) * spread * 0.4;
    y += (player.homeY - ball.y) * spread * 0.4;
    if (player.role === 'FW') x += teamAttack * 90;
  }
  return { x: clamp(x, PITCH_LEFT + 24, PITCH_RIGHT - 24), y: clamp(y, PITCH_TOP + 24, PITCH_BOTTOM - 24) };
}

/**
 * Where a defender should stand: the two nearest press the carrier, the rest drop
 * between the ball and their own goal and pick up the nearest runner.
 */
export function defendTarget(player, ball, ownGoalX, opponents) {
  const goalY = PITCH_CENTRE_Y;
  const betweenX = ownGoalX + (ball.x - ownGoalX) * 0.35;
  const betweenY = goalY + (ball.y - goalY) * 0.35;
  let x = clamp(betweenX + (player.homeX - PITCH_CENTRE_X) * 0.3, PITCH_LEFT + 24, PITCH_RIGHT - 24);
  let y = clamp(betweenY + (player.homeY - PITCH_CENTRE_Y) * 0.45, PITCH_TOP + 24, PITCH_BOTTOM - 24);
  if (ball.owner && ball.owner.team !== player.team) {
    const carrier = ball.owner;
    const d = distance(player.x, player.y, carrier.x, carrier.y);
    if (player.role !== 'GK' && d < 260) {
      x = carrier.x;
      y = carrier.y;
    }
  }
  return { x, y };
}

/**
 * The keeper's post: on the line between the ball and the centre of the goal, a
 * step off the line, tracking the ball sideways. When a shot is flying at the
 * goal, dive at it.
 */
export function keeperTarget(keeper, ball, ownGoalX) {
  const lineX = ownGoalX + (ownGoalX < PITCH_CENTRE_X ? 26 : -26);
  const t = clamp((ball.x - ownGoalX) / (PITCH_CENTRE_X - ownGoalX || 1), 0, 1);
  const y = PITCH_CENTRE_Y + (ball.y - PITCH_CENTRE_Y) * 0.42 * (1 - t * 0.4);
  if (!ball.owner && Math.hypot(ball.vx, ball.vy) > 380) {
    const headingHome = ownGoalX < PITCH_CENTRE_X ? ball.vx < 0 : ball.vx > 0;
    const nearGoal = Math.abs(ball.x - ownGoalX) < 420;
    const onTarget = Math.abs(ball.y - PITCH_CENTRE_Y) < PITCH.goalHalf + 60;
    if (headingHome && nearGoal && onTarget) keeperDive(keeper, ball);
  }
  return { x: lineX, y: clamp(y, PITCH_CENTRE_Y - 120, PITCH_CENTRE_Y + 120) };
}

/**
 * The AI carrier's decision, taken a few times a second: shoot when close and
 * central, pass when a teammate is better placed, else dribble up the pitch.
 * Returns 'shoot' | 'pass' | null, and the pass target when it says pass.
 */
export function aiCarrierDecision(carrier, teammates, ball, attack, rng) {
  const goalX = attack === 1 ? PITCH_RIGHT : PITCH_LEFT;
  const distGoal = Math.abs(goalX - carrier.x);
  const central = Math.abs(carrier.y - PITCH_CENTRE_Y) < 170;
  if (distGoal < 300 && central) return { action: 'shoot' };
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * attack;
    if (forward < -20) continue;
    const mateGoal = Math.abs(goalX - mate.x);
    const score = (distGoal - mateGoal) * 1.4 + forward * 0.3 + rng.next() * 30;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best && bestScore > 60) return { action: 'pass', target: best };
  return { action: null };
}

/** A point just inside the goal mouth to aim a shot at, with a little error. */
export function aimAtGoal(attack, rng) {
  const goalX = attack === 1 ? PITCH_RIGHT - 6 : PITCH_LEFT + 6;
  const pick = rng.next();
  const y = pick < 0.5
    ? PITCH_CENTRE_Y + (rng.next() < 0.5 ? -1 : 1) * (PITCH.goalHalf - 18)
    : PITCH_CENTRE_Y + (rng.next() - 0.5) * 60;
  return { x: goalX, y };
}
