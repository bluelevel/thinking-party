// 화면과 진행 순서. 한 라운드: 카이(플레이어) → 리나 → 보른 → 세라 → 적
{
  const R = Rules, $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const FAST = new URLSearchParams(location.search).has('fast');
  if (FAST) FX.speed = 60;
  const wait = FX.wait;
  const MATES = ['rina', 'born', 'sera'];
  const SHORT = { slash: '기본 공격', smash: '큰 피해', cover: '대신 맞기', potion: 'HP +40', guard: '피해 절반' };
  const isDuo = k => !!(R.SKILLS[k] && R.SKILLS[k].with), short = k => R.SKILLS[k].name.replace('합동기 ', '');
  const TIPS = { slash: '기본 공격', smash: '큰 피해', cover: '동료가 맞을 공격을 대신 받음', potion: 'HP 40 회복', guard: '피해 절반, MP 4 회복', flame: '세라의 불꽃을 칼에 둘러 적 하나에게 아주 큰 피해', vow: '모두 HP 24 회복, 이번 라운드에 받는 피해 40% 감소' };
  const ORDERS = ['알아서 해', '한 놈만 집중 공격해', '치료를 우선해', '방어하면서 버텨'];

  let S, phase = 'title', turn = null, saved = null, view = {}, camp = null, run = 0;

  // ---- 배경 ----
  // 배경 그림은 scenery.js. 떠다니는 빛(반딧불, 불티, 꽃잎)은 장면마다 CSS가 색을 바꾼다
  function scene(k) {
    if (document.body.dataset.scene === k) return;
    document.body.dataset.scene = k; $('scene').innerHTML = Scenery.draw(k); GL.scene?.(k); tuneUp();
  }
  const tuneUp = () => Music.play(phase === 'title' ? 'title' : document.body.classList.contains('lost') ? '' : document.body.dataset.scene);
  $('motes').innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 5) % 100}%;top:${28 + i * 29 % 62}%;animation-delay:${-i * 1.7}s;animation-duration:${7 + i % 5 * 1.6}s;scale:${.6 + i % 4 * .28}"></i>`).join('');
  $('menu').innerHTML = Sprites.icon('gear');
  for (const [k, i] of [['play', 'slash'], ['minds', 'heal'], ['foes', 'foes'], ['log', 'log']]) $('tabs').querySelector(`[data-tab=${k}]`).insertAdjacentHTML('afterbegin', Sprites.icon(i));

  // ---- 그리기 ----
  const bar = (n, m, cls) => `<span class="bar ${cls || ''}"><i style="width:${n / m * 100}%"></i></span>`;
  const status = u => u.side === 'foe'
    ? (u.hp <= 0 ? '' : u.frozen ? '얼어붙음' : plotting ? '작전 짜는 중' : u.intent.sweep ? u.breath ? '불숨 준비' : '전체 공격 준비' : `${R.realTarget(S, u)?.name || ''} 노림`)
    : [u.taunt && '도발', u.guard && '방어', u.coverBy && '보호받음'].filter(Boolean).join(' ');
  const unitHtml = u => `<button type="button" class="unit ${u.kind || u.id}${u.big ? ' big' : ''}" data-id="${u.id}" tabindex="-1"><span class="fig"><i class="shade"></i><span class="pic">${Sprites.svg(u.kind || u.id, u.id)}</span></span><span class="tag"><b>${u.name}</b><span class="bar hpbar"><s></s><i></i><span class="hp"></span></span>${u.mmax ? bar(u.mp, u.mmax, 'mp') : ''}</span><span class="aim"></span></button>`;
  const aimHtml = (u, st) => { const t = u.side === 'foe' && !u.frozen && !plotting && u.hp > 0 && phase === 'battle' && !u.intent.sweep && R.realTarget(S, u); return t ? `${Sprites.face(t.id)}<span>노림</span>` : st ? `<span>${st}</span>` : ''; };
  // 얼굴 표정: 쓰러짐, 다침, 카이와 친함, 평소
  const mood = u => u.hp <= 0 ? 'down' : u.hp / u.max < .3 ? 'hurt' : u.rel?.kai >= 70 ? 'joy' : 'norm';
  const el = id => document.querySelector(`.unit[data-id="${id}"]`);
  function drawUnits() {
    document.body.dataset.phase = phase; drawPlots();
    const foes = phase === 'camp' || phase === 'end' ? [] : S.foes;
    for (const [box, list] of [['allies', S.party], ['foes', foes]]) {
      const key = list.map(u => u.id).join();
      if ($(box).dataset.key !== key) { $(box).dataset.key = key; $(box).innerHTML = list.map(unitHtml).join(''); }
      for (const u of list) {
        const e = el(u.id), [hp, mp] = e.querySelectorAll('.bar i'), st = status(u);
        e.classList.toggle('down', u.hp <= 0); e.classList.toggle('happy', phase === 'end' && !R.live(S.foes).length || phase === 'camp' && (u.id === 'kai' || mood(u) === 'joy')); e.classList.toggle('frozen', !!u.frozen); e.classList.toggle('low', u.hp > 0 && u.hp / u.max < .3); e.classList.toggle('poisoned', u.side === 'ally' && !!u.poison && u.hp > 0); e.classList.toggle('shielded', !!u.shield && u.hp > 0); e.classList.toggle('oath', !!u.oath && u.hp > 0); e.classList.toggle('shocked', !!u.shocked && u.hp > 0); e.classList.toggle('raging', !!u.raging && u.hp > 0);
        e.querySelector('.hp').innerHTML = `${u.hp}/${u.max}${u.shield && u.hp > 0 ? ` <em>+${u.shield}</em>` : ''}`;
        const aim = e.querySelector('.aim'), want = `${st}|${plotting ? 1 : 0}`; if (aim.dataset.k !== want) { aim.dataset.k = want; aim.innerHTML = aimHtml(u, st); }
        hp.style.width = e.querySelector('.hpbar s').style.width = u.hp / u.max * 100 + '%'; if (mp) mp.style.width = u.mp / u.mmax * 100 + '%';
        e.setAttribute('aria-label', `${u.name} 체력 ${u.hp}/${u.max} ${st}`);
      }
    }
    $('place').textContent = phase === 'camp' ? `모닥불, ${S.stage + 1}/${R.STAGES.length} 지나옴` : phase === 'end' ? '여행 끝' : `${S.stage + 1}. ${R.STAGES[S.stage].name}, ${S.round}라운드${S.journey > 1 ? `, ${S.journey}번째 여행` : ''}`;
    drawTurns();
  }
  function drawTurns() { // 행동 순서
    const show = phase === 'battle', camping = phase === 'camp'; $('turns').hidden = !show && !camping; $('turns').classList.toggle('route', camping);
    $('turns').setAttribute('aria-label', camping ? '여행길' : '행동 순서');
    if (camping) $('turns').innerHTML = R.STAGES.map((t, i) => { const boss = t.foes.find(f => f.big) || t.foes[0]; return `<li class="${i <= S.stage ? 'done' : i === S.stage + 1 ? 'now' : ''}" title="${t.name}">${Sprites.face(boss.kind, boss.id)}<span>${t.name}${i <= S.stage ? ' 지나옴' : i === S.stage + 1 ? ' 다음' : ''}</span></li>`; }).join('');
    if (!show) return;
    $('turns').innerHTML = [...S.party, { id: 'foes', name: '적', hp: 1 }].map(u => `<li class="${turn === u.id ? 'now' : ''} ${u.hp <= 0 ? 'out' : ''}" title="${u.name}">${u.id === 'foes' ? Sprites.icon('foes') : Sprites.face(u.id, u.id, mood(u))}<span>${u.name}</span></li>`).join('');
  }
  // 말풍선과 생각 풍선
  function bubble(id, text, think) {
    hush(); const e = el(id); if (!e) return;
    const b = document.createElement('div'); b.className = 'bubble' + (think ? ' think' : ''); b.id = 'bubble'; b.textContent = text; $('stage').append(b);
    const s = $('stage').getBoundingClientRect(), p = e.querySelector('svg').getBoundingClientRect(), x = p.left - s.left + p.width / 2;
    b.style.left = R.clamp(x - b.offsetWidth / 2, 8, s.width - b.offsetWidth - 8) + 'px';
    b.style.top = Math.max(46, p.top - s.top - b.offsetHeight - 4) + 'px'; b.style.setProperty('--tail', R.clamp(p.left - s.left + p.width / 2 - b.offsetLeft, 18, b.offsetWidth - 18) + 'px');
  }
  const hush = () => $('bubble')?.remove();
  // 기술별 쿨타임 칩
  const chips = u => `<div class="cds" aria-label="기술 쿨타임">${u.skills.map(k => {
    const sk = R.SKILLS[k], n = R.cooling(u, k), locked = !R.duoReady(S, u, k), poor = u.mp < sk.cost;
    if (!sk.cd) return '';
    const why = locked ? (R.get(S, sk.with).hp > 0 ? `${R.get(S, sk.with).name} 호감 ${sk.trust}부터` : `${R.josa(R.get(S, sk.with).name, '이가')} 쓰러짐`) : n ? `${n}라운드 뒤` : poor ? 'MP 부족' : '준비됨';
    return `<span class="${locked ? 'lock' : n ? 'cool' : poor ? 'poor' : 'ready'}" title="${sk.name}: ${why}">${Sprites.icon(k)}${sk.name.replace('합동기 ', '')}${locked ? `: ${why}` : n ? ` <b>${n}</b>` : ''}</span>`;
  }).join('')}</div>`;
  const memLi = (u, m) => `<li class="${R.precious(m) ? 'gem' : ''}">${esc(R.recall(u, m))}</li>`;
  function memHtml(u, a, b) { // 카드에는 새로 생긴 소중한 추억과 최근 기억만 조금 보인다
    const { treasures, recent } = R.memories(u), fresh = [...treasures].sort((x, y) => !!x.core - !!y.core || u.mem.indexOf(y) - u.mem.indexOf(x));
    return `<ul class="mem" aria-label="기억">${[...fresh.slice(0, a), ...recent.slice(0, b)].map(m => memLi(u, m)).join('')}</ul>`;
  }
  function openAlbum(id) {
    const u = R.get(S, id), { treasures, recent } = R.memories(u);
    const row = m => `<li class="${R.precious(m) ? 'gem' : ''}">${esc(R.recall(u, m))}<small>${m.core ? '여행 전부터' : m.j === 1 ? '첫 여행' : `${m.j}번째 여행`}</small></li>`;
    $('albumbody').innerHTML = `<h2 id="albumtitle">${u.name}의 추억 수첩</h2><h3>소중한 추억</h3><ul class="memlist">${treasures.map(row).join('')}</ul><h3>최근 기억</h3>${recent.length ? `<ul class="memlist">${recent.map(row).join('')}</ul>` : '<p class="thought">아직 없다.</p>'}<p class="thought">소중한 추억은 다음 여행에도 남는다. 최근 기억은 사소한 것부터 잊는다.</p>`;
    $('album').showModal();
  }
  $('minds').addEventListener('click', e => { const b = e.target.closest('[data-album]'); if (b) { FX.sound('click'); openAlbum(b.dataset.album); } });
  $('albumclose').addEventListener('click', () => $('album').close());
  let looking = ''; // 지금 비춰 주는 동료. 플레이어가 직접 넘기면 멈춘다
  const toCard = () => { const c = looking && $('mind-' + looking); if (c) $('minds').scrollLeft = c.offsetLeft - $('minds').firstElementChild.offsetLeft; };
  for (const k of ['pointerdown', 'touchstart']) $('minds').addEventListener(k, () => { looking = ''; }, { passive: true });
  function drawMinds() {
    const at = [$('minds').scrollLeft, ...[...$('minds').children].map(c => c.scrollTop)];
    $('minds').innerHTML = MATES.map(id => {
      const u = R.get(S, id), v = view[id] || {}, name = k => R.get(S, k).name;
      return `<article class="mind ${id} ${turn === id ? 'now' : ''} ${camp && camp.who === id ? 'sel' : ''}" id="mind-${id}"><header>${Sprites.face(id, id, mood(u))}<h3>${u.name}<small>${u.job}${u.hp <= 0 ? ', 쓰러짐' : ''}</small></h3></header>
        ${v.busy ? '<p class="thought dots">생각하는 중</p>' : v.line ? `<p class="line">“${esc(v.line)}”</p>` : '<p class="thought">차례를 기다리고 있다.</p>'}
        ${v.thought && !v.busy ? `<p class="thought">속마음: ${esc(v.thought)}</p>` : ''}
        ${v.by && !v.busy ? `<div class="meta"><span class="${v.by}">${v.by === 'ai' ? 'AI 판단' : '기본 행동'}</span>${v.label ? `<span>${esc(v.label)}</span>` : ''}${v.refuse ? '<span class="no">명령 거부</span>' : ''}${v.ms ? `<span>${(v.ms / 1000).toFixed(1)}초</span>` : ''}${v.error ? `<span>${esc(v.error)}</span>` : ''}${v.delta ? `<span>호감 ${v.delta > 0 ? '+' : ''}${v.delta}</span>` : ''}</div>` : ''}
        ${phase === 'battle' || phase === 'title' ? chips(u) : ''}
        <div class="rel">${Object.entries(u.rel).map(([k, n]) => `<span class="who">${Sprites.face(k)}${name(k)}</span>${bar(n, 100, n < 40 ? 'cold' : n >= 60 ? 'warm' : '')}<span>${Brain.relWord(n)} ${n}${gain[id + '>' + k] ? ` <b class="up">+${gain[id + '>' + k]}</b>` : ''}</span>`).join('')}</div>
        ${memHtml(u, 2, 1)}<button type="button" class="album" data-album="${id}">추억 수첩 (${R.memories(u).treasures.length})</button></article>`;
    }).join('');
    $('minds').scrollLeft = at[0]; [...$('minds').children].forEach((c, i) => { c.scrollTop = at[i + 1] || 0; }); toCard(); // 다시 그려도 보던 자리를 지킨다
  }
  const WEB = location.protocol === 'https:' && !window.claude; // 인터넷에 올린 폰 버전. AI는 Gemini만 쓸 수 있다
  function drawBrain() {
    const l = Brain.link, on = l.live;
    $('brain').className = on ? 'on' : '';
    $('brain').textContent = l.on ? (!l.use ? 'AI 꺼짐 (기본 행동)' : l.live ? `AI 켜짐: ${l.model}` : 'AI 쉬는 중 (사용량 초과)') : WEB && !Brain.hasGemini() ? '동료 판단: 기본 행동' : l.error ? `AI ${l.error}, 다시 찾기` : 'AI 연결 안 됨, 다시 찾기'; $('brain').disabled = WEB && !l.on && !Brain.hasGemini();
  }
  // 읽을 시간을 준다. 장면을 누르면 바로 넘어간다
  let skip = null;
  const read = ms => new Promise(r => { const t = setTimeout(end, ms / FX.speed); function end() { clearTimeout(t); if (skip === end) skip = null; r(); } skip = end; });
  $('stage').addEventListener('click', e => { if (!skip || e.target.closest('#menu,#tools')) return; e.stopPropagation(); skip(); }, true);
  const say = html => { $('ticker').innerHTML = html; };
  function log(text) { const li = document.createElement('li'); li.textContent = text; $('log').append(li); $('log').scrollTop = 1e6; }

  function pop(e, u) {
    const p = document.createElement('span');
    p.className = `pop ${e.type === 'heal' ? 'heal' : ''} ${e.crit ? 'crit' : ''} ${e.poison ? 'poison' : ''}`;
    if (e.type === 'shield' || e.soak && !e.n) p.classList.add('guarded');
    p.innerHTML = e.type === 'shield' ? `${e.n}<small>보호막</small>` : e.soak && !e.n ? `${e.soak}<small>보호막이 막음</small>` : `${e.type === 'heal' ? '+' : ''}${e.n}${e.crit ? '<small>치명타!</small>' : e.soak ? `<small>보호막 -${e.soak}</small>` : e.block ? '<small>막음</small>' : ''}`;
    u.append(p); setTimeout(() => p.remove(), 1100);
  }
  // 규칙이 만든 사건 목록을 움직임, 소리, 숫자로 보여 준다
  const STALE = Symbol('다른 게임을 불러옴');
  const alive = me => { if (me !== run) throw STALE; };
  // 진행 중에 다른 저장을 불러오면 옛 진행은 여기서 조용히 멈춘다
  const go = job => job.catch(e => { if (e !== STALE) throw e; });
  // 합동기 컷인: 두 사람의 얼굴과 기술 이름이 화면을 가로지른다
  async function cutin(k, a, b) {
    const n = document.createElement('div'); n.className = `cutin c-${k}`;
    n.innerHTML = `<span class="l">${Sprites.face(a, a, 'act')}</span><p><small>합동기</small><strong>${short(k)}</strong></p><span class="r">${Sprites.face(b, b, 'act')}</span>`;
    $('stage').append(n); FX.sound('duo'); setTimeout(() => n.remove(), 1300 / FX.speed); await wait(1150);
  }
  async function show(ev, line) {
    const me = run;
    const act = ev.find(e => e.type === 'act'), hits = ev.filter(e => e.n || e.soak), foe = S.foes.some(f => f.id === act.from);
    log(act.text + (line ? ` “${line}”` : '')); say(esc(act.text));
    const mate = R.SKILLS[act.skill]?.with; if (mate) { hush(); await cutin(act.skill, act.from, mate); alive(me); el(mate).classList.add('acting'); if (!line) { const t = Brain.mateLine(act.skill); if (t) { log(`  ${R.get(S, mate).name}: “${t}”`); bubble(mate, t); await read(1300); alive(me); } } }
    if (line) { bubble(act.from, line); await read(Math.min(2200, 700 + line.length * 38)); alive(me); }
    hush(); // 말풍선이 맞는 쪽의 체력을 가리지 않게
    const ids = [...new Set(hits.filter(e => !e.recoil && (act.skill === 'vow' || !mate || e.type === 'dmg')).map(e => e.to))];
    if (!ids.length && act.to) ids.push(act.to);
    if (act.skill === 'vow') for (const p of R.live(S.party)) if (!ids.includes(p.id)) ids.push(p.id);
    await FX.play(act.skill, el(act.from), ids.map(el), () => {
      alive(me);
      drawUnits(); let loud = '';
      for (const e of hits) {
        const u = el(e.to), big = e.crit || ['smash', 'crush', 'duo', 'fire', 'flame', 'thunder'].includes(act.skill) || R.get(S, act.from).big;
        pop(e, u);
        if (e.type === 'heal' && !foe) FX.mood(u, 'glad', 1400);
        if (e.type === 'shield') { FX.mood(u, 'glad', 1400); log(`  ${R.get(S, e.to).name} 보호막 ${e.n}`); continue; }
        if (e.type === 'dmg' && !e.n) { loud = 'clang'; log(`  ${R.get(S, e.to).name} 보호막이 ${e.soak} 막음`); continue; }
        if (e.type === 'dmg') { FX.hurt(u, foe ? -1 : 1, big); if (e.crit) FX.sound('crit'); loud = e.block ? 'clang' : loud === 'clang' ? loud : big ? 'heavy' : 'hit'; }
        log(`  ${R.get(S, e.to).name} ${e.type === 'heal' ? '회복' : '피해'} ${e.n}${e.crit ? ' (치명타)' : ''}${e.soak ? ` (보호막이 ${e.soak} 막음)` : ''}`);
      }
      if (loud && !['bolt', 'freeze', 'light', 'flame', 'thunder'].includes(act.skill)) FX.sound(loud); else if (loud) FX.sound('hit');
      if (act.skill === 'duo') FX.sound('guard');
      for (const e of ev) if (e.type === 'down') { FX.fall(el(e.to)); log(e.text); say(`<b>${esc(e.text)}</b>`); FX.sound('down'); }
    });
    if (mate) el(mate)?.classList.remove('acting'); alive(me);
    for (const e of ev) if (e.type === 'poison' || e.type === 'rage') { log(`  ${e.text}`); if (e.type === 'rage') { say(`<b>${esc(e.text)}</b>`); FX.sound('growl'); FX.shake(8); await wait(1000); alive(me); } }
    const felt = ev.filter(e => e.type === 'feel');
    for (const e of felt) {
      const key = e.who + '>' + e.about, who = R.get(S, e.who).name, about = R.get(S, e.about).name;
      gain[key] = (gain[key] || 0) + e.d; log(`  ${who}의 ${about} 호감도 +${e.d}`);
    }
    drawMinds(); await wait(420); alive(me); hush();
    if (felt.length) {
      FX.sound('bond');
      const e = felt[0], u = R.get(S, e.who), now = Brain.relWord(u.rel[e.about]);
      const rose = now !== Brain.relWord(u.rel[e.about] - e.d) ? `, 이제 “${now}”` : '';
      say(`<b>${R.josa(u.name, '이가')}</b> ${R.josa(R.get(S, e.about).name, '을를')} 다시 보게 됐다 (호감 +${e.d}${rose})`); await wait(1300); alive(me);
    }
    const gem = ev.filter(e => e.type === 'treasure');
    for (const e of gem) log(`  ${R.get(S, e.who).name}의 소중한 추억: ${e.text}`);
    if (gem.length) { say(`<b>${[...new Set(gem.map(e => R.get(S, e.who).name))].join(', ')}</b>의 소중한 추억이 되었다<br>“${esc(gem[0].text)}”`); FX.sound('bond'); await read(1800); alive(me); }
    for (const un of ev.filter(e => e.type === 'unlock')) { log(un.text); say(`<b>${un.text}</b>`); FX.sound('duo'); await read(1700); alive(me); }
  }

  // 라운드가 바뀔 때 독 피해를 보여 준다
  async function showPoison(ev, me) {
    if (!ev.length) return;
    drawUnits(); say('독이 퍼진다. 치유로 풀 수 있다.'); FX.sound('hit');
    for (const e of ev) { pop(e, el(e.to)); log(`  ${R.get(S, e.to).name} 독 피해 ${e.n}`); }
    await wait(750); alive(me);
  }

  // ---- 적의 속셈 ----
  let plots = {}, plotting = null;
  const TRAITS = [['armor', '단단함: 칼과 도끼는 절반만, 마법은 그대로 통한다'], ['fiery', '불의 몸: 화염구는 절반, 빙결은 크게 통한다'], ['poison', '독: 맞으면 두 라운드 동안 아프다. 치유나 물약으로 풀린다'], ['drain', '흡혈: 준 피해의 절반만큼 회복한다'], ['rage', '분노: 체력이 40% 아래면 더 세진다']];
  function drawPlots() {
    const box = $('plots'); box.hidden = phase !== 'battle'; if (box.hidden) { box.innerHTML = ''; return; }
    box.innerHTML = `<h3>적의 속셈</h3>` + (plotting ? '<p class="thought dots">적들이 작전을 짜는 중</p>' : R.live(S.foes).map(f => {
      const p = plots[f.id] || {};
      return `<p class="plot">${Sprites.face(f.kind, f.id)}<b>${f.name}</b> → ${f.intent.sweep ? '전체 공격' : R.get(S, f.intent.target).name} <span class="by ${p.by}">${p.by === 'ai' ? 'AI 판단' : '기본 행동'}</span><br><span class="thought">${esc(p.thought || '')}</span>${TRAITS.filter(t => f[t[0]]).map(t => `<span class="trait">${t[1]}</span>`).join('')}</p>`;
    }).join(''));
  }
  // 플레이어가 고민하는 동안 적도 생각한다. 끝나면 노리는 대상이 화면에 나온다.
  function startPlot(me) {
    if (S.plotted === S.round) return;
    let done = false; const take = p => { if (me !== run || done) return; done = true; plots = S.plots = p; S.plotted = S.round; plotting = null; drawUnits(); drawPlots(); if (resolveTurn) checkpoint(); };
    const a = ahead; ahead = null; let job;
    if (a && a.mark === scene0(S)) { drafts = a.drafts; job = a.job.then(p => { if (done || me !== run) return; for (const f of R.live(S.foes)) if (a.intents?.[f.id]) f.intent = a.intents[f.id]; take(p); }); }
    else { if (a) a.off = true; job = Brain.plot(S, () => me === run && !done).then(take); }
    if (Brain.link.live) plotting = job;
    job.settle = () => Promise.race([job, late(Brain.patience() / 2)]).then(() => { if (done) return; if (a) a.off = true; take(Brain.basePlot(S)); }); // 늦으면 기본 작전으로 간다
    return job;
  }
  const late = ms => new Promise(r => setTimeout(r, ms));

  // ---- 동료의 생각 ----
  // 카이의 행동을 고르는 동안 셋이 모두 미리 생각해 둔다. 누가 움직일 때마다 think()가 남은 동료의 상황을 다시 보고, 달라진 사람만 새로 묻는다.
  let drafts = {};
  // 카이의 행동은 아홉 가지쯤이지만 동료의 상황이 달라지는 경우는 열에 하나다. 그때 쓸 두 번째 수(other)도 함께 받아 두므로, 둘 다 못 쓸 때만 새로 묻는다.
  const kills = a => [...(a.kill >= .7 ? [a.target] : []), ...(a.falls || []).filter(f => f[1] >= .7).map(f => f[0])]; // 거의 확실히 쓰러뜨리는 적
  const chances = (id, s) => [...new Set(R.legal(s, id).flatMap(kills))];
  const topic = (id, s) => `${s.round}|${Brain.orderFor(s, id)}`; // 라운드나 명령이 바뀌면 처음부터 다시 생각한다
  let picking = false; // 카이의 행동을 고르는 중
  function usable(id, p) { // 미리 한 생각 가운데 지금도 말이 되는 수. 없으면 null
    if (p.d.by !== 'ai') return null;
    // 그사이 마무리할 기회가 생겼나. 카이가 끝낼 것으로 본 적(p.guess)은 카이가 움직인 뒤에만 따진다
    const acts = R.legal(S, id), chance = chances(id, S).some(f => !p.chances.includes(f) && !(picking && f === p.guess));
    const fits = c => { const a = c && acts.find(x => x.id === c.action); if (!a) return false; const t = a.target && R.get(S, a.target); return !(a.skill === 'heal' && t.hp / t.max >= .9 && !t.poison) && (!chance || kills(a).length > 0); };
    return fits(p.d) ? p.d : fits(p.d.other) ? { ...p.d, ...p.d.other } : null;
  }
  const copy = s => JSON.parse(JSON.stringify(s));
  const waiting = (from, s = S) => R.outcome(s) ? [] : MATES.slice(from).filter(k => R.get(s, k).hp > 0);
  // 카이의 당연한 행동: 거의 확실히 쓰러뜨릴 수 있는 적은 카이가 끝낸다고 보고, 그다음 상황을 돌려준다
  function obvious(s) {
    if (R.get(s, 'kai').hp <= 0) return null;
    const a = R.legal(s, 'kai').filter(x => x.kill >= .85).sort((x, y) => R.SKILLS[x.skill].cost - R.SKILLS[y.skill].cost || y.kill - x.kill)[0]; if (!a) return null;
    const c = copy(s); R.perform(c, 'kai', a.id); return R.get(c, a.target).hp > 0 || R.outcome(c) ? null : { s: c, foe: a.target };
  }
  function think(from, s = S, box = drafts, soon = picking) {
    if (!Brain.link.live) return;
    const g = soon && obvious(s), now = g ? g.s : s;
    waiting(from, s).forEach((id, i) => {
      const old = box[id], same = old && old.topic === topic(id, s), failed = old?.d && old.d.by !== 'ai';
      if (same && (!old.d || (failed ? old.again : usable(id, old)))) return;
      if (old && i && Brain.crowded()) return; // 요청이 몰리면 바로 다음 차례인 동료만 새로 묻는다
      const p = box[id] = { topic: topic(id, s), guess: g && g.foe, chances: chances(id, now), d: null, again: same && failed }; p.job = Brain.decide(now, id).then(d => { p.d = d; });
    });
  }
  // 적의 차례 결과는 씨앗(seed)으로 정해져 있다. 그래서 적의 연출이 나오는 동안 다음 라운드의 적과 동료가 모두 미리 생각한다.
  let ahead = null;
  const scene0 = s => JSON.stringify([s.round, s.seed, s.party.map(p => [p.hp, p.mp]), s.foes.map(f => [f.hp, f.intent])]);
  function foresee(next) { // next: 모닥불에서 다음 전투의 적만 미리 생각한다. 동료는 모닥불에서 나눈 말까지 듣고 나서 생각한다
    if (ahead || !Brain.link.live || !next && R.outcome(S)) return;
    const c = copy(S); if (next) R.startStage(c, S.stage + 1); else for (const f of c.foes) if (!R.outcome(c) && f.hp > 0) R.foeAct(c, f.id);
    if (R.outcome(c)) return; if (!next) R.startRound(c);
    const a = ahead = { mark: scene0(c), drafts: {}, off: false };
    a.job = Brain.plot(c, () => !a.off).then(p => { if (a.off) return p; a.intents = Object.fromEntries(c.foes.map(f => [f.id, f.intent])); if (!next) think(0, c, a.drafts, true); return p; });
  }
  async function answer(id) {
    if (!Brain.link.live && !drafts[id]?.d) return Brain.decide(S, id);
    const end = Date.now() + Brain.patience(), at = MATES.indexOf(id); let error;
    for (;;) {
      think(at); const p = drafts[id]; if (!p) break;
      if (!p.d) { await null; bubble(id, '음', true); await Promise.race([p.job, late(Math.max(0, end - Date.now()))]); }
      if (!p.d) { error = 'AI 답이 늦음'; break; }
      const d = p.topic === topic(id, S) && usable(id, p); if (d) return d;
      error = p.d.error; if (p.d.by !== 'ai' || Date.now() >= end || !Brain.link.live) break;
    }
    return { ...Brain.fallback(S, id), error: error || 'AI 답이 늦음' };
  }

  // ---- 플레이어 차례 ----
  const orderHtml = () => `<label for="order">동료에게 내릴 명령 (자유롭게 입력)</label><div class="say"><input id="order" maxlength="60" autocomplete="off" value="${esc(S.order)}" placeholder="예: 보른, 리나를 지켜 줘"></div>
    <div class="chips">${ORDERS.map((o, i) => `<button type="button" data-order="${i}" aria-pressed="${i ? S.order === o : !S.order}">${o}</button>`).join('')}</div>`;
  const setOrder = v => { S.order = v.trim() === ORDERS[0] ? '' : v.trim(); document.querySelectorAll('[data-order]').forEach((b, i) => b.setAttribute('aria-pressed', i ? S.order === ORDERS[i] : !S.order)); };

  let news = []; // 방금 풀린 합동기
  let gain = {}; // 이번 라운드의 호감도 변화, 예: { 'rina>born': 10 }
  let chosen = null, resolveTurn = null;
  function drawPlay() {
    const acts = R.legal(S, 'kai'), k = R.get(S, 'kai');
    const skills = k.skills.filter(id => !isDuo(id)).map(id => {
      const s = R.SKILLS[id], n = R.cooling(k, id), ok = acts.some(a => a.skill === id);
      const info = n ? `${n}라운드 뒤 사용 가능` : !ok && k.mp < s.cost ? 'MP 부족' : TIPS[id] + (s.cost ? `, MP ${s.cost}` : '') + (s.cd ? `, 쿨타임 ${s.cd}` : '');
      return `<button type="button" class="skill k-${id}" data-skill="${id}" title="${info}" aria-label="${s.name}${s.item ? ` ${S.potions}개` : ''}, ${info}" ${ok ? '' : 'disabled'}><span class="art">${Sprites.icon(id)}${n ? `<i class="veil" style="height:${n / s.cd * 100}%"></i><b class="cd">${n}</b>` : ''}</span>${s.cost ? `<em class="cost ${k.mp < s.cost ? 'poor' : ''}">${s.cost}</em>` : s.item ? `<em class="cost count">${S.potions}</em>` : ''}<strong>${s.name}</strong><small>${n ? `${n}라운드 뒤` : SHORT[id]}</small></button>`;
    });
    // 합동기는 따로 한 줄. 잠긴 것은 무엇이 더 필요한지 보여 준다
    const duos = `<div class="duos">${k.skills.filter(isDuo).map(id => {
      const s = R.SKILLS[id], n = R.cooling(k, id), mate = R.get(S, s.with), open = R.duoReady(S, k, id), ok = acts.some(a => a.skill === id);
      const why = mate.hp <= 0 ? `${mate.name} 쓰러짐` : !open ? `${mate.name} 호감 ${mate.rel.kai}/${s.trust}` : n ? `${n}라운드 뒤` : k.mp < s.cost ? `MP ${s.cost} 필요` : `${mate.name}와 함께, MP ${s.cost}`;
      return `<button type="button" class="duo d-${id} ${open ? '' : 'locked'}" data-skill="${id}" title="${TIPS[id]}" aria-label="${s.name}, ${TIPS[id]}, ${why}" ${ok ? '' : 'disabled'}>${Sprites.icon(id)}<span><strong>${short(id)}</strong><small>${why}</small></span></button>`; }).join('')}</div>`;
    $('play').innerHTML = chosen
      ? `<h2>${R.SKILLS[chosen].name}, 누구에게?</h2><div class="keys">${acts.filter(a => a.skill === chosen).map(a => { const t = R.get(S, a.target); return `<button type="button" class="skill ${t.side === 'foe' ? 'k-foe' : `k-${t.id}`}" data-act="${a.id}"><span class="art">${Sprites.face(t.kind || t.id, t.id)}</span><strong>${a.label.split(' → ')[1]}</strong><small>${a.hint.split(',')[0]}</small></button>`; }).join('')}<button type="button" class="skill k-back" data-back><span class="art">${Sprites.icon('back')}</span><strong>뒤로</strong></button></div>${orderHtml()}`
      : `<h2>카이의 차례<span class="mpnow">MP ${k.mp}/${k.mmax}</span></h2><div class="keys">${skills.join('')}</div>${duos}${orderHtml()}`;
    document.querySelectorAll('.unit').forEach(u => { const a = chosen && acts.find(x => x.skill === chosen && x.target === u.dataset.id); u.classList.toggle('pick', !!a); u.tabIndex = a ? 0 : -1; });
  }
  const doAct = id => { if (!resolveTurn) return; const f = resolveTurn; resolveTurn = null; chosen = null; document.querySelectorAll('.pick').forEach(u => { u.classList.remove('pick'); u.tabIndex = -1; }); f(id); };
  // 명령이 바뀌면 그 명령을 두고 다시 생각한다. 여러 번 바꿔도 마지막 것만 묻는다
  let mulling; const rethink = ms => { clearTimeout(mulling); mulling = setTimeout(() => { if (resolveTurn && phase === 'battle' && !plotting) think(0); }, ms); };
  $('play').addEventListener('input', e => { if (e.target.id === 'order') { setOrder(e.target.value); rethink(1800); } });
  $('play').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset; FX.sound('click');
    if ('order' in d) { setOrder(ORDERS[d.order]); $('order').value = S.order; rethink(700); }
    else if (d.skill) { const only = R.legal(S, 'kai').find(a => a.skill === d.skill && !a.target); if (only) doAct(only.id); else { chosen = d.skill; drawPlay(); $('play').querySelector('[data-act]').focus({ preventScroll: true }); } }
    else if ('back' in d) { chosen = null; drawPlay(); }
    else if (d.act) doAct(d.act);
    else if (b.id === 'start') { if (sure(b, phase === 'title' && !!Save.get('auto'), '자동 저장이 지워집니다. 시작할까요?')) go(start(R.newGame(Date.now() % 1e9))); }
    else if (b.id === 'resume') load(Save.get('auto'));
    else if (b.id === 'retry') load(Save.get('stage'));
    else if (b.id === 'again') go(start(R.nextJourney(S, Date.now() % 1e9)));
    else if (b.id === 'leave') leaveCamp();
    else if (d.talk) { camp.who = d.talk; drawCamp(); drawMinds(); }
  });
  $('foes').parentElement.addEventListener('click', e => {
    const u = e.target.closest('.unit.pick'), any = e.target.closest('.unit')?.dataset.id;
    if (phase === 'camp' && camp && MATES.includes(any)) { camp.who = any; FX.sound('click'); drawCamp(); drawMinds(); return; }
    if (!u) return peek(any);
    const a = R.legal(S, 'kai').find(x => x.skill === chosen && x.target === u.dataset.id); if (a) doAct(a.id);
  });

  // 숫자 키로 고르고 Esc로 되돌린다
  addEventListener('keydown', e => {
    if (!resolveTurn || $('savebox').open || $('album').open || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return void $('play').querySelector('[data-back]')?.click();
    if (/^[1-9]$/.test(e.key)) $('play').querySelectorAll(chosen ? '[data-act]' : '[data-skill]')[e.key - 1]?.click();
  });
  // ---- 아래쪽 탭으로 한 화면씩 본다 ----
  let touched = false; // 플레이어가 직접 탭을 골랐으면 카이의 차례까지 바꾸지 않는다
  function tab(name, id) {
    document.body.dataset.tab = name; $('logbox').open = name === 'log';
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === name));
    if (id) { looking = id; toCard(); }
  }
  const follow = (name, id) => { if (name === 'play') touched = false; if (!touched) tab(name, id); };
  const peek = id => { if (!id || id === 'kai' || phase !== 'battle') return; touched = true; if (MATES.includes(id)) tab('minds', id); else tab('foes'); };
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; FX.sound('click'); touched = true; tab(b.dataset.tab); });
  const menu = open => { $('tools').classList.toggle('open', open); $('menu').setAttribute('aria-expanded', open); };
  $('menu').addEventListener('click', () => menu(!$('tools').classList.contains('open')));
  document.addEventListener('click', e => { if (!e.target.closest('#menu,#tools') || e.target.id === 'saves') menu(false); });
  const keep = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  function drawOptions() { $('volume').value = Math.round(FX.volume * 100); $('speed').textContent = `속도 ${FX.speed === 2 ? 2 : 1}배`; }
  $('volume').addEventListener('input', e => { FX.setVolume(e.target.value / 100); keep('party-volume', e.target.value); });
  let song = keep('party-music') !== 'off'; const drawSong = () => { $('music').textContent = `배경 음악 ${song ? '켜짐' : '꺼짐'}`; }; Music.set(song); drawSong();
  $('music').addEventListener('click', () => { song = !song; keep('party-music', song ? 'on' : 'off'); Music.set(song); drawSong(); FX.sound('click'); });
  // 그래픽: 자동은 느리면 스스로 낮춘다
  const GFX = { auto: '자동', high: '높음', low: '낮음' }; let gfx = GFX[keep('party-gfx')] ? keep('party-gfx') : 'auto';
  const drawGfx = () => { $('gfx').textContent = `그래픽 ${GFX[gfx]}`; $('gfx').hidden = !GL.quality; }; drawGfx(); if (gfx !== 'auto') GL.quality?.(gfx);
  $('gfx').addEventListener('click', () => { gfx = { auto: 'high', high: 'low', low: 'auto' }[gfx]; keep('party-gfx', gfx); GL.quality?.(gfx); drawGfx(); FX.sound('click'); });
  $('volume').addEventListener('change', () => FX.sound('hit')); // 놓으면 타격음으로 크기를 들려준다
  $('speed').addEventListener('click', () => { FX.speed = FX.speed === 2 ? 1 : 2; keep('party-speed', FX.speed); drawOptions(); FX.sound('click'); });
  if (keep('party-mute')) FX.setVolume(0);
  if (keep('party-volume') !== null && keep('party-volume') !== undefined) FX.setVolume(Number(keep('party-volume')) / 100); if (!FAST && keep('party-speed') === '2') FX.speed = 2; drawOptions();

  // ---- 진행 ----
  // 안전한 시점(카이의 차례 시작, 모닥불, 여행 끝)에만 부른다. 그래서 저장은 늘 이 시점으로 돌아간다.
  function checkpoint() {
    saved = JSON.parse(JSON.stringify({ S, phase, view, camp })); window.claude?.hot?.snapshot?.(() => saved);
    if (phase === 'end' && !R.live(S.foes).length || phase !== 'end') Save.put('auto', saved); // 진 판은 자동 저장하지 않는다
    if (phase === 'battle' && S.round === 1) Save.put('stage', saved);
  }
  function reset() { // 화면과 진행을 비운다
    hush(); chosen = null; resolveTurn = null; plotting = null; drafts = {}; if (ahead) ahead.off = true; ahead = null; picking = false; turn = null; gain = {}; $('fx').innerHTML = '';
    $('foes').dataset.key = $('allies').dataset.key = '-'; // 빈 목록('')과 달라야 옛 그림이 지워진다
    $('log').innerHTML = ''; $('fire').hidden = true; document.body.classList.remove('lost');
    return ++run;
  }
  async function start(s) {
    const me = reset(); S = s; plots = {}; gain = {}; view = {}; camp = null; phase = 'battle'; $('log').innerHTML = '';
    await battle(me);
  }
  async function battle(me) {
    phase = 'battle'; gain = {}; $('fire').hidden = true; scene(R.STAGES[S.stage].key); tuneUp();
    for (;;) {
      turn = 'kai'; follow('play'); hush(); plots = S.plots || {}; plotting = null; drafts = {}; picking = true; const plan = startPlot(me); let early = true; plan ? plan.then(() => { if (early && me === run) think(0); }) : think(0); const ready = async () => { early = picking = false; await plan?.settle(); if (me === run) think(0); }; drawUnits(); drawMinds(); checkpoint();
      if (R.get(S, 'kai').hp > 0) {
        say(S.round === 1 ? `<b>${R.STAGES[S.stage].name}</b> 적이 길을 막았다.${S.journey > 1 && !S.stage ? `<br>${S.journey}번째 여행이라 적이 더 강해졌다.` : S.journey === 1 && !S.stage ? '<br>동료의 말은 화면을 누르면 넘어간다.' : ''}` : '');
        drawPlay();
        const id = await new Promise(r => { resolveTurn = r; });
        if (me !== run) return;
        gain = {};
        const text = $('order').value; setOrder(text);
        $('play').innerHTML = `<h2>동료들의 차례</h2><p>명령: ${S.order ? `“${esc(S.order)}”` : '알아서 판단'}</p>`;
        const ev = R.perform(S, 'kai', id), set = ready(); await show(ev); await set;
      } else { $('play').innerHTML = '<h2>카이가 쓰러졌다</h2><p>동료들이 스스로 싸운다.</p>'; await ready(); }
      if (me !== run) return; hush();
      for (const id of MATES) {
        if (!waiting(0).includes(id)) continue;
        turn = id; view[id] = { busy: true }; drawMinds(); follow('minds', id); drawTurns();
        const d = await answer(id);
        if (me !== run) return;
        view[id] = d; drawMinds(); drawBrain();
        if (d.refuse) { R.remember(R.get(S, id), `카이의 "${S.order}" 명령을 거부했다`, 1, 'refuse'); log(`${R.get(S, id).name}: 명령 거부`); }
        const ev = R.perform(S, id, d.action); think(MATES.indexOf(id) + 1); if (!waiting(MATES.indexOf(id) + 1).length) foresee(); await show(ev, d.line);
      }
      foresee(); turn = 'foes'; drawMinds(); drawTurns();
      if (!R.outcome(S)) { say('적의 차례'); await wait(500); alive(me); }
      for (const f of S.foes) { if (me !== run) return; if (!R.outcome(S) && f.hp > 0) {
        // 도발이나 감싸기로 대상이 바뀌었거나 얼었다면 준비한 말은 하지 않는다
        const own = !f.frozen && (f.intent.sweep || R.realTarget(S, f)?.id === f.intent.target);
        await show(R.foeAct(S, f.id), own ? plots[f.id]?.line : undefined);
      } }
      const o = R.outcome(S);
      if (o === 'lose') return finish(me, false);
      if (o === 'win') { news = R.cheer(S); for (const e of news) log(e.text); }
      if (o === 'win') return S.stage < R.LAST ? enterCamp(me) : finish(me, true);
      await showPoison(R.startRound(S), me);
    }
  }

  const FIRE = `<svg viewBox="0 0 140 130"><ellipse cx="70" cy="114" rx="66" ry="12" fill="#12082a" opacity=".55"/><g fill="#6b7296" stroke="#1c1230" stroke-width="2.500"><ellipse cx="18" cy="112" rx="13" ry="8"/><ellipse cx="122" cy="112" rx="13" ry="8"/><ellipse cx="42" cy="121" rx="13" ry="7"/><ellipse cx="98" cy="121" rx="13" ry="7"/><ellipse cx="70" cy="123" rx="14" ry="7"/></g><g fill="#ffb27a" opacity=".75"><path d="M26 107q-10-5-16 2 8-2 16-2zM114 107q10-5 16 2-8-2-16-2zM50 116q-8-4-16 1zM106 116q-8-4-16 1zM78 118q-8-4-16 1z"/></g><g stroke="#1c1230" stroke-width="2.500" stroke-linejoin="round"><path d="M24 104L108 84l5 11-84 20z" fill="#8a5236"/><path d="M116 104L32 84l-5 11 84 20z" fill="#74432e"/><ellipse cx="27" cy="110" rx="4.500" ry="6" fill="#e0a878"/><ellipse cx="113" cy="110" rx="4.500" ry="6" fill="#e0a878"/></g></svg><i class="glow"></i><i class="f1"></i><i class="f2"></i><i class="f3"></i>`;
  async function enterCamp(me) {
    for (const id of MATES) R.remember(R.get(S, id), S.party.some(p => p.hp <= 0) ? `${R.STAGES[S.stage].name}에서 누군가 쓰러졌지만 겨우 이겼다` : `${R.STAGES[S.stage].name} 전투에서 모두 살아서 이겼다`, 2, 'win');
    R.rest(S); turn = null; hush(); FX.sound('win'); phase = 'camp'; camp = { who: 'rina', talks: { rina: [], born: [], sera: [] } }; view = {}; checkpoint();
    drawCampScene(); say(`모두 상처를 돌보고 물약 하나를 얻었다. 서로 호감 +2${news.map(e => `<br><b>${e.text}</b>`).join('')}`); if (news.length) FX.sound('duo');
    for (const id of MATES) view[id] = { busy: true };
    drawMinds(); drawCampLog();
    await Promise.all(MATES.map(async id => { // 셋이 한꺼번에 생각한다
      const r = await Brain.campLine(S, id); if (me !== run || phase !== 'camp') return;
      view[id] = r; camp.talks[id].push({ who: R.get(S, id).name, text: r.line }); drawCampLog(); drawMinds();
    }));
    if (me !== run || phase !== 'camp') return;
    checkpoint(); foresee(true);
  }
  function drawCampScene() { Skin.prepare?.(R.STAGES[S.stage + 1]); follow('play'); scene('camp'); $('fire').innerHTML = FIRE; $('fire').hidden = false; drawUnits(); drawCamp(); drawMinds(); }
  function drawCamp() {
    $('play').innerHTML = `<h2>모닥불 앞에서</h2><div class="chips" style="margin:0 0 8px">${MATES.map(id => `<button type="button" data-talk="${id}" aria-pressed="${camp.who === id}">${Sprites.face(id, id, mood(R.get(S, id)))}${R.get(S, id).name}</button>`).join('')}</div>
      <ul class="chat" id="chat"></ul><form id="talkform"><label for="talk">${R.get(S, camp.who).name}에게 할 말</label><div class="say"><input id="talk" maxlength="80" autocomplete="off" placeholder="예: 아까는 고마웠어"><button>말하기</button></div></form>
      <p style="margin-top:12px"><button type="button" class="go" id="leave">다음: ${R.STAGES[S.stage + 1].name}</button></p>`;
    drawCampLog();
    $('talkform').addEventListener('submit', talk);
  }
  function drawCampLog() { const c = $('chat'); if (!c) return; c.innerHTML = camp.talks[camp.who].map(t => { const me = t.who === '카이'; return `<li class="${me ? 'me' : ''}">${me ? Sprites.face('kai') : Sprites.face(camp.who, camp.who, mood(R.get(S, camp.who)))}<p><b>${esc(t.who)}</b> ${esc(t.text)}</p></li>`; }).join('') + (view[camp.who]?.busy ? '<li><p class="dots">생각하는 중</p></li>' : ''); $('allies').querySelectorAll('.unit').forEach(u => u.classList.toggle('talking', u.dataset.id === camp.who)); c.scrollTop = 1e6; }
  async function talk(e) {
    e.preventDefault();
    const text = $('talk').value.trim(), id = camp.who, me = run; if (!text || view[id]?.busy) return;
    $('talk').value = ''; const h = camp.talks[id], before = [...h]; h.push({ who: '카이', text }); view[id] = { busy: true }; drawCampLog(); drawMinds();
    const r = await Brain.campReply(S, id, text, before); if (me !== run || !camp) return;
    const delta = R.talkFeel(S, id, r.feeling);
    R.remember(R.get(S, id), `모닥불에서 카이가 "${text}"라고 말했다`, r.feeling >= 3 || r.feeling <= -4 ? 4 : Math.abs(r.feeling) >= 2 ? 3 : 1);
    for (const e of R.unlock(S, [])) { log(e.text); say(`<b>${e.text}</b>`); FX.sound('duo'); }
    h.push({ who: R.get(S, id).name, text: r.line }); view[id] = { ...r, delta }; if (phase === 'camp') { drawCampLog(); drawMinds(); checkpoint(); }
  }
  function leaveCamp() { const me = ++run; camp = null; view = {}; S.order = ''; R.startStage(S, S.stage + 1); S.plotted = 0; go(battle(me)); }

  async function finish(me, won, loaded) {
    phase = 'end'; follow('play'); camp = null; turn = null; hush(); if (!loaded) FX.sound(won ? 'win' : 'lose'); if (won && !loaded) R.rest(S);
    document.body.classList.toggle('lost', !won); scene(won ? 'dawn' : R.STAGES[S.stage].key); tuneUp(); drawUnits();
    if (won && !loaded) FX.party();
    say(won ? '<b>승리</b> 재의 용을 물리쳤다.' : '<b>패배</b> 일행이 모두 쓰러졌다.');
    $('play').innerHTML = `<h2>${won ? '여행이 끝났다' : '다시 도전할까?'}</h2><p>${won ? '되찾은 다리를 건너 집으로 돌아간다. 동료들이 이번 여행을 돌아본다.' : '다른 명령을 내리거나 모닥불에서 다른 말을 건네 보자.'}</p>${won ? '<button type="button" class="go" id="again">기억을 안고 다시 떠나기</button> ' : Save.get('stage') ? '<button type="button" class="go" id="retry">이 전투 다시 하기</button> ' : ''}<button type="button" id="start">처음부터 다시</button>${won ? '<p class="thought" style="margin-top:8px">다시 떠나면 동료의 기억, 호감도, 합동기가 이어진다. 대신 적은 더 강해진다.</p>' : ''}`;
    if (!loaded) view = {}; drawMinds(); checkpoint();
    if (won) await Promise.all(MATES.filter(id => !view[id]?.line).map(async id => { view[id] = { busy: true }; drawMinds(); const r = await Brain.campLine(S, id, true); if (me !== run) return; view[id] = r; drawMinds(); checkpoint(); }));
  }

  function title() {
    const old = Save.get('auto');
    follow('play'); S = R.newGame(7); scene('forest'); Skin.prepare?.(R.STAGES[0]); drawUnits(); drawMinds();
    $('play').innerHTML = `<p class="lead">동료는 스스로 생각하고 기억한다.<br>명령을 거부하기도 한다.</p>${old ? `<button type="button" class="go" id="resume">이어하기</button> <button type="button" id="start">새로 시작</button><p class="thought" style="margin-top:8px">${summary(old)}</p>` : '<button type="button" class="go" id="start">전투 시작</button>'}${WEB && Brain.hasGemini() ? '<p class="thought" style="margin-top:8px">동료에게 쓴 말은 AI가 대답하도록 Google(Gemini)로 전송되고, Google 서비스 개선에 쓰일 수 있다. 이름이나 연락처 같은 개인정보는 쓰지 말자. 메뉴에서 AI를 끌 수 있다.</p>' : ''}`;
  }
  // ---- 저장과 불러오기 ----
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  function load(d) { // d는 Save.check를 통과한 것
    if (!d) return false;
    const me = reset(); S = d.S; phase = d.phase; view = {}; camp = null; plots = S.plots || {};
    for (const id of MATES) {
      const v = d.view?.[id]; if (!v || !v.line) continue;
      view[id] = { line: str(v.line, 200), thought: str(v.thought, 200), label: str(v.label, 60), by: v.by === 'ai' ? 'ai' : 'rule', refuse: v.refuse === true };
    }
    if (phase === 'camp') {
      camp = { who: MATES.includes(d.camp?.who) ? d.camp.who : 'rina', talks: {} };
      for (const id of MATES) camp.talks[id] = (Array.isArray(d.camp?.talks?.[id]) ? d.camp.talks[id] : []).slice(-40).map(t => ({ who: str(t?.who, 10), text: str(t?.text, 200) }));
      drawCampScene(); say('모닥불 앞이다.'); checkpoint();
    } else if (phase === 'end' && !R.live(S.foes).length && S.stage < R.LAST) go(enterCamp(me)); // 스테이지가 늘기 전에 끝낸 여행은 다음 길로 이어진다
    else go(phase === 'battle' ? battle(me) : finish(me, !R.live(S.foes).length, true));
    return true;
  }
  const place = d => d.phase === 'camp' ? '모닥불' : d.phase === 'end' ? '여행 끝' : `${R.STAGES[d.S.stage].name} ${d.S.round}라운드`;
  const summary = d => `${d.S.journey > 1 ? `${d.S.journey}번째 여행, ` : ''}${place(d)}, 카이를 향한 호감 ${MATES.map(id => `${R.get(d.S, id).name} ${R.get(d.S, id).rel.kai}`).join(' ')}${d.at ? ` (${new Date(d.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })})` : ''}`;
  // 되돌릴 수 없는 버튼은 한 번 더 눌러야 실행된다
  function sure(b, need, ask) {
    if (!need || b.dataset.sure) return true;
    const old = b.textContent; b.dataset.sure = '1'; b.textContent = ask;
    setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = old; } }, 4000);
    return false;
  }
  const note = t => { $('savemsg').textContent = t; };
  // 카이의 차례나 모닥불이면 지금 상태를, 동료나 적이 움직이는 중이면 이번 라운드 시작을 저장한다
  function current() { if (resolveTurn || phase === 'camp' && camp && !MATES.some(id => view[id]?.busy)) checkpoint(); return saved; }
  function drawSlots() {
    $('slots').innerHTML = ['auto', 'stage', '1', '2', '3'].map(k => {
      const name = Save.SLOTS[k], d = Save.get(k), hand = /\d/.test(k); if (!d && !hand) return '';
      return `<div class="slot"><div><b>${name}</b><small>${d ? summary(d) : '비어 있음'}</small></div><div class="row">${hand ? `<button type="button" data-save="${k}" ${saved ? '' : 'disabled'}>저장</button>` : ''}${d ? `<button type="button" data-load="${k}">불러오기</button>` : ''}${d && hand ? `<button type="button" data-del="${k}">지우기</button>` : ''}</div></div>`;
    }).join('');
    $('codeout').disabled = !saved;
  }
  $('saves').addEventListener('click', () => { FX.sound('click'); note(saved ? '게임은 라운드마다 자동으로 저장됩니다.' : '저장은 게임을 시작한 뒤에 할 수 있습니다.'); drawSlots(); $('savebox').showModal(); });
  $('saveclose').addEventListener('click', () => $('savebox').close());
  $('slots').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const { save, load: from, del } = b.dataset;
    if (save) { if (!sure(b, !!Save.get(save), '덮어쓸까요?')) return; const ok = Save.put(save, current()); drawSlots(); note(ok ? `${Save.SLOTS[save]}에 저장했습니다.` : '이 브라우저가 저장을 막고 있습니다. 아래의 저장 코드를 이용하세요.'); if (ok) FX.sound('bond'); }
    if (from) { const d = Save.get(from); $('savebox').close(); load(d); }
    if (del && sure(b, true, '정말 지울까요?')) { Save.remove(del); drawSlots(); note('지웠습니다.'); }
  });
  $('codeout').addEventListener('click', async () => {
    $('code').value = Save.encode(current()); $('code').select();
    try { await navigator.clipboard.writeText($('code').value); note('저장 코드를 복사했습니다. 다른 기기에서 붙여넣으세요.'); } catch { note('위 칸의 코드를 직접 복사하세요.'); }
  });
  $('codein').addEventListener('click', () => { const d = Save.decode($('code').value); if (!d) return note('올바른 저장 코드가 아닙니다. 빠진 글자가 없는지 확인하세요.'); $('savebox').close(); load(d); });

  function boot(d) { if (!load(d && Save.check({ v: 1, ...d }))) title(); }
  $('brain').addEventListener('click', async () => {
    if (Brain.link.on) Brain.link.use = !Brain.link.use;
    else { $('brain').textContent = 'AI 찾는 중'; await Brain.connectAny(); }
    drawBrain();
  });
  drawBrain();
  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
  (async () => { await Brain.connectAny(); drawBrain(); })();
  // 홈 화면에 설치하고 인터넷 없이도 열 수 있게 한다
  if (WEB && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
