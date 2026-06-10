/* Brain Puzzle — full game engine */

const STORAGE_KEY = 'brainPuzzle';
const ALL_GAMES = ['memory', 'math', 'odd', 'sequence', 'word', 'color', 'reaction'];
const DAILY_COUNT = 5;
const MULTI_ROUNDS = 5;

const WORDS = ['BRAIN', 'PUZZLE', 'LOGIC', 'FOCUS', 'MEMORY', 'THINK', 'QUICK', 'SHARP', 'CLEVER', 'MIND', 'SOLVE', 'GUESS', 'LEARN', 'SPARK', 'WITTY'];
const SHAPES = ['●', '■', '▲', '◆', '★', '⬟'];
const SHAPE_COLORS = ['#7c5cff', '#3dd68c', '#ffb347', '#ff5c7a', '#5cb8ff', '#e8e8f0'];
const STROOP = [
  { name: 'RED', hex: '#ff5c7a' },
  { name: 'BLUE', hex: '#5cb8ff' },
  { name: 'GREEN', hex: '#3dd68c' },
  { name: 'PURPLE', hex: '#7c5cff' },
  { name: 'ORANGE', hex: '#ffb347' },
  { name: 'YELLOW', hex: '#ffe066' },
];
const MATH_OPS = ['+', '-', '×'];

const state = {
  score: 0,
  streak: 0,
  best: 0,
  dailyBest: 0,
  dailyStreak: 0,
  lastDailyDate: null,
  soundOn: true,
  mode: 'solo', // solo | daily | multi
  embedRoot: null,
  singleRound: false,
  rng: Math.random,
  currentGame: null,
  timers: [],
};

// ── Seeded RNG ───────────────────────────────────────────

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h) + 1;
}

function makeRng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function randInt(min, max) {
  return Math.floor(state.rng() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function $(sel) {
  const root = state.embedRoot;
  if (root) {
    const el = root.querySelector(sel);
    if (el) return el;
  }
  return document.querySelector(sel);
}

// ── Persistence ──────────────────────────────────────────

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      state.score = saved.score || 0;
      state.streak = saved.streak || 0;
      state.best = saved.best || 0;
      state.dailyBest = saved.dailyBest || 0;
      state.dailyStreak = saved.dailyStreak || 0;
      state.lastDailyDate = saved.lastDailyDate || null;
      state.soundOn = saved.soundOn !== false;
    }
  } catch (_) { /* ignore */ }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    score: state.score,
    streak: state.streak,
    best: state.best,
    dailyBest: state.dailyBest,
    dailyStreak: state.dailyStreak,
    lastDailyDate: state.lastDailyDate,
    soundOn: state.soundOn,
    dailyCompleted: Daily.completedDate,
    dailyTodayScore: Daily.todayScore,
  }));
}

function updateUI() {
  document.getElementById('total-score').textContent = state.score;
  document.getElementById('streak').textContent = state.streak;
  document.getElementById('best-score').textContent = state.best;
  updateDailyBanner();
}

function updateDailyBanner() {
  const badge = document.getElementById('daily-badge');
  const text = document.getElementById('daily-banner-text');
  if (Daily.completedDate === todayStr()) {
    badge.textContent = 'Done';
    badge.className = 'daily-badge done';
    text.textContent = `Completed · ${Daily.todayScore} pts today`;
  } else {
    badge.textContent = 'Play';
    badge.className = 'daily-badge';
    text.textContent = '5 puzzles · same for everyone today';
  }
}

// ── Navigation ───────────────────────────────────────────

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function clearAllTimers() {
  state.timers.forEach(clearInterval);
  state.timers.forEach(clearTimeout);
  state.timers = [];
}

function goHome() {
  clearAllTimers();
  state.mode = 'solo';
  state.embedRoot = null;
  state.singleRound = false;
  state.rng = Math.random;
  state.currentGame = null;
  showScreen('screen-home');
}

// ── Scoring & outcomes ───────────────────────────────────

function addScore(points) {
  state.score += points;
  state.streak += 1;
  if (state.score > state.best) state.best = state.score;
  updateUI();
  saveState();
}

function breakStreak() {
  state.streak = 0;
  updateUI();
  saveState();
}

function showFeedback(text, type = 'success') {
  const el = document.getElementById('feedback');
  const textEl = document.getElementById('feedback-text');
  textEl.textContent = text;
  el.className = `feedback show ${type}`;
  el.setAttribute('aria-hidden', 'false');
  setTimeout(() => {
    el.classList.remove('show');
    el.setAttribute('aria-hidden', 'true');
  }, 900);
}

function onSuccess(points, msg) {
  Sounds.play('success');
  if (state.mode === 'solo') {
    addScore(points);
    showFeedback(msg || `+${points}`, 'success');
    return false;
  }
  if (state.mode === 'daily') return Daily.onSuccess(points, msg);
  if (state.mode === 'multi') return Multi.onSuccess(points, msg);
  return false;
}

