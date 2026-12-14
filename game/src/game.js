// Ember Banner — a complete turn-based tactics game in one static page.
// Five blue banners hold a river ford against the six-strong Ashen Host.
// Units act one at a time in speed order (the turn-order strip up top),
// moving over terrain that costs steps and blunts blows, striking with
// class ranges, counterattacks, criticals and a healing cleric, while a
// simple scoring AI drives every enemy activation. Rout the Host to win.

'use strict';

// ---------------------------------------------------------------- map & data
const COLS = 12, ROWS = 9;
const MAP = [
  '..FF..WW.F..',
  '.F....WW..F.',
  '...F..WW.M..',
  '..T...WW..F.',
  'RRRRRRRRRRRR',
  '.F....WW.F..',
  '....F.WW..M.',
  '.M....WW.F..',
  '..FF..WW..T.',
];
// move cost to enter, defense bonus, evade bonus (hit-chance penalty)
const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, evade: 0 },
  'R': { name: 'Road',   cost: 1, def: 0, evade: 0 },
  'F': { name: 'Forest', cost: 2, def: 2, evade: 18 },
  'M': { name: 'Peak',   cost: 3, def: 3, evade: 12 },
  'T': { name: 'Fort',   cost: 1, def: 2, evade: 10, heal: 4 },
  'W': { name: 'River',  cost: 99, def: 0, evade: 0 },
};

const CLASS_INFO = {
  knight:  { title: 'Knight of the Banner', glyph: 'K' },
  cavalry: { title: 'Lance Rider',          glyph: 'C' },
  archer:  { title: 'Longbow Archer',       glyph: 'A' },
  mage:    { title: 'Ember Mage',           glyph: 'M' },
  cleric:  { title: 'Dawn Cleric',          glyph: '+' },
  brute:   { title: 'Ashen Brute',          glyph: 'B' },
  raider:  { title: 'Ashen Raider',         glyph: 'R' },
  acolyte: { title: 'Cinder Acolyte',       glyph: '✦' },
  warlord: { title: 'Warlord of the Ashen Host', glyph: '★' },
};

function makeUnit(id, name, cls, team, x, y, hp, atk, def, mov, minR, maxR, spd, extra) {
  return Object.assign({
    id, name, cls, team, x, y, hp, maxHp: hp, atk, def, mov, minR, maxR, spd,
    alive: true, done: false, px: x * TILE + TILE / 2, py: y * TILE + TILE / 2, flash: 0,
  }, extra || {});
}

function freshUnits() {
  return [
    makeUnit(1, 'Ser Aldric', 'knight',  'player', 4, 4, 34, 11, 5, 4, 1, 1, 6),
    makeUnit(2, 'Wren',       'cavalry', 'player', 3, 6, 30, 10, 4, 6, 1, 1, 9),
    makeUnit(3, 'Tamsin',     'archer',  'player', 2, 5, 24,  9, 3, 5, 2, 3, 8),
    makeUnit(4, 'Odile',      'mage',    'player', 2, 2, 22, 13, 2, 4, 1, 2, 7),
    makeUnit(5, 'Brother Ansel', 'cleric', 'player', 1, 4, 26, 10, 3, 5, 0, 2, 7, { healer: true }),
    makeUnit(6, 'Warlord Varg', 'warlord', 'enemy', 9, 4, 44, 13, 6, 4, 1, 1, 5, { boss: true }),
    makeUnit(7, 'Ghor',       'brute',   'enemy', 8, 3, 38, 12, 4, 3, 1, 1, 3),
    makeUnit(8, 'Mazza',      'brute',   'enemy', 8, 5, 38, 12, 4, 3, 1, 1, 4),
    makeUnit(9, 'Slink',      'raider',  'enemy', 10, 2, 24, 9, 3, 5, 2, 3, 8),
    makeUnit(10, 'Pyra',      'acolyte', 'enemy', 10, 6, 24, 12, 2, 4, 1, 2, 7),
    makeUnit(11, 'Vex',       'raider',  'enemy', 10, 7, 24, 9, 3, 5, 2, 3, 6),
  ];
}

