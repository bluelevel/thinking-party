// 처음부터 끝까지 한 여행. node tests/journey.js, WebGL까지 보려면 GLON=1 (그래픽 장치가 없으면 느리므로 ONLY=a처럼 하나씩 돌린다)
const { chromium } = require('playwright');
const S = process.env.S || require('os').tmpdir();
const U = 'file://' + require('path').resolve(__dirname, '..') + '/index.html?fast' + (process.env.GLON ? '&gl' : '');
async function open(b, w, h, tag) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => console.log(tag, 'ERR', e.message));
  await p.goto(U);
  return p;
}
async function journey(b, w, h, tag) {
  const p = await open(b, w, h, tag), seen = [], t0 = Date.now();
  await p.click('#start');
  while (Date.now() - t0 < (process.env.GLON ? 95000 : 50000)) {
    const place = await p.innerText('#place');
    const name = place.split(',')[0] + (place.includes('모닥불') ? place.split(',')[1] : '');
    if (seen[seen.length - 1] !== name) seen.push(name);
    if (place.includes('여행 끝')) break;
    const act = await p.$('[data-act]') || await p.$('#leave') || await p.$('[data-skill=smash]:not(:disabled)') || await p.$('[data-skill=slash]');
    if (act) await act.click({ timeout: 300 }).catch(() => {});
    await p.waitForTimeout(8);
  }
  await p.waitForTimeout(500);
  console.log(tag, seen.join(' > '), '|', (await p.innerText('#ticker')).split('\n').join(' '));
  await p.screenshot({ path: `${S}/five-${tag}.png` });
}
async function old(b) { // 두 스테이지 시절에 다리에서 이기고 끝낸 저장
  const p = await open(b, 412, 840, 'old');
  await p.click('#start');
  await p.waitForSelector('[data-skill]');
  await p.evaluate(() => { const g = Rules.newGame(5); Rules.startStage(g, 2); g.foes.forEach(f => f.hp = 0); g.stage = 1; Save.put('2', { S: g, phase: 'end', view: {} }); });
  await p.click('#menu'); await p.click('#saves'); await p.click('[data-load="2"]');
  await p.waitForSelector('#leave');
  console.log('old:', await p.innerText('#place'), '|', await p.innerText('#leave'));
  await p.click('#leave'); await p.waitForSelector('[data-skill]');
  console.log('old next:', await p.innerText('#place'));
}
async function win(b) { // 용을 쓰러뜨린 뒤 결말
  const p = await open(b, 412, 840, 'win');
  await p.click('#start');
  await p.waitForSelector('[data-skill]');
  await p.evaluate(() => { const g = Rules.newGame(5); Rules.startStage(g, 4); g.foes[0].hp = 0; g.foes[1].hp = 5; Save.put('2', { S: g, phase: 'battle', view: {} }); });
  await p.click('#menu'); await p.click('#saves'); await p.click('[data-load="2"]');
  await p.click('[data-skill=slash]'); const a = await p.$('[data-act]'); if (a) await a.click();
  await p.waitForFunction(() => document.querySelector('#place').innerText.includes('여행 끝'));
  await p.waitForTimeout(900);
  console.log('win:', (await p.innerText('#ticker')).split('\n').join(' '), '|', await p.getAttribute('body', 'data-scene'));
  await p.screenshot({ path: `${S}/five-win.png` });
}
async function foes(b) { // 적 탭의 특징 설명
  const p = await open(b, 412, 840, 'foes');
  await p.click('#start'); await p.waitForSelector('[data-skill]');
  await p.evaluate(() => { const g = Rules.newGame(5); Rules.startStage(g, 3); Save.put('2', { S: g, phase: 'battle', view: {} }); });
  await p.click('#menu'); await p.click('#saves'); await p.click('[data-load="2"]'); await p.waitForTimeout(500);
  await p.getByText('적', { exact: true }).last().click(); await p.waitForTimeout(600);
  await p.screenshot({ path: `${S}/five-foes.png` });
}
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const only = process.env.ONLY, run = (n, f) => (only && only !== n ? Promise.resolve() : f()).catch(e => console.log(n, 'FAIL', e.message.slice(0, 200)));
  await Promise.all([run('a', () => journey(b, 412, 840, 'a')), run('b', () => journey(b, 375, 553, 'b')), run('old', () => old(b)), run('win', () => win(b)), run('foes', () => foes(b))]);
  await b.close();
})();
