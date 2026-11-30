import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const HOOPS = 10;
export const HOOP_RADIUS = 30;
/** Seconds a hoop spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How far, in pixels, the throwing hand drifts from where you aim. */
export const WOBBLE = 24;
export const HAND = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const TABLE = { top: 80, bottom: 380 } as const;
// Far rows are worth more and have wider blocks, so a hoop has less room to drop over them.
const ROWS = [
  { y: 130, points: 30, radius: 18 },
  { y: 220, points: 20, radius: 14 },
  { y: 310, points: 10, radius: 10 },
];
const PEGS_PER_ROW = 5;

export interface Peg {
  x: number;
  y: number;
  radius: number;
  points: number;
  ringed: boolean;
}

export interface Hoop {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the throw. */
  age: number;
}

export interface LandedHoop {
  x: number;
  y: number;
  /** Seconds since it landed. */
  age: number;
}

export interface HooplaState {
  pegs: Peg[];
  flying: Hoop | null;
  misses: LandedHoop[];
  hoops: number;
  score: number;
  /** Seconds since the round started; drives the wobble. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): HooplaState {
  const spacing = WIDTH / PEGS_PER_ROW;
  const pegs = ROWS.flatMap((row) =>
    Array.from({ length: PEGS_PER_ROW }, (_, i) => ({
      x: spacing * i + spacing / 2,
      y: row.y,
      radius: row.radius,
      points: row.points,
      ringed: false,
    })),
  );
  return { pegs, flying: null, misses: [], hoops: HOOPS, score: 0, time: 0, phase: 'playing' };
}

/** Where the hand has drifted from the aim at `time` seconds. */
export function wobbleOffset(time: number): { x: number; y: number } {
  return { x: WOBBLE * Math.sin(time * 2.3), y: WOBBLE * Math.cos(time * 3.1) };
}

/** A hoop rings a block when the whole block fits inside it. */
export function isRinger(x: number, y: number, peg: Peg): boolean {
  return Math.hypot(x - peg.x, y - peg.y) <= HOOP_RADIUS - peg.radius;
}

/** Throws a hoop at the aim point, give or take the wobble. Returns false if nothing was thrown. */
export function throwHoop(state: HooplaState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.hoops === 0 || state.flying) return false;
  const offset = wobbleOffset(state.time);
  state.flying = {
    fromX: HAND.x,
    fromY: HAND.y,
    toX: aimX + offset.x,
    toY: aimY + offset.y,
    age: 0,
  };
  state.hoops -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: HooplaState, dt: number): void {
  state.time += dt;

  const hoop = state.flying;
  if (hoop) {
    hoop.age += dt;
    if (hoop.age >= FLIGHT_TIME) {
      state.flying = null;
      const peg = state.pegs.find((p) => !p.ringed && isRinger(hoop.toX, hoop.toY, p));
      if (peg) {
        peg.ringed = true;
        state.score += peg.points;
      } else {
        state.misses.push({ x: hoop.toX, y: hoop.toY, age: 0 });
      }
    }
  }

  for (const miss of state.misses) miss.age += dt;
  state.misses = state.misses.filter((m) => m.age < 1);

  if (state.hoops === 0 && !state.flying) state.phase = 'over';
}

function drawHoop(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: HooplaState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  ctx.fillStyle = colors.surface;
  ctx.fillRect(20, TABLE.top, WIDTH - 40, TABLE.bottom - TABLE.top);

  for (const peg of state.pegs) {
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = peg.ringed ? colors.muted : colors.stripeA;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small');
    ctx.textAlign = 'center';
    ctx.fillText(String(peg.points), peg.x, peg.y + peg.radius + 18);
  }

  ctx.lineWidth = 5;
  ctx.strokeStyle = colors.accent;
  for (const peg of state.pegs) {
    if (peg.ringed) drawHoop(ctx, peg.x, peg.y, HOOP_RADIUS);
  }
  for (const miss of state.misses) {
    ctx.globalAlpha = 1 - miss.age;
    drawHoop(ctx, miss.x, miss.y, HOOP_RADIUS);
  }
  ctx.globalAlpha = 1;

  if (state.flying) {
    // The hoop flies in an arc and looks bigger near the top of it.
    const t = Math.min(state.flying.age / FLIGHT_TIME, 1);
    const lift = Math.sin(t * Math.PI);
    const x = state.flying.fromX + (state.flying.toX - state.flying.fromX) * t;
    const y = state.flying.fromY + (state.flying.toY - state.flying.fromY) * t - lift * 80;
    drawHoop(ctx, x, y, HOOP_RADIUS * (1 + lift * 0.3));
  }

  if (state.phase === 'playing') {
    const offset = wobbleOffset(state.time);
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.text;
    ctx.globalAlpha = 0.5;
    drawHoop(ctx, aim.x + offset.x, aim.y + offset.y, HOOP_RADIUS);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Hoops ${state.hoops}/${HOOPS}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of hoops! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hoopla: CarnivalGame = {
  id: 'hoopla',
  name: 'Hoopla',
  description: 'Toss hoops over the prize blocks. A hoop only counts if it drops right over one.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwHoop(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(hoopla.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default hoopla;