// ---------------------------------------------------------------- game state
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
let units = [], queue = [], qIndex = 0, round = 1;
let phase = 'move';           // move | act | anim | enemy | over
let current = null;           // unit whose activation it is
let moveTiles = new Map();    // "x,y" -> {cost, path:[{x,y}]}
let startPos = null;          // where current unit began (for undo)
let forecastTarget = null;
let cursor = { x: 4, y: 4 };
let floats = [];              // floating damage numbers
let projectiles = [];
let anim = null;              // active tween {unit, path, t, onDone}
let soundOn = true, audioCtx = null;

const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
const unitAt = (x, y) => units.find(u => u.alive && u.x === x && u.y === y);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const aliveOf = team => units.filter(u => u.alive && u.team === team);

// ---------------------------------------------------------------- sound (synth)
function beep(freq, dur, type, gain, slideTo) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is decoration */ }
}
const sfx = {
  move: () => beep(220, 0.09, 'triangle', 0.035, 330),
  hit:  () => { beep(160, 0.16, 'sawtooth', 0.07, 70); beep(520, 0.08, 'square', 0.03, 240); },
  miss: () => beep(700, 0.14, 'sine', 0.04, 1200),
  heal: () => { beep(660, 0.18, 'sine', 0.05); setTimeout(() => beep(990, 0.24, 'sine', 0.05), 110); },
  death:() => beep(320, 0.5, 'triangle', 0.07, 60),
  turn: () => beep(440, 0.12, 'triangle', 0.045, 587),
  win:  () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.32, 'triangle', 0.06), i * 150)),
};

