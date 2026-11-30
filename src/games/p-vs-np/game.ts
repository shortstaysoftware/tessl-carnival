import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** One switch in a rule: "A is on" or "A is off". */
export interface Literal {
  /** Index of the switch, so 0 is A. */
  switch: number;
  on: boolean;
}

/** A rule holds when at least one of its literals does. */
export type Rule = Literal[];

export interface Puzzle {
  switches: number;
  rules: Rule[];
}

const on = (s: number): Literal => ({ switch: s, on: true });
const off = (s: number): Literal => ({ switch: s, on: false });
const [A, B, C, D, E] = [0, 1, 2, 3, 4];

/** Three hand-authored puzzles, each bigger than the last. */
export const PUZZLES: readonly Puzzle[] = [
  {
    switches: 3,
    rules: [[on(A), on(B)], [off(A), on(C)], [off(B)]],
  },
  {
    switches: 4,
    rules: [
      [on(A), on(B)],
      [off(A), off(B)],
      [on(B), on(C)],
      [off(C), on(D)],
      [off(A), off(D)],
    ],
  },
  {
    switches: 5,
    rules: [
      [on(A), on(B), on(C)],
      [off(A), on(D)],
      [off(B), off(E)],
      [off(C), on(B)],
      [off(D), on(E)],
      [off(E), on(A)],
      [on(C), off(B)],
    ],
  },
];

export interface PvsNpState {
  puzzle: number;
  switches: boolean[];
  /** The switch the keyboard has selected. */
  cursor: number;
  score: number;
  phase: 'playing' | 'solved' | 'over';
}

