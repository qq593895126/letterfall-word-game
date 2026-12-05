# LETTERFALL — Word Cascade

A tiny, self-contained, offline word game. Letters rain from the sky into a
7×8 grid — tap neighbouring letters to spell real words and clear them
before the columns fill to the top.

**Play it:** open `index.html` in any desktop browser. No install, no
internet, no accounts. (Double-click the file, or serve it with any static
server, e.g. `python3 -m http.server`.)

## How to play

- Letters fall into the grid one at a time. A new letter drops roughly every
  1.7 seconds at level 1, faster as you level up.
- **Tap letters** to select them in a connected path: each next letter must
  touch the previous one (up / down / left / right, no diagonals, no re-use).
- Press **Submit word** (or `Enter`) to bank the word. It must be a real
  English word of **3+ letters** from the built-in 7,223-word dictionary.
- Cleared letters vanish and everything above falls down (gravity).
- **Scoring:** 3 letters = 10 pts, 4 = 40, 5 = 90, 6 = 160, 7 = 250,
  8 = 360. Chain valid words in a row to raise the multiplier (up to ×3).
- **Golden letters** (about 1 in 11 drops) double the whole word's points.
- **Levels:** every 5 words, the rain falls faster.
- **Game over** when any column fills to the top. Your best score is saved
  on the device (localStorage).

Keyboard: `Enter` submit · `Esc` clear selection · `P` pause.

## What's in this repo

| File | What it is |
|---|---|
| `index.html` | The whole game — HTML + CSS + JS, zero external dependencies |
| `index_template.html` | The game source with a `__WORDS__` placeholder |
| `build.py` | Injects the word list into the template to produce `index.html` |
| `words_raw.txt` | Source word list (google-10000-english, frequency ordered) |
| `test.js` | Automated play-test (Node): 36 assertions over the real game logic |
| `README.md` | This file |
| `LICENSE` | MIT |

Run the tests with `node test.js` (requires Node ≥ 18). Rebuild with
`python3 build.py`.

## Why it's fun

It's not a guessing game like Wordle — it's a race against a rising stack.
Every drop is a decision: grab the quick 3-letter word now, or risk waiting
to build a 6-letter bomb while the columns climb? Golden letters and the
chain multiplier reward bold play, and the rain never stops.

## License

MIT — see `LICENSE`.