function onFail(msg) {
  Sounds.play('error');
  if (state.mode === 'solo') {
    breakStreak();
    showFeedback(msg || 'Wrong!', 'error');
    setTimeout(goHome, 1200);
    return;
  }
  if (state.mode === 'daily') Daily.onFail(msg);
  if (state.mode === 'multi') Multi.onFail(msg);
}

function startTimer(el, seconds, onExpire) {
  clearAllTimers();
  let left = seconds;
  el.textContent = left;
  el.classList.remove('urgent');
  const id = setInterval(() => {
    left--;
    el.textContent = left;
    if (left <= 3) {
      el.classList.add('urgent');
      Sounds.play('tick');
    }
    if (left <= 0) {
      clearInterval(id);
      onExpire();
    }
  }, 1000);
  state.timers.push(id);
}

// ══════════════════════════════════════════════════════════
// MEMORY TILES
// ══════════════════════════════════════════════════════════

const memory = { level: 1, sequence: [], playerIndex: 0, phase: 'idle' };

function initMemory(opts = {}) {
  memory.level = opts.level || 1;
  memory.sequence = opts.sequence ? [...opts.sequence] : [];
  memory.phase = 'idle';
  memory.playerIndex = 0;

  const grid = $('#memory-grid') || buildEmbeddedMemory();
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const tile = document.createElement('button');
    tile.className = 'memory-tile';
    tile.addEventListener('click', () => { Sounds.play('tap'); onMemoryTap(i); });
    grid.appendChild(tile);
  }

  const lvl = $('#memory-level');
  if (lvl) lvl.textContent = memory.level;
  const inst = $('#memory-instruction');
  if (inst) inst.textContent = 'Watch the pattern, then repeat it!';

  const btn = $('#memory-start');
  if (btn) {
    btn.disabled = false;
    btn.textContent = memory.sequence.length ? 'Start Round' : 'Start Round';
    btn.onclick = () => { Sounds.play('start'); startMemoryRound(opts); };
  }

  if (opts.autoStart) setTimeout(() => startMemoryRound(opts), 400);
}

function buildEmbeddedMemory() {
  const root = state.embedRoot;
  if (!root) return null;
  root.innerHTML = `
    <div class="embedded-game">
      <p class="game-instruction" id="memory-instruction">Watch the pattern, then repeat it!</p>
      <div class="memory-grid" id="memory-grid"></div>
      <div class="game-actions"><button class="btn btn-primary" id="memory-start">Start Round</button></div>
    </div>`;
  return root.querySelector('#memory-grid');
}

function getMemoryTiles() {
  return (state.embedRoot || document).querySelectorAll('.memory-tile');
}

async function startMemoryRound(opts = {}) {
  const btn = $('#memory-start');
  if (btn) btn.disabled = true;
  memory.phase = 'showing';
  memory.playerIndex = 0;

  if (!memory.sequence.length) {
    const len = opts.seqLen || (state.singleRound ? 3 + randInt(0, 2) : 1);
    memory.sequence = Array.from({ length: len }, () => randInt(0, 8));
  }

  const inst = $('#memory-instruction');
  if (inst) inst.textContent = 'Watch carefully...';
  const tiles = getMemoryTiles();
  tiles.forEach(t => t.disabled = true);

  for (const idx of memory.sequence) {
    await delay(350);
    tiles[idx].classList.add('lit');
    Sounds.play('click');
    await delay(550);
    tiles[idx].classList.remove('lit');
    await delay(150);
  }

  memory.phase = 'input';
  if (inst) inst.textContent = 'Your turn — repeat the pattern!';
  tiles.forEach(t => { t.disabled = false; });
  if (btn) btn.textContent = 'Playing...';
}

function onMemoryTap(index) {
  if (memory.phase !== 'input') return;
  const tiles = getMemoryTiles();
  const expected = memory.sequence[memory.playerIndex];

  if (index === expected) {
    tiles[index].classList.add('correct');
    setTimeout(() => tiles[index].classList.remove('correct'), 250);
    memory.playerIndex++;
    if (memory.playerIndex === memory.sequence.length) {
      memory.phase = 'idle';
      const pts = memory.sequence.length * 12;
      const end = onSuccess(pts, `+${pts} Correct!`);
      if (state.singleRound || end) return;
      memory.level++;
      memory.sequence = [];
      const lvl = $('#memory-level');
      if (lvl) lvl.textContent = memory.level;
      if ($('#memory-start')) {
        $('#memory-start').disabled = false;
        $('#memory-start').textContent = 'Next Round';
      }
      tiles.forEach(t => t.disabled = true);
    }
  } else {
    memory.phase = 'idle';
    tiles[index].classList.add('wrong');
    if (state.singleRound) {
      onFail('Wrong!');
    } else {
      onFail('Wrong!');
      memory.sequence = [];
      memory.level = 1;
      const lvl = $('#memory-level');
      if (lvl) lvl.textContent = memory.level;
      if ($('#memory-start')) {
        $('#memory-start').disabled = false;
        $('#memory-start').textContent = 'Try Again';
      }
    }
    setTimeout(() => tiles.forEach(t => t.classList.remove('wrong')), 500);
  }
}