export function switchName(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The rule in plain language, e.g. "A is on or B is off". */
export function describeRule(rule: Rule): string {
  const parts = rule.map((l) => `${switchName(l.switch)} is ${l.on ? 'on' : 'off'}`);
  if (parts.length <= 2) return parts.join(' or ');
  return `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`;
}

export function evaluateRule(rule: Rule, switches: readonly boolean[]): boolean {
  return rule.some((l) => switches[l.switch] === l.on);
}

/** Any assignment that satisfies every rule solves the puzzle, not just one stored answer. */
export function isSolved(puzzle: Puzzle, switches: readonly boolean[]): boolean {
  return puzzle.rules.every((rule) => evaluateRule(rule, switches));
}

function puzzleState(state: Pick<PvsNpState, 'score'>, puzzle: number): PvsNpState {
  return {
    puzzle,
    switches: Array.from({ length: PUZZLES[puzzle].switches }, () => false),
    cursor: 0,
    score: state.score,
    phase: 'playing',
  };
}

export function createState(): PvsNpState {
  return puzzleState({ score: 0 }, 0);
}

/** Ends the current puzzle. Returns true when that was the last one. */
function finishPuzzle(state: PvsNpState, solved: boolean): boolean {
  if (solved) state.score += 1;
  state.phase = state.puzzle === PUZZLES.length - 1 ? 'over' : 'solved';
  return state.phase === 'over';
}

/** Flips one switch. Returns true when that ends the round, so the score can be recorded. */
export function toggleSwitch(state: PvsNpState, index: number): boolean {
  if (state.phase !== 'playing' || index < 0 || index >= state.switches.length) return false;
  state.switches[index] = !state.switches[index];
  state.cursor = index;
  return isSolved(PUZZLES[state.puzzle], state.switches) && finishPuzzle(state, true);
}

/** Gives up on the current puzzle for no point. Returns true when that ends the round. */
export function skipPuzzle(state: PvsNpState): boolean {
  if (state.phase !== 'playing') return false;
  return finishPuzzle(state, false);
}

export function moveCursor(state: PvsNpState, delta: number): void {
  const count = state.switches.length;
  state.cursor = (state.cursor + delta + count) % count;
}

/** Moves on from a solved puzzle to the next one. */
export function nextPuzzle(state: PvsNpState): PvsNpState {
  return state.phase === 'solved' ? puzzleState(state, state.puzzle + 1) : state;
}

// Layout, shared by drawing and clicking.
const SWITCH_W = 90;
const SWITCH_H = 64;
const SWITCH_GAP = 20;
const SWITCH_Y = 80;
const RULES_Y = 190;
const RULE_LINE = 26;
export const SKIP_BUTTON = { x: WIDTH - 116, y: 16, w: 100, h: 34 } as const;

function switchX(count: number, index: number): number {
  const total = count * SWITCH_W + (count - 1) * SWITCH_GAP;
  return (WIDTH - total) / 2 + index * (SWITCH_W + SWITCH_GAP);
}

/** The switch under a point on the canvas, or -1. */
export function switchAt(count: number, x: number, y: number): number {
  if (y < SWITCH_Y || y > SWITCH_Y + SWITCH_H) return -1;
  for (let i = 0; i < count; i++) {
    const left = switchX(count, i);
    if (x >= left && x <= left + SWITCH_W) return i;
  }
  return -1;
}

export function isOnSkipButton(x: number, y: number): boolean {
  const b = SKIP_BUTTON;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

function draw(ctx: CanvasRenderingContext2D, state: PvsNpState) {
  const { colors } = theme;
  const puzzle = PUZZLES[state.puzzle];

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = colors.accent;
  ctx.font = canvasFont('title', 'bold');
  ctx.fillText(`Puzzle ${state.puzzle + 1} of ${PUZZLES.length}`, 16, 34);
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.fillText(`Score ${state.score}`, 300, 34);

  if (state.phase === 'playing') {
    const b = SKIP_BUTTON;
    ctx.fillStyle = colors.surface;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('body');
    ctx.textAlign = 'center';
    ctx.fillText('Skip (S)', b.x + b.w / 2, b.y + b.h / 2);
  }

  ctx.textAlign = 'center';
  for (let i = 0; i < puzzle.switches; i++) {
    const x = switchX(puzzle.switches, i);
    const isOn = state.switches[i];
    ctx.fillStyle = isOn ? colors.accent : colors.surface;
    ctx.fillRect(x, SWITCH_Y, SWITCH_W, SWITCH_H);
    if (i === state.cursor && state.phase === 'playing') {
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 4, SWITCH_Y - 4, SWITCH_W + 8, SWITCH_H + 8);
    }
    ctx.fillStyle = isOn ? colors.background : colors.text;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(switchName(i), x + SWITCH_W / 2, SWITCH_Y + 24);
    ctx.font = canvasFont('small', 'bold');
    ctx.fillText(isOn ? 'ON' : 'OFF', x + SWITCH_W / 2, SWITCH_Y + 50);
    ctx.fillStyle = colors.muted;
    ctx.fillText(`key ${i + 1}`, x + SWITCH_W / 2, SWITCH_Y + SWITCH_H + 14);
  }

  ctx.textAlign = 'left';
  ctx.font = canvasFont('body');
  const satisfied = puzzle.rules.filter((rule) => evaluateRule(rule, state.switches)).length;
  ctx.fillStyle = colors.muted;
  ctx.fillText(`Rules satisfied: ${satisfied} of ${puzzle.rules.length}`, 120, RULES_Y - 16);
  puzzle.rules.forEach((rule, i) => {
    const ok = evaluateRule(rule, state.switches);
    const y = RULES_Y + 12 + i * RULE_LINE;
    ctx.fillStyle = ok ? colors.accent : colors.danger;
    ctx.fillText(ok ? '✓' : '✗', 120, y);
    ctx.fillStyle = ok ? colors.text : colors.muted;
    ctx.fillText(describeRule(rule), 150, y);
  });

  ctx.fillStyle = colors.muted;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'center';
  ctx.fillText(
    `Click a switch or press 1-${puzzle.switches} to flip it. Arrows pick a switch, Space flips it.`,
    WIDTH / 2,
    HEIGHT - 62,
  );
  ctx.fillText(
    'Checking a guess is quick: just read the rules. Finding one can take much longer.',
    WIDTH / 2,
    HEIGHT - 40,
  );
  ctx.fillText(
    'That gap is what P vs NP asks about. This booth shows it; it does not settle it.',
    WIDTH / 2,
    HEIGHT - 20,
  );

  if (state.phase !== 'playing') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const over = state.phase === 'over';
    ctx.fillText(
      over ? `Round over! You solved ${state.score} of ${PUZZLES.length}` : 'Solved!',
      WIDTH / 2,
      HEIGHT / 2,
    );
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText(
      over ? 'Click or press Enter to play again' : 'Click or press Enter for the next puzzle',
      WIDTH / 2,
      HEIGHT / 2 + 40,
    );
  }
}

export const pVsNp: CarnivalGame = {
  id: 'p-vs-np',
  name: 'P vs NP',
  description: 'Flip the switches until every rule holds. Checking is easy; finding is the trick.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    const endRound = (ended: boolean) => {
      if (ended) recordScore(pVsNp.id, state.score);
    };
    const advance = () => {
      if (state.phase === 'solved') state = nextPuzzle(state);
      else if (state.phase === 'over') state = createState();
    };

    const onDown = (event: PointerEvent) => {
      if (state.phase !== 'playing') return advance();
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      if (isOnSkipButton(x, y)) return endRound(skipPuzzle(state));
      const index = switchAt(state.switches.length, x, y);
      if (index >= 0) endRound(toggleSwitch(state, index));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && state.phase !== 'playing') advance();
      else if (state.phase !== 'playing') return;
      else if (event.key === 'ArrowLeft') moveCursor(state, -1);
      else if (event.key === 'ArrowRight') moveCursor(state, 1);
      else if (event.key === ' ' || event.key === 'Enter')
        endRound(toggleSwitch(state, state.cursor));
      else if (event.key === 's' || event.key === 'S') endRound(skipPuzzle(state));
      else if (/^[1-9]$/.test(event.key)) endRound(toggleSwitch(state, Number(event.key) - 1));
      else return;
      event.preventDefault();
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    const loop = () => {
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default pVsNp;
