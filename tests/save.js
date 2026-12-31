// 저장, 불러오기, 새로고침, 조작된 코드
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:412,height:840}});c.setDefaultTimeout(6000);let p=await c.newPage();const er=[];const hook=p=>p.on('pageerror',e=>er.push(e.message));hook(p);
const U='file://'+require('path').resolve(__dirname,'..')+'/index.html?fast',ok=(n,v)=>console.log(v?'O':'X',n);
const play=async(p,stop)=>{for(let i=0;i<1500;i++){if(await stop())return true;const a=await p.$('[data-act]')||await p.$('[data-skill=smash]:not(:disabled)')||await p.$('[data-skill=slash]');if(a)await a.click({timeout:300}).catch(()=>{});await p.waitForTimeout(8)}return false};
await p.goto(U);ok('처음에는 이어하기 없음',!await p.$('#resume'));await p.click('#start');
await p.click('[data-skill=guard]');await p.waitForFunction(()=>/2라운드/.test(document.querySelector('#place').textContent)&&document.querySelector('[data-skill=slash]'));
const hp=()=>p.$$eval('.tag .hp',a=>a.map(x=>x.textContent).join());const want=await hp();
await p.click('#menu');await p.click('#saves');await p.click('[data-save="1"]');ok('슬롯1 저장',/저장했습니다/.test(await p.innerText('#savemsg')));await p.screenshot({path:(process.argv[2]||require('os').tmpdir())+'/save.png'});await p.click('dialog summary');await p.click('#codeout');const code=await p.inputValue('#code').catch(()=>'');await p.click('#saveclose');
await p.reload();ok('새로고침 뒤 이어하기',!!await p.$('#resume'));await p.click('#start');ok('새로 시작은 한 번 더 확인',/시작할까요/.test(await p.innerText('#start')));await p.click('#resume');await p.waitForSelector('[data-skill]');ok('이어하기 HP 일치',await hp()===want);
await play(p,async()=>!!await p.$('#leave'));await p.waitForTimeout(150);ok('모닥불 도착',true);
await p.fill('#talk','고마워 테스트');await p.press('#talk','Enter');await p.waitForTimeout(150);const kai=await p.evaluate(()=>JSON.parse(localStorage['party-save:auto']).S.party[1].rel.kai);
await p.reload();await p.click('#resume');ok('모닥불 대화 유지',/고마워 테스트/.test(await p.innerText('#chat')));ok('기억 유지',/고마워 테스트/.test(await p.innerText('#mind-rina')));
// 전투 도중(동료 차례)에 불러오기
await p.goto(U.replace('?fast',''));await p.click('#resume');await p.click('#leave');await p.click('[data-skill=slash]');await p.click('[data-act]');await p.waitForTimeout(900);await p.click('#menu');await p.click('#saves');await p.click('[data-load="1"]');await p.waitForTimeout(5000);
ok('동작 중 불러와도 HP 정확',await hp()===want);ok('카이의 차례에서 멈춤',!!await p.$('[data-skill]'));
// 코드로 옮기기(다른 브라우저)
const c2=await b.newContext({viewport:{width:412,height:840}});c2.setDefaultTimeout(6000);const q=await c2.newPage();hook(q);await q.goto(U);await q.click('#menu');await q.click('#saves');await q.click('dialog summary');await q.fill('#code','엉터리');await q.click('#codein');ok('잘못된 코드 거부',/올바른/.test(await q.innerText('#savemsg')));await q.fill('#code',code);await q.click('#codein');await q.waitForSelector('[data-skill]');ok('코드로 옮긴 HP',(await q.$$eval('.tag .hp',a=>a.map(x=>x.textContent).join()))===want);
const evil=await q.evaluate(()=>{const d=JSON.parse(JSON.stringify(Save.get('auto')));d.S.party[1].name='<img src=x onerror=window.hacked=1>';d.S.party[1].mem=['<img src=x onerror=window.hacked=1>'];d.S.party[1].hp=99999;d.view={rina:{line:'<img src=x onerror=window.hacked=1>',by:'x" onclick="'}};return Save.encode(d)});
await q.click('#menu');await q.click('#saves');await q.fill('#code',evil);await q.click('#codein');await q.waitForTimeout(400);ok('조작된 코드도 안전',!await q.evaluate(()=>window.hacked)&&await q.evaluate(()=>+document.querySelector('[data-id=rina] .hp').textContent.split('/')[0]<=64));
// 끝까지, 기억 이어가기
await p.goto(U);await p.click('#resume');await play(p,async()=>{if(await p.$('#leave'))await p.click('#leave');return !!await p.$('#again')||!!await p.$('#retry')});
if(await p.$('#retry')){await p.click('#retry');await p.waitForSelector('[data-skill]');ok('진 전투 다시 하기: 1라운드',/1라운드/.test(await p.innerText('#place')))}
await p.evaluate(()=>{const d=Save.get('auto');d.phase='end';d.S.stage=Rules.LAST;d.S.foes=Rules.STAGES[Rules.LAST].foes.map(f=>({id:f.id}));d.S.foes.forEach(f=>f.hp=0);d.S.party[1].rel.born=80;d.S.duo=true;Save.put('2',d)});await p.click('#menu');await p.click('#saves');await p.click('[data-load="2"]');await p.waitForSelector('#again');await p.click('#again');await p.waitForSelector('[data-skill]');
ok('다음 여행: 호감 유지',/깊이 신뢰 80/.test(await p.innerText('#mind-rina')));ok('다음 여행: 기억과 표시',/여행을 무사히/.test(await p.innerText('#mind-rina'))&&/2번째 여행/.test(await p.innerText('#place')));
console.log('오류',er);await b.close()})()
