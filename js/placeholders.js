// 임시 그림. assets 폴더에 같은 이름의 그림을 넣으면 자동으로 그 그림이 대신 쓰인다.
const Placeholder = (() => {
  const INK = '#4a463e';
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" x2="1" y2=".5"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const DEFS = '<defs>' + grad('sa', '#f1ecdf', '#c3bba8') + grad('sb', '#d3ccbb', '#a39b88') + grad('na', '#cdd6e4', '#8796b0') + grad('nb', '#a5b2c8', '#6c7c98') +
    grad('rf', '#7b868a', '#4d585e') + grad('rn', '#566582', '#2f3b55') + '</defs>';
  const wrap = (w, h, body, extra = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" ${extra}>${DEFS}` +
    `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;
  const p = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const c = (x, y, r, fill = 'none', more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const e = (x, y, rx, ry, fill = 'none', more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  const r = (x, y, w, h, fill = 'none', rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
  const dot = (x, y, s = 3.5) => c(x, y, s, INK, 'stroke="none"');
  const NS = 'stroke="none"';

  const PAL = {
    animal_friends:    { sky: '#bfe6f2', far: '#9bcf9a', ground: '#7dbb6c', ground2: '#68a658', stone: 'url(#sa)', stone2: 'url(#sb)' },
    colorful_festival: { sky: '#ffe2a8', far: '#f2b98a', ground: '#93c47a', ground2: '#7bb063', stone: 'url(#sa)', stone2: 'url(#sb)' },
    moonlight:         { sky: '#24345f', far: '#31497a', ground: '#3d5f70', ground2: '#335263', stone: 'url(#na)', stone2: 'url(#nb)' }
  };

  // ---- 오층탑 ----
  const FLOORS = [null,
    { w: 300, h: 120 }, { w: 270, h: 74 }, { w: 240, h: 68 }, { w: 210, h: 62 }, { w: 185, h: 78 }];
  function floorBody(n, pal) {
    const { w, h } = FLOORS[n], top = n === 5 ? 18 : 0, roofH = 30, bodyTop = top + roofH;
    const inset = w * 0.17;
    let s = r(inset, bodyTop, w - inset * 2, h - bodyTop - 2, pal.stone);
    s += r(inset, bodyTop, w * 0.07, h - bodyTop - 2, pal.stone2) + r(w - inset - w * 0.07, bodyTop, w * 0.07, h - bodyTop - 2, pal.stone2);
    if (n === 1) s += r(w / 2 - 26, bodyTop + 16, 52, h - bodyTop - 18, pal.stone2);
    s += p(`M4 ${top + 13} Q${w * 0.12} ${top + 18} ${w * 0.22} ${top + 2} H${w * 0.78} Q${w * 0.88} ${top + 18} ${w - 4} ${top + 13} L${w - 9} ${top + 26} Q${w / 2} ${top + 33} 9 ${top + 26} Z`, pal.stone);
    if (n === 5) s += r(w / 2 - 20, 2, 40, 18, pal.stone2);
    return s;
  }
  const baseBody = pal => r(22, 2, 276, 16, pal.stone) + r(36, 18, 248, 30, pal.stone2) + r(4, 48, 312, 20, pal.stone);
  // 가운데 x, 바닥 y, 전체 높이로 탑 한 채
  function tower(cx, bottom, height, pal) {
    const k = height / 472; let y = bottom / k, s = '';
    const put = (w, h, body) => { y -= h; s += `<g transform="translate(${cx / k - w / 2} ${y})">${body}</g>`; };
    put(320, 70, baseBody(pal));
    for (let n = 1; n <= 5; n++) put(FLOORS[n].w, FLOORS[n].h, floorBody(n, pal));
    return `<g transform="scale(${k})">${s}</g>`;
  }
  const tree = (x, y, k, leaf) => `<g transform="translate(${x} ${y}) scale(${k})">` + r(-7, -40, 14, 40, '#8a6a4c') + p('M0 -150 Q60 -130 44 -80 Q70 -40 0 -38 Q-70 -40 -44 -80 Q-60 -130 0 -150Z', leaf) + '</g>';
  function backdrop(w, h, hor, pal, night) {
    let s = r(-5, -5, w + 10, h + 10, pal.sky, 0, NS);
    s += p(`M-10 ${hor + 20} Q${w * .2} ${hor - h * .16} ${w * .42} ${hor} Q${w * .7} ${hor - h * .2} ${w + 10} ${hor} V${h} H-10Z`, pal.far, NS);
    s += r(-5, hor, w + 10, h - hor + 10, pal.ground, 0, NS);
    s += p(`M-10 ${h * .84} Q${w / 2} ${h * .74} ${w + 10} ${h * .86} V${h + 10} H-10Z`, pal.ground2, NS);
    if (night) for (let i = 0; i < 22; i++) s += c((i * 379) % w, (i * 97) % (hor * .8), 2.4, '#f7edc4', NS);
    return s;
  }
  const bunting = (w, y) => {
    let s = p(`M0 ${y} Q${w / 2} ${y + 60} ${w} ${y}`);
    const col = ['#d8492f', '#f4b82c', '#2a66b0', '#1f8a66'];
    for (let i = 1; i < 16; i++) { const t = i / 16, x = w * t, yy = y + 120 * t * (1 - t); s += p(`M${x - 17} ${yy} h34 l-17 34Z`, col[i % 4], 'stroke-width="3"'); }
    return s;
  };
  function themeBg(theme) { // 놀이판 뒤 배경: 가운데가 비어 있어야 하므로 탑은 옆에 둔다
    const pal = PAL[theme], w = 1920, h = 1080;
    let s = backdrop(w, h, 300, pal, theme === 'moonlight');
    if (theme === 'moonlight') s += c(1560, 130, 80, '#fbeeb4', NS);
    s += tree(60, 400, 1.4, theme === 'moonlight' ? '#2c5a58' : '#4f9a58') + tree(1850, 420, 1.6, theme === 'moonlight' ? '#2c5a58' : '#4f9a58');
    s += tower(210, 430, 330, pal);
    if (theme === 'colorful_festival') s += bunting(w, 30);
    return wrap(w, h, s, 'preserveAspectRatio="xMidYMid slice"');
  }
  function startBg() {
    const pal = PAL.animal_friends, w = 1920, h = 1080;
    return wrap(w, h, backdrop(w, h, 660, pal) + tree(1010, 730, 1.7, '#4f9a58') + tree(1810, 750, 2.4, '#4f9a58') +
      tree(120, 720, 1.5, '#5aa863') + tower(1420, 930, 780, pal), 'preserveAspectRatio="xMidYMid slice"');
  }
  function spotBase(theme, n) {
    const pal = PAL[theme], cx = [300, 180, 420][n - 1];
    return wrap(600, 600, backdrop(600, 600, 262, pal, false) + tower(cx, 462, 372, pal));
  }

  // ---- 쥐 ----
  function mouse(theme, caught) {
    const body = { animal_friends: '#b9a08c', colorful_festival: '#c7b3d6', moonlight: '#fdf3cf' }[theme];
    const ear = { animal_friends: '#f0bdb4', colorful_festival: '#f5c6d6', moonlight: '#ffd98a' }[theme];
    let s = e(68, 190, 22, 8, ear) + e(132, 190, 22, 8, ear) + p('M34 150 V112 Q34 52 100 52 Q166 52 166 112 V150 Q166 192 100 192 Q34 192 34 150Z', body);
    s += c(46, 58, 29, body) + c(154, 58, 29, body) + c(46, 58, 15, ear, NS) + c(154, 58, 15, ear, NS);
    s += e(100, 162, 36, 27, '#fff8ea', NS);
    if (caught) s += p('M62 88 l20 18 M82 88 l-20 18 M118 88 l20 18 M138 88 l-20 18', 'none', 'stroke-width="6"') + e(100, 136, 10, 8, '#7d3b3b');
    else s += c(72, 98, 8, INK, NS) + c(128, 98, 8, INK, NS) + p('M86 130 Q100 144 114 130');
    s += e(100, 118, 9, 6, '#e07a78') + p('M58 118 H30 M60 127 L34 136 M142 118 H170 M140 127 L166 136', 'none', 'stroke-width="3"');
    if (theme === 'colorful_festival') s += p('M100 4 L130 58 Q100 70 70 58Z', '#d8492f') + p('M85 33 L121 41 M77 48 L128 56', 'none', 'stroke="#f4b82c" stroke-width="6"') + c(100, 6, 7, '#f4b82c');
    return wrap(200, 200, s);
  }
// 정림사지 전각(800×420): 좌우 두 칸씩 문이 열려 있고, 가운데 앞에는 탑이 선다
  function hall(theme) {
    const n = theme === 'moonlight';
    const roof = n ? 'url(#rn)' : 'url(#rf)', wood = n ? '#7d5560' : '#b0654a', beam = n ? '#4b7f86' : '#5f9a86', wall = n ? '#8d93a8' : '#f0e4c8';
    const stone = n ? 'url(#na)' : 'url(#sa)', stone2 = n ? 'url(#nb)' : 'url(#sb)';
    let s = r(20, 360, 760, 58, stone) + r(8, 345, 784, 18, stone2) + p('M120 363 V418 M250 363 V418 M550 363 V418 M680 363 V418', 'none', 'stroke-width="1.5"');
    s += r(62, 178, 676, 167, wall);
    const cols = [62, 172, 282, 400, 518, 628, 738];
    [172, 282, 628, 738].forEach(x => { s += r(x - 103, 212, 96, 126, n ? '#1b2338' : '#42362d', 0, 'stroke-width="2"'); });
    [[289, 104], [407, 104]].forEach(([x, w]) => { // 가운데 닫힌 살문
      s += r(x, 212, w, 126, wood);
      for (let a = 1; a < 6; a++) s += p(`M${x + a * w / 6} 220 V310`, 'none', 'stroke-width="1.6"');
      for (let b = 0; b < 4; b++) s += p(`M${x + 6} ${226 + b * 24} H${x + w - 6}`, 'none', 'stroke-width="1.6"');
    });
    s += r(56, 190, 688, 18, beam);
    cols.forEach(x => { s += r(x - 7, 186, 14, 160, wood) + p(`M${x - 17} 190 H${x + 17} L${x + 9} 206 H${x - 9}Z`, beam); });
    s += p('M62 168 H738 L724 190 H76Z', n ? '#3d3347' : '#7c4a39');
    s += p('M152 22 Q400 34 648 22 Q690 130 798 150 L786 176 Q400 204 14 176 L2 150 Q110 130 152 22Z', roof);
    for (let i = 1; i < 26; i++) { // 기왓골
      const t = i / 26, x0 = 152 + 496 * t, x1 = 8 + 784 * t, bend = x0 + (x1 - x0) * .3, y = 158 + 30 * Math.sin(Math.PI * t);
      s += p(`M${x0} 30 Q${bend} 120 ${x1} ${y}`, 'none', 'stroke-width="1.5" opacity=".55"');
    }
    s += p('M8 162 Q400 190 792 162', 'none', `stroke="${n ? '#8ea0c4' : '#c9cdc6'}" stroke-width="5"`);
    s += p('M140 10 Q400 26 660 10 L664 24 Q400 42 136 24Z', roof) + p('M136 26 Q128 4 142 -2 L156 14 M664 26 Q672 4 658 -2 L644 14', roof);
    if (theme === 'colorful_festival') s += [[117, '#e8a13c'], [227, '#d9705c'], [573, '#5f9a86'], [683, '#e8a13c']].map(([x, k]) => c(x, 224, 12, k) + p(`M${x} 206 V212 M${x} 236 V244`)).join('');
    if (n) s += [117, 227, 573, 683].map(x => c(x, 222, 9, '#ffd98a')).join('');
    return wrap(800, 420, s);
  }

  // ---- 안내 친구 ----
  function guide(theme) {
    let s;
    if (theme === 'animal_friends') s = p('M52 88 L44 22 L92 60Z M148 88 L156 22 L108 60Z', '#f2a65a') + p('M50 232 Q44 150 100 146 Q156 150 150 232Z', '#f2a65a') + c(100, 102, 56, '#f2a65a') + e(100, 122, 26, 18, '#fff4e0', NS);
    else if (theme === 'colorful_festival') s = p('M50 232 Q44 150 100 146 Q156 150 150 232Z', '#2a66b0') + c(100, 102, 54, '#f7d6b4') + p('M40 86 Q100 22 160 86 Q100 66 40 86Z', '#d8492f') + c(100, 46, 10, '#f4b82c');
    else s = p('M74 70 Q56 -4 80 6 Q98 18 94 62Z M126 70 Q144 -4 120 6 Q102 18 106 62Z', '#f3f0ff') + p('M50 232 Q44 150 100 146 Q156 150 150 232Z', '#f3f0ff') + c(100, 104, 52, '#f3f0ff');
    s += c(80, 100, 6, INK, NS) + c(120, 100, 6, INK, NS) + p('M86 122 Q100 136 114 122');
    return wrap(200, 240, s);
  }
  function towerDeco(theme) {
    const g = { animal_friends: () => pawAt(60, 150) + pawAt(130, 105) + pawAt(205, 150) + pawAt(270, 100),
      colorful_festival: () => prop.flag(0, 10, 20, 1.7) + prop.flowerpot(0, 175, 70, 1.2),
      moonlight: () => prop.lamp(0, 5, 20, 1.7) + prop.lotus(0, 180, 80, 1.1) }[theme];
    return wrap(320, 200, g());
  }
  const pawAt = (x, y) => `<g transform="translate(${x - 30} ${y - 30}) scale(.6)">${draw.paw[0]}</g>`;

  // ---- 틀린그림찾기 소품: [원래 모양, 바뀐 모양]. 색이 아니라 모양이 다르다 ----
  const petals = (n, rad, pr, fill, cx = 50, cy = 50) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2 - Math.PI / 2; return c(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, pr, fill);
  }).join('');
  const star = (n, R, q, fill) => p('M' + Array.from({ length: n * 2 }, (_, i) => {
    const a = i / n * Math.PI - Math.PI / 2, d = i % 2 ? q : R; return `${(50 + Math.cos(a) * d).toFixed(1)} ${(50 + Math.sin(a) * d).toFixed(1)}`;
  }).join('L') + 'Z', fill);
  const draw = {
    cat: [
      p('M74 84 Q98 78 88 52', 'none', 'stroke-width="9"') + p('M26 94 Q22 54 50 54 Q78 54 74 94Z', '#f2a65a') + p('M26 34 L24 6 L44 20 H56 L76 6 L74 34Z', '#f2a65a') + c(50, 37, 25, '#f2a65a') + dot(41, 35) + dot(59, 35) + p('M44 46 Q50 52 56 46'),
      p('M6 90 Q4 52 48 54 Q96 54 94 90Z', '#f2a65a') + p('M10 58 L10 34 L26 46 H36 L50 34 L50 60Z', '#f2a65a') + c(30, 66, 22, '#f2a65a') + p('M18 66 q5 5 9 0 M33 66 q5 5 9 0')],
    rabbit: [
      p('M36 40 Q22 2 36 3 Q48 6 47 36Z M64 40 Q78 2 64 3 Q52 6 53 36Z', '#fffaf0') + p('M28 95 Q24 62 50 62 Q76 62 72 95Z', '#fffaf0') + c(50, 48, 22, '#fffaf0') + dot(42, 46) + dot(58, 46) + p('M45 56 Q50 60 55 56'),
      p('M36 40 Q22 2 36 3 Q48 6 47 36Z M60 32 Q94 20 94 46 Q92 62 70 44Z', '#fffaf0') + p('M28 95 Q24 62 50 62 Q76 62 72 95Z', '#fffaf0') + c(50, 48, 22, '#fffaf0') + dot(42, 46) + dot(58, 46) + e(50, 58, 5, 4, INK)],
    basket: [
      p('M20 48 Q50 -10 80 48') + p('M8 48 H92 L82 94 H18Z', '#d8a45c') + p('M13 66 H87 M16 80 H84 M34 50 L38 92 M66 50 L62 92', 'none', 'stroke-width="3"'),
      p('M34 6 H66 V20 Q94 36 88 66 Q84 94 50 94 Q16 94 12 66 Q6 36 34 20Z', '#d8a45c') + p('M14 52 H86 M14 66 H86', 'none', 'stroke-width="3"')],
    bird: [
      p('M68 46 L92 34 L88 60Z', '#3f8fc4') + e(46, 52, 32, 24, '#5fb0e0') + p('M16 46 L2 54 L18 58Z', '#f4b82c') + p('M40 46 Q62 34 66 58 Q50 64 40 46Z', '#3f8fc4') + dot(27, 45) + p('M42 76 V90 M54 76 V90', 'none', 'stroke-width="3"'),
      p('M68 46 L92 34 L88 60Z', '#3f8fc4') + p('M36 34 Q46 -4 72 6 Q70 30 58 42Z', '#3f8fc4') + e(46, 52, 32, 24, '#5fb0e0') + p('M16 46 L2 54 L18 58Z', '#f4b82c') + dot(27, 45)],
    duck: [
      p('M22 62 Q40 72 46 54 L92 42 Q98 88 54 88 Q24 88 22 62Z', '#ffe07a') + c(34, 36, 20, '#ffe07a') + p('M16 34 L1 42 L17 48Z', '#ef8a3a') + dot(30, 31) + p('M54 66 Q70 74 80 60'),
      p('M22 62 Q40 72 46 54 L92 42 Q98 88 54 88 Q24 88 22 62Z', '#ffe07a') + c(34, 36, 20, '#ffe07a') + p('M16 34 L1 42 L17 48Z', '#ef8a3a') + dot(30, 31) + p('M14 22 H54 L46 2 H24Z', '#2a66b0')],
    carrot: [
      p('M66 34 Q68 6 80 8 M66 34 Q92 14 92 26 M66 34 Q94 34 90 42', 'none', 'stroke="#2f7d46" stroke-width="7"') + p('M54 26 Q78 28 74 48 Q50 82 8 92 Q18 50 54 26Z', '#ef8a3a') + p('M40 48 l10 8 M28 62 l10 8', 'none', 'stroke-width="3"'),
      p('M66 34 Q68 6 80 8 M66 34 Q92 14 92 26 M66 34 Q94 34 90 42', 'none', 'stroke="#2f7d46" stroke-width="7"') + p('M54 26 Q78 28 74 48 L52 72 L46 58 L36 66 L34 46Z', '#ef8a3a')],
    paw: [
      e(50, 66, 25, 21, '#6b4a36') + e(18, 42, 10, 13, '#6b4a36') + e(39, 24, 10, 14, '#6b4a36') + e(62, 24, 10, 14, '#6b4a36') + e(83, 42, 10, 13, '#6b4a36'),
      p('M50 94 L38 50 L10 18 M42 56 L50 8 M44 54 L90 18', 'none', 'stroke="#6b4a36" stroke-width="13"')],
    apple: [
      p('M50 28 Q54 10 66 6') + p('M50 30 Q84 14 88 48 Q86 92 50 90 Q14 92 12 48 Q16 14 50 30Z', '#e0483a'),
      p('M50 28 Q54 10 66 6') + p('M50 30 Q70 20 80 32 Q58 40 66 52 Q54 62 78 74 Q66 92 50 90 Q14 92 12 48 Q16 14 50 30Z', '#e0483a')],
    butterfly: [
      p('M50 50 Q16 2 6 34 Q8 54 50 54 Q84 54 94 34 Q84 2 50 50Z M50 54 Q16 60 24 88 Q44 92 50 58 Q56 92 76 88 Q84 60 50 54Z', '#ff9ec0') + p('M50 34 V84', 'none', 'stroke-width="7"'),
      p('M50 52 L8 8 L8 92Z M50 52 L92 8 L92 92Z', '#ff9ec0') + p('M50 34 V84', 'none', 'stroke-width="7"')],
    flag: [
      p('M20 4 V96', 'none', 'stroke-width="7"') + r(22, 8, 68, 42, '#d8492f') + c(56, 29, 11, '#f4b82c'),
      p('M20 4 V96', 'none', 'stroke-width="7"') + p('M22 8 L94 30 L22 54Z', '#d8492f') + c(42, 30, 9, '#f4b82c')],
    flowerpot: [
      p('M50 62 V36 M50 62 L26 42 M50 62 L74 42', 'none', 'stroke="#2f7d46" stroke-width="6"') + c(50, 24, 15, '#ff8fb0') + c(22, 34, 13, '#f4b82c') + c(78, 34, 13, '#f4b82c') + p('M24 62 H76 L68 96 H32Z', '#b0623c'),
      p('M50 62 V40', 'none', 'stroke="#2f7d46" stroke-width="6"') + p('M26 6 L40 20 L50 4 L60 20 L74 6 V30 Q72 46 50 46 Q28 46 26 30Z', '#ff8fb0') + p('M24 62 H76 L68 96 H32Z', '#b0623c')],
    drum: [
      r(12, 24, 76, 56, '#d8492f') + e(50, 80, 38, 13, '#d8492f') + e(50, 26, 38, 15, '#fff0cf') + p('M14 44 L32 76 L50 46 L68 76 L86 44', 'none', 'stroke="#f4b82c"'),
      p('M10 18 L44 42 V58 L10 82Z M90 18 L56 42 V58 L90 82Z', '#d8492f') + r(42, 40, 16, 20, '#f4b82c') + e(10, 50, 8, 32, '#fff0cf') + e(90, 50, 8, 32, '#fff0cf')],
    kite: [
      p('M40 6 L74 34 L46 70 L12 40Z', '#2a66b0') + p('M40 6 L46 70 M12 40 L74 34', 'none', 'stroke-width="3"') + p('M46 70 Q64 72 66 84 Q70 96 92 90'),
      r(14, 8, 52, 60, '#2a66b0') + c(40, 38, 12, '#fff0cf') + p('M54 68 Q64 72 66 84 Q70 96 92 90')],
    ornament: [
      p('M50 2 V20') + c(50, 46, 27, '#1f8a66') + p('M24 46 H76', 'none', 'stroke="#f4b82c" stroke-width="7"') + p('M42 74 V96 M50 74 V98 M58 74 V96', 'none', 'stroke-width="3"'),
      p('M50 2 V14') + p('M50 14 L82 46 L50 78 L18 46Z', '#1f8a66') + p('M28 46 H72', 'none', 'stroke="#f4b82c" stroke-width="7"') + p('M50 78 V98', 'none', 'stroke-width="3"')],
    hat: [
      e(50, 76, 46, 13, '#3b3f58') + p('M26 74 V34 Q50 20 74 34 V74Z', '#3b3f58') + p('M72 50 Q96 40 90 8 Q70 18 72 50Z', '#d8492f'),
      p('M12 84 L50 14 L88 84 Q50 98 12 84Z', '#3b3f58') + p('M60 34 Q88 34 90 6 Q66 8 60 34Z', '#d8492f')],
    flower: [petals(5, 25, 17, '#ff8fb0') + c(50, 50, 13, '#f4b82c'),
      p('M50 98 V52', 'none', 'stroke="#2f7d46" stroke-width="8"') + p('M16 8 L34 26 L50 4 L66 26 L84 8 V36 Q80 62 50 62 Q20 62 16 36Z', '#ff8fb0')],
    ribbon: [
      p('M50 50 L8 22 V78Z M50 50 L92 22 V78Z', '#b48ae6') + c(50, 50, 12, '#b48ae6'),
      p('M46 48 L22 96 L40 88 L52 96Z M54 48 L78 96 L60 88 L48 96Z', '#b48ae6') + c(50, 32, 27, '#b48ae6') + c(50, 32, 10, '#fff0cf')],
    gem: [star(8, 46, 30, '#f4b82c') + c(50, 50, 12, '#d8492f'), r(16, 16, 68, 68, '#f4b82c', 6) + c(50, 50, 12, '#d8492f')],
    moon: [
      c(50, 50, 44, '#fbeeb4') + c(36, 36, 8, '#ead68c', NS) + c(62, 60, 11, '#ead68c', NS),
      p('M62 8 A44 44 0 1 0 92 66 A38 38 0 0 1 62 8Z', '#fbeeb4')],
    stone_lantern: [
      p('M8 30 Q30 28 50 6 Q70 28 92 30 L84 38 H16Z', '#c4cddd') + r(28, 38, 44, 24, '#c4cddd') + r(42, 43, 16, 19, '#ffcf5c') + r(20, 62, 60, 8, '#c4cddd') + r(42, 70, 16, 16, '#c4cddd') + r(24, 86, 52, 10, '#c4cddd'),
      c(50, 14, 10, '#c4cddd') + p('M18 34 Q20 22 50 22 Q80 22 82 34Z', '#c4cddd') + c(50, 48, 20, '#c4cddd') + c(50, 48, 9, '#ffcf5c') + p('M40 68 H60 L74 96 H26Z', '#c4cddd')],
    lamp: [
      p('M18 98 V8 H62 V18', 'none', 'stroke="#e2b27a" stroke-width="7"') + e(62, 46, 26, 28, '#ff7b54') + r(50, 14, 24, 8, '#2a66b0') + r(50, 70, 24, 8, '#2a66b0') + p('M62 78 V94'),
      p('M18 98 V8 H62 V18', 'none', 'stroke="#e2b27a" stroke-width="7"') + r(44, 18, 36, 62, '#ff7b54') + p('M44 34 H80 M44 64 H80') + p('M62 80 V94')],
    cloud: [
      p('M14 72 Q-4 52 20 46 Q22 18 48 28 Q66 14 74 40 Q98 48 94 72Z', '#dfe7fa'),
      p('M10 66 Q10 46 30 46 H62 Q62 28 78 30 Q94 34 88 54 Q84 66 70 66Z', '#dfe7fa') + p('M22 82 H60', 'none', 'stroke="#dfe7fa" stroke-width="8"')],
    owl: [
      p('M20 32 L18 8 L38 18 Q78 16 78 56 Q80 80 96 92 H40 Q16 76 20 32Z', '#c79a6a') + c(34, 38, 12, '#fff6d8') + dot(32, 38, 5) + p('M18 46 L8 54 L22 56Z', '#f4b82c') + p('M54 52 Q74 58 70 80 Q52 78 54 52Z', '#a77a4c'),
      p('M18 32 L18 8 L38 18 Q60 16 62 44 L98 10 Q98 62 70 74 L62 92 H36 Q14 76 18 32Z', '#c79a6a') + c(34, 38, 12, '#fff6d8') + dot(32, 38, 5) + p('M18 46 L8 54 L22 56Z', '#f4b82c')],
    lotus: [
      p('M50 88 Q2 84 6 44 Q26 46 34 60 Q34 28 50 12 Q66 28 66 60 Q74 46 94 44 Q98 84 50 88Z', '#ff9ec0') + c(50, 64, 9, '#ffe07a'),
      p('M50 88 Q14 86 14 50 Q14 20 50 14 Q86 20 86 50 Q86 86 50 88Z', '#ff9ec0') + p('M50 14 V88 M32 22 Q22 52 34 84 M68 22 Q78 52 66 84', 'none', 'stroke-width="3"')],
    star: [star(5, 46, 20, '#ffe07a'), star(4, 48, 13, '#ffe07a')],
    firefly: [
      c(66, 58, 25, '#e8ff8a') + e(38, 48, 22, 13, '#5b6b8c') + p('M36 38 Q44 6 62 14 Q62 32 44 40Z', '#dfe7fa') + p('M18 42 L6 28'),
      e(70, 54, 22, 10, '#e8ff8a') + e(36, 54, 24, 10, '#5b6b8c') + p('M34 46 L22 10 L46 44 L62 8 L50 46Z', '#dfe7fa')],
    candle: [
      p('M50 4 Q68 24 50 38 Q32 24 50 4Z', '#ffcf5c') + r(34, 42, 32, 50, '#fff0e0') + p('M14 94 H86', 'none', 'stroke="#e2b27a" stroke-width="9"'),
      p('M50 22 Q68 40 50 54 Q32 40 50 22Z', '#ffcf5c') + p('M12 58 H88 Q84 94 50 94 Q16 94 12 58Z', '#fff0e0')]
  };
  const prop = new Proxy({}, { get: (_, k) => (v, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${draw[k][v]}</g>` });

  // ---- 선택지 그림 (320×240) ----
  const card = (bg, body) => wrap(320, 240, r(-5, -5, 330, 250, bg, 0, NS) + body);
  const at = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
  const inner = svg => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const A = PAL.animal_friends;
  const option = {
    gameType_mice: () => card(A.sky, r(-5, 170, 330, 80, A.ground, 0, NS) + at(100, 4, .6, inner(mouse('animal_friends'))) + at(-60, 70, .55, inner(hall('animal_friends')))),
    gameType_tower: () => card('#cfe4f0', tower(160, 232, 168, A) + at(206, 4, .5, floorBody(5, A)) + p('M252 60 V84 M242 76 L252 88 L262 76', 'none', 'stroke-width="6"')),
    gameType_spot_difference: () => card('#f6e2b8', r(16, 40, 136, 160, '#fffdf5', 8) + r(168, 40, 136, 160, '#fffdf5', 8) + prop.flowerpot(0, 34, 66, 1) + prop.flowerpot(1, 186, 66, 1) + c(236, 92, 40, 'none', 'stroke="#d8492f" stroke-width="7"')),
    theme_animal_friends: () => card(A.sky, r(-5, 170, 330, 80, A.ground, 0, NS) + tower(160, 200, 180, A) + prop.cat(0, 8, 120, 1.05) + prop.rabbit(0, 212, 120, 1.05)),
    theme_colorful_festival: () => card(PAL.colorful_festival.sky, r(-5, 170, 330, 80, PAL.colorful_festival.ground, 0, NS) + tower(160, 200, 172, A) + prop.flag(0, 10, 100, 1.2) + prop.drum(0, 214, 130, .95) + at(0, -6, 1, bunting(320, 4))),
    theme_moonlight: () => card(PAL.moonlight.sky, c(250, 54, 34, '#fbeeb4', NS) + r(-5, 170, 330, 80, PAL.moonlight.ground, 0, NS) + tower(160, 200, 180, PAL.moonlight) + prop.lamp(0, 10, 106, 1.1) + prop.stone_lantern(0, 220, 132, .9))
  };
  // ---- 효과 ----
  const fx = {
    success: () => wrap(200, 200, at(0, 0, 2, star(10, 46, 28, '#ffe07a'))),
    fail: () => wrap(200, 200, p('M50 140 Q14 120 48 92 Q44 46 94 58 Q140 34 152 84 Q190 110 152 142Z', '#f2f2f2')),
    complete: () => wrap(400, 300, at(90, 40, 2.2, star(12, 48, 34, '#ffe07a')) + [[40, 60], [350, 70], [60, 240], [340, 236], [200, 22]].map(([x, y], i) => r(x, y, 20, 20, ['#d8492f', '#2a66b0', '#1f8a66'][i % 3], 3)).join(''))
  };
  const badge = () => wrap(320, 320, p('M100 190 L70 310 L120 286 L150 312 L160 200Z M220 190 L250 310 L200 286 L170 312 L160 200Z', '#d8492f') +
    at(20, -10, 2.8, star(16, 48, 42, '#f4b82c')) + c(160, 130, 94, '#fffdf5') + tower(160, 206, 150, A));

  function svg(id) {
    const [dir, name] = id.split('/');
    let m;
    if (id === 'screen/start') return startBg();
    if (id === 'screen/result') return badge();
    if (dir === 'background') return themeBg(name);
    if (dir === 'option') return option[name]();
    if (dir === 'guide') return guide(name);
    if (dir === 'effect') return fx[name]();
    if (dir === 'mice') { m = name.match(/^(mouse|hall)_(.+?)(?:_(idle|caught))?$/); return m[1] === 'hall' ? hall(m[2]) : mouse(m[2], m[3] === 'caught'); }
    if (dir === 'tower') {
      if (name === 'base') return wrap(320, 70, baseBody(A));
      if ((m = name.match(/^floor_(\d)$/))) return wrap(FLOORS[m[1]].w, FLOORS[m[1]].h, floorBody(+m[1], A));
      return towerDeco(name.replace('deco_', ''));
    }
    if (dir === 'spot') { m = name.match(/^scene_(.+)_(\d)$/); return spotBase(m[1], +m[2]); }
    if (dir === 'prop') { m = name.match(/^(.+)_(a|b)$/); return wrap(100, 100, draw[m[1]][m[2] === 'a' ? 0 : 1]); }
    throw new Error('임시 그림이 없는 칸: ' + id);
  }
  return { svg, FLOORS };
})();
