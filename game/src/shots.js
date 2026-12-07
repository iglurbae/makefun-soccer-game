// The screenshot scenes behind ?shot=cover|pass|goal|fulltime. Each one plays the
// real match forward from a fresh, seeded state, so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** Silence in shot mode: no AudioContext is created while staging frames. */
export const silentAudio = {
  cheer() {},
  whistle() {},
  kick() {},
  pass() {},
  tackle() {},
  save() {},
};

/** Steer the controlled Harbor player toward `tx, ty`. */
function driverMove(match, tx, ty) {
  const player = match.state.controlled;
  if (!player) return { x: 0, y: 0 };
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function stageCover(match) {
  match.reset();
  for (let i = 0; i < 0.3 / SAMPLE; i += 1) match.step(SAMPLE, { x: 0, y: 0 }, false);
  return { screen: SCREEN_PLAY };
}

function stagePass(match) {
  // A real build-up: the forward lays it back to the left defender in space,
  // the defender carries it up the wing, then slips it forward to the forward
  // running ahead. If the move breaks down, fall back to a single pass from
  // the kickoff.
  for (const plan of ['move', 'direct']) {
    match.reset();
    let stage = plan === 'move' ? 'first-pass' : 'direct';
    let afterPass = 0;
    let passed = false;
    for (let step = 0; step < 30 / SAMPLE; step += 1) {
      const state = match.state;
      if (state.phase !== PHASE_PLAY) {
        match.step(SAMPLE, { x: 0, y: 0 }, false);
        continue;
      }
      const carrier = state.ball.owner;
      if (carrier && carrier.team === 'away') break;
      if (stage === 'first-pass') {
        if (carrier && carrier.team === 'home') {
          // Click on the left defender's corner: a safe ball back, away from
          // the midfielder pressing the kickoff.
          match.click(PITCH_LEFT + 210, PITCH_TOP + 130);
          stage = 'wait-receive';
        }
      } else if (stage === 'wait-receive') {
        if (carrier && carrier.team === 'home' && carrier.number === 2) stage = 'carry';
        else if (!carrier) match.step(SAMPLE, driverMove(match, state.ball.x, state.ball.y), false);
        if (stage === 'wait-receive') continue;
      }
      if (stage === 'carry') {
        if (carrier && carrier.team === 'home' && carrier === state.controlled) {
          if (carrier.x > PITCH_CENTRE_X + 120) {
            match.keyPass();
            passed = true;
            stage = 'done';
          } else {
            match.step(SAMPLE, driverMove(match, PITCH_CENTRE_X + 280, PITCH_TOP + 130), true);
            continue;
          }
        } else if (!carrier) {
          match.step(SAMPLE, driverMove(match, state.ball.x, state.ball.y), false);
          continue;
        }
      }
      if (stage === 'direct') {
        if (carrier && carrier.team === 'home' && carrier === state.controlled) {
          match.keyPass();
          passed = true;
          stage = 'done';
        }
      }
      if (stage === 'done') {
        match.step(SAMPLE, { x: 0, y: 0 }, false);
        afterPass += SAMPLE;
        if (afterPass >= 0.35) return { screen: SCREEN_PLAY };
      } else {
        match.step(SAMPLE, { x: 0, y: 0 }, false);
      }
    }
    if (passed) return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_PLAY };
}

function stageGoal(match) {
  match.reset();
  const state = match.state;
  for (let i = 0; i < 1.2 / SAMPLE; i += 1) match.step(SAMPLE, { x: 0, y: 0 }, false);
  const ball = state.ball;
  ball.owner = null;
  ball.x = PITCH_RIGHT - 330;
  ball.y = PITCH_CENTRE_Y + 68;
  ball.z = 2;
  ball.vz = 150;
  ball.vx = 720;
  ball.vy = -12;
  ball.curve = 0;
  for (let i = 0; i < 4 / SAMPLE; i += 1) {
    match.step(SAMPLE, { x: 0, y: 0 }, false);
    if (state.phase === PHASE_GOAL && state.phaseTimer < 2.6) break;
  }
  return { screen: SCREEN_PLAY };
}

function stageFullTime(match) {
  match.reset();
  const state = match.state;
  state.scoreHome = 2;
  state.scoreAway = 1;
  state.shotsHome = 9;
  state.shotsAway = 6;
  state.passesHome = 27;
  state.passesAway = 21;
  state.clock = 2.5;
  for (let i = 0; i < 12 / SAMPLE; i += 1) {
    match.step(SAMPLE, { x: 0, y: 0 }, false);
    if (state.phase === PHASE_FULLTIME) break;
  }
  return { screen: SCREEN_OVER };
}

/**
 * Set `match` to the named scene (cover, pass, goal or fulltime; any other name is
 * cover) and return the screen to draw over it.
 */
export function stageShot(name, match) {
  if (name === 'pass') return stagePass(match);
  if (name === 'goal') return stageGoal(match);
  if (name === 'fulltime') return stageFullTime(match);
  return stageCover(match);
}
