// 遊戲規則，不含畫面。所有數值都在這裡調整。
// d = 小兵離大王的距離（100 是起點，0 是大王腳邊）；side：-1 忍者軍（左），1 火之軍（右），0 第三軍（大王背後）
const RULES = {
  farmIncome: 5, farmCost: [50, 75, 100, 125], maxPerSide: 24,
  sneak: 2,                     // 從背後打的傷害倍數
  units: {
    sword: { name: '劍兵', cost: 20, hp: 75, dmg: 11, every: 1, range: 3, speed: 17 },
    spear: { name: '長矛兵', cost: 35, hp: 65, dmg: 12, every: 1, range: 22, speed: 12 },
    bow: { name: '弩車', cost: 70, hp: 50, dmg: 32, every: 2.4, range: 58, speed: 8 },
    beast: { name: '召喚獸', cost: 130, hp: 330, dmg: 34, every: 1, range: 5, speed: 11 },
    // 第三軍專屬（第二關）
    knight: { name: '盾騎士', cost: 45, hp: 170, dmg: 15, every: 1, range: 4, speed: 22 },
    flag: { name: '旗手', cost: 60, hp: 80, dmg: 0, every: 1.2, range: 38, speed: 22 },
  },
  cheer: 1.3,                   // 旗手在場時，全軍傷害倍數
  cageAt: 48, cageHp: 650,      // 牢籠的位置和血量
  guard: 0.25,                  // 牢籠還在時，大王只受這個比例的傷害
  // 大王滾炸彈打我方城堡：碰到小兵會被擋下，威力扣掉小兵的血量，剩下的才砸到城堡
  bomb: { first: 28, every: 12, rageEvery: 8.5, tell: 1.5, pow: 110, ragePow: 150, speed: 21 },
  castleHp: 330,
  // 小王兵：跑去砍農田，玩家用手指點牠們就能趕走。砍完一塊田就少一個農夫（最後一塊不會被砍掉，改成搶錢）
  raid: { count: 2, rageCount: 3, run: 5, chop: 3.5, taps: 2, steal: 30, reward: 5 },
  king: { idle: 1.3, tell: 1.25, swing: 0.4, rest: 1.0, near: 14, reach: 32, dmg: 60, far: 30, waveReach: 80, waveDmg: 30 },
};
const LEVELS = [
  { name: '打倒大王', time: 180, gold: 70, kingHp: 8000, stars: [90, 130] },
  { name: '救回第三軍', time: 210, gold: 100, kingHp: 15000, stars: [95, 140], cages: true, third: true, castles: true },
  { name: '保衛農田', time: 210, gold: 120, kingHp: 18000, stars: [80, 125], third: true, castles: true, farms: 3, raidFirst: 10, raidEvery: 17 },
];

function newGame(level = 0) {
  const k = RULES.king, lv = LEVELS[level];
  return {
    level, t: 0, over: null, gold: lv.gold, time: lv.time,
    cages: lv.cages ? [-1, 1].map(side => ({ side, hp: RULES.cageHp })) : [],     // 還沒打開的牢籠
    farms: lv.farms || 1, seq: 0, units: [], shots: [], ev: [], bombs: [], why: '', raiders: [], raidT: lv.raidFirst || 0,
    castles: lv.castles ? [-1, 1].map(side => ({ side, hp: RULES.castleHp })) : [], bombT: RULES.bomb.first,   // 我方城堡
    king: { hp: lv.kingHp, max: lv.kingHp, face: -1, mode: 'idle', t: k.idle, n: 0, wave: false },
  };
}

const hasThird = g => LEVELS[g.level].third && !g.cages.length;
const cheering = g => g.units.some(u => u.type === 'flag');
function spawn(g, type, side, fl) {
  const u = RULES.units[type], id = ++g.seq;
  g.units.push({ id, type, side, fl: fl || (id % 2 ? 1 : -1), d: 100, hp: u.hp, cd: 0, lane: Math.random(), stop: u.range + Math.random() * 5, hit: 0, act: 0, age: 0 });
}
function deploy(g, type, side) {
  const u = RULES.units[type];
  if (side === 0 && !hasThird(g) || type === 'flag' && cheering(g)) return false;
  if (g.over || g.gold < u.cost || g.units.filter(x => x.side === side).length >= RULES.maxPerSide) return false;
  g.gold -= u.cost;
  spawn(g, type, side);
  g.ev.push({ e: 'deploy', type, side });
  return true;
}

