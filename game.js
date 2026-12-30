'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#64b5f6', // J - light blue
  '#ffb74d', // L - orange
  '#f48fb1', // Ring - pink
  '#4db6ac', // + - teal
  '#a1887f', // U - brown
  '#dce775', // Y - lime
  '#e0e0e0', // 1x1 - grey
];

const LIGHT_COLORS = [
  null,
  '#00acc1', // I
  '#f9a825', // O
  '#8e24aa', // T
  '#43a047', // S
  '#e53935', // Z
  '#1e88e5', // J
  '#fb8c00', // L
  '#d81b60', // Ring
  '#00897b', // +
  '#6d4c41', // U
  '#9e9d24', // Y
  '#757575', // 1x1
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Ring
  [[0,9,0],[9,9,9],[0,9,0]],                  // +
  [[10,0,10],[10,10,10],[0,0,0]],             // U
  [[11,0,11],[0,11,0],[0,11,0]],              // Y
  [[12]],                                      // 1x1
];

const LINE_SCORES = [0, 100, 300, 500, 800];

// ---- Combo / bonus ----
const TSPIN_SCORES = [400, 800, 1200, 1600]; // 0..3 líneas (por nivel)
const COMBO_MAX_MULT = 4;                    // x1, x2, x3, x4 (tope)
const B2B_FACTOR = 1.5;                      // tetris / T-spin seguidos
const PERFECT_CLEAR_BONUS = 3000;            // por nivel

// ---- Retos ----
const GARBAGE = 14;             // bloque fijo gris (reto de excavación)
const CHALLENGES = {
  free:   { name: 'Juego libre',        desc: 'Sin objetivo: sobrevive y suma puntos.' },
  sprint: { name: 'Sprint 40',          desc: 'Limpia 40 líneas en 2:00.', goalLines: 40, timeLimit: 120000 },
  dig:    { name: 'Excavación',         desc: 'El tablero empieza con 8 filas de bloques fijos: elimínalos todos.', garbageRows: 8 },
  spin:   { name: 'Tablero giratorio',  desc: 'Llega a 40 líneas: el tablero gira 90° con cada nivel.', goalLines: 40, spin: true },
};
const BEST_KEY = 'tetris-best';

// ---- Power-ups ----
const WILD = 13;                // índice de bloque comodín (arcoíris)
const POWER_CHANCE = 0.15;      // probabilidad de que una pieza lleve un power-up
const FREEZE_MS = 5000;
const PAINT_MS = 10000;
const PAINT_GAPS = 2;           // con paint activo, una fila se limpia con hasta 2 huecos
const POWERS = {
  bomb:    { icon: '💣', name: 'Bomba' },
  laser:   { icon: '⚡', name: 'Láser' },
  paint:   { icon: '🎨', name: 'Pintura' },
  gravity: { icon: '⬇️', name: 'Gravedad' },
  freeze:  { icon: '❄️', name: 'Congelar' },
};
const POWER_TYPES = Object.keys(POWERS);

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const powerEl = document.getElementById('power-slot');
const statusEl = document.getElementById('power-status');
const comboEl = document.getElementById('combo-status');
const soundBtn = document.getElementById('sound-btn');
const menuEl = document.getElementById('menu');
const menuList = document.getElementById('menu-list');
const menuBtn = document.getElementById('menu-btn');
const pauseMenu = document.getElementById('pause-menu');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const pauseModesBtn = document.getElementById('pause-modes-btn');
const controlsBtn = document.getElementById('controls-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSel = document.getElementById('start-level');
let startLevel = 1; // nivel inicial elegido para la próxima partida (solo Juego libre)
const gameContainer = document.querySelector('.game-container');
const challengeNameEl = document.getElementById('challenge-name');
const challengeInfoEl = document.getElementById('challenge-info');

const themeBtn = document.getElementById('theme-btn');
const THEME_KEY = 'tetris-theme';
let theme = 'dark';
let gridColor = '#22222e';
let highlightColor = 'rgba(255,255,255,0.12)';

function applyTheme(t) {
  theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  const styles = getComputedStyle(document.documentElement);
  gridColor = styles.getPropertyValue('--grid').trim() || gridColor;
  highlightColor = styles.getPropertyValue('--highlight').trim() || highlightColor;
  themeBtn.textContent = theme === 'light' ? '☾ Oscuro' : '☀ Claro';
  // Redibujar (necesario si el juego está en pausa o terminado)
  if (current) draw();
  if (next) drawNext();
}

// ---- Records (localStorage) ----
const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const gameRecordsEl = document.getElementById('game-records');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
let records = loadRecords();
let pendingRecord = null; // { score, lines } esperando nombre
let highlightRecord = null; // objeto del top a resaltar
let maxComboThisGame = 0;

function loadRecords() {
  const empty = { top: [], bestCombo: 0, maxLines: 0 };
  try {
    const r = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (!r || !Array.isArray(r.top)) return empty;
    return {
      top: r.top.filter(t => t && Number.isFinite(t.score))
        .map(t => ({ ...t, name: String(t.name ?? 'Jugador').slice(0, 12) }))
        .sort((a, b) => b.score - a.score).slice(0, MAX_RECORDS),
      bestCombo: Number(r.bestCombo) || 0,
      maxLines: Number(r.maxLines) || 0,
    };
  } catch (e) { return empty; }
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) {}
}

