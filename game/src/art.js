// Ember Banner — all art is drawn in code on a 2D canvas: terrain tiles, chibi
// banner-knights with class weapons, highlights and floating combat numbers.
// No images, no fonts, no network: every pixel below is a path or a gradient.

'use strict';

const TILE = 64;

// Deterministic per-tile jitter so the map looks hand-scattered but never flickers.
function tileRand(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const TERRAIN_STYLE = {
  '.': { base: '#7fa653', edge: '#6d9245' },   // meadow
  'R': { base: '#c2a06b', edge: '#a98850' },   // dirt road / bridge approach
  'F': { base: '#5d8a46', edge: '#4c7339' },   // pine forest
  'M': { base: '#8d8272', edge: '#746a5c' },   // rocky peak
  'W': { base: '#3e7cb1', edge: '#2f6391' },   // river
  'T': { base: '#b5a184', edge: '#97835f' },   // old fort
};

function drawTile(ctx, type, gx, gy, t) {
  const px = gx * TILE, py = gy * TILE;
  const st = TERRAIN_STYLE[type] || TERRAIN_STYLE['.'];
  const checker = (gx + gy) % 2 === 0;
  ctx.fillStyle = checker ? st.base : st.edge;
  ctx.fillRect(px, py, TILE, TILE);

  if (type === '.' || type === 'R') {
    // grass tufts / road pebbles
    ctx.strokeStyle = type === '.' ? 'rgba(46,84,32,.55)' : 'rgba(120,92,52,.6)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const rx = px + 6 + tileRand(gx, gy, i) * 52;
      const ry = py + 10 + tileRand(gx, gy, i + 9) * 46;
      ctx.beginPath();
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 2.5, ry - 6);
      ctx.moveTo(rx + 3, ry); ctx.lineTo(rx + 4.5, ry - 7);
      ctx.stroke();
    }
    if (type === 'R') {
      ctx.fillStyle = 'rgba(90,66,36,.35)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(px + 10 + tileRand(gx, gy, i + 20) * 44, py + 10 + tileRand(gx, gy, i + 30) * 44, 4, 2.6, 0, 0, 7);
        ctx.fill();
      }
    }
  } else if (type === 'F') {
    drawPine(ctx, px + 18 + tileRand(gx, gy, 1) * 8, py + 44, 1.05);
    drawPine(ctx, px + 42 + tileRand(gx, gy, 2) * 8, py + 38, 0.85);
    drawPine(ctx, px + 30, py + 56, 0.7);
  } else if (type === 'M') {
    drawPeak(ctx, px + 32, py + 52, 30, 40);
    drawPeak(ctx, px + 14, py + 56, 18, 24);
  } else if (type === 'W') {
    ctx.strokeStyle = 'rgba(220,242,255,.75)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(t / 700 + gx * 1.7 + i) * 2;
      const wx = px + 8 + tileRand(gx, gy, i + 40) * 14;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 9, wy - 4.5, wx + 18, wy);
      ctx.quadraticCurveTo(wx + 27, wy + 4.5, wx + 36, wy);
      ctx.stroke();
    }
  } else if (type === 'T') {
    // fort: stone keep with crenellations and a banner pole
    ctx.fillStyle = '#9a8a70';
    ctx.fillRect(px + 10, py + 22, 44, 34);
    ctx.fillStyle = '#7d6f57';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 14, 8, 10);
    ctx.fillStyle = '#5d5142';
    ctx.fillRect(px + 26, py + 38, 12, 18);           // gate
    ctx.strokeStyle = 'rgba(60,50,38,.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 10.5, py + 22.5, 43, 33);
    ctx.fillStyle = '#4a3b28';
    ctx.fillRect(px + 31, py + 2, 2.4, 16);           // pole
    ctx.fillStyle = '#c9974f';
    ctx.beginPath();
    ctx.moveTo(px + 33.4, py + 2); ctx.lineTo(px + 46, py + 6); ctx.lineTo(px + 33.4, py + 11);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,40,20,.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawPine(ctx, cx, baseY, s) {
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(cx - 2.2 * s, baseY - 8 * s, 4.4 * s, 9 * s);
  const greens = ['#2e5d33', '#38703d', '#44854a'];
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4.2) * s, y = baseY - 6 * s - i * 11 * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w, y); ctx.lineTo(cx + w, y); ctx.lineTo(cx, y - 17 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawPeak(ctx, cx, baseY, halfW, h) {
  ctx.fillStyle = '#6f6355';
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY); ctx.lineTo(cx, baseY - h); ctx.lineTo(cx + halfW, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#857768';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h); ctx.lineTo(cx + halfW, baseY); ctx.lineTo(cx + halfW * 0.25, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f1e8'; // snow cap
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.3, baseY - h * 0.72); ctx.lineTo(cx, baseY - h);
  ctx.lineTo(cx + halfW * 0.3, baseY - h * 0.72);
  ctx.lineTo(cx + halfW * 0.1, baseY - h * 0.62); ctx.lineTo(cx - halfW * 0.08, baseY - h * 0.68);
  ctx.closePath(); ctx.fill();
}