// ---------------------------------------------------------------- log & panels
const logEl = document.getElementById('log');
function log(html, cls) {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.innerHTML = html;
  logEl.appendChild(div);
  while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

function refreshPanels() {
  document.getElementById('roundLabel').textContent = 'Round ' + round +
    '  ·  ⚑ ' + aliveOf('player').length + ' banners vs ' + aliveOf('enemy').length + ' of the Host';
  const ph = document.getElementById('phaseLabel');
  if (phase === 'over') { ph.textContent = 'Battle ended'; ph.className = ''; }
  else if (current && current.team === 'enemy') { ph.textContent = '⚔ Ashen Host moves…'; ph.className = 'enemy'; }
  else if (current) { ph.textContent = '▶ ' + current.name + ' to act'; ph.className = ''; }

  const chips = document.getElementById('chips');
  chips.innerHTML = '';
  for (const u of queue) {
    const c = document.createElement('span');
    c.className = 'chip ' + u.team + (u === current ? ' current' : '') +
      (!u.alive ? ' dead' : u.done ? ' done' : '');
    c.innerHTML = '<span class="dot">' + CLASS_INFO[u.cls].glyph + '</span>' +
      u.name.replace('Warlord ', '').replace('Ser ', '').replace('Brother ', '') +
      ' <span class="spd">⚡' + u.spd + '</span>';
    chips.appendChild(c);
  }

  const u = current || units[0];
  if (u) {
    document.getElementById('unitCard').className = 'card' + (u.team === 'enemy' ? ' enemy' : '');
    document.getElementById('uName').textContent = u.name;
    document.getElementById('uClass').textContent = '· ' + CLASS_INFO[u.cls].title +
      ' · on ' + terrainAt(u.x, u.y).name.toLowerCase();
    const fill = document.getElementById('uHpFill');
    fill.style.width = Math.max(0, u.hp / u.maxHp * 100) + '%';
    fill.className = 'fill' + (u.hp / u.maxHp <= 0.35 ? ' low' : '');
    document.getElementById('uHpText').textContent =
      'HP ' + Math.max(0, u.hp) + ' / ' + u.maxHp +
      (terrainAt(u.x, u.y).def ? '  ·  terrain +' + terrainAt(u.x, u.y).def + ' def' : '');
    document.getElementById('uAtk').textContent = u.healer ? u.atk + '✚' : u.atk;
    document.getElementById('uDef').textContent = u.def;
    document.getElementById('uMov').textContent = u.mov;
    document.getElementById('uRng').textContent = u.minR === u.maxR ? u.maxR : u.minR + '–' + u.maxR;
  }
  document.getElementById('waitBtn').disabled = !(current && current.team === 'player' && (phase === 'move' || phase === 'act'));
  document.getElementById('undoBtn').disabled = !(phase === 'act');
  refreshForecast();
}

function combatMath(att, def) {
  const tDef = terrainAt(def.x, def.y);
  const dmg = Math.max(1, att.atk - def.def - tDef.def);
  const hit = Math.max(35, Math.min(98, 92 - tDef.evade));
  const canCounter = def.alive && !def.healer && dist(att, def) >= def.minR && dist(att, def) <= def.maxR;
  const counterDmg = canCounter ? Math.max(1, Math.round((def.atk - att.def - terrainAt(att.x, att.y).def) * 0.6)) : 0;
  return { dmg, hit, canCounter, counterDmg };
}

function refreshForecast() {
  const box = document.getElementById('forecast');
  if (!forecastTarget || !current || phase === 'anim' || phase === 'over') {
    box.className = 'card'; return;
  }
  box.className = 'card show';
  const t = forecastTarget;
  if (current.healer) {
    document.getElementById('fAtk').textContent = current.name + ' ✚';
    document.getElementById('fDmg').textContent = 'heals ' + current.atk;
    document.getElementById('fDef').textContent = t.name + ' ' + t.hp + '→' + Math.min(t.maxHp, t.hp + current.atk) + ' HP';
    document.getElementById('fNote').textContent = 'Dawn-light mends wounds. Click again to heal.';
  } else {
    const m = combatMath(current, t);
    document.getElementById('fAtk').textContent = current.name + ' ⚔';
    document.getElementById('fDmg').textContent = m.dmg + ' dmg · ' + m.hit + '%';
    document.getElementById('fDef').textContent = t.name + ' (' + t.hp + ' HP)';
    document.getElementById('fNote').textContent =
      (m.dmg >= t.hp ? 'A killing blow, if it lands. ' : '') +
      (m.canCounter ? 'Counterattack: ' + m.counterDmg + ' dmg back.' : 'No counterattack — out of their reach.') +
      ' Click again to strike.';
  }
}

// ---------------------------------------------------------------- movement
function computeMoveTiles(unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(nx, ny);
      if (terr.cost >= 99) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.team !== unit.team) continue;      // cannot pass enemies
      const cost = cur.cost + terr.cost;
      if (cost > unit.mov) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: cur.path.concat([{ x: nx, y: ny }]) };
      best.set(key(nx, ny), node);
      frontier.push(node);
    }
  }
  // may pass through allies, may not stop on anyone
  for (const [k, node] of [...best]) {
    const occ = unitAt(node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

function targetsFrom(unit, x, y) {
  const probe = { x, y };
  if (unit.healer) {
    return units.filter(u => u.alive && u.team === unit.team && u.hp < u.maxHp &&
      dist(probe, u) >= unit.minR && dist(probe, u) <= unit.maxR);
  }
  return units.filter(u => u.alive && u.team !== unit.team &&
    dist(probe, u) >= unit.minR && dist(probe, u) <= unit.maxR);
}

// ---------------------------------------------------------------- turn flow
function startBattle(staged) {
  units = freshUnits();
  round = 1; floats = []; projectiles = []; anim = null;
  document.getElementById('banner').className = '';
  logEl.innerHTML = '';
  if (staged) staged();
  beginRound(true);
}

function beginRound(first) {
  queue = units.filter(u => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.team === 'player' ? -1 : 1) || a.id - b.id);
  queue.forEach(u => { u.done = false; });
  qIndex = 0;
  if (!first) log('— Round ' + round + ' —', 'sys');
  nextActivation();
}

function nextActivation() {
  if (checkEnd()) return;
  while (qIndex < queue.length && !queue[qIndex].alive) qIndex++;
  if (qIndex >= queue.length) { round++; beginRound(false); return; }
  current = queue[qIndex];
  startPos = { x: current.x, y: current.y };
  forecastTarget = null;
  cursor = { x: current.x, y: current.y };

  const terr = terrainAt(current.x, current.y);
  if (terr.heal && current.hp < current.maxHp) {
    const healed = Math.min(terr.heal, current.maxHp - current.hp);
    current.hp += healed;
    addFloat(current, '+' + healed, '#a8e063');
    log(current.name + ' rests in the fort and recovers ' + healed + ' HP.', 'heal');
  }

  if (current.team === 'player') {
    phase = 'move';
    moveTiles = computeMoveTiles(current);
    sfx.turn();
  } else {
    phase = 'enemy';
    moveTiles = new Map();
    refreshPanels();
    setTimeout(enemyActivation, 780);
  }
  refreshPanels();
}

function endActivation() {
  if (current) current.done = true;
  forecastTarget = null;
  qIndex++;
  refreshPanels();
  setTimeout(nextActivation, 260);
}

function checkEnd() {
  if (aliveOf('enemy').length === 0) return gameOver(true);
  if (aliveOf('player').length === 0) return gameOver(false);
  return false;
}

function gameOver(won) {
  phase = 'over';
  const banner = document.getElementById('banner');
  document.getElementById('bannerBig').textContent = won ? '⚑ VICTORY' : 'THE FORD FALLS';
  document.getElementById('bannerSub').textContent = won
    ? 'The Ashen Host is routed in ' + round + ' rounds. The Ember Banner still flies.'
    : 'All five banners are down. The river keeps what it is given.';
  banner.className = 'show';
  log(won ? 'Victory! The ford is held.' : 'Defeat — the ford has fallen.', 'kill');
  if (won) sfx.win(); else sfx.death();
  refreshPanels();
  return true;
}

// ---------------------------------------------------------------- combat
function addFloat(unit, text, color) {
  floats.push({ x: unit.px, y: unit.py - 44, text, color, t: 0 });
}

function strike(att, def, done) {
  const m = combatMath(att, def);
  const ranged = dist(att, def) > 1;
  const fire = () => {
    if (Math.random() * 100 >= m.hit) {
      addFloat(def, 'MISS', '#cfd8e6'); sfx.miss();
      log(att.name + ' strikes at ' + def.name + ' — and misses!', '');
      return setTimeout(done, 420);
    }
    let dmg = Math.max(1, m.dmg + Math.floor(Math.random() * 3) - 1);
    const crit = Math.random() < 0.12;
    if (crit) dmg = Math.round(dmg * 1.6);
    def.hp -= dmg; def.flash = 1;
    addFloat(def, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd98a' : '#ff9a5c');
    sfx.hit();
    log(att.name + ' hits ' + def.name + ' for <b>' + dmg + '</b>' + (crit ? ' (critical!)' : '') +
        ' — ' + Math.max(0, def.hp) + ' HP left.', 'hit');
    if (def.hp <= 0) {
      def.alive = false; sfx.death();
      addFloat(def, 'FALLEN', '#ffd98a');
      log('☠ ' + def.name + ' has fallen!', 'kill');
      return setTimeout(done, 560);
    }
    if (m.canCounter) {
      setTimeout(() => {
        if (Math.random() * 100 < 88) {
          att.hp -= m.counterDmg; att.flash = 1;
          addFloat(att, '-' + m.counterDmg, '#ffb08a'); sfx.hit();
          log(def.name + ' counters for ' + m.counterDmg + '.', 'hit');
          if (att.hp <= 0) {
            att.alive = false; sfx.death();
            addFloat(att, 'FALLEN', '#ffd98a');
            log('☠ ' + att.name + ' falls to the counterattack!', 'kill');
          }
        } else { addFloat(att, 'MISS', '#cfd8e6'); sfx.miss(); }
        refreshPanels();
        setTimeout(done, 480);
      }, 460);
    } else setTimeout(done, 480);
    refreshPanels();
  };
  if (ranged) {
    projectiles.push({
      x0: att.px, y0: att.py - 18, x1: def.px, y1: def.py - 14, t: 0,
      kind: att.cls === 'archer' || att.cls === 'raider' ? 'arrow' : 'ember',
      onDone: fire,
    });
  } else {
    // melee lunge
    anim = { unit: att, lungeTo: { x: def.px, y: def.py }, t: 0, dur: 300, onDone: fire };
  }
}

function doAttack(target) {
  phase = 'anim'; forecastTarget = null; refreshPanels();
  if (current.healer) {
    const healed = Math.min(current.atk, target.maxHp - target.hp);
    target.hp += healed;
    addFloat(target, '+' + healed, '#a8e063'); sfx.heal();
    log(current.name + ' heals ' + target.name + ' for ' + healed + ' HP.', 'heal');
    refreshPanels();
    setTimeout(endActivation, 620);
    return;
  }
  strike(current, target, endActivation);
}

function animateMove(unit, path, done) {
  if (!path.length) return done();
  phase = 'anim'; refreshPanels();
  anim = { unit, path: path.slice(), t: 0, onDone: done };
  sfx.move();
}

// ---------------------------------------------------------------- enemy AI
function enemyActivation() {
  if (phase !== 'enemy' || !current || !current.alive) return;
  const me = current;
  const tiles = computeMoveTiles(me);
  let best = null;
  for (const node of tiles.values()) {
    const foes = targetsFrom(me, node.x, node.y);
    for (const foe of foes) {
      const probe = Object.assign({}, me, { x: node.x, y: node.y });
      const m = combatMath(probe, foe);
      let score = m.dmg * (m.hit / 100) + (m.dmg >= foe.hp ? 26 : 0)
        + (foe.cls === 'cleric' ? 7 : foe.cls === 'mage' ? 5 : 0)
        + (foe.maxHp - foe.hp) * 0.22 - m.counterDmg * 0.55
        + terrainAt(node.x, node.y).def * 1.4 - node.cost * 0.35;
      if (!best || score > best.score) best = { score, node, foe };
    }
  }
  if (best) {
    const foe = best.foe;
    return animateMove(me, best.node.path, () => {
      me.x = best.node.x; me.y = best.node.y;
      phase = 'anim';
      strike(me, foe, endActivation);
    });
  }
  // no shot this turn: advance on the nearest banner, preferring cover
  let bestTile = null, bestScore = -1e9;
  for (const node of tiles.values()) {
    const nearest = Math.min(...aliveOf('player').map(p => Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));
    const score = -nearest * 3 + terrainAt(node.x, node.y).def * 1.6 - node.cost * 0.2;
    if (score > bestScore) { bestScore = score; bestTile = node; }
  }
  log(me.name + ' advances through the ' + terrainAt(bestTile.x, bestTile.y).name.toLowerCase() + '.', '');
  animateMove(me, bestTile.path, () => {
    me.x = bestTile.x; me.y = bestTile.y;
    endActivation();
  });
}

// ---------------------------------------------------------------- input
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / TILE), y = Math.floor((e.clientY - r.top) / TILE);
  return inBounds(x, y) ? { x, y } : null;
}