function qualifiesForTop(s) {
  return s > 0 && (records.top.length < MAX_RECORDS || s > records.top[records.top.length - 1].score);
}

function renderRecordsInto(listEl, statsEl) {
  listEl.textContent = '';
  if (!records.top.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Sin records todavía';
    listEl.appendChild(li);
  }
  records.top.forEach(t => {
    const li = document.createElement('li');
    if (t === highlightRecord) li.className = 'highlight';
    const n = document.createElement('span');
    n.className = 'rec-name';
    n.textContent = t.name;
    const s = document.createElement('span');
    s.className = 'rec-score';
    s.textContent = t.score.toLocaleString();
    li.append(n, s);
    listEl.appendChild(li);
  });
  statsEl.textContent = `Mejor combo: ${records.bestCombo} · Líneas máx: ${records.maxLines}`;
}

function renderRecords() {
  renderRecordsInto(document.getElementById('records-list'), document.getElementById('records-stats'));
  renderRecordsInto(document.getElementById('overlay-records-list'), document.getElementById('overlay-records-stats'));
}

function recordGameEnd() {
  records.bestCombo = Math.max(records.bestCombo, maxComboThisGame);
  records.maxLines = Math.max(records.maxLines, lines);
  saveRecords();
  highlightRecord = null;
  pendingRecord = qualifiesForTop(score) ? { score, lines } : null;
  gameRecordsEl.classList.remove('hidden');
  nameForm.classList.toggle('hidden', !pendingRecord);
  renderRecords();
  if (pendingRecord) { nameInput.value = ''; setTimeout(() => nameInput.focus(), 150); }
}

function submitRecordName() {
  if (!pendingRecord) return;
  const entry = {
    name: nameInput.value.trim().slice(0, 12) || 'Jugador',
    score: pendingRecord.score,
    lines: pendingRecord.lines,
    date: new Date().toISOString(),
  };
  records.top.push(entry);
  records.top.sort((a, b) => b.score - a.score);
  records.top = records.top.slice(0, MAX_RECORDS);
  highlightRecord = entry;
  pendingRecord = null;
  saveRecords();
  nameForm.classList.add('hidden');
  renderRecords();
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let heldPower, freezeLeft, paintLeft;
let combo = 0, b2b = false, lastRotate = false;
let challengeId = 'free', ch = CHALLENGES.free, elapsed = 0, inMenu = false, spinAngle = 0;

function fmtTime(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function loadBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; }
}

function saveBest(id, ms) {
  const best = loadBest();
  if (best[id] && best[id] <= ms) return false;
  best[id] = ms;
  try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) {}
  return true;
}

function addGarbage(rows) {
  for (let i = 0; i < rows; i++) {
    const r = ROWS - 1 - i;
    board[r].fill(GARBAGE);
    board[r][Math.floor(Math.random() * COLS)] = 0;
    if (Math.random() < 0.4) board[r][Math.floor(Math.random() * COLS)] = 0;
  }
}

