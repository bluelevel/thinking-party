// 배경 그림(SVG). 세로 화면용 400x600. 빛은 해와 달, 모닥불에서 온다.
// forest 노을 숲 / bridge 무너진 다리 / camp 밤 모닥불 / dawn 되찾은 다리의 아침
window.Scenery = (() => {
  let seed = 1;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const f1 = v => Math.round(v * 10) / 10;
  const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rad = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  const path = (d, fill, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
  const line = (d, c, w, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
  const oval = (x, y, rx, ry, fill, o = 1) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}" opacity="${o}"/>`;

  // 전나무: 층층이 늘어진 가지. fill은 왼쪽이 어둡고 해 쪽이 밝은 색 번짐
  function pine(x, y, h, fill, lit) {
    const n = 5, w = h * .23, R = [], L = [], hi = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n, yy = y - h + h * .88 * t, ww = w * (t ** .85) * rnd(.88, 1.12), nx = w * t * .42;
      R.push(`Q${f1(x + nx * .7)} ${f1(yy - h * .09)} ${f1(x + ww)} ${f1(yy + h * .02)}Q${f1(x + ww * .7)} ${f1(yy + h * .012)} ${f1(x + nx)} ${f1(yy - h * .015)}`);
      L.unshift(`L${f1(x - nx)} ${f1(yy - h * .015)}Q${f1(x - ww * .7)} ${f1(yy + h * .012)} ${f1(x - ww)} ${f1(yy + h * .02)}Q${f1(x - nx * .7)} ${f1(yy - h * .09)} ${f1(x - (i ? w * (i / n) * .42 : 0))} ${f1(i ? y - h + h * .88 * (i / n) - h * .015 : y - h)}`);
      if (lit) hi.push(`M${f1(x + nx * .5)} ${f1(yy - h * .075)}Q${f1(x + nx * .9)} ${f1(yy - h * .03)} ${f1(x + ww * .93)} ${f1(yy + h * .014)}`);
    }
    return `<path d="M${f1(x - h * .025)} ${f1(y)}V${f1(y - h * .16)}H${f1(x + h * .025)}V${f1(y)}Z" fill="${fill}"/><path d="M${f1(x)} ${f1(y - h)}${R.join('')}${L.join('')}Z" fill="${fill}"/>${lit ? line(hi.join(''), lit, Math.max(.8, h * .008), .75) : ''}`;
  }
  const pines = (n, y, dy, h, dh, fill, lit, x0 = -20, x1 = 420) => Array.from({ length: n }, (_, i) => pine(x0 + (x1 - x0) * (i + rnd(.1, .9)) / n, y + rnd(-dy, dy), h + rnd(-dh, dh), fill, lit)).join('');
  function mountains(y, amp, step, fill, lit) {
    let d = `M-10 ${y}`, l = ''; let px = -10, py = y;
    for (let x = -10; x < 420;) { const nx = x + step * rnd(.5, 1.2), up = rnd(.35, 1) * amp, mx = (x + nx) / 2 + rnd(-6, 6); d += `L${f1(mx)} ${f1(y - up)}L${f1(nx)} ${f1(y - up * rnd(.1, .4))}`; l += `M${f1(mx)} ${f1(y - up)}L${f1(mx + step * .13)} ${f1(y - up * .62)}L${f1(mx + step * .07)} ${f1(y - up * .5)}L${f1(mx + step * .2)} ${f1(y - up * .3)}L${f1(mx - step * .02)} ${f1(y - up * .45)}L${f1(mx + step * .02)} ${f1(y - up * .66)}Z`; x = nx; }
    return path(`${d}L420 ${y + 80}H-10Z`, fill) + path(l, lit, .55);
  }
  function cloud(x, y, w, c, lit) {
    const k = w / 100, p = `M${x} ${y}q${4 * k} ${-9 * k} ${15 * k} ${-8 * k}q${6 * k} ${-13 * k} ${22 * k} ${-9 * k}q${11 * k} ${-12 * k} ${25 * k} ${-2 * k}q${14 * k} ${-4 * k} ${18 * k} ${8 * k}q${15 * k} ${-1 * k} ${20 * k} ${11 * k}q${-50 * k} ${5 * k} ${-100 * k} 0z`;
    return path(p, c) + path(`M${x} ${y}q${50 * k} ${5 * k} ${100 * k} 0q${-8 * k} ${-6 * k} ${-24 * k} ${-4 * k}q${-10 * k} ${-6 * k} ${-24 * k} ${-1 * k}q${-14 * k} ${-6 * k} ${-26 * k} ${1 * k}q${-15 * k} ${-3 * k} ${-26 * k} ${4 * k}z`, lit, .8);
  }
  function tuft(x, y, s, c, lit) {
    let a = '', b = '';
    for (let i = 0; i < 7; i++) { const dx = (i - 3) * s * .16, h = s * rnd(.6, 1.1), lean = (i - 3) * s * .13; const p = `M${f1(x + dx - s * .05)} ${f1(y)}Q${f1(x + dx)} ${f1(y - h * .6)} ${f1(x + dx + lean)} ${f1(y - h)}Q${f1(x + dx + s * .08)} ${f1(y - h * .5)} ${f1(x + dx + s * .06)} ${f1(y)}Z`; if (i % 3 === 2) b += p; else a += p; }
    return path(a, c) + path(b, lit);
  }
  const grass = (n, y0, y1, s, c, lit, skip = () => false) => Array.from({ length: n }, () => [rnd(-10, 410), rnd(y0, y1)]).sort((a, b) => a[1] - b[1]).map(([x, y]) => skip(x, y) ? '' : tuft(x, y, s * (.45 + .75 * (y - y0) / (y1 - y0)), c, lit)).join('');
  const flowers = (n, y0, y1, cols, skip = () => false) => Array.from({ length: n }, () => { const x = rnd(0, 400), y = rnd(y0, y1), r = 1 + 1.3 * (y - y0) / (y1 - y0), c = cols[Math.floor(rnd(0, cols.length))]; return skip(x, y) ? '' : `${line(`M${f1(x)} ${f1(y)}v${f1(r * 3)}`, '#1f4038', r * .5)}${[0, 72, 144, 216, 288].map(a => oval(x + Math.cos(a / 57.3) * r, y + Math.sin(a / 57.3) * r, r * .75, r * .75, c)).join('')}${oval(x, y, r * .6, r * .6, '#fff2b8')}`; }).join('');
  function rock(x, y, s, c, dark, lit) {
    return oval(x, y + s * .04, s * .75, s * .14, '#12082a', .35) + path(`M${x - s * .6} ${y}L${x - s * .5} ${y - s * .34}L${x - s * .12} ${y - s * .58}L${x + s * .34} ${y - s * .46}L${x + s * .6} ${y - s * .12}L${x + s * .55} ${y}Z`, c) + path(`M${x - s * .6} ${y}L${x - s * .5} ${y - s * .34}L${x - s * .22} ${y - s * .24}L${x - s * .1} ${y}Z`, dark) + path(`M${x - s * .5} ${y - s * .34}L${x - s * .12} ${y - s * .58}L${x + s * .34} ${y - s * .46}L${x + s * .12} ${y - s * .3}L${x - s * .22} ${y - s * .24}Z`, lit);
  }
  function mushroom(x, y, s, cap) { return path(`M${x - s * .16} ${y}q${s * .05} ${-s * .5} 0 ${-s * .6}h${s * .32}q${-s * .05} ${s * .3} 0 ${s * .6}z`, '#f3e3cc') + path(`M${x - s * .5} ${y - s * .5}Q${x - s * .4} ${y - s * 1.15} ${x} ${y - s * 1.15}Q${x + s * .4} ${y - s * 1.15} ${x + s * .5} ${y - s * .5}Q${x} ${y - s * .34} ${x - s * .5} ${y - s * .5}Z`, cap) + oval(x - s * .15, y - s * .8, s * .1, s * .08, '#fff', .9) + oval(x + s * .18, y - s * .68, s * .08, s * .06, '#fff', .9) + oval(x + s * .04, y - s * 1, s * .06, s * .045, '#fff', .9); }
  // 잎 뭉치. 안쪽부터 밝은 쪽으로 세 겹
  function leaves(cx, cy, rx, ry, cols, n = 46) {
    return cols.map((c, k) => { let d = ''; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd()) * (1 - k * .16), x = cx + Math.cos(a) * rx * r + k * rx * .09, y = cy + Math.sin(a) * ry * r - k * ry * .05, s = rnd(5, 10) * (1 - k * .14), t = rnd(0, 6.283), ux = Math.cos(t) * s, uy = Math.sin(t) * s; d += `M${f1(x - ux)} ${f1(y - uy)}Q${f1(x + uy * .65)} ${f1(y - ux * .65)} ${f1(x + ux)} ${f1(y + uy)}Q${f1(x - uy * .65)} ${f1(y + ux * .65)} ${f1(x - ux)} ${f1(y - uy)}Z`; } return (k ? '' : oval(cx, cy, rx * .8, ry * .8, c)) + path(d, c); }).join('');
  }
  // 화면 양쪽을 감싸는 큰 나무. side -1 왼쪽, 1 오른쪽
  function frame(side, c, dark, lit, leaf) {
    const X = v => side < 0 ? v : 400 - v, p = a => a.map((v, i) => typeof v === 'string' ? v : i % 3 === 1 ? X(v) : v).join(' ');
    const trunk = p(['M', -30, 480, 'Q', 34, 440, 'L', 30, 300, 'Q', 22, 180, 'L', 44, 60, 'L', 10, 40, 'L', -30, 40]).replace(/Q ([\d.-]+) ([\d.-]+) L ([\d.-]+) ([\d.-]+)/g, 'Q $1 $2 $3 $4');
    return path(`${trunk}Z`, c) + line(`M${X(25)} 375Q${X(30)} 340 ${X(29)} 300Q${X(21)} 180 ${X(42)} 66`, lit, 2, .8) + line(`M${X(8)} 460Q${X(20)} 330 ${X(8)} 200M${X(20)} 430Q${X(26)} 330 ${X(15)} 260M${X(2)} 180Q${X(14)} 130 ${X(18)} 70`, dark, 2.6, .8)
      + path(`M${X(24)} 190Q${X(60)} 150 ${X(96)} 132Q${X(62)} 160 ${X(26)} 214Z`, c) + leaves(X(20), 62, 74, 46, leaf, 60) + leaves(X(82), 112, 40, 26, leaf, 34) + leaves(X(-4), 150, 34, 40, leaf, 30);
  }
  const stars = n => Array.from({ length: n }, () => { const r = rnd(.35, 1.25); return oval(rnd(0, 400), rnd(0, 230), r, r, '#fff', f1(rnd(.35, 1))); }).join('');
  const rays = (x, y, c) => [[-150, -90], [-60, -20], [20, 70], [120, 200]].map(([a, b]) => path(`M${x} ${y}L${x + a * 2} ${y + 330}L${x + b * 2} ${y + 330}Z`, c)).join('');

  const scenes = {
    forest() {
      seed = 77; const onPath = (x, y) => Math.abs(x - (228 - (y - 264) * .12)) < 14 + (y - 264) * .42;
      return `<defs>${lin('sk', [[0, '#25174f'], [.18, '#51296f'], [.31, '#a83f7c'], [.4, '#f0715f'], [.45, '#ffc27a']])}${rad('sun', [[0, '#fffbe0'], [.2, '#fff0b0'], [.24, '#ffd88a', .75], [.55, '#ff9a5e', .3], [1, '#ff7a5a', 0]])}
        ${lin('t1', [[0, '#8a3a74'], [1, '#d9687a']], 1, 0)}${lin('t2', [[0, '#4e2560'], [1, '#93406e']], 1, 0)}${lin('t3', [[0, '#26164a'], [1, '#5c2a5e']], 1, 0)}${lin('gr', [[0, '#e39a58'], [.12, '#9a8a4c'], [.36, '#4b7448'], [1, '#12322f']])}${lin('pa', [[0, '#ffd592'], [.25, '#dd9a68'], [1, '#6d4650']])}${lin('mi', [[0, '#ffb27a', 0], [.5, '#ffb98a', .6], [1, '#ffb27a', 0]])}${lin('ry', [[0, '#ffe9a8', .32], [1, '#ffd27a', 0]])}${lin('vg', [[0, '#140a2e', 0], [1, '#140a2e', .55]])}</defs>
        <rect width="400" height="600" fill="url(#sk)"/>${stars(26)}${cloud(30, 122, 130, '#7a3a7e', '#f0808a')}${cloud(210, 96, 150, '#66317a', '#d9687f')}${cloud(-40, 176, 150, '#b04c7c', '#ffab7e')}${cloud(270, 168, 160, '#a8477a', '#ffb27e')}${cloud(120, 200, 90, '#d9637a', '#ffd08e')}
        <circle cx="228" cy="226" r="150" fill="url(#sun)"/>${mountains(268, 78, 76, '#a24a80', '#ff9f82')}${mountains(272, 46, 58, '#7f3874', '#e87a7c')}
        <g fill="#6a2f6c"><path d="M84 262v-40l5-9 5 9v10h8v-22l7-14 7 14v22h7v-14l5-8 5 8v44z"/></g>${[[90, 228], [108, 218], [110, 232], [127, 226]].map(([x, y]) => `<path d="M${x} ${y}h2.400v4h-2.400z" fill="#ffe08a"/>`).join('')}
        ${pines(17, 276, 4, 66, 16, 'url(#t1)')}<rect y="240" width="400" height="60" fill="url(#mi)"/>${pines(11, 286, 5, 112, 24, 'url(#t2)', '#ff9f7a')}
        <path d="M-10 280Q90 262 200 272T410 270V610H-10Z" fill="url(#gr)"/><path d="M-10 280Q90 262 200 272T410 270" fill="none" stroke="#ffd98a" stroke-width="1.600" opacity=".8"/>
        <path d="M216 272Q250 300 190 344Q120 400 96 470Q70 540 60 610H350Q330 520 300 460Q262 396 268 346Q272 300 240 271Z" fill="url(#pa)"/><path d="M216 272Q250 300 190 344Q120 400 96 470Q70 540 60 610h16Q90 540 112 474Q140 404 202 350Q258 304 224 271Z" fill="#5a3350" opacity=".4"/>
        ${line('M236 300q8 1 14 0M214 356q14 3 26 0M176 404q20 5 44 1M228 440q26 4 40-2M130 492q26 6 52 1M200 520q30 6 62 0M150 566q34 7 70 0', '#7a4650', 2.2, .5)}${line('M238 297q8 1 14 0M216 352q14 3 26 0M178 399q20 5 44 1M230 435q26 4 40-2M132 486q26 6 52 1M202 514q30 6 62 0', '#ffe0a0', 1.300, .5)}
        ${pine(18, 330, 190, 'url(#t3)', '#e8735f')}${pine(388, 326, 180, 'url(#t3)', '#e8735f')}${pine(60, 306, 128, 'url(#t3)', '#e8735f')}${pine(346, 304, 132, 'url(#t3)', '#e8735f')}
        ${rays(228, 226, 'url(#ry)')}${grass(60, 292, 420, 15, '#2f5c42', '#b8a452', onPath)}${flowers(26, 310, 450, ['#ffd0dc', '#ffb35e', '#d9b0ff'], onPath)}
        ${rock(58, 372, 34, '#7a6488', '#4a3a66', '#ffb98a')}${rock(344, 392, 44, '#7a6488', '#4a3a66', '#ffb98a')}${rock(318, 402, 22, '#6a5680', '#40305c', '#f0a080')}${mushroom(368, 412, 15, '#e8564e')}${mushroom(384, 418, 10, '#e8564e')}${mushroom(34, 384, 12, '#e8564e')}
        ${grass(46, 440, 610, 30, '#1b4238', '#4f7a48', onPath)}${flowers(16, 470, 590, ['#ffd0dc', '#ffb35e'], onPath)}<rect y="380" width="400" height="220" fill="url(#vg)"/>
        ${frame(-1, '#1e1138', '#120a26', '#e0685a', ['#160d30', '#2c1b4c', '#6e2f5e'])}${frame(1, '#1e1138', '#120a26', '#e0685a', ['#160d30', '#2c1b4c', '#6e2f5e'])}`;
    },
    bridge(dawn) {
      seed = 31; const c = dawn ? { a: '#3f63b8', b: '#7fa6e8', d: '#ffd2b0', e: '#fff0c8', m1: '#a8b4e0', m2: '#7f93cc', ml: '#fff0d8', fog: '#fff4e0', st: '#b9a9b8', sd: '#7d7092', sl: '#fff0cc', wa: '#bfe4ff', cl: '#fff', cl2: '#ffd9c0', cf: '#66709e', cfl: '#c8c0d8', gr: '#7fb068', grd: '#4c8060' }
        : { a: '#161a44', b: '#3b3676', d: '#b04f78', e: '#ff9a6a', m1: '#6a4486', m2: '#46326e', ml: '#e07a7c', fog: '#d9779a', st: '#7d6f92', sd: '#463b66', sl: '#ffb58a', wa: '#a8b8f0', cl: '#4a3a78', cl2: '#c65f7e', cf: '#332a5a', cfl: '#8a5a88', gr: '#56764e', grd: '#2f5048' };
      const slab = []; const ex = t => { const k = (t - 288) / 312; return [66 - 96 * k, 334 + 96 * k]; };
      for (let r = 0, y = 288; y < 610; r++) { const h = 13 + r * 5.5, y2 = Math.min(612, y + h), n = 6; const [a0, b0] = ex(y), [a1, b1] = ex(y2); for (let i = 0; i < n; i++) { const o = (r % 2) * .5, u0 = Math.max(0, (i + o - .5 * (r % 2 ? 1 : 0)) / n), u1 = (i + 1) / n; const sh = rnd(); slab.push(`<path d="M${f1(a0 + (b0 - a0) * u0 + 1)} ${f1(y + 1)}L${f1(a0 + (b0 - a0) * u1 - 1)} ${f1(y + 1)}L${f1(a1 + (b1 - a1) * u1 - 1.400)} ${f1(y2 - 1)}L${f1(a1 + (b1 - a1) * u0 + 1.400)} ${f1(y2 - 1)}Z" fill="${sh < .33 ? c.sd : sh < .5 ? c.sl : c.st}" opacity="${sh < .33 ? .55 : sh < .5 ? .28 : .95}"/>`); } y = y2; }
      const post = (x, y, s, broken) => `${path(`M${x - s * .3} ${y}V${y - s * (broken ? .7 : 1.2)}${broken ? `L${x - s * .1} ${y - s * .9}L${x + s * .08} ${y - s * .66}L${x + s * .3} ${y - s * .8}` : `H${x + s * .3}`}V${y}Z`, c.st)}${path(`M${x - s * .3} ${y}V${y - s * (broken ? .7 : 1.2)}H${x - s * .06}V${y}Z`, c.sd, .8)}${broken ? '' : path(`M${x - s * .42} ${y - s * 1.2}h${s * .84}v${-s * .16}h${-s * .84}z`, c.sl, .9) + path(`M${x - s * .28} ${y - s * 1.36}L${x} ${y - s * 1.75}L${x + s * .28} ${y - s * 1.36}Z`, c.st)}`;
      const rail = (x0, y0, x1, y1, h0, h1) => path(`M${x0} ${y0}L${x1} ${y1}V${y1 - h1}L${x0} ${y0 - h0}Z`, c.sd) + path(`M${x0} ${y0 - h0}L${x1} ${y1 - h1}V${y1 - h1 * 1.25}L${x0} ${y0 - h0 * 1.25}Z`, c.sl, .8);
      const tower = (x, s, brk) => `${path(`M${x - 26 * s} 290V${brk ? 176 : 160}${brk ? `l8-8 5 10 9-14 6 9 9-6V290` : `h${52 * s}V290`}Z`, c.st)}${path(`M${x - 26 * s} 290V${brk ? 176 : 160}h${16 * s}V290Z`, c.sd, .85)}${brk ? '' : `${path(`M${x - 31 * s} 160v-12h10v6h9v-6h10v6h9v-6h10v6h9v-6h${62 * s - 57}v12z`, c.st)}${path(`M${x} 150V104`, 'none')}${line(`M${x} 152V106`, '#4a3040', 2.400)}${path(dawn ? `M${x} 107q15-7 28 1q12 5 22-1v24q-12 7-24 1q-12-6-26 0z` : `M${x} 107l24 6-8 6 6 8-22-2z`, dawn ? '#4a8fd8' : '#a83a4a')}${dawn ? path(`M${x + 22} 113l2 5 5 1-4 3 1 5-4-3-5 3 2-5-4-4h5z`, '#ffe08a') : ''}`}${path(`M${x - 6 * s} ${222}v-14q${6 * s}-10 ${12 * s} 0v14z`, dawn ? '#4a4468' : '#ffd07a')}${[190, 206, 238, 256, 272].map(y => line(`M${x - 8 * s} ${y}h${12 * s}M${x + 10 * s} ${y + 7}h${10 * s}`, c.sd, 1.200, .7)).join('')}`;
      return `<defs>${lin('sk', [[0, c.a], [.2, c.b], [.36, c.d], [.46, c.e]])}${rad('sun', [[0, '#fff'], [.12, '#fff3c8'], [.16, c.e, .8], [.5, c.d, .35], [1, c.d, 0]])}${lin('fog', [[0, c.fog, 0], [.5, c.fog, .75], [1, c.fog, 0]])}${lin('wf', [[0, '#fff'], [1, c.wa]])}${lin('cf', [[0, c.cfl], [.3, c.cf], [1, dawn ? '#4a5a90' : '#191440']])}${lin('vg', [[0, '#120a2e', 0], [1, '#120a2e', dawn ? .3 : .6]])}${lin('ds', [[0, c.sl, .55], [.3, c.sl, 0], [1, '#120a2e', dawn ? .15 : .45]])}</defs>
        <rect width="400" height="600" fill="url(#sk)"/>${dawn ? '' : stars(46)}<circle cx="150" cy="${dawn ? 214 : 236}" r="${dawn ? 170 : 130}" fill="url(#sun)"/>${cloud(-30, 104, 170, c.cl, c.cl2)}${cloud(220, 74, 170, c.cl, c.cl2)}${cloud(180, 146, 120, c.cl, c.cl2)}${cloud(20, 170, 110, c.cl, c.cl2)}
        ${mountains(280, 120, 96, c.m1, c.ml)}${mountains(290, 76, 70, c.m2, c.ml)}
        <path d="M-10 236L34 226 52 244 48 300 62 380 40 610H-10ZM410 220L372 214 344 236 352 300 336 380 362 610H410Z" fill="url(#cf)"/>${line('M20 250l-8 40 14 34-10 60M36 262l4 40-12 50M380 240l6 44-14 40 10 60M360 256l-2 46 12 40', c.cfl, 1.800, .5)}
        <path d="M352 232q-9 60-5 130t-9 240h28q-2-160 0-240t1-130z" fill="url(#wf)" opacity=".85"/>${line('M356 240q-6 80-3 160M361 238q-3 90-1 190', '#fff', 1.500, .9)}<path d="M-10 236Q14 218 36 226L54 246Q30 240 -10 250ZM410 220Q390 206 370 214L342 238Q370 230 410 236Z" fill="${c.gr}"/>
        ${pine(8, 238, 84, c.grd, c.ml)}${pine(32, 234, 58, c.grd, c.ml)}${pine(392, 222, 92, c.grd, c.ml)}${pine(372, 220, 60, c.grd, c.ml)}
        <rect y="236" width="400" height="110" fill="url(#fog)"/>${tower(96, 1, false)}${tower(304, 1, true)}${path('M122 214Q200 150 278 214V198Q200 128 122 198Z', c.st)}${path('M122 198Q200 128 278 198l0 5Q200 134 122 203Z', c.sl, .8)}${line('M150 182l4 12M172 168l3 13M200 163v13M228 168l-3 13M250 182l-4 12', c.sd, 1.600)}
        ${path('M66 288H334L430 612H-30Z', c.sd)}${slab.join('')}${path('M66 288H334L430 612H-30Z', 'url(#ds)')}
        ${path('M286 372l26-8 60 24 18 60-34-12-22 8-8-30-32-12z', dawn ? '#5a6aa0' : '#17123c')}${line('M286 372l26-8 60 24 18 60', c.sl, 1.800, .7)}
        ${rail(66, 290, 18, 452, 16, 40)}${rail(334, 290, 346, 332, 16, 22)}${post(64, 296, 26)}${post(44, 362, 36)}${post(18, 456, 52, true)}${post(338, 296, 26)}${post(350, 344, 34, true)}
        ${rock(112, 330, 17, c.st, c.sd, c.sl)}${rock(300, 470, 30, c.st, c.sd, c.sl)}${rock(326, 484, 17, c.st, c.sd, c.sl)}${[[60, 420], [40, 520], [340, 520], [200, 310], [96, 560], [250, 580], [388, 560]].map(([x, y]) => tuft(x, y, 13 + (y - 300) * .05, c.grd, c.gr)).join('')}${line('M150 420l14 10-6 14 18 12M240 520l-16 14 6 18-20 10', c.sd, 1.800, .9)}
        <rect y="380" width="400" height="220" fill="url(#vg)"/>${dawn ? leaves(8, 40, 74, 44, ['#2f5a5a', '#4c8a62', '#a8d080'], 60) + leaves(400, 30, 80, 44, ['#2f5a5a', '#4c8a62', '#a8d080'], 60) : ''}`;
    },
    camp() {
      seed = 91;
      return `<defs>${lin('sk', [[0, '#070a26'], [.24, '#14235a'], [.44, '#3a5a9a']])}${rad('moon', [[0, '#f4f8ff'], [.2, '#f4f8ff'], [.22, '#bcd4ff', .5], [.55, '#7fa0e8', .18], [1, '#7fa0e8', 0]])}${lin('t1', [[0, '#1c2f66'], [1, '#2f4a86']], 1, 0)}${lin('t2', [[0, '#101c48'], [1, '#1d3060']], 1, 0)}${lin('gr', [[0, '#2c4a6a'], [.3, '#1f3a4e'], [1, '#0a1628']])}${rad('fl', [[0, '#ffc070', .95], [.25, '#ff9048', .6], [.6, '#c8504a', .22], [1, '#c8504a', 0]])}${lin('mi', [[0, '#7fa0e0', 0], [.5, '#7fa0e0', .4], [1, '#7fa0e0', 0]])}${lin('tn', [[0, '#e8a060'], [1, '#8a3f4c']])}</defs>
        <rect width="400" height="600" fill="url(#sk)"/><path d="M-20 190Q120 60 420 20L420 90Q200 110 -20 260Z" fill="#8fa8ff" opacity=".1"/><path d="M-20 215Q140 90 420 44L420 70Q190 110 -20 240Z" fill="#c8b8ff" opacity=".13"/>${stars(150)}<circle cx="296" cy="112" r="130" fill="url(#moon)"/>${oval(288, 106, 5, 4, '#c8d8f4')}${oval(304, 120, 7, 5, '#c8d8f4')}${oval(300, 98, 3, 2.400, '#c8d8f4')}
        ${cloud(-20, 150, 130, '#26407c', '#5f80c0')}${cloud(250, 176, 160, '#26407c', '#6f90d0')}${mountains(272, 70, 80, '#22397a', '#4a6ab0')}
        ${pines(18, 280, 4, 74, 18, 'url(#t1)')}<rect y="236" width="400" height="70" fill="url(#mi)"/>${pines(12, 292, 5, 130, 26, 'url(#t2)', '#4a6ab0')}
        <path d="M-10 292Q120 272 210 282T410 280V610H-10Z" fill="url(#gr)"/>${oval(200, 388, 260, 150, 'url(#fl)')}
        <path d="M30 330L78 246 92 250 142 328Z" fill="url(#tn)"/><path d="M78 246L92 250 142 328 104 330Z" fill="#ffc88a"/><path d="M84 256L70 330H104Z" fill="#3a1c3c"/><path d="M84 256L92 330H108Z" fill="#c86a50"/>${line('M78 246l-6-8M86 248l4-10M30 330l-10 6M142 328l12 6', '#5a3a3a', 2.600)}
        ${oval(322, 344, 40, 7, '#0a1024', .4)}${path('M284 334q0-13 10-13h52q11 0 11 13t-11 13h-52q-10 0-10-13z', '#6a4238')}${path('M284 334q0-13 10-13h52q-9 6-52 7-8 1-8 19-2-2-2-13z', '#ffb070', .75)}${oval(350, 334, 8, 12.500, '#e8b080')}${oval(350, 334, 4.500, 7.500, 'none')}${line('M350 327a5 7 0 1 0 1 0M350 331a2 3 0 1 0 1 0', '#8a5a40', 1.300)}
        ${pine(374, 316, 190, 'url(#t2)', '#5a7ac0')}${grass(46, 312, 430, 14, '#1c3a48', '#c08a52', (x, y) => Math.hypot(x - 200, (y - 390) * 2) < 80)}
        ${rock(40, 402, 28, '#4a5078', '#262a54', '#ffb070')}${rock(368, 410, 34, '#4a5078', '#262a54', '#e89868')}${mushroom(352, 422, 12, '#5fb8e8')}${mushroom(24, 414, 10, '#5fb8e8')}${grass(40, 460, 610, 30, '#0c2030', '#1f4450')}
        ${frame(-1, '#080c28', '#04061a', '#4a6ab0', ['#060a22', '#101c48', '#23407c'])}${leaves(396, 30, 70, 34, ['#060a22', '#101c48', '#23407c'], 50)}`;
    },
    dawn() { return scenes.bridge(true); },
  };
  return { draw: k => scenes[k]() };
})();
