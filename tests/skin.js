// WebGL 캐릭터: 모두 구워지는지, 그래픽 장치가 끊겼다 돌아와도 그려지는지, 꺼지면 원래 그림이 보이는지
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 375, height: 553 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /굽기 실패|끔|없음/.test(m.text()) && errs.push(m.text()));
  const ok = (n, v) => console.log(v ? 'O' : 'X', n);
  await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; window.ctxs = []; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = f.call(this, k, ...a); if (k === 'webgl2' && c) ctxs.push(c); return c; }; });
  await p.goto('file://' + path.resolve(__dirname, '..') + '/index.html'); await p.click('#start'); await p.waitForSelector('[data-skill]');
  const drawn = () => p.evaluate(() => { const l = [...document.querySelectorAll('.unit')].filter(e => e.querySelector('.pic').clientWidth); return l.length > 4 && l.every(e => { const c = e.querySelector('.pic canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) n += d[i] > 200; return n > 60; }); });
  const until = async (f, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms; await p.waitForTimeout(400)) if (await f()) return true; return false; };
  ok('캐릭터가 모두 그려짐', await until(drawn));
  await p.evaluate(() => { window.ext = ctxs[0].getExtension('WEBGL_lose_context'); ext.loseContext(); }); await p.waitForTimeout(800); await p.evaluate(() => { ext.restoreContext(); document.querySelectorAll('.pic canvas').forEach(c => c.getContext('2d').clearRect(0, 0, 2000, 2000)); });
  ok('끊겼다 돌아와도 그려짐', await until(drawn, 12000));
  await p.evaluate(() => Skin.stop()); ok('끄면 원래 그림이 보임', await p.evaluate(() => !document.querySelector('.pic canvas') && [...document.querySelectorAll('.pic svg')].every(s => getComputedStyle(s).visibility === 'visible')));
  ok('오류 없음', !errs.length); if (errs.length) console.log(errs); await b.close();
})();
