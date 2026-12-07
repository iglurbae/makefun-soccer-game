// The match: kickoff, play, goal celebration and full time, the clock, the score,
// who the player controls, and when the AI decides. Physics moves bodies, the AI
// picks targets, and this file decides what a match means.
import {
  FORMATION,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_PAUSE_SECONDS,
  MATCH_SECONDS,
  PITCH_BOTTOM,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
  TEAMS,
} from './config.js';
import {
  EVENT_GOAL_AWAY,
  EVENT_GOAL_HOME,
  EVENT_SAVE,
  EVENT_TACKLE,
  clamp,
  createBall,
  createPlayer,
  kickPass,
  kickShot,
  limitDribble,
  movePlayer,
  separatePlayers,
  stepBall,
  tryTackles,
  tryTrap,
} from './physics.js';
import {
  aiCarrierDecision,
  aimAtGoal,
  defendTarget,
  keeperTarget,
  nearestToBall,
  supportTarget,
} from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const CONFETTI_COLORS = ['#fbbf24', '#38bdf8', '#f87171', '#4ade80', '#f472b6', '#f8fafc'];

function buildPlayers() {
  const players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    FORMATION.forEach((spot, index) => {
      players.push(createPlayer(team, spot, players.length));
    });
  }
  return players;
}

function teamPlayers(players, teamKey) {
  return players.filter((player) => player.team === teamKey);
}

