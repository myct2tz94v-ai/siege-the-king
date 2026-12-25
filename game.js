{
const $ = id => document.getElementById(id), cv = $('view'), c = cv.getContext('2d');
const INK = '#26243a', RED = '#d93030', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// 貼紙：[檔名, 原圖面向 1=右 -1=左, 畫面高度]
const ART = {
  sword: { '-1': ['sword_n', 1, 62], 1: ['sword_f', -1, 62] },
  spear: { '-1': ['spear_n', 1, 62], 1: ['spear_f', -1, 62] },
  bow: { '-1': ['bow', 1, 100], 1: ['bow', 1, 100] },
  beast: { '-1': ['beast_a', 1, 84], 1: ['beast_b', 1, 96] },
  knight: { 0: ['down3', 1, 62] }, flag: { 0: ['flag_t', 1, 92] },
};
const IMG = {};
const names = 'sword_n sword_f spear_n spear_f bow beast_a beast_b flag_n flag_f flag_t down1 down2 down3 ghost wang field'.split(' ');
for (const n of names) { IMG[n] = new Image(); IMG[n].src = `sprites/${n}.png`; }

let maxDpr = 2;
let lv = 0, bests = [0, 0, 0], cageHit = {}, castleHit = {};
let g = newGame(), scene = 'title', st = 0, paused = false;   // title → intro → play → win/lose → end
let fx = [], shake = 0, W = 800, H = 500, S = 1, DPR = 1, ground = null, sneakShown = 0;
let muted = false, classic = false, seen = {};   // classic = 手繪原圖風
const SIZE = { sword: .74, spear: .74, bow: .78, beast: .84, knight: .72, flag: .72 };
try { bests = [+localStorage.siegeBest || 0, +localStorage.siegeBest2 || 0, +localStorage.siegeBest3 || 0]; lv = clamp(+localStorage.siegeLevel || 0, 0, 2) | 0; g = newGame(lv); muted = localStorage.siegeMuted === '1'; classic = localStorage.siegeClassic === '1'; } catch {}

// ---------- 聲音 ----------
let ac = null;
const last = {};
function tone(f, to, len, type = 'square', vol = .08, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len);
}
function noise(len, vol, freq, delay = 0) {
  if (!ac || muted) return;
  const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = vol;
  s.connect(f).connect(v).connect(ac.destination); s.start(ac.currentTime + delay);
}
const SFX = {
  deploy: () => tone(330, 660, .12, 'triangle', .16), farm: () => { tone(660, 660, .08, 'triangle', .15); tone(990, 990, .16, 'triangle', .15, .08); },
  clang: () => { tone(880, 620, .16, 'square', .05); noise(.08, .15, 4000); }, free: () => [523, 784, 1047].forEach((f, i) => tone(f, f, .2, 'triangle', .16, i * .09)),
  raid: () => [330, 294, 330, 247].forEach((f, i) => tone(f, f, .1, 'square', .05, i * .1)), whack: () => { tone(520, 130, .1, 'square', .07); noise(.06, .15, 2500); },
  no: () => tone(170, 120, .14, 'square', .05), hit: () => tone(240, 90, .07, 'square', .035), sneak: () => tone(700, 260, .09, 'square', .05),
  shoot: () => tone(900, 240, .13, 'sawtooth', .04), tell: () => { tone(120, 260, .5, 'sawtooth', .07); }, swing: () => { noise(.35, .4, 1800); tone(150, 40, .3, 'sine', .3); },
  down: () => noise(.18, .18, 900), boom: () => { noise(1.6, .8, 700); tone(110, 25, 1.3, 'sine', .4); }, 
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .22, 'triangle', .17, 1.6 + i * .14)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * .96, .3, 'triangle', .15, i * .25)),
};
function play(n, gap = .05) { const t = performance.now() / 1000; if (t - (last[n] || -9) < gap) return; last[n] = t; SFX[n](); }

// ---------- 版面 ----------
const gy = () => H * .8;                                     // 大王站的地面
const cageX = s => W / 2 + s * (46 * S + (W / 2 - 40 * S) * RULES.cageAt / 100 * 1.02), cageY = () => gy() - 34 * S;
const ux = u => u.side === 0 ? W / 2 + u.fl * lerp(50 + u.lane * 34, 128, u.d / 100) * S : W / 2 + u.side * (46 * S + (W / 2 - 40 * S) * u.d / 100 * 1.02);
const castleX = s => W / 2 + s * (W / 2 - Math.min(40 * S, 46)), castleY = () => gy() - 26 * S;
const farmX = i => (i + 1) / 6 * W, rx = r => lerp(W / 2 + r.from * 50 * S, farmX(r.farm) - 26 * S * rdir(r), clamp(r.p)), ry = r => lerp(gy() + 6 * S, H - 8 * S, clamp(r.p));
const rdir = r => farmX(r.farm) > W / 2 + r.from * 50 * S ? 1 : -1;
const uy = u => u.side === 0 ? lerp(gy() - (14 + u.lane * 26) * S, H * .6 + 14 * S, u.d / 100) : gy() - 26 * S + u.lane * Math.min(H * .16, 86 * S);
function resize() {
  const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  DPR = Math.min(devicePixelRatio || 1, maxDpr); W = r.width; H = r.height; S = clamp(Math.min(W / 560, H / 455), .45, 1.9);
  cv.width = W * DPR; cv.height = H * DPR; ground = paintGround(); Art.setRes(S * DPR * .8);
}
function crayon(k, x, y, w, h, col, n, len, seed) {           // 蠟筆筆觸
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  k.strokeStyle = col; k.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = x + rnd() * w, b = y + rnd() * h; k.lineWidth = 2 + rnd() * 5; k.beginPath(); k.moveTo(a, b); k.lineTo(a + len, b - len * .32); k.stroke(); }
}
function paintGround() {
  const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
  const k = o.getContext('2d'); k.scale(DPR, DPR);
  if (!classic) { Art.scene(k, W, H, S, lv); return o; }
  const y = H * .6, area = W * H / 5000;
  const sky = k.createLinearGradient(0, 0, 0, y); sky.addColorStop(0, '#3fafc6'); sky.addColorStop(1, '#a5e0d2'); k.fillStyle = sky; k.fillRect(0, 0, W, H);
  crayon(k, -30, 0, W + 30, y, '#ffffff22', area * 1.6, 60 * S, 7);
  k.fillStyle = '#fff6c9'; k.beginPath(); k.arc(W * .84, H * .27, 34 * S, 0, TAU); k.fill();
  const hill = (col, base, amp, ph) => { k.fillStyle = col; k.beginPath(); k.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) k.lineTo(x, base - amp * (Math.sin(x / W * 5 + ph) * .6 + Math.sin(x / W * 11 + ph * 2) * .3)); k.lineTo(W, H); k.fill(); };
  hill('#7cc9b8', y - 26 * S, 36 * S, 1); hill('#4fae93', y - 4 * S, 24 * S, 3.4);
  hill('#f7c544', y + 16 * S, 7 * S, 5);
  crayon(k, -30, y + 34 * S, W + 30, H - y, '#ffdc7a', area * 1.5, 46 * S, 11); crayon(k, -30, y + 34 * S, W + 30, H - y, '#e6a92e88', area * .8, 34 * S, 23);
  return o;
}
function pic(n, x, y, h, flip = 1, rot = 0, alpha = 1, sq = 1) {   // 以腳底為基準
  const m = IMG[n]; if (!m.complete || !m.naturalWidth) return;
  const w = h * m.naturalWidth / m.naturalHeight;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip, sq); c.globalAlpha *= alpha; c.drawImage(m, -w / 2, -h, w, h); c.restore();
}
function shadow(x, y, w) { c.fillStyle = '#a8741455'; c.beginPath(); c.ellipse(x, y, w, w * .2, 0, 0, TAU); c.fill(); }

