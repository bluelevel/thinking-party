// 게임 규칙. 화면도 AI도 모르는 순수 로직이다. 데미지, 가능한 행동, 기억 기록은 전부 여기서 정한다.
(function (root) {
  // skill: cost = MP, cd = 쓴 뒤 쉬어야 하는 라운드 수, to = enemy|ally|self|enemies|allies, pow = 배율, heal = 회복량
  const SKILLS = {
    slash:   { name: '베기',       cost: 0,  to: 'enemy',   pow: 1 },
    smash:   { name: '강타',       cost: 6, cd: 2,  to: 'enemy',   pow: 1.8 },
    cover:   { name: '감싸기',     cost: 0, cd: 1,  to: 'other',   note: '이번 라운드에 그 동료가 받을 공격을 대신 맞는다' },
    potion:  { name: '물약',       cost: 0,  to: 'ally',    heal: 40, item: true },
    heal:    { name: '치유',       cost: 6, cd: 1,  to: 'ally',    heal: 38 },
    healall: { name: '모두 치유',  cost: 13, cd: 3, to: 'allies',  heal: 20 },
    light:   { name: '빛의 화살',  cost: 0, magic: true,  to: 'enemy',   pow: 1 },
    axe:     { name: '도끼질',     cost: 0,  to: 'enemy',   pow: 1 },
    crush:   { name: '분쇄',       cost: 7, cd: 2,  to: 'enemy',   pow: 2, recoil: 8 },
    taunt:   { name: '도발',       cost: 3, cd: 1,  to: 'self',    note: '동료를 노리는 적의 공격을 모두 대신 맞아 동료를 지킨다. 피해는 절반만 받는다' },
    spark:   { name: '마력탄',     cost: 0, magic: true,  to: 'enemy',   pow: 0.7 },
    fire:    { name: '화염구',     cost: 8, magic: true, cd: 1,  to: 'enemy',   pow: 1.7 },
    bolt:    { name: '연쇄 번개',  cost: 12, magic: true, cd: 3, to: 'enemies', pow: 0.95 },
    freeze:  { name: '빙결',       cost: 9, magic: true, cd: 3,  to: 'enemy',   pow: 0.4, note: '그 적이 이번 라운드에 공격하지 못하게 막아 동료를 지킨다' },
    // 합동기: 짝(with)이 살아 있고, 짝의 호감도가 trust 이상일 때만 쓸 수 있다
    // shield 준 피해 중 보호막이 되는 비율, oath 이번 라운드 아군이 받는 피해 감소, shock 이번 라운드 적의 공격 약화
    duo:     { name: '합동기 방패와 빛', cost: 8, magic: true, cd: 3, to: 'enemy', pow: 2.3, with: 'rina', trust: 60, shield: .35, note: '준 피해의 35%만큼 아군 모두에게 보호막을 씌운다(두 라운드 동안)' },
    flame:   { name: '합동기 불꽃의 검', cost: 10, magic: true, cd: 3, to: 'enemy', pow: 2.9, with: 'sera', trust: 70, note: '세라의 불꽃을 두른 칼로 벤다' },
    vow:     { name: '합동기 수호의 맹세', cost: 12, magic: true, cd: 4, to: 'allies', heal: 24, with: 'rina', trust: 90, oath: true, note: '이번 라운드에 아군 모두가 받는 피해를 40% 줄인다' },
    thunder: { name: '합동기 천둥 도끼', cost: 14, magic: true, cd: 4, to: 'enemies', pow: 1.25, with: 'born', trust: 65, shock: true, note: '이번 라운드에 맞은 적의 공격을 30% 약하게 만들어 동료를 지킨다' },
    guard:   { name: '방어',       cost: 0,  to: 'self',    note: '자신이 받는 피해만 절반으로 줄이고 MP를 4 회복한다. 동료는 지켜 주지 못한다' },
  };

  const PARTY = [
    { id: 'kai',  name: '카이', job: '검사',   max: 92,  mmax: 24, atk: 17, skills: ['slash', 'smash', 'cover', 'potion', 'guard', 'flame', 'vow'] },
    { id: 'rina', name: '리나', job: '치유사', max: 64,  mmax: 44, atk: 10, skills: ['heal', 'healall', 'light', 'guard'],
      rel: { kai: 70, born: 25, sera: 55 }, mem: [
        { t: '예전에 카이가 불타는 마을에서 나를 업고 나왔다', w: 5, n: 1, j: 1, core: true }, 
        { t: '보른이 나를 "겁쟁이"라고 불렀다', w: 5, n: 1, j: 1, core: true, about: 'born', soft: '보른이 나를 "겁쟁이"라고 부른 적이 있지만, 이제는 웃으며 놀릴 수 있다' }] },
    { id: 'born', name: '보른', job: '전사',   max: 112, mmax: 20, atk: 18, skills: ['axe', 'crush', 'taunt', 'duo', 'guard'],
      rel: { kai: 55, rina: 30, sera: 45 }, mem: [
        { t: '리나가 지난 전투에서 도망치려 했다', w: 5, n: 1, j: 1, core: true, about: 'rina', soft: '리나가 도망치려던 적도 있지만, 누구보다 용감하다는 걸 이제 안다' }, 
        { t: '카이와 술 내기에서 졌다', w: 5, n: 1, j: 1, core: true }] },
    { id: 'sera', name: '세라', job: '마법사', max: 60,  mmax: 46, atk: 18, skills: ['fire', 'bolt', 'freeze', 'spark', 'thunder', 'guard'],
      rel: { kai: 50, rina: 60, born: 40 }, mem: [
        { t: '카이의 무모한 작전 때문에 한 번 크게 다쳤다', w: 5, n: 1, j: 1, core: true, about: 'kai', soft: '카이의 작전 때문에 다친 적이 있지만, 카이가 밤새 자책한 것도 안다' }, 
        { t: '리나가 밤새 간호해 줬다', w: 5, n: 1, j: 1, core: true }] },
  ];

  // 적의 특징. armor: 칼과 도끼가 절반만 통함, fiery: 불에 강하고 얼음에 약함, poison: 맞으면 두 라운드 동안 독,
  // drain: 준 피해의 절반만큼 회복, rage: 체력이 40% 아래면 더 세짐, sweep: 전체 공격 확률, breath: 전체 공격이 불숨
  // aim: 기본 작전에서 노리는 상대 (weak 약한 사람, healer 치유사, 없으면 가장 아프게 한 사람), big: 큰 그림
  // ahead: 앞 모닥불에서 다음 길을 알려 주는 말
  const STAGES = [
    { key: 'forest', name: '어스름 숲길', foes: [
      { id: 'wolf1',  name: '잿빛 늑대',     kind: 'wolf',   max: 82, atk: 22, aim: 'weak' },
      { id: 'wolf2',  name: '외눈 늑대',     kind: 'wolf',   max: 82, atk: 22 },
      { id: 'shaman', name: '고블린 주술사', kind: 'shaman', max: 98, atk: 20, sweep: 0.4, aim: 'healer' } ] },
    { key: 'swamp', name: '반딧불 늪', ahead: '내일은 독버섯이 사는 반딧불 늪을 지나야 한다. 독에 걸리면 치유로 풀 수 있다.', foes: [
      { id: 'mush1',  name: '독버섯',        kind: 'mush',   max: 72, atk: 17, poison: true, aim: 'weak' },
      { id: 'toad',   name: '늪 두꺼비',     kind: 'toad',   max: 190, atk: 31, big: true },
      { id: 'mush2',  name: '점박이버섯',    kind: 'mush',   max: 72, atk: 17, poison: true, aim: 'healer' } ] },
    { key: 'bridge', name: '무너진 다리', ahead: '내일은 무너진 다리를 지키는 트롤과 싸워야 한다.', foes: [
      { id: 'troll',  name: '이끼 트롤',     kind: 'troll',  max: 315, atk: 45, sweep: 0.3, big: true },
      { id: 'goblin', name: '고블린 척후병', kind: 'goblin', max: 108, atk: 27, aim: 'weak' } ] },
    { key: 'cave', name: '수정 동굴', ahead: '내일은 수정 동굴로 들어간다. 골렘은 몸이 단단해 칼과 도끼가 잘 안 통하고 마법이 잘 통한다.', foes: [
      { id: 'bat1',   name: '흡혈 박쥐',     kind: 'bat',    max: 86, atk: 24, drain: true, aim: 'weak' },
      { id: 'golem',  name: '수정 골렘',     kind: 'golem',  max: 215, atk: 40, armor: true, sweep: 0.3, big: true },
      { id: 'bat2',   name: '찢긴날개 박쥐', kind: 'bat',    max: 86, atk: 24, drain: true, aim: 'healer' } ] },
    { key: 'peak', name: '재의 봉우리', ahead: '내일은 마지막 싸움이다. 재의 봉우리에서 숲과 마을을 태운 용과 맞선다. 용은 불에 강하고 얼음에 약하다.', foes: [
      { id: 'ember',  name: '불씨 정령',     kind: 'ember',  max: 104, atk: 27, fiery: true, aim: 'healer' },
      { id: 'dragon', name: '재의 용',       kind: 'dragon', max: 420, atk: 49, fiery: true, sweep: 0.45, breath: true, rage: true, big: true } ] },
  ];
  // 여행을 거듭할수록 적이 강해진다. 회차별 체력 상승 비율이고, 공격력은 그 0.4배만큼 오른다.
  // 완주 비율이 회차마다 고르게 떨어지도록 모의 여행으로 맞춘 값이다. 2~3회차는 합동기가 풀려 일행이 강해지는 만큼 크게 오른다. 표가 끝나면 회차마다 NEXT씩 더 오른다.
  const HARDER = [0, .11, .215, .26, .29, .305, .32, .335], NEXT = .01;
  const harder = s => { const n = s.journey - 1, end = HARDER.length - 1, k = HARDER[Math.min(n, end)] + Math.max(0, n - end) * NEXT; return { hp: 1 + k, atk: 1 + k * .4 }; };
  const LAST = STAGES.length - 1, POISON = 7;
  // 적의 특징에 따라 기술이 얼마나 통하는지
  const effect = (k, f) => (f.armor && !SKILLS[k].magic ? .5 : 1) * (f.fiery ? { fire: .5, flame: .7, freeze: 2.5 }[k] || 1 : 1);

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  // 받침에 맞는 조사. josa('보른', '이가') → '보른이'
  function josa(w, pair) {
    const c = w.charCodeAt(w.length - 1) - 0xac00;
    const batchim = c >= 0 && c < 11172 && c % 28 > 0;
    return w + (batchim ? pair[0] : pair[1]);
  }

  function newGame(seed, journey = 1) {
    const s = { seed: seed || 1, journey, stage: 0, round: 0, potions: 2, order: '', campTalk: {}, duos: {}, foes: [],
      party: PARTY.map(p => ({ ...p, side: 'ally', rel: { ...p.rel }, mem: (p.mem || []).map(m => ({ ...m })), hp: p.max, mp: p.mmax })) };
    startStage(s, 0);
    return s;
  }
  function rnd(s) { // 시드 난수: 같은 시드면 같은 전투
    s.seed = (s.seed * 1664525 + 1013904223) % 4294967296;
    return s.seed / 4294967296;
  }
  function startStage(s, n) {
    s.stage = n; s.round = 0; s.campTalk = {};
    for (const p of s.party) { // 스테이지를 넘을 때마다 조금씩 강해진다
      const base = PARTY.find(x => x.id === p.id), max = Math.round(base.max * (1 + .06 * n)), grown = max - p.max;
      p.level = n + 1; p.max = max; p.atk = Math.round(base.atk * (1 + .06 * n)); if (p.hp > 0) p.hp = Math.min(max, p.hp + Math.max(0, grown));
      p.cd = {}; p.last = ''; p.poison = p.shield = p.shieldFor = 0;
    }
    const k = harder(s);
    s.foes = STAGES[n].foes.map(f => { const max = Math.round(f.max * k.hp); return { ...f, side: 'foe', max, hp: max, atk: Math.round(f.atk * k.atk) }; });
    startRound(s);
  }
  const all = s => [...s.party, ...s.foes];
  const get = (s, id) => all(s).find(u => u.id === id);
  const live = list => list.filter(u => u.hp > 0);

  function startRound(s) {
    s.round++; const ev = [];
    for (const p of live(s.party)) if (p.poison) { // 독만으로는 쓰러지지 않는다
      const n = Math.min(POISON, p.hp - 1); p.poison--; p.hp -= n;
      if (n) ev.push({ type: 'dmg', to: p.id, n, poison: true });
    }
    for (const u of all(s)) { u.guard = u.taunt = u.frozen = u.oath = u.shocked = false; u.coverBy = null; u.thanked = [];
      if (u.shield && --u.shieldFor <= 0) u.shield = 0;
      for (const k in u.cd ||= {}) if (u.cd[k] > 0) u.cd[k]--;
    }
    setPlan(s, rulePlan(s));
    return ev;
  }

  // ---- 적의 작전 ----
  const canSweep = f => !!f.sweep && !cooling(f, 'sweep');
  // AI가 없을 때 쓰는 기본 작전. 적마다 노리는 기준이 다르다.
  function rulePlan(s) {
    const t = live(s.party), plan = {};
    const weak = [...t].sort((a, b) => a.hp - b.hp)[0], any = t[Math.floor(rnd(s) * t.length)];
    for (const f of live(s.foes)) {
      const grudge = t.filter(p => (f.hurtBy || {})[p.id]).sort((a, b) => f.hurtBy[b.id] - f.hurtBy[a.id])[0];
      const healer = t.find(p => p.id === 'rina');
      let p = any, why = '눈에 띄는 녀석부터 문다.';
      if (rnd(s) < 0.65) {
        if (f.aim === 'weak') { p = weak; why = '제일 약해진 녀석을 노린다.'; }
        else if (f.aim === 'healer' && healer) { p = healer; why = '치료하는 녀석부터 없앤다.'; }
        else if (grudge) { p = grudge; why = '나를 가장 아프게 한 녀석에게 갚아 준다.'; }
      }
      plan[f.id] = canSweep(f) && rnd(s) < f.sweep ? { sweep: true, thought: f.breath ? '모조리 태워 버린다.' : '한꺼번에 쓸어버린다.' } : { target: p.id, thought: why };
    }
    return plan;
  }
  // 작전을 검사해서 적용한다. 한 사람에게는 최대 둘까지만 몰릴 수 있다(한 라운드 만에 쓰러지는 것을 막는다).
  function setPlan(s, plan) {
    const count = {}, t = live(s.party), taken = [];
    for (const f of live(s.foes)) {
      const p = plan[f.id] || {};
      if (p.sweep && canSweep(f)) { f.intent = { sweep: true }; taken.push(f.id); continue; }
      let to = t.find(x => x.id === p.target), kept = !!to;
      if (!to || (count[to.id] || 0) >= 2) { kept = false; to = t.filter(x => x !== to).sort((a, b) => (count[a.id] || 0) - (count[b.id] || 0) || a.hp - b.hp)[0] || t[0]; }
      count[to.id] = (count[to.id] || 0) + 1;
      f.intent = { target: to.id }; if (kept) taken.push(f.id);
    }
    return taken; // 생각한 그대로 받아들여진 적들
  }

  const cooling = (u, k) => (u.cd && u.cd[k]) || 0; // 다시 쓰려면 남은 라운드
  function duoReady(s, u, k) {
    const sk = SKILLS[k]; if (!sk.with) return true;
    const mate = get(s, sk.with);
    return mate.hp > 0 && mate.rel[u.id] >= sk.trust;
  }
  function unlock(s, ev) {
    for (const u of s.party) for (const k of u.skills) {
      const sk = SKILLS[k]; if (!sk.with || s.duos[k] || get(s, sk.with).rel[u.id] < sk.trust) continue;
      s.duos[k] = true;
      ev.push({ type: 'unlock', skill: k, text: `${josa(get(s, sk.with).name, '이가')} ${josa(u.name, '을를')} 믿게 됐다. 이제 ${josa(sk.name, '을를')} 쓸 수 있다!` });
    }
    return ev;
  }

  // 이 공격으로 쓰러뜨릴 확률. 피해는 0.9~1.1배로 흔들리고 10%는 치명타(1.5배)다. perform, hurt와 같은 식이어야 한다
  function killChance(d, hp) {
    const over = need => clamp((1.1 - need) / .2, 0, 1), h = hp - .5; // 반올림해서 hp 이상이면 쓰러진다
    return .9 * over(h / d) + .1 * over(h / d / 1.5);
  }
  const killHint = p => p >= .995 ? '처치 확실' : p >= .01 ? `처치 확률 ${Math.round(p * 100)}%` : '';
  // 지금 이 캐릭터가 할 수 있는 행동 전부. AI는 이 목록 밖의 행동을 고를 수 없다.
  function legal(s, id) {
    const u = get(s, id), out = [];
    if (!u || u.hp <= 0) return out;
    const foes = live(s.foes), allies = live(s.party);
    for (const k of u.skills) {
      const sk = SKILLS[k];
      if (u.mp < sk.cost || cooling(u, k) || (sk.item && !s.potions) || !duoReady(s, u, k)) continue;
      const cost = sk.cost ? `, MP ${sk.cost} 소모` : '';
      if (sk.to === 'enemy') for (const f of foes) {
        const e = effect(k, f), raw = u.atk * sk.pow * e, d = Math.round(raw), kill = killChance(raw, f.hp);
        out.push({ id: `${k}:${f.id}`, skill: k, target: f.id, kill, label: `${sk.name} → ${f.name}`,
          hint: (killHint(kill) ? killHint(kill) + ', ' : '') + `피해 약 ${d}` + (e < 1 ? ', 잘 통하지 않음' : e > 1 ? ', 약점이라 크게 통함' : '') + (sk.recoil ? `, 자신도 ${sk.recoil} 피해` : '') + (sk.note ? `, ${sk.note}` : '') + cost });
      }
      else if (sk.to === 'ally' || sk.to === 'other') for (const a of allies) {
        if (sk.to === 'other' && a.id === id) continue;
        if (sk.heal && a.hp >= a.max) continue;
        out.push({ id: `${k}:${a.id}`, skill: k, target: a.id, label: `${sk.name} → ${a.id === id ? '자신' : a.name}`,
          hint: (sk.heal ? `HP ${a.hp} → ${Math.min(a.max, a.hp + sk.heal)}` : sk.note) + cost });
      }
      else {
        if (sk.to === 'allies' && !sk.oath && allies.every(a => a.hp >= a.max)) continue;
        const falls = sk.to === 'enemies' ? foes.map(f => [f, killChance(u.atk * sk.pow * effect(k, f), f.hp)]).filter(x => x[1] >= .01) : [];
        out.push({ id: k, skill: k, target: null, label: sk.name, falls: falls.map(([f, p]) => [f.id, p]),
          hint: (sk.pow ? `모든 적에게 피해 약 ${Math.round(u.atk * sk.pow)}` + falls.map(([f, p]) => `, ${f.name} ${killHint(p)}`).join('') : sk.heal ? `모든 아군 HP ${sk.heal} 회복` : sk.note) + (sk.note && (sk.pow || sk.heal) ? `, ${sk.note}` : '') + cost });
      }
    }
    return out;
  }

  // ---- 기억 ----
  // 기억 하나 = { t: 내용, w: 중요도 1~5, n: 겪은 횟수, j: 몇 번째 여행, k: 같은 일끼리 묶는 이름 }
  // 중요도 4 이상은 "소중한 추억"으로 오래 남고, 그 아래는 "최근 기억"으로 사소한 것부터 잊는다.
  const TREASURE = 4, KEEP = 6, RECENT = 4;
  const precious = m => m.w >= TREASURE;
  const journeyOf = new WeakMap(); // 캐릭터 → 지금 몇 번째 여행인지
  function remember(u, text, w = 2, k = '', ev) {
    if (!u.mem) return;
    const j = journeyOf.get(u) || 1, old = u.mem.find(m => !m.core && (k ? m.k === k : m.t === text));
    const was = old && precious(old), m = old || { t: text, w, n: 0, j, k };
    m.t = text; m.n++; m.j = j; m.w = Math.max(m.w, w);
    if (m.w === 3 && m.n >= 2) m.w = 4; // 꽤 큰일이 되풀이되면 소중한 추억이 된다
    if (old) u.mem.splice(u.mem.indexOf(old), 1);
    u.mem.push(m); // 배열 뒤쪽일수록 최근
    if (ev && precious(m) && !was) ev.push({ type: 'treasure', who: u.id, text });
    forget(u);
  }
  function forget(u) {
    for (const [group, max] of [[m => !m.core && precious(m), KEEP], [m => !m.core && !precious(m), RECENT]]) {
      const list = u.mem.filter(group);
      while (list.length > max) { // 덜 중요하고 덜 겪은 것부터, 같으면 오래된 것부터 잊는다. 방금 생긴 기억은 지키고 본다.
        const worst = list.slice(0, -1).reduce((a, b) => b.w * 10 + Math.min(b.n, 5) * 3 < a.w * 10 + Math.min(a.n, 5) * 3 ? b : a);
        list.splice(list.indexOf(worst), 1); u.mem.splice(u.mem.indexOf(worst), 1);
      }
    }
  }
  // 처음부터 있던 껄끄러운 기억도 사이가 좋아지면 다르게 떠올린다
  const recall = (u, m) => (m.soft && u.rel[m.about] >= 60 ? m.soft : m.t) + (m.n > 1 ? ` (${m.n}번)` : '');
  const memories = u => ({ treasures: u.mem.filter(precious).sort((a, b) => !!b.core - !!a.core || b.w - a.w || b.n - a.n), recent: u.mem.filter(m => !precious(m)).reverse() });
  // 기억을 글자로만 담던 예전 저장을 옮긴다
  function oldMemory(t) {
    const who = (/^(?:위급할 때 )?(카이|리나|보른|세라)[이가]/.exec(t) || [])[1], id = who && PARTY.find(p => p.name === who).id;
    if (/나 대신 맞아 줬다$/.test(t)) return { t, w: 4, n: 1, j: 1, k: 'guard:' + id };
    if (/나를 치료해 줬다$/.test(t)) return { t, w: 4, n: 1, j: 1, k: 'saved:' + id };
    return { t, w: /쓰러졌다$|무사히 마쳤다$/.test(t) ? 4 : 2, n: 1, j: 1, k: '' };
  }

  // 호감도 변화. ev를 주면 화면에 보여 줄 사건으로도 남긴다.
  function feel(u, toId, d, ev) {
    if (!u.rel || !(toId in u.rel)) return;
    const old = u.rel[toId];
    u.rel[toId] = clamp(old + d, 0, 100);
    if (ev && u.rel[toId] !== old) ev.push({ type: 'feel', who: u.id, about: toId, d: u.rel[toId] - old });
  }

  function hurt(s, from, to, n, ev) {
    const crit = rnd(s) < 0.1, block = !!(to.guard || to.taunt);
    if (crit) n *= 1.5;
    if (block) n *= 0.5;
    if (to.oath) n *= 0.6;
    n = Math.max(1, Math.round(n));
    const soak = Math.min(to.shield || 0, n); // 보호막이 먼저 깎인다
    if (soak) { to.shield -= soak; n -= soak; }
    to.hp = Math.max(0, to.hp - n);
    if (to.side === 'foe') { to.hurtBy ||= {}; to.hurtBy[from.id] = (to.hurtBy[from.id] || 0) + n; }
    ev.push({ type: 'dmg', from: from.id, to: to.id, n, crit, block, soak });
    if (to.rage && !to.raging && to.hp > 0 && to.hp < to.max * .4) { to.raging = true; ev.push({ type: 'rage', to: to.id, text: `${josa(to.name, '이가')} 분노했다! 공격이 더 거세진다.` }); }
    if (from.poison && from.side === 'foe' && to.hp > 0 && !block && n) { to.poison = 2; ev.push({ type: 'poison', to: to.id, text: `${josa(to.name, '이가')} 독에 걸렸다.` }); }
    if (from.drain && from.hp > 0) { const g = Math.min(Math.round(n / 2), from.max - from.hp); from.hp += g; if (g) ev.push({ type: 'heal', from: from.id, to: from.id, n: g }); }
    if (to.hp === 0) {
      ev.push({ type: 'down', to: to.id, text: `${josa(to.name, '이가')} 쓰러졌다.` });
      if (to.side === 'ally') for (const c of s.party) if (c.id !== to.id) remember(c, `${josa(to.name, '이가')} ${from.name}의 공격에 쓰러졌다`, 4, 'down:' + to.id, ev);
      if (to.side === 'ally') remember(to, `나는 ${from.name}의 공격에 쓰러졌다`, 3, 'fell');
    }
  }
  function mend(s, from, to, n, ev) {
    const low = to.hp / to.max < 0.4;
    const got = Math.min(n, to.max - to.hp);
    to.hp += got;
    if (to.poison && n > 18) { to.poison = 0; ev.push({ type: 'cure', to: to.id }); }
    if (got) ev.push({ type: 'heal', from: from.id, to: to.id, n: got });
    if (low && from.id !== to.id) {
      remember(to, `위급할 때 ${josa(from.name, '이가')} 나를 치료해 줬다`, 4, 'saved:' + from.id, ev); feel(to, from.id, 3, ev);
      remember(from, `위급한 ${josa(to.name, '을를')} 내가 치료했다`, 3, 'heal:' + to.id, ev); feel(from, to.id, 1, ev);
    }
  }

  function perform(s, id, actionId) {
    const a = legal(s, id).find(x => x.id === actionId);
    if (!a) throw new Error(`불가능한 행동: ${id} ${actionId}`);
    const u = get(s, id), sk = SKILLS[a.skill], ev = [{ type: 'act', from: id, to: a.target, skill: a.skill, text: `${u.name}: ${a.label}` }];
    u.mp -= sk.cost; u.last = a.label;
    if (sk.cd) (u.cd ||= {})[a.skill] = sk.cd + 1; // 이번 라운드가 끝날 때 1 줄어든다
    if (sk.item) s.potions--;
    const targets = a.target ? [get(s, a.target)] : sk.to === 'enemies' ? live(s.foes) : sk.to === 'allies' ? live(s.party) : [u];
    for (const t of targets) {
      if (sk.pow) hurt(s, u, t, u.atk * sk.pow * effect(a.skill, t) * (0.9 + rnd(s) * 0.2), ev);
      if (sk.heal) mend(s, u, t, sk.heal, ev);
    }
    if (a.skill === 'guard') { u.guard = true; u.mp = Math.min(u.mmax, u.mp + 4); }
    if (a.skill === 'taunt') u.taunt = true;
    if (a.skill === 'freeze' && targets[0].hp > 0) targets[0].frozen = true;
    if (a.skill === 'cover') targets[0].coverBy = id;
    if (sk.recoil) { u.hp = Math.max(1, u.hp - sk.recoil); ev.push({ type: 'dmg', from: id, to: id, n: sk.recoil, recoil: true }); }
    if (sk.shield) { // 준 피해에 비례해 모두에게 보호막. 남아 있던 것과는 더 큰 쪽만 남는다
      const n = Math.round(ev.reduce((x, e) => x + (e.type === 'dmg' ? e.n : 0), 0) * sk.shield);
      for (const p of live(s.party)) { p.shield = Math.max(p.shield || 0, n); p.shieldFor = 2; ev.push({ type: 'shield', to: p.id, n }); }
    }
    if (sk.oath) for (const p of targets) p.oath = true;
    if (sk.shock) for (const f of targets) if (f.hp > 0) f.shocked = true;
    if (sk.with) for (const [x, y] of [[u, get(s, sk.with)], [get(s, sk.with), u]]) remember(x, `${josa(y.name, '과와')} 힘을 합쳐 합동기를 성공시켰다`, 4, 'duo:' + y.id, ev);
    unlock(s, ev);
    return ev;
  }

  // 적의 공격이 실제로 누구에게 가는지: 도발 > 감싸기 > 원래 대상
  function realTarget(s, f) {
    if (f.intent.sweep) return null;
    const t = s.party.find(p => p.taunt && p.hp > 0);
    if (t) return t;
    let o = get(s, f.intent.target);
    if (o.hp <= 0) o = live(s.party)[0];
    const c = o && o.coverBy && get(s, o.coverBy);
    return c && c.hp > 0 ? c : o;
  }
  function foeAct(s, id) {
    const f = get(s, id), ev = [];
    if (f.hp <= 0 || !live(s.party).length) return ev;
    if (f.frozen) return [{ type: 'act', from: id, text: `${josa(f.name, '은는')} 얼어붙어 움직이지 못한다.` }];
    const pow = f.atk * (f.raging ? 1.15 : 1) * (f.shocked ? .7 : 1) * (0.85 + rnd(s) * 0.3);
    if (f.intent.sweep) {
      (f.cd ||= {}).sweep = 3; // 두 라운드 쉰다
      ev.push({ type: 'act', from: id, skill: f.breath ? 'breath' : 'sweep', text: `${f.name}: ${f.breath ? '불숨' : '전체 공격'}` });
      for (const p of live(s.party)) hurt(s, f, p, pow * 0.6, ev);
      return ev;
    }
    const orig = get(s, f.intent.target), t = realTarget(s, f);
    ev.push({ type: 'act', from: id, to: t.id, skill: 'bite', text: `${f.name} → ${t.name} 공격` });
    hurt(s, f, t, pow, ev);
    if (t !== orig && orig.hp > 0) {
      // 도발이든 감싸기든 대신 맞아 주면 크게 고마워한다. 같은 사람에게는 라운드당 한 번만.
      if (!(orig.thanked ||= []).includes(t.id)) {
        orig.thanked.push(t.id);
        remember(orig, `${josa(t.name, '이가')} ${f.name}의 공격을 나 대신 맞아 줬다`, orig.hp / orig.max < 0.5 ? 5 : 3, 'guard:' + t.id, ev);
        remember(t, `위험한 ${josa(orig.name, '을를')} 내가 막아 줬다`, 2, 'shield:' + orig.id);
        feel(orig, t.id, 5, ev); feel(t, orig.id, 1, ev);
        unlock(s, ev);
      }
    }
    return ev;
  }
  const outcome = s => !live(s.foes).length ? 'win' : !live(s.party).length ? 'lose' : null;

  // 함께 이기면 서로 조금씩 가까워진다
  function cheer(s) { for (const p of s.party) for (const k in p.rel || {}) feel(p, k, 2); return unlock(s, []); } // 새로 풀린 합동기를 돌려준다
  function rest(s) { // 모닥불에서 회복
    for (const p of s.party) {
      p.hp = Math.min(p.max, Math.max(p.hp, 0) + Math.round(p.max * 0.6));
      p.mp = Math.min(p.mmax, p.mp + Math.round(p.mmax * 0.7));
      p.guard = p.taunt = p.oath = false; p.coverBy = null; p.poison = p.shield = p.shieldFor = 0;
    }
    s.potions++;
  }
  // 모닥불 대화로 바뀌는 호감도. AI가 무엇을 제안하든 한 번에 -5~+3, 모닥불 한 번에 -8~+4까지만 반영한다.
  function talkFeel(s, id, d) {
    const used = s.campTalk[id] || 0;
    const next = clamp(used + clamp(Math.round(Number(d) || 0), -5, 3), -8, 4);
    s.campTalk[id] = next;
    feel(get(s, id), 'kai', next - used);
    return next - used;
  }

  // 저장된 내용에서 아는 값만 골라 게임을 되살린다. 능력치와 이름은 늘 지금 버전의 것을 쓴다.
  function restore(raw) {
    if (!raw || !Array.isArray(raw.party) || !Array.isArray(raw.foes)) return null;
    // 스테이지는 번호가 아니라 거기 있는 적으로 찾는다. 스테이지를 끼워 넣어도 옛 저장이 제자리로 이어진다.
    const at = STAGES.findIndex(st => st.foes.every(f => raw.foes.some(x => x && x.id === f.id))); if (at < 0) return null;
    const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d;
    const text = v => typeof v === 'string' ? v.slice(0, 160) : '';
    const s = newGame(num(raw.seed, 0, 4294967295, 1), num(raw.journey, 1, 999, 1)); startStage(s, at);
    const cds = (from, keys) => Object.fromEntries(keys.map(k => [k, num(from?.[k], 0, 9, 0)]));
    for (const p of s.party) {
      const r = raw.party.find(x => x && x.id === p.id); if (!r) return null;
      p.hp = num(r.hp, 0, p.max, p.max); p.mp = num(r.mp, 0, p.mmax, p.mmax); p.cd = cds(r.cd, p.skills); p.last = text(r.last); p.poison = num(r.poison, 0, 2, 0);
      p.shieldFor = num(r.shieldFor, 0, 2, 0); p.shield = p.shieldFor ? num(r.shield, 0, 999, 0) : 0;
      for (const k in p.rel) p.rel[k] = num(r.rel?.[k], 0, 100, p.rel[k]);
      if (Array.isArray(r.mem) && r.mem.length) {
        p.mem = p.mem.filter(m => m.core); // 처음부터 있던 기억은 늘 지금 버전의 것
        for (const m of r.mem.slice(0, 20)) {
          const t = text(typeof m === 'string' ? m : m?.t);
          if (!t || p.mem.some(x => x.t === t)) continue;
          p.mem.push(typeof m === 'string' ? oldMemory(t) : { t, w: num(m.w, 1, 5, 2), n: num(m.n, 1, 999, 1), j: num(m.j, 1, 999, 1), k: text(m.k).slice(0, 20) });
        }
        forget(p);
      }
    }
    for (const f of s.foes) {
      const r = raw.foes.find(x => x && x.id === f.id); if (!r) return null;
      f.hp = num(r.hp, 0, f.max, f.max); f.cd = cds(r.cd, ['sweep']); f.raging = !!(f.rage && r.raging); f.hurtBy = {};
      for (const p of s.party) if (num(r.hurtBy?.[p.id], 1, 9999, 0)) f.hurtBy[p.id] = num(r.hurtBy[p.id], 1, 9999, 0);
      f.intent = r.intent?.sweep && f.sweep ? { sweep: true } : { target: (s.party.find(p => p.id === r.intent?.target) || s.party[0]).id };
    }
    s.seed = num(raw.seed, 0, 4294967295, 1); s.round = num(raw.round, 1, 999, 1); s.potions = num(raw.potions, 0, 99, 0);
    for (const p of s.party) journeyOf.set(p, s.journey); s.order = text(raw.order).slice(0, 60); 
    for (const k in SKILLS) if (SKILLS[k].with && (raw.duos?.[k] || k === 'duo' && raw.duo) && s.party.some(u => u.skills.includes(k) && get(s, SKILLS[k].with).rel[u.id] >= SKILLS[k].trust)) s.duos[k] = true; // 예전 저장은 duo 하나뿐
    for (const p of s.party) if (p.rel) s.campTalk[p.id] = num(raw.campTalk?.[p.id], -8, 4, 0);
    if (raw.plots && raw.plotted === raw.round) {
      s.plotted = s.round; s.plots = {};
      for (const f of s.foes) { const r = raw.plots[f.id]; if (r) s.plots[f.id] = { thought: text(r.thought), line: text(r.line), by: r.by === 'ai' ? 'ai' : 'rule' }; }
    }
    return s;
  }
  // 기억, 호감도, 합동기를 안고 새 여행을 시작한다
  function nextJourney(old, seed) {
    const s = newGame(seed, (old.journey || 1) + 1);
    s.duos = { ...old.duos };
    for (const p of s.party) if (p.rel) {
      const o = get(old, p.id); p.rel = { ...o.rel }; p.mem = o.mem.map(m => ({ ...m }));
      journeyOf.set(p, s.journey - 1);
      remember(p, '카이와 함께 재의 용을 물리치고 여행을 무사히 마쳤다', 4, 'home');
      journeyOf.set(p, s.journey);
    }
    return s;
  }

  root.Rules = { HARDER, LAST, effect, restore, nextJourney, canSweep, setPlan, cooling, duoReady, unlock, SKILLS, STAGES, newGame, startStage, startRound, legal, perform, foeAct, realTarget, outcome, cheer, rest, talkFeel, remember, recall, memories, precious, feel, get, live, josa, clamp };
  if (typeof module !== 'undefined') module.exports = root.Rules;
})(typeof window !== 'undefined' ? window : globalThis);
