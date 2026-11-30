# P vs NP

A row of switches and a list of rules. Flip the switches until every rule holds
at once. There are three puzzles, and each has more switches and more rules
than the one before.

## How to play

- Each rule reads like "A is on or B is off". A rule holds when at least one of
  its parts is true. A tick marks a rule that holds; a cross marks one that
  doesn't, and the count above the list says how many hold.
- Mouse: click a switch to flip it between on and off.
- Keyboard: press a number key (1 for A, 2 for B, and so on) to flip that
  switch, or pick one with the left and right arrows and flip it with Space or
  Enter.
- The moment every rule holds, the puzzle is solved. Any arrangement that
  satisfies every rule counts, even when a puzzle has more than one.
- Stuck? Click Skip or press S to move on without the point.
- After a solved puzzle, click or press Enter for the next one. After the third
  puzzle, click or press Enter to play another round.

## Scoring

You score 1 point for each puzzle you solve, so a round scores 0 to 3. The round
score is saved to the carnival's score board once, when the third puzzle is
solved or skipped.

## Why "P vs NP"?

Checking an arrangement is quick: read each rule and see if it holds. Finding
one can be much harder, because the number of arrangements doubles with every
switch you add. P vs NP is the open question of whether every problem whose
answers are quick to check is also quick to solve. This booth only shows the
difference; it doesn't settle the question.

## Files

- `game.ts`: the puzzles (`PUZZLES`), the logic (`createState`, `evaluateRule`,
  `isSolved`, `describeRule`, `toggleSwitch`, `skipPuzzle`, `nextPuzzle`,
  `moveCursor`, `switchAt`) and the `pVsNp` entry, the default export the
  midway finds.
- `game.test.ts`: tests for the rules, the puzzles and a round.