// 大王：照原圖重描，手臂和身體才能動。先畫白邊，再畫線。
function limb(pts, fill = '#fffdf6') {
  const path = () => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  path(); c.strokeStyle = '#fffdf6'; c.lineWidth = 15; c.stroke();
  path(); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
}
function drawKing(x, y, s, o) {
  c.save(); c.translate(x, y); c.rotate(o.tilt || 0); c.scale(s * o.face, s); c.lineJoin = c.lineCap = 'round';
  const b = o.bob || 0;
  limb([[-34, -88], [-6, -88], [-20, -2], [-50, -4]]); limb([[4, -88], [34, -88], [40, -4], [12, -2]]);
  c.translate(0, b);
  c.save(); c.translate(-34, -186); c.rotate(.12);                       // 後手拿的盾
  limb([[2, -6], [-22, 6], [-26, 40], [-10, 44], [-8, 20], [4, 14]]); limb([[-44, -6], [-18, -10], [-14, 54], [-28, 66], [-44, 52]]);
  c.restore();
  limb([[-38, -204], [38, -206], [34, -86], [-36, -84]]);
  limb([[-34, -284], [36, -280], [34, -206], [-36, -208]]);
  c.fillStyle = RED; c.fillRect(-33, -273, 67, 10);
  c.strokeStyle = INK; c.lineWidth = 5; c.beginPath();
  if (o.back) { c.moveTo(-18, -248); c.lineTo(-18, -222); c.moveTo(1, -250); c.lineTo(1, -220); c.moveTo(20, -248); c.lineTo(20, -222); }
  else if (o.dead) { for (const e of [2, 24]) { c.moveTo(e - 6, -252); c.lineTo(e + 6, -240); c.moveTo(e + 6, -252); c.lineTo(e - 6, -240); } c.moveTo(18, -222); c.arc(12, -222, 6, 0, TAU); }
  else { c.moveTo(3, -252); c.lineTo(3, -240); c.moveTo(22, -252); c.lineTo(22, -240); if (o.mad) { c.moveTo(-6, -260); c.lineTo(8, -255); c.moveTo(32, -260); c.lineTo(18, -255); c.moveTo(0, -222); c.lineTo(8, -228); c.lineTo(16, -221); c.lineTo(25, -227); } else { c.moveTo(-1, -230); c.quadraticCurveTo(12, -214, 27, -230); } }
  c.stroke();
  c.translate(34, -190); c.rotate(o.arm);                                 // 拿劍的手
  limb([[-6, -10], [56, -9], [56, 9], [-6, 10]]);
  c.translate(60, 0); limb([[-9, 26], [-9, -18], [9, -18], [9, 26]]);
  limb([[-8, -24], [-7, -120], [1, -158], [8, -120], [9, -24]], o.hot ? '#ff8d7d' : '#fffdf6'); limb([[-24, -18], [24, -18], [24, -26], [-24, -26]]);
  c.restore();
  if (!o.dead) pic('wang', x, y - (292 - b) * s, 50 * s);
}
// 大爆炸：原圖那圈紅色鋸齒的形狀
const BLAST = [[165, 25], [205, 7], [250, 32], [300, 3], [345, 30], [330, 90], [308, 120], [328, 180], [295, 260], [300, 300], [262, 370], [282, 432], [222, 460], [228, 500], [160, 502], [130, 526], [48, 494], [33, 478], [48, 440], [5, 390], [28, 380], [5, 325], [2, 250], [15, 200], [50, 185], [60, 110], [110, 88]].map(p => [(p[0] - 170) / 260, (p[1] - 265) / 260]);
function blast(x, y, r, rot, col, line) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(r, r); c.beginPath(); BLAST.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath();
  c.restore(); c.lineJoin = 'round';
  if (col) { c.fillStyle = col; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = 5 * S; c.stroke(); }
}

