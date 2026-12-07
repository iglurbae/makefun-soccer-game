// Ball and player movement: acceleration, friction, dribbling, kicks, shots with
// lift and curve, tackles, keeper saves and the goal-line rules. Nothing here knows
// about screens, input or drawing; it only moves bodies and reports what happened.
import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_STOP_SPEED,
  KEEPER_DIVE_SPEED,
  PASS_SPEED,
  PITCH,
  PITCH_BOTTOM,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
  PLAYER_ACCEL,
  PLAYER_DRIBBLE_SPEED,
  PLAYER_MAX_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPRINT_SPEED,
  SHOT_LIFT,
  SHOT_SPEED,
  SPRINT_DRAIN,
  SPRINT_REGEN,
  TACKLE_HOLD_SECONDS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return { x: PITCH_CENTRE_X, y: PITCH_CENTRE_Y, z: 0, vz: 0, vx: 0, vy: 0, curve: 0, owner: null, noTrap: null, noTrapTimer: 0, passReceiver: null, passTimer: 0, trail: [] };
}

/** A fresh player on `team` at a formation spot. */
export function createPlayer(team, spot, index) {
  const x = team.attack === 1
    ? PITCH_LEFT + spot.x * PITCH.width
    : PITCH_RIGHT - spot.x * PITCH.width;
  return {
    team: team.key,
    role: spot.role,
    number: spot.number,
    index,
    homeX: x,
    homeY: PITCH_TOP + spot.y * PITCH.height,
    x,
    y: PITCH_TOP + spot.y * PITCH.height,
    vx: 0,
    vy: 0,
    stamina: 100,
    sprinting: false,
    facing: team.attack,
    tackleTimer: 0,
    diveTimer: 0,
    diveDelay: 0,
    diveDir: 0,
    diveVx: 0,
    diveVy: 0,
    speedFlash: 0,
  };
}

/**
 * Steer one player toward `tx, ty` for a step. Sprinting spends stamina and is only
 * fast while stamina lasts; a tired player is slower than a fresh one.
 */
export function movePlayer(player, tx, ty, dt, wantSprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  let top = PLAYER_MAX_SPEED;
  if (player.stamina < 25) top *= 0.82;
  player.sprinting = false;
  if (wantSprint && player.stamina > 1 && dist > 8) {
    top = PLAYER_SPRINT_SPEED;
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
    player.sprinting = true;
  } else {
    player.stamina = Math.min(100, player.stamina + SPRINT_REGEN * dt);
  }
  if (dist > 1) {
    const ax = (dx / dist) * PLAYER_ACCEL;
    const ay = (dy / dist) * PLAYER_ACCEL;
    player.vx += ax * dt;
    player.vy += ay * dt;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > top) {
      player.vx = (player.vx / speed) * top;
      player.vy = (player.vy / speed) * top;
    }
    player.facing = Math.abs(dx) > 4 ? Math.sign(dx) : player.facing;
  } else {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  }
  if (player.diveDelay > 0) {
    player.diveDelay -= dt;
    if (player.diveDelay <= 0) {
      player.diveTimer = 0.42;
      player.diveVx = Math.sign(player.facing || 1) * 40;
      player.diveVy = player.diveDir * KEEPER_DIVE_SPEED;
    }
  }
  if (player.diveTimer > 0) {
    player.diveTimer -= dt;
    player.vx = player.diveVx;
    player.vy = player.diveVy;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH_LEFT - 4, PITCH_RIGHT + 4);
  player.y = clamp(player.y, PITCH_TOP - 4, PITCH_BOTTOM + 4);
  if (player.speedFlash > 0) player.speedFlash -= dt;
}

/**
 * The keeper's burst sideways to meet a shot: a dive, not a run. A keeper reacts,
 * then dives: the short delay is what a well-placed shot from close in beats.
 */
export function keeperDive(keeper, ball) {
  if (keeper.diveTimer > 0 || keeper.diveDelay > 0) return;
  keeper.diveDelay = 0.2;
  keeper.diveDir = ball.y > keeper.y ? 1 : -1;
}

/** Keep every player out of every other player's space. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * A pass along the ground to a point: the ball travels and arrives catchable, so a
 * well-weighted pass beats chasing the ball carrier. The passer cannot trap their
 * own pass back for a beat, or the ball would never leave their feet.
 */
export function kickPass(ball, player, toX, toY) {
  const dx = toX - player.x;
  const dy = toY - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(PASS_SPEED, 260 + dist * 0.55);
  ball.owner = null;
  ball.noTrap = player;
  ball.noTrapTimer = 0.35;
  ball.passReceiver = null;
  ball.passTimer = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.curve = 0;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  return EVENT_KICK;
}

/**
 * A shot at the goal: fast, lifted off the ground so it reads at speed, with a
 * little curve away from the shooter's foot.
 */
export function kickShot(ball, player, toX, toY, power) {
  const dx = toX - player.x;
  const dy = toY - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = SHOT_SPEED * (0.82 + 0.36 * power);
  ball.owner = null;
  ball.noTrap = player;
  ball.noTrapTimer = 0.35;
  ball.passReceiver = null;
  ball.passTimer = 0;
  ball.z = 2;
  ball.vz = SHOT_LIFT * (0.7 + 0.6 * power);
  ball.curve = (player.y > PITCH_CENTRE_Y ? -1 : 1) * 26 * power;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  return EVENT_KICK;
}