function handleTileClick(x, y) {
  if (!current || current.team !== 'player' || (phase !== 'move' && phase !== 'act')) return;
  cursor = { x, y };
  const clicked = unitAt(x, y);
  const targets = targetsFrom(current, current.x, current.y);

  if (clicked && targets.includes(clicked)) {
    if (forecastTarget === clicked) return doAttack(clicked);
    forecastTarget = clicked; refreshPanels(); return;
  }
  if (phase === 'move' && moveTiles.has(key(x, y)) && !(x === current.x && y === current.y)) {
    const node = moveTiles.get(key(x, y));
    forecastTarget = null;
    return animateMove(current, node.path, () => {
      current.x = x; current.y = y;
      phase = 'act';
      moveTiles = new Map();
      log(current.name + ' moves to the ' + terrainAt(x, y).name.toLowerCase() + '.', '');
      refreshPanels();
    });
  }
  forecastTarget = null;
  refreshPanels();
}

canvas.addEventListener('click', e => {
  const t = tileFromEvent(e);
  if (t) handleTileClick(t.x, t.y);
});
canvas.addEventListener('mousemove', e => {
  const t = tileFromEvent(e);
  if (!t) return;
  cursor = t;
  if (current && current.team === 'player' && (phase === 'move' || phase === 'act')) {
    const hovered = unitAt(t.x, t.y);
    const targets = targetsFrom(current, current.x, current.y);
    if (hovered && targets.includes(hovered) && forecastTarget !== hovered) {
      forecastTarget = hovered; refreshPanels();
    }
  }
});

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown' || k === 's') cursor.y = Math.min(ROWS - 1, cursor.y + 1);
  else if (k === 'arrowleft' || k === 'a') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright' || k === 'd') cursor.x = Math.min(COLS - 1, cursor.x + 1);
  else if (k === 'enter') handleTileClick(cursor.x, cursor.y);
  else if (k === ' ') { e.preventDefault(); waitAction(); }
  else if (k === 'escape') undoAction();
});

