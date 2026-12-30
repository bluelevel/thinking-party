// 배경 음악. 파일 없이 그 자리에서 합성한다. 장면마다 화음, 가락, 빠르기가 다르다.
// 숫자는 음계의 몇 번째 음인지다(0이 으뜸음, 7이 한 옥타브 위). null은 쉼.
window.Music = (() => {
  const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], _ = null;
  // key 으뜸음(Hz), beat 여덟 칸이 한 마디, chords 여덟 마디의 화음, tune 네 마디 가락을 두 번(두 번째는 tune2)
  const SONGS = {
    title: { key: 220, scale: MAJOR, bpm: 84, chords: [0, 4, 5, 3, 0, 4, 3, 4], arp: [0, 2, 4, 7, 4, 2], lead: 'sine',
      tune: [4, _, _, 2, 4, _, 7, _, 6, _, _, 4, _, _, _, _, 5, _, _, 4, 2, _, 4, _, 3, _, _, _, 2, _, 1, _], tune2: [4, _, _, 2, 4, _, 7, _, 8, _, _, 6, _, _, 4, _, 5, _, 7, _, 9, _, 7, _, 8, _, _, _, _, _, _, _] },
    forest: { key: 146.8, scale: DORIAN, bpm: 112, drum: 1, chords: [0, 0, 3, 3, 6, 6, 0, 4], arp: [0, 4, 7, 4], lead: 'triangle',
      tune: [7, _, 8, 9, _, 8, 7, _, 4, _, _, _, 6, _, 7, _, 7, _, 8, 9, _, 10, 9, _, 7, _, _, _, _, _, _, _], tune2: [11, _, 10, 9, _, 8, 9, _, 7, _, _, _, 6, _, 4, _, 6, _, 7, 8, _, 7, 6, _, 7, _, _, _, _, _, _, _] },
    swamp: { key: 130.8, scale: MINOR, bpm: 92, drum: 1, chords: [0, 0, 5, 5, 3, 3, 4, 4], arp: [0, 7, 4, 2], lead: 'sine',
      tune: [_, _, 7, _, _, 9, _, _, 8, _, _, _, 7, _, _, _, _, _, 5, _, _, 7, _, _, 4, _, _, _, _, _, _, _], tune2: [_, _, 7, _, _, 9, _, _, 11, _, _, _, 10, _, _, _, _, _, 8, _, _, 6, _, _, 7, _, _, _, _, _, _, _] },
    bridge: { key: 164.8, scale: MINOR, bpm: 124, drum: 2, chords: [0, 5, 2, 6, 0, 5, 3, 4], arp: [0, 4, 7, 4], lead: 'triangle',
      tune: [7, _, 7, 8, 9, _, 8, 7, 9, _, _, _, 7, _, _, _, 9, _, 9, 10, 11, _, 10, 9, 8, _, _, _, 6, _, _, _], tune2: [7, _, 7, 8, 9, _, 11, _, 12, _, _, 11, 9, _, _, _, 10, _, 9, _, 8, _, 9, _, 8, _, _, _, 4, _, 6, _] },
    cave: { key: 138.6, scale: MINOR, bpm: 88, drum: 1, chords: [0, 0, 5, 5, 6, 6, 4, 4], arp: [0, 4, 9, 7, 11, 7, 9, 4], lead: 'sine',
      tune: [11, _, _, _, 9, _, _, _, 7, _, _, _, _, _, _, _, 12, _, _, _, 9, _, _, _, 10, _, _, _, _, _, _, _], tune2: [11, _, _, _, 13, _, _, _, 14, _, _, _, 11, _, _, _, 12, _, _, _, 10, _, _, _, 11, _, _, _, _, _, _, _] },
    peak: { key: 146.8, scale: MINOR, bpm: 136, drum: 2, chords: [0, 0, 5, 6, 0, 0, 3, 4], arp: [0, 2, 4, 2], lead: 'sawtooth',
      tune: [7, _, _, 7, 8, _, 9, _, 11, _, _, 9, 8, _, _, _, 12, _, _, 11, 9, _, 8, _, 10, _, _, 8, 6, _, _, _], tune2: [7, _, _, 7, 8, _, 9, _, 11, _, _, 12, 14, _, _, _, 12, _, 11, _, 9, _, 10, _, 11, _, _, _, 8, _, 6, _] },
    camp: { key: 196, scale: MAJOR, bpm: 72, chords: [0, 5, 3, 4, 0, 5, 1, 4], arp: [0, 4, 7, 9, 7, 4], lead: 'sine',
      tune: [_, _, 4, _, 7, _, _, _, 5, _, _, _, 4, _, _, _, _, _, 3, _, 5, _, _, _, 4, _, _, _, _, _, _, _], tune2: [_, _, 4, _, 7, _, 9, _, 8, _, _, _, 7, _, _, _, _, _, 5, _, 3, _, 1, _, 2, _, _, _, _, _, _, _] },
    dawn: { key: 196, scale: MAJOR, bpm: 96, chords: [0, 3, 4, 5, 3, 0, 1, 4], arp: [0, 2, 4, 7, 9, 7, 4, 2], lead: 'triangle',
      tune: [4, _, 5, _, 7, _, _, _, 9, _, 7, _, 5, _, _, _, 8, _, 7, _, 6, _, 8, _, 7, _, _, _, _, _, _, _], tune2: [11, _, 10, _, 9, _, 7, _, 7, _, 5, _, 4, _, _, _, 5, _, 6, _, 7, _, 8, _, 7, _, _, _, _, _, _, _] },
  };
  const M = { on: true }; let want = '', now = null, noise;
  const hz = (g, d) => g.key * 2 ** ((g.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);
  function note(b, type, f, t, len, vol, { soft = 0, cut = 0, to = b.bus } = {}) {
    const o = b.ac.createOscillator(), g = b.ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(soft ? .0001 : vol, t); if (soft) g.gain.linearRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    if (cut) { const l = b.ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); } else o.connect(g);
    g.connect(to); o.start(t); o.stop(t + len + .02); return o;
  }
  function hiss(b, t, len, vol, f) { const s = b.ac.createBufferSource(), h = b.ac.createBiquadFilter(), g = b.ac.createGain(); s.buffer = noise; h.type = 'highpass'; h.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(h); h.connect(g); g.connect(b.bus); s.start(t, Math.random() * .3); s.stop(t + len); }
  function step(b, n, t) {
    const g = b.song, sec = 30 / g.bpm, i = n % 8, bar = (n >> 3) % 8, c = g.chords[bar], half = (n >> 5) % 2, tune = (half ? g.tune2 : g.tune)[n % 32];
    if (i === 0) for (const d of [0, 2, 4]) note(b, 'sawtooth', hz(g, c + d) * (d === 2 ? 1.003 : 1), t, sec * 8.6, .028, { soft: sec * 2, cut: 620 }); // 바탕 화음
    if (i === 0 || i === 4 || g.drum && i === 6) note(b, 'triangle', hz(g, c) / 2, t, sec * (i ? 1.8 : 3), .13); // 낮은 음
    note(b, 'triangle', hz(g, c + g.arp[n % g.arp.length]) * (g.key < 180 ? 2 : 1), t, sec * 1.7, i % 2 ? .02 : .03, { to: b.wet }); // 잔잔하게 구르는 음
    if (tune !== null && tune !== undefined) note(b, g.lead, hz(g, tune) * (g.key < 180 ? 2 : 1), t, sec * 3.4, g.lead === 'sawtooth' ? .035 : .07, { soft: .02, cut: g.lead === 'sawtooth' ? 1500 : 0, to: b.wet });
    if (g.drum) { if (i === 0 || i === 4 || g.drum > 1 && i === 3) { const k = note(b, 'sine', 110, t, .2, .16); k.frequency.exponentialRampToValueAtTime(42, t + .16); } if (i === 2 || i === 6) hiss(b, t, .1, .035, 2600); if (g.drum > 1 || i % 2 === 0) hiss(b, t, .035, .014, 7000); }
  }
  function begin(k) {
    const src = FX.bus(); if (!src) return; const { ac, out } = src, bus = ac.createGain(), wet = ac.createGain(), echo = ac.createDelay(1), back = ac.createGain();
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    bus.gain.setValueAtTime(.0001, ac.currentTime); bus.gain.linearRampToValueAtTime(M.level, ac.currentTime + 1.4); bus.connect(out);
    wet.connect(bus); wet.connect(echo); echo.delayTime.value = 45 / SONGS[k].bpm; back.gain.value = .3; echo.connect(back); back.connect(echo); back.connect(bus);
    now = { k, song: SONGS[k], ac, bus, wet, n: 0, at: ac.currentTime + .15 };
  }
  function end() { if (!now) return; const { ac, bus } = now; now = null; bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setValueAtTime(bus.gain.value, ac.currentTime); bus.gain.linearRampToValueAtTime(0, ac.currentTime + .8); setTimeout(() => bus.disconnect(), 1500); }
  // 조금 앞의 음까지만 미리 예약해 둔다
  function tick() {
    const live = M.on && want && FX.volume > 0 && FX.state() === 'running'; if (now && (!live || now.k !== want)) end(); if (!live) return; if (!now) begin(want); if (!now) return;
    if (now.at < now.ac.currentTime) now.at = now.ac.currentTime + .05; // 화면을 벗어났다 돌아온 경우
    while (now.at < now.ac.currentTime + .5) { step(now, now.n++, now.at); now.at += 30 / now.song.bpm; }
  }
  M.level = 1.2; M.songs = Object.keys(SONGS); M.step = step; M.SONGS = SONGS;
  M.play = k => { want = SONGS[k] ? k : ''; }; M.set = v => { M.on = v; tick(); };
  setInterval(tick, 160);
  return M;
})();