function countGarbage() {
  let n = 0;
  for (const row of board) for (const v of row) if (v === GARBAGE) n++;
  return n;
}

function updateChallengeHUD() {
  challengeNameEl.textContent = ch.name;
  let info = '—';
  if (ch.timeLimit) info = `${lines}/${ch.goalLines} · ${fmtTime(ch.timeLimit - elapsed)}`;
  else if (ch.goalLines) info = `${lines}/${ch.goalLines} · ${fmtTime(elapsed)}`;
  else if (ch.garbageRows) info = `Fijos: ${countGarbage()} · ${fmtTime(elapsed)}`;
  challengeInfoEl.textContent = info;
}

function updateSpin() {
  if (!ch.spin) return;
  const target = (level - 1) * 90;
  if (target === spinAngle) return;
  spinAngle = target;
  canvas.style.transform = `rotate(${spinAngle}deg)`;
  sfx.spin();
  addPopup('¡EL TABLERO GIRA!', '#ce93d8', 120, 20);
}

function finishChallenge(won) {
  gameOver = true;
  cancelAnimationFrame(animId);
  if (won) {
    sfx.perfect();
    const isBest = saveBest(challengeId, elapsed);
    overlayTitle.textContent = '¡RETO COMPLETADO!';
    overlayTitle.style.color = 'var(--accent)';
    overlayScore.textContent = `Tiempo: ${fmtTime(elapsed)}${isBest ? ' · ¡Nuevo récord!' : ''} · Puntuación: ${score.toLocaleString()}`;
  } else {
    sfx.over();
    overlayTitle.textContent = 'TIEMPO AGOTADO';
    overlayScore.textContent = `Líneas: ${lines}/${ch.goalLines}`;
  }
  updateChallengeHUD();
  draw();
  overlay.classList.remove('hidden');
  recordGameEnd();
}

function checkChallenge() {
  if (gameOver) return;
  if (ch.goalLines && lines >= ch.goalLines) finishChallenge(true);
  else if (ch.garbageRows && countGarbage() === 0) finishChallenge(true);
}

function buildMenu() {
  const best = loadBest();
  menuList.innerHTML = '';
  for (const [id, c] of Object.entries(CHALLENGES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-item';
    const name = document.createElement('strong');
    name.textContent = c.name;
    const desc = document.createElement('span');
    desc.textContent = c.desc;
    b.append(name, desc);
    if (best[id]) {
      const bt = document.createElement('em');
      bt.textContent = `Mejor tiempo: ${fmtTime(best[id])}`;
      b.append(bt);
    }
    b.addEventListener('click', () => { menuEl.classList.add('hidden'); inMenu = false; init(id); b.blur(); });
    menuList.append(b);
  }
}

function showMenu() {
  paused = false;
  pauseMenu.classList.add('hidden');
  if (pendingRecord) submitRecordName();
  highlightRecord = null;
  renderRecords();
  inMenu = true;
  cancelAnimationFrame(animId);
  overlay.classList.add('hidden');
  buildMenu();
  menuEl.classList.remove('hidden');
}

// ---------------- Sonido (WebAudio sintetizado, sin archivos) ----------------
const SOUND_KEY = 'tetris-muted';
let muted = false;
let audioCtx = null;
try { muted = localStorage.getItem(SOUND_KEY) === '1'; } catch (e) {}

function audio() {
  if (muted) return null;
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, { type = 'square', vol = 0.06, delay = 0, slide = 0 } = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.12, delay = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  const g = a.createGain();
  src.buffer = buf;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g).connect(a.destination);
  src.start(t);
}

function arpeggio(notes, step, opts) {
  notes.forEach((f, i) => tone(f, step * 1.6, { ...opts, delay: i * step }));
}

