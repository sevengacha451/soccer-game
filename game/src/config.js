// LANTERN CUP — every tuning number, colour and team in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 720,
  // The pitch itself, inside the stands.
  pitch: { x: 90, y: 92, width: 1100, height: 536 },
  goalDepth: 30,
  goalMouth: 150,
  crossbar: 34,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One real second of play is 30 match-seconds, so a 180 s match reads 90:00. */
export const CLOCK_SCALE = 30;
/** Real seconds of play in a full match (reads as 90 match-minutes). */
export const MATCH_SECONDS = 180;

export const BALL = {
  radius: 8,
  friction: 0.9, // rolling drag, per second
  airDrag: 0.12,
  gravity: 520, // pull on the ball's height, units/s^2
  bounce: 0.45, // height restitution on landing
  maxSpeed: 820,
  controlRadius: 20, // how close a player must be to own the ball
  controlHeight: 20, // ball must be this low to be controlled
  dribbleSpeed: 172, // top speed while carrying the ball
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 132,
  runSpeed: 178,
  sprintSpeed: 214,
  accel: 900,
  tackleRange: 26, // press close enough, long enough, and the ball pops loose
  tackleHold: 0.65, // seconds of pressing before a steal
  tackleCooldown: 1.2,
  stealPop: 150, // speed of a ball popped loose by a tackle
  staminaMax: 100,
  staminaSprintDrain: 22, // per second while sprinting
  staminaRegen: 10, // per second while not sprinting
  staminaTiredBelow: 25, // under this, speed and shot power drop
  tiredSpeedFactor: 0.8,
  tiredShotFactor: 0.85,
};

export const PASS = {
  minSpeed: 380,
  maxSpeed: 560,
  leadSeconds: 0.45, // aim at where the receiver will be
};

export const SHOT = {
  baseSpeed: 400,
  chargeSpeed: 380, // extra speed at full charge
  baseRise: 130, // upward speed of a quick shot
  chargeRise: 260, // extra rise at full charge
  chargeTime: 0.6, // seconds of holding to reach full power
  minRange: 240, // AI shoots inside roughly this distance
};

export const AI = {
  thinkEvery: 0.15, // seconds between AI decisions, per player
  pressDistance: 46, // an opponent this close makes the carrier pass
  shootAngle: 0.75, // radians off the straight-on line the AI still shoots from
  shootCooldown: 2.2, // seconds a team waits between shots (build-up, not spam)
  keeperRange: 320, // ball inside this of the goal wakes the keeper
  keeperRush: 150, // keeper comes this far off the line at most
  keeperDiveSpeed: 300, // keeper's speed when diving for a shot
};

export const TEAMS = [
  {
    id: 0,
    name: 'MERIDIAN',
    fullName: 'Meridian Strikers',
    short: 'MER',
    attackDir: 1, // attacks the right-hand goal
    kit: '#12b5a5', // teal shirts
    kitDark: '#0a7d72',
    shorts: '#f4f6f8',
    socks: '#12b5a5',
    number: '#ffffff',
  },
  {
    id: 1,
    name: 'HARBOUR',
    fullName: 'Harbour Rovers',
    short: 'HAR',
    attackDir: -1, // attacks the left-hand goal
    kit: '#e4572e', // coral shirts
    kitDark: '#a83a1c',
    shorts: '#20242e',
    socks: '#e4572e',
    number: '#ffffff',
  },
];

/** Formation spots, as fractions of the pitch, for a team attacking right. */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.2, y: 0.24 },
  { role: 'DF', x: 0.2, y: 0.76 },
  { role: 'MF', x: 0.42, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.5 },
];

export const PALETTE = {
  grassA: '#3d9b4f',
  grassB: '#358a45',
  line: 'rgba(255,255,255,0.92)',
  stand: '#232838',
  standRoof: '#1a1e2c',
  crowdDot: ['#f2c94c', '#e4572e', '#4fc3f7', '#f4f6f8', '#9b7ede', '#f28bb1'],
  ball: '#f8f8f2',
  ballPatch: '#20242e',
  shadow: 'rgba(0,0,0,0.28)',
  panel: 'rgba(16,20,32,0.88)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#eef1f5',
  muted: '#9aa3b2',
  gold: '#f2c94c',
  sky: '#10182b',
  banner: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-cup.best';

export const CONTROLS_TEXT =
  'WASD / Arrows move · SPACE pass · X shoot (hold to charge) · SHIFT sprint · Click pass toward pointer · P pause · M mute';
