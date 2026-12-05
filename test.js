#!/usr/bin/env node
/** Play-test for LETTERFALL: loads the real <script> from index.html into a
 *  minimal fake DOM, then drives the game through its __game hooks and
 *  asserts the rules: adjacency, dictionary, scoring, chain, gravity,
 *  golden letters, and game over. Exits non-zero on any failure. */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "game", "index.html"), "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error("FAIL: no <script> found"); process.exit(1); }
const code = m[1];

class El {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.style = {}; this.dataset = {};
    this._cls = new Set(); this._listeners = {}; this.parentNode = null; this._text = "";
  }
  get className() { return [...this._cls].join(" "); }
  set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get classList() {
    const self = this;
    return {
      add: (...c) => c.forEach(x => self._cls.add(x)),
      remove: (...c) => c.forEach(x => self._cls.delete(x)),
      toggle: (c, f) => {
        if (f === undefined) { self._cls.has(c) ? self._cls.delete(c) : self._cls.add(c); }
        else { f ? self._cls.add(c) : self._cls.delete(c); }
      },
      contains: c => self._cls.has(c),
    };
  }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; }
  set innerHTML(v) { this.children = []; }
  get innerHTML() { return ""; }
  appendChild(ch) { ch.parentNode = this; this.children.push(ch); return ch; }
  removeChild(ch) { const i = this.children.indexOf(ch); if (i >= 0) this.children.splice(i, 1); ch.parentNode = null; return ch; }
  addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
  click() { (this._listeners.click || []).forEach(fn => fn({ target: this })); }
  get offsetWidth() { return 0; }
}

const IDS = ["score","level","words","chain","best","board","wordBar","wordPts","msg",
  "submitBtn","clearBtn","pauseBtn","soundBtn","newBtn","nextLetter","nextHint",
  "startOverlay","overOverlay","startBtn","againBtn","finalScore","finalWords",
  "finalBest","finalLevel","overBest","bestLine"];
const INITIAL_CLASS = { board: "board", msg: "msg", nextLetter: "mini",
  startOverlay: "overlay", overOverlay: "overlay hidden" };
const elements = {};
for (const id of IDS) { const el = new El("div"); el.className = INITIAL_CLASS[id] || ""; elements[id] = el; }

const store = {};
const sandbox = {
  console,
  setTimeout, clearTimeout, setInterval, clearInterval,
  requestAnimationFrame: fn => setTimeout(fn, 0),
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  },
  document: {
    getElementById: id => elements[id] || (elements[id] = new El("div")),
    createElement: tag => new El(tag),
    addEventListener: () => {},
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const G = sandbox.__game;

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log("  PASS " + name); }
  else { failed++; console.log("  FAIL " + name + (extra !== undefined ? " — " + extra : "")); }
}
const gridCount = () => G.state().grid.flat().filter(Boolean).length;

console.log("== boot ==");
check("dictionary loaded (~7.5k words)", G.words.size > 7000, "size=" + G.words.size);
check("'cat' is a valid word", G.words.has("cat"));
check("'zzz' is not a word", !G.words.has("zzz"));
check("'quilt' is a valid word", G.words.has("quilt"));

console.log("== start game ==");
G.start(); G.stop(); // stop the spawn timer so the board is deterministic
check("game started", G.state().started === true);
check("6 letters seeded", gridCount() === 6, "count=" + gridCount());

// helper: wipe the board and place a horizontal word on the bottom row
function placeWord(row, col0, letters, goldenIdx) {
  const S = G.state();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 7; c++) S.grid[r][c] = null;
  for (let i = 0; i < letters.length; i++)
    G.setCell(row, col0 + i, letters[i], goldenIdx === i);
}
function tapWord(row, col0, n) { for (let i = 0; i < n; i++) G.clickTileAt(row, col0 + i); }

console.log("== valid word: CAT ==");
placeWord(7, 0, "CAT"); tapWord(7, 0, 3);
check("3 letters selected", G.state().selected.length === 3);
G.submit();
check("score +10 for 3-letter word", G.state().score === 10, "score=" + G.state().score);
check("words count 1", G.state().words === 1);
check("tiles cleared", gridCount() === 0);
check("chain is 1", G.state().chain === 1);
check("best word is CAT", G.state().bestWord === "CAT");

