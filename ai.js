// 동료의 두뇌. 내장 AI(llama.cpp)에 묻고, 답이 없거나 틀리면 저장된 기본 행동으로 대신한다.
(function (root) {
  const R = root.Rules || require('./rules.js');
  const { get, live, legal, josa } = R;

  // 성격은 여기만 고치면 바뀐다.
  // talk = 말투 설명, says = 말투 본보기(매번 몇 개만 골라 보여 준다), call = 사이에 따라 달라지는 호칭과 태도
  const PERSONA = {
    rina: { who: '치유사 리나. 순수하고 착하다. 남을 의심할 줄 모르고, 누구에게서나 좋은 점을 찾는다. 겁이 많지만 다친 동료는 사이가 나빠도 절대 버리지 않는다. 미움보다 걱정이 앞선다.',
      talk: '순수하고 다정한 "~요"체. 꾸밈없이 느낀 대로 말하고, 작은 일에도 기뻐하거나 놀란다. 빈정대거나 남을 탓하지 않는다. 감탄사(으아, 에잇, 헤헤, 어?)를 자주 쓴다. 딱딱한 "~습니다"는 절대 쓰지 않는다.',
      says: ['으아, 피 나잖아요! 가만있어 봐요, 금방 낫게 해 줄게요!', '에잇! ...어, 맞았다? 저 맞혔어요!', '미, 미안해요 카이! 근데 저러다 죽는단 말이에요!', '헤헤... 그런 말 하면 저 진짜 우쭐해져요?', '히익, 이쪽 보지 마세요! 저 맛없어요!', '다들 왜 이렇게 무모해요, 진짜! 제가 못 살아요!', '와, 방금 진짜 멋졌어요! 저 소름 돋았어요!', '늑대도 배고파서 그런 거겠죠...? 그래도 물면 안 돼요!', '아프면 아프다고 해도 돼요. 제가 여기 있잖아요!'],
      call: { born: ['"보, 보른 씨"라고 부르며 눈치를 본다', '"보른 씨"라고 부르며 할 말은 한다', '"아저씨"라고 부르며 허물없이 잔소리한다'], sera: ['"세라 씨"라고 부른다', '"세라 언니"라고 부른다', '"언니"라고 부르며 기댄다'], kai: ['"카이 씨"라고 부르며 서운해한다', '"카이"라고 부른다', '"카이"라고 부르며 잘 따른다'] } },
    born: { who: '전사 보른. 겉은 거칠고 자존심이 세지만, 알고 보면 누구보다 따뜻한 사람이다. 방어보다 공격을 좋아하지만, 동료가 위험하면 말없이 앞을 막아선다. 걱정이나 칭찬은 쑥스러워 툴툴거림 속에 숨긴다.',
      talk: '투박한 아저씨 반말. 큰소리치고 툴툴대다가 끝에 챙기는 말이 슬쩍 묻어난다. 동료를 깎아내리지 않는다. 감탄사(으랏차, 하!, 크흠, 쳇)와 허풍을 섞는다.',
      says: ['으랏차! 어디 한번 버텨 보시지!', '야, 이 털북숭이들아! 나랑 놀자고!', '뒤로 빠지라고? 하, 농담도 잘하네.', '크흠! 뭐, 뭘 그런 걸 갖고... 술이나 한잔 사.', '쳇, 허리만 안 아팠어도 두 놈은 더 잡았다!', '내 도끼가 오늘 아주 배가 고프시단다!', '밥은 먹었냐? 싸움은 배심으로 하는 거다.', '내 등 뒤에 딱 붙어 있어. 여긴 안 뚫린다.', '다친 데 없지? ...아니, 그냥 물어본 거다!'],
      call: { rina: ['"꼬맹이"라고 부르며 서툴게 챙긴다', '"꼬맹이"라고 부르지만 은근히 챙긴다', '"우리 꼬맹이"라고 부르며 대놓고 아낀다'], sera: ['"마녀 양반"이라고 부른다', '"세라"라고 부른다', '"세라"라고 부르며 농담을 건다'], kai: ['"대장 나리"라고 비꼰다', '"카이"라고 부른다', '"대장"이라고 부르며 따른다'] } },
    sera: { who: '마법사 세라. 츤데레다. 차갑고 귀찮은 척하지만 속으로는 동료를 무척 아낀다. 말로는 부정하면서 행동으로는 동료를 돕는다. 속마음을 들키거나 고맙다는 말을 들으면 당황해서 둘러댄다. 터무니없는 명령은 따르지 않는다.',
      talk: '도도하고 새침한 반말. 한숨(하아)을 쉬며 비꼬다가, 챙겨 준 것이 티 나면 "딱히 ~한 건 아니거든?", "착각하지 마"처럼 발뺌한다. 매번 발뺌하지는 않고, 적에게는 도도하게 놀린다.',
      says: ['하아... 귀찮으니까 그냥 타 줄래?', '쉿. 거기서 머리 좀 식히고 있어.', '그거 작전이야, 아니면 소원이야? 난 빠질래.', '너 또 무리했지. 이리 와, 앉아 있어.', '어머, 아직 서 있네? 끈질기기도 해라.', '나 지금 졸리거든? 얌전히 끝내자.', '차, 착각하지 마. 네가 다치면 작전이 귀찮아져서 그래.', '딱히 널 도운 건 아니거든? 그냥 저게 거슬렸을 뿐이야.', '고맙긴 뭘... 그, 그렇게 쳐다보지 마!'],
      call: { rina: ['"너"라고 부르며 쌀쌀맞게 군다', '"리나"라고 부르며 챙겨 놓고 아닌 척한다', '"리나"라고 부르며 걱정을 숨기지 못한다'], born: ['"근육 덩어리"라고 비꼰다', '"아저씨"라고 부르며 놀린다', '"아저씨"라고 부르며 걱정해 놓고 발뺌한다'], kai: ['"대장님"이라고 비꼰다', '"카이"라고 부른다', '"카이"라고 부르며 칭찬 한마디에도 허둥댄다'] } },
  };
  const sample = (list, n) => [...list].sort(() => Math.random() - 0.5).slice(0, n);
  const recent = {}; // 캐릭터별 최근 대사. 같은 말을 되풀이하지 않게 한다.
  const spoke = (id, line) => { (recent[id] ||= []).push(line); recent[id] = recent[id].slice(-3); return line; };
  const near = n => n >= 60 ? 2 : n >= 40 ? 1 : 0;
  // 대사를 쓰기 직전에 보여 주는 말투 안내
  // 호칭을 늘 알려 주면 작은 모델은 적을 때리면서도 동료 이름부터 부른다. 그래서 전투에서는 동료를 돌보는 리나에게만 준다.
  function voice(u, fight) {
    const p = PERSONA[u.id];
    return `[${u.name}의 말투] ${p.talk}
${fight && u.id !== 'rina' ? '지금은 적에게 외치는 말이다. 동료를 부를 때는 "씨"를 붙이지 않는다.' : `부르는 말: ${Object.entries(p.call).map(([k, v]) => `${names[k]}에게는 ${v[near(u.rel[k])]}`).join('. ')}. 그 사람에게 직접 말할 때만 쓴다.`}
말투 본보기(느낌만 따르고 문장은 베끼지 않는다):\n${sample(p.says, 3).map(x => `- ${x}`).join('\n')}${recent[u.id] ? `\n방금 한 말이라 다시 쓰면 안 되는 문장: ${recent[u.id].join(' / ')}` : ''}
글로 쓴 문장이 아니라 입으로 내뱉는 생생한 말이어야 한다.\n`;
  }
  const relWord = n => n >= 80 ? '깊이 신뢰' : n >= 60 ? '호감' : n >= 40 ? '보통' : n >= 20 ? '껄끄러움' : '싫어함';
  const names = { kai: '카이', rina: '리나', born: '보른', sera: '세라' };

  function systemPrompt(id) {
    const p = PERSONA[id];
    return `너는 판타지 게임의 등장인물이다. 항상 이 인물로서 생각하고 한국어로만 말한다.
인물: ${p.who}
일행: 카이(대장, 검사), 리나(치유사), 보른(전사), 세라(마법사)
대사는 짧은 입말로 한다. 설명하거나 상황을 해설하지 않는다. 숫자나 게임 용어(HP, MP)를 대사에 넣지 않는다.
속마음과 대사 모두 욕설, 비속어, 성별을 깔보는 말을 쓰지 않는다. 투덜거려도 아이가 봐도 되는 말만 쓴다.`;
  }
  // 소중한 추억과 최근 기억을 나눠서 알려 준다
  function memo(u) {
    const { treasures, recent } = R.memories(u), list = a => a.map(m => `- ${R.recall(u, m)}`).join('\n');
    return `잊을 수 없는 추억:\n${list(treasures)}${recent.length ? `\n최근 기억:\n${list(recent)}` : ''}`;
  }
  const minds = u => `관계: ${Object.entries(u.rel).map(([k, v]) => `${names[k]} ${relWord(v)}`).join(', ')}
${memo(u)}`;

  // "보른, 막아 줘"처럼 이름을 부르며 시작한 명령은 그 동료에게만 간다
  function orderFor(s, id) {
    const m = /^(리나|보른|세라)(?![을를이가의])/.exec(s.order || '');
    return m && m[1] !== names[id] ? '' : s.order || '';
  }
  const resting = u => {
    const l = u.skills.filter(k => R.cooling(u, k)).map(k => `${R.SKILLS[k].name}(${R.cooling(u, k)}라운드 뒤)`);
    return l.length ? `아직 다시 쓸 수 없는 기술: ${l.join(', ')}\n` : '';
  };
  // AI에게 보여 줄 행동. AI는 겁이 나면 멀쩡할 때도 방어를 고르므로, 방어할 까닭이 있을 때만 목록에 넣는다:
  // 막으라는 명령, 공격받을 참인데 체력이 낮음, 마법사의 마력이 바닥남(두 번 잇따라는 안 되고, 마무리할 기회가 없을 때)
  function options(s, id) {
    const u = get(s, id), acts = legal(s, id), aimed = live(s.foes).some(f => !f.frozen && (f.intent.sweep || R.realTarget(s, f) === u));
    const ordered = /방어|막아|버티|버텨|지켜|수비|조심|쉬어|아껴|모아/.test(orderFor(s, id)), weak = aimed && u.hp / u.max < .45;
    const dry = u.mp < ({ rina: 6, sera: 8 }[id] || 0) && !/^방어/.test(u.last || '') && !acts.some(a => a.kill >= .5);
    return ordered || weak || dry ? acts : acts.filter(a => a.skill !== 'guard');
  }
  function battlePrompt(s, id) {
    const u = get(s, id), pct = x => Math.round(x.hp / x.max * 100);
    const state = x => x.hp <= 0 ? '쓰러짐' : `HP ${x.hp}/${x.max}${pct(x) < 35 ? ' (위험)' : ''}${x.poison ? ' (독에 걸림, 치유하면 풀림)' : ''}${x.shield ? `, 보호막 ${x.shield}` : ''}`;
    const trait = f => [f.armor && '몸이 단단해 칼과 도끼는 절반만 통하고 마법은 잘 통함', f.fiery && '불에 강하고 얼음에 약함', f.poison && '맞으면 독에 걸림', f.drain && '물어서 피를 빨아 회복함', f.raging && '분노해서 더 세짐', f.shocked && '번개에 맞아 공격이 약해짐'].filter(Boolean).map(t => `, ${t}`).join('');
    const foe = f => {
      const t = !f.intent.sweep && R.realTarget(s, f);
      return `- ${f.name}: HP ${f.hp}/${f.max}, ` + (f.frozen ? '얼어붙어 못 움직임' : t ? `${t.id === id ? '너' : josa(t.name, '을를')}${t.id === id ? '를' : ''} 노리는 중` : f.breath ? '모두에게 불숨을 뿜으려는 중' : '전체 공격 준비 중') + trait(f);
    };
    return `${minds(u)}

[전투 ${s.round}라운드]
너(${u.name}): ${state(u)}, MP ${u.mp}/${u.mmax}
아군:\n${s.party.filter(p => p.id !== id).map(p => `- ${p.name}: ${state(p)}`).join('\n')}
적:\n${live(s.foes).map(foe).join('\n')}
카이의 명령: ${orderFor(s, id) ? `"${orderFor(s, id)}"` : '없음 (알아서 판단)'}

${resting(u)}할 수 있는 행동:\n${options(s, id).map(a => `- ${a.label} (${a.hint})`).join('\n')}

${voice(u, true)}
적은 아군이 모두 움직인 뒤에 공격한다. 그래서 적을 먼저 쓰러뜨리면 그 적의 공격도 사라진다. 처치 확률이 있는 공격이 있으면, 위급해도 방어만 하지 말고 마무리를 노릴지 따져 봐라. 급히 치료하거나 지켜 줄 사람이 없으면 공격해라. 그래야 싸움이 빨리 끝나 모두 덜 다친다.
네 성격, 관계, 기억, 명령을 모두 따져 행동 하나를 골라라. 명령은 보통 따르지만, 네 성격이나 상황에 맞지 않으면 거부해도 된다.
JSON으로 답하라: thought(남에게 말하지 않는 솔직한 속마음, 혼잣말로 열 단어 이내의 짧은 한 문장${id === 'sera' ? '. 겉으로 하는 말과 달리 동료를 아끼는 진심을 드러낸다' : ''}), order(카이의 명령을 "따름" 또는 "거부"), action(위 목록의 행동 이름), line(고른 행동을 하며 ${u.name}의 말투로 내뱉는 짧고 재치 있는 한마디, 스무 자 안팎), other(네 차례 전에 노리던 적이 먼저 쓰러지거나 살릴 동료가 이미 나았을 때 대신 할 행동 이름. action과 다른 상대나 다른 기술), otherLine(other를 하며 내뱉는 한마디, 스무 자 안팎)`;
  }
  const str = max => ({ type: 'string', minLength: 2, maxLength: max });
  const obj = props => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });

  // ---- 내장 AI 연결 ----
  // rest: 사용량을 넘겨 쉬는 동안의 끝 시각. live: 지금 AI에게 물어봐도 되는가
  const link = { on: false, base: '', model: '', use: true, rest: 0, error: '', get live() { return this.on && this.use && Date.now() >= this.rest; } };
  async function connect() {
    link.on = false;
    const loc = root.location, bases = [];
    if (loc && /^http:$/.test(loc.protocol)) bases.push(loc.origin);
    if (!loc || loc.protocol !== 'https:') bases.push('http://127.0.0.1:8080');
    for (const b of new Set(bases)) try {
      const r = await fetch(b + '/v1/models', { signal: AbortSignal.timeout(2500) });
      if (!r.ok) continue;
      const j = await r.json();
      link.model = String(j.data[0].id).split(/[\\/]/).pop().replace(/\.gguf$/i, '');
      if (link.model === 'model') link.model = '내장 AI';
      link.base = b; link.on = true; break;
    } catch { /* 다음 주소 */ }
    return link.on;
  }
  async function connectClaude() { // claude.ai에 올린 미리보기 전용. PC판에서는 쓰이지 않는다.
    try { link.claude = root.claude && root.claude.use ? await root.claude.use('sample') : null; } catch { link.claude = null; }
    if (link.claude) { link.on = true; link.model = 'Claude'; }
    return link.on;
  }
  // 폰 버전: Firebase AI Logic으로 Gemini에 연결한다. 설정은 gemini.js
  const hasGemini = () => !!(root.GEMINI && root.GEMINI.siteKey && root.location && root.location.hostname === root.GEMINI.host);
  let fire = null;
  async function connectGemini() {
    if (!hasGemini() || root.navigator.onLine === false) return false;
    const G = root.GEMINI, V = './vendor/firebase/firebase-';
    try {
      if (!fire) {
        const [app, check, ai] = await Promise.all([import(V + 'app.js'), import(V + 'app-check.js'), import(V + 'ai.js')]);
        const a = app.initializeApp(G.config);
        const c = check.initializeAppCheck(a, { provider: new check.ReCaptchaEnterpriseProvider(G.siteKey), isTokenAutoRefreshEnabled: true });
        fire = { ai, svc: ai.getAI(a, { backend: new ai.GoogleAIBackend() }), token: () => check.getToken(c) };
      }
      await fire.token(); // 우리 게임에서 온 요청이라는 출입증. 못 받으면 AI도 쓸 수 없다
      link.gemini = true; link.on = true; link.rest = 0; link.error = ''; link.model = 'Gemini';
    } catch (e) { link.error = '출입증(App Check) 실패'; console.warn('Gemini 연결 실패', e); }
    return link.on;
  }
  const connectAny = async () => await connect() || await connectClaude() || await connectGemini();
  // Gemini가 모르는 글자 수 제한은 빼고 보낸다
  const plain = o => Array.isArray(o) ? o.map(plain) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'minLength' && k !== 'maxLength').map(([k, v]) => [k, plain(v)])) : o;
  let tired = 0;
  const WAIT = 9000; // 대개 1~8초
  // 앞사람의 연출이 끝난 뒤 더 기다려 주는 시간. 넘기면 저장된 행동으로 넘어간다
  const patience = () => link.gemini ? 2000 : 8000;
  // 모델이 가끔 욕설을 쓴다. 섞인 답은 버리고 저장된 행동과 대사를 쓴다
  const RUDE = /(저|그|썅|쌍|미친|망할|썩을)\s?년(?![도간대])|이년(?!간|\s?(전|동안|만))|씨발|시발(?!점)|병신|지랄|좆|개새|[이저그]\s?새끼|창녀/;
  async function askGemini(system, user, schema, ms) {
    try {
      const m = fire.ai.getGenerativeModel(fire.svc, { model: root.GEMINI.model, systemInstruction: system,
        generationConfig: { temperature: 0.9, maxOutputTokens: 2048, responseMimeType: 'application/json', responseJsonSchema: plain(schema), thinkingConfig: { thinkingLevel: 'MINIMAL' } } });
      const r = await m.generateContent(user, { timeout: Math.min(ms || WAIT, WAIT) });
      const text = r.response.text(), j = JSON.parse(text); tired = 0;
      if (RUDE.test(text)) throw new Error('거친 말이 섞임');
      return j;
    } catch (e) {
      const status = e.customErrorData && e.customErrorData.status;
      console.warn('Gemini 응답 실패', status || '', e.message);
      if (status === 429 && /overloaded/i.test(e.message)) { link.rest = Date.now() + 8000; throw new Error('AI가 붐벼 잠시 쉼'); } // 사용량과 무관하게 구글이 붐빌 때
      if (status === 429) { link.rest = Date.now() + (tired++ ? 600000 : 60000); throw new Error('AI 사용량을 넘겨 잠시 쉼'); }
      if ([400, 401, 403, 404].includes(status) || e.code === 'api-not-enabled') { link.on = false; link.error = `연결 거절 ${status || ''}`.trim(); throw new Error('AI 연결 거절'); }
      throw new Error(e instanceof SyntaxError ? 'AI 답을 읽지 못함' : 'AI 응답 없음');
    }
  }
  // 최근 1분 동안 보낸 요청 수. 너무 몰리면 사용량 제한에 걸린다
  const sent = [], crowded = () => { while (sent[0] < Date.now() - 60000) sent.shift(); return sent.length >= 11; };
  async function ask(id, user, schema, ms, system = systemPrompt(id), max = 220) {
    sent.push(Date.now());
    if (link.gemini) return askGemini(system, user, schema, ms);
    if (link.claude) try {
      return await link.claude.json(`${system}\n\n${user}\n\n다음 JSON 스키마에 맞는 JSON 하나만 출력하라: ${JSON.stringify(schema)}`, { cache: false, signal: AbortSignal.timeout(ms || 45000) });
    } catch (e) { if (e.code === 'not_granted') link.on = false; throw e; }
    const r = await fetch(link.base + '/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(ms || 45000),
      body: JSON.stringify({
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.7, top_p: 0.9, max_tokens: max, cache_prompt: true,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema } },
      }),
    });
    if (!r.ok) throw new Error('AI 응답 ' + r.status);
    return JSON.parse((await r.json()).choices[0].message.content);
  }
  // 작은 모델은 가끔 다른 나라 글자를 섞는다. 한글, 영문, 숫자, 문장부호만 남긴다.
  const clean = t => String(t || '').replace(/[^\uac00-\ud7a3\u3130-\u318fa-zA-Z0-9\s.,!?~…'"“”‘’·:;()\-♪]/g, '').replace(/\s+/g, ' ').replace(/^[\s.,]*(?=[가-힣])/, '').replace(/^["“”']+|["“”']+$/g, '').trim();

  // ---- 저장된 기본 행동 ----
  const L = root.Lines || require('./lines.js'); // 대사는 lines.js에 있다
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // 요즘 한 말은 피해서 고른다. 다 했던 말이면 가장 오래된 것을 고른다
  const said = [];
  function fresh(list) {
    const left = list.filter(x => !said.includes(x)), x = left.length ? pick(left) : [...list].sort((a, b) => said.lastIndexOf(a) - said.lastIndexOf(b))[0];
    said.push(x); if (said.length > 60) said.shift(); return x;
  }
  // 리나는 사이에 따라 "보른 씨", "아저씨", "세라 씨", "세라 언니"라고 부른다
  function call(u, line) {
    if (u.id !== 'rina') return line; const b = u.rel.born >= 60 ? '아저씨' : '보른 씨', c = u.rel.sera < 40 ? '세라 씨' : '세라 언니';
    return line.replace(/보른(이(?=[ 요랑])|은|을)?/g, (all, j, at) => b + (j === '이' ? line[at + all.length] === ' ' ? '가' : '' : { 은: '는', 을: '를' }[j] || '')).replace(/세라(?: 언니)?/g, c);
  }
  // 상황에 어울리는 말이 있으면 그 말을, 없으면 기술에 맞는 말을 고른다
  function speak(s, u, a) {
    const foes = live(s.foes), spots = L.SPOT, rest = !a.target || get(s, a.target).side !== 'foe', weak = live(s.party).find(p => p !== u && p.hp / p.max < .35), f = a.target && get(s, a.target);
    const may = [[a.kill >= .85, 'kill', .5], [u.hp / u.max < .35 && !a.heal, 'hurt', .45], [weak && !rest, 'mate', .45], [foes.some(x => x.id === 'dragon') && !rest, 'boss', .25], [foes.length === 1 && !rest, 'last', .22]];
    const hit = may.find(m => m[0] && Math.random() < m[2]), furry = foes.some(x => x.kind === 'wolf'), base = L.SKILL[a.skill];
    const list = hit ? spots[hit[1]][u.id] : (Array.isArray(base) ? base : base[u.id]).filter(x => (furry || !/털북숭이/.test(x)) && (foes.length === 3 || !/셋 다/.test(x)));
    return call(u, fresh(list).replaceAll('{m}', weak ? weak.name : '').replaceAll('{f}', f ? f.name : ''));
  }
  function readOrder(s, id) { // 명령 문장에서 뜻만 대충 읽는다
    const t = orderFor(s, id);
    return { heal: /치유|치료|회복|살려/.test(t), guard: /방어|막아|버티|지켜|수비/.test(t), hit: /공격|처치|쓰러|몰아|부숴|집중/.test(t),
      foe: live(s.foes).find(f => f.name.split(' ').some(w => t.includes(w))) };
  }
  function fallback(s, id) {
    const u = get(s, id), acts = legal(s, id), o = readOrder(s, id);
    const has = (k, t) => acts.find(a => a.skill === k && (!t || a.target === t));
    const hurtAlly = live(s.party).sort((a, b) => a.hp / a.max - b.hp / b.max)[0], ratio = hurtAlly.hp / hurtAlly.max;
    const mainly = { rina: 'light', born: 'axe', sera: 'fire' }[id];
    const weak = o.foe || live(s.foes).sort((a, b) => a.hp / R.effect(mainly, a) - b.hp / R.effect(mainly, b))[0]; // 잘 통하는 적부터
    const strong = live(s.foes).filter(f => !f.frozen).sort((a, b) => b.atk - a.atk)[0];
    const aimed = live(s.foes).filter(f => !f.intent.sweep && !f.frozen);
    // 마무리: 적은 아군 다음에 움직이므로, 쓰러뜨리면 그 적의 공격도 사라진다. 확률이 높을수록 자주 노린다.
    // 겁 많은 리나는 꽤 확실할 때만, 보른은 과감하게 노린다. 마지막 적이면 더 과감해진다. 얼어붙은 적은 급하지 않다.
    const finish = () => {
      const last = live(s.foes).length === 1, list = [];
      for (const x of acts) if (x.kill) list.push([x, x.kill * (get(s, x.target).frozen ? .4 : 1), x.kill]); else if (x.falls && x.falls.length) list.push([x, 1 - x.falls.reduce((q, [f, p]) => q * (1 - p * (get(s, f).frozen ? .4 : 1)), 1), Math.max(...x.falls.map(f => f[1]))]);
      if (!list.length) return;
      const cost = x => R.SKILLS[x.skill].cost, best = list.sort((x, y) => Math.abs(y[1] - x[1]) > .05 ? y[1] - x[1] : cost(x[0]) - cost(y[0]))[0]; // 비슷하면 MP를 아낀다
      const least = o.guard ? .9 : { rina: .6, born: .25, sera: .35 }[id] * (last ? .6 : 1);
      if (best[1] >= least && (best[1] >= .85 || Math.random() < best[1] + (last ? .25 : .1))) {
        const name = best[0].target ? get(s, best[0].target).name : '저놈들';
        return [best[0], best[2] >= .85 ? { rina: `${name}만 쓰러뜨리면 아무도 안 다쳐!`, born: '막을 것 없다. 여기서 끝낸다.', sera: '끝낼 수 있어. 막는 것보다 이게 빨라.' }[id]
          : { rina: '무섭지만... 지금이 기회일지도 몰라.', born: '웅크리다 죽느니 한 방에 건다!', sera: `확률은 ${Math.round(best[2] * 100)}%쯤. ...걸어 볼 만해.` }[id]];
      }
    };
    const rested = /^방어/.test(u.last || ''); // 지난번에 막았으면 이번에는 움직인다
    const inDanger = live(s.foes).some(f => !f.frozen && (f.intent.sweep || R.realTarget(s, f) === u));
    let a, thought;
    const go = (act, why) => { if (!a && act) { a = act; thought = why; } };
    const end = finish(); if (end) go(...end);
    if (id === 'rina') {
      const need = o.hit ? 0.4 : o.heal ? 0.9 : 0.6;
      if (live(s.party).filter(p => p.hp / p.max < 0.65).length >= 3) go(has('healall'), '다들 다쳤어. 한꺼번에 치료해야 해.');
      if (ratio < need) go(has('heal', hurtAlly.id), `${hurtAlly.id === id ? '내' : hurtAlly.name + '의'} 상처가 제일 깊어.`);
      const sick = live(s.party).filter(p => p.poison && p.hp / p.max < 0.85).sort((a, b) => a.hp - b.hp)[0];
      if (sick) go(has('heal', sick.id), '독이 퍼지기 전에 풀어 줘야 해.');
      if (ratio < 0.4) go(has('healall'), '지금 쓸 수 있는 건 이것뿐이야.');
      if (o.guard || u.mp < 12 && !rested) go(has('guard'), '지금은 힘을 모아 두자.');
      go(has('light', weak.id));
    } else if (id === 'born') {
      const hurtMate = t => ['rina', 'sera'].includes(t.id) && t.hp / t.max < 0.75, frail = aimed.some(f => hurtMate(get(s, f.intent.target))); // 노려지는 리나나 세라가 다쳤으면 막아선다
      if ((o.guard || frail || aimed.length >= 2 && ratio < 0.5) && u.hp > 30) go(has('taunt'), '저 녀석들 다치는 꼴은 죽어도 못 본다.');
      if (o.guard && inDanger || u.hp / u.max < 0.25 && inDanger && !rested) go(has('guard'), '젠장, 숨 좀 돌리자.');
      go(has('duo', weak.id), '때리는 만큼 다 같이 막는다. 리나, 가자.');
      if (u.hp > 40) go(has('crush', weak.id));
      go(has('axe', weak.id));
    } else {
      if ((live(s.foes).length >= 2 || ratio < 0.6) && !o.foe) go(has('thunder'), '보른 도끼에 번개를 실으면 놈들 기세가 꺾여. ...덜 다치겠지.');
      if (live(s.foes).length >= 3 && !o.foe) go(has('bolt'), '셋이 모여 있어. 한 번에 치는 게 이득이야.');
      if ((ratio < 0.4 || o.guard) && strong) go(has('freeze', strong.id), '저러다 정말 다치겠어. ...내가 막아야지.');
      const cold = live(s.foes).filter(f => f.fiery && !f.frozen).sort((a, b) => b.atk - a.atk)[0];
      if (cold && !o.foe) go(has('freeze', cold.id), '불덩이한테는 얼음이 약이지.');
      go(has('fire', weak.id));
      if (u.mp < 8 && !rested) go(has('guard'), '마력을 모아야 해.');
      go(has('spark', weak.id));
    }
    return { action: a.id, label: a.label, thought: thought || fresh(L.THINK[id]), line: speak(s, u, a), refuse: false, by: 'rule', ms: 0 };
  }

  const NEXT = { rina: '앗, 그럼 생각해 둔 다른 방법으로 해야지.', born: '흥, 그럼 다음 수로 간다.', sera: '이럴 줄 알고 하나 더 생각해 뒀어.' };
  async function decide(s, id) {
    if (!link.live) return fallback(s, id);
    const acts = options(s, id), t0 = Date.now();
    try {
      const j = await ask(id, battlePrompt(s, id), obj({
        thought: str(70), order: { type: 'string', enum: ['따름', '거부'] }, action: { type: 'string', enum: acts.map(a => a.label) }, line: str(60), other: { type: 'string', enum: acts.map(a => a.label) }, otherLine: str(60) }), undefined, undefined, 300);
      const a = acts.find(x => x.label === j.action);
      if (!a) throw new Error('목록에 없는 행동');
      const b = acts.find(x => x.label === j.other && x !== a); // 상황이 바뀌면 쓸 두 번째 수
      return { other: b && { action: b.id, label: b.label, thought: NEXT[id], line: clean(j.otherLine) }, action: a.id, label: a.label, thought: clean(j.thought), line: spoke(id, clean(j.line)), refuse: !!orderFor(s, id) && j.order === '거부', by: 'ai', ms: Date.now() - t0 };
    } catch (e) {
      return { ...fallback(s, id), error: e.name === 'TimeoutError' ? '응답 시간 초과' : e instanceof TypeError ? 'AI 연결 끊김' : e.message };
    }
  }

  // ---- 적의 생각 ----
  // 적의 성격도 여기만 고치면 바뀐다.
  const FOES = {
    wolf1: '잿빛 늑대. 굶주렸다. 피 냄새가 나는, 다친 먹잇감을 좋아한다.',
    wolf2: '외눈 늑대. 원한이 깊다. 자기를 다치게 한 상대를 끝까지 쫓는다.',
    shaman: '고블린 주술사. 교활하다. 치료하거나 마법을 쓰는 귀찮은 상대를 먼저 없애려 한다.',
    troll: '이끼 트롤. 단순하고 성질이 급하다. 가장 아프게 때린 상대나 도발한 상대에게 분노한다.',
    goblin: '고블린 척후병. 비겁하다. 약하거나 만만한 상대를 노리고 강한 상대는 피한다.',
    toad: '늪 두꺼비. 느긋한 먹보다. 맛있어 보이거나 자기를 귀찮게 한 상대를 삼키려 한다.',
    mush1: '독버섯. 조용히 약해진 상대에게 독을 뿌린다.',
    mush2: '점박이버섯. 심술궂다. 독을 풀어 주는 치유사를 싫어한다.',
    bat1: '흡혈 박쥐. 다친 상대의 피 냄새에 끌린다.',
    bat2: '찢긴날개 박쥐. 밝은 빛을 싫어해 치유사와 마법사를 노린다.',
    golem: '수정 골렘. 동굴을 지키라는 오래된 명령만 따른다. 자기를 가장 많이 깨뜨린 상대를 침입자로 여긴다.',
    ember: '불씨 정령. 장난꾸러기다. 얼음 마법이나 치유를 쓰는 상대를 방해한다.',
    dragon: '재의 용. 오만하고 오래 살았다. 자기를 가장 아프게 한 상대를 벌하고, 귀찮으면 모두 태워 버린다.',
  };
  const FOE_TALK = {
    shaman: ['낄낄 웃으며 약 올리는 말투, 말끝을 "~까나?", "~지롱"처럼 늘인다', ['낄낄! 약손 언니부터 재워 줄까나~?', '킥킥, 주문 외울 틈은 안 줄 거지롱!', '어디 보자~ 누가 제일 맛있게 울까나?', '낄낄, 지팡이 떨어뜨리겠다~?']],
    troll: ['서툴고 짧은 말, 자기를 "트롤"이라고 부른다', ['너, 트롤 때렸다. 트롤, 많이 화났다!', '시끄러운 놈. 트롤, 납작하게 만든다!', '트롤 다리다! 작은 것들, 못 지나간다!', '아프다! 너, 혼난다!']],
    goblin: ['비겁하게 깐족거리는 말투, "헤헷", "~라구"를 쓴다', ['헤헷, 센 놈은 싫고~ 너! 너로 정했다!', '약한 놈부터 치는 게 똑똑한 거라구!', '히히, 등 뒤가 텅 비었네~', '나 말고 저 트롤한테 덤비라구!']],
    toad: ['느릿느릿하고 배고픈 말투, "개굴"을 섞는다', ['개굴... 너, 한입 거리다.', '배고프다, 개굴. 가만히 있어라~', '꿀꺽... 아니, 아직 안 삼켰다, 개굴.', '늪에 온 건 다 내 밥이다, 개굴!']],
    golem: ['감정 없이 끊어지는 말투, 오래된 경비병처럼 말한다', ['침입자. 확인.', '명령. 지킨다. 부순다.', '금. 갔다. 너. 제거한다.', '빛. 꺼라. 돌아가라.']],
    ember: ['촐싹대는 꼬마 말투, "화르륵"을 섞는다', ['화르륵! 앗 뜨거, 네가!', '헤헤, 얼음은 반칙이야!', '불장난하자, 불장난!', '용님이 보고 계신다, 화르륵!']],
    dragon: ['오만하고 느긋한 옛 말투, "~느냐", "~로다"를 쓴다', ['하찮은 것이 감히 내 비늘에 흠을 내느냐.', '재가 될 이름 따위 묻지 않겠다.', '백 년 만에 재미있는 불쏘시개로다.', '그 떨리는 손으로 나를 겨누느냐?']],
  };
  const GRUNT = { wolf1: ['크르르...', '킁, 킁... 크릉!'], wolf2: ['그르르릉!', '카앙!'], mush1: ['푸슈슉!', '포포포...'], mush2: ['푸쉬익!', '보글보글...'], bat1: ['끼이익!', '파닥파닥!'], bat2: ['끼끼끽!', '키이이!'], ...Object.fromEntries(Object.entries(FOE_TALK).map(([k, v]) => [k, v[1]])) };
  const SWEEP = '전체 공격';
  function foePrompt(s) {
    const foes = live(s.foes), top = f => Object.entries(f.hurtBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${names[k]}에게 ${n}`).join(', ');
    return `[${s.round}라운드 시작]
상대편:\n${live(s.party).map(p => `- ${p.name}(${p.job}): HP ${p.hp}/${p.max}${p.hp / p.max < .35 ? ' (위험)' : ''}${p.last ? `, 지난 행동: ${p.last}` : ''}`).join('\n')}
우리 편:\n${foes.map(f => `- ${f.id} = ${FOES[f.id]} HP ${f.hp}/${f.max}. ${top(f) ? `지금까지 ${top(f)} 피해를 입음.` : '아직 다치지 않음.'}${R.canSweep(f) ? ` "${SWEEP}" 가능(모두에게 약한 피해).` : ''}`).join('\n')}

${foes.filter(f => FOE_TALK[f.id]).map(f => `[${f.name}의 말투] ${FOE_TALK[f.id][0]}. 본보기(베끼지 않는다): ${sample(FOE_TALK[f.id][1], 2).join(' / ')}`).join('\n')}

각자 자기 성격과 지금 상황에 맞게 이번에 누구를 칠지 정하라. 서로 다른 이유로 움직인다.
JSON으로 답하라. 적마다 thought(왜 그 상대인지 속마음, 열 단어 이내의 짧은 한 문장), target(상대 이름${foes.some(R.canSweep) ? ` 또는 "${SWEEP}"` : ''}), line(말투가 적힌 적만, 공격하며 그 상대에게 자기 말투로 외치는 짧은 한마디)`;
  }
  const PLOT = '너는 판타지 게임에서 적 무리를 맡는다. 각 적의 성격대로 생각하고 한국어로만 답한다. 숫자나 게임 용어를 말하지 않는다. 악당이라도 욕설, 비속어, 성별을 깔보는 말은 쓰지 않는다.';
  // 규칙이 정한 기본 작전
  function basePlot(s) {
    const base = {};
    for (const f of live(s.foes)) base[f.id] = { thought: f.intent.sweep ? f.breath ? '모조리 태워 버린다.' : '한꺼번에 쓸어버린다.' : `${josa(names[f.intent.target], '을를')} 노린다.`, line: pick(GRUNT[f.id]), by: 'rule' };
    return base;
  }
  // 이번 라운드의 작전. AI가 실패하거나 늦으면(still이 거짓) 기본 작전을 그대로 둔다.
  async function plot(s, still = () => true) {
    const foes = live(s.foes), base = basePlot(s), t0 = Date.now();
    if (!link.live) return base;
    try {
      const j = await ask(null, foePrompt(s), obj(Object.fromEntries(foes.map(f => [f.id, obj({ thought: str(80),
        target: { type: 'string', enum: [...live(s.party).map(p => p.name), ...(R.canSweep(f) ? [SWEEP] : [])] }, ...(FOE_TALK[f.id] ? { line: str(30) } : {}) })]))), 45000, PLOT, 420);
      if (!still()) return base;
      const plan = {};
      for (const f of foes) { const p = j[f.id] || {}; plan[f.id] = p.target === SWEEP ? { sweep: true } : { target: Object.keys(names).find(k => names[k] === p.target) }; }
      const ok = R.setPlan(s, plan), ms = Date.now() - t0;
      return Object.fromEntries(live(foes).map(f => [f.id, ok.includes(f.id) ? { thought: clean(j[f.id].thought), line: clean(j[f.id].line) || base[f.id].line, by: 'ai', ms }
        : { ...base[f.id], thought: `이미 둘이 달려들었으니 ${josa(names[f.intent.target], '을를')} 노린다.` }]));
    } catch { return base; }
  }

  // ---- 모닥불 ----
  async function campLine(s, id, ending) {
    const u = get(s, id), { treasures } = R.memories(u);
    const news = treasures.filter(m => !m.core), from = news.length ? news : treasures;
    const memory = pick(from.slice(0, 3)), last = memory.soft && u.rel[memory.about] >= 60 ? memory.soft : memory.t; // 소중한 추억에서 하나를 꺼낸다
    if (link.live) try {
      const j = await ask(id, `${minds(u)}\n\n${ending ? '재의 용을 물리쳤고 여행이 끝났다. 되찾은 다리를 건너 집으로 돌아가는 아침이다.' : `방금 ${R.STAGES[s.stage].name}에서 전투가 끝나고 모두 모닥불 앞에 앉았다. ${(R.STAGES[s.stage + 1] || {}).ahead || ''}`}
${voice(u)}지금 문득 이 추억이 떠올랐다: "${last}"
이 일에 대해 지금 어떤 마음인지 카이나 그 동료에게 말을 건네라. 겪은 일을 사실과 다르게 바꾸지 않는다.
JSON으로 답하라: line(대사 한두 문장, 쉰 자 안팎으로 짧게)`, obj({ line: str(150) }));
      return { line: spoke(id, clean(j.line)), by: 'ai' };
    } catch { /* 아래 기본 대사 */ }
    const about = !ending && L.AHEAD[(R.STAGES[s.stage + 1] || {}).key]; // 다음 길 이야기와 추억 이야기를 번갈아 한다
    if (about) return { line: call(u, fresh(about[id])), by: 'rule' };
    return { line: call(u, fresh(L.RECALL[id]).replace('{t}', last)), by: 'rule' };
  }
  // 성격에 빠진 채로는 평범한 말도 욕으로 듣는다. 그래서 말의 종류는 성격 없이 따로 판정하고, 점수는 여기서 정한다.
  const FEEL = { '욕설이나 무시': -5, '비난이나 불평': -3, '일상적인 말이나 질문': 0, '칭찬이나 위로': 2, '감사나 사과': 3 };
  async function judge(text) {
    const j = await ask(null, `예시:
"너 진짜 쓸모없다" → 욕설이나 무시
"왜 아까 안 도와줬어" → 비난이나 불평
"보른 어떻게 생각해?" → 일상적인 말이나 질문
"세라가 너 무섭대" → 일상적인 말이나 질문
"내일은 비가 올까?" → 일상적인 말이나 질문
"오늘 정말 잘 싸웠어" → 칭찬이나 위로
"덕분에 살았어, 고마워" → 감사나 사과

듣는 사람을 직접 깎아내리는 말만 욕설이나 비난이다. 다른 사람 이야기나 물어보는 말은 일상적인 말이다.
동료에게 한 말: "${text}"\n이 말의 종류를 골라 JSON으로 답하라: kind`,
      obj({ kind: { type: 'string', enum: Object.keys(FEEL) } }), 20000, '너는 문장의 종류를 분류하는 도구다. 말한 사람의 의도만 보고 하나를 고른다.');
    return FEEL[j.kind] || 0;
  }
  const LIKING = ['아직 어렵고 불편해한다.', '나쁘지 않게 생각한다.', '무척 좋아하고 믿는다.'];
  const guess = text => /고마|고맙|잘했|미안|믿|든든|최고|수고|괜찮/.test(text) ? 3 : /멍청|못하|못해|한심|실망|쓸모|겁쟁이/.test(text) ? -3 : 0;
  async function campReply(s, id, text, history) {
    const u = get(s, id);
    if (link.live) try {
      const sense = judge(text).catch(() => null); // 말의 종류와 대답을 한꺼번에 물어 기다림을 줄인다
      const about = Object.keys(u.rel).filter(k => k !== 'kai' && text.includes(names[k])); // 말에 나온 동료
      const j = await ask(id, `${minds(u)}\n\n${voice(u)}
모닥불 앞에서 카이와 둘이 이야기하는 중이다.${about.map(k => ` 너는 지금 ${josa(names[k], '을를')} ${LIKING[near(u.rel[k])]}`).join('')}
${history.slice(-4).map(h => `${h.who}: ${h.text}`).join('\n')}
카이: "${text}"

카이가 방금 한 말에 딱 맞게 대답하라. 질문이면 질문에 답하고, 다른 이야기로 새지 않는다.
JSON으로 답하라: heard(카이가 한 말의 뜻을 짧게), line(${u.name}의 말투로 하는 대답 한두 문장, 쉰 자 안팎으로 짧게)`,
        obj({ heard: str(40), line: str(150) }));
      const feeling = await sense;
      return { line: spoke(id, clean(j.line)), feeling: feeling ?? guess(text), by: 'ai' };
    } catch { /* 아래 기본 대사 */ }
    const f = guess(text);
    // 다른 동료 이야기면 그 사이에 맞게, 아는 낱말이 있으면 그 이야기로, 없으면 말의 뜻에 맞게 답한다
    const who = !f && Object.keys(L.ABOUT[id]).find(k => text.includes(names[k]) || k === 'born' && /아저씨/.test(text)), topic = !f && !who && L.TALK.find(t => t[0].test(text));
    const from = who ? L.ABOUT[id][who][['far', 'mid', 'near'][near(u.rel[who])]] : topic ? topic[1][id] : L.REPLY[id][Math.sign(f) + 1];
    return { line: call(u, fresh(from)), feeling: f, by: 'rule' };
  }

  const mateLine = k => L.MATE[k] && fresh(L.MATE[k]);
  root.Brain = { options, mateLine, judge, plot, basePlot, patience, crowded, foePrompt, link, connectAny, hasGemini, connect, connectClaude, decide, fallback, campLine, campReply, orderFor, relWord, battlePrompt, systemPrompt };
  if (typeof module !== 'undefined') module.exports = root.Brain;
})(typeof window !== 'undefined' ? window : globalThis);