// Team palettes: the blue-gold Ember Banner vs the ash-red Ashen Host.
const TEAM_STYLE = {
  player: { cloak: '#2f6fd0', cloakDark: '#1d4c94', trim: '#ffd98a', plume: '#ffb84d' },
  enemy:  { cloak: '#b03a2e', cloakDark: '#7c261d', trim: '#3a3a42', plume: '#e8e2d4' },
};

function drawUnit(ctx, unit, cx, cy, t, opts) {
  const o = opts || {};
  const st = TEAM_STYLE[unit.team];
  const s = unit.boss ? 1.22 : 1;
  const bob = o.active ? Math.sin(t / 260) * 2.2 : Math.sin(t / 900 + unit.id * 1.3) * 0.8;
  const y = cy + bob;

  // ground shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * s, 17 * s, 5.5 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? 'rgba(110,180,255,.95)' : 'rgba(255,110,90,.95)';
  ctx.lineWidth = o.active ? 3.4 : 2.2;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * s, 19 * s, 6.5 * s, 0, 0, 7); ctx.stroke();
  if (o.active) {
    ctx.strokeStyle = 'rgba(255,217,138,' + (0.55 + 0.35 * Math.sin(t / 220)) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 24 * s, 24 * s, 8.5 * s, 0, 0, 7); ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(s, s);
  if (o.done) ctx.globalAlpha = 0.62;

  // cloak / body
  const grad = ctx.createLinearGradient(0, -6, 0, 24);
  grad.addColorStop(0, st.cloak); grad.addColorStop(1, st.cloakDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-13, 23); ctx.quadraticCurveTo(-15, 2, -8, -6);
  ctx.lineTo(8, -6); ctx.quadraticCurveTo(15, 2, 13, 23);
  ctx.quadraticCurveTo(0, 27, -13, 23);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  // belt + trim
  ctx.fillStyle = st.trim; ctx.fillRect(-9.5, 10, 19, 3.4);
  ctx.beginPath(); ctx.arc(0, 2, 4.2, 0, 7); ctx.fill(); // chest emblem

  // head
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -14, 9.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  // eyes
  ctx.fillStyle = '#26202a';
  ctx.beginPath(); ctx.arc(-3.4, -13.4, 1.35, 0, 7); ctx.arc(3.4, -13.4, 1.35, 0, 7); ctx.fill();

  drawHeadgear(ctx, unit, st);
  drawWeapon(ctx, unit, st, t);
  ctx.restore();

  // HP bar
  const w = 40 * s, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(16,12,22,.82)';
  ctx.fillRect(cx - w / 2 - 1, cy - 38 * s - 1, w + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#57c84e' : frac > 0.25 ? '#ffb84d' : '#e84a35';
  ctx.fillRect(cx - w / 2, cy - 38 * s, w * frac, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, cy - 41 * s);
  if (unit.boss) {
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('★ WARLORD', cx, cy + 42);
  }
}

