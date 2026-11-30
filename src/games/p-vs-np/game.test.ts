import { describe, expect, it } from 'vitest';
import {
  PUZZLES,
  createState,
  describeRule,
  evaluateRule,
  isSolved,
  moveCursor,
  nextPuzzle,
  skipPuzzle,
  switchAt,
  toggleSwitch,
  type PvsNpState,
  type Rule,
} from './game';

/** Every assignment of `count` switches. */
function allAssignments(count: number): boolean[][] {
  return Array.from({ length: 2 ** count }, (_, n) =>
    Array.from({ length: count }, (_, i) => Boolean(n & (1 << i))),
  );
}

function solutions(puzzle: (typeof PUZZLES)[number]): boolean[][] {
  return allAssignments(puzzle.switches).filter((a) => isSolved(puzzle, a));
}

/** Flips the switches of the current puzzle to match `target`. Returns what the last flip returned. */
function setSwitches(state: PvsNpState, target: boolean[]): boolean {
  let ended = false;
  target.forEach((value, i) => {
    if (state.switches[i] !== value) ended = toggleSwitch(state, i);
  });
  return ended;
}

const known: boolean[][] = [
  [true, false, true],
  [false, true, false, false],
  [true, false, false, true, true],
];

describe('rules', () => {
  const rule: Rule = [
    { switch: 0, on: true },
    { switch: 1, on: false },
  ];

  it('reads as plain language', () => {
    expect(describeRule(rule)).toBe('A is on or B is off');
    expect(describeRule([{ switch: 2, on: false }])).toBe('C is off');
    expect(describeRule(PUZZLES[2].rules[0])).toBe('A is on, B is on or C is on');
  });

  it('holds when any one of its parts does', () => {
    expect(evaluateRule(rule, [true, true])).toBe(true);
    expect(evaluateRule(rule, [false, false])).toBe(true);
    expect(evaluateRule(rule, [true, false])).toBe(true);
    expect(evaluateRule(rule, [false, true])).toBe(false);
  });
});

describe('puzzles', () => {
  it('get bigger each time', () => {
    for (let i = 1; i < PUZZLES.length; i++) {
      expect(PUZZLES[i].switches).toBeGreaterThan(PUZZLES[i - 1].switches);
      expect(PUZZLES[i].rules.length).toBeGreaterThan(PUZZLES[i - 1].rules.length);
    }
  });

  it('each have a valid solution', () => {
    expect(PUZZLES).toHaveLength(3);
    PUZZLES.forEach((puzzle, i) => {
      expect(solutions(puzzle).length, `puzzle ${i + 1}`).toBeGreaterThan(0);
      expect(isSolved(puzzle, known[i]), `puzzle ${i + 1}`).toBe(true);
    });
  });

  it('do not start solved', () => {
    for (const puzzle of PUZZLES) {
      expect(isSolved(puzzle, new Array<boolean>(puzzle.switches).fill(false))).toBe(false);
    }
  });

  it('accept any solution when there is more than one', () => {
    for (const index of [1, 2]) {
      const found = solutions(PUZZLES[index]);
      expect(found.length).toBeGreaterThan(1);
      for (const solution of found) {
        const state = createState();
        state.puzzle = index;
        state.switches = new Array<boolean>(PUZZLES[index].switches).fill(false);
        setSwitches(state, solution);
        expect(state.phase).not.toBe('playing');
        expect(state.score).toBe(1);
      }
    }
  });
});

describe('a round', () => {
  it('starts on the first puzzle with every switch off', () => {
    const state = createState();
    expect(state.puzzle).toBe(0);
    expect(state.switches).toEqual([false, false, false]);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('flips a switch back and forth', () => {
    const state = createState();
    toggleSwitch(state, 1);
    expect(state.switches[1]).toBe(true);
    toggleSwitch(state, 1);
    expect(state.switches[1]).toBe(false);
    expect(toggleSwitch(state, 7)).toBe(false);
  });

  it('scores a point per puzzle solved and ends after the third', () => {
    let state = createState();
    for (let i = 0; i < PUZZLES.length; i++) {
      const ended = setSwitches(state, known[i]);
      expect(state.score).toBe(i + 1);
      if (i < PUZZLES.length - 1) {
        expect(ended).toBe(false);
        expect(state.phase).toBe('solved');
        state = nextPuzzle(state);
        expect(state.puzzle).toBe(i + 1);
        expect(state.score).toBe(i + 1);
      } else {
        expect(ended).toBe(true);
        expect(state.phase).toBe('over');
      }
    }
  });

  it('locks the switches once a puzzle is solved', () => {
    const state = createState();
    setSwitches(state, known[0]);
    expect(toggleSwitch(state, 0)).toBe(false);
    expect(state.switches).toEqual(known[0]);
  });

  it('gives no point for a skipped puzzle', () => {
    let state = createState();
    expect(skipPuzzle(state)).toBe(false);
    state = nextPuzzle(state);
    setSwitches(state, known[1]);
    state = nextPuzzle(state);
    expect(skipPuzzle(state)).toBe(true);
    expect(state.phase).toBe('over');
    expect(state.score).toBe(1);
    expect(skipPuzzle(state)).toBe(false);
  });

  it('stays on the last puzzle once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    expect(nextPuzzle(state)).toBe(state);
  });

  it('moves the keyboard cursor around the switches', () => {
    const state = createState();
    moveCursor(state, -1);
    expect(state.cursor).toBe(2);
    moveCursor(state, 1);
    expect(state.cursor).toBe(0);
  });
});

describe('clicking', () => {
  it('finds the switch under the pointer', () => {
    // Three switches, centred: 90 px wide with 20 px gaps, from y 80 to 144.
    expect(switchAt(3, 400, 110)).toBe(1);
    expect(switchAt(3, 290, 110)).toBe(0);
    expect(switchAt(3, 400, 20)).toBe(-1);
    expect(switchAt(3, 10, 110)).toBe(-1);
  });
});
