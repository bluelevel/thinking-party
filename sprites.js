// 캐릭터 그림과 아이콘. 캐릭터는 art 폴더의 그림 파일이고, 여기에는 그 그림을 놓는 자리만 있다. 아이콘은 코드로 그린 SVG다.
window.Sprites = (() => {
  // at: 몸 그림의 자리 [x, y, 너비, 높이], arm: 무기 그림의 자리, piv: 무기를 돌리는 손목, face: 표정 조각을 얹는 정사각형 [x, y, 크기], row·cell: moods.webp와 faces.webp에서의 칸
  const ART = {
    kai: { at: [22.17, -6, 97.67, 162], arm: [92.32, -6.0, 27.51, 108.73], piv: [100.4, 78.5], face: [40.94, 8.12, 61.13], row: 0 },
    rina: { at: [35.04, 36, 71.92, 120], arm: [86.41, 45.11, 20.55, 82.29], piv: [90.8, 85.7], face: [43.09, 33.46, 46.6], row: 1 },
    born: { at: [13.39, 42, 109.22, 114], arm: [93.44, 34.54, 32.87, 111.27], piv: [102.0, 104.8], face: [47.19, 61.12, 46.63], row: 2 },
    sera: { at: [30.93, 26, 80.14, 130], arm: [89.11, 45.23, 21.96, 75.39], piv: [94.1, 87.3], face: [52.54, 41.67, 45.11], row: 3 },
    wolf1: { at: [4.82, 4.0, 150.35, 138.0], cell: [5, 0] },
    wolf2: { at: [4.0, 5.76, 152.0, 136.24], cell: [6, 0] },
    shaman: { at: [12.74, 4.0, 116.51, 150.0], cell: [7, 0] },
    goblin: { at: [11.09, 22.0, 119.83, 132.0], cell: [5, 1] },
    troll: { at: [14.7, 4.0, 154.6, 192.0], cell: [6, 1] },
    toad: { at: [4.0, 12.78, 176.0, 135.22], cell: [7, 1] },
    mush1: { at: [10.23, 30.0, 121.53, 124.0], cell: [5, 2] },
    mush2: { at: [9.45, 30.0, 123.1, 124.0], cell: [6, 2] },
    bat1: { at: [1.0, 30.44, 140.0, 101.56], cell: [7, 2] },
    bat2: { at: [1.0, 30.44, 140.0, 101.56], cell: [5, 3] },
    golem: { at: [11.06, 4.0, 167.88, 198.0], cell: [6, 3] },
    ember: { at: [14.75, 4.0, 112.5, 150.0], cell: [7, 3] },
    dragon: { at: [4.0, 17.34, 230.0, 204.66], cell: [0, 4] },
  };
  const MOODS = ['norm', 'act', 'hurt', 'joy', 'down'], BOX = { wolf: [0, 0, 160, 146], troll: [0, 0, 184, 200], toad: [0, 0, 184, 152], golem: [0, 0, 190, 206], dragon: [0, 0, 238, 226] };
  const get = (k, id) => ART[id] || ART[k], file = n => `art/${n}.webp`, img = (n, [x, y, w, h]) => `<image href="${file(n)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  // 표정 조각은 겹쳐 두고 style.css가 상황에 맞는 하나만 보여 준다: act 공격, hurt 아픔, joy 기쁨, down 쓰러짐
  const ex = a => MOODS.slice(1).map((m, i) => `<g class="ex ex-${m}"><svg x="${a.face[0]}" y="${a.face[1]}" width="${a.face[2]}" height="${a.face[2]}" viewBox="${i} ${a.row} 1 1" style="overflow:hidden">${img('moods', [0, 0, 4, 4])}</svg></g>`).join('');
  // k: 종류, id: 같은 종류의 생김새 구분(외눈 늑대)
  const box = k => BOX[k] || [0, 0, 142, 158];
  const svg = (k, id = k) => { const a = get(k, id); return `<svg data-k="${k}" data-id="${id}" viewBox="${box(k).join(' ')}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${img(ART[id] ? id : k, a.at)}${a.face ? ex(a) : ''}${a.arm ? `<g class="arm" style="transform-origin:${a.piv[0]}px ${a.piv[1]}px">${img(k + '_arm', a.arm)}</g>` : ''}</svg>`; };
  const face = (k, id = k, mood = 'norm') => { const a = get(k, id), c = a.cell || [Math.max(0, MOODS.indexOf(mood)), a.row]; return `<svg class="face f-${mood}" viewBox="${c[0] + .01} ${c[1] + .01} .98 .98" aria-hidden="true">${img('faces', [0, 0, 8, 5])}</svg>`; };

  // ---- 아이콘 48x48 ----
  // P()가 한 조각마다 외곽선, 왼쪽 아래 그림자, 오른쪽 위 테두리 빛을 입힌다. d: 모양, c: 바탕색, o: { s 그림자 폭, l 빛 폭, w 외곽선, x 안쪽에 그릴 무늬 }
  const INK = '#2a1733', M = 1; let n = 0;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), ink = {};
  const line = c => c[0] !== '#' || c.length < 7 ? INK : ink[c] || (ink[c] = '#' + hex(c).map((v, i) => Math.round(v * .2 + hex(INK)[i] * .8).toString(16).padStart(2, '0')).join('')); // 외곽선에 바탕색을 조금 섞는다
  const P = (d, c, o = {}) => {
    const id = 'c' + ++n, { s = 5, l = 2.2, w = 1.5, a = 1, x = '', m = 0, f = 0 } = o, clip = `<clipPath id="${id}"><path q="" d="${d}"/></clipPath>`;
    return `${clip}<path d="${d}" fill="${c}" stroke="${line(c)}" stroke-width="${w * 2}" stroke-linejoin="round" paint-order="stroke"/>
      <g clip-path="url(#${id})" fill="none">${a ? `<path d="${d}" fill="url(#${m ? 'metal' : 'sheen'}${M < 0 ? 'M' : ''})"/>` : ''}${x}${a ? `<path d="${d}" fill="url(#ao)"/>` : ''}${s ? `<path d="${d}" stroke="#30104f" stroke-opacity=".34" stroke-width="${s * 1.5}" transform="translate(${s * .75 * M} ${-s * .6})"/>` : ''}${l ? `<path d="${d}" stroke="#fff0cc" stroke-opacity=".85" stroke-width="${l * .66}" transform="translate(${-l * .33 * M} ${l * .3})"/>` : ''}</g>`;
  };
  const L = (d, c, w = 1.4, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
  const F = (d, c, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`;
  const C = (x, y, r, c, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`;
  const rad = (id, c) => `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity=".85"/><stop offset=".45" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const iris = (k, a, b, c) => `<linearGradient id="iris${k}" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const sheen = (k, x) => `<linearGradient id="sheen${k}" x1="${x}" y1="0" x2="${1 - x}" y2="1"><stop stop-color="#fff3d0" stop-opacity=".42"/><stop offset=".5" stop-color="#fff3d0" stop-opacity="0"/></linearGradient><linearGradient id="metal${k}" x1="${x}" y1="0" x2="${1 - x}" y2="1"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".22" stop-color="#fff" stop-opacity=".1"/><stop offset=".4" stop-color="#fff" stop-opacity=".55"/><stop offset=".48" stop-color="#2a2458" stop-opacity=".12"/><stop offset=".85" stop-color="#2a2458" stop-opacity=".38"/><stop offset="1" stop-color="#ffd9b0" stop-opacity=".35"/></linearGradient>`;
  const DEFS = `<linearGradient id="ao" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#30104f" stop-opacity="0"/><stop offset="1" stop-color="#30104f" stop-opacity=".3"/></linearGradient>${rad('glowG', '#8ffbe0')}${rad('glowF', '#ff9a4a')}${rad('glowP', '#c77dff')}${rad('glowI', '#8ff4ff')}${rad('glowB', '#5fb8ff')}${iris('B', '#0f2f78', '#2f86e0', '#a8ecff')}${iris('G', '#0c5a50', '#26b08c', '#c8ffd8')}${iris('O', '#4a200c', '#b8621c', '#ffd98a')}${iris('V', '#3c1478', '#9a4ae8', '#ffc0ff')}${sheen('', 1)}${sheen('M', 0)}<linearGradient id="wing" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff8a4a" stop-opacity=".75"/><stop offset="1" stop-color="#5a1a48" stop-opacity=".2"/></linearGradient>`;
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>`);
  const SWORD = P('M36 4L43 5L44 12L22 34L14 26Z', '#e3edf8', { s: 2, l: 1.2, x: L('M40 8L18 30', '#8fa5c4', 1.2) }) + P('M10 24L24 38L20 41L7 28Z', '#ffcf5e', { s: 1.500, l: 1 }) + P('M12 32L16 36L8 44Q4 44 4 40Z', '#8a4f30', { s: 1.500, l: .8 });
  const SHIELD = (c, x) => P('M24 4Q32 9 42 9Q43 32 24 44Q5 32 6 9Q16 9 24 4Z', '#ffcf5e', { s: 2, l: 1.400 }) + P('M24 9Q31 13 38 13Q38 30 24 39Q10 30 10 13Q17 13 24 9Z', c, { s: 3, l: 1.400, w: .8, x });
  const HEART = (x, y, k, c) => P(`M${x} ${y + 9 * k}Q${x - 12 * k} ${y} ${x - 9 * k} ${y - 6 * k}Q${x - 4 * k} ${y - 11 * k} ${x} ${y - 4 * k}Q${x + 4 * k} ${y - 11 * k} ${x + 9 * k} ${y - 6 * k}Q${x + 12 * k} ${y} ${x} ${y + 9 * k}Z`, c, { s: 2.200 * k, l: 1.200 });
  const AXE = P('M30 6L35 9L16 44L10 41Z', '#8a4f30', { s: 1.200, l: .9 }) + P('M27 8Q14 2 6 12Q8 24 18 28Q18 20 23 17Z', '#dbe6f2', { s: 2.500, l: 1.400, x: L('M8 13q3 9 9 13', '#fff', 3) }) + P('M33 10Q42 14 40 24Q34 26 28 20Z', '#aab8cc', { s: 2, l: 1.200 });
  const FLAME = P('M24 45Q6 42 8 26Q9 18 15 13Q15 20 19 21Q19 9 29 3Q28 13 35 19Q42 27 38 36Q34 45 24 45Z', '#ff5a3c', { s: 3, l: 1.600 }) + F('M24 42Q13 40 15 30Q16 25 20 23Q21 28 24 28Q23 21 28 16Q29 23 32 27Q35 34 32 38Q29 42 24 42Z', '#ffa24a') + F('M24 41Q18 39 20 33Q22 31 25 33Q26 30 27 28Q31 35 29 39Q27 41 24 41Z', '#fff0b0');
  const STAR = (x, y, r, c) => P(Array.from({ length: 8 }, (_, i) => `${i ? 'L' : 'M'}${(x + Math.sin(i * .7854) * (i % 2 ? r * .36 : r)).toFixed(1)} ${(y - Math.cos(i * .7854) * (i % 2 ? r * .36 : r)).toFixed(1)}`).join('') + 'Z', c, { s: r * .12, l: .9 });
  const FLASK = P('M18 6H30V10L28 12V19Q40 25 38 35Q36 45 24 45Q12 45 10 35Q8 25 20 19V12L18 10Z', '#e6f4ff', { s: 2, l: 1.200, x: `<path d="M8 28Q17 24 25 28Q33 32 41 27V48H8Z" fill="#ff4f6d"/>${C(18, 37, 2, '#ffc0cc')}${C(27, 34, 1.500, '#ffc0cc')}${C(29, 40, 2.200, '#ffc0cc')}${L('M15 26q-2 5 0 10', '#fff', 2.200)}` }) + P('M17 3H31V8H17Z', '#a86a3c', { s: 1.200, l: .9 });
  const icons = {
    slash: L('M6 10Q24 4 40 20Q46 30 42 42', '#fff', 3, .35) + SWORD, smash: STAR(32, 15, 18, '#ffd04a') + SWORD,
    cover: SHIELD('#e8566e') + HEART(24, 24, .85, '#fff'), potion: FLASK, guard: SHIELD('#3f86c8', L('M24 8V40M8 22H40', '#a8d8ff', 3)),
    heal: HEART(24, 25, 1.900, '#ff6f91') + P('M21 15h6v6h6v6h-6v6h-6v-6h-6v-6h6z', '#fff', { s: 0, l: 0, w: .1, a: 0 }), healall: HEART(13, 30, 1, '#ff9ab0') + HEART(35, 30, 1, '#ff9ab0') + HEART(24, 20, 1.400, '#ff6f91'),
    light: STAR(24, 24, 20, '#ffe27a') + C(24, 24, 4, '#fff'), axe: AXE, crush: STAR(15, 20, 18, '#ff8a4a') + AXE,
    taunt: P('M8 18L20 15L36 5Q42 20 36 36L20 28L8 26Q4 22 8 18Z', '#ffcf5e', { s: 3, l: 1.500 }) + P('M12 27L20 29L23 41L15 42Z', '#8a4f30', { s: 1.500, l: 1 }) + L('M42 12l4-3M43 21h4M42 30l4 3', '#ff8a4a', 2.600),
    duo: SHIELD('#7a5ad0') + STAR(24, 23, 12, '#ffe27a'), spark: C(24, 24, 20, 'url(#glowP)') + P('M24 8Q40 8 40 24Q40 40 24 40Q8 40 8 24Q8 8 24 8Z', '#a07aff', { s: 4, l: 2, x: L('M16 30Q24 14 34 22Q26 24 28 32', '#e8dcff', 2.400) }),
    flame: L('M8 44Q2 20 22 6', '#ff5a3c', 6, .8) + L('M10 42Q6 22 24 8', '#ffd24a', 2.600) + `<g transform="translate(-3 5) scale(.88)">${FLAME}</g>` + SWORD, vow: SHIELD('#4aa870') + STAR(24, 23, 13, '#fff0a8') + HEART(24, 24, .5, '#ff6f91'), thunder: AXE + P('M34 14L20 32H29L25 46L42 26H33L38 14Z', '#ffe04a', { s: 2, l: 1.200 }),
    fire: FLAME, bolt: P('M28 2L8 27H21L16 46L40 19H27L34 2Z', '#ffe04a', { s: 3, l: 1.800 }), freeze: P('M24 3L33 15L30 42L24 46L18 42L15 15Z', '#9fe8ff', { s: 3, l: 1.500, x: F('M24 3L33 15L24 19Z', '#fff', .8) + L('M15 15L24 19V46M24 19L33 15', '#fff', 1.200) }) + P('M9 22L15 30L14 43L8 44L4 32Z', '#6fc8f0', { s: 2, l: 1.200 }) + P('M39 22L44 32L40 44L34 43L33 30Z', '#6fc8f0', { s: 2, l: 1.200 }),
    foes: P('M24 4Q43 4 43 23Q43 32 35 36V43H13V36Q5 32 5 23Q5 4 24 4Z', '#fff3d8', { s: 4, l: 1.800, x: L('M19 43v-6M24 43v-6M29 43v-6', INK, 1.800) }) + C(16, 23, 5.500, INK) + C(32, 23, 5.500, INK) + C(17, 23, 2, '#ff6a4a') + C(33, 23, 2, '#ff6a4a') + F('M24 28l3 5h-6z', INK),
    log: P('M10 6H38V36Q38 43 31 43H10Z', '#ffe9c4', { s: 3, l: 1.500, x: L('M16 15H32M16 22H32M16 29H27', '#a87a50', 2.200) }) + P('M6 6Q6 2 11 3H36Q41 3 40 8H11Q6 9 6 6Z', '#e0b070', { s: 1.500, l: 1 }) + P('M8 43Q3 42 4 37H31Q30 42 34 43Z', '#e0b070', { s: 1.500, l: 1 }),
    back: P('M22 8V17Q42 16 42 38Q36 28 22 29V38L5 23Z', '#d9c8ff', { s: 2.500, l: 1.500 }),
    gear: P(Array.from({ length: 16 }, (_, i) => { const a = (Math.floor(i / 2) + (i % 2 ? .28 : -.28)) * .7854, b = a + (i % 2 ? .1 : -.1); return `${i ? 'L' : 'M'}${(24 + Math.sin(i % 2 ? b - .1 : b + .1) * (i % 2 ? 21 : 21)).toFixed(1)} ${(24 - Math.cos(i % 2 ? b - .1 : b + .1) * 21).toFixed(1)}${i % 2 ? `L${(24 + Math.sin(a + .1) * 15.5).toFixed(1)} ${(24 - Math.cos(a + .1) * 15.5).toFixed(1)}L${(24 + Math.sin(a + .23) * 15.5).toFixed(1)} ${(24 - Math.cos(a + .23) * 15.5).toFixed(1)}` : ''}`; }).join('') + 'Z', '#e6d6b0', { s: 2.500, l: 1.500 }) + C(24, 24, 7, INK) + C(24, 24, 5, '#4a3480'),
  };
  const icon = k => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true">${icons[k] || ''}</svg>`;
  return { svg, face, icon, box, get, file, moods: k => !!(ART[k] && ART[k].face), MOODS };
})();