// ---------- 特效 ----------
function puff(x, y, n = 6, col = '#fffdf6') { for (let i = 0; i < n; i++) fx.push({ k: 'puff', x, y, vx: (Math.random() - .5) * 110 * S, vy: -Math.random() * 90 * S, r: (8 + Math.random() * 11) * S, t: 0, life: .55, col }); }
function word(txt, x, y, col, size = 20) { fx.push({ k: 'word', txt, x, y, vx: 0, vy: -46 * S, t: 0, life: .9, col, size }); }
const play_ = () => scene === 'play';
function drawFx(dt) {
  for (const f of fx) {
    f.t += dt; const p = f.t / f.life; if (p >= 1 || p < 0) continue;
    f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt;
    if (f.k === 'puff') { c.globalAlpha = 1 - p; c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r * (1 + p), 0, TAU); c.fill(); }
    else if (f.k === 'word') { c.globalAlpha = clamp(2.4 - p * 2.4); c.font = `${f.size * Math.max(S, .8)}px Huninn,"PingFang TC","Noto Sans TC",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#fffdf6'; c.lineWidth = 6; c.strokeText(f.txt, f.x, f.y); c.fillStyle = f.col; c.fillText(f.txt, f.x, f.y); }
    else if (f.k === 'spark') { c.globalAlpha = 1 - p; c.strokeStyle = f.col; c.lineWidth = 3.5 * S; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = f.rot + i * TAU / 6, q = (6 + p * 22) * S; c.moveTo(f.x + Math.cos(a) * q * .5, f.y + Math.sin(a) * q * .5); c.lineTo(f.x + Math.cos(a) * q, f.y + Math.sin(a) * q); } c.stroke(); }
    else if (f.k === 'slash') { c.globalAlpha = 1 - p; c.strokeStyle = RED; c.lineWidth = (26 - p * 20) * S; c.lineCap = 'round'; c.beginPath(); const a = !f.side ? [-2.75, -.4] : f.side > 0 ? [-1.25, .45] : [Math.PI + 1.25, Math.PI - .45]; c.arc(f.x, f.y, f.r * (.8 + p * .25), a[0], a[1], f.side < 0); c.stroke(); }
    else if (f.k === 'wave') { c.globalAlpha = 1 - p * .8; blast(f.x + f.side * p * f.far, f.y, 60 * S, p * 3 * f.side, '#ff8d7d', RED); }
    else if (f.k === 'fly') { f.vy += 420 * S * dt; classic ? pic(f.n, f.x, f.y, f.h, f.flip, f.spin * f.t) : Art.unit(c, f.u, 0, 'i0', f.x, f.y, S * .74, 1, f.spin * f.t); }
    else if (f.k === 'blast') { c.globalAlpha = clamp(2 - p * 2); blast(f.x, f.y, f.r * (1 - (1 - p) ** 3), f.rot, f.col, f.line); }
    c.globalAlpha = 1;
  }
  fx = fx.filter(f => f.t < f.life);
}

// ---------- 提示：每種只出現一次 ----------
let hintT = 0;
function hint(id, txt, sec = 4) { if (seen[id]) return; seen[id] = 1; $('hint').textContent = txt; $('hint').classList.toggle('up', id === 'raid'); hintT = sec; }
function call(sel, on) { document.querySelectorAll(sel).forEach(e => e.classList.toggle('call', on)); }

function handle(e) {
  const kx = W / 2, ky = gy() - 150 * S;
  if (e.e === 'deploy') { play('deploy'); const u = g.units.at(-1); puff(clamp(ux(u), 24 * S, W - 24 * S), uy(u), 4); if (e.type === 'flag') word('全軍力量變大！', W / 2, gy() - 300 * S, '#1c6b38', 24); }
  if (e.e === 'cage') { play('clang', .12); cageHit[e.side] = .2; }
  if (e.e === 'free') {
    play('free'); shake = .3; const x = cageX(e.side), y = cageY(); puff(x, y - 40 * S, 14, '#d9b8ff'); word('救出來了！', x, y - 100 * S, '#1c6b38', 26);
    hint(e.all ? 'all' : 'one', e.all ? '第三軍加入！從大王背後進攻' : '還有一個牢籠，快去另一邊救人', 4.5); if (e.all) call('#third .unit', true);
  }
  if (e.e === 'farm') { play('farm'); word('收入變多了！', W / 2, H - 14 * S, '#1c6b38'); }
  if (e.e === 'hurt') {
    e.guard ? play('clang', .15) : e.sneak ? play('sneak', .09) : play('hit', .09);
    if (e.guard && g.t - sneakShown > .9) { sneakShown = g.t; word('護罩擋住了', kx, ky - 60 * S, '#6a3fb0', 22); }
    if (!classic) fx.push({ k: 'spark', x: kx + e.side * (22 + Math.random() * 22) * S, y: ky + (e.type === 'bow' ? 0 : 70 * S) + (Math.random() - .5) * 70 * S, rot: Math.random() * 3, col: e.side < 0 ? '#d9fbff' : '#fff0a0', t: 0, life: .3 });
    else if (Math.random() < .5) puff(kx + e.side * 40 * S, ky + (Math.random() - .5) * 120 * S, 1, e.sneak ? '#ffde59' : '#fffdf6');
    if (e.sneak && !e.guard && g.t - sneakShown > .9) { sneakShown = g.t; word('偷襲 ×2', kx + e.side * 74 * S, ky - 40 * S, '#b34700', 24); }
  }
  if (e.e === 'shoot') play('shoot');
  if (e.e === 'tell') {
    play('tell');
    hint(e.side ? 'tell' : 'turn', !e.side ? '大王轉身了！快從兩邊偷襲' : e.side < 0 ? '大王看左邊！快從右邊偷襲' : '大王看右邊！快從左邊偷襲', 4.5);
    if (e.wave) hint('wave', '大王生氣了！會丟出爆炸波', 3.5);
  }
  if (e.e === 'raid') { play('raid'); word('小的們，去搶農田！', W / 2, gy() - 250 * S, '#6a3fb0', 24); hint('raid', '小王兵要砍農田！用手指點牠們', 5); }
  if (e.e === 'whack') { const r = whacked; play('whack'); puff(r.x, r.y - 24 * S, e.out ? 9 : 3, e.out ? '#d9b8ff' : '#fffdf6'); if (e.out) word('趕跑了 +' + RULES.raid.reward, clamp(r.x, 60 * S, W - 60 * S), r.y - 60 * S, '#1c6b38', 20); }
  if (e.e === 'ruin') { play('down'); shake = .3; const x = farmX(e.farm); puff(x, H - 24 * S, 12, '#7ccf5a'); word(e.last ? '錢被搶走了！' : '農夫被嚇跑了！', clamp(x, 80 * S, W - 80 * S), H - 70 * S, RED, 22); }
  if (e.e === 'aim') { play('tell'); hint('bomb', `大王要炸${e.side < 0 ? '左' : '右'}邊城堡！派兵去擋炸彈`, 4.5); word('危險！', clamp(castleX(e.side), 48 * S, W - 48 * S), castleY() - 172 * S, RED, 26); }
  if (e.e === 'lob') { play('swing'); }
  if (e.e === 'block') { const u = { side: e.side, d: e.d, lane: .35 }; play('down'); puff(ux(u), uy(u) - 20 * S, 12, '#ff9a4d'); word('擋住了！', clamp(ux(u), 60 * S, W - 60 * S), uy(u) - 90 * S, '#1c6b38', 26); }
  if (e.e === 'castle') {
    play('boom', .3); shake = .7; castleHit[e.side] = .5; const x = castleX(e.side), y = castleY() - 50 * S;
    [[1, 0, RED], [.7, .8, '#ffde59']].forEach(([r, rot, col], i) => fx.push({ k: 'blast', x, y, r: r * 95 * S, rot, col, line: i ? '' : INK, t: -i * .05, life: .7 })); puff(x, y, 14, '#b9b0c8');
    if (e.broken) { seen['b'] = 0; hint('b', g.castles.some(q => q.hp > 0) ? '一座城堡倒了！守住最後一座' : '', 4.5); }
  }
  if (e.e === 'swing') {
    play('swing'); shake = .3; const R = ux({ side: 1, d: RULES.king.reach }) - W / 2;
    e.wave ? (e.side ? [e.side] : [-1, 1]).forEach(s => fx.push({ k: 'wave', x: kx + s * 60 * S, y: gy() - (e.side ? 20 : 55) * S, side: s, far: e.side ? W * .4 : 90 * S, t: 0, life: .6 })) : fx.push({ k: 'slash', x: kx, y: gy() - 60 * S, r: R, side: e.side, t: 0, life: .35 });
  }
  if (e.e === 'down') { play('down'); puff(ux(e), uy(e) - 24 * S, 8); }
  if (e.e === 'win') { setScene('win'); $('hint').textContent = ''; hintT = 0; play('boom'); play('win'); shake = 1; boom(); }
  if (e.e === 'lose') { setScene('lose'); play('lose'); }
}
function boom() {
  const x = W / 2, y = gy() - 130 * S;
  [[2.3, 0, RED], [1.75, .5, '#ff7a3d'], [1.2, 1.1, '#ffde59'], [.65, 1.8, '#fffdf6']].forEach(([r, rot, col], i) => fx.push({ k: 'blast', x, y, r: r * 130 * S, rot, col, line: i ? '' : INK, t: -i * .07, life: 1.5 }));
  for (let i = 0; i < 26; i++) fx.push({ k: 'puff', x, y, vx: Math.cos(i) * (120 + Math.random() * 260) * S, vy: Math.sin(i) * 260 * S, r: (8 + Math.random() * 16) * S, t: 0, life: 1.1, col: i % 2 ? '#ffde59' : RED });
}

// ---------- 場景 ----------
function setScene(s) { scene = s; st = 0; }
const TROOP = [['down1', -58, -20], ['down2', -96, 14], ['flag_t', 8, -26], ['down3', 62, 10]];
function draw(dt) {
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = 1;
  if (ground) c.drawImage(ground, 0, 0, W, H);
  shake = Math.max(0, shake - dt * 1.6); if (shake && !calm) c.translate((Math.random() - .5) * 16 * shake * S, (Math.random() - .5) * 16 * shake * S);
  const y = gy(), k = g.king, now = performance.now() / 1000, R = RULES.king;
  if (g.castles.length) for (const q of g.castles) {
    const x = castleX(q.side), cy = castleY(), hot = play_() && q.hp > 0 && (g.bombs.some(b => b.side === q.side) || k.mode === 'lob' && k.face === q.side), p = q.hp / RULES.castleHp;
    shadow(x, cy, 58 * S); Art.castle(c, x + (castleHit[q.side] > 0 && !calm ? Math.sin(now * 70) * 5 * S : 0), cy, .82 * S, q.side, calm ? 0 : now * 3, p, hot && (calm || now * 3 % 1 < .6)); castleHit[q.side] = Math.max(0, (castleHit[q.side] || 0) - dt);
    if (q.hp > 0) { const w = 64 * S, t = cy - 160 * S; c.fillStyle = INK; c.fillRect(x - w / 2 - 2, t - 2, w + 4, 9 * S + 4); c.fillStyle = p > .4 ? '#4fd07b' : '#ff5a3c'; c.fillRect(x - w / 2, t, w * p, 9 * S); }
  }
  else if (!classic) { const t = calm ? 0 : now * 2.4; Art.banner(c, Math.max(20 * S, W * .035), H * .68, S * .8, -1, t); Art.banner(c, W - Math.max(20 * S, W * .035), H * .68, S * .8, 1, t + 1); }
  else { pic('flag_n', Math.max(34 * S, W * .07), H * .66, 170 * S, 1, calm ? 0 : Math.sin(now * 1.3) * .02); pic('flag_f', W - Math.max(34 * S, W * .07), H * .66, 170 * S, 1, calm ? 0 : Math.sin(now * 1.1) * .02); }

  // 大王要打哪裡，地上先亮紅色
  const tell = scene === 'play' && k.mode === 'tell';
  if (tell) {
    const T = R.tell * (k.hp < k.max / 2 ? .82 : 1), p = 1 - k.t / T, x2 = ux({ side: 1, d: k.wave ? R.waveReach : R.reach }) - W / 2;
    c.fillStyle = RED; c.globalAlpha = .22 + .3 * p; c.beginPath(); k.face ? c.ellipse(W / 2, y + 16 * S, x2, 62 * S, 0, -Math.PI / 2, Math.PI / 2, k.face < 0) : c.ellipse(W / 2, y - 6 * S, 145 * S, 74 * S, 0, Math.PI, TAU); c.fill(); c.globalAlpha = 1;
  }

  // 牢籠
  for (const q of g.cages) {
    const hit = cageHit[q.side] = Math.max(0, (cageHit[q.side] || 0) - dt), fall = scene === 'intro' ? clamp((st - (q.side < 0 ? .5 : .8)) * 3.2) : scene === 'title' ? 1 : 1, x = cageX(q.side), yy = lerp(-20 * S, cageY(), fall * fall);
    shadow(x, cageY(), 56 * S * fall); Art.cage(c, x, yy, .8 * S, q.side, calm || paused ? 0 : now, q.hp / RULES.cageHp, hit && !calm ? Math.sin(now * 70) * 4 * S : 0);
    if (scene === 'play') { const w = 70 * S, t = yy - 104 * S; c.fillStyle = INK; c.fillRect(x - w / 2 - 2, t - 2, w + 4, 8 * S + 4); c.fillStyle = '#c07bff'; c.fillRect(x - w / 2, t, w * q.hp / RULES.cageHp, 8 * S); }
  }

  // 農田：每個農夫一塊
  const fh = Math.min(H * .16, 74 * S);
  for (let i = 0; i < g.farms; i++) {
    const m = farmX(i), bounce = !calm && scene === 'play' ? Math.abs(Math.sin(now * 3 + i)) * 2 * S : 0;
    classic ? pic('field', m, H - 4 * S, fh + bounce) : Art.farm(c, m, H - 5 * S, fh / 104, calm || paused ? 0 : now, i);
    if (scene === 'play' && !paused && Math.random() < dt * .9) fx.push({ k: 'puff', x: m, y: H - fh, vx: 0, vy: -50 * S, r: 5 * S, t: 0, life: .6, col: '#ffde59' });
  }

  const units = [...g.units].sort((a, b) => a.lane - b.lane); let kingDone = false;
  const king = () => {
    kingDone = true;
    const s = .8 * S, o = { lv, back: k.face === 0 && !g.over, face: k.face || 1, arm: .05, bob: calm ? 0 : Math.sin(now * 2.6) * 2.5, mad: k.hp < k.max / 2 };
    shadow(W / 2, y, 78 * S);
    if (scene === 'title') { o.face = 1; }
    if (scene === 'intro' && lv) { o.face = 1; o.arm = -.5; }
    else if (scene === 'intro') { o.face = -1; o.arm = st < 1.5 ? lerp(0, -1.1, clamp(st - .5)) : lerp(-1.1, 1.3, clamp((st - 1.5) * 6)); if (st > 2.3) o.arm = lerp(1.3, .05, clamp((st - 2.3) * 2)); }
    if (scene === 'play') {
      if (k.mode === 'tell') { o.arm = lerp(.05, -1.15, clamp((1 - k.t / R.tell) * 1.6)); o.hot = true; }
      if (k.mode === 'swing') { o.arm = lerp(1.35, -1.15, clamp((k.t - R.swing + .12) / .12)); o.hot = true; }
      if (k.mode === 'lob') { o.arm = -.75; }
      if (k.mode === 'rest') o.arm = lerp(.05, 1.35, clamp(k.t / R.rest));
    }
    if (scene === 'lose' || (scene === 'end' && g.over === 'lose')) { o.bob = calm ? 0 : -Math.abs(Math.sin(now * 7)) * 10; o.mad = false; o.arm = -.5; }
    if (scene === 'win' || (scene === 'end' && g.over === 'win')) { o.dead = true; o.bob = 0; const f = clamp((st - .5) * 1.6) || (scene === 'end' ? 1 : 0); o.tilt = -(k.face || 1) * f * f * 1.45; o.arm = .9; }
    o.wave = calm ? 0 : Math.sin(now * 2.2); classic ? drawKing(W / 2, y, s, o) : Art.king(c, W / 2, y, s, o);
    if (g.cages.length && scene !== 'title') { c.save(); c.globalAlpha = .75; c.strokeStyle = '#d9a8ff'; c.lineWidth = 5 * S; c.beginPath(); c.ellipse(W / 2, y - 125 * S, 88 * S, 148 * S, 0, 0, TAU); c.stroke(); c.globalAlpha = .16; c.fillStyle = '#c07bff'; c.fill(); c.restore(); }
    if (tell) { c.font = `${54 * S}px Huninn,sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#fffdf6'; c.lineWidth = 9 * S; const ex = W / 2 + (k.face || 1.4) * 56 * S, ey = y - 236 * S; c.strokeText('!', ex, ey); c.fillStyle = RED; c.fillText('!', ex, ey); }
  };
  for (const u of units) {
    if (!kingDone && uy(u) > y) king();
    const [n, f, h] = ART[u.type][u.side], x = ux(u), walk = u.go !== false && u.d > u.stop, dir = -(u.side || u.fl);
    const hop = walk && !calm ? Math.abs(Math.sin(u.age * 9 + u.id)) * 6 * S : 0, lunge = u.act / .25 * (u.type === 'bow' ? -7 : 13) * S * dir;
    shadow(x, uy(u), (u.type === 'bow' || u.type === 'beast' ? 38 : 20) * S);
    if (!classic) {
      const key = u.act ? 'a' + Math.min(4, (1 - u.act / .25) * 5 | 0) : walk && !calm ? 'w' + ((u.age * 10 + u.id * 3 | 0) % 8) : 'i0';
      Art.unit(c, u.type, u.side, key, x - (u.hit ? dir * 9 * S : 0), uy(u) - (walk ? hop * .4 : 0), SIZE[u.type] * S, dir, u.hit ? -.22 * dir : 0);
    } else pic(n, x + lunge - (u.hit ? dir * 9 * S : 0), uy(u) - hop, h * S, f * dir, u.hit ? -dir * .25 : walk && !calm ? Math.sin(u.age * 9 + u.id) * .06 : 0);
    const full = RULES.units[u.type].hp;
    if (u.hp < full) { const w = 34 * S, t = uy(u) - (classic ? h : { sword: 82, spear: 90, bow: 92, beast: 122, knight: 84, flag: 118 }[u.type]) * S - 6 * S; c.fillStyle = INK; c.fillRect(x - w / 2 - 1, t - 1, w + 2, 6 * S + 2); c.fillStyle = '#4fd07b'; c.fillRect(x - w / 2, t, w * u.hp / full, 6 * S); }
  }
  if (!kingDone) king();

  for (const b of g.bombs) { const u = { side: b.side, d: b.d, lane: .35 }, x = ux(u); shadow(x, uy(u), 22 * S); Art.bomb(c, x, uy(u) - (calm ? 0 : Math.abs(Math.sin(b.d * .22)) * 9 * S), S * (b.pow > 60 ? 1 : .75), b.d * .16 * b.side, now); }
  if (scene === 'play' && k.mode === 'lob') Art.bomb(c, W / 2 + k.face * 92 * S, y - (205 + 8 * Math.sin(now * 14)) * S, S * 1.15, 0, now);

  for (const r of g.raiders) {                                  // 小王兵畫在最前面，才點得到
    if (r.p < 0) continue;
    const x = rx(r), yy = ry(r), chop = r.p >= 1, z = .62 * S;
    shadow(x, yy, 18 * S); Art.unit(c, 'imp', 0, chop ? 'a' + (now * 9 % 5 | 0) : calm ? 'i0' : 'w' + ((now * 14 + r.id * 3 | 0) % 8), x, yy - (r.hit ? 10 * S : 0), z, rdir(r), r.hit ? -.35 * rdir(r) : 0);
    if (chop) { const w = 40 * S, t = yy - 78 * S; c.fillStyle = INK; c.fillRect(x - w / 2 - 2, t - 2, w + 4, 7 * S + 4); c.fillStyle = '#ff5a3c'; c.fillRect(x - w / 2, t, w * clamp(r.t / RULES.raid.chop), 7 * S); if (Math.random() < dt * 9) fx.push({ k: 'puff', x: farmX(r.farm), y: H - 20 * S, vx: (Math.random() - .5) * 60 * S, vy: -50 * S, r: 5 * S, t: 0, life: .4, col: '#7ccf5a' }); }
    const q = calm ? 0 : Math.sin(now * 8) * 4 * S, ty = yy - (chop ? 86 : 74) * S + q; c.fillStyle = '#ffde59'; c.strokeStyle = INK; c.lineWidth = 2.5 * S; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 9 * S, ty - 12 * S); c.lineTo(x + 9 * S, ty - 12 * S); c.lineTo(x, ty); c.closePath(); c.fill(); c.stroke();
  }

  for (const s of g.shots) {
    const a = { side: s.side, d: s.from, lane: s.lane }, x0 = ux(a), y0 = uy(a) - 50 * S, jail = g.cages.some(q => q.side === s.side), x1 = jail ? cageX(s.side) : W / 2 + s.side * 30 * S, y1 = jail ? cageY() - 45 * S : y - 130 * S, dir = -s.side;
    if (!classic) { const x = lerp(x0, x1, s.p), yy = lerp(y0, y1, s.p) - Math.sin(s.p * Math.PI) * 40 * S; for (const q of [-13, 0, 13]) Art.shot(c, x - Math.abs(q) * .5 * dir * S, yy + q * S, S * .8, s.side, dir); continue; }
    for (const q of [-9, 0, 9]) { const x = lerp(x0, x1, s.p), yy = lerp(y0, y1, s.p) - Math.sin(s.p * Math.PI) * 40 * S + q * S; for (const [col, lw] of [['#fffdf6', 7], [INK, 3]]) { c.strokeStyle = col; c.lineWidth = lw * S; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - dir * 24 * S, yy); c.lineTo(x, yy); c.moveTo(x - dir * 7 * S, yy - 5 * S); c.lineTo(x, yy); c.lineTo(x - dir * 7 * S, yy + 5 * S); c.stroke(); } }
  }

  // 開場：第三軍衝上去，被一劍打飛
  if (scene === 'intro' && lv) ; else if (scene === 'intro' && st < 1.62 && !classic) TROOP.forEach(([n, dx, dy], i) => { const p = clamp(st / 1.3); Art.unit(c, i % 2 ? 'spear' : 'sword', 0, p < 1 && !calm ? 'w' + ((st * 14 + i * 2 | 0) % 8) : 'i0', lerp(-60 * S, W / 2 - 128 * S, p) + dx * .8 * S, y + (dy * .7 + 20) * S, S * .74, 1); });
  else if (scene === 'intro' && st < 1.62) TROOP.forEach(([n, dx, dy], i) => { const p = clamp(st / 1.3), hop = calm ? 0 : Math.abs(Math.sin(st * 14 + i)) * 7 * S; pic(n, lerp(-60 * S, W / 2 - 128 * S, p) + dx * .8 * S, y + (dy * .7 + 20) * S - hop, (n === 'flag_t' ? 96 : 62) * S, n === 'flag_t' || n === 'down3' ? 1 : -1); });
  drawFx(paused ? 0 : dt);

  // 大王掛掉的樣子（原圖）
  if (g.over === 'win' && (scene === 'win' || scene === 'end')) { const t = scene === 'end' ? st + 3.4 : st; if (t > 1.1) { const p = clamp((t - 1.1) / 2.2); if (!classic) Art.ghost(c, W / 2 + (calm ? 0 : Math.sin(t * 2) * 10 * S), Math.max(lerp(y - 40 * S, y - 110 * S, p), 60 + 215 * S), 185 * S * clamp((t - 1.1) * 3) + .01, calm ? 0 : Math.sin(t * 2) * .07); else pic('ghost', W / 2 + (calm ? 0 : Math.sin(t * 2) * 10 * S), Math.max(lerp(y - 40 * S, y - 110 * S, p), 60 + 180 * S), 180 * S * clamp((t - 1.1) * 3), 1, calm ? 0 : Math.sin(t * 2) * .07, .95); } }
}