// ══════════════════════════════════════════════════════════
// QUICK MATH
// ══════════════════════════════════════════════════════════

const mathGame = { answer: 0, round: 0 };

function initMath(opts = {}) {
  mathGame.round = 0;
  if (!state.embedRoot && !document.getElementById('math-problem')) return;
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <div class="math-problem" id="math-problem">?</div>
        <div class="math-options" id="math-options"></div>
        <span class="timer" id="math-timer" style="display:block;text-align:center;margin-top:12px">10</span>
      </div>`;
  }
  nextMathRound(opts);
}

function nextMathRound(opts = {}) {
  mathGame.round++;
  const time = opts.time || Math.max(6, 12 - mathGame.round);

  const op = opts.op || MATH_OPS[randInt(0, Math.min(mathGame.round, MATH_OPS.length) - 1)];
  let a, b, answer;
  if (op === '+') {
    a = opts.a ?? randInt(5, 25);
    b = opts.b ?? randInt(5, 25);
    answer = a + b;
  } else if (op === '-') {
    a = opts.a ?? randInt(15, 40);
    b = opts.b ?? randInt(1, a);
    answer = a - b;
  } else {
    a = opts.a ?? randInt(2, 12);
    b = opts.b ?? randInt(2, 12);
    answer = a * b;
  }

  mathGame.answer = answer;
  const prob = $('#math-problem');
  if (prob) prob.textContent = `${a} ${op} ${b} = ?`;

  const wrong = new Set();
  while (wrong.size < 3) {
    const offset = randInt(-8, 8) || randInt(2, 6);
    wrong.add(answer + offset);
  }
  const options = shuffle([answer, ...wrong]);
  const container = $('#math-options');
  if (!container) return;
  container.innerHTML = '';
  options.forEach(val => {
    const btn = document.createElement('button');
    btn.className = 'math-option';
    btn.textContent = val;
    btn.addEventListener('click', () => { Sounds.play('tap'); onMathAnswer(val, btn); });
    container.appendChild(btn);
  });

  const timerEl = $('#math-timer');
  if (timerEl) {
    startTimer(timerEl, time, () => onFail("Time's up!"));
  }
}

function onMathAnswer(val, btn) {
  clearAllTimers();
  if (val === mathGame.answer) {
    btn.classList.add('correct');
    const pts = 15 + mathGame.round * 3;
    const end = onSuccess(pts, `+${pts}`);
    if (!state.singleRound && !end) setTimeout(() => nextMathRound(), 700);
  } else {
    btn.classList.add('wrong');
    (state.embedRoot || document).querySelectorAll('.math-option').forEach(b => {
      if (Number(b.textContent) === mathGame.answer) b.classList.add('correct');
      b.style.pointerEvents = 'none';
    });
    onFail('Wrong!');
  }
}

// ══════════════════════════════════════════════════════════
// ODD ONE OUT
// ══════════════════════════════════════════════════════════

const oddGame = { round: 1 };

function initOdd(opts = {}) {
  oddGame.round = opts.round || 1;
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <p class="game-instruction">Find the tile that doesn't belong</p>
        <div class="odd-grid" id="odd-grid"></div>
      </div>`;
  }
  const r = $('#odd-round');
  if (r) r.textContent = oddGame.round;
  buildOddRound(opts);
}

function buildOddRound(opts = {}) {
  const gridSize = opts.gridSize || (oddGame.round < 4 ? 9 : 16);
  const cols = gridSize === 9 ? 3 : 4;
  const grid = $('#odd-grid');
  if (!grid) return;
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.maxWidth = cols === 3 ? '300px' : '340px';
  grid.innerHTML = '';

  const shapeIdx = opts.shapeIdx ?? randInt(0, SHAPES.length - 1);
  const colorIdx = opts.colorIdx ?? randInt(0, SHAPE_COLORS.length - 1);
  let oddShape = opts.oddShape;
  if (oddShape === undefined) {
    oddShape = randInt(0, SHAPES.length - 1);
    while (oddShape === shapeIdx) oddShape = randInt(0, SHAPES.length - 1);
  }
  const oddPos = opts.oddPos ?? randInt(0, gridSize - 1);
  const oddColorIdx = (colorIdx + 1 + randInt(0, SHAPE_COLORS.length - 2)) % SHAPE_COLORS.length;

  for (let i = 0; i < gridSize; i++) {
    const tile = document.createElement('button');
    tile.className = 'odd-tile';
    const isOdd = i === oddPos;
    tile.textContent = isOdd ? SHAPES[oddShape] : SHAPES[shapeIdx];
    tile.style.color = isOdd ? SHAPE_COLORS[oddColorIdx] : SHAPE_COLORS[colorIdx];
    tile.addEventListener('click', () => { Sounds.play('tap'); onOddTap(isOdd, tile); });
    grid.appendChild(tile);
  }
}