console.log("== chain: DOG scores 10 x 1.25 = 13 (rounded) ==");
placeWord(7, 0, "DOG"); tapWord(7, 0, 3); G.submit();
check("score is 23 total", G.state().score === 23, "score=" + G.state().score);
check("chain is 2", G.state().chain === 2);
check("multiplier shown x1.50", elements.chain.textContent === "×1.50", elements.chain.textContent);

console.log("== invalid word resets chain ==");
placeWord(7, 0, "ZZZ"); tapWord(7, 0, 3); G.submit();
check("score unchanged at 23", G.state().score === 23, "score=" + G.state().score);
check("chain reset to 0", G.state().chain === 0);
check("invalid tiles stay on board", gridCount() === 3);
check("selection cleared after invalid", G.state().selected.length === 0);

console.log("== too short: single letter ==");
placeWord(7, 0, "A"); G.clickTileAt(7, 0); G.submit();
check("score unchanged at 23", G.state().score === 23);
check("letter stays on board", gridCount() === 1);

console.log("== non-adjacent tap rejected ==");
placeWord(7, 0, "C"); G.setCell(0, 6, "A");
G.clickTileAt(7, 0); G.clickTileAt(0, 6);
check("only first letter selected", G.state().selected.length === 1, "sel=" + G.state().selected.length);
G.clearSel();
check("clear selection works", G.state().selected.length === 0);

console.log("== golden letter doubles word ==");
// chain is 0 here (reset by invalid ZZZ, then short word didn't change chain... short submit sets chain=0 too)
placeWord(7, 0, "BEE", 0); tapWord(7, 0, 3); G.submit();
check("golden BEE scores 20 (10 x 2)", G.state().score === 43, "score=" + G.state().score);

console.log("== gravity: letters above fall down ==");
{
  const S2 = G.state();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 7; c++) S2.grid[r][c] = null;
  G.setCell(5, 3, "Q"); G.setCell(6, 3, "W");
  G.setCell(7, 0, "C"); G.setCell(7, 1, "A"); G.setCell(7, 2, "T");
  tapWord(7, 0, 3); G.submit();
  check("CAT cleared, column stack remains", gridCount() === 2, "count=" + gridCount());
  // gravity compacts each column downward: Q (row 5) falls to row 6, W (row 6) falls to row 7
  const S2b = G.state();
  check("W fell to bottom row", S2b.grid[7][3] && S2b.grid[7][3].letter === "W");
  check("Q fell to row 6", S2b.grid[6][3] && S2b.grid[6][3].letter === "Q");
  // vertical word: tap top -> middle -> bottom (path order matters)
  const S3 = G.state();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 7; c++) S3.grid[r][c] = null;
  G.setCell(5, 3, "C"); G.setCell(6, 3, "A"); G.setCell(7, 3, "T");
  G.clickTileAt(5, 3); G.clickTileAt(6, 3); G.clickTileAt(7, 3);
  check("vertical path C-A-T selected (3)", G.state().selected.length === 3, "sel=" + G.state().selected.length);
  G.submit();
  check("vertical word cleared", gridCount() === 0);
}

console.log("== level up every 5 words ==");
check("level is 2 after 5 words", G.state().level === 2, "level=" + G.state().level + " words=" + G.state().words);

console.log("== game over when board full ==");
{
  const S = G.state();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 7; c++) G.setCell(r, c, "E");
  G.spawn();
  check("game over triggered", G.state().over === true);
  check("game-over overlay shown", !elements.overOverlay.classList.contains("hidden"));
  check("final score shown", elements.finalScore.textContent === String(G.state().score));
}

console.log("== new game resets ==");
G.start(); G.stop();
check("fresh game: score 0", G.state().score === 0);
check("fresh game: not over", G.state().over === false);
check("fresh game: 6 seeded letters", gridCount() === 6);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