const farmCost = g => RULES.farmCost[g.farms - 1];   // undefined = 已經滿了
function hireFarmer(g) {
  const c = farmCost(g);
  if (g.over || !c || g.gold < c) return false;
  g.gold -= c; g.farms++; g.ev.push({ e: 'farm' });
  return true;
}

function hurtCage(g, dmg, side) {
  const c = g.cages.find(c => c.side === side); if (!c) return;
  c.hp -= dmg; g.ev.push({ e: 'cage', side });
  if (c.hp > 0) return;
  g.cages = g.cages.filter(x => x !== c);
  spawn(g, 'knight', 0, side); spawn(g, 'knight', 0, side);
  g.ev.push({ e: 'free', side, all: !g.cages.length });
}
function strike(g, dmg, side, type) {        // 牢籠還在就先打牢籠
  if (cheering(g)) dmg *= RULES.cheer;
  g.cages.some(c => c.side === side) ? hurtCage(g, dmg, side) : hurtKing(g, dmg, side, type);
}
function whack(g, id) {                      // 點小王兵
  const r = g.raiders.find(r => r.id === id); if (!r || g.over) return false;
  r.hp--; r.hit = .25; g.ev.push({ e: 'whack', id, out: r.hp <= 0 });
  if (r.hp <= 0) { g.raiders = g.raiders.filter(x => x !== r); g.gold += RULES.raid.reward; }
  return true;
}
function raid(g, dt) {
  const R = RULES.raid; if (!LEVELS[g.level].raidEvery) return;
  if ((g.raidT -= dt) <= 0) {
    g.raidT = LEVELS[g.level].raidEvery;
    const n = g.king.hp < g.king.max / 2 ? R.rageCount : R.count;
    for (let i = 0; i < n; i++) g.raiders.push({ id: ++g.seq, p: -i * .16, from: i % 2 ? 1 : -1, farm: Math.max(0, g.farms - 1 - i), t: 0, hp: R.taps, hit: 0 });
    g.ev.push({ e: 'raid' });
  }
  for (const r of g.raiders) {
    r.hit = Math.max(0, r.hit - dt); r.farm = Math.min(r.farm, g.farms - 1);
    if (r.hit) continue;                     // 被點到會停一下
    if (r.p < 1) { r.p = Math.min(1, r.p + dt / R.run); continue; }
    if ((r.t += dt) < R.chop) continue;
    r.done = true; const last = g.farms <= 1;
    if (last) g.gold = Math.max(0, g.gold - R.steal); else g.farms--;
    g.ev.push({ e: 'ruin', farm: r.farm, last });
  }
  g.raiders = g.raiders.filter(r => !r.done);
}
function hurtKing(g, dmg, side, type) {
  const k = g.king, sneak = k.face !== side;
  if (g.over) return;
  if (sneak) dmg *= RULES.sneak;
  const guard = g.cages.length > 0; if (guard) dmg *= RULES.guard;
  k.hp = Math.max(0, k.hp - dmg);
  g.ev.push({ e: 'hurt', dmg, side, sneak, guard, type });
  if (k.hp <= 0) { g.over = 'win'; g.ev.push({ e: 'win' }); }
}