function onOddTap(isOdd, tile) {
  (state.embedRoot || document).querySelectorAll('.odd-tile').forEach(t => t.style.pointerEvents = 'none');
  if (isOdd) {
    tile.classList.add('correct');
    const pts = oddGame.round * 15;
    const end = onSuccess(pts, `+${pts}`);
    if (state.singleRound || end) return;
    oddGame.round++;
    const r = $('#odd-round');
    if (r) r.textContent = oddGame.round;
    setTimeout(buildOddRound, 800);
  } else {
    tile.classList.add('wrong');
    onFail('Not quite!');
  }
}

// ══════════════════════════════════════════════════════════
// TAP ORDER
// ══════════════════════════════════════════════════════════

const seqGame = { count: 5, next: 1 };

function initSequence(opts = {}) {
  seqGame.count = opts.count || 5;
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <p class="game-instruction">Tap numbers from <strong>1</strong> to <strong id="seq-count">${seqGame.count}</strong> in order</p>
        <div class="sequence-grid" id="sequence-grid"></div>
        <span class="timer" id="seq-timer" style="display:block;text-align:center;margin-top:12px">15</span>
      </div>`;
  }
  buildSequenceRound(opts);
}

function buildSequenceRound(opts = {}) {
  seqGame.next = 1;
  const count = opts.count || seqGame.count;
  seqGame.count = count;
  const sc = $('#seq-count');
  if (sc) sc.textContent = count;

  const total = count + 4;
  const grid = $('#sequence-grid');
  if (!grid) return;
  const allNums = shuffle(Array.from({ length: total }, (_, i) => i + 1));
  grid.innerHTML = '';

  allNums.forEach(num => {
    const tile = document.createElement('button');
    tile.className = 'seq-tile';
    tile.textContent = num;
    if (num > count) tile.style.opacity = '0.35';
    tile.addEventListener('click', () => { Sounds.play('tap'); onSeqTap(num, tile); });
    grid.appendChild(tile);
  });

  const timerEl = $('#seq-timer');
  if (timerEl) {
    startTimer(timerEl, opts.time || Math.max(8, 18 - count), () => onFail("Time's up!"));
  }
}

function onSeqTap(num, tile) {
  if (tile.classList.contains('tapped')) return;
  if (num === seqGame.next) {
    tile.classList.add('tapped');
    seqGame.next++;
    if (seqGame.next > seqGame.count) {
      clearAllTimers();
      const pts = seqGame.count * 10;
      const end = onSuccess(pts, `+${pts}`);
      if (state.singleRound || end) return;
      seqGame.count = Math.min(seqGame.count + 1, 9);
      setTimeout(() => buildSequenceRound(), 800);
    }
  } else {
    tile.classList.add('wrong');
    clearAllTimers();
    (state.embedRoot || document).querySelectorAll('.seq-tile').forEach(t => t.style.pointerEvents = 'none');
    onFail('Wrong order!');
  }
}

// ══════════════════════════════════════════════════════════
// WORD SCRAMBLE
// ══════════════════════════════════════════════════════════

const wordGame = { answer: '', round: 0 };

function scrambleWord(word) {
  let s = word.split('');
  for (let i = 0; i < 6; i++) {
    const j = Math.floor(state.rng() * s.length);
    const k = Math.floor(state.rng() * s.length);
    [s[j], s[k]] = [s[k], s[j]];
  }
  const result = s.join('');
  return result === word && word.length > 2 ? scrambleWord(word) : result;
}

function initWord(opts = {}) {
  wordGame.round = 0;
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <div class="scramble-word" id="scramble-word">?????</div>
        <div class="math-options" id="word-options"></div>
        <span class="timer" id="word-timer" style="display:block;text-align:center;margin-top:12px">15</span>
      </div>`;
  }
  nextWordRound(opts);
}