const sfx = {
  move:   () => tone(220, 0.03, { vol: 0.025 }),
  rotate: () => tone(330, 0.05, { type: 'triangle', vol: 0.05, slide: 120 }),
  lock:   () => tone(110, 0.08, { type: 'triangle', vol: 0.09, slide: -40 }),
  drop:   () => { tone(140, 0.12, { type: 'sawtooth', vol: 0.08, slide: -90 }); noise(0.08, 0.06); },
  clear:  n => arpeggio([392, 494, 587, 784].slice(0, Math.max(1, n)), 0.07, { type: 'square', vol: 0.06 }),
  tetris: () => arpeggio([523, 659, 784, 1047, 1319], 0.07, { type: 'square', vol: 0.07 }),
  tspin:  () => { arpeggio([330, 415, 523, 659], 0.06, { type: 'sawtooth', vol: 0.05 }); noise(0.15, 0.04, 0.1); },
  combo:  c => tone(440 * Math.pow(1.122, Math.min(c, 10)), 0.14, { type: 'triangle', vol: 0.08, delay: 0.22, slide: 120 }),
  b2b:    () => arpeggio([659, 880], 0.08, { type: 'triangle', vol: 0.07 }),
  perfect: () => arpeggio([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.08, { type: 'square', vol: 0.07 }),
  pickup: () => arpeggio([880, 1175], 0.05, { type: 'sine', vol: 0.07 }),
  power:  type => {
    if (type === 'bomb') { noise(0.4, 0.2); tone(90, 0.35, { type: 'sawtooth', vol: 0.1, slide: -60 }); }
    else if (type === 'laser') tone(1500, 0.25, { type: 'sawtooth', vol: 0.06, slide: -1300 });
    else if (type === 'paint') arpeggio([392, 494, 587, 740, 988], 0.05, { type: 'triangle', vol: 0.07 });
    else if (type === 'gravity') tone(500, 0.3, { type: 'sine', vol: 0.1, slide: -420 });
    else if (type === 'freeze') { tone(1800, 0.4, { type: 'sine', vol: 0.06, slide: -600 }); tone(2400, 0.4, { type: 'sine', vol: 0.04, delay: 0.05 }); }
  },
  spin:   () => tone(200, 0.6, { type: 'sine', vol: 0.09, slide: 500 }),
  over:   () => arpeggio([392, 349, 311, 262, 196], 0.14, { type: 'sawtooth', vol: 0.07 }),
};

function setMuted(m) {
  muted = m;
  try { localStorage.setItem(SOUND_KEY, m ? '1' : '0'); } catch (e) {}
  soundBtn.textContent = muted ? '🔇 Silencio' : '🔊 Sonido';
}

// ---------------- Efectos visuales ----------------
let popups = [], particles = [], flashes = [], shakeLeft = 0, shakeMag = 0;

function addPopup(text, color, y, size = 20) {
  popups.push({ text, color, y, size, life: 1500, max: 1500 });
}

function burst(x, y, color, n, speed = 0.25) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.1, color, size: 2 + Math.random() * 3, life: 600 + Math.random() * 400, max: 1000 });
  }
}

function shake(mag, ms) { shakeMag = mag; shakeLeft = ms; }