/**
 * Advance the ball one step. Returns goal/save events. The ball bounces off the
 * touchlines, and off the goal line outside the mouth; inside the mouth it is a goal.
 */
export function stepBall(ball, players, dt) {
  let events = EVENT_NONE;
  if (ball.noTrapTimer > 0) ball.noTrapTimer -= dt;
  if (ball.passTimer > 0) ball.passTimer -= dt;
  if (ball.owner) {
    const owner = ball.owner;
    const ahead = 16;
    const speed = Math.hypot(owner.vx, owner.vy);
    const nx = speed > 20 ? owner.vx / speed : owner.facing;
    const ny = speed > 20 ? owner.vy / speed : 0;
    ball.x = owner.x + nx * ahead;
    ball.y = owner.y + ny * ahead;
    ball.z = 0;
    ball.vz = 0;
    ball.vx = 0;
    ball.vy = 0;
  } else {
    if (ball.curve !== 0) {
      const perp = ball.vx === 0 && ball.vy === 0 ? 0 : (-ball.vy / ballSpeed(ball)) * ball.curve;
      const perpy = ball.vx === 0 && ball.vy === 0 ? 0 : (ball.vx / ballSpeed(ball)) * ball.curve;
      ball.vx += perp * dt;
      ball.vy += perpy * dt;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0) {
      ball.vz -= 620 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const drag = Math.exp(-BALL_FRICTION * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ballSpeed(ball) < BALL_STOP_SPEED && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
    if (ball.y < PITCH_TOP + BALL_RADIUS) {
      ball.y = PITCH_TOP + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y > PITCH_BOTTOM - BALL_RADIUS) {
      ball.y = PITCH_BOTTOM - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    const inMouth = Math.abs(ball.y - PITCH_CENTRE_Y) < PITCH.goalHalf;
    if (ball.x < PITCH_LEFT - PITCH.goalDepth) {
      if (inMouth && ball.z < 64) events |= EVENT_GOAL_AWAY;
      else {
        ball.x = PITCH_LEFT - PITCH.goalDepth;
        ball.vx = Math.abs(ball.vx) * 0.5;
      }
    } else if (ball.x > PITCH_RIGHT + PITCH.goalDepth) {
      if (inMouth && ball.z < 64) events |= EVENT_GOAL_HOME;
      else {
        ball.x = PITCH_RIGHT + PITCH.goalDepth;
        ball.vx = -Math.abs(ball.vx) * 0.5;
      }
    }
  }
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 7) ball.trail.pop();
  return events;
}

/**
 * A loose ball near a player's feet is trapped. A keeper facing a fast shot
 * smothers it instead: a save, with the ball parried wide.
 */
export function tryTrap(ball, players) {
  if (ball.owner) return EVENT_NONE;
  let events = EVENT_NONE;
  for (const player of players) {
    if (ball.noTrapTimer > 0 && player === ball.noTrap) continue;
    // While a pass is travelling, only its intended receiver may trap it for
    // the passing team: a teammate wandering into the lane does not steal a
    // pass meant for someone else. Opponents may still intercept.
    if (ball.passTimer > 0 && ball.passReceiver && player.team === ball.passReceiver.team && player !== ball.passReceiver) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d > PLAYER_RADIUS + BALL_RADIUS + 2) continue;
    if (ball.z > 26) continue;
    const speed = ballSpeed(ball);
    if (player.role === 'GK' && speed > 300) {
      const away = player.team === 'home' ? 1 : -1;
      ball.vx = away * 260;
      ball.vy = (ball.y - PITCH_CENTRE_Y) * 2.2;
      ball.vz = 90;
      ball.x = player.x + away * (PLAYER_RADIUS + BALL_RADIUS + 2);
      events |= EVENT_SAVE;
      continue;
    }
    if (speed < 520) {
      ball.owner = player;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
      break;
    }
  }
  return events;
}

/**
 * An opponent glued to the carrier for a short hold wins the ball loose: pressing
 * is rewarded, but a tackle never teleports the ball to the tackler's feet.
 */
export function tryTackles(ball, players, dt, rng) {
  if (!ball.owner) return EVENT_NONE;
  const carrier = ball.owner;
  for (const player of players) {
    if (player.team === carrier.team || player.role === 'GK') continue;
    if (distance(player.x, player.y, carrier.x, carrier.y) < PLAYER_RADIUS + 12) {
      player.tackleTimer += dt;
      if (player.tackleTimer >= TACKLE_HOLD_SECONDS) {
        player.tackleTimer = 0;
        const away = carrier.x < PITCH_CENTRE_X ? 1 : -1;
        ball.owner = null;
        ball.vx = away * 150 + (rng.next() - 0.5) * 120;
        ball.vy = (rng.next() - 0.5) * 160;
        ball.z = 0;
        return EVENT_TACKLE;
      }
    } else {
      player.tackleTimer = 0;
    }
  }
  return EVENT_NONE;
}

/** Cap a dribbling carrier's speed so a run with the ball is slower than a run without it. */
export function limitDribble(player) {
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > PLAYER_DRIBBLE_SPEED) {
    player.vx = (player.vx / speed) * PLAYER_DRIBBLE_SPEED;
    player.vy = (player.vy / speed) * PLAYER_DRIBBLE_SPEED;
  }
}
