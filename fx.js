// 움직임과 소리. 소리는 파일 없이 브라우저가 그 자리에서 합성하므로 인터넷이 없어도 난다.
window.FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speed = 1;
  const fx = { volume: 0.3, get speed() { return speed; }, set speed(v) { speed = GL.speed = v; } };
  const wait = ms => new Promise(r => setTimeout(r, ms / fx.speed));

  // ---- 소리 ----
  let ac, out, noiseBuf;
  const gain = () => fx.volume ** 1.5 * 1.8; // 귀에는 이렇게 해야 고르게 커진다
  fx.setVolume = v => { fx.volume = v; if (out) out.gain.value = gain(); };
  function audio() { // 브라우저는 사용자가 한 번 누른 뒤에만 소리를 허락한다
    if (!ac) try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = gain();
      out.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { return; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  for (const e of ['pointerdown', 'touchend', 'click']) addEventListener(e, audio); addEventListener('keydown', audio);
  function env(vol, t, len) { const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(out); return g; }
  // 음: 주파수 f1 → f2
  function tone(type, f1, f2, len, vol, at = 0) {
    const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    o.connect(env(vol, t, len)); o.start(t); o.stop(t + len);
  }
  // 잡음: 바람 소리, 타격음, 불소리의 재료
  function noise(filter, f1, f2, len, vol, at = 0, q = 1) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true;
    b.type = filter; b.Q.value = q; b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + len);
    s.connect(b); b.connect(env(vol, t, len)); s.start(t, Math.random() * .5); s.stop(t + len);
  }
  const SOUNDS = {
    click: () => tone('triangle', 520, 700, .05, .3),
    swing: () => noise('bandpass', 500, 2600, .16, 1.6, 0, 1),
    hit: () => { noise('lowpass', 3200, 300, .13, .9); tone('sine', 190, 55, .16, .8); },
    heavy: () => { noise('lowpass', 2400, 120, .3, 1); tone('sine', 140, 32, .38, 1); tone('square', 90, 40, .1, .25); },
    clang: () => { for (const f of [1180, 1770, 2630]) tone('triangle', f, f * .98, .35, .2); noise('highpass', 3000, 5000, .06, .4); },
    crit: () => { tone('square', 900, 1800, .09, .3); tone('square', 1350, 2700, .12, .12, .05); },
    cast: () => tone('sine', 320, 980, .28, .2),
    fire: () => { noise('lowpass', 900, 140, .5, 1); tone('sawtooth', 120, 40, .3, .25); },
    ice: () => { for (const [i, f] of [2100, 2800, 3500, 2400].entries()) tone('triangle', f, f * .8, .18, .16, i * .04); noise('highpass', 5000, 2500, .2, .3); },
    bolt: () => { noise('highpass', 1200, 4500, .09, .9); noise('bandpass', 2500, 180, .4, .9, .05); tone('sawtooth', 1500, 60, .22, .25); },
    light: () => { tone('sine', 1400, 700, .2, .3); tone('triangle', 2100, 1050, .16, .15); },
    heal: () => [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.01, .35, .2, i * .07)),
    guard: () => { tone('triangle', 420, 640, .2, .25); noise('bandpass', 900, 1500, .1, .25); },
    taunt: () => { tone('sawtooth', 170, 90, .35, .35); tone('square', 128, 80, .35, .16); },
    growl: () => { tone('sawtooth', 95, 60, .24, .35); noise('lowpass', 500, 180, .24, .5); },
    down: () => { tone('triangle', 330, 70, .5, .35); noise('lowpass', 500, 80, .25, .6, .28); },
    bond: () => [659, 988].forEach((f, i) => tone('triangle', f, f, .25, .2, i * .1)),
    duo: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('sawtooth', f, f, .4, .1, i * .06)),
    win: () => [523, 523, 523, 698, 659, 784].forEach((f, i) => tone('triangle', f, f, i > 3 ? .5 : .16, .28, [0, .13, .26, .39, .62, .8][i])),
    lose: () => [392, 349, 311, 233].forEach((f, i) => tone('triangle', f, f * .97, .45, .26, i * .28)),
  };
  fx.sound = n => { if (fx.volume > 0 && ac && ac.state === 'running') try { SOUNDS[n](); } catch { /* 소리가 없어도 게임은 계속된다 */ } };

  // ---- 움직임 ----
  const stage = document.getElementById('stage'), layer = document.getElementById('fx');
  const pic = e => e.querySelector('.pic');
  function spot(e) { const s = stage.getBoundingClientRect(), r = pic(e).getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height * .55, w: r.width }; }
  function anim(node, frames, ms, opt) { return node && !calm ? node.animate(frames, { duration: ms / fx.speed, easing: 'ease-out', ...opt }) : null; }
  function piece(cls, x, y, size) {
    const n = document.createElement('i'); n.className = 'p ' + cls; n.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
    layer.append(n); setTimeout(() => n.remove(), 1500); return n;
  }
  function burst(e, cls, n, size = 12, up = 0) {
    if (calm) return; const c = spot(e); if (GL.on) return GL.burst(c, cls, n, size, up);
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + Math.random(), d = c.w * (.25 + Math.random() * .4), s = size * (.6 + Math.random() * .8);
      const p = piece(cls, c.x, c.y, s);
      anim(p, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - up}px) scale(.2)`, opacity: 0 }], 420 + Math.random() * 260, { fill: 'forwards' });
    }
  }
  const ring = (e, cls) => { if (calm) return; const c = spot(e); if (GL.on) return GL.ring(c, cls); anim(piece('ring ' + cls, c.x, c.y, c.w * 1.1), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }], 520, { fill: 'forwards' }); };
  fx.shake = px => anim(document.getElementById('world'), [0, -px, px, -px * .6, px * .5, 0].map((v, i) => ({ transform: `translate(${v}px,${i % 2 ? px * .4 : 0}px)` })), 280);
  // ---- 그림 효과: 한 번 나타났다 사라지는 SVG 조각 ----
  const HOLD = { fill: 'forwards' }, MID = 'translate(-50%,-50%) ';
  function decal(html, x, y, size, frames, ms, opt) { if (calm) return; const n = piece('', x, y, size); n.innerHTML = html; anim(n, frames.map(f => ({ ...f, transform: MID + (f.transform || '') })), ms, { ...HOLD, ...opt }); return n; }
  const star = (n, r, k) => Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r * k : r * (i % 4 ? .78 : 1), a = i * Math.PI / n; return `${(50 + Math.sin(a) * q).toFixed(1)},${(50 - Math.cos(a) * q).toFixed(1)}`; }).join(' ');
  const ARC = c => `<svg viewBox="0 0 100 100"><path d="M6 78Q14 14 92 6Q52 26 34 52Q22 70 6 78Z" fill="${c}"/><path d="M10 72Q22 22 86 10Q48 30 30 52Q20 66 10 72Z" fill="#fff"/></svg>`;
  const HIT = (c, d) => `<svg viewBox="0 0 100 100"><polygon points="${star(9, 50, .5)}" fill="${c}"/><polygon points="${star(9, 34, .5)}" fill="${d}"/><circle cx="50" cy="50" r="11" fill="#fff"/></svg>`;
  const CIRCLE = c => `<svg viewBox="0 0 100 100" fill="none" stroke="${c}"><circle cx="50" cy="50" r="47" stroke-width="3"/><circle cx="50" cy="50" r="39" stroke-width="1.500"/><path d="M50 11L84 70H16ZM50 89L16 30H84Z" stroke-width="2"/><circle cx="50" cy="50" r="13" stroke-width="2.500"/><circle cx="50" cy="50" r="43" stroke-width="4" stroke-dasharray="2 7"/></svg>`;
  const CRYSTAL = '<svg viewBox="0 0 100 100" stroke="#2a4a8a" stroke-width="2" stroke-linejoin="round"><path d="M50 2L66 34L60 96H40L34 34Z" fill="#c8f4ff"/><path d="M22 30L36 52L38 96H20L10 56Z" fill="#8fdcff"/><path d="M78 30L90 56L80 96H62L64 52Z" fill="#6fc4f4"/><path d="M50 2L66 34L50 42ZM22 30L36 52L24 58Z" fill="#fff" stroke="none"/></svg>';
  const CRACK = '<svg viewBox="0 0 100 100"><path d="M50 46L78 30 72 44 98 48 74 54 88 72 60 60 52 84 44 60 14 74 28 54 2 46 30 44 20 26Z" fill="#1c0f34" opacity=".7"/></svg>';
  function flash(color, o = .5, ms = 260) { if (calm) return; Skin.flash(color, o); if (GL.on) o *= .45; const n = document.createElement('i'); n.className = 'flash'; n.style.background = color; layer.append(n); anim(n, [{ opacity: o }, { opacity: 0 }], ms, HOLD); setTimeout(() => n.remove(), 700); }
  function zoom(e, k = 1.07, ms = 420) { const c = spot(e), w = document.getElementById('world'); w.style.transformOrigin = `${c.x}px ${c.y}px`; anim(w, [{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: .25 }, { transform: 'scale(1)' }], ms); }
  function circle(e, c) { if (calm) return; if (GL.on) return GL.circle(spot(e), c); const p = spot(e), y = p.y + p.w * .42; decal(CIRCLE(c), p.x, y, p.w * 1.25, [{ transform: 'scaleY(.34) rotate(0deg) scale(.2)', opacity: 0 }, { transform: 'scaleY(.34) rotate(70deg) scale(1)', opacity: 1, offset: .3 }, { transform: 'scaleY(.34) rotate(150deg) scale(1)', opacity: 1, offset: .75 }, { transform: 'scaleY(.34) rotate(190deg) scale(1.25)', opacity: 0 }], 900, { easing: 'linear' }); }
  function pillar(e, gold) { if (calm) return; if (GL.on) return GL.pillar(spot(e), gold); const c = spot(e), n = piece('pillar', c.x, c.y - c.w * .1, 10); n.style.width = c.w * .82 + 'px'; n.style.height = c.w * 1.7 + 'px'; anim(n, [{ transform: MID + 'scale(.2,1)', opacity: 0 }, { transform: MID + 'scale(1,1)', opacity: .9, offset: .25 }, { transform: MID + 'scale(.9,1)', opacity: .7, offset: .6 }, { transform: MID + 'scale(.1,1.05)', opacity: 0 }], 760, HOLD); }
  function blast(e, k) { if (calm) return; const c = spot(e); if (GL.on) return GL.blast(c, k); anim(piece('blast', c.x, c.y, c.w * 1.5), [{ transform: MID + 'scale(.2)', opacity: 1 }, { transform: MID + 'scale(1)', opacity: 1, offset: .4 }, { transform: MID + 'scale(1.25)', opacity: 0 }], 460, HOLD); }
  function slash(e, wide, c = wide ? '#ff9a3c' : '#7cc8ff') {
    if (calm) return; if (GL.on) return GL.slash(spot(e), wide, c, !!e.closest('#foes')); const p = spot(e), z = p.w * (wide ? 1.5 : 1.15), flip = e.closest('#foes') ? '' : 'scaleX(-1) ';
    decal(ARC(c), p.x, p.y, z, [{ transform: flip + 'rotate(-60deg) scale(.5)', opacity: .4 }, { transform: flip + 'rotate(8deg) scale(1)', opacity: 1, offset: .4 }, { transform: flip + 'rotate(26deg) scale(1.08)', opacity: 0 }], wide ? 380 : 300);
    decal(HIT(c, '#fff0b0'), p.x, p.y, z * .8, [{ transform: 'scale(.2) rotate(0deg)', opacity: 0 }, { transform: 'scale(.3)', opacity: 1, offset: .3 }, { transform: 'scale(1) rotate(14deg)', opacity: 1, offset: .6 }, { transform: 'scale(1.1) rotate(18deg)', opacity: 0 }], wide ? 420 : 320);
  }
  function crack(e, hot) { if (calm) return; if (GL.on) return GL.crack(spot(e), hot); const p = spot(e); decal(CRACK, p.x, p.y + p.w * .45, p.w * 1.5, [{ transform: 'scaleY(.34) scale(.3)', opacity: 1 }, { transform: 'scaleY(.34) scale(1)', opacity: 1, offset: .15 }, { transform: 'scaleY(.34) scale(1)', opacity: .9, offset: .6 }, { transform: 'scaleY(.34) scale(1)', opacity: 0 }], 900); }
  async function shoot(from, to, cls, size, ms) {
    if (calm) return; if (GL.on) { GL.shoot(spot(from), spot(to), cls, size, ms); return wait(ms); } const a = spot(from), b = spot(to), p = piece(cls, a.x, a.y, size), dx = b.x - a.x, dy = b.y - a.y;
    for (let i = 1; i < 6; i++) setTimeout(() => { const t = i / 6, q = piece(cls, a.x + dx * t, a.y + dy * t - 34 * Math.sin(t * 3.14), size * .7); anim(q, [{ transform: MID + 'scale(1)', opacity: .75 }, { transform: MID + 'scale(.1)', opacity: 0 }], 300, HOLD); }, ms * i / 6 / fx.speed);
    anim(p, [{ transform: 'translate(-50%,-50%) scale(.4)' }, { transform: `translate(calc(-50% + ${dx / 2}px),calc(-50% + ${dy / 2 - 34}px)) scale(1)` }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1.1)` }], ms, { easing: 'linear', fill: 'forwards' });
    await wait(ms); p.remove();
  }
  function strike(e) { // 번개 줄기
    if (calm) return; if (GL.on) return GL.strike(spot(e)); const c = spot(e), n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); let y = 0, d = `M${c.x} 0`;
    while (y < c.y) { y += 24; d += `L${c.x + (Math.random() - .5) * 46} ${Math.min(y, c.y)}`; }
    n.setAttribute('class', 'zap'); n.innerHTML = `<path d="${d}" stroke="#8a5cf0" stroke-width="15" opacity=".5"/><path d="${d}" stroke="#a8c8ff" stroke-width="9"/><path d="${d}" stroke="#fff" stroke-width="4"/>`;
    layer.append(n); anim(n, [{ opacity: 1 }, { opacity: .2, offset: .3 }, { opacity: 1, offset: .45 }, { opacity: 0 }], 380, HOLD); setTimeout(() => n.remove(), 380 / fx.speed);
  }
  const hit = (e, a, b, k) => { const p = spot(e); if (GL.on && !calm) return GL.hit(p, a, b); decal(HIT(a, b), p.x, p.y, p.w * k, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1) rotate(20deg)', opacity: 1, offset: .5 }, { transform: 'scale(1.1) rotate(30deg)', opacity: 0 }], 310); };
  const crystal = e => { const p = spot(e); if (GL.on && !calm) return GL.ice(p); decal(CRYSTAL, p.x, p.y, p.w * 1.1, [{ transform: 'translateY(40%) scale(.6,.1)', opacity: 1 }, { transform: 'scale(1.06)', opacity: 1, offset: .3 }, { transform: 'scale(1)', opacity: 1, offset: .75 }, { transform: 'scale(1.1)', opacity: 0 }], 620); };
  // WebGL에만 있는 연출. 없으면 조용히 넘어간다
  const gather = (e, c, ms) => { if (GL.on && !calm) GL.gather(spot(e), c, ms / 1000); }, dim = (k, ms) => { if (GL.on && !calm) GL.dim(k, ms / 1000 / fx.speed); };
  const arm = (e, frames, ms) => anim(e.querySelector('.arm'), frames.map(d => ({ transform: `rotate(${d}deg)` })), ms);

  // 달려가 때리고 돌아온다. 맞는 순간 impact()를 부른다.
  async function melee(from, to, heavy, impact) {
    const a = spot(from), b = spot(to), side = from.closest('#foes') ? -1 : 1, rows = Math.abs(b.y - a.y) > a.w * .8; // 폰에서는 적과 아군이 위아래 줄에 선다
    const dx = Math.max(a.w * .34, b.x - side * (a.w + b.w) * (rows ? .26 : .36)) - a.x, dy = (b.y - a.y) * (rows ? 3 : 1);
    const s = pic(from), hold = { fill: 'forwards' }; from.style.zIndex = 3;
    anim(s, [{ transform: 'none' }, { transform: `translateX(${-side * 16}px) rotate(${-side * 7}deg)` }], heavy ? 240 : 130, hold);
    arm(from, [0, side * -75], heavy ? 240 : 130); await wait(heavy ? 250 : 135);
    anim(s, [{ transform: `translateX(${-side * 16}px) rotate(${-side * 7}deg)` }, { transform: `translate(${dx * .6}px,${dy * .5 - (heavy ? 56 : 14)}px) rotate(${side * 4}deg)` }, { transform: `translate(${dx}px,${dy * .3}px) rotate(${side * 9}deg)` }], heavy ? 270 : 190, { ...hold, easing: 'ease-in' });
    arm(from, [side * -75, side * -95, side * 55], heavy ? 300 : 230);
    fx.sound('swing'); await wait(heavy ? 270 : 190);
    impact(); await wait(heavy ? 170 : 110); // 맞는 순간 잠깐 멈춰 타격감을 준다
    const back = anim(s, [{ transform: `translate(${dx}px,${dy * .3}px) rotate(${side * 9}deg)` }, { transform: `translate(${dx * .4}px,${dy * .1 - 22}px)` }, { transform: 'none' }], 300, hold);
    await wait(310); s.getAnimations().forEach(x => { if (!(x instanceof CSSAnimation)) x.cancel(); }); back?.cancel(); from.style.zIndex = '';
  }
  async function cast(from) {
    fx.sound('cast'); circle(from, { rina: '#8ffbd0', sera: '#d0a8ff', kai: '#9fd8ff' }[from.dataset.id] || '#ff9ad0'); arm(from, [0, -38, -30, 0], 620);
    anim(pic(from), [{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], 480); await wait(300);
  }
  // skill 하나를 보여 준다. to = 대상 요소들
  // 잠깐 짓는 표정: ouch 아픔, glad 기쁨
  fx.mood = (e, cls, ms) => { clearTimeout(e['t' + cls]); e.classList.add(cls); e['t' + cls] = setTimeout(() => e.classList.remove(cls), ms / fx.speed); };
  fx.play = async (skill, from, to, impact) => {
    from.classList.add('acting');
    try { return await act(skill, from, to, impact); } finally { from.classList.remove('acting'); }
  };
  const act = async (skill, from, to, impact) => {
    const first = to[0] || from;
    switch (skill) {
      case 'slash': case 'axe': return melee(from, first, false, () => { slash(first); impact(); });
      case 'smash': case 'crush': return melee(from, first, true, () => { slash(first, true); crack(first); burst(first, 'dust', 9, 15); flash('#ffe0a0', .4); zoom(first); fx.shake(9); impact(); });
      case 'duo': fx.sound('duo'); dim(.75, 2000); gather(from, '#ffd24a', 600); { const mate = document.querySelector('.unit.rina'); for (const u of [from, mate]) if (u) { circle(u, '#ffd76a'); pillar(u, true); } } await wait(620); return melee(from, first, true, () => { slash(first, true, '#ffd23c'); crack(first, '#ffc83c'); pillar(first, true); burst(first, 'gold', 18, 16); flash('#fff3b0', .5, 420); zoom(first, 1.12, 600); fx.shake(12); impact(); });
      case 'flame': { // 세라의 불꽃이 카이의 칼에 옮겨붙고, 불꽃 칼로 내려친다
        const mate = document.querySelector('.unit.sera'); dim(.8, 2700); circle(from, '#ff9a4a'); if (mate) { circle(mate, '#d0a8ff'); arm(mate, [0, -38, -30, 0], 620); await wait(260); await shoot(mate, from, 'flame', 40, 380); }
        fx.sound('fire'); from.classList.add('ablaze'); gather(from, '#ff9a3c', 400); burst(from, 'ember', 14, 14, 40); flash('#ff9a4a', .3); await wait(380);
        await melee(from, first, true, () => { slash(first, true, '#ff5a2c'); blast(first); setTimeout(() => blast(first), 130 / fx.speed); crack(first); burst(first, 'ember', 22, 20, 30); flash('#ffb04a', .55, 420); zoom(first, 1.12, 600); fx.sound('fire'); fx.shake(13); impact(); });
        from.classList.remove('ablaze'); return; }
      case 'vow': { // 카이와 리나가 빛의 원을 펼치고 모두를 감싼다
        dim(.65, 1700); const mate = document.querySelector('.unit.rina'); for (const u of [from, mate]) if (u) { circle(u, '#ffd76a'); arm(u, [0, -38, -30, 0], 900); gather(u, '#ffe08a', 500); } fx.sound('cast'); await wait(520);
        fx.sound('heal'); flash('#fff0b0', .5, 520); to.forEach((t, i) => setTimeout(() => { pillar(t, true); ring(t, 'gold'); burst(t, 'leaf', 9, 11, 44); }, i * 90 / fx.speed)); await wait(260); impact(); return wait(420); }
      case 'thunder': { // 번개가 보른의 도끼에 떨어지고, 보른이 내려찍으면 적 모두에게 번진다
        const axe = document.querySelector('.unit.born'); dim(.85, 2700); await cast(from); if (!axe) { impact(); return; }
        fx.sound('bolt'); strike(axe); flash('#d8ccff', .5, 340); axe.classList.add('charged'); gather(axe, '#a8c8ff', 480); circle(axe, '#a8c8ff'); burst(axe, 'orb', 12); await wait(480);
        await melee(axe, to[Math.floor(to.length / 2)] || first, true, () => { fx.sound('bolt'); to.forEach(t => { strike(t); crack(t, '#8a9aff'); burst(t, 'orb', 10, 14); }); flash('#e8e0ff', .6, 420); fx.shake(15); impact(); });
        axe.classList.remove('charged'); return; }
      case 'bite': fx.sound('growl'); return melee(from, first, from.classList.contains('big'), () => { slash(first, false, '#ff5a5a'); if (from.classList.contains('big')) fx.shake(9); impact(); });
      case 'sweep': fx.sound('taunt'); await anim(pic(from), [{ transform: 'none' }, { transform: 'translateY(-42px)' }, { transform: 'none' }], 460, { easing: 'ease-in-out' })?.finished; to.forEach(t => { crack(t); burst(t, 'dust', 7, 16); }); flash('#ff7a5a', .35); fx.shake(13); impact(); return wait(250);
      case 'breath': { // 용의 불숨: 모두에게 불덩이가 쏟아진다
        fx.sound('taunt'); dim(.6, 1700); gather(from, '#ff8a3c', 600); circle(from, '#ff8a4a'); await anim(pic(from), [{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.06)' }, { transform: 'translateY(-4px) scale(1.03) rotate(-4deg)' }], 620)?.finished;
        flash('#ff6a2c', .45, 500); if (GL.on && !calm) { const m = spot(from); m.y -= m.w * .02; m.x -= m.w * .2; to.forEach(t => GL.jet(m, spot(t))); } else for (let i = 0; i < 3; i++) to.forEach(t => setTimeout(() => shoot(from, t, 'flame', 44, 330), i * 90 / fx.speed)); await wait(430);
        fx.sound('fire'); to.forEach(t => { blast(t, .55); burst(t, 'ember', 9, 14, 20); }); fx.shake(14); impact(); return wait(320); }
      case 'fire': await cast(from); await shoot(from, first, 'flame', 48, 330); fx.sound('fire'); blast(first); crack(first); flash('#ff9a4a', .45); zoom(first, 1.05); burst(first, 'ember', 16, 18, 26); fx.shake(6); impact(); return wait(200);
      case 'spark': await cast(from); await shoot(from, first, 'orb', 26, 260); hit(first, '#8a5cf0', '#e0ccff', .8); burst(first, 'orb', 8); impact(); return wait(150);
      case 'light': await cast(from); await shoot(from, first, 'glow', 30, 230); fx.sound('light'); hit(first, '#ffcf4a', '#fff6c8', .85); burst(first, 'glow', 9); impact(); return wait(150);
      case 'freeze': await cast(from); await shoot(from, first, 'ice', 28, 280); fx.sound('ice'); crystal(first); flash('#bfeaff', .4); burst(first, 'ice', 14, 16); impact(); return wait(200);
      case 'bolt': await cast(from); fx.sound('bolt'); dim(.55, 700); flash('#d8ccff', .4, 340); to.forEach((t, i) => i ? setTimeout(() => strike(t), i * 80 / fx.speed) : strike(t)); fx.shake(7); to.forEach(t => burst(t, 'orb', 8)); impact(); return wait(250);
      case 'heal': case 'healall': case 'potion': await cast(from); fx.sound('heal'); to.forEach(t => { pillar(t); circle(t, '#8ffbd0'); burst(t, 'leaf', 10, 11, 44); }); impact(); return wait(250);
      case 'guard': fx.sound('guard'); ring(from, 'mp'); impact(); return wait(250);
      case 'cover': fx.sound('guard'); anim(pic(from), [{ transform: 'none' }, { transform: `translateX(${(spot(first).x - spot(from).x) * .55}px)` }, { transform: 'none' }], 620); ring(first, 'gold'); impact(); return wait(450);
      case 'taunt': fx.sound('taunt'); ring(from, 'red'); arm(from, [0, -60, 0, -60, 0], 520); anim(pic(from), [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 480); impact(); return wait(400);
      default: impact(); return wait(350);
    }
  };
  fx.hurt = (e, side, big) => {
    fx.mood(e, 'ouch', big ? 1100 : 800); if (big && fx.volume > 0) navigator.vibrate?.(28); // 크게 맞으면 폰이 짧게 울린다
    anim(pic(e), [{ transform: 'none', filter: 'brightness(2.6)' }, { transform: `translateX(${side * (big ? 24 : 13)}px) rotate(${side * (big ? 8 : 4)}deg)`, filter: 'brightness(1)' }, { transform: 'none', filter: 'none' }], big ? 380 : 270);
    burst(e, 'spark', big ? 10 : 6, 9);
  };
  // 쓰러진 자리에서 빛과 연기가 흩어진다
  fx.fall = e => { if (GL.on && !calm && e) GL.soul(spot(e)); };
  fx.party = () => { if (GL.on && !calm) GL.party(); };
  fx.wait = wait; fx.unlockAudio = audio; fx.state = () => ac && ac.state; fx.bus = () => ac && { ac, out };
  // 다른 앱으로 가면 소리를 멈추고, 돌아오면 잇는다
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); }); fx.names = Object.keys(SOUNDS);
  return fx;
})();