function fxUpdate(dt) {
  dt = Math.min(dt, 100);
  for (const p of particles) {
    p.vy += 0.0009 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
  for (const f of flashes) f.life -= dt;
  flashes = flashes.filter(f => f.life > 0);
  for (const p of popups) { p.life -= dt; p.y -= 0.03 * dt; }
  popups = popups.filter(p => p.life > 0);
  if (shakeLeft > 0) shakeLeft = Math.max(0, shakeLeft - dt);
}

function fxDraw() {
  for (const f of flashes) {
    ctx.globalAlpha = Math.max(0, f.life / f.max) * 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, f.row * BLOCK, COLS * BLOCK, BLOCK);
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of popups) {
    ctx.globalAlpha = Math.min(1, p.life / 400);
    ctx.font = `800 ${p.size}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(p.text, COLS * BLOCK / 2, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, COLS * BLOCK / 2, p.y);
  }
  ctx.globalAlpha = 1;
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map(row => [...row]);
  const piece = { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0, power: null };
  if (Math.random() < POWER_CHANCE) {
    // una de las celdas ocupadas lleva el power-up
    const cells = [];
    shape.forEach((row, r) => row.forEach((v, c) => { if (v) cells.push([r, c]); }));
    const [pr, pc] = cells[Math.floor(Math.random() * cells.length)];
    piece.power = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
    piece.pr = pr;
    piece.pc = pc;
  }
  return piece;
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      if (current.power) {
        const rows = current.shape.length;
        const { pr, pc } = current;
        current.pr = pc;
        current.pc = rows - 1 - pr;
      }
      current.shape = rotated;
      current.x += kick;
      lastRotate = true;
      sfx.rotate();
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
  // la pieza con power-up lo entrega al fijarse (sustituye al guardado)
  if (current.power) {
    heldPower = current.power;
    sfx.pickup();
    updatePowerHUD();
  }
}

function isTSpin() {
  // T fijada tras un giro con >=3 de las 4 esquinas del cuadro 3x3 ocupadas
  if (current.type !== 3 || !lastRotate) return false;
  let n = 0;
  for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    const x = current.x + dx, y = current.y + dy;
    if (x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x])) n++;
  }
  return n >= 3;
}

function clearLines(tspin = false) {
  const removed = [];
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    const gaps = board[r].filter(v => v === 0).length;
    if (gaps <= (paintLeft > 0 ? PAINT_GAPS : 0)) {
      removed.push({ row: r - cleared, cells: board[r].slice() });
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (!cleared && !tspin) return 0;

  // ---- puntuación base ----
  const base = tspin ? TSPIN_SCORES[Math.min(cleared, 3)] : (LINE_SCORES[cleared] || 0);
  let pts = base * level;
  const labels = [];
  let sound = null;
  const perfect = cleared > 0 && board.every(row => row.every(v => v === 0));

  if (tspin) labels.push([`T-SPIN ${['', 'SINGLE', 'DOUBLE', 'TRIPLE'][Math.min(cleared, 3)]}`.trim(), '#ce93d8']);
  else if (cleared === 4) labels.push(['TETRIS!', '#4dd0e1']);

  if (cleared) {
    // back-to-back: tetris o T-spin con líneas, consecutivos
    const difficult = cleared === 4 || tspin;
    if (difficult) {
      if (b2b) { pts = Math.floor(pts * B2B_FACTOR); labels.push(['BACK-TO-BACK x1.5', '#ffb74d']); }
      b2b = true;
    } else {
      b2b = false;
    }
    // combo: líneas en turnos consecutivos
    combo++;
    maxComboThisGame = Math.max(maxComboThisGame, combo);
    const mult = Math.min(COMBO_MAX_MULT, combo);
    if (mult > 1) {
      pts *= mult;
      labels.push([`COMBO x${mult}`, '#fff176']);
    }
    if (perfect) {
      pts += PERFECT_CLEAR_BONUS * level;
      labels.push(['PERFECT CLEAR!', '#f48fb1']);
    }
  }
  score += pts;

  // ---- sonido ----
  if (tspin) sfx.tspin(); else if (cleared === 4) sfx.tetris(); else sfx.clear(cleared);
  if (cleared && combo > 1) sfx.combo(combo);
  if (labels.some(l => l[0].startsWith('BACK'))) sfx.b2b();
  if (perfect) sfx.perfect();

  // ---- efectos visuales ----
  for (const { row, cells } of removed) {
    flashes.push({ row, life: 250, max: 250 });
    cells.forEach((v, c) => {
      if (v) burst(c * BLOCK + BLOCK / 2, row * BLOCK + BLOCK / 2, blockColor(v, c, row), 2);
    });
  }
  if (perfect) for (let i = 0; i < 60; i++)
    burst(Math.random() * COLS * BLOCK, Math.random() * ROWS * BLOCK * 0.6, `hsl(${Math.random() * 360},80%,60%)`, 1, 0.1);
  if (perfect || cleared === 4) shake(8, 350);
  else if (tspin) shake(5, 250);
  labels.push([`+${pts.toLocaleString()}`, '#ffffff']);
  labels.forEach(([t, color], i) => addPopup(t, color, 200 + i * 28, i === labels.length - 1 ? 16 : 22));

  if (cleared) {
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateSpin();
  }
  updateHUD();
  return cleared;
}

function usePower() {
  if (!heldPower) return;
  const type = heldPower;
  heldPower = null;
  sfx.power(type);
  // centro del área: posición de aterrizaje de la pieza actual
  const cx = current.x + Math.floor(current.shape[0].length / 2);
  const cy = ghostY() + Math.floor(current.shape.length / 2);
  switch (type) {
    case 'bomb':
      for (let r = cy - 1; r <= cy + 1; r++)
        for (let c = cx - 1; c <= cx + 1; c++)
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
            if (board[r][c]) burst(c * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, blockColor(board[r][c], c, r), 4, 0.35);
            board[r][c] = 0;
          }
      shake(6, 300);
      break;
    case 'laser': {
      // limpia la fila más baja que tenga bloques
      let r = ROWS - 1;
      while (r > 0 && board[r].every(v => v === 0)) r--;
      if (board[r].some(v => v !== 0)) {
        board[r].forEach((v, c) => { if (v) burst(c * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, blockColor(v, c, r), 3); });
        flashes.push({ row: r, life: 250, max: 250 });
        board.splice(r, 1);
        board.unshift(new Array(COLS).fill(0));
        score += 100 * level;
      }
      break;
    }
    case 'paint':
      paintLeft = PAINT_MS;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (board[r][c] && board[r][c] !== GARBAGE) board[r][c] = WILD;
      break;
    case 'gravity':
      // las 3 columnas alrededor de la pieza: los bloques caen y rellenan los huecos
      for (let c = Math.max(0, cx - 1); c <= Math.min(COLS - 1, cx + 1); c++) {
        const col = [];
        for (let r = 0; r < ROWS; r++) if (board[r][c]) col.push(board[r][c]);
        for (let r = ROWS - 1; r >= 0; r--) board[r][c] = col.pop() || 0;
      }
      clearLines();
      break;
    case 'freeze':
      freezeLeft = FREEZE_MS;
      break;
  }
  updateHUD();
  updatePowerHUD();
  checkChallenge();
}

function updatePowerHUD() {
  powerEl.textContent = heldPower ? `${POWERS[heldPower].icon} ${POWERS[heldPower].name}` : '—';
  const st = [];
  if (freezeLeft > 0) st.push(`❄️ ${(freezeLeft / 1000).toFixed(1)}s`);
  if (paintLeft > 0) st.push(`🎨 ${(paintLeft / 1000).toFixed(1)}s`);
  statusEl.textContent = st.join('  ');
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  if (gy > current.y) lastRotate = false;
  current.y = gy;
  sfx.drop();
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const tspin = isTSpin();
  merge();
  if (!clearLines(tspin)) {
    combo = 0;
    if (!tspin) sfx.lock();
  }
  checkChallenge();
  if (gameOver) return;
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  lastRotate = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  const parts = [];
  if (combo > 1) parts.push(`COMBO ${combo} · x${Math.min(COMBO_MAX_MULT, combo)}`);
  if (b2b) parts.push('B2B activo');
  comboEl.textContent = parts.join(' | ') || '—';
}

function drawIcon(context, x, y, size, type) {
  context.font = `${Math.floor(size * 0.55)}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(POWERS[type].icon, x * size + size / 2, y * size + size / 2 + 1);
}

// ===== Skins =====
// Cada skin define una paleta opcional (por tema) y una función de dibujo.
function skinRoundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  retro: {
    label: 'Retro',
    colors: null, // usa COLORS / LIGHT_COLORS
    draw(context, px, py, s, color) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, s - 2, s - 2);
      context.fillStyle = highlightColor;
      context.fillRect(px + 1, py + 1, s - 2, 4);
    },
  },
  neon: {
    label: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#d500f9', '#39ff14', '#ff1744', '#2979ff', '#ff9100', '#ff4fd8'],
    gridColor: '#15152b',
    draw(context, px, py, s, color) {
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 3, py + 3, s - 6, s - 6);
      context.shadowBlur = 0;
      context.fillStyle = color;
      context.globalAlpha *= 0.35;
      context.fillRect(px + 4, py + 4, s - 8, s - 8);
    },
  },
  pastel: {
    label: 'Pastel',
    colors: [null, '#a8e6ef', '#fff1b8', '#d9b8f0', '#b9e8c2', '#f7b8bd', '#b3d4fb', '#fbd3a6', '#f9c6dc'],
    draw(context, px, py, s, color) {
      context.fillStyle = color;
      skinRoundRect(context, px + 2, py + 2, s - 4, s - 4, s * 0.28);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.45)';
      skinRoundRect(context, px + 5, py + 5, s - 10, 5, 2.5);
      context.fill();
    },
  },
  pixel: {
    label: 'Pixel art',
    colors: null,
    draw(context, px, py, s, color) {
      const u = Math.max(2, Math.floor(s / 6));
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, s - 2, s - 2);
      // textura: tablero de ajedrez de píxeles claros y oscuros
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
          const ox = px + 1 + i * u, oy = py + 1 + j * u;
          if (ox + u > px + s - 1 || oy + u > py + s - 1) continue;
          if ((i + j) % 2 === 0) {
            context.fillStyle = 'rgba(255,255,255,0.18)';
            context.fillRect(ox, oy, u, u);
          }
        }
      }
      // bordes duros
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(px + 1, py + s - 1 - u, s - 2, u);
      context.fillRect(px + s - 1 - u, py + 1, u, s - 2);
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fillRect(px + 1, py + 1, s - 2, u / 2 | 0 || 1);
      context.fillRect(px + 1, py + 1, u / 2 | 0 || 1, s - 2);
    },
  },
};

