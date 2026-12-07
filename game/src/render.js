// Everything the eye sees: the striped pitch and its markings, the goals and nets,
// the crowd in the stands, the players and their kits, the ball with its shadow and
// trail, the scoreboard, and the title, goal, pause and full-time banners.
import {
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  PALETTE,
  PITCH,
  PITCH_BOTTOM,
  PITCH_CENTRE_X,
  PITCH_CENTRE_Y,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { createRandom } from './random.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f8fafc', '#fbbf24', '#f87171', '#38bdf8', '#4ade80', '#f472b6', '#a78bfa', '#fca5a5', '#fde68a', '#93c5fd'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(20261207);
  const crowd = [];
  for (let i = 0; i < 420; i += 1) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) {
      x = 14 + rng.next() * 72;
      y = 70 + rng.next() * 580;
    } else if (side === 1) {
      x = 1194 + rng.next() * 72;
      y = 70 + rng.next() * 580;
    } else if (side === 2) {
      x = 100 + rng.next() * 1080;
      y = 656 + rng.next() * 52;
    } else {
      x = 100 + rng.next() * 1080;
      y = 60 + rng.next() * 16;
    }
    crowd.push({ x, y, color: CROWD_COLORS[Math.floor(rng.next() * CROWD_COLORS.length)], phase: rng.next() * Math.PI * 2, size: 3 + rng.next() * 2.5 });
  }
  const flags = [];
  for (let i = 0; i < 26; i += 1) {
    flags.push({ x: 110 + i * 42, y: 648, color: CROWD_COLORS[i % CROWD_COLORS.length], phase: rng.next() * Math.PI * 2 });
  }

  function drawCrowd(time, excitement) {
    const jump = excitement * 5;
    for (const person of crowd) {
      const bob = Math.sin(time * 2.2 + person.phase) * (1 + jump) + (excitement > 0.4 ? Math.abs(Math.sin(time * 9 + person.phase)) * 6 : 0);
      ctx.fillStyle = person.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(person.x, person.y + bob * 0.4, person.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const flag of flags) {
      const wave = Math.sin(time * 3 + flag.phase) * 4;
      ctx.strokeStyle = flag.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(flag.x, flag.y);
      ctx.lineTo(flag.x + 6 + wave, flag.y - 14);
      ctx.stroke();
    }
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = PALETTE.standEdge;
    ctx.fillRect(PITCH_LEFT - 8, PITCH_TOP - 8, PITCH.width + 16, PITCH.height + 16);
    const stripeWidth = PITCH.width / 12;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH_LEFT + i * stripeWidth, PITCH_TOP, stripeWidth + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(PITCH_CENTRE_X, PITCH_TOP);
    ctx.lineTo(PITCH_CENTRE_X, PITCH_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH.centreRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      const boxX = side === -1 ? PITCH_LEFT : PITCH_RIGHT - PITCH.boxDepth;
      ctx.strokeRect(boxX, PITCH_CENTRE_Y - PITCH.boxHalf, PITCH.boxDepth, PITCH.boxHalf * 2);
      const sixX = side === -1 ? PITCH_LEFT : PITCH_RIGHT - PITCH.sixDepth;
      ctx.strokeRect(sixX, PITCH_CENTRE_Y - PITCH.sixHalf, PITCH.sixDepth, PITCH.sixHalf * 2);
      const spotX = side === -1 ? PITCH_LEFT + PITCH.spotDistance : PITCH_RIGHT - PITCH.spotDistance;
      ctx.beginPath();
      ctx.arc(spotX, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spotX, PITCH_CENTRE_Y, 26, side === -1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === -1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.lineSoft;
    for (const [cx, cy, start] of [
      [PITCH_LEFT, PITCH_TOP, 0],
      [PITCH_RIGHT, PITCH_TOP, Math.PI / 2],
      [PITCH_LEFT, PITCH_BOTTOM, -Math.PI / 2],
      [PITCH_RIGHT, PITCH_BOTTOM, Math.PI],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [-1, 1]) {
      const goalX = side === -1 ? PITCH_LEFT : PITCH_RIGHT;
      const outerX = side === -1 ? goalX - PITCH.goalDepth : goalX;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(outerX, PITCH_CENTRE_Y - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        const y = PITCH_CENTRE_Y - PITCH.goalHalf + (i * PITCH.goalHalf * 2) / 6;
        ctx.beginPath();
        ctx.moveTo(outerX, y);
        ctx.lineTo(outerX + PITCH.goalDepth, y);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i += 1) {
        const x = outerX + (i * PITCH.goalDepth) / 4;
        ctx.beginPath();
        ctx.moveTo(x, PITCH_CENTRE_Y - PITCH.goalHalf);
        ctx.lineTo(x, PITCH_CENTRE_Y + PITCH.goalHalf);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.post;
      ctx.fillRect(goalX - 3, PITCH_CENTRE_Y - PITCH.goalHalf - 4, 6, 8);
      ctx.fillRect(goalX - 3, PITCH_CENTRE_Y + PITCH.goalHalf - 4, 6, 8);
      ctx.fillRect(goalX - 3, PITCH_CENTRE_Y - PITCH.goalHalf, 6, PITCH.goalHalf * 2);
    }
  }

  function drawPlayer(player, controlled, time) {
    const team = TEAMS[player.team];
    const shirt = player.role === 'GK' ? team.keeperShirt : team.shirt;
    const shorts = player.role === 'GK' ? team.keeperShorts : team.shorts;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player === controlled) {
      ctx.strokeStyle = PALETTE.controlRing;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(time * 5) * 2;
      ctx.fillStyle = PALETTE.controlRing;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 14 + bob);
      ctx.lineTo(player.x - 6, player.y - PLAYER_RADIUS - 22 + bob);
      ctx.lineTo(player.x + 6, player.y - PLAYER_RADIUS - 22 + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 6, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y - 1);
    if (player.diveTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player === controlled) {
      const w = 40;
      const x = player.x - w / 2;
      const y = player.y + PLAYER_RADIUS + 6;
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = player.stamina < 25 ? PALETTE.staminaLow : PALETTE.staminaFull;
      ctx.fillRect(x, y, w * (player.stamina / 100), 4);
    }
  }

  function drawBall(ball) {
    for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
      const point = ball.trail[i];
      ctx.fillStyle = `rgba(248,250,252,${0.10 + (0.05 * (ball.trail.length - i))})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - point.z * 0.6, BALL_RADIUS * (1 - i * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS + 3 - Math.min(4, ball.z * 0.03), 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.6;
    const scale = 1 + Math.min(0.35, ball.z / 300);
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 4.5 * scale, by - 3 * scale, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 4.5 * scale, by + 2.5 * scale, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(match, clockText) {
    const w = 560;
    const x = (CANVAS_WIDTH - w) / 2;
    const y = 8;
    const h = 44;
    ctx.fillStyle = PALETTE.board;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillRect(x + 14, y + 12, 18, 18);
    ctx.fillStyle = PALETTE.boardText;
    ctx.fillText('HARBOR', x + 96, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.boardAccent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${match.scoreHome}  -  ${match.scoreAway}`, x + w / 2, y + h / 2 + 1);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.boardText;
    ctx.fillText('EMBER', x + w - 96, y + h / 2 + 1);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillRect(x + w - 32, y + 12, 18, 18);
    ctx.fillStyle = PALETTE.boardAccent;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(clockText, x + w / 2, y + h + 12);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.banner;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.boardAccent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function centerText(text, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CANVAS_WIDTH / 2, y);
  }

  function drawTitle(match) {
    panel(290, 150, 700, 380);
    centerText('LANTERN CUP', 196, 'bold 44px system-ui, sans-serif', PALETTE.boardAccent);
    centerText('Harbor Lanterns  vs  Ember Rovers', 248, 'bold 22px system-ui, sans-serif', PALETTE.boardText);
    centerText('A five-a-side match under the harbor lights.', 292, '16px system-ui, sans-serif', PALETTE.hint);
    centerText('Pass to shape the move. Sprint costs stamina.', 322, '16px system-ui, sans-serif', PALETTE.hint);
    centerText('Shoot when the keeper is beaten. First to the whistle wins.', 348, '16px system-ui, sans-serif', PALETTE.hint);
    centerText('WASD / arrows — move      X — pass      C — shoot', 402, 'bold 16px system-ui, sans-serif', PALETTE.boardText);
    centerText('Shift — sprint      Click — pass / shoot toward it', 430, 'bold 16px system-ui, sans-serif', PALETTE.boardText);
    centerText('P — pause      M — mute      Tab — switch player', 458, 'bold 16px system-ui, sans-serif', PALETTE.boardText);
    centerText('Press Enter or click to kick off', 500, 'bold 18px system-ui, sans-serif', PALETTE.boardAccent);
  }

  function drawGoalBanner(match) {
    const team = TEAMS[match.goalTeam];
    panel(340, 250, 600, 150);
    centerText('GOAL!', 292, 'bold 52px system-ui, sans-serif', PALETTE.boardAccent);
    centerText(`${team.name}  —  ${match.scoreHome} : ${match.scoreAway}`, 348, 'bold 22px system-ui, sans-serif', PALETTE.boardText);
    centerText('The crowd is on its feet.', 378, '16px system-ui, sans-serif', PALETTE.hint);
  }

  function drawFullTime(match, resultLine) {
    panel(280, 130, 720, 440);
    centerText('FULL TIME', 176, 'bold 40px system-ui, sans-serif', PALETTE.boardAccent);
    centerText(`${TEAMS.home.name}  ${match.scoreHome}  –  ${match.scoreAway}  ${TEAMS.away.name}`, 232, 'bold 24px system-ui, sans-serif', PALETTE.boardText);
    centerText(resultLine, 276, 'bold 19px system-ui, sans-serif', '#4ade80');
    centerText(`Shots   Harbor ${match.shotsHome}  –  ${match.shotsAway} Ember`, 330, '17px system-ui, sans-serif', PALETTE.boardText);
    centerText(`Passes   Harbor ${match.passesHome}  –  ${match.passesAway} Ember`, 362, '17px system-ui, sans-serif', PALETTE.boardText);
    centerText('Ninety minutes under the lights, decided at the whistle.', 416, '15px system-ui, sans-serif', PALETTE.hint);
    centerText('Press Enter to play again', 500, 'bold 18px system-ui, sans-serif', PALETTE.boardAccent);
  }

  function drawPaused() {
    panel(440, 280, 400, 110);
    centerText('PAUSED', 322, 'bold 34px system-ui, sans-serif', PALETTE.boardText);
    centerText('Press P to carry on', 362, '16px system-ui, sans-serif', PALETTE.hint);
  }

  function drawKickoffHint() {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kick-off — Harbor Lanterns to start', CANVAS_WIDTH / 2, PITCH_BOTTOM + 22);
  }

  function drawHint() {
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · X pass · C shoot · Shift sprint · Click pass / shoot · P pause · M mute', CANVAS_WIDTH / 2, PITCH_BOTTOM + 22);
  }

  return {
    draw(match, screen, time, resultLine) {
      const state = match.state;
      drawPitch();
      drawCrowd(time, state.crowdExcitement);
      drawGoals();
      const sorted = [...state.players].sort((a, b) => a.y - b.y);
      for (const player of sorted) drawPlayer(player, state.controlled, time);
      drawBall(state.ball);
      for (const piece of state.confetti) {
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.spin * piece.life);
        ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      drawScoreboard(state, match.formatClock(state.clock));
      if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) drawTitle(state);
      else if (state.phase === PHASE_GOAL) drawGoalBanner(state);
      else if (state.phase === PHASE_FULLTIME || screen === SCREEN_OVER) drawFullTime(state, resultLine);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (state.phase === PHASE_KICKOFF) drawKickoffHint();
      else drawHint();
    },
  };
}
