// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and
// full time.
//
// ?seed=N fixes the match. ?shot=cover|pass|goal|fulltime (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, PHASE_FULLTIME, PHASE_TITLE } from './match.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { silentAudio, stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_TIME = 1.5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const audio = shot ? silentAudio : createAudio();
const match = createMatch(rng, audio);
const renderer = createRenderer(canvas);

function runShot(name) {
  window.__match = match;
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, SHOT_TIME, match.resultLine());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  match.reset();
  match.state.phase = PHASE_TITLE;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    match.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Harbor Lanterns against Ember Rovers.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PASS) match.keyPass();
      if (actions & ACTION_SHOOT) match.keyShoot();
      if (actions & ACTION_SWITCH) match.switchPlayer();
      const click = input.takeClick();
      if (click) {
        audio.unlock();
        match.click(click.x, click.y);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_PLAY) {
          match.step(STEP, input.direction(), input.sprinting());
          if (match.state.phase === PHASE_FULLTIME) {
            screen = SCREEN_OVER;
            announce(`Full time. Harbor ${match.state.scoreHome}, Ember ${match.state.scoreAway}. ${match.resultLine()}`);
          }
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, screen, now / 1000, match.resultLine());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('mousedown', () => audio.unlock());
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  window.__match = match;
  window.__screen = () => screen;
  announce('Lantern Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