const SKIN_KEY = 'tetris-skin';
let skin = 'retro';
const skinSelect = document.getElementById('skin-select');

function blockColor(colorIndex, x = 0, y = 0) {
  if (colorIndex === GARBAGE) return theme === 'light' ? '#607d8b' : '#78909c';
  if (colorIndex === WILD)
    return `hsl(${(x * 40 + y * 25) % 360}, 75%, ${theme === 'light' ? 50 : 65}%)`;
  const base = theme === 'light' ? LIGHT_COLORS : COLORS;
  const palette = SKINS[skin].colors;
  // las paletas de skin solo cubren las piezas clásicas: el resto usa la base
  return (palette && palette[colorIndex]) || base[colorIndex];
}

function currentGridColor() {
  return SKINS[skin].gridColor || gridColor;
}

function applySkin(name) {
  skin = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : 'retro';
  document.documentElement.dataset.skin = skin;
  if (skinSelect) skinSelect.value = skin;
  // Redibujar (necesario si el juego está en pausa o terminado)
  if (current) draw();
  if (next) drawNext();
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.save();
  context.globalAlpha = alpha ?? 1;
  SKINS[skin].draw(context, x * size, y * size, size, blockColor(colorIndex, x, y));
  context.restore(); // restaura alpha, shadowBlur y shadowColor
}