function update(g, dt) {
  if (g.over) return;
  g.t += dt;
  g.gold += g.farms * RULES.farmIncome * dt;
  raid(g, dt);

  for (const u of [...g.units]) {
    const r = RULES.units[u.type], stop = g.cages.some(c => c.side === u.side) ? Math.min(92, RULES.cageAt + u.stop) : u.stop;
    u.go = u.d > stop;
    u.age += dt; u.hit = Math.max(0, u.hit - dt); u.act = Math.max(0, u.act - dt); u.cd -= dt;
    if (u.go) u.d = Math.max(stop, u.d - r.speed * dt);
    else if (u.cd <= 0) {
      u.cd = r.every; u.act = 0.25;
      if (u.type === 'bow') { g.shots.push({ side: u.side, from: u.d, lane: u.lane, p: 0, dmg: r.dmg }); g.ev.push({ e: 'shoot' }); }
      else if (r.dmg) strike(g, r.dmg, u.side, u.type);
    }
  }
  for (const s of g.shots) { s.p += dt / 0.55; if (s.p >= 1) strike(g, s.dmg, s.side, 'bow'); }
  g.shots = g.shots.filter(s => s.p < 1);

  const B = RULES.bomb;
  for (const b of g.bombs) {
    b.d += B.speed * dt;
    for (const u of g.units) if (!b.done && u.side === b.side && !b.met.includes(u.id) && Math.abs(u.d - b.d) < 3) {
      b.met.push(u.id); const n = Math.min(u.hp, b.pow); u.hp -= n; b.pow -= n; u.hit = .3;
      if (u.hp <= 0) g.ev.push({ e: 'down', type: u.type, side: u.side, fl: u.fl, d: u.d, lane: u.lane });
      if (b.pow <= 0) { b.done = true; g.ev.push({ e: 'block', side: b.side, d: b.d }); }
    }
    if (!b.done && b.d >= 100) {
      b.done = true; const c = g.castles.find(c => c.side === b.side); c.hp = Math.max(0, c.hp - b.pow);
      g.ev.push({ e: 'castle', side: b.side, broken: c.hp <= 0 });
      if (g.castles.every(c => c.hp <= 0) && !g.over) { g.over = 'lose'; g.why = 'castle'; g.ev.push({ e: 'lose' }); }
    }
  }
  g.bombs = g.bombs.filter(b => !b.done); g.units = g.units.filter(u => u.hp > 0);
  if (g.over) return;

  if (g.castles.length) g.bombT -= dt;
  const k = g.king, K = RULES.king, rage = k.hp < k.max / 2, fast = rage ? 0.82 : 1;
  k.t -= dt;
  if (k.t <= 0 && !g.over) {
    if (k.mode === 'idle' && g.castles.length && g.bombT <= 0) {
      const live = g.castles.filter(c => c.hp > 0).map(c => c.side), guard = s => g.units.filter(u => u.side === s).reduce((a, u) => a + u.hp, 0);
      k.face = live.length < 2 ? live[0] : Math.random() < .35 ? live[Math.random() * 2 | 0] : guard(-1) <= guard(1) ? -1 : 1;   // 多半挑人少的那邊
      k.mode = 'lob'; k.t = B.tell; g.ev.push({ e: 'aim', side: k.face });
    } else if (k.mode === 'lob') {
      g.bombs.push({ side: k.face, d: 12, pow: rage ? B.ragePow : B.pow, met: [] }); g.bombT = rage ? B.rageEvery : B.every;
      k.mode = 'rest'; k.t = K.rest; g.ev.push({ e: 'lob', side: k.face });
    } else if (k.mode === 'idle') {
      const see = LEVELS[g.level].third ? K.waveReach : 62;
      const c = [-1, 1, 0].map(s => [s, g.units.filter(u => u.side === s && u.d < see).length]), top = Math.max(...c.map(x => x[1]));
      if (!top) k.t = 0.3;
      else {
        const most = c.filter(x => x[1] === top).map(x => x[0]);      // 他打人多的那邊，一樣多就換邊
        k.face = most.find(s => s !== k.face) ?? k.face;
        k.n++; k.wave = rage && k.n % 3 === 0 || !g.units.some(u => u.side === k.face && u.d < K.reach) && see > 62;
        k.mode = 'tell'; k.t = K.tell * fast;
        g.ev.push({ e: 'tell', side: k.face, wave: k.wave });
      }
    } else if (k.mode === 'tell') {
      k.mode = 'swing'; k.t = K.swing;
      g.ev.push({ e: 'swing', side: k.face, wave: k.wave });
      for (const u of g.units) {
        if (u.side !== k.face) continue;
        const dmg = k.wave ? (u.d < K.waveReach ? K.waveDmg : 0) : u.d < K.near ? K.dmg : u.d < K.reach ? K.far : 0;
        if (dmg) { u.hp -= dmg; u.hit = 0.3; if (u.hp <= 0) g.ev.push({ e: 'down', type: u.type, side: u.side, fl: u.fl, d: u.d, lane: u.lane }); }
      }
      g.units = g.units.filter(u => u.hp > 0);
    } else if (k.mode === 'swing') { k.mode = 'rest'; k.t = K.rest * fast; }
    else { k.mode = 'idle'; k.t = K.idle * fast; }
  }
  if (g.t >= g.time && !g.over) { g.over = 'lose'; g.ev.push({ e: 'lose' }); }
}