// ---------- 流程 ----------
function ui() {
  $('goldn').textContent = Math.floor(g.gold); $('rate').textContent = `每秒 +${g.farms * RULES.farmIncome}`;
  $('hpfill').style.transform = `scaleX(${g.king.hp / g.king.max})`;
  const left = Math.max(0, Math.ceil(g.time - g.t)); $('time').textContent = `${left / 60 | 0}:${String(left % 60).padStart(2, 0)}`; $('time').className = left <= 30 ? 'low' : '';
  document.querySelectorAll('.unit').forEach(b => { const u = b.dataset.u, up = u === 'flag' && cheering(g), p = up || b.closest('#third') && !hasThird(g) ? 0 : clamp(g.gold / RULES.units[u].cost); b.style.setProperty('--p', p); b.classList.toggle('no', p < 1); });
  $('third').classList.toggle('locked', !hasThird(g)); $('lock').textContent = `打開 ${g.cages.length} 個牢籠，第三軍就會加入`;
  const fc = farmCost(g), h = $('hire'), p = fc ? clamp(g.gold / fc) : 0; h.style.setProperty('--p', p); h.classList.toggle('no', p < 1);
  h.querySelector('span').textContent = fc ? (lv ? '請農夫' : '多請一個農夫') : (lv ? '滿了' : '農夫請滿了'); h.querySelector('em').hidden = !fc; $('hirecost').textContent = fc || '';
}
function cover(title, msg, btn, end, again, next) { $('next').hidden = !next; $('levels').hidden = next || again && paused; $('title').textContent = title; $('msg').textContent = msg; $('go').textContent = btn; $('again').hidden = !again; $('cover').className = end ? 'end' : ''; $('cover').hidden = false; }
function start() {
  g = newGame(lv); fx = []; sneakShown = 0; cageHit = {}; castleHit = {}; call('.call', false); seen = bests[0] ? { first: 1, farm: 1 } : {}; paused = false; $('cover').hidden = true; $('stars').hidden = true; setScene('intro'); $('hint').textContent = ['第三軍先衝了！', '第三軍被關起來了！', '大王要搶光我們的農田！'][lv]; hintT = lv ? 3 : 1.6;
}
function setPause(p) {
  if (scene !== 'play' || paused === p) return;
  paused = p; if (p) cover('暫停中', '休息一下再打。', '繼續', true, true); else $('cover').hidden = true;
}
function finish() {
  setScene('end'); $('cover').hidden = false; let best = bests[lv]; const [s3, s2] = LEVELS[lv].stars;
  if (g.over === 'win') {
    const t = Math.round(g.t), n = t <= s3 ? 3 : t <= s2 ? 2 : 1, rec = best && t < best;
    if (!best || t < best) { best = bests[lv] = t; try { localStorage[['siegeBest', 'siegeBest2', 'siegeBest3'][lv]] = t; } catch {} }
    cover(['大王被打倒了！', '第三軍得救了！', '農田守住了！'][lv], `花了 ${t} 秒${rec ? '，破紀錄！' : n < 3 ? `，${n === 1 ? s2 : s3} 秒內可以拿 ${n + 1} 顆星` : '，太厲害了！'}`, '再玩一次', true, false, lv < 2); if (lv < 2) $('next').textContent = `下一關：${LEVELS[lv + 1].name}`;
    $('stars').hidden = false; $('stars').innerHTML = [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'y' : ''}"><path d="M12 2.500l2.900 6.200 6.700.8-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.8z"/></svg>`).join('');
  } else cover(g.why === 'castle' ? '城堡被打爆了！' : '大王還站著', g.why === 'castle' ? `大王還有 ${Math.max(1, Math.round(g.king.hp / g.king.max * 100))}% 的血。看到城堡閃紅光，快派兵去擋炸彈！` : `他只剩 ${Math.max(1, Math.round(g.king.hp / g.king.max * 100))}% 的血。${g.cages.length ? '先打開兩個牢籠，護罩才會消失！' : g.farms < 3 ? '下次先多請幾個農夫！' : '兩邊都派兵，趁他轉頭偷襲！'}`, '再打一次', true);
  showBest();
}
const showBest = () => $('best').textContent = bests[lv] ? `最快紀錄：${bests[lv]} 秒` : '';
function step(dt) {
  if (paused) return;
  st += dt;
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').textContent = '';
  if (scene === 'intro') {
    if (lv === 1) for (const [a, s] of [[.82, -1], [1.12, 1]]) if (st >= a && st - dt < a) { play('clang'); play('down'); shake = .35; puff(cageX(s), cageY(), 8, '#e9c08a'); }
    if (!lv && st >= 1.55 && st - dt < 1.55) {
      play('swing'); shake = .5; fx.push({ k: 'slash', x: W / 2, y: gy() - 60 * S, r: 150 * S, side: -1, t: 0, life: .35 });
      TROOP.forEach(([n, dx, dy], i) => fx.push({ k: 'fly', n, u: i % 2 ? 'spear' : 'sword', x: W / 2 - 128 * S + dx * .8 * S, y: gy() + dy * S, h: (n === 'flag_t' ? 96 : 62) * S, flip: n === 'flag_t' || n === 'down3' ? 1 : -1, vx: -(170 + i * 60) * S, vy: -(330 + i * 50) * S, spin: -5 - i, t: 0, life: 1.9 }));
      $('hint').textContent = '大王好強！換我們上'; hintT = 2;
    }
    if (st > 3) setScene('play');
  } else if (scene === 'play') {
    update(g, dt);
    if (lv === 1 && g.t > .2) hint('cage', '先打破兩個牢籠，救出第三軍！', 5);
    if (!lv && g.t > .2 && !seen.first) { hint('first', '點兩邊最上面的兵，派他們去打大王', 60); call('[data-u=sword]', true); }
    if (g.t > 9 && g.farms === 1 && g.gold >= 50 && !seen.farm) { hint('farm', '多請農夫，錢會變多', 5); call('#hire', true); }
    g.ev.splice(0).forEach(handle);
  } else if (scene === 'win' && st > 3.4 || scene === 'lose' && st > 1.4) finish();
}
let prev = 0, slow = 0;
function frame(t) {
  const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t;
  slow = clamp(slow + (dt > .028 ? dt : -dt * 2), 0, 9); if (slow > 1.5 && maxDpr > 1) { maxDpr = maxDpr > 1.4 ? 1.4 : 1; slow = 0; resize(); }   // 跑不順就降解析度
  step(dt); draw(dt); ui(); requestAnimationFrame(frame);
}