function nextWordRound(opts = {}) {
  wordGame.round++;
  const answer = opts.word || WORDS[randInt(0, WORDS.length - 1)];
  wordGame.answer = answer;
  const sw = $('#scramble-word');
  if (sw) sw.textContent = scrambleWord(answer);

  const wrong = new Set();
  while (wrong.size < 3) wrong.add(WORDS[randInt(0, WORDS.length - 1)]);
  wrong.delete(answer);
  const opts4 = shuffle([answer, ...Array.from(wrong).slice(0, 3)]);

  const container = $('#word-options');
  if (!container) return;
  container.innerHTML = '';
  opts4.forEach(w => {
    const btn = document.createElement('button');
    btn.className = 'math-option';
    btn.textContent = w;
    btn.addEventListener('click', () => { Sounds.play('tap'); onWordAnswer(w, btn); });
    container.appendChild(btn);
  });

  const timerEl = $('#word-timer');
  if (timerEl) startTimer(timerEl, opts.time || 15, () => onFail("Time's up!"));
}

function onWordAnswer(word, btn) {
  clearAllTimers();
  if (word === wordGame.answer) {
    btn.classList.add('correct');
    const pts = 20 + wordGame.round * 4;
    const end = onSuccess(pts, `+${pts}`);
    if (!state.singleRound && !end) setTimeout(() => nextWordRound(), 700);
  } else {
    btn.classList.add('wrong');
    onFail('Wrong!');
  }
}

// ══════════════════════════════════════════════════════════
// COLOR MATCH (STROOP)
// ══════════════════════════════════════════════════════════

const colorGame = { round: 1, inkIdx: 0 };

