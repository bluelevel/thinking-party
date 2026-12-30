// 회차별 완주 비율(기본 행동끼리): node tests/balance.js 회차 0 횟수   예: node tests/balance.js 5 0 400
const R=require('../rules.js'),B=require('../ai.js');
const [,,J,ks,N]=process.argv,H=R.HARDER;function fight(s){for(;;){if(s.round>80)return'lose';const k=R.get(s,'kai');if(k.hp>0){const a=R.legal(s,'kai'),low=R.live(s.party).find(p=>p.hp/p.max<.35),w=R.live(s.foes).sort((x,y)=>x.hp/R.effect('slash',x)-y.hp/R.effect('slash',y))[0],l=R.live(s.party),inj=l.reduce((x,p)=>x+p.hp/p.max,0)/l.length;
 const c=(inj<.65&&a.find(x=>x.id==='vow'))||a.find(x=>x.id==='flame:'+w.id)||(low&&a.find(x=>x.id==='potion:'+low.id))||a.find(x=>x.id==='smash:'+w.id)||a.find(x=>x.id==='slash:'+w.id);R.perform(s,'kai',c.id)}
 for(const id of['rina','born','sera'])if(!R.outcome(s)&&R.get(s,id).hp>0)R.perform(s,id,B.fallback(s,id).action);
 if(!R.outcome(s))for(const f of R.live(s.foes))R.foeAct(s,f.id);const o=R.outcome(s);if(o)return o;R.startRound(s)}}

// 한 여행을 끝까지. 지면 그 자리에서 같은 전투를 다시 하되 기록만 한다
function trip(s,only){let lost=0;for(let st=0;st<=R.LAST;st++){if(st){R.rest(s);for(const id of['rina','sera'])if(st%2)R.talkFeel(s,id,3);R.startStage(s,st)}
 const snap=JSON.stringify(s);let t=0;while(fight(s)==='lose'){lost++;if(only)return[1,s];s=R.restore(JSON.parse(snap));s.seed=(s.seed+ ++t*99991)%4294967296;if(t>8)break}R.cheer(s)}return[lost,s]}
const pool=[];for(let g=1;g<=60;g++){let s=R.newGame(g*7919);for(let j=1;j<+J;j++){s=trip(s)[1];s=R.nextJourney(s,g*7919+j)}pool.push(JSON.stringify(s))}
for(const k of ks.split(',')){let w=0;for(let i=0;i<N;i++){const s=R.restore(JSON.parse(pool[i%60]));s.seed=(i*104729+17)%4294967296;R.startStage(s,0);w+=!trip(s,true)[0]}console.log(J+'회차','+'+Math.round(k*100)+'%',(w/N*100).toFixed(0)+'%')}