// ---------- 操作 ----------
const KEYS = { '-1': 'qwer', 1: 'uiop', 0: 'zx' }, TEAM = { '-1': ['sword', 'spear', 'bow', 'beast'], 1: ['sword', 'spear', 'bow', 'beast'], 0: ['knight', 'flag'] };
function press(el, fn) {   // 兩隻拇指可以同時按
  el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); fn(); });
  el.addEventListener('click', e => { if (e.detail === 0) fn(); });
}
function send(u, side) {
  if (scene !== 'play' || paused) return;
  if (!deploy(g, u, side)) return play('no', .2);
  if (!side) call('#third .unit', false);
  if (u === 'sword' && document.querySelector('[data-u=sword].call')) { call('[data-u=sword]', false); $('hint').textContent = ''; hintT = 0; }
}
function hire() { if (scene === 'play' && !paused) { hireFarmer(g) ? call('#hire', false) : play('no', .2); } }
for (const [id, side] of [['left', -1], ['right', 1], ['third', 0]]) TEAM[side].forEach(u => {
  const r = RULES.units[u], [n, f] = ART[u][side], b = document.createElement('button');
  b.className = 'unit'; b.dataset.u = u; if (f * -side < 0) b.style.setProperty('--flip', 'scaleX(-1)');
  b.innerHTML = `<img src="sprites/${n}.png" alt=""><canvas></canvas><span></span><em><s></s>${r.cost}</em>`;
  Art.icon(b.querySelector('canvas'), u, side);
  press(b, () => send(u, side)); $(id).append(b);
});
press($('hire'), hire);
let whacked = { x: 0, y: 0 };
function poke(r) { whacked = { x: rx(r), y: ry(r) }; whack(g, r.id); }
cv.addEventListener('pointerdown', e => {                       // 點小王兵，手指粗也點得到
  if (scene !== 'play' || paused) return;
  const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, reach = Math.max(38, 44 * S);
  const near = g.raiders.filter(r => r.p >= 0).map(r => [Math.hypot(rx(r) - x, ry(r) - 28 * S - y), r]).sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] < reach) poke(near[1]);
});
function look() {
  $('game').classList.toggle('classic', classic); $('style').textContent = classic ? '換成美化風' : '換成手繪原圖風';
  document.querySelectorAll('.unit').forEach(b => { const s = b.closest('#left') ? -1 : b.closest('#third') ? 0 : 1, n = RULES.units[b.dataset.u].name, m = classic ? n : Art.NAME[s][b.dataset.u]; b.querySelector('span').textContent = m; b.title = `${m}・${n}`; });
  if (cv.width) ground = paintGround();
}
$('style').onclick = () => { classic = !classic; look(); try { localStorage.siegeClassic = classic ? '1' : '0'; } catch {} };
{ const f = $('farmer').getContext('2d'); Art.farm(f, 65, 122, 1.08, 0, 0); } look();
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase();
  for (const s of [-1, 1, 0]) { const i = KEYS[s].indexOf(k); if (i >= 0) send(TEAM[s][i], s); }
  if (k === 'f') hire(); if (k === 'g' && scene === 'play' && !paused) { const r = g.raiders.filter(r => r.p >= 0).sort((a, b) => b.p - a.p)[0]; if (r) poke(r); } if (k === 'escape') setPause(!paused);
});
$('go').onclick = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} paused ? setPause(false) : start(); };
$('again').onclick = start;
function setLevel(n) {
  lv = n; try { localStorage.siegeLevel = n; } catch {}
  g = newGame(lv); fx = []; paused = false; $('game').classList.toggle('two', !!lv); $('game').classList.toggle('dusk', lv === 1); $('third').hidden = !lv;
  document.querySelectorAll('#levels button').forEach((b, i) => b.setAttribute('aria-pressed', i === lv));
  setScene('title'); $('stars').hidden = true; $('hint').textContent = '';
  cover('圍攻大王', `第${'一二三'[lv]}關・${LEVELS[lv].name}\n` + ['種田賺錢，派兵夾攻。\n大王打左邊，你就從右邊偷襲！', '第三軍被關起來了！打破兩個牢籠，\n救人夾攻大王。守好城堡，兩座都倒就輸了！', '用手指點小王兵，別讓牠們砍農田。\n三軍一起進攻，也要守好城堡！'][lv], '開始進攻', false); showBest(); resize();
}
$('levels').onclick = e => { const b = e.target.closest('button'); if (b) setLevel(+b.dataset.l); };
$('next').onclick = () => setLevel(Math.min(2, lv + 1));
$('pause').onclick = () => setPause(true);
const mute = () => $('mute').classList.toggle('muted', muted); mute();
$('mute').onclick = () => { muted = !muted; mute(); try { localStorage.siegeMuted = muted ? '1' : '0'; } catch {} };
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
document.addEventListener('contextmenu', e => e.preventDefault());

const ro = new ResizeObserver(resize); ro.observe($('stage'));
function boot(d) {
  setLevel(lv);
  if (d?.g?.king && !d.g.over && d.g.raiders) { setLevel(d.g.level); g = d.g; seen = d.seen || {}; $('cover').hidden = true; setScene('play'); setPause(true); }
  resize(); requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => scene === 'play' ? { g, seen } : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