function waitAction() {
  if (!current || current.team !== 'player' || (phase !== 'move' && phase !== 'act')) return;
  log(current.name + ' holds position.', '');
  endActivation();
}
function undoAction() {
  if (phase !== 'act' || !current) return;
  current.x = startPos.x; current.y = startPos.y;
  current.px = current.x * TILE + TILE / 2; current.py = current.y * TILE + TILE / 2;
  phase = 'move'; forecastTarget = null;
  moveTiles = computeMoveTiles(current);
  refreshPanels();
}
document.getElementById('waitBtn').addEventListener('click', waitAction);
document.getElementById('undoBtn').addEventListener('click', undoAction);
document.getElementById('restartBtn').addEventListener('click', () => startBattle());
document.getElementById('againBtn').addEventListener('click', () => startBattle());
document.getElementById('soundBtn').addEventListener('click', e => {
  soundOn = !soundOn;
  e.target.textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
});

// ---------------------------------------------------------------- render loop
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastT); lastT = now;

  // tweens
  if (anim) {
    if (anim.path) {
      const u = anim.unit, step = anim.path[0];
      const tx = step.x * TILE + TILE / 2, ty = step.y * TILE + TILE / 2;
      const dx = tx - u.px, dy = ty - u.py, d = Math.hypot(dx, dy);
      const speed = 0.42 * dt;
      if (d <= speed) {
        u.px = tx; u.py = ty; anim.path.shift();
        if (!anim.path.length) { const cb = anim.onDone; anim = null; cb(); }
      } else { u.px += dx / d * speed; u.py += dy / d * speed; }
    } else if (anim.lungeTo) {
      anim.t += dt;
      const u = anim.unit, k = Math.sin(Math.min(1, anim.t / anim.dur) * Math.PI);
      u.px = u.x * TILE + TILE / 2 + (anim.lungeTo.x - (u.x * TILE + TILE / 2)) * k * 0.38;
      u.py = u.y * TILE + TILE / 2 + (anim.lungeTo.y - (u.y * TILE + TILE / 2)) * k * 0.38;
      if (anim.t >= anim.dur) {
        u.px = u.x * TILE + TILE / 2; u.py = u.y * TILE + TILE / 2;
        const cb = anim.onDone; anim = null; cb();
      }
    }
  }
  for (const p of projectiles) {
    p.t += dt / 340;
    if (p.t >= 1 && !p.fired) { p.fired = true; p.onDone(); }
  }
  projectiles = projectiles.filter(p => p.t < 1.05);
  for (const f of floats) { f.t += dt; f.y -= dt * 0.045; }
  floats = floats.filter(f => f.t < 1250);
  for (const u of units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);

  draw(now);
  requestAnimationFrame(frame);
}