function drawGrid() {
  ctx.strokeStyle = currentGridColor();
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (shakeLeft > 0) {
    const m = shakeMag * (shakeLeft / 350);
    ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
  }
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.power) drawIcon(ctx, current.x + current.pc, current.y + current.pr, BLOCK, current.power);

  fxDraw();
  ctx.restore();
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  if (next.power) drawIcon(nextCtx, offX + next.pc, offY + next.pr, NB, next.power);
}

function endGame() {
  if (gameOver) return;
  gameOver = true;
  sfx.over();
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
  recordGameEnd();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    pauseMenu.classList.add('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    lastTime = performance.now();
    dropAccum = 0;
    cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
  } else {
    cancelAnimationFrame(animId);
    pauseControls.classList.add('hidden');
    startLevelSel.value = String(startLevel);
    pauseMenu.classList.remove('hidden');
    resumeBtn.focus();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  if (freezeLeft > 0) freezeLeft = Math.max(0, freezeLeft - dt);
  if (paintLeft > 0) paintLeft = Math.max(0, paintLeft - dt);
  updatePowerHUD();
  fxUpdate(dt);
  elapsed += dt;
  if (ch.timeLimit && elapsed >= ch.timeLimit) { finishChallenge(false); return; }
  updateChallengeHUD();
  // congelado: la gravedad se detiene (el jugador aún puede mover)
  if (freezeLeft > 0) dropAccum = 0; else dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastRotate = false;
    } else {
      lockPiece();
    }
  }
  draw();
  // endGame() pudo ejecutarse en este frame (lockPiece -> spawn); no reprogramar
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init(id) {
  if (pendingRecord) submitRecordName(); // no perder un record sin guardar
  if (typeof id === 'string') challengeId = id;
  ch = CHALLENGES[challengeId];
  elapsed = 0;
  spinAngle = 0;
  canvas.style.transition = 'none';
  canvas.style.transform = 'rotate(0deg)';
  void canvas.offsetWidth;
  canvas.style.transition = '';
  gameContainer.classList.toggle('spin-mode', !!ch.spin);
  overlayTitle.style.color = '';
  board = createBoard();
  if (ch.garbageRows) addGarbage(ch.garbageRows);
  score = 0;
  lines = 0;
  level = challengeId === 'free' ? startLevel : 1;
  lines = (level - 1) * 10; // coherente con level = floor(lines/10)+1
  paused = false;
  gameOver = false;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  dropAccum = 0;
  heldPower = null;
  combo = 0;
  maxComboThisGame = 0;
  pendingRecord = null;
  highlightRecord = null;
  gameRecordsEl.classList.add('hidden');
  nameForm.classList.add('hidden');
  b2b = false;
  lastRotate = false;
  popups = []; particles = []; flashes = []; shakeLeft = 0;
  freezeLeft = 0;
  paintLeft = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  updatePowerHUD();
  updateChallengeHUD();
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  // No interferir mientras se escribe en un campo de texto
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyM') { setMuted(!muted); return; }
  if (inMenu) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    togglePause();
    return;
  }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) { current.x--; lastRotate = false; sfx.move(); }
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) { current.x++; lastRotate = false; sfx.move(); }
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'KeyC':
      usePower();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

