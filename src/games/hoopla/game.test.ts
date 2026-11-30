import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  HOOPS,
  HOOP_RADIUS,
  createState,
  isRinger,
  step,
  throwHoop,
  wobbleOffset,
  type Peg,
} from './game';

const peg: Peg = { x: 400, y: 220, radius: 14, points: 20, ringed: false };

/** Throws so the hoop lands exactly on (x, y), cancelling out the wobble. */
function throwAt(state: ReturnType<typeof createState>, x: number, y: number) {
  const offset = wobbleOffset(state.time);
  return throwHoop(state, x - offset.x, y - offset.y);
}

describe('hoopla', () => {
  it('starts with every hoop and no score', () => {
    const state = createState();
    expect(state.hoops).toBe(HOOPS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.pegs.every((p) => !p.ringed)).toBe(true);
  });

  it('uses one hoop per throw', () => {
    const state = createState();
    expect(throwHoop(state, 400, 200)).toBe(true);
    expect(state.hoops).toBe(HOOPS - 1);
    expect(state.flying).not.toBeNull();
  });

  it('throws one hoop at a time', () => {
    const state = createState();
    throwHoop(state, 400, 200);
    expect(throwHoop(state, 400, 200)).toBe(false);
    expect(state.hoops).toBe(HOOPS - 1);
  });

  it('cannot throw once the hoops run out', () => {
    const state = createState();
    state.hoops = 0;
    expect(throwHoop(state, 400, 200)).toBe(false);
    expect(state.flying).toBeNull();
  });

  it('lands the hoop off the aim by the wobble', () => {
    const state = createState();
    state.time = 1.7;
    const offset = wobbleOffset(state.time);
    throwHoop(state, 300, 200);
    expect(state.flying).toMatchObject({ toX: 300 + offset.x, toY: 200 + offset.y });
  });

  it('rings a block only when the whole block fits inside the hoop', () => {
    const room = HOOP_RADIUS - peg.radius;
    expect(isRinger(peg.x + room, peg.y, peg)).toBe(true);
    expect(isRinger(peg.x + room + 1, peg.y, peg)).toBe(false);
  });

  it('scores the block it rings once the hoop lands', () => {
    const state = createState();
    const target = state.pegs[0];
    throwAt(state, target.x, target.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(target.points);
    expect(target.ringed).toBe(true);
    expect(state.flying).toBeNull();
  });

  it('scores far blocks higher than near ones', () => {
    const state = createState();
    const far = state.pegs.reduce((a, b) => (b.y < a.y ? b : a));
    const near = state.pegs.reduce((a, b) => (b.y > a.y ? b : a));
    expect(far.points).toBeGreaterThan(near.points);
  });

  it('does not score a block that already has a hoop on it', () => {
    const state = createState();
    const target = state.pegs[0];
    target.ringed = true;
    throwAt(state, target.x, target.y);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('counts a hoop that lands off every block as a miss', () => {
    const state = createState();
    throwAt(state, 5, 5);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('ends the round when the last hoop lands', () => {
    const state = createState();
    state.hoops = 1;
    throwAt(state, 5, 5);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('over');
  });
});
