// Tuning, palette, pitch geometry and the two original teams for Lantern Cup soccer.
// Every number the sim, the AI and the renderer share lives here, so a balance change
// is one edit in one place.
export const STEP = 1 / 60;
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch in world units; the canvas draws it with a crowd stand around it.
export const PITCH = {
  x: 96,
  y: 84,
  width: 1088,
  height: 560,
  goalDepth: 30,
  goalHalf: 86,
  boxDepth: 132,
  boxHalf: 190,
  sixDepth: 56,
  sixHalf: 96,
  spotDistance: 92,
  centreRadius: 78,
};
export const PITCH_LEFT = PITCH.x;
export const PITCH_RIGHT = PITCH.x + PITCH.width;
export const PITCH_TOP = PITCH.y;
export const PITCH_BOTTOM = PITCH.y + PITCH.height;
export const PITCH_CENTRE_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTRE_Y = PITCH.y + PITCH.height / 2;

// A full match lasts this long in real seconds; the clock shows it as 90:00 down to 00:00.
export const MATCH_SECONDS = 150;
export const GOAL_CELEBRATION_SECONDS = 3.0;
export const KICKOFF_PAUSE_SECONDS = 0.9;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;
export const PLAYER_ACCEL = 1500;
export const PLAYER_MAX_SPEED = 235;
export const PLAYER_SPRINT_SPEED = 305;
export const PLAYER_DRIBBLE_SPEED = 205;
export const SPRINT_DRAIN = 26;
export const SPRINT_REGEN = 13;
export const LOW_STAMINA = 25;
export const BALL_FRICTION = 0.55;
export const BALL_STOP_SPEED = 12;
export const PASS_SPEED = 430;
export const SHOT_SPEED = 720;
export const SHOT_LIFT = 200;
export const KEEPER_DIVE_SPEED = 430;
export const TACKLE_HOLD_SECONDS = 0.38;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Lanterns',
    short: 'HARBOR',
    shirt: '#0e7490',
    shirtTrim: '#fbbf24',
    shorts: '#f8fafc',
    socks: '#0e7490',
    keeperShirt: '#eab308',
    keeperShorts: '#1e293b',
    attack: 1,
    goalX: PITCH_LEFT,
  },
  away: {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMBER',
    shirt: '#b91c1c',
    shirtTrim: '#fca5a5',
    shorts: '#1e293b',
    socks: '#b91c1c',
    keeperShirt: '#f97316',
    keeperShorts: '#f8fafc',
    attack: -1,
    goalX: PITCH_RIGHT,
  },
};

// Formation spots, as fractions of the pitch from the team's own goal line. The
// midfielder starts outside the centre circle, as the laws require at kickoff,
// so the team kicking off has a beat to play the ball out.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, number: 1 },
  { role: 'DF', x: 0.22, y: 0.24, number: 2 },
  { role: 'DF', x: 0.22, y: 0.76, number: 3 },
  { role: 'MF', x: 0.40, y: 0.5, number: 8 },
  { role: 'FW', x: 0.72, y: 0.5, number: 9 },
];

export const PALETTE = {
  page: '#0b1f14',
  stand: '#12291b',
  standEdge: '#1d3a28',
  grassA: '#2f9e44',
  grassB: '#2a8f3d',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f8fafc',
  ball: '#f8fafc',
  ballMark: '#111827',
  shadow: 'rgba(0,0,0,0.30)',
  board: '#0f172a',
  boardEdge: '#334155',
  boardText: '#f8fafc',
  boardAccent: '#fbbf24',
  banner: 'rgba(15,23,42,0.88)',
  controlRing: '#facc15',
  staminaFull: '#4ade80',
  staminaLow: '#f87171',
  hint: 'rgba(248,250,252,0.75)',
};

export const BEST_KEY = 'lantern-cup-soccer-best';