function initColor(opts = {}) {
  colorGame.round = opts.round || 1;
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <p class="game-instruction">Tap the <strong>ink color</strong>, not the word</p>
        <div class="stroop-word" id="stroop-word">RED</div>
        <div class="color-options" id="color-options"></div>
      </div>`;
  }
  const r = $('#color-round');
  if (r) r.textContent = colorGame.round;
  buildColorRound(opts);
}

function buildColorRound(opts = {}) {
  const wordIdx = opts.wordIdx ?? randInt(0, STROOP.length - 1);
  let inkIdx = opts.inkIdx ?? randInt(0, STROOP.length - 1);
  if (!opts.inkIdx && inkIdx === wordIdx) inkIdx = (inkIdx + 1) % STROOP.length;
  colorGame.inkIdx = inkIdx;

  const wordEl = $('#stroop-word');
  if (wordEl) {
    wordEl.textContent = STROOP[wordIdx].name;
    wordEl.style.color = STROOP[inkIdx].hex;
  }

  const picks = shuffle(STROOP).slice(0, 4);
  if (!picks.find(c => c.hex === STROOP[inkIdx].hex)) picks[0] = STROOP[inkIdx];

  const container = $('#color-options');
  if (!container) return;
  container.innerHTML = '';
  shuffle(picks).forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'color-option';
    btn.textContent = c.name;
    btn.style.background = c.hex;
    btn.addEventListener('click', () => { Sounds.play('tap'); onColorTap(c.hex, btn); });
    container.appendChild(btn);
  });
}

function onColorTap(hex, btn) {
  (state.embedRoot || document).querySelectorAll('.color-option').forEach(b => b.style.pointerEvents = 'none');
  if (hex === STROOP[colorGame.inkIdx].hex) {
    btn.classList.add('correct');
    const pts = colorGame.round * 18;
    const end = onSuccess(pts, `+${pts}`);
    if (state.singleRound || end) return;
    colorGame.round++;
    const r = $('#color-round');
    if (r) r.textContent = colorGame.round;
    setTimeout(buildColorRound, 800);
  } else {
    btn.classList.add('wrong');
    onFail('Wrong color!');
  }
}

// ══════════════════════════════════════════════════════════
// REACTION
// ══════════════════════════════════════════════════════════

const reactionGame = { round: 1, phase: 'idle', startTime: 0, waitId: null };

function initReaction(opts = {}) {
  reactionGame.round = opts.round || 1;
  reactionGame.phase = 'idle';
  if (state.embedRoot) {
    state.embedRoot.innerHTML = `
      <div class="embedded-game">
        <p class="game-instruction" id="reaction-instruction">Wait for green, then tap!</p>
        <button class="reaction-circle waiting" id="reaction-circle"></button>
        <p class="reaction-time" id="reaction-time"></p>
      </div>`;
  }
  const r = $('#reaction-round');
  if (r) r.textContent = reactionGame.round;
  setupReactionCircle();
  startReactionRound(opts);
}

function setupReactionCircle() {
  const circle = $('#reaction-circle');
  if (!circle) return;
  circle.className = 'reaction-circle waiting';
  circle.onclick = onReactionTap;
}

function startReactionRound(opts = {}) {
  clearAllTimers();
  if (reactionGame.waitId) clearTimeout(reactionGame.waitId);
  reactionGame.phase = 'waiting';
  const circle = $('#reaction-circle');
  const inst = $('#reaction-instruction');
  const timeEl = $('#reaction-time');
  if (circle) circle.className = 'reaction-circle waiting';
  if (inst) inst.textContent = 'Wait for green...';
  if (timeEl) timeEl.textContent = '';

  const wait = opts.wait ?? randInt(1500, 4000);
  reactionGame.waitId = setTimeout(() => {
    reactionGame.phase = 'ready';
    reactionGame.startTime = performance.now();
    if (circle) circle.className = 'reaction-circle ready';
    if (inst) inst.textContent = 'TAP NOW!';
    Sounds.play('go');
  }, wait);
  state.timers.push(reactionGame.waitId);
}

function onReactionTap() {
  const circle = $('#reaction-circle');
  const inst = $('#reaction-instruction');
  const timeEl = $('#reaction-time');

  if (reactionGame.phase === 'waiting') {
    reactionGame.phase = 'idle';
    if (reactionGame.waitId) clearTimeout(reactionGame.waitId);
    if (circle) circle.className = 'reaction-circle too-early';
    if (inst) inst.textContent = 'Too early!';
    onFail('Too early!');
    return;
  }

  if (reactionGame.phase === 'ready') {
    reactionGame.phase = 'idle';
    const ms = Math.round(performance.now() - reactionGame.startTime);
    if (timeEl) timeEl.textContent = `${ms} ms`;
    if (inst) inst.textContent = 'Nice reflexes!';
    const pts = Math.max(10, 120 - Math.floor(ms / 10));
    const end = onSuccess(pts, `+${pts} · ${ms}ms`);
    if (state.singleRound || end) return;
    reactionGame.round++;
    const r = $('#reaction-round');
    if (r) r.textContent = reactionGame.round;
    setTimeout(() => startReactionRound(), 1200);
  }
}

// ══════════════════════════════════════════════════════════
// DAILY CHALLENGE
// ══════════════════════════════════════════════════════════

const Daily = {
  puzzles: [],
  step: 0,
  runScore: 0,
  todayScore: 0,
  completedDate: null,

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved) {
        this.completedDate = saved.dailyCompleted || null;
        this.todayScore = saved.dailyTodayScore || 0;
      }
    } catch (_) { /* ignore */ }
  },

  generatePuzzles(date) {
    const rng = makeRng(hashCode(date));
    const g = [...ALL_GAMES];
    for (let i = g.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [g[i], g[j]] = [g[j], g[i]];
    }
    return g.slice(0, DAILY_COUNT).map((game, i) => ({
      game,
      seed: hashCode(`${date}-${game}-${i}`),
      opts: Daily.buildOpts(game, hashCode(`${date}-${game}-${i}`)),
    }));
  },

  buildOpts(game, seed) {
    const r = makeRng(seed);
    const ri = (a, b) => Math.floor(r() * (b - a + 1)) + a;
    switch (game) {
      case 'memory':
        return { seqLen: 3 + ri(0, 3), autoStart: true };
      case 'math': {
        const ops = ['+', '-', '×'];
        const op = ops[ri(0, 2)];
        if (op === '+') return { op, a: ri(8, 30), b: ri(8, 30), time: 12 };
        if (op === '-') { const a = ri(20, 50); return { op, a, b: ri(1, a), time: 12 }; }
        return { op, a: ri(3, 12), b: ri(3, 12), time: 12 };
      }
      case 'odd': {
        const shapeIdx = ri(0, 5);
        let oddShape = ri(0, 5);
        while (oddShape === shapeIdx) oddShape = ri(0, 5);
        return { gridSize: 9, shapeIdx, colorIdx: ri(0, 5), oddShape, oddPos: ri(0, 8) };
      }
      case 'sequence':
        return { count: 4 + ri(0, 3), time: 14 };
      case 'word':
        return { word: WORDS[ri(0, WORDS.length - 1)], time: 14 };
      case 'color': {
        const wordIdx = ri(0, STROOP.length - 1);
        let inkIdx = ri(0, STROOP.length - 1);
        if (inkIdx === wordIdx) inkIdx = (inkIdx + 1) % STROOP.length;
        return { wordIdx, inkIdx };
      }
      case 'reaction':
        return { wait: 1500 + ri(0, 2500) };
      default:
        return {};
    }
  },

  start() {
    Sounds.unlock();
    Sounds.play('start');
    const date = todayStr();
    state.mode = 'daily';
    state.singleRound = true;
    this.step = 0;
    this.runScore = 0;
    this.puzzles = this.generatePuzzles(date);

    document.getElementById('daily-date').textContent = date;
    document.getElementById('daily-progress').style.width = '0%';
    showScreen('screen-daily');
    this.playCurrent();
  },

  playCurrent() {
    clearAllTimers();
    const p = this.puzzles[this.step];
    document.getElementById('daily-step').textContent = this.step + 1;
    document.getElementById('daily-instruction').innerHTML =
      `Puzzle <span id="daily-step">${this.step + 1}</span> of ${DAILY_COUNT} · <strong>${p.game}</strong>`;
    document.getElementById('daily-progress').style.width = `${(this.step / DAILY_COUNT) * 100}%`;

    state.embedRoot = document.getElementById('daily-game-area');
    state.rng = makeRng(p.seed);
    state.currentGame = p.game;
    GAME_INIT[p.game](p.opts);
  },

  onSuccess(points) {
    this.runScore += points;
    showFeedback(`+${points}`, 'success');
    this.step++;
    if (this.step >= DAILY_COUNT) {
      this.finish(true);
      return true;
    }
    setTimeout(() => this.playCurrent(), 1000);
    return true;
  },

  onFail() {
    showFeedback('Daily puzzle failed!', 'error');
    setTimeout(() => this.finish(false), 1200);
  },

  finish(completed) {
    clearAllTimers();
    const date = todayStr();
    if (completed) {
      this.todayScore = this.runScore;
      this.completedDate = date;
      if (this.runScore > state.dailyBest) state.dailyBest = this.runScore;
      if (state.lastDailyDate) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (state.lastDailyDate === yesterday.toISOString().slice(0, 10)) {
          state.dailyStreak++;
        } else if (state.lastDailyDate !== date) {
          state.dailyStreak = 1;
        }
      } else {
        state.dailyStreak = 1;
      }
      state.lastDailyDate = date;
      state.score += this.runScore;
      if (state.score > state.best) state.best = state.score;
      Sounds.play('win');
      showFeedback(`Daily complete! +${this.runScore}`, 'success');
    }
    state.mode = 'solo';
    state.embedRoot = null;
    state.rng = Math.random;
    saveState();
    updateUI();
    setTimeout(goHome, completed ? 2000 : 0);
  },
};

// ══════════════════════════════════════════════════════════
// MULTIPLAYER (hot-seat)
// ══════════════════════════════════════════════════════════

const Multi = {
  p1: 'Player 1',
  p2: 'Player 2',
  scores: [0, 0],
  round: 0,
  player: 0,
  battleSeed: 0,
  rounds: [],
  phase: 'play', // play | between

  start(p1, p2) {
    Sounds.unlock();
    Sounds.play('start');
    this.p1 = p1 || 'Player 1';
    this.p2 = p2 || 'Player 2';
    this.scores = [0, 0];
    this.round = 0;
    this.player = 0;
    this.battleSeed = Date.now();
    this.phase = 'play';

    document.getElementById('sb-p1-name').textContent = this.p1;
    document.getElementById('sb-p2-name').textContent = this.p2;
    document.getElementById('sb-p1-score').textContent = '0';
    document.getElementById('sb-p2-score').textContent = '0';

    state.mode = 'multi';
    state.singleRound = true;
    showScreen('screen-multi');
    this.startRound();
  },

  startRound() {
    clearAllTimers();
    const rng = makeRng(this.battleSeed + this.round);
    const game = ALL_GAMES[Math.floor(rng() * ALL_GAMES.length)];
    const seed = hashCode(`${this.battleSeed}-${this.round}-${game}`);
    this.rounds[this.round] = { game, seed, opts: Daily.buildOpts(game, seed) };

    document.getElementById('multi-round-label').textContent = `Round ${this.round + 1}/${MULTI_ROUNDS}`;
    this.updateTurn();
    state.embedRoot = document.getElementById('multi-game-area');
    state.rng = makeRng(seed + this.player);
    state.currentGame = game;

    const area = state.embedRoot;
    area.innerHTML = `<p class="game-instruction">Playing <strong>${game}</strong></p>`;
    setTimeout(() => GAME_INIT[game]({ ...this.rounds[this.round].opts, autoStart: game === 'memory' }), 300);
  },

  updateTurn() {
    const name = this.player === 0 ? this.p1 : this.p2;
    document.getElementById('multi-turn').textContent = `${name}'s turn`;
    document.getElementById('sb-p1').classList.toggle('active', this.player === 0);
    document.getElementById('sb-p2').classList.toggle('active', this.player === 1);
  },

  onSuccess(points) {
    this.scores[this.player] += points;
    document.getElementById(`sb-p${this.player + 1}-score`).textContent = this.scores[this.player];
    showFeedback(`+${points}`, 'success');

    if (this.player === 0) {
      this.player = 1;
      this.updateTurn();
      Sounds.play('ready');
      setTimeout(() => {
        state.rng = makeRng(this.rounds[this.round].seed + 1);
        state.embedRoot = document.getElementById('multi-game-area');
        const g = this.rounds[this.round];
        state.embedRoot.innerHTML = `<p class="game-instruction"><strong>${this.p2}</strong> — same puzzle!</p>`;
        setTimeout(() => GAME_INIT[g.game]({ ...g.opts, autoStart: g.game === 'memory' }), 300);
      }, 1100);
      return true;
    }

    this.round++;
    this.player = 0;
    if (this.round >= MULTI_ROUNDS) {
      setTimeout(() => this.showResults(), 1000);
      return true;
    }
    setTimeout(() => this.startRound(), 1100);
    return true;
  },

  onFail() {
    showFeedback(`${this.player === 0 ? this.p1 : this.p2}: 0 pts`, 'error');
    if (this.player === 0) {
      this.player = 1;
      this.updateTurn();
      setTimeout(() => {
        state.rng = makeRng(this.rounds[this.round].seed + 1);
        state.embedRoot = document.getElementById('multi-game-area');
        const g = this.rounds[this.round];
        GAME_INIT[g.game]({ ...g.opts, autoStart: g.game === 'memory' });
      }, 1100);
      return;
    }
    this.round++;
    this.player = 0;
    if (this.round >= MULTI_ROUNDS) {
      setTimeout(() => this.showResults(), 1000);
      return;
    }
    setTimeout(() => this.startRound(), 1100);
  },

  showResults() {
    clearAllTimers();
    state.mode = 'solo';
    state.embedRoot = null;
    state.rng = Math.random;

    const [s1, s2] = this.scores;
    let winner;
    if (s1 > s2) winner = this.p1;
    else if (s2 > s1) winner = this.p2;
    else winner = 'Draw';

    document.getElementById('result-winner').textContent =
      winner === 'Draw' ? "It's a Draw!" : `${winner} Wins!`;
    document.getElementById('result-scores').textContent = `${s1} — ${s2}`;
    document.getElementById('final-p1-name').textContent = this.p1;
    document.getElementById('final-p2-name').textContent = this.p2;
    document.getElementById('final-p1-score').textContent = s1;
    document.getElementById('final-p2-score').textContent = s2;

    Sounds.play('win');
    showScreen('screen-multi-result');
  },

  shareResult() {
    const [s1, s2] = this.scores;
    const winner = s1 > s2 ? this.p1 : s2 > s1 ? this.p2 : 'Draw';
    const text = `🧠 Brain Puzzle Battle!\n${this.p1}: ${s1} — ${this.p2}: ${s2}\n${winner === 'Draw' ? "It's a draw!" : `${winner} wins!`}\nPlay at: Brain Puzzle`;
    navigator.clipboard.writeText(text).then(() => showFeedback('Copied!', 'success'));
  },
};