nameForm.addEventListener('submit', e => { e.preventDefault(); submitRecordName(); });

document.querySelectorAll('.reset-records-btn').forEach(btn => btn.addEventListener('click', e => {
  e.currentTarget.blur();
  const ok = confirm('¿Borrar todos los records?');
  lastTime = performance.now(); // evita un salto de gravedad tras el diálogo
  dropAccum = 0;
  if (!ok) return;
  records = { top: [], bestCombo: 0, maxLines: 0 };
  highlightRecord = null;
  saveRecords();
  renderRecords();
}));

renderRecords();

resumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', () => init(challengeId));
pauseModesBtn.addEventListener('click', showMenu);
controlsBtn.addEventListener('click', () => pauseControls.classList.toggle('hidden'));
for (let i = 1; i <= 10; i++) startLevelSel.add(new Option(String(i), String(i)));
startLevelSel.addEventListener('change', () => {
  startLevel = Math.min(10, Math.max(1, parseInt(startLevelSel.value, 10) || 1));
  startLevelSel.blur();
});

restartBtn.addEventListener('click', () => { init(challengeId); restartBtn.blur(); });
menuBtn.addEventListener('click', () => { showMenu(); menuBtn.blur(); });

soundBtn.addEventListener('click', () => {
  setMuted(!muted);
  soundBtn.blur();
});
setMuted(muted);

skinSelect.addEventListener('change', () => {
  try { localStorage.setItem(SKIN_KEY, skinSelect.value); } catch (e) {}
  applySkin(skinSelect.value);
  skinSelect.blur(); // evita que las flechas/Espacio cambien la skin
});

let savedSkin = 'retro';
try { savedSkin = localStorage.getItem(SKIN_KEY) || 'retro'; } catch (e) {}
applySkin(savedSkin);

themeBtn.addEventListener('click', () => {
  const t = theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  applyTheme(t);
  themeBtn.blur(); // evita que Espacio vuelva a activar el botón
});

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) {}
applyTheme(savedTheme);

init('free');
showMenu();