function draw(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) drawTile(ctx, MAP[y][x], x, y, now);

  // range overlays for the acting player unit
  if (current && current.team === 'player' && (phase === 'move' || phase === 'act')) {
    if (phase === 'move') for (const node of moveTiles.values()) drawRangeTile(ctx, node.x, node.y, 'move');
    // attack-range ring (every tile in weapon reach), then target markers
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - current.x) + Math.abs(y - current.y);
      if (d >= current.minR && d <= current.maxR && !(x === current.x && y === current.y))
        drawRangeTile(ctx, x, y, current.healer ? 'heal' : 'attack');
    }
    for (const t of targetsFrom(current, current.x, current.y)) {
      ctx.strokeStyle = current.healer ? '#7dff9a' : '#ff5040';
      ctx.lineWidth = 3.2;
      const pulse = 3 + Math.sin(now / 180) * 2;
      ctx.strokeRect(t.x * TILE + pulse, t.y * TILE + pulse, TILE - pulse * 2, TILE - pulse * 2);
      ctx.fillStyle = current.healer ? '#7dff9a' : '#ff5040';
      ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(current.healer ? '✚' : '⚔', t.x * TILE + TILE - 11, t.y * TILE + 19);
    }
    // path preview to hovered move tile
    if (phase === 'move' && moveTiles.has(key(cursor.x, cursor.y))) {
      const path = moveTiles.get(key(cursor.x, cursor.y)).path;
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (const p of path) {
        ctx.beginPath(); ctx.arc(p.x * TILE + 32, p.y * TILE + 32, 4.5, 0, 7); ctx.fill();
      }
    }
  }

  // units, back row first
  const sorted = units.filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    drawUnit(ctx, u, u.px, u.py, now, { active: u === current && phase !== 'over', done: u.done });
    if (u.flash > 0) {
      ctx.fillStyle = 'rgba(255,60,40,' + u.flash * 0.45 + ')';
      ctx.beginPath(); ctx.arc(u.px, u.py - 6, 26, 0, 7); ctx.fill();
    }
  }

  // projectiles
  for (const p of projectiles) {
    const k = Math.min(1, p.t);
    const x = p.x0 + (p.x1 - p.x0) * k;
    const y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * 26;
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.moveTo(9, -3.4); ctx.lineTo(16, 0); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 17);
      glow.addColorStop(0, '#ffe9b0'); glow.addColorStop(0.45, '#ff8a3c'); glow.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
    }
  }

  for (const f of floats) drawFloatText(ctx, f.x, f.y, f.text, f.color, 1 - f.t / 1250);
  if (phase !== 'over') drawCursor(ctx, cursor.x, cursor.y, now);

  // soft vignette
  const vg = ctx.createRadialGradient(384, 288, 330, 384, 288, 620);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,18,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// ---------------------------------------------------------------- staged shots