// ══════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════

const GAME_INIT = {
  memory: initMemory,
  math: initMath,
  odd: initOdd,
  sequence: initSequence,
  word: initWord,
  color: initColor,
  reaction: initReaction,
};

function startSoloGame(game) {
  Sounds.unlock();
  Sounds.play('click');
  state.mode = 'solo';
  state.singleRound = false;
  state.embedRoot = null;
  state.rng = Math.random;
  state.currentGame = game;
  showScreen(`screen-${game}`);
  GAME_INIT[game]();
}

document.querySelectorAll('.puzzle-card').forEach(card => {
  card.addEventListener('click', () => startSoloGame(card.dataset.game));
});

document.querySelectorAll('[data-back]').forEach(btn => {
  btn.addEventListener('click', goHome);
});

document.getElementById('daily-banner').addEventListener('click', () => Daily.start());
document.getElementById('multiplayer-btn').addEventListener('click', () => {
  Sounds.unlock();
  showScreen('screen-multi-setup');
});

document.getElementById('multi-start').addEventListener('click', () => {
  const p1 = document.getElementById('p1-name').value.trim() || 'Player 1';
  const p2 = document.getElementById('p2-name').value.trim() || 'Player 2';
  Multi.start(p1, p2);
});

document.getElementById('multi-quit').addEventListener('click', goHome);
document.getElementById('share-result').addEventListener('click', () => Multi.shareResult());
document.getElementById('rematch-btn').addEventListener('click', () => {
  Multi.start(Multi.p1, Multi.p2);
});

document.getElementById('sound-toggle').addEventListener('click', () => {
  Sounds.unlock();
  state.soundOn = !state.soundOn;
  Sounds.setEnabled(state.soundOn);
  const btn = document.getElementById('sound-toggle');
  btn.textContent = state.soundOn ? '🔊' : '🔇';
  btn.classList.toggle('muted', !state.soundOn);
  saveState();
  if (state.soundOn) Sounds.play('tap');
});

loadState();
Daily.load();
Sounds.setEnabled(state.soundOn);
document.getElementById('sound-toggle').textContent = state.soundOn ? '🔊' : '🔇';
document.getElementById('sound-toggle').classList.toggle('muted', !state.soundOn);
updateUI();