function formatClock(secondsLeft) {
  const total = Math.max(0, secondsLeft);
  const shown = (total / MATCH_SECONDS) * 90;
  const minutes = Math.floor(shown);
  const seconds = Math.floor((shown - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createMatch(rng, audio) {
  const state = {
    players: buildPlayers(),
    ball: createBall(),
    scoreHome: 0,
    scoreAway: 0,
    shotsHome: 0,
    shotsAway: 0,
    passesHome: 0,
    passesAway: 0,
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    kickoffTeam: 'home',
    controlled: null,
    goalTeam: null,
    goalScorer: null,
    confetti: [],
    crowdExcitement: 0,
    aiTimer: 0,
    aiPlan: null,
    keeperHoldTimer: 0,
    controlTimer: 0,
    lastKickTeam: null,
  };

  function placeForKickoff(kickingTeam) {
    state.players = buildPlayers();
    state.ball = createBall();
    const kickers = teamPlayers(state.players, kickingTeam);
    const forward = kickers.find((player) => player.role === 'FW');
    const attack = TEAMS[kickingTeam].attack;
    forward.x = PITCH_CENTRE_X - attack * 22;
    forward.y = PITCH_CENTRE_Y + 44;
    forward.vx = 0;
    forward.vy = 0;
    state.ball.owner = forward;
    state.controlled = kickingTeam === 'home' ? forward : nearestOutfield(state.players, 'home');
    state.aiTimer = 0;
    state.aiPlan = null;
    state.keeperHoldTimer = 0;
  }

  function nearestOutfield(players, teamKey) {
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== teamKey || player.role === 'GK') continue;
      const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  function spawnConfetti(goalX) {
    state.confetti = [];
    for (let i = 0; i < 160; i += 1) {
      state.confetti.push({
        x: goalX + (rng.next() - 0.5) * 120,
        y: PITCH_CENTRE_Y + (rng.next() - 0.5) * 160,
        vx: (rng.next() - 0.5) * 260,
        vy: -rng.next() * 320 - 60,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 4 + rng.next() * 5,
        life: 1.6 + rng.next() * 1.2,
        spin: rng.next() * 6 - 3,
      });
    }
  }

  function onGoal(scoringTeam) {
    if (scoringTeam === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.goalTeam = scoringTeam;
    state.goalScorer = state.ball.owner;
    state.phase = PHASE_GOAL;
    state.phaseTimer = GOAL_CELEBRATION_SECONDS;
    state.crowdExcitement = 1;
    const goalX = scoringTeam === 'home' ? PITCH_RIGHT : PITCH_LEFT;
    spawnConfetti(goalX);
    audio.cheer();
    audio.whistle('goal');
    state.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  }

  function startKickoff() {
    placeForKickoff(state.kickoffTeam);
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE_SECONDS;
  }

  function endMatch() {
    state.phase = PHASE_FULLTIME;
    state.phaseTimer = 0;
    state.crowdExcitement = 0;
    audio.whistle('fulltime');
  }

  function updateControlled(dt) {
    state.controlTimer -= dt;
    const ball = state.ball;
    if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') {
      state.controlled = ball.owner;
      return;
    }
    if (state.controlTimer > 0) return;
    state.controlTimer = 0.25;
    const next = nearestOutfield(state.players, 'home');
    if (next) state.controlled = next;
  }

  function choosePassTarget(from, clickX, clickY) {
    const mates = teamPlayers(state.players, 'home').filter((p) => p !== from && p.role !== 'GK');
    const dx = clickX - from.x;
    const dy = clickY - from.y;
    const len = Math.hypot(dx, dy) || 1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const mx = mate.x - from.x;
      const my = mate.y - from.y;
      const mLen = Math.hypot(mx, my) || 1;
      const align = (dx * mx + dy * my) / (len * mLen);
      const distToClick = Math.hypot(mate.x - clickX, mate.y - clickY);
      const score = align * 2 - distToClick / 500;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function playerShoot(player, targetX, targetY) {
    const goalX = TEAMS[player.team].attack === 1 ? PITCH_RIGHT : PITCH_LEFT;
    const dist = Math.abs(goalX - player.x);
    const power = Math.max(0.35, Math.min(1, 1 - dist / 750));
    kickShot(state.ball, player, targetX, targetY, power);
    if (player.team === 'home') state.shotsHome += 1;
    else state.shotsAway += 1;
    state.lastKickTeam = player.team;
    audio.kick(power);
  }

  function playerPass(player, targetX, targetY) {
    const leadX = targetX + (targetX - player.x) * 0.12;
    const leadY = targetY + (targetY - player.y) * 0.12;
    kickPass(state.ball, player, leadX, leadY);
    const mates = teamPlayers(state.players, player.team);
    let receiver = null;
    let bestDist = Infinity;
    for (const mate of mates) {
      if (mate === player) continue;
      const d = Math.hypot(mate.x - targetX, mate.y - targetY);
      if (d < bestDist) {
        bestDist = d;
        receiver = mate;
      }
    }
    state.ball.passReceiver = receiver;
    state.ball.passTimer = 0.6;
    if (player.team === 'home') state.passesHome += 1;
    else state.passesAway += 1;
    state.lastKickTeam = player.team;
    audio.pass();
  }

  function updateAiCarrier(dt) {
    const carrier = state.ball.owner;
    if (!carrier || carrier.team !== 'away') {
      state.aiPlan = null;
      return;
    }
    state.aiTimer -= dt;
    if (state.aiTimer > 0 && state.aiPlan) return;
    state.aiTimer = 0.3;
    const mates = teamPlayers(state.players, 'away');
    const decision = aiCarrierDecision(carrier, mates, state.ball, TEAMS.away.attack, rng);
    if (decision.action === 'shoot') {
      const aim = aimAtGoal(TEAMS.away.attack, rng);
      playerShoot(carrier, aim.x, aim.y);
      state.aiPlan = null;
    } else if (decision.action === 'pass') {
      playerPass(carrier, decision.target.x, decision.target.y);
      state.aiPlan = null;
    } else {
      state.aiPlan = {
        x: clamp(carrier.x + TEAMS.away.attack * 150, PITCH_LEFT + 30, PITCH_RIGHT - 30),
        y: clamp(carrier.y + (PITCH_CENTRE_Y - carrier.y) * 0.25, PITCH_TOP + 30, PITCH_BOTTOM - 30),
      };
    }
  }

  function updateKeeperClearance(dt) {
    const carrier = state.ball.owner;
    if (!carrier || carrier.role !== 'GK') {
      state.keeperHoldTimer = 0;
      return;
    }
    state.keeperHoldTimer += dt;
    if (state.keeperHoldTimer < 0.8) return;
    state.keeperHoldTimer = 0;
    const mates = teamPlayers(state.players, carrier.team).filter((p) => p.role === 'DF');
    const target = mates.length > 0 ? mates[0] : null;
    if (target) playerPass(carrier, target.x, target.y);
  }

  function stepPlay(dt, move, sprint) {
    state.clock -= dt;
    state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.25);
    updateControlled(dt);
    updateAiCarrier(dt);
    updateKeeperClearance(dt);

    const ball = state.ball;
    // A loose ball is contested: each team's nearest outfield player chases it.
    const chasers = {};
    if (!ball.owner) {
      for (const teamKey of ['home', 'away']) {
        let best = null;
        let bestDist = Infinity;
        for (const player of state.players) {
          if (player.team !== teamKey || player.role === 'GK') continue;
          const d = Math.hypot(player.x - ball.x, player.y - ball.y);
          if (d < bestDist) {
            bestDist = d;
            best = player;
          }
        }
        chasers[teamKey] = best;
      }
    }
    for (const player of state.players) {
      let target;
      let wantSprint = false;
      if (player === state.controlled) {
        if (ball.owner === player) limitDribble(player);
        target = {
          x: player.x + move.x * 60,
          y: player.y + move.y * 60,
        };
        wantSprint = sprint;
        if (move.x === 0 && move.y === 0) {
          player.vx *= Math.max(0, 1 - 10 * dt);
          player.vy *= Math.max(0, 1 - 10 * dt);
        }
        movePlayer(player, target.x, target.y, dt, wantSprint);
        continue;
      }
      if (player.role === 'GK') {
        const ownGoalX = TEAMS[player.team].goalX;
        target = keeperTarget(player, ball, ownGoalX);
      } else if (!ball.owner && ball.passReceiver === player) {
        // The intended receiver runs to meet the pass, not to their shape.
        target = { x: ball.x, y: ball.y };
      } else if (!ball.owner && chasers[player.team] === player) {
        target = { x: ball.x, y: ball.y };
      } else if (ball.owner === player) {
        if (state.aiPlan && player.team === 'away') target = state.aiPlan;
        else target = { x: player.x + TEAMS[player.team].attack * 80, y: player.y };
        limitDribble(player);
      } else if (ball.owner && ball.owner.team === player.team) {
        target = supportTarget(player, ball, TEAMS[player.team].attack);
      } else {
        target = defendTarget(player, ball, TEAMS[player.team].goalX, state.players);
      }
      movePlayer(player, target.x, target.y, dt, false);
    }

    separatePlayers(state.players);
    let events = stepBall(ball, state.players, dt);
    events |= tryTrap(ball, state.players);
    events |= tryTackles(ball, state.players, dt, rng);
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_TACKLE) audio.tackle();
    if (events & EVENT_GOAL_HOME) onGoal('home');
    else if (events & EVENT_GOAL_AWAY) onGoal('away');

    if (state.phase === PHASE_PLAY && state.clock <= 0) {
      state.clock = 0;
      endMatch();
    }
  }

  function stepConfetti(dt) {
    for (const piece of state.confetti) {
      piece.vy += 300 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vx *= Math.max(0, 1 - 1.2 * dt);
      piece.life -= dt;
    }
    state.confetti = state.confetti.filter((piece) => piece.life > 0 && piece.y < PITCH_BOTTOM + 60);
  }

  return {
    state,
    formatClock,
    /** Begin a fresh match: kickoff to the home team. */
    reset() {
      state.scoreHome = 0;
      state.scoreAway = 0;
      state.shotsHome = 0;
      state.shotsAway = 0;
      state.passesHome = 0;
      state.passesAway = 0;
      state.clock = MATCH_SECONDS;
      state.kickoffTeam = 'home';
      state.goalTeam = null;
      state.confetti = [];
      state.crowdExcitement = 0;
      startKickoff();
    },
    /** One fixed step of the match, driven by the player's move input. */
    step(dt, move, sprint) {
      if (state.phase === PHASE_TITLE) return;
      if (state.phase === PHASE_KICKOFF) {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          state.phase = PHASE_PLAY;
          audio.whistle('kickoff');
        }
        return;
      }
      if (state.phase === PHASE_GOAL) {
        stepConfetti(dt);
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          if (state.clock <= 0) endMatch();
          else startKickoff();
        }
        return;
      }
      if (state.phase === PHASE_FULLTIME) {
        stepConfetti(dt);
        return;
      }
      stepPlay(dt, move, sprint);
    },
    /** A click while the controlled player has the ball: shoot at the goal when the
     * click lands in the attacking third, else pass toward the click. */
    click(clickX, clickY) {
      if (state.phase !== PHASE_PLAY) return;
      const player = state.controlled;
      if (!player || state.ball.owner !== player) return;
      const attackThird = TEAMS.home.attack === 1
        ? clickX > PITCH_RIGHT - 260
        : clickX < PITCH_LEFT + 260;
      if (attackThird) {
        playerShoot(player, clickX, clickY);
      } else {
        const target = choosePassTarget(player, clickX, clickY);
        if (target) playerPass(player, target.x, target.y);
      }
    },
    /** Keyboard pass: to the teammate best placed up the pitch. */
    keyPass() {
      if (state.phase !== PHASE_PLAY) return;
      const player = state.controlled;
      if (!player || state.ball.owner !== player) return;
      const mates = teamPlayers(state.players, 'home').filter((p) => p !== player && p.role !== 'GK');
      let best = null;
      let bestScore = -Infinity;
      for (const mate of mates) {
        const forward = (mate.x - player.x) * TEAMS.home.attack;
        const score = forward - Math.abs(mate.y - player.y) * 0.4 + rng.next() * 20;
        if (score > bestScore) {
          bestScore = score;
          best = mate;
        }
      }
      if (best) playerPass(player, best.x, best.y);
    },
    /** Keyboard shoot: at the far corner of the goal the team attacks. */
    keyShoot() {
      if (state.phase !== PHASE_PLAY) return;
      const player = state.controlled;
      if (!player || state.ball.owner !== player) return;
      const aim = aimAtGoal(TEAMS.home.attack, rng);
      playerShoot(player, aim.x, aim.y);
    },
    /** Cycle control to the next-nearest outfield player to the ball. */
    switchPlayer() {
      if (state.phase !== PHASE_PLAY) return;
      const sorted = teamPlayers(state.players, 'home')
        .filter((p) => p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y) - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
      if (sorted.length < 2) return;
      const current = sorted.indexOf(state.controlled);
      state.controlled = sorted[(current + 1) % sorted.length];
      state.controlTimer = 0.5;
    },
    /** The result line for the full-time screen. */
    resultLine() {
      if (state.scoreHome > state.scoreAway) return 'Harbor Lanterns win the Lantern Cup!';
      if (state.scoreAway > state.scoreHome) return 'Ember Rovers take the Lantern Cup.';
      return 'All square — the Lantern Cup is shared.';
    },
  };
}