function drawHeadgear(ctx, unit, st) {
  if (unit.cls === 'knight' || unit.cls === 'warlord' || unit.cls === 'brute') {
    // steel helm with plume (warlord gets horns)
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(0, -15.5, 10, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10, -16.5, 20, 3.4);
    if (unit.boss) {
      ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-9, -19); ctx.quadraticCurveTo(-17, -22, -16, -30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -19); ctx.quadraticCurveTo(17, -22, 16, -30); ctx.stroke();
    } else {
      ctx.fillStyle = st.plume;
      ctx.beginPath();
      ctx.moveTo(-2.4, -25); ctx.quadraticCurveTo(0, -33, 7, -30);
      ctx.quadraticCurveTo(3, -26, 2.4, -24); ctx.closePath(); ctx.fill();
    }
  } else if (unit.cls === 'archer' || unit.cls === 'raider') {
    // hood
    ctx.fillStyle = st.cloakDark;
    ctx.beginPath();
    ctx.moveTo(-10.5, -9); ctx.quadraticCurveTo(-11, -25, 0, -26);
    ctx.quadraticCurveTo(11, -25, 10.5, -9); ctx.quadraticCurveTo(0, -14.5, -10.5, -9);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'acolyte') {
    // pointed hat
    ctx.fillStyle = unit.team === 'player' ? '#5a3d99' : '#4a2438';
    ctx.beginPath();
    ctx.moveTo(-11, -19); ctx.lineTo(11, -19); ctx.lineTo(3, -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = st.trim; ctx.fillRect(-11, -21.5, 22, 3.2);
    ctx.beginPath(); ctx.arc(3, -38, 2.6, 0, 7); ctx.fill();
  } else if (unit.cls === 'cleric') {
    // white coif + circlet
    ctx.fillStyle = '#f4efe2';
    ctx.beginPath(); ctx.arc(0, -15, 10.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(-10.4, -16, 4, 13); ctx.fillRect(6.4, -16, 4, 13);
    ctx.strokeStyle = '#c9974f'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -15.5, 9.6, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  } else if (unit.cls === 'cavalry') {
    // winged cap
    ctx.fillStyle = '#8a5a24';
    ctx.beginPath(); ctx.arc(0, -15.5, 10, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10, -16.5, 20, 3);
    ctx.fillStyle = '#f4efe2';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 8, -20);
      ctx.quadraticCurveTo(dir * 19, -27, dir * 18, -17);
      ctx.quadraticCurveTo(dir * 12, -15, dir * 8, -16.5);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawWeapon(ctx, unit, st, t) {
  ctx.lineCap = 'round';
  if (unit.cls === 'knight' || unit.cls === 'warlord' || unit.cls === 'brute') {
    // sword (warlord: greatsword) + shield
    const len = unit.boss ? 30 : 23;
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = unit.boss ? 4.4 : 3.4;
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(13 + len * 0.42, 8 - len * 0.9); ctx.stroke();
    ctx.strokeStyle = '#c9974f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9.5, 4.5); ctx.lineTo(16.5, 11); ctx.stroke();
    ctx.fillStyle = st.cloakDark;
    ctx.beginPath();
    ctx.moveTo(-19, -2); ctx.lineTo(-9, -2); ctx.lineTo(-9, 10);
    ctx.quadraticCurveTo(-14, 17, -19, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = st.trim; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = st.trim; ctx.beginPath(); ctx.arc(-14, 4.5, 2.6, 0, 7); ctx.fill();
  } else if (unit.cls === 'archer' || unit.cls === 'raider') {
    // bow + arrow
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(15, 0, 15, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,230,210,.9)'; ctx.lineWidth = 1.3;
    const bx = 15 + 15 * Math.cos(Math.PI * 0.62), by = 15 * Math.sin(Math.PI * 0.62);
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(24, 0); ctx.stroke();
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath(); ctx.moveTo(24, -3); ctx.lineTo(29, 0); ctx.lineTo(24, 3); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'acolyte' || unit.cls === 'cleric') {
    // staff with glowing orb (cleric: sun-gold, mage: violet, acolyte: ember)
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(17, -20); ctx.stroke();
    const orb = unit.cls === 'cleric' ? '#ffd98a' : unit.cls === 'mage' ? '#b78aff' : '#ff8a3c';
    const pulse = 5.6 + Math.sin(t / 300 + unit.id) * 0.9;
    const glow = ctx.createRadialGradient(17.6, -24, 1, 17.6, -24, 15);
    glow.addColorStop(0, orb); glow.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(17.6, -24, 15, 0, 7); ctx.fill();
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(17.6, -24, pulse, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.arc(15.8, -26, 1.9, 0, 7); ctx.fill();
  } else if (unit.cls === 'cavalry') {
    // lance + pennant
    ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 16); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.lineTo(28.5, -33); ctx.lineTo(27, -23); ctx.closePath(); ctx.fill();
    ctx.fillStyle = st.plume;
    ctx.beginPath();
    ctx.moveTo(22.5, -22); ctx.lineTo(33, -18); ctx.lineTo(21, -14.5);
    ctx.closePath(); ctx.fill();
  }
}

// Range overlays, cursor, and floating damage numbers.
function drawRangeTile(ctx, gx, gy, kind) {
  const px = gx * TILE, py = gy * TILE;
  if (kind === 'move') {
    ctx.fillStyle = 'rgba(70,150,255,.42)';
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(160,210,255,.85)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  } else if (kind === 'attack') {
    ctx.fillStyle = 'rgba(255,70,50,.34)';
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(255,140,110,.9)'; ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    ctx.setLineDash([]);
  } else if (kind === 'heal') {
    ctx.fillStyle = 'rgba(90,220,120,.36)';
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(170,255,190,.9)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  }
}

function drawCursor(ctx, gx, gy, t) {
  const px = gx * TILE, py = gy * TILE, L = 15, off = 3 + Math.sin(t / 200) * 1.6;
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  const corners = [[px + off, py + off, 1, 1], [px + TILE - off, py + off, -1, 1],
                   [px + off, py + TILE - off, 1, -1], [px + TILE - off, py + TILE - off, -1, -1]];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * L);
    ctx.stroke();
  }
}

function drawFloatText(ctx, fx, fy, text, color, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(20,12,8,.85)';
  ctx.strokeText(text, fx, fy);
  ctx.fillStyle = color;
  ctx.fillText(text, fx, fy);
  ctx.restore();
}
