// 美化版角色。每個角色朝右畫，(0,0) 是腳底，一般人約 100 單位高。
// 改顏色看 PAL；改造型看各職業的函式。
const Art = (() => {
  const INK = '#1f1b33', TAU = Math.PI * 2;
  const PAL = {
    '-1': { a: '#3450c8', b: '#22318a', c: '#6f90ff', d: '#1b2150', d2: '#11153a', glow: '#74ecff', metal: '#dce8f7', metal2: '#93a8cc' },
    1: { a: '#e23c2e', b: '#a01f28', c: '#ff8a3c', d: '#5a1a2a', d2: '#3b0f1f', glow: '#ffd34d', metal: '#ffe9b8', metal2: '#e09a3a' },
    0: { a: '#3da05b', b: '#25703f', c: '#8ad48e', d: '#2a4a3a', d2: '#1b3328', glow: '#fff', metal: '#e6ebe6', metal2: '#9fb0a6' },
  };
  const SKIN = '#ffd7ae', SKIN2 = '#eda978', WOOD = '#b9743a', WOOD2 = '#84491f', GOLD = '#ffc93c', GOLD2 = '#d98a14';
  let k;                                                     // 目前的畫布
  const memo = {}, path = d => memo[d] ||= new Path2D(d);
  function P(d, fill, sh, lw = 3.4, dx = -5, dy = -4) {      // 底色＋陰影面＋外框
    const p = path(d); k.fillStyle = fill; k.fill(p);
    if (sh) { k.save(); k.clip(p); const q = new Path2D(); q.rect(-600, -600, 1200, 1200); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); k.fillStyle = sh; k.fill(q, 'evenodd'); k.restore(); }
    if (lw) { k.strokeStyle = INK; k.lineWidth = lw; k.stroke(p); }
  }
  const L = (d, col = INK, w = 3) => { k.strokeStyle = col; k.lineWidth = w; k.stroke(path(d)); };
  const at = (x, y, r, f, s = 1) => { k.save(); k.translate(x, y); k.rotate(r); k.scale(s, s); f(); k.restore(); };
  const ball = (x, y, r, f, sh, lw) => at(x, y, 0, () => P(`M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, f, sh, lw, -r * .3, -r * .3));
  function halo(x, y, r, col, a = .55) { const g = k.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); k.save(); k.globalAlpha = a; k.fillStyle = g; k.fillRect(x - r, y - r, r * 2, r * 2); k.restore(); }
  function eyes(x, y, col = INK, gap = 13, mad = true) {
    for (const e of [0, gap]) { k.fillStyle = '#fff'; k.beginPath(); k.ellipse(x + e, y, 4.8, 6.2, 0, 0, TAU); k.fill(); k.fillStyle = col; k.beginPath(); k.ellipse(x + e + 1.2, y + .6, 3.3, 5, 0, 0, TAU); k.fill(); k.fillStyle = '#fff'; k.beginPath(); k.arc(x + e + 2.2, y - 1.6, 1.4, 0, TAU); k.fill(); }
    if (mad) { L(`M${x - 6} ${y - 10}L${x + 4} ${y - 7}`, INK, 3); L(`M${x + gap + 6} ${y - 10}L${x + gap - 3} ${y - 7}`, INK, 3); }
  }
  const leg = (x, y, r, c, c2) => at(x, -20 + y, r, () => { P('M-7 -4L7 -4L7 12L-7 12z', c, c2, 3); P('M-8 10L6 10Q13 12 12 20L-8 20z', INK, 0, 2); });
  const flame = (x, y, s, r = 0) => at(x, y, r, () => { P('M0 6C-12 4 -12 -8 -6 -15C-5 -10 -2 -10 -2 -14C-2 -21 2 -25 5 -29C5 -20 14 -14 12 -4C11 3 6 6 0 6z', '#ff7a2b', 0, 0); P('M1 4C-6 2 -5 -5 -1 -10C1 -6 3 -9 4 -13C8 -7 8 2 1 4z', '#ffe05a', 0, 0); }, s);

  // 人的身體。o: {p 走路相位, a 攻擊 0~1 或 -1, side, helm(), back(), chest(), hold()}
  function man(o) {
    const c = PAL[o.side], w = o.p == null ? 0 : Math.sin(o.p * TAU), lean = o.a >= 0 ? .13 : o.p == null ? 0 : .07;
    leg(-8 - w * 9, Math.max(0, w) * -5, w * .35, c.d, c.d2);
    at(0, -18, lean, () => {
      k.translate(0, 18); o.back?.(w);
      leg(9 + w * 9, Math.max(0, -w) * -5, -w * .35, c.d, c.d2);
      P('M-16 -44Q0 -52 16 -44L19 -16Q0 -9 -19 -16z', c.a, c.b);
      o.chest?.(c, w); o.helm(c, w); o.hold(c, w);
    });
  }
  const hand = (x, y, c, arm) => { if (arm) { L(arm, INK, 14); L(arm, c.a, 8); } ball(x, y, 6.5, SKIN, SKIN2, 3); };
  const headBase = () => P('M-24 -70C-25 -98 25 -98 25 -70C25 -44 -24 -44 -24 -70z', SKIN, SKIN2);

  // ---- 忍者：深藍頭巾、護額、飄動的圍巾、武士刀 ----
  const scarf = (c, w) => { P(`M-10 -48C-26 -52 -36 ${-46 + w * 5} -58 ${-56 - w * 7}L-52 ${-44 - w * 5}L-60 ${-36 - w * 7}C-40 ${-34 + w * 4} -26 -38 -8 -40z`, c.glow, '#35b6dc', 3); };
  function hood(c) {
    P('M-25 -68C-27 -101 27 -101 26 -68C26 -42 -24 -42 -25 -68z', c.b, c.d);
    P('M-9 -79C2 -82 18 -81 24 -76C26 -70 25 -64 22 -62C10 -59 -4 -60 -10 -64C-13 -69 -12 -75 -9 -79z', SKIN, SKIN2, 2.6);
    eyes(3, -69, '#20306e', 13);
    P('M-24 -80C-10 -88 14 -89 25 -81L25 -90C14 -98 -12 -98 -23 -89z', c.d, c.d2, 3); P('M0 -94L20 -91L20 -82L0 -85z', c.metal, c.metal2, 2.6); L('M6 -89L14 -87', '#4b5f8a', 2);
  }
  const sash = c => { P('M-19 -24Q0 -17 19 -24L19 -16Q0 -9 -19 -16z', c.glow, '#35b6dc', 2.6); L('M-10 -45L4 -30L14 -45', c.c, 3); };
  function katana(c, r) { at(0, 0, r, () => { P('M-3 8L-3 -8L3 -8L3 8z', c.d, 0, 2.6); P('M-8 -8L8 -8L8 -12L-8 -12z', GOLD, GOLD2, 2.6); P('M-4 -12C-4 -34 0 -52 9 -66C8 -46 6 -28 4 -12z', c.metal, c.metal2, 3, 3, 0); }); }
  function swoosh(col, a) { if (a < .3) return; k.save(); k.globalAlpha = .9 * (1.15 - a); P('M14 -106C62 -96 78 -46 52 -4C58 -44 46 -80 14 -106z', col, 0, 0); P('M30 -94C62 -78 68 -44 54 -12C56 -44 50 -72 30 -94z', '#fff', 0, 0); k.restore(); }
  const swing = a => a < 0 ? .55 : -1 + Math.min(1, a * 1.7) * 3.1;
  function swordman(side, o) {
    const nin = side === -1;
    man({ ...o, side, back: w => { const c = PAL[side]; nin ? scarf(c, w) : P(`M-12 -46C-30 -36 -34 ${-22 + w * 3} -36 ${-8 - w * 4}L-22 -12L-14 -6L-4 -20z`, side ? '#ffb02e' : c.c, side ? '#e8721c' : c.b, 3); },
      chest: c => { if (nin) return sash(c); P('M-15 -42L15 -42L17 -30L-17 -30z', c.metal, c.metal2, 2.6); P('M-17 -30L17 -30L19 -18L-19 -18z', c.c, c.a, 2.6); L('M-6 -30L-6 -18M6 -30L6 -18', INK, 2); },
      helm: (c, w) => {
        if (nin) return hood(c);
        if (!side) { headBase(); eyes(3, -66); P('M-26 -70C-28 -104 28 -104 27 -74L12 -77L-12 -74z', c.metal, c.metal2); P('M-4 -99C-14 -116 -30 -112 -34 -100C-24 -102 -16 -98 -8 -92z', c.a, c.b, 3); return; }
        P(`M-20 -58C-40 -62 -38 -80 -30 -86L-44 ${-96 + w * 2}C-34 -98 -28 -98 -22 -96L-26 ${-116 + w * 2}C-14 -112 -8 -106 -4 -102L4 ${-124 + w * 2}C12 -114 14 -108 15 -102L30 -110C30 -98 28 -92 27 -84z`, '#ff7a2b', '#d9361f');
        headBase(); eyes(3, -66, '#5a1a10');
        P('M-25 -76C-10 -84 14 -84 26 -78L25 -90C14 -99 -14 -99 -24 -86z', '#ff9a35', '#f0601f', 3); P('M-26 -73C-10 -81 14 -81 26 -75L26 -84C14 -90 -12 -90 -25 -82z', '#e01f2d', '#9c1220', 2.8);
        L('M4 -54Q11 -50 17 -55', INK, 2.6);
      },
      hold: c => {
        const a = o.a ?? -1, r = swing(a), hx = 24 + (a >= 0 ? 8 : 0), hy = -32;
        at(hx, hy, r, () => { if (nin || !side) katana(c, 0); else { halo(4, -44, 34, '#ff9a2b', .6); P('M-3 10L-3 -8L3 -8L3 10z', c.d, 0, 2.6); P('M-12 -8L12 -8L10 -13L-10 -13z', GOLD, GOLD2, 2.6); P('M-7 -13C-13 -34 -9 -52 5 -72C15 -52 14 -32 8 -13z', '#ff8a2f', '#e23c2e', 3.2, 4, 0); P('M-1 -16C-4 -34 -2 -46 5 -58C9 -44 7 -30 4 -16z', '#ffe57a', 0, 0); } });
        hand(hx, hy, c, `M8 -36L${hx} ${hy}`); if (a >= 0) swoosh(side ? (nin ? c.glow : '#ff8a2f') : '#dfffe0', a);
      } });
  }
  // ---- 長矛：槍忍戴斗笠披風；火槍將戴金角頭盔 ----
  function spearman(side, o) {
    const nin = side === -1;
    man({ ...o, side, back: (w) => { const c = PAL[side]; P(`M-12 -48C-32 -40 -36 ${-24 + w * 3} -40 ${-6 - w * 5}L-26 -9L-14 -3L4 -20z`, nin ? c.c : c.b, nin ? c.a : c.d, 3); },
      chest: c => { if (nin) { sash(c); return P('M-18 -46Q0 -36 18 -46L20 -34Q0 -24 -20 -34z', c.c, c.a, 3); } P('M-17 -44L17 -44L19 -17L-19 -17z', c.a, c.b, 3); L('M-18 -35L18 -35M-18 -26L18 -26', GOLD, 3); P('M-24 -46L-10 -46L-12 -30L-27 -32z', c.c, c.a, 2.6); },
      helm: c => {
        headBase();
        if (nin) { P('M-22 -62C-8 -56 14 -56 24 -62C22 -48 8 -44 0 -45C-10 -45 -20 -50 -22 -62z', c.b, c.d, 3); eyes(3, -69, '#20306e', 13, false); P('M-42 -74C-20 -92 -8 -104 2 -112C12 -104 26 -92 44 -76C20 -84 -18 -84 -42 -74z', '#efc474', '#c98b3a'); L('M2 -110L-16 -84M2 -110L20 -84M2 -110L2 -86', '#a86f29', 2); P('M-42 -74C-18 -84 20 -84 44 -76L44 -72C20 -79 -18 -79 -42 -70z', c.glow, 0, 2.4); }
        else { eyes(3, -65, '#5a1a10'); L('M3 -53L17 -53', INK, 2.6); P('M-28 -56C-34 -78 -28 -102 2 -103C26 -103 32 -86 29 -74L14 -78L-8 -76L-14 -56z', c.b, c.d); P('M-8 -76L14 -78L29 -74L29 -82L14 -87L-10 -84z', '#e01f2d', '#9c1220', 2.6); P('M10 -90C-2 -100 -8 -114 -4 -126C2 -114 8 -106 14 -104C22 -106 30 -114 34 -124C38 -110 30 -96 18 -90z', GOLD, GOLD2, 3); ball(14, -92, 5, '#ff7a2b', 0, 2.4); }
      },
      hold: c => {
        const a = o.a ?? -1, t = a < 0 ? 0 : Math.sin(Math.min(1, a * 1.2) * Math.PI) * 34;
        for (const [q, z] of [[INK, 14], [c.a, 8]]) L(`M4 -38L${24 + t} ${a < 0 ? -33 : -30}`, q, z);
        at(12 + t, -30, a < 0 ? -.22 : 0, () => {
          P('M-54 -2.500L44 -2.500L44 2.500L-54 2.500z', nin ? '#4a3a78' : WOOD, nin ? '#30255a' : WOOD2, 2.8);
          if (nin) { P('M42 -4L56 -9L80 0L56 9L42 4z', c.metal, c.metal2, 3); P('M40 -5C32 -8 32 8 40 5z', c.glow, 0, 2.4); L('M37 4L33 16M40 5L39 18', c.glow, 3.4); }
          else { halo(60, 0, 28, '#ff9a2b', .6); P('M42 -4C50 -18 62 -18 72 -15C62 -11 58 -7 58 -5L84 0L58 5C58 7 62 11 72 15C62 18 50 18 42 4z', '#ffcf4a', '#ff7a2b', 3); }
          if (a >= 0) { k.globalAlpha = .75 * (1 - a); P('M88 0L50 -12L58 0L50 12z', c.glow, 0, 0); k.globalAlpha = 1; }
          ball(-14, 0, 6.5, SKIN, SKIN2, 3); ball(14, 0, 6.5, SKIN, SKIN2, 3);
        });
      } });
  }
  // ---- 弩車：三支並排大箭（照原圖），輪子會轉 ----
  function arrow(side) { const c = PAL[side || 1]; P('M-40 -2L22 -2L22 2L-40 2z', '#e9c48a', '#b9843f', 2.4); P('M-42 -2L-34 -8L-26 -8L-32 0L-26 8L-34 8L-42 2z', c.a, c.b, 2.2); if (side === 1) flame(28, 2, .62, 1.57); else P('M20 -8L40 0L20 8L25 0z', c.metal, c.metal2, 2.6); }
  function wagon(side, o) {
    const nin = side === -1, c = PAL[side], a = o.a ?? -1, rec = a >= 0 ? -10 * (1 - a) : 0, turn = (o.p || 0) * TAU / 3;
    at(-52, 0, 0, () => man({ p: o.p, a: -1, side, helm: cc => { if (nin) hood(cc); else { headBase(); eyes(3, -66, '#5a1a10'); P('M-26 -70C-28 -104 28 -104 27 -74L12 -78L-12 -76z', cc.b, cc.d); P('M-26 -73C-10 -81 14 -81 26 -75L26 -84C14 -90 -12 -90 -25 -82z', '#e01f2d', '#9c1220', 2.6); } }, hold: cc => hand(28, -32, cc, 'M8 -36L28 -32'), back: w => nin && scarf(c, w) }), .8);
    at(rec, 0, 0, () => {
      P('M-28 -26L52 -26L58 -14L-34 -14z', WOOD, WOOD2); P('M-6 -26L10 -26L16 -74L0 -74z', WOOD, WOOD2); P('M-14 -40L36 -40L36 -32L-14 -32z', c.a, c.b, 3);
      for (const y of [-92, -74, -56]) { if (a >= 0 && a < .75) break; at(20, y, 0, () => arrow(side)); }
      P('M14 -112C36 -100 38 -88 26 -74C38 -60 36 -48 14 -36L10 -42C24 -52 24 -62 16 -74C24 -86 24 -96 10 -106z', nin ? '#6a4fb0' : '#d9531e', nin ? '#43307c' : '#9c2a18');
      L(a >= 0 && a < .75 ? 'M12 -109L14 -74L12 -39' : 'M12 -109L-18 -74L12 -39', '#fff6dc', 2.6);
      if (nin) P('M24 -74L36 -78L46 -74L36 -70z', c.metal, c.metal2, 2.4); else at(56, -30, 0, () => { P('M-6 -8C2 -20 20 -18 26 -8L18 -4L24 2C14 8 0 8 -8 4z', c.a, c.b, 3); ball(8, -9, 3, '#ffe05a', 0, 2); P('M-2 -14L-10 -26L8 -17z', GOLD, 0, 2.4); });
      for (const x of [-18, 40]) at(x, -13, turn, () => { ball(0, 0, 14, WOOD, WOOD2); L('M-12 0L12 0M0 -12L0 12', INK, 2.6); ball(0, 0, 4.5, GOLD, 0, 2.4); });
    });
  }
  // ---- 召喚獸：忍者騎靈狼、火之軍騎炎獅 ----
  function beast(side, o) {
    const nin = side === -1, c = PAL[side], w = o.p == null ? 0 : Math.sin(o.p * TAU), a = o.a ?? -1, bite = a < 0 ? 0 : Math.sin(Math.min(1, a * 1.3) * Math.PI);
    const fur = nin ? '#a9c6ff' : '#ffb347', fur2 = nin ? '#6b8ae0' : '#ec7a26', soft = nin ? '#f1f7ff' : '#ffe3a3';
    halo(0, -50, 105, nin ? '#74ecff' : '#ff9a2b', .5);
    const foot = (x, s) => at(x + s * 12, -30, -s * .4, () => { P('M-11 -14L11 -14L9 22Q18 24 17 31L-10 31z', fur, fur2, 3.4); L('M4 25L4 30M10 25L10 30', INK, 2); });
    foot(-44, -w); foot(38, w);
    at(bite * 16, 0, -bite * .1, () => {
      if (nin) P(`M-54 -62C-84 -58 -104 ${-76 - w * 5} -104 ${-108 - w * 6}C-88 -96 -74 -98 -62 -92C-50 -86 -46 -72 -50 -58z`, fur, fur2);
      else { L(`M-56 -58C-84 -52 -96 -70 -90 ${-94 - w * 4}`, INK, 13); L(`M-56 -58C-84 -52 -96 -70 -90 ${-94 - w * 4}`, fur, 7); flame(-90, -92 - w * 4, 1.05, -.2); }
      P('M-62 -50C-62 -80 -34 -84 0 -80C34 -84 60 -76 60 -50C60 -26 36 -22 0 -24C-38 -20 -62 -26 -62 -50z', fur, fur2, 3.6, -4, -9);
      if (nin) { L('M-44 -66C-34 -60 -34 -50 -42 -42M-28 -70C-18 -62 -18 -50 -26 -40', '#fff', 5); L('M-44 -66C-34 -60 -34 -50 -42 -42M-28 -70C-18 -62 -18 -50 -26 -40', c.glow, 2.6); }
      else { flame(-46, -76, .7); flame(-30, -78, .55, .2); }
      P('M-24 -84C-10 -76 10 -76 22 -84L26 -58C10 -50 -12 -50 -26 -58z', c.a, c.b, 3); L('M-24 -62C-10 -55 10 -55 25 -62', nin ? c.glow : GOLD, 3);
      at(-2, -66, 0, () => man({ p: null, a: a >= 0 ? .4 : -1, side, helm: cc => { if (nin) hood(cc); else { P('M-20 -58C-40 -62 -38 -80 -30 -86L-44 -96C-34 -98 -28 -98 -22 -96L-26 -116C-14 -112 -8 -106 -4 -102L4 -124C12 -114 14 -108 15 -102L30 -110C30 -98 28 -92 27 -84z', '#ff7a2b', '#d9361f'); headBase(); eyes(3, -66, '#5a1a10'); P('M-26 -73C-10 -81 14 -81 26 -75L26 -84C14 -90 -12 -90 -25 -82z', '#e01f2d', '#9c1220', 2.6); } }, chest: cc => nin && sash(cc), back: ww => nin && scarf(c, w), hold: cc => { hand(30, -46, cc, 'M8 -36L30 -46'); halo(36, -56, 20, cc.glow, .9); P('M30 -70L42 -66L38 -46L26 -50z', '#fff8dc', '#e2cf9a', 2.4); L('M33 -63L37 -62M32 -57L35 -56', '#c22', 2.4); } }), .62);
      foot(-30, w); foot(52, -w);
      // 頭
      at(66, -78, bite * .25, () => {
        if (!nin) for (const [x, y, s, r] of [[-26, 24, 1, -2.2], [-32, 2, 1.1, -1.5], [-26, -18, 1.1, -.8], [-6, -30, 1.1, -.1], [12, -26, .9, .5], [-10, 32, .9, 3.1]]) flame(x, y, s * 1.25, r);
        else { P('M-22 -16L-24 -50L0 -28z', fur, fur2); P('M-4 -24L10 -54L20 -20z', fur, fur2); P('M4 -26L10 -43L15 -22z', '#ff9fc0', 0, 0); P('M-30 -6L-42 6L-30 10L-36 24L-20 22L-10 34L4 20z', soft, fur, 3); }
        P('M-28 0C-28 -30 24 -34 28 -8C44 -6 50 2 46 14C30 24 -4 30 -18 22C-26 18 -28 8 -28 0z', fur, fur2, 3.6);
        P(`M8 6C20 -4 42 -6 46 4C46 ${14 + bite * 3} 26 20 10 20z`, soft, 0, 0); if (bite > .2) { P(`M12 14L44 10L38 ${20 + bite * 16}L18 ${20 + bite * 14}z`, '#8d1530', 0, 3); P('M18 14L23 24L27 13zM34 12L38 22L42 10z', '#fff', 0, 2); } else { L('M14 15C26 20 38 18 45 10', INK, 3); P('M22 17L25 24L29 17z', '#fff', 0, 2); }
        ball(44, 0, 5.5, INK, 0, 1); eyes(-1, -7, nin ? '#1d5fd0' : '#b3261a', 17);
        if (!nin) { ball(-14, -24, 7, fur, fur2, 3); }
        if (nin) { P('M4 -18L9 -26L14 -18L9 -12z', c.glow, 0, 2.4); }
      });
    });
    if (bite > .3) { k.save(); k.globalAlpha = .8 * bite; for (const d of ['M104 -108Q130 -76 116 -34', 'M118 -102Q142 -74 130 -40', 'M92 -112Q116 -78 102 -30']) L(d, nin ? c.glow : '#ff8a2f', 6); k.restore(); }
  }
  // ---- 第三軍：盾騎士、旗手 ----
  function knight(side, o) { swordman(0, o); const a = o.a ?? -1; at(-15 + (a >= 0 ? 6 : 0), -29, -.08, () => { P('M-17 -17Q0 -25 17 -17L15 6Q8 20 0 25Q-9 20 -15 6z', '#3da05b', '#25703f'); P('M0 -14L4 -4L14 -4L6 3L9 13L0 7L-9 13L-6 3L-14 -4L-4 -4z', GOLD, GOLD2, 2.4); }); }
  function flagman(side, o) {
    man({ ...o, side: 0, chest: c => { P('M-17 -44L17 -44L19 -17L-19 -17z', c.c, c.a, 3); L('M-14 -44L16 -18', GOLD, 5); },
      helm: c => { headBase(); eyes(3, -66, INK, 13, false); P('M4 -56Q11 -46 18 -56z', '#8d1530', 0, 2.6); P('M-27 -72C-28 -104 28 -104 28 -74z', c.a, c.b); P('M-31 -76L31 -78L32 -70L-31 -68z', GOLD, GOLD2, 3); P('M-2 -99C-6 -116 4 -122 10 -124C8 -114 12 -106 6 -98z', '#fff', '#cfe6d4', 2.6); },
      hold: (c, w) => { const s = o.a >= 0 ? Math.sin(o.a * TAU) * .28 : w * .08; at(26, -30, .1 + s, () => { P('M-2.500 24L-2.500 -112L2.500 -112L2.500 24z', WOOD, WOOD2, 2.8); ball(0, -114, 5, GOLD, GOLD2, 2.6); P(`M-2 -108C-24 ${-116 - w * 4} -42 ${-98 + w * 4} -66 -108L-58 -84L-68 -60C-44 ${-52 + w * 4} -24 ${-70 - w * 4} -2 -60z`, c.a, c.b); at(-33, -83, 0, () => P('M0 -17L5 -5L17 -5L7 3L11 15L0 8L-11 15L-7 3L-17 -5L-5 -5z', GOLD, GOLD2, 2.4)); }); hand(26, -30, c, 'M8 -36L26 -30'); } });
  }
  function cage(c, x, y, s, side, t, hp, shakeX) {            // 牢籠：前面的欄杆會隨血量變少
    k = c; k.save(); k.translate(x + shakeX, y); k.scale(s, s); k.lineJoin = k.lineCap = 'round';
    halo(0, -48, 85, '#c07bff', .55);
    P('M-50 -92L50 -92L50 0L-50 0z', '#3b2f5c', '#2a2145', 3.6);
    stamp(k, baked('knight0i0', BOX.knight, () => knight(0, {})), BOX.knight, -20, -8 - Math.abs(Math.sin(t * 5)) * 5, .56, .56); stamp(k, baked('flag0jail', BOX.sword, () => swordman(0, {})), BOX.sword, 20, -8 - Math.abs(Math.sin(t * 5 + 1.4)) * 5, -.56, .56);
    [-42, -21, 0, 21, 42].forEach((q, i) => { if ([.75, .35, .5, .2, 0][i] >= hp && i !== 4) { P(`M${q - 4} -90L${q + 4} -90L${q + 3} -68L${q - 1} -74L${q - 4} -66z`, '#aab4cc', '#7580a0', 2.6); return; } P(`M${q - 4} -92L${q + 4} -92L${q + 4} 0L${q - 4} 0z`, '#c5cee2', '#7e89aa', 2.8, 3, 0); });
    P('M-56 -90L-44 -110L44 -110L56 -90z', '#6a4fb0', '#43307c'); P('M-56 -8L56 -8L56 5L-56 5z', '#6a4fb0', '#43307c'); at(0, -100, 0, () => { P('M-7 -4C-9 -20 9 -20 7 -4', '', 0, 4); P('M-11 -5L11 -5L10 13L-10 13z', GOLD, GOLD2, 3); ball(0, 3, 2.6, INK, 0, 0); });
    k.restore();
  }
  function castle(c, x, y, s, side, t, hp, hot) {             // 我方城堡；hp 0~1，越破裂痕越多，0 就變廢墟
    k = c; const p = PAL[side], f = side < 0 ? 1 : -1; k.save(); k.translate(x, y); k.scale(s * f, s); k.lineJoin = k.lineCap = 'round';
    if (hot) halo(0, -70, 120, '#ff3b2b', .75);
    if (hp <= 0) { P('M-58 0L-52 -34L-36 -26L-28 -52L-12 -30L2 -40L12 -18L30 -30L40 -12L58 0z', '#9a93a8', '#6b6480'); P('M-20 0L-14 -14L6 -16L14 0z', '#7d758f', '#5a5370', 3); L('M-34 -48L-46 -88', WOOD, 5); P('M-45 -86L-20 -80L-30 -70L-41 -68z', p.a, p.b, 2.6); k.restore(); return; }
    L('M-24 -128L-24 -176', INK, 7); L('M-24 -128L-24 -176', WOOD, 3); P(`M-24 -176L${14 + Math.sin(t) * 3} -164L-24 -150z`, p.c, p.a, 3);
    P('M-6 -84L50 -84L50 0L-6 0z', '#cfc8dc', '#9d95b4'); P('M-10 -98L2 -98L2 -90L14 -90L14 -98L26 -98L26 -90L38 -90L38 -98L54 -98L54 -80L-10 -80z', p.a, p.b);
    P('M-54 -112L4 -112L4 0L-54 0z', '#e3deec', '#aea6c4'); P('M-60 -128L-48 -128L-48 -119L-36 -119L-36 -128L-14 -128L-14 -119L-2 -119L-2 -128L10 -128L10 -106L-60 -106z', p.a, p.b);
    P('M12 0L12 -34Q26 -52 40 -34L40 0z', WOOD, WOOD2, 3.2); L('M26 -42L26 0', WOOD2, 2.6);
    k.save(); k.translate(-25, -58); k.scale(f, 1); k.fillStyle = p.b; k.font = '34px Huninn,"Noto Sans TC",sans-serif'; k.textAlign = 'center'; k.fillText(side < 0 ? '忍' : '火', 0, 0); k.restore();
    L('M-44 -30L-32 -30M-20 -18L-8 -18M-46 -10L-34 -10', '#8f87a8', 2.6);
    if (hp < .7) L('M-52 -96L-40 -84L-46 -74L-34 -62', INK, 3); if (hp < .4) { L('M50 -66L36 -58L42 -46L28 -40M0 -44L-14 -36L-8 -26', INK, 3); flame(30, -84, 1.1); }
    k.restore();
  }
  function bomb(c, x, y, s, rot, t) {
    k = c; k.save(); k.translate(x, y); k.scale(s, s); k.lineJoin = k.lineCap = 'round'; halo(0, -22, 52, '#ff7a2b', .7);
    at(0, -22, rot, () => { ball(0, 0, 22, '#3c3a55', '#201d36', 3.6); L('M-12 -9Q-8 -15 -1 -16', '#8d8ab0', 4); P('M-7 -28L7 -28L7 -20L-7 -20z', '#8d8ab0', '#5d5a80', 3); L('M0 -28Q4 -38 13 -36', '#e9c48a', 4); flame(14, -36, .75 + Math.sin(t * 20) * .1); L('M-10 0L-3 3M10 0L3 3', '#ff5a3c', 4); L('M-6 11Q0 6 6 11', '#ff5a3c', 3); }); k.restore();
  }
  // 小王兵：跟大王一樣方頭紅頭帶，拿斧頭來砍農田
  function imp(side, o) {
    const w = o.p == null ? 0 : Math.sin(o.p * TAU), a = o.a == null ? -.5 : -1.3 + o.a * 2.2;
    leg(-9 - w * 9, Math.max(0, w) * -5, w * .35, '#38246e', '#241650'); leg(9 + w * 9, Math.max(0, -w) * -5, -w * .35, '#38246e', '#241650');
    P('M-17 -42L17 -42L19 -15L-19 -15z', '#8a5bd0', '#5b3f9e'); P('M-18 -24L18 -24L19 -17L-19 -17z', GOLD, GOLD2, 2.6);
    P('M-24 -84L-34 -102L-14 -90z', '#fff1c4', '#d9b877', 3); P('M22 -86L32 -102L12 -90z', '#fff1c4', '#d9b877', 3);
    P('M-27 -90L27 -90L25 -42L-25 -42z', '#c79bf0', '#9a68cf'); P('M-28 -80L28 -80L28 -69L-28 -69z', '#e01f2d', '#9c1220', 3);
    eyes(2, -59, '#8a1020', 14); P('M-2 -49L20 -49L17 -44L1 -44z', '#fff', 0, 2.6);
    at(24, -30, a, () => { P('M-2.500 12L-2.500 -40L2.500 -40L2.500 12z', WOOD, WOOD2, 2.8); P('M0 -44C10 -50 20 -46 24 -38C22 -28 12 -22 0 -26z', '#dfe5f2', '#97a4c2', 3); ball(0, 0, 6.5, '#c79bf0', '#9a68cf', 3); });
  }
  const DRAW = { imp, knight, flag: flagman, sword: swordman, spear: spearman, bow: wagon, beast };
  const NAME = { '-1': { sword: '忍者', spear: '槍忍', bow: '連弩車', beast: '靈狼' }, 1: { sword: '炎武士', spear: '槍將', bow: '火弩車', beast: '炎獅' }, 0: { knight: '盾騎士', flag: '旗手' } };
  // 畫一次就存起來，手機上同時幾十個角色也不會卡
  const BOX = { imp: [-52, -110, 130, 124], knight: [-78, -136, 214, 152], flag: [-78, -160, 160, 176], sword: [-78, -136, 214, 152], spear: [-80, -136, 212, 152], bow: [-112, -128, 214, 144], beast: [-128, -186, 284, 208], farm: [-64, -92, 128, 98], shot: [-50, -32, 106, 64] };
  let cache = {}, res = 1;
  function baked(id, box, paint) {
    if (cache[id]) return cache[id];
    const cv = document.createElement('canvas'); cv.width = Math.ceil(box[2] * res); cv.height = Math.ceil(box[3] * res);
    k = cv.getContext('2d'); k.scale(res, res); k.translate(-box[0], -box[1]); k.lineJoin = k.lineCap = 'round'; paint();
    return cache[id] = cv;
  }
  function stamp(c, im, box, x, y, sx, sy, rot) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(sx, sy); c.drawImage(im, box[0], box[1], box[2], box[3]); c.restore(); }
  function setRes(r) { r = Math.min(2.4, Math.max(.4, r)); if (Math.abs(r - res) > .02) { res = r; cache = {}; } }
  function unit(c, type, side, key, x, y, s, dir, rot = 0) {
    const n = +key.slice(1), im = baked(type + side + key, BOX[type], () => DRAW[type](side, key[0] === 'w' ? { p: n / 8 } : key[0] === 'a' ? { a: n / 5 } : {}));
    stamp(c, im, BOX[type], x, y, s * dir, s, rot);
  }
  function icon(cv, type, side) {                             // 卡片上的圖，永遠朝大王
    const box = { knight: [-60, -122, 126, 126], flag: [-58, -152, 112, 156], sword: [-62, -124, 132, 128], spear: [-58, -128, 160, 132], bow: [-86, -118, 180, 122], beast: [-108, -150, 236, 156] }[type], z = 260 / box[2];
    cv.width = 260; cv.height = box[3] * z; k = cv.getContext('2d'); if (side === 1) { k.translate(260, 0); k.scale(-1, 1); } k.scale(z, z); k.translate(-box[0], -box[1]); k.lineJoin = k.lineCap = 'round'; DRAW[type](side, {});
  }

  // ---- 大王：方頭、紅頭帶、笑臉照原圖，加上皇冠、鎧甲、披風 ----
  function king(c, x, y, s, o) {
    k = c; k.save(); k.translate(x, y); k.rotate(o.tilt || 0); k.scale(s * o.face, s); k.lineJoin = k.lineCap = 'round';
    const b = o.bob || 0, [A, A2, A3] = [['#5b3f9e', '#38246e', '#8a6bd6'], ['#3d4668', '#252b47', '#7a88b8'], ['#8a2648', '#54142c', '#c95878']][o.lv || 0], w = o.wave || 0, lw = 5;
    if (o.mad && !o.dead) halo(0, -150, 210, '#ff3b2b', .45);
    P(`M-34 ${-204 + b}C-70 -150 -78 -70 ${-92 + w * 8} -14L${-62 + w * 5} -22L-44 -6L-20 -20L10 -8L30 ${-200 + b}z`, '#c2203a', '#7d1030', lw, -12, 0);
    for (const [x0, r] of [[-22, .05], [22, -.05]]) at(x0, -88, r, () => { P('M-17 0L17 0L15 52L-15 52z', A2, '#241650', lw); P('M-19 44L19 44L21 84Q34 86 34 90L-19 90z', A, A2, lw, -8, 0); P('M-19 44L19 44L19 54L-19 54z', GOLD, GOLD2, 4); });
    k.translate(0, b);
    at(-42, -186, .1, () => { P('M-6 -10L14 -4L4 44L-14 44z', A2, 0, lw); P('M-40 -12Q-16 -26 10 -12L8 40Q-6 64 -16 72Q-30 62 -38 40z', '#c2203a', '#7d1030', lw, -8, -4); P('M-31 -5Q-16 -14 2 -5L0 36Q-10 52 -16 57Q-26 50 -30 36z', GOLD, GOLD2, 3.5, -6, -4); k.fillStyle = '#7d1030'; k.font = '36px Huninn,"Noto Sans TC",sans-serif'; k.textAlign = 'center'; k.save(); k.scale(o.face, 1); k.fillText('王', -15 * o.face, 33); k.restore(); });
    P('M-44 -206L44 -206L37 -84L-37 -84z', A, A2, lw, -12, -4); P('M-28 -198L30 -198L20 -140L1 -124L-18 -140z', A3, A, 4, -8, 0); ball(1, -166, 11, o.mad ? '#ff4a2b' : '#ffe05a', o.mad ? '#a01020' : GOLD2, 4);
    P('M-39 -104L39 -104L37 -84L-37 -84z', GOLD, GOLD2, lw); P('M-9 -108L11 -108L11 -80L-9 -80z', '#fff1b0', GOLD2, 4);
    if (o.back) P(`M-46 -206L46 -206L58 -120L${66 + w * 6} -22L20 -34L0 -20L-22 -34L${-66 + w * 6} -22L-58 -120z`, '#c2203a', '#7d1030', lw, -12, 0);
    P('M-66 -200Q-52 -224 -26 -210L-28 -180L-62 -176z', A3, A2, lw); P('M-60 -212L-72 -234L-44 -218z', GOLD, GOLD2, 4);
    P('M-37 -286L39 -286L37 -208L-35 -208z', o.back ? '#6b3f2a' : '#ffd9b3', o.back ? '#48271a' : '#efa878', lw, -8, 0);
    P('M-39 -276L41 -276L41 -260L-39 -260z', '#e01f2d', '#9c1220', 4); P(`M-39 -272L-60 ${-280 + w * 6}L-56 -266L-64 ${-256 + w * 6}L-39 -262z`, '#e01f2d', '#9c1220', 4);
    P('M-40 -284L-46 -322L-22 -304L2 -334L24 -304L48 -322L42 -284z', GOLD, GOLD2, lw, -7, -4); ball(2, -297, 6, '#e01f2d', '#9c1220', 3); ball(-24, -295, 4.5, '#57d5ff', 0, 3); ball(27, -295, 4.5, '#57d5ff', 0, 3); ball(2, -334, 5.5, '#ffe98a', 0, 3.5); ball(-46, -323, 4.5, '#ffe98a', 0, 3.5); ball(48, -323, 4.5, '#ffe98a', 0, 3.5);
    if (o.back) L('M-20 -250L-20 -216M0 -252L0 -214M20 -250L20 -216', '#48271a', 5);
    else if (o.dead) { for (const e of [4, 26]) L(`M${e - 6} -249L${e + 6} -236M${e + 6} -249L${e - 6} -236`, INK, 5); ball(15, -221, 5, '#8d1530', 0, 4); }
    else {
      for (const e of [4, 26]) { k.fillStyle = '#fff'; k.beginPath(); k.ellipse(e, -242, 7, 10, 0, 0, TAU); k.fill(); k.fillStyle = o.mad ? '#d3121f' : INK; k.beginPath(); k.ellipse(e + 2, -241, 5, 8, 0, 0, TAU); k.fill(); k.fillStyle = '#fff'; k.beginPath(); k.arc(e + 4, -245, 2.2, 0, TAU); k.fill(); }
      L(o.mad ? 'M-8 -259L10 -251M38 -259L21 -251' : 'M-5 -257L9 -256M36 -257L22 -256', INK, 5);
      if (o.mad) P('M0 -227L30 -227L27 -214L3 -214z', '#fff', 0, 4), L('M10 -227L10 -214M20 -227L20 -214', INK, 3); else { P('M-2 -229Q15 -224 32 -230Q28 -211 14 -211Q1 -212 -2 -229z', '#8d1530', 0, 4); P('M3 -227Q15 -223 27 -227L25 -222Q15 -219 5 -222z', '#fff', 0, 0); }
      L('M-14 -232L-9 -232', '#f58f74', 7);
    }
    k.translate(40, -190); k.rotate(o.arm);
    P('M-8 -13L46 -11L46 11L-8 13z', A, A2, lw); P('M34 -14L52 -14L52 14L34 14z', GOLD, GOLD2, 4);
    k.save(); k.translate(62, 0);
    if (o.hot) halo(0, -100, 95, '#ff4a2b', .8);
    P('M-6 30L-6 -14L6 -14L6 30z', '#6b3a20', '#40200f', 4); ball(0, 34, 8, GOLD, GOLD2, 4);
    P('M-15 -24L-17 -128L1 -172L19 -128L15 -24z', o.hot ? '#ff9a72' : '#e6ecfa', o.hot ? '#e2352b' : '#9aa9d0', lw, 9, 0); L('M1 -36L1 -138', o.hot ? '#fff0b8' : '#fff', 5);
    P('M-36 -20Q-30 -34 -14 -29L14 -29Q30 -34 36 -20L14 -14L-14 -14z', GOLD, GOLD2, 4.5); ball(0, -22, 6, '#e01f2d', 0, 3); k.restore();
    ball(62, 0, 14, A3, A2, lw);
    P('M-26 -18Q-8 -38 18 -20L14 8L-20 14z', A3, A2, lw); P('M-6 -28L2 -50L14 -24z', GOLD, GOLD2, 4);
    k.restore();
  }
  // 掛掉的樣子：照原圖的長長靈魂和驚訝的嘴
  function ghost(c, x, y, h, rot) {
    k = c; k.save(); k.translate(x, y); k.rotate(rot); k.scale(h / 200, h / 200); k.lineJoin = k.lineCap = 'round'; halo(20, -110, 130, '#bff4ff', .9); k.globalAlpha = .93;
    P('M0 0C-22 -30 -26 -80 -10 -124C4 -168 34 -196 66 -196C94 -194 90 -168 74 -146C46 -106 24 -60 0 0z', '#f2fdff', '#a9dcf2', 4.5, -12, -2);
    L('M34 -164L38 -148M54 -170L57 -154', INK, 6); P('M34 -132C44 -142 52 -130 44 -114C36 -100 26 -110 34 -132z', '#46527e', 0, 4);
    at(52, -196, .5, () => { P('M-24 2L-28 -24L-12 -12L0 -30L12 -12L28 -24L24 2z', GOLD, GOLD2, 4); }); k.restore();
  }
  function banner(c, x, y, s, side, t) {                      // 軍旗
    const p = PAL[side], f = side < 0 ? 1 : -1; k = c; k.save(); k.translate(x, y); k.scale(s, s); k.lineJoin = k.lineCap = 'round';
    P('M-3 0L-3 -196L3 -196L3 0z', WOOD, WOOD2, 3.4); ball(0, -200, 7, GOLD, GOLD2, 3.4);
    const w = Math.sin(t) * 5, d = `M${2 * f} -190C${28 * f} ${-196 + w} ${50 * f} ${-182 - w} ${78 * f} ${-190 + w}L${72 * f} ${-150 + w}L${80 * f} ${-112 - w}C${50 * f} ${-106 + w} ${28 * f} ${-118 - w} ${2 * f} -110z`;
    const q = new Path2D(d), g = k.createLinearGradient(0, 0, 80 * f, 0); g.addColorStop(0, p.b); g.addColorStop(.4, p.a); g.addColorStop(.7, p.b); g.addColorStop(1, p.a); k.fillStyle = g; k.fill(q); k.strokeStyle = INK; k.lineWidth = 3.4; k.stroke(q);
    k.fillStyle = '#fff'; k.font = '52px Huninn,"Noto Sans TC",sans-serif'; k.textAlign = 'center'; k.fillText(side < 0 ? '忍' : '火', 38 * f, -131 + w * .4); k.restore();
  }
  function farm(c, x, y, s, t, i) {                           // 農田和揮鋤頭的農夫（12 格動畫）
    const n = ((t * 3 + i * 1.7) / TAU * 12 | 0) % 12; stamp(c, baked('farm' + n, BOX.farm, () => paintFarm(n / 12 * TAU)), BOX.farm, x, y, s, s);
  }
  function paintFarm(t) {
    k.save();
    P('M-56 0L-44 -34L48 -34L58 0z', '#9a5b30', '#6f3b1c', 3.4, 0, -9);
    for (const [ry, n, z] of [[-26, 5, .8], [-14, 5, .95], [-3, 6, 1.1]]) for (let j = 0; j < n; j++) at(-42 * z + j * (84 * z / (n - 1)), ry, Math.sin(t + j + ry) * .09, () => { P('M0 0C-9 -3 -11 -11 -9 -15C-3 -13 0 -7 0 0C1 -8 4 -14 10 -16C12 -9 8 -2 0 0z', '#58c04e', 0, 2); P('M-2 -8C-5 -14 -2 -20 0 -22C3 -19 5 -14 2 -8z', '#ffd84a', 0, 2); }, z);
    const hoe = Math.sin(t);
    at(-6, -16, 0, () => { leg(-7, 0, 0, '#6b7fb5', '#4a5b8c'); leg(8, 0, 0, '#6b7fb5', '#4a5b8c'); P('M-15 -43Q0 -50 15 -43L17 -17Q0 -11 -17 -17z', '#fff3d6', '#dcc296'); L('M-8 -44L-8 -18M8 -44L8 -18', '#4a5b8c', 5); headBase(); k.fillStyle = INK; for (const e of [4, 16]) { k.beginPath(); k.ellipse(e, -65, 2.8, 4.4, 0, 0, TAU); k.fill(); } L('M5 -55Q10 -50 16 -55', INK, 2.6); P('M-44 -74C-20 -84 -18 -104 2 -104C22 -104 22 -84 46 -76C24 -68 -20 -66 -44 -74z', '#f5cf73', '#d29a3a'); L('M-19 -82C-4 -78 12 -78 23 -83', '#d93030', 5); at(20, -32, .7 + hoe * .6, () => { P('M-2.500 14L-2.500 -44L2.500 -44L2.500 14z', WOOD, WOOD2, 2.8); P('M-3 -46L20 -42L18 -34L-3 -38z', '#c8d3e2', '#8b9ab3', 2.8); }); ball(20, -32, 6.5, SKIN, SKIN2, 3); }, .72);
    k.restore();
  }
  function shot(c, x, y, s, side, dir) { stamp(c, baked('shot' + side, BOX.shot, () => { if (side === 1) halo(24, 0, 26, '#ff9a2b', .8); arrow(side); }), BOX.shot, x, y, s * dir, s); }

  // ---- 背景：晚霞、遠山、王城、戰場 ----
  function scene(c, W, H, S, level = 0) {                     // 0 白天、1 黃昏、2 清晨的田野
    const lv = level === 1, field = level === 2;
    k = c; k.lineJoin = k.lineCap = 'round'; const y = H * .6; let sd = 9; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const grad = (a, b, ...cs) => { const g = k.createLinearGradient(0, a, 0, b); cs.forEach((q, i) => g.addColorStop(i / (cs.length - 1), q)); return g; };
    k.fillStyle = grad(0, y, ...(lv ? ['#3a3f93', '#b7609f', '#ffb27a'] : field ? ['#4fb3e0', '#a8e3e6', '#fff3b8'] : ['#2f8fc4', '#7fd0dc', '#ffe9b0'])); k.fillRect(0, 0, W, H);
    halo(W * .82, H * .3, 150 * S, '#fff4c2', .9); k.fillStyle = '#fffbe3'; k.beginPath(); k.arc(W * .82, H * .3, 28 * S, 0, TAU); k.fill();
    const cloud = (x, cy, s) => { for (const [col, d] of (lv ? [['#8d5a9e', 4], ['#f3a6b0', 0]] : [['#cfeaf0', 4], ['#ffffff', 0]])) { k.fillStyle = col; k.beginPath(); for (const [a, b, r] of [[-34, 0, 14], [-14, -9, 20], [12, -6, 17], [34, 1, 12]]) { k.moveTo(x + a * s, cy + (b + d) * s); k.arc(x + a * s, cy + (b + d) * s, r * s, 0, TAU); } k.fill(); } };
    cloud(W * .2, H * .27, S); cloud(W * .64, H * .17, S * .7); cloud(W * .97, H * .42, S * .8);
    const ridge = (base, amp, step, f) => { k.fillStyle = f; k.beginPath(); k.moveTo(0, H); let up = false; for (let x = -step; x <= W + step; x += step) { up = !up; k.lineTo(x, base - (up ? amp * (.6 + rnd() * .5) : amp * .1 * rnd())); } k.lineTo(W, H); k.fill(); };
    ridge(y, 105 * S, 62 * S, lv ? grad(y - 110 * S, y, '#7a5fa8', '#d98aa0') : grad(y - 110 * S, y, '#86b9d6', '#bfe0dc')); ridge(y + 4 * S, 58 * S, 44 * S, lv ? grad(y - 60 * S, y, '#54468f', '#96659c') : grad(y - 60 * S, y, '#5f9fb8', '#93cbc0'));
    k.save(); k.translate(W / 2, y + 6 * S); k.scale(S * 1.15, S * 1.15);           // 王城在大王背後
    for (const [x, w, h] of [[-122, 34, 92], [88, 34, 92], [-76, 40, 132], [38, 40, 132]]) { k.fillStyle = grad(-h, 0, ...(lv ? ['#4b3f7d', '#75609c'] : ['#8d86bd', '#b9b4d6'])); k.fillRect(x, -h, w, h); k.fillStyle = lv ? '#33295f' : '#6d64a5'; k.beginPath(); k.moveTo(x - 6, -h); k.lineTo(x + w / 2, -h - 38); k.lineTo(x + w + 6, -h); k.fill(); k.fillStyle = '#ffe08a'; k.fillRect(x + w / 2 - 4, -h + 20, 8, 14); k.fillStyle = '#c2405a'; k.beginPath(); k.moveTo(x + w / 2, -h - 54); k.lineTo(x + w / 2 + 18, -h - 48); k.lineTo(x + w / 2, -h - 42); k.fill(); }
    k.fillStyle = lv ? '#5e4f8c' : '#a59fcb'; k.fillRect(-124, -58, 248, 58); for (let x = -124; x < 120; x += 20) k.fillRect(x, -67, 11, 10); k.restore();
    k.fillStyle = lv ? '#5a8f6d' : field ? '#4fae5e' : '#6dbb7a'; k.beginPath(); k.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) k.lineTo(x, y + 2 * S - 9 * S * Math.sin(x / W * 9 + 1)); k.lineTo(W, H); k.fill();
    k.fillStyle = grad(y, H, ...(lv ? ['#eab072', '#cf8248'] : field ? ['#b9d96a', '#86b84a'] : ['#f3cd77', '#e8a94c'])); k.beginPath(); k.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) k.lineTo(x, y + 20 * S - 5 * S * Math.sin(x / W * 14)); k.lineTo(W, H); k.fill();
    k.fillStyle = field ? '#6d9c3a55' : '#d9953d66'; for (let i = 0; i < 26; i++) { const q = rnd(); k.beginPath(); k.ellipse(rnd() * W, y + (28 + q * 200) * S, (14 + rnd() * 34) * S * (.6 + q), 3.4 * S * (.6 + q), 0, 0, TAU); k.fill(); }
    k.strokeStyle = '#4d9a55'; for (let i = 0; i < W * H / 9000; i++) { const q = rnd(), x = rnd() * W, gy = y + (22 + q * q * 210) * S; k.lineWidth = 2.4 * S; k.beginPath(); for (const a of [-5, 0, 5]) { k.moveTo(x, gy); k.quadraticCurveTo(x + a * .4 * S, gy - 6 * S, x + a * S, gy - (9 + q * 5) * S); } k.stroke(); }
    for (let i = 0; i < 9; i++) { const q = rnd(); at(rnd() * W, y + (30 + q * 170) * S, 0, () => P('M-14 0C-14 -10 -6 -15 2 -14C10 -13 15 -7 15 0z', '#c9b8a4', '#9a8573', 2.4), S * (.4 + q * .5)); }
  }
  return { castle, bomb, cage, PAL, NAME, INK, unit, icon, setRes, king, ghost, banner, farm, shot, scene, halo: (c, ...a) => { k = c; halo(...a); }, flame: (c, ...a) => { k = c; flame(...a); } };
})();