// ?shot=cover|forecast|enemy|victory stages a deterministic mid-battle moment
// so screenshots show real gameplay states (ranges, forecast, enemy phase, end).
function stageShot(name) {
  const byId = id => units.find(u => u.id === id);
  const place = (id, x, y, hp) => {
    const u = byId(id); u.x = x; u.y = y;
    u.px = x * TILE + TILE / 2; u.py = y * TILE + TILE / 2;
    if (hp !== undefined) u.hp = hp;
    return u;
  };
  if (name === 'cover') {
    round = 3;
    place(1, 7, 4, 27); place(2, 5, 6, 30); place(3, 5, 3, 24); place(4, 4, 2, 18); place(5, 5, 4, 26);
    place(6, 8, 4, 38); place(7, 8, 3, 29); place(8, 8, 5, 38); place(9, 9, 2, 24); place(10, 9, 6, 19); place(11, 9, 7, 24);
    log('Odile hurls an ember at Pyra for <b>9</b> — 19 HP left.', 'hit');
    log('Wren holds the south bank, lance couched.', '');
    log('— Round 3 —', 'sys');
    log('Ser Aldric takes the bridgehead. The Host closes in.', '');
    return () => { // after beginRound: make the knight current with ranges lit
      jumpTo(byId(1)); markDone([2, 3, 9, 10]);
    };
  }
  if (name === 'forecast') {
    round = 4;
    place(1, 6, 4, 21); place(2, 5, 6, 24); place(3, 5, 2, 24); place(4, 4, 2, 15); place(5, 4, 4, 26);
    place(6, 8, 4, 31); place(7, 7, 3, 17); place(8, 8, 5, 26); place(9, 8, 2, 13); place(10, 9, 6, 19); place(11, 9, 7, 24);
    log('Ghor counters Ser Aldric for 3.', 'hit');
    log('Brother Ansel heals Ser Aldric for 10 HP.', 'heal');
    log('Tamsin draws on Slink — the raider is exposed on the road.', '');
    return () => {
      const archer = jumpTo(byId(3)); markDone([2, 4, 5, 9]);
      forecastTarget = byId(9); cursor = { x: 8, y: 2 };
      refreshPanels();
      return archer;
    };
  }
  if (name === 'enemy') {
    round = 5;
    place(1, 6, 4, 14); place(2, 6, 6, 19); place(3, 4, 3, 24); place(4, 4, 2, 11); place(5, 5, 4, 26);
    place(6, 7, 4, 24); place(7, 7, 3, 9); place(8, 7, 5, 18); place(9, 9, 2, 13); place(10, 8, 6, 19); place(11, 8, 7, 24);
    log('Tamsin hits Slink for <b>11</b> — 13 HP left.', 'hit');
    log('☠ Mazza staggers but holds the east bank.', 'kill');
    log('Warlord Varg raises his greatsword…', 'hit');
    return () => {
      const varg = jumpTo(byId(6), true); markDone([1, 2, 3, 4, 5, 9, 10]);
      cursor = { x: 6, y: 4 };
      addFloat(byId(1), '-9', '#ff9a5c');
      refreshPanels();
      return varg;
    };
  }
  if (name === 'victory') {
    round = 7;
    place(1, 7, 4, 12); place(2, 8, 6, 17); place(3, 6, 3, 24); place(4, 5, 2, 11); place(5, 6, 4, 22);
    for (const id of [6, 7, 8, 9, 10, 11]) { byId(id).alive = false; byId(id).hp = 0; }
    log('Odile hits Warlord Varg for <b>11</b> — 0 HP left.', 'hit');
    log('☠ Warlord Varg has fallen!', 'kill');
    log('The Ashen Host breaks and flees east.', 'sys');
    return () => { gameOver(true); };
  }
  return null;
}

function jumpTo(unit, isEnemy) {
  // reorder the live queue so `unit` acts now, everyone before it already done
  qIndex = queue.indexOf(unit);
  queue.forEach((u, i) => { u.done = i < qIndex; });
  current = unit;
  startPos = { x: unit.x, y: unit.y };
  cursor = { x: unit.x, y: unit.y };
  forecastTarget = null;
  if (isEnemy) { phase = 'enemy'; moveTiles = new Map(); }
  else { phase = 'move'; moveTiles = computeMoveTiles(unit); }
  refreshPanels();
  return unit;
}
function markDone(ids) {
  for (const id of ids) { const u = units.find(x => x.id === id); if (u) u.done = true; }
  refreshPanels();
}

// ---------------------------------------------------------------- boot
const shot = new URLSearchParams(location.search).get('shot');
let afterStage = null;
startBattle(() => { if (shot) afterStage = stageShot(shot); });
if (afterStage) afterStage();
if (!shot) {
  log('The Ashen Host comes for the ford. Hold the bridge, rout them all.', 'sys');
  log('Fastest units act first — watch the turn order above.', 'sys');
}
refreshPanels();
requestAnimationFrame(frame);
