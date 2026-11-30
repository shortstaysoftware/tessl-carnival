# Hoopla

The traditional fairground hoop toss: throw hoops over the prize blocks on the
table. A hoop only wins if it drops right over a block.

## How to play

- Move the mouse to aim. The faint ring shows where the hoop will land: your
  hand wobbles, so it drifts around the point you aim at. Time your throw.
- Click to throw a hoop. One hoop is in the air at a time.
- You have 10 hoops. The round ends when the last hoop lands.
- Click again on the game over screen to play another round.

## Scoring

A hoop rings a block when the whole block fits inside it. Each block can be
ringed once; a hoop that lands on a block that already has one is a miss.

| Row    | Points | Block size                  |
| ------ | ------ | --------------------------- |
| Back   | 30     | Widest, least room to spare |
| Middle | 20     | Medium                      |
| Front  | 10     | Smallest, most room         |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwHoop`, `step`, `isRinger`,
  `wobbleOffset`) and the `hoopla` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
