// Screens, animation and sound. Rules live in engine.js, numbers in data.js, the computer player in ai.js.
{
const $=q=>document.querySelector(q), app=$('#app'), dlg=$('#dlg'), wait=ms=>new Promise(r=>setTimeout(r,ms));
const art=(id,b)=>ART[b?'b':'f'][id], pct=x=>Math.round(x*100);
const img=(id,b,c='')=>`<img src="${art(id,b)}" alt="" class="${c}">`;
const work=(id,c='')=>`<img src="${ART.w[id]}" alt="" class="${c}">`;
const chip=t=>`<span class="chip" style="background:${TYPES[t].c}">${t}</span>`, chips=id=>BY[id].t.map(chip).join(' ');
const short=id=>({marcus:'Marcus',sorjuana:'Sor Juana',zera:'Zera Yacob',khaldun:'Khaldun',zeno:'Zeno',suntzu:'Sun Tzu',christine:'Christine',gargi:'Gargi',haytham:'Ibn al-Haytham',hildegard:'Hildegard',pico:'Pico',chatelet:'Du Ch\u00e2telet'}[id]||BY[id].n.split(' ').pop());
const IDS=ROSTER.map(r=>r.id), ROLES=[...new Set(ROSTER.map(r=>r.role))];
// Who wins most, and least, for a player who only ever picks the biggest hit (node tools/balance.js, greedy column: 54% and up, 46% and down).
const KNACK={'Beginner-friendly':['woll','arrow','ostrom','beauv','conf','aquinas','kautilya','marcus','augustine','kierk','ghazali','ricardo','christine','nozick','maimonides','george','epictetus','hypatia','douglass','neumann','anscombe','camus'],'Takes practice':['schop','laozi','parfit','coase','smith','khaldun','avic','veblen','robinson','machiavelli','schumpeter','lovelace','suntzu','petrarch','berkeley','galileo','heraclitus','pythagoras','schelling','dogen','haytham','pico']};
const knack=id=>Object.keys(KNACK).find(k=>KNACK[k].includes(id))||'';
const born=y=>{ const n=+y.match(/\d+/)[0]*(/th c/.test(y)?100:1); return /BC/.test(y)?-n:n; }, ERA=ROSTER.slice().sort((a,b)=>born(a.yrs)-born(b.yrs)); // oldest first in the picker
const store=(()=>{ try{ return JSON.parse(localStorage.getItem('showdown')||'{}'); }catch{ return {}; } })();
const save=()=>{ try{ localStorage.setItem('showdown',JSON.stringify(store)); }catch{} };
store.team=(store.team||[]).filter(i=>BY[i]).slice(0,4); store.badges=store.badges||[]; if(store.sound===undefined) store.sound=true; if(!['slow','normal','fast'].includes(store.speed)) store.speed=store.fast?'fast':'normal'; delete store.fast;
const PACE={slow:1.8,normal:1,fast:.5}, pace=()=>PACE[store.speed];
const LVN={easy:LEVELS.easy.n,mid:LEVELS.mid.n,hard:LEVELS.hard.n}, LVT={easy:'Easy',mid:'Medium',hard:'Hard'};
// G is the whole session: plain JSON, so a page reload can pick a match up again.
let G={scr:'home',mode:'ai',teams:[store.team.slice(),[]],who:0,gym:null,lv:store.lv||'mid',S:null,pend:null,tally:{},log:[],bg:0,f:null}, busy=false, skip=false, pivot=null, run=0, offstage=[false,false]; // offstage: still inside their book

// ---------- sound
const TR={}; let cur=null, ac=null, woke=false;
function music(n){ cur=n; for(const k in TR) if(k!==n) TR[k].pause(); if(!store.sound||!woke||!n) return;
  const a=TR[n]=TR[n]||Object.assign(new Audio(n+'.mp3'),{loop:n!=='victory',volume:.38}); if(a.paused){ if(n!=='title'&&n!=='lofi') a.currentTime=0; a.play().catch(()=>{}); } }
function sfx(k){ if(!store.sound||!woke) return; try{ ac=ac||new AudioContext(); const t=ac.currentTime, g=ac.createGain(); g.connect(ac.destination);
  const P={tap:[660,880,.05,.05,'square'],hit:[190,60,.16,.16,'sawtooth'],sup:[320,45,.3,.2,'sawtooth'],faint:[420,60,.6,.12,'square'],heal:[520,1040,.25,.07,'triangle'],up:[440,880,.2,.06,'square'],down:[440,180,.22,.06,'square'],in:[260,620,.14,.07,'square']}[k]; if(!P) return;
  const o=ac.createOscillator(); o.type=P[4]; o.frequency.setValueAtTime(P[0],t); o.frequency.exponentialRampToValueAtTime(P[1],t+P[2]); g.gain.setValueAtTime(P[3],t); g.gain.exponentialRampToValueAtTime(.001,t+P[2]); o.connect(g); o.start(t); o.stop(t+P[2]); }catch{} }
const soundBtn=()=>`<button data-a="sound" aria-pressed="${store.sound}">Sound ${store.sound?'on':'off'}</button>`;

// ---------- words
function moveText(m,id){ const dbl=id&&BY[id].ab==='double', odds=p=>Math.min(100,p*(dbl?2:1)), o=[], P=x=>x.replace(/\.$/,''), S=(b,w)=>Object.entries(b).map(([k,v])=>`${v>0?'raises':'lowers'} ${w} ${SN[k]}${Math.abs(v)>1?' sharply':''}`).join(' and ');
  const c=(p,t)=>p&&p<100?`${odds(p)}% chance${m.hits?' per use':''}: ${t}`:t;
  if(m.pri>0&&!m.prot) o.push('Goes first'); if(m.pri<0) o.push('Goes last'); if(m.hits) o.push(`Hits ${m.hits} times${m.fade?', each half as strong as the last':''}`);
  if(m.prot) o.push('Blocks everything this turn. Fails twice in a row'); if(m.heal) o.push(`Recovers ${pct(m.heal)}% HP${m.cure?' and cures status':''}`);
  if(m.drain) o.push(`Recovers ${pct(m.drain)}% of the damage dealt`); if(m.recoil) o.push(`The user takes ${pct(m.recoil)}% of the damage too`);
  if(m.self&&m.cond!=='both') o.push(c(m.sch,S(m.self,'own'))); if(m.foe&&m.cond!=='both') o.push(c(m.ch,S(m.foe,"the foe's"))); if(m.st) o.push(c(m.ch,`inflicts ${STATUS[m.st].n}`));
  if(m.halt) o.push(`${m.halt}% chance: the foe loses its turn if it has not moved yet`); if(m.hz) o.push(`Sends a runaway ${runaway(id)}: foes lose 1/8 HP when they switch in`); if(m.clr) o.push('Stops a runaway trolley, caravan or chariot on your side');
  if(m.piv) o.push('Then switches out'); if(m.phaze) o.push('Drags in another foe'); if(m.fld) o.push(`Five turns: ${FIELDS[m.fld].b.join(' and ')} moves hit 25% harder`);
  if(m.cond&&COND[m.cond]) o.push(P(COND[m.cond])); return o.length?o.map(x=>x[0].toUpperCase()+x.slice(1)+'.').join(' '):'Reliable damage.'; }
const moveLine=(k,sig,id)=>{ const m=MOVES[k]; return `<li><b class="big" style="font-size:19px">${callIt(id,k)}</b> ${chip(m.t)} ${m.p?Math.round(m.p*reps(m))+' power':'No damage'}${m.a&&m.a<100?', '+m.a+'% to hit':''}${m.u?`, ${m.u} uses`:''}${sig?' <b>(signature)</b>':''}<br>${moveText(m,id)}</li>`; };

const ail=(id,st)=>st==='angst'&&BY[id].ab==='dizzy'?'Loses 1/12 of max HP each turn, but he hits 35% harder while it lasts.':STATUS[st].d;

// ---------- dialogs
function open(h){ dlg.innerHTML=`<div class="d">${h}</div>`; if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
const shut='<button data-a="close">Close</button>';
const shown=()=>[...document.querySelectorAll('.card')].filter(c=>!c.hidden).map(c=>c.dataset.c); // the picker's thinkers, in order, that the filter lets through
function showMon(id,pick,live,hz){ const r=BY[id], mx=[380,125,125,115], st=['HP','Attack','Defence','Speed'];
  open(`<div class="hd">${img(id)}<div><h2 id="dlgt">${r.n}</h2><p>${r.yrs}. ${r.role}.${knack(id)?` <b>${knack(id)}.</b>`:""}</p><p style="margin:6px 0">${chips(id)}</p><p>${r.bio}</p></div></div>
  ${matchups(id)}
  <div class="wk">${work(id)}<p>Steps out of <b>${WORKS[id][0]}</b><br>${WORKS[id][1]}</p></div>
  ${live?'':bio(id)}
  ${live&&live.hp<=0?'<p><b>Now:</b> knocked out.</p>':live?`<p><b>Now:</b> ${live.hp>0?`${live.hp} of ${live.max} HP`:'knocked out'}${live.st?`. ${STATUS[live.st].n}: ${ail(id,live.st)}`:'.'} ${Object.entries(live.b).filter(x=>x[1]).map(([k,v])=>`<br><b>${SN[k]} ${v>0?'+':''}${v}:</b> ${boostTip(k,v)}`).join('')}${hz?` <br><b>Runaway ${hz}:</b> ${TROLLEY}`:''}</p>`:''}
  <p><b>${ABILITIES[r.ab][0]}:</b> ${ABILITIES[r.ab][1]}</p>
  <div>${st.map((n,i)=>`<div class="stat"><span>${n}</span><i style="width:${Math.min(100,r.s[i]/mx[i]*100)}%"></i><b>${r.s[i]}</b></div>`).join('')}</div>
  <ul>${r.m.map((m,i)=>moveLine(m,!i,id)).join('')}</ul>${live?bio(id):''}
  <div class="foot${pick?' pick':''}">${pick&&shown().length>1?`<button class="step" data-a="step" data-n="-1" data-id="${id}" aria-label="Previous thinker">\u2039</button><button class="step" data-a="step" data-n="1" data-id="${id}" aria-label="Next thinker">\u203a</button>`:''}${pick?`<button class="go" data-a="toggle" data-id="${id}">${G.teams[G.who].includes(id)?'Remove':'Add to team'}</button>`:''}${shut}</div>`); }
const bio=id=>{ const b=typeof BIOS==='object'&&BIOS[id]; return b?`<div class="bio"><h3>Life</h3><p>${b[0]}</p><h3>Big idea</h3><p>${b[1]}</p><h3>Footnote</h3><p>${b[2]}</p></div>`:''; };
// The winner's story, shown on the end screen.
const footnote=id=>{ const b=typeof BIOS==='object'&&BIOS[id]; return b?`<div class="bio fn"><h3>Footnote</h3><p>${b[2]}</p></div>`:''; };
const matchups=id=>{ const L=Object.keys(TYPES).map(t=>[t,eff(t,id)]), row=(n,f)=>{ const a=L.filter(f); return `<div><b>${n}</b> ${a.length?a.map(([t,e])=>`<span class="mu">${chip(t)} ${e>1?'+':'\u2212'}${Math.abs(pct(e)-100)}%</span>`).join(' '):'nothing'}</div>`; }; return `<div class="mus">${row('Takes more from',x=>x[1]>1.01)}${row('Takes less from',x=>x[1]<.99)}</div>`; };
function typeGrid(){ const N=Object.keys(TYPES), up='+'+(pct(SE)-100)+'%', dn='\u2212'+(100-pct(NVE))+'%';
  return `<p>Find the attacking type on the left, then read across to the type being hit.</p><p class="key"><span><i class="up">+</i>Super effective, ${up} damage</span><span><i class="dn">\u2212</i>Not very effective, ${dn} damage</span></p>
  <table class="tg"><thead><tr><td></td>${N.map(n=>`<th scope="col" style="background:${TYPES[n].c}"><span>${n}</span></th>`).join('')}</tr></thead><tbody>${N.map(a=>`<tr><th scope="row" style="background:${TYPES[a].c}">${a}</th>${N.map(d=>TYPES[a].strong[d]?`<td class="up" title="${a} is super effective against ${d}" aria-label="Super effective">+</td>`:TYPES[a].weak.includes(d)?`<td class="dn" title="${a} is not very effective against ${d}" aria-label="Not very effective">\u2212</td>`:'<td></td>').join('')}</tr>`).join('')}</tbody></table>
  <p>Against a thinker with two types, both count.</p>`; }
const MEANS={Reason:'Truths you can reach just by thinking.',Evidence:'Look, measure, test.',Logic:'Proofs, definitions, and what follows from what.',Faith:'Truths beyond proof.',Virtue:'Good character, trained by habit.',Power:'Who rules, and how.',Freedom:'Choose for yourself.',Doubt:'Question everything, including this.'};
// Why each type wins, as shown in the chart and after a super effective hit. Kept here because data.js is part of the online server's rules.
for(const [a,w] of Object.entries({Reason:{Doubt:'I think, therefore I am',Freedom:'duty comes before desire'},Evidence:{Reason:'facts spoil a lovely theory',Faith:'seeing is believing'},Logic:{Faith:'define your terms',Doubt:'doubting everything defeats itself'},Faith:{Power:'martyrs outlast emperors',Virtue:'nobody is good enough alone'},
  Virtue:{Freedom:'self-control beats impulse',Power:"the good can't be bought"},Power:{Logic:'swords ignore proofs',Evidence:'the censor silences Galileo'},Freedom:{Logic:"people aren't equations",Virtue:'choose your own values'},Doubt:{Evidence:'the next swan could be black',Reason:'how do you know that?'}})) Object.assign(TYPES[a].strong,w);
const back2=(a,b)=>BY[a].ab==='flux'||BY[b].ab==='flux', effOf=(t,by,to)=>back2(by,to)?1/eff(t,to):eff(t,to);
const hitType=(k,by,to)=>MOVES[k].cond==='synth'?BY[by].t.reduce((a,t)=>effOf(t,by,to)>effOf(a,by,to)?t:a,MOVES[k].t):MOVES[k].t; // one move borrows whichever of its user's types works best
const because=(t,to)=>BY[to].t.filter(x=>TYPES[t].strong[x]).map(d=>`${t} beats ${d}: ${TYPES[t].strong[d]}${/[?]$/.test(TYPES[t].strong[d])?'':'.'}`).join(' ');
// When a thinker's two types pull opposite ways, the damage is normal. Say so, or it looks like a mistake.
const clash=(t,to)=>{ const up=BY[to].t.find(x=>TYPES[t].strong[x]), dn=BY[to].t.find(x=>TYPES[t].weak.includes(x)); return up&&dn?`${t} beats ${up}, but ${dn} resists it.`:''; };
// The types of a foe's own moves that are super effective and would take a big share of this thinker's HP, hardest hitting first.
const BIG=.45;
const fears=(id,foe)=>BY[id].ab==='empty'?[]:[...new Set(BY[foe].m.filter(k=>MOVES[k].p).map(k=>{ const t=hitType(k,foe,id); const e=effOf(t,foe,id); return [t,e,e*MOVES[k].p*mean(MOVES[k])*(MOVES[k].a||100)/100*(BY[foe].t.includes(t)?1.3:1)*.83*BY[foe].s[1]/BY[id].s[2]/BY[id].s[0]]; }).filter(x=>x[1]>1.01&&x[2]>=BIG).sort((a,b)=>b[2]-a[2]).map(x=>x[0]))];
const weakTo=(id,foe)=>{ const L=fears(id,foe); return L.length?`<span class="weak" data-tip="${BY[foe].n} can take a big share of ${BY[id].n}'s HP. ${back2(id,foe)?'The type chart runs backwards around Heraclitus.':L.map(t=>because(t,id)).join(' ')}">Weak to ${L[0]}</span>`:''; };
const TRIO=[['Power','Evidence'],['Evidence','Faith'],['Faith','Power']];
const whyList=()=>`<h3>What the types mean</h3><ul>${Object.keys(TYPES).map(n=>`<li>${chip(n)} ${MEANS[n]}</li>`).join('')}</ul><h3>Why they win</h3><ul>${Object.entries(TYPES).map(([n,t])=>`<li>${chip(n)} beats ${Object.entries(t.strong).map(([k,w])=>`${chip(k)} <span style="opacity:.8">(${w})</span>`).join(' and ')}.</li>`).join('')}</ul>`;
function showTypes(){ open(`<h2 id="dlgt">Type chart</h2>${typeGrid()}${whyList()}<div class="foot"><button data-a="help">How to play</button>${shut}</div>`); }
const tipsBtn=()=>`<button data-a="tips" aria-pressed="${!store.quiet}">Tips ${store.quiet?'off':'on'}</button>`;
function showHelp(){ open(`<h2 id="dlgt">How to play</h2>
  <p>Knock out all four rival thinkers before they knock out yours.</p>
  <h3>Each turn, attack or switch</h3>
  <p>Pick a move, or bring in a teammate. Both sides choose at the same time, then the faster thinker usually goes first. The % on a move is how much of the foe's HP it should take.</p>
  <h3>Types decide who has the edge</h3>
  <p>Every thinker and every move has a type. Learn these three first:</p>
  <ul class="trio">${TRIO.map(([a,d])=>`<li>${chip(a)} beats ${chip(d)}<span>${TYPES[a].strong[d][0].toUpperCase()+TYPES[a].strong[d].slice(1)}.</span></li>`).join('')}</ul>
  <p>There are five more, and the game points them out as you play:</p>
  <ul class="marks"><li><span class="se">Super effective</span><span>on a move: it hits at least ${pct(SE)-100}% harder.</span></li><li><span class="weak">Weak to Power</span><span>on your thinker: this foe has a Power move that takes a big share of its HP. Think about switching.</span></li></ul>
  <p>Most thinkers have two types, and both count. If a move beats both, it is doubly super effective. If it beats one and the other resists, the types cancel out.</p>
  <details><summary>Boosts, conditions and long games</summary><ul>
  <li><b>Atk, Def, Spe +1:</b> hits harder, takes less, or moves faster. Switching out resets it.</li>
  ${Object.values(STATUS).map(s=>`<li><b>${s.n}:</b> ${s.d}</li>`).join('')}
  <li>These three conditions stay when you switch out.</li>
  <li><b>Turn ${RESTLESS}:</b> the crowd gets restless and hurts both sides more each turn.</li></ul></details>
  <p>Not sure what something is? ${matchMedia('(pointer:coarse)').matches?'Tap':'Point at'} it.</p>
  <div class="foot three"><button data-a="types">Type chart</button>${tipsBtn()}${shut}</div>`); }
function showLog(){ open(`<h2 id="dlgt">What has been said</h2><div class="logl">${G.log.map(t=>t[0]==='#'?`<h3 style="margin-top:10px">${t.slice(1)}</h3>`:`<p>${t}</p>`).join('')}</div><div class="foot">${shut}</div>`); const l=$('.logl'); l.scrollTop=l.scrollHeight; }

// ---------- screens
function show(scr){ G.scr=scr; run++; busy=false; pivot=null; ({home,pick,schools,battle:battleUI,result,lobby,waiting})[scr](); scrollTo(0,0); if(scr!=='battle') $('h1,h2')?.focus({preventScroll:true}); }
function home(){ G.S=null; if(NET.ok&&booted) netOff(); music('title'); const r=RIVALS[Math.random()*RIVALS.length|0], bg=Math.random()*ARENAS|0;
  app.innerHTML=`<section class="hero" style="background-image:url(art/bg${bg}.jpg)"><h1 tabindex="-1">Philosopher Showdown</h1>${img(r[0],0,'l')}${img(r[1],0,'r')}<p><b>${BY[r[0]].n} vs ${BY[r[1]].n}.</b> ${r[2]}</p></section>
  <div class="wrap"><div class="menu ${NET.ok?'six':'five'}"><button class="go" data-a="quick"><b>Quick match</b><span>Random teams. Start arguing now.</span></button>
  <button data-a="build"><b>Build a team</b><span>Choose 4 of ${ROSTER.length} thinkers.</span></button>
  <button data-a="schools"><b>Ten schools</b><span>${store.badges.length} of 10 badges won.</span></button>
  <button data-a="two"><b>Two players</b><span>Same screen, one winner.</span></button>
  <button data-a="watch"><b>Watch AI vs AI</b><span>They pick teams and fight. You sit back.</span></button>${NET.ok?`<button data-a="online"><b>Play online</b><span>Invite a friend, or join a public game.</span></button>`:''}</div>
  <div class="foot"><button data-a="help">How to play</button>${soundBtn()}</div>${NET.ok?'<p class="fine">Finished games are saved without names: only the teams, moves and result, to improve the game and its computer players.</p>':''}</div>`; }
function pick(){ music('lofi'); const w=G.who, two=G.mode==='two';
  app.innerHTML=`<div class="wrap"><div class="bar"><button data-a="${G.mode==='net'?'online':'home'}">Back</button><h2 tabindex="-1">${G.mode==='net'?(G.net.join?`Your team for game ${G.net.join}`:'Your team for this game'):two?`Player ${w+1}, pick four`:G.gym?`Your team for ${GYMS[G.gym].n}`:'Pick four thinkers'}</h2>${G.mode==='ai'?`<label>Opponent <select id="lv">${Object.keys(LVN).map(k=>`<option value="${k}" ${k===G.lv?'selected':''}>${LVN[k]} (${LVT[k].toLowerCase()})</option>`).join('')}</select></label>`:''}</div>
  <div class="filters" role="group" aria-label="Filter by type, role or difficulty">${['All',...Object.keys(TYPES),...ROLES,...Object.keys(KNACK)].map(t=>`<button data-a="filter" data-t="${t}" aria-pressed="${(G.f||'All')===t}">${t}</button>`).join('')}</div>
  <div class="grid">${ERA.map(r=>`<div class="card" data-c="${r.id}"><button data-a="toggle" data-id="${r.id}"><img src="${art(r.id)}" alt="" loading="lazy"><b>${r.n}</b><span class="types">${chips(r.id)}</span></button><span class="role">${r.role}</span><button class="info" data-a="info" data-id="${r.id}" aria-label="About ${r.n}"><i>i</i></button><span class="num" hidden></span></div>`).join('')}</div></div>
  <div class="tray"><div><p class="tip">${matchMedia('(pointer:coarse)').matches?'Hold and drag':'Drag'} to swap or replace. First one leads.</p><div class="slots"></div><div class="acts"><button data-a="random">Random</button><button class="go" data-a="fight">${G.mode==='net'?(G.net.join?'Join game':'Create game'):two&&!w?'Next player':'Fight'}</button></div></div></div>`; tray(); }
function tray(){ const t=G.teams[G.who]; document.querySelectorAll('.card').forEach(c=>{ const id=c.dataset.c,i=t.indexOf(id),r=BY[id]; c.classList.toggle('on',i>=0); c.firstChild.setAttribute('aria-pressed',i>=0); const n=c.lastChild; n.hidden=i<0; n.textContent=i+1; c.hidden=!!G.f&&!r.t.includes(G.f)&&r.role!==G.f&&!KNACK[G.f]?.includes(id); });
  $('.slots').innerHTML=[0,1,2,3].map(i=>t[i]?`<button data-a="toggle" data-id="${t[i]}" aria-label="Remove ${BY[t[i]].n}, ${BY[t[i]].role}. Arrow keys change the order."><em>${BY[t[i]].role}</em>${img(t[i])}<span>${short(t[i])}</span></button>`:`<button class="none" disabled>${i?'Empty':'Leads'}</button>`).join(''); $('[data-a=fight]').disabled=t.length<4; }
function schools(){ music('title'); app.innerHTML=`<div class="wrap"><div class="bar"><button data-a="home">Back</button><h2 tabindex="-1">Ten schools, ten badges</h2></div><div class="schools">${Object.entries(GYMS).map(([k,g])=>`<button data-a="gym" data-k="${k}"><span class="top" style="background:${g.c}">${g.team.map(i=>img(i)).join('')}</span><span class="txt">${store.badges.includes(k)?`<span class="won">${g.badge} Badge</span>`:''}<b>${g.n}</b>${g.k}<br><strong>${LVT[g.lv]}</strong></span></button>`).join('')}</div></div>`; }

const rand=(not=[])=>{ const a=IDS.filter(i=>!not.includes(i)),o=[]; while(o.length<4) o.push(a.splice(Math.random()*a.length|0,1)[0]); return o; };
function start(){ G.held=false; G.ask=null; G.askT=0; const g=G.gym&&GYMS[G.gym]; if(g) G.teams[1]=g.team.slice(); G.bg=g?g.bg:Math.random()*ARENAS|0;
  const seed=Math.random()*2**32|0, {S,log}=newBattle(G.teams[0],G.teams[1],seed); Object.assign(G,{rec:{seed,teams:G.teams.map(t=>t.slice()),moves:[]},S,pend:null,kos:[],tally:{},log:['#Turn 1']}); offstage=[true,true]; show('battle'); music(tune()); G.view=null; if(G.mode==='watch') ctl(lineups()); play(log).then(next); }

// ---------- battle
const left=n=>`${n} turn${n===1?'':'s'} left`, fieldTip=(k,n)=>`${FIELDS[k].b.join(' and ')} moves hit 25% harder, for both sides. ${left(n)[0].toUpperCase()+left(n).slice(1)}.`;
const TROLLEY='Anyone switching in on this side loses 1/8 of their max HP.', boostTip=(k,n)=>`${SN[k]} is ${n>0?'raised':'lowered'} by ${Math.abs(n)} stage${Math.abs(n)===1?'':'s'} (${Math.round(stage(n)*100)}% of normal). Resets on switching out.`;
// Where each side stands in each arena (the platforms in the picture), and the music that goes with the place.
const SPOT=[[[29.3,85],[27.7,83.5],[26.2,84],[29.5,82],[29.8,82],[28.9,85.5],[28.3,86.5],[31.3,86],[30.8,82],[30.6,84.5],[31.3,81.5],[29,84.5]],[[71.4,65],[77.5,56],[71.6,62.5],[70.5,61.5],[74.4,57],[71,63.5],[72,63],[69.4,69],[64.9,59],[71.6,66.5],[69.5,57.5],[69.8,60]]];
const TUNE=['lyre','baroque','guzheng','battle','baroque','lyre','battle','swing','battle','baroque','ethio','swing'], tune=()=>G.mode==='gym'&&GYMS[G.gym].lv==='hard'?(G.bg%2?'boss':'boss2'):TUNE[G.bg];
const lvOf=()=>G.gym?GYMS[G.gym].lv:G.lv, teamName=s=>`Team ${short(G.teams[s][0])}`, sideName=s=>G.mode==='watch'?teamName(s):G.mode==='net'?(s?G.net.opp:'You'):G.mode==='two'?`Player ${s+1}`:s?(G.gym?GYMS[G.gym].n:LVN[G.lv]):'You';
function battleUI(){ const box='<div class="msg" aria-live="polite"><span id="msg"></span><span id="clock" aria-hidden="true"></span>'+(G.mode==='watch'?pauseBtn():'')+'</div>', w=G.mode==='watch'; app.innerHTML=`<div class="battle ${store.speed}${w?' watching':''}"><h2 tabindex="-1" style="position:absolute;opacity:0;pointer-events:none">Battle</h2><div class="stagew">${w?'<div class="ahead"></div>':''}<div class="plate p1" data-a="look" data-s="1"></div><div class="stage" data-a="skip" style="background-image:url(art/bg${G.bg}.jpg)"><div class="mon" id="m1"></div><div class="mon" id="m0"></div><div id="fx"></div></div><div class="plate p0" data-a="look" data-s="0"></div>${w?box:''}</div><div class="side">${w?'':box}<div id="ctl"></div>
  <div class="tools"><button data-a="speed">Speed: ${store.speed}</button><button data-a="log">Log</button><button data-a="types">Type chart</button>${soundBtn()}<button data-a="quit">Leave</button></div></div></div>`; paint(view(G.S),true); drawAsk(); }
// Turing and Petrarch borrow abilities, so their panel names the one they have and says what it does.
const asHis=t=>t.replace(/\bshe\b/g,'he').replace(/\b(to|on) her\b(?= is|\.)/g,'$1 him').replace(/\bher\b/g,'his').replace(/\bHer\b/g,'His');
const abilLine=(s,id)=>{ const k=BY[id].ab, d=G.S.sides[s], m=d.mons[d.a], on=k==='letters'?d.ghost:k==='copy'&&m.id===id?m.cp:null; return `<b>${ABILITIES[k][0]}${on?` (${ABILITIES[on][0]})`:''}:</b> ${on?asHis(ABILITIES[on][1]):ABILITIES[k][1]}`; };
function paint(v,force){ const old=G.view; G.view=v; [0,1].forEach(s=>{ const d=v.sides[s], m=d.mons[d.a], el=$('#m'+s); if(!el) return; const p=SPOT[s][G.bg];
    if(force||el.dataset.id!==m.id){ el.dataset.id=m.id; el.className='mon'; el.innerHTML=img(m.id,!s); el.style.cssText=`left:${p[0]}%;top:${p[1]}%;height:${s?43:55}%`; } el.classList.toggle('gone',offstage[s]||m.hp<=0&&force===true);
    const f=m.hp/m.max, pl=$('.p'+s), h=`<span class="nm"><button class="who" data-a="look" data-s="${s}">${BY[m.id].n}</button>${chips(m.id)}</span><span class="hp ${f<=.25?'low':f<=.5?'mid':''}"><i style="width:${f*100}%"></i></span><span class="sub">${m.hp}/${m.max}${human(s)&&m.hp>0&&v.sides[1-s].mons[v.sides[1-s].a].hp>0?weakTo(m.id,v.sides[1-s].mons[v.sides[1-s].a].id):''}${m.st?`<span class="st" data-tip="${STATUS[m.st].n}: ${ail(m.id,m.st)}">${STATUS[m.st].n}</span>`:''}${Object.entries(m.b).filter(x=>x[1]).map(([k,n])=>`<b data-tip="${boostTip(k,n)}">${{atk:'Atk',def:'Def',spe:'Spe'}[k]} ${n>0?'+':''}${n}</b>`).join(' ')}${d.hz?`<b data-tip="${TROLLEY}">Runaway ${d.hz}</b>`:''}<span class="dots" role="group" aria-label="${sideName(s)}: ${d.mons.filter(x=>x.hp>0).length} of 4 left">${d.mons.map((x,i)=>{ const t=`${BY[x.id].n}${x.hp>0?`, ${pct(x.hp/x.max)}% HP`:', knocked out'}`; return `<button data-a="mate" data-s="${s}" data-i="${i}" data-tip="${t}" aria-label="${t}" class="${i===d.a?'now':''}">${work(x.id,x.hp>0?'':'x')}</button>`; }).join('')}</span></span><span class="abil">${abilLine(s,m.id)}</span>`; if(pl._h!==h) pl.innerHTML=pl._h=h; });
  const lead=$('.ahead'); if(lead){ const hp=v.sides.map(d=>d.mons.reduce((n,m)=>n+m.hp,0)), up=v.sides.map(d=>d.mons.filter(m=>m.hp>0).length), share=hp[0]/(hp[0]+hp[1]||1)*100;
    if(!lead.firstChild) lead.innerHTML='<span class="a0"></span><span class="a1"></span><i><u></u></i>'; [0,1].forEach(s=>lead.children[s].innerHTML=`<b>${teamName(s)}</b> ${up[s]} left`); lead.querySelector('u').style.width=share+'%'; lead.dataset.tip=`HP left across the whole team: ${teamName(0)} ${hp[0]}, ${teamName(1)} ${hp[1]}`; }
  const fx=$('.stage'); if(!fx) return; let b=$('.field'); if(v.field){ if(!b){ b=document.createElement('button'); b.className='field'; b.dataset.a='field'; fx.append(b); } b.dataset.tip=fieldTip(v.field,v.fieldN); b.innerHTML=`<b>${FIELDS[v.field].n}</b><span>${FIELDS[v.field].b.join(' and ')} +25%, ${left(v.fieldN)}</span>`; } else b?.remove(); }
// ---------- Socrates' questions: the first time something new turns up, a small question waits in the empty corner of the picture.
// It never holds the match up or moves the buttons, and it stays until the player opens it or dismisses it. Each is asked once.
const ASK={
  turn:()=>G.S.turn===1&&G.mode!=='watch'&&['New here?',null],
  boost:v=>{ for(const s of [0,1]){ const m=v.sides[s].mons[v.sides[s].a], x=m.hp>0&&Object.entries(m.b).find(e=>e[1]); if(!x) continue; const [k,n]=x, p=pct(stage(n))-100, w={atk:p>0?`hits ${p}% harder`:`hits ${-p}% softer`,def:n>0?`takes ${100-pct(1/stage(n))}% less damage`:`takes ${pct(1/stage(n))-100}% more damage`,spe:`is ${Math.abs(p)}% ${p>0?'faster':'slower'}`}[k];
    return [`What is ${{atk:'Atk',def:'Def',spe:'Spe'}[k]} ${n>0?'+':''}${n}?`,`A change to ${SN[k]}. Right now ${BY[m.id].n} ${w}. It can stack up to 4 steps either way, and switching out clears it.`]; } },
  status:v=>{ for(const s of [0,1]){ const m=v.sides[s].mons[v.sides[s].a]; if(m.hp>0&&m.st) return [`What is ${STATUS[m.st].n}?`,`Something ${BY[m.id].n} is suffering from. ${ail(m.id,m.st)}`]; } },
  age:v=>v.field&&['What is an age?',`It is the ${FIELDS[v.field].n}. For now, ${FIELDS[v.field].b.join(' and ')} moves hit 25% harder, for both sides. It fades after five turns, or when another age replaces it.`],
  hazard:v=>{ const d=v.sides.find(d=>d.hz); return d&&[`A runaway ${d.hz}?`,`It is loose on ${sideName(v.sides.indexOf(d))==='You'?'your':sideName(v.sides.indexOf(d))+"'s"} side. Anyone switching in there loses 1/8 of their max HP, so think before you switch.`]; },
  strong:()=>!!$('.moves .se')&&['Super effective?',"That move's type beats your foe's type, so it hits harder. Not very effective means the opposite. When one lands, the game tells you why it worked."],
  weak:()=>{ const e=$('.p0 .weak'); return e&&G.mode!=='watch'&&[e.textContent+'?',e.dataset.tip+' You can switch to a teammate without that mark, or stay and fight.']; },
  crowd:()=>G.S.turn>=RESTLESS-3&&['Why hurry?',`From turn ${RESTLESS} the crowd grows restless and hurts both sides, more every turn.`],
};
function drawAsk(){ $('.ask')?.remove(); const q=G.ask, st=$('.stage'); if(!q||!st) return; const e=document.createElement('div'); e.className='ask'; e.setAttribute('role','status'); e.innerHTML=`<button data-a="ask">${img('soc')}<span>${q.q}</span></button><button data-a="unask" aria-label="Dismiss this tip">\u00d7</button>`; st.append(e); }
function askNew(){ if(store.quiet||G.ask||G.askT===G.S.turn||G.S.phase!=='choose') return; store.seen=store.seen||[]; for(const k in ASK) if(!store.seen.includes(k)){ const r=ASK[k](G.view); if(r){ G.ask={k,q:r[0],a:r[1]}; G.askT=G.S.turn; return drawAsk(); } } }
function askDone(){ const q=G.ask; if(!q) return; (store.seen=store.seen||[]).includes(q.k)||store.seen.push(q.k); save(); G.ask=null; $('.ask')?.remove(); return q; }
const say=t=>{ const e=$('#msg'); if(e) e.innerHTML=t; };
function anim(s,c){ const e=$('#m'+s); if(!e) return; e.classList.remove('in','use0','use1','hit','glow','sad','ret'); void e.offsetWidth; e.classList.add(c); }
function fx(cls,html,s,css=''){ const e=document.createElement('div'), p=SPOT[s][G.bg]; e.className=cls; if(cls.startsWith('work')) css+=`top:${p[1]}%;`; e.innerHTML=html; e.style.cssText=(cls==='call'?'':`left:${p[0]}%;top:${p[1]-(s?20:24)}%;`)+css; $('#fx')?.append(e); setTimeout(()=>e.remove(),950*Math.max(1,pace())); }
// Waits at the chosen speed. When watching, the pause button or any open card or chart holds the match.
async function beat(ms,me){ await wait(skip?Math.min(ms,40):ms*pace()); while(G.mode==='watch'&&(dlg.open||G.held)&&run===me) await wait(120); return run===me; }
// Battle wording players already know. Kept here, not in engine.js, so a wording change never needs a new online server.
const SUPER="It's super effective!", DOUBLE="It's doubly super effective!", supOf=e=>e>2?DOUBLE:SUPER, POOR="It's not very effective...", CRIT='A critical hit!';
const plain=x=>x==="It's not very persuasive..."?POOR:x==='A devastating point!'?CRIT:typeof x==='string'?x.replace('The Ends Justify the Means',ABILITIES.ends[0]).replace('Five students came.','Almost nobody came.'):x; // the last two cover an online server still sending the old names
ABILITIES.best[1]=ABILITIES.best[1].replace('land a devastating point','land a critical hit');
// Watching: one line per attack with the damage so far, in place of the separate strong/weak lines.
const EFFECT=x=>x===SUPER||x===POOR;
const reason=(l,v)=>{ const a=v.sides[l.s], d=v.sides[1-l.s], to=d.mons[d.a].id, by=a.mons[a.a].id; return back2(by,to)?'The type chart runs backwards here.':because(hitType(l.mv,by,to),to); };
const mixed=(l,v)=>{ if(l.e<.99||l.e>1.01) return ''; const a=v.sides[l.s], d=v.sides[1-l.s], to=d.mons[d.a].id; return clash(hitType(l.mv,a.mons[a.a].id,to),to); };
const hitLine=(l,m,v)=>`<b>${l.n}:</b> ${l.d} damage to ${short(m.id)}${l.h>1?` in ${l.h} hits`:''}.${l.c?' '+CRIT:''}${l.e>1.01?` <b class="s">${supOf(l.e)}</b> ${reason(l,v)}`:l.e<.99?' '+POOR:mixed(l,v)?' '+mixed(l,v):''}`;
async function play(L){ const me=run; busy=true; skip=false; const c0=$('#ctl'); if(c0&&G.mode!=='watch'){ c0.inert=true; c0.classList.add('off'); } let last=null; const T={use:750,hit:560,faint:850,in:620,start:300,rival:2300,note:0,out:420,over:500,abil:900};
  const W=G.mode==='watch'; for(const [i,e] of L.entries()){ if(run!==me) return false; if(e.t) e.t=plain(e.t); if(e.t) G.log.push(e.t); const s=e.s;
    if(e.k==='use'){ last={s,mv:e.mv,t:MOVES[e.mv].t,n:callIt(e.v.sides[s].mons[e.v.sides[s].a].id,e.mv),d:0,h:0,e:1,c:false}; anim(s,'use'+s); fx('call',callIt(e.v.sides[s].mons[e.v.sides[s].a].id,e.mv),s,`background:${TYPES[last.t].c}`); }
    if(e.k==='hit'){ const by=e.v.sides[1-s].mons[e.v.sides[1-s].a].id, k=(1-s)+by, t=G.tally[k]=G.tally[k]||{d:0,k:0}; t.d+=e.d; if(e.v.sides[s].mons[e.v.sides[s].a].hp<=0){ t.k++; (G.kos=G.kos||[]).push([k,e.v.sides[s].mons[e.v.sides[s].a].id]); } anim(s,'hit'); sfx(e.e>1.01?'sup':'hit'); fx('burst','',s,`border-color:${TYPES[last?.t||'Reason'].c}`); fx('pop',`-${e.d}`,s,e.e>1.01?'color:#ffd23f':''); }
    if(e.k==='chip'){ anim(s,'hit'); sfx('hit'); fx('pop',`-${e.d}`,s,'font-size:26px'); }
    if(e.k==='heal'&&!e.bench){ anim(s,'glow'); sfx('heal'); } if(e.k==='up'){ anim(s,'glow'); sfx('up'); } if(e.k==='down'||e.k==='status'){ if(s!=null) anim(s,'sad'); sfx('down'); } if(e.k==='abil'&&s!=null) anim(s,'glow');
    if(e.k==='faint'){ anim(s,'faint'); sfx('faint'); }
    if(e.k==='out'){ anim(s,'ret'); sfx('down'); }
    paint(e.v);
    if(e.k==='in'){ const el=$('#m'+s), id=el.dataset.id, w=WORKS[id]; el.className='mon gone'; say(`From <b>${w[0]}</b>...`); fx('work',work(id)+`<span>${w[0]}</span>`,s); sfx('down'); if(!await beat(820,me)) return false; document.querySelectorAll('.work:not(.shut)').forEach(x=>x.remove()); fx('burst','',s,'border-color:#fff'); offstage[s]=false; el.className='mon'; anim(s,'in'); sfx('in'); }
    if(e.k==='faint'){ if(!await beat(450,me)) return false; fx('work shut',work($('#m'+s).dataset.id),s); }
    if(W&&e.k==='note'&&EFFECT(e.t)) continue;
    let w=T[e.k]??720; if(e.k==='hit'&&last) last.e=e.e; if(W&&e.k==='hit'&&last){ last.d+=e.d; last.h++; last.e=e.e; last.c=last.c||e.crit; say(hitLine(last,e.v.sides[s].mons[e.v.sides[s].a],e.v)); if(L[i+1]?.k!=='hit') w=last.e>1.01?2200:mixed(last,e.v)?1900:1500; }
    else if(!W&&e.k==='hit'&&last&&L[i+1]?.k!=='hit'&&mixed(last,e.v)){ const y=mixed(last,e.v); say(`Types cancel out.<small>${y}</small>`); G.log.push(y); w=1300; }
    else if(e.t===SUPER&&last){ const y=reason(last,e.v); say(`<b class="s">${supOf(last.e)}</b><small>${y}</small>`); if(y){ w=1500; G.log.push(y); } }
    else if(e.t) say(e.k==='note'?`<b>${e.t}</b>`:W&&e.k==='chip'?`${e.t} ${e.d} damage.`:e.t); if(w) await beat(w,me); }
  if(run!==me) return false; busy=false; return true; }
const ctl=h=>{ const c=$('#ctl'); if(c){ c.innerHTML=h; c.inert=false; c.classList.remove('off'); } };
const pauseBtn=()=>`<button class="go" id="hold" data-a="hold">${G.held?'Play':'Pause'}</button>`;
const human=s=>G.mode!=='watch'&&(!s||G.mode==='two');
// Watching: two computer players draft in turn, then fight at the chosen speed.
const lineups=()=>`<div class="duel">${[0,1].map(s=>`<section class="s${s}"><h3>${teamName(s)}</h3><ul class="line">${G.teams[s].map(i=>`<li>${img(i)}<span>${short(i)}</span></li>`).join('')}</ul></section>`).join('')}</div>`;
const moveTip=(id,k)=>{ const m=MOVES[k]; return `${m.t}, ${m.p?Math.round(m.p*reps(m))+' power':'no damage'}${m.a&&m.a<100?`, ${m.a}% to hit`:''}. ${moveText(m,id)}`; };
// If the same two thinkers are still out, only the highlights change, so a move being read keeps its explanation open.
function duel(A){ const S=G.S, now=[0,1].map(s=>act(S,s).id), key=now.join(), sw=s=>A?.[s]?.k==='s', swt=s=>sw(s)?(S.phase==='replace'?'Send in ':'Switch to ')+short(S.sides[s].mons[A[s].to].id):'Switch';
  if($('.duel')?.dataset.k!==key) ctl(`<div class="duel" data-k="${key}">${[0,1].map(s=>`<section class="s${s}"><h3>${teamName(s)}</h3><p>${BY[now[s]].n}</p><ul>${BY[now[s]].m.map(k=>`<li style="border-left-color:${TYPES[MOVES[k].t].c}"><button data-a="explain" data-id="${now[s]}" data-k="${k}" data-tip="${moveTip(now[s],k)}">${callIt(now[s],k)}</button></li>`).join('')}<li class="sw"></li></ul></section>`).join('')}${[0,1].map(s=>`<div class="told t${s}"></div>`).join('')}</div>`);
  [0,1].forEach(s=>document.querySelectorAll(`.duel .s${s} li`).forEach((e,i)=>{ const last=e.className.includes('sw'); e.classList.toggle('on',last?sw(s):A?.[s]?.k==='m'&&A[s].i===i); if(last) e.textContent=swt(s); }));
  [0,1].forEach(s=>{ const a=A?.[s], to=a?.k==='s'&&S.sides[s].mons[a.to].id, k=a?.k==='m'&&BY[now[s]].m[a.i]; $('.told.t'+s).innerHTML=`<h3>${teamName(s)}</h3>`+(to?`<b>${BY[to].n} comes in</b><br>${ABILITIES[BY[to].ab].slice(0,2).join(': ')}`:k?`<b>${callIt(now[s],k)}</b><br>${moveTip(now[s],k)}`:A?'Waiting.':'Choosing...'); }); }
async function watchNext(){ const S=G.S, me=run, rep=S.phase==='replace'; skip=false; duel(); askNew(); say(rep?'Who speaks next?':'Both sides are thinking...');
  if(!await beat(rep?350:800,me)) return; const A=[0,1].map(s=>legal(S,s).length?choose(S,s,'hard'):null); duel(A); if(!rep) say('Both sides have chosen.'); if(!await beat(rep?500:1000,me)) return;
  const t=S.turn, L=step(S,A); if(!await play(L)) return; if(S.turn!==t) G.log.push('#Turn '+S.turn); next(); }
function next(ok=true){ if(ok===false||G.scr!=='battle') return; if(G.mode==='net') return netNext(); const S=G.S; if(S.phase==='over') return finish(); if(G.mode==='watch') return watchNext();
  G.pend=G.pend||[null,null]; const s=[0,1].find(x=>human(x)&&!G.pend[x]&&legal(S,x).length); if(s!==undefined) return (G.mode==='two'&&(S.phase==='choose'||S.need[0]&&S.need[1])?gate:menu)(s);
  if(!human(1)&&!G.pend[1]&&legal(S,1).length) G.pend[1]=choose(S,1,lvOf());
  const A=G.pend, t=S.turn; G.pend=null; G.rec?.moves.push(A.map(code).join(' ')); const L=step(S,A);
  play(L).then(o=>{ if(o&&S.turn!==t) G.log.push('#Turn '+S.turn); next(o); }); }
function gate(s){ const c=G.S.sides[s]; const o=document.createElement('div'); o.className='gate'+(s?' two':''); o.style.cssText='position:fixed;inset:0;z-index:20'; o.innerHTML=`<h2 tabindex="-1">Player ${s+1}, your turn</h2>${img(c.mons[c.a].id)}<p>Player ${2-s}, look away.</p><button data-a="ready" data-s="${s}">I am Player ${s+1}</button>`; app.append(o); o.querySelector('button').focus(); }
function menu(s){ const S=G.S, m=act(S,s), f=act(S,1-s), L=legal(S,s), rep=S.phase==='replace', id=m.id; G.cur=s;
  say(pivot!=null?'Who comes in?':rep?`${G.mode==='two'?`Player ${s+1}: w`:'W'}ho speaks next?`:`${G.mode==='two'?`Player ${s+1}: w`:'W'}hat will ${BY[id].n} do?`);
  const mv=rep||pivot!=null?'':`<div class="moves">${BY[id].m.map((k,i)=>{ const q=MOVES[k], ok=L.some(a=>a.k==='m'&&a.i===i), r=q.p&&f.hp>0?damage(S,s,q,.94,false):null, d=r?Math.min(100,Math.round(r.x*mean(q)/f.max*100)):0;
    return `<button data-a="move" data-i="${i}" ${ok?'':'disabled'} style="background:linear-gradient(${TYPES[q.t].c} 7px,var(--marble) 7px)"><span class="t"><b>${callIt(id,k)}</b></span><span class="m">${chip(q.t)}${r?`<b><span class="ab">about </span>${d}%</b>${r.e>2?'<span class="se">Doubly super effective</span>':r.e>1.01?'<span class="se">Super effective</span>':r.e<.99?'<span class="nv">Not very effective</span>':clash(hitType(k,id,f.id),f.id)?'<span class="nv">Types cancel out</span>':''}`:''}${q.p&&S.field&&FIELDS[S.field].b.includes(q.t)?'<span class="ag">Age +25%</span>':''}${q.a&&q.a<100?`<span>${q.a}% to hit</span>`:''}${q.u?`<span>${q.u-(m.used[k]||0)} left</span>`:''}</span><small>${ok?moveText(q,id):m.last&&abil(S,s)==='commit'?'His hands are tied until he leaves.':'Not available this turn.'}</small></button>`; }).join('')}</div>`;
  const B=S.sides[s].mons.map((x,i)=>[x,i]).filter(([,i])=>i!==S.sides[s].a);
  ctl(mv+`<div class="benchw"><h3>${mv?'Or switch to':'Send in'}</h3><div class="bench ${mv?'':'pick'}" style="grid-template-columns:repeat(${B.length+(pivot!=null?1:0)},1fr)">${B.map(([x,i])=>`<button data-a="switch" data-i="${i}" ${x.hp>0?'':'disabled'}>${img(x.id)}<span>${short(x.id)}</span><span class="types">${chips(x.id)}</span>${x.hp>0&&f.hp>0?weakTo(x.id,f.id):''}<span class="hp ${x.hp<=x.max/4?'low':x.hp<=x.max/2?'mid':''}"><i style="width:${x.hp/x.max*100}%"></i></span></button>`).join('')}${pivot!=null?'<button data-a="unpivot">Cancel</button>':''}</div></div>`); askNew(); }
function commit(a){ const s=G.cur; pivot=null; if(G.mode==='net'){ if(!NET.up) return say('Reconnecting. Try that again in a moment.'); G.net.acted=true; NET.send({t:'act',n:G.net.n,a}); return netNext(); } G.pend[s]=a; next(); }

// ---------- result
const code=a=>!a?'-':a.k==='s'?'s'+a.to:'m'+a.i+(a.to==null?'':'>'+a.to);
// Sends a finished game to the log: teams, moves and result, nothing about the player. Watched games are not sent.
function sendGame(){ const u=window.SHOWDOWN?.server, g=G.rec; G.rec=null; if(!g||!/^wss?:/.test(u||'')||!['ai','gym','two'].includes(G.mode)) return; const level=G.mode==='two'?'':G.gym||G.lv;
  fetch(u.replace(/^ws/,'http').replace(/\/ws$/,'/game'),{method:'POST',mode:'no-cors',keepalive:true,body:JSON.stringify({mode:G.mode,level,brain:BRAIN,...g})}).catch(()=>{}); }
function finish(){ sendGame(); const w=G.S.winner, best=Object.entries(G.tally).filter(([k])=>w<0||+k[0]===w).sort((a,b)=>b[1].d+90*b[1].k-a[1].d-90*a[1].k)[0], s=w<0?0:w, id=best?best[0].slice(1):G.teams[s][0];
  G.res={w,id,d:best?.[1].d||0,k:best?.[1].k||0,turns:G.S.turn-1,neu:false}; if(G.gym&&w===0&&!store.badges.includes(G.gym)){ store.badges.push(G.gym); G.res.neu=true; save(); } show('result'); }
// The address to put in shared results: the permanent one if set, else this page's own when it is a real public site.
const gameUrl=()=>{ const f=window.SHOWDOWN?.url; if(f) return f; if(window.claude||location.protocol!=='https:'||/claude/.test(location.hostname)) return ''; return location.origin+location.pathname.replace(/index\.html$/,''); };
// The post: one line about the match-up people will argue over, then a dare. A famous rivalry beats any other knockout.
function shareText(){ const r=G.res, V=BY[r.id].n, out=(G.kos||[]).filter(x=>x[0]===r.w+r.id).map(x=>x[1]), F=out.find(i=>RIVALS.some(q=>q.includes(i)&&q.includes(r.id)))||out[out.length-1];
  if(r.w<0) return `${r.turns} turns of arguing and nobody won.\n\nMost realistic philosophy game ever made.`;
  const top=F?`${V} just ended ${BY[F].n}.`:`${V} just won the argument.`;
  return top+'\n\n'+(G.mode==='watch'?`I watched two AIs fight it out for ${r.turns} turns. Pick your four:`:G.mode==='two'?`Settled in ${r.turns} turns. Your move:`:r.w===0?`${G.S.sides[0].mons.filter(m=>m.hp>0).length>=3?'It was not close.':G.S.sides[0].mons.filter(m=>m.hp>0).length===1?'I had one thinker left.':`It took ${r.turns} turns.`} Think your four could beat mine?`:F?`${short(F)} was on my team. Avenge us:`:'Against my team. Avenge us:'); }
const shareUrl=()=>{ const g=gameUrl(); return !g?'':G.res.w<0?g:g+'v/'+G.res.id+'.html'; };
function result(){ const r=G.res, S=G.S, won=r.w===0||G.mode==='two'||G.mode==='watch', left=S.sides.map(d=>d.mons), row=s=>`<div>${sideName(s)}<div>${left[s].map(m=>img(m.id,0,m.hp>0?'':'x')).join('')}</div></div>`; music(r.w>=0&&won?'victory':'title');
  app.innerHTML=`<div class="res"><div class="sheet"><div class="pic" style="background-image:url(art/bg${G.bg}.jpg)"><h2 tabindex="-1" class="${G.mode==='watch'&&r.w>=0?'long':''}">${r.w<0?'A draw!':G.mode==='watch'?`${teamName(r.w)} wins!`:G.mode==='two'?`Player ${r.w+1} wins!`:r.w?'Refuted!':'Q.E.D.'}</h2>${img(r.id)}</div><div class="in">${G.net.why&&G.mode==='net'?`<p style="text-align:center">${WHY[G.net.why]?.(G.net.opp)||''}</p>`:''}<p class="mvp">${BY[r.id].n}: ${r.d} damage, ${r.k} knockout${r.k===1?'':'s'}</p>${footnote(r.id)}${r.neu?`<p style="text-align:center"><span class="won" style="float:none">You earned the ${GYMS[G.gym].badge} Badge</span></p>`:''}<div class="vs">${row(0)}<span class="big" style="font-size:26px">vs</span>${row(1)}</div><p class="tag"><b>Philosopher Showdown</b><span>${r.turns} turns</span></p></div></div>
  <div class="foot" style="margin-top:26px">${G.mode==='net'?rematchBtn():'<button class="go" data-a="again">Rematch</button>'}${G.gym?'<button data-a="schools">Schools</button>':'<button data-a="fresh">New teams</button>'}<button data-a="copy">Copy result</button><a class="btn" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(shareText())}${shareUrl()?`&url=${encodeURIComponent(shareUrl())}`:''}">Post on X</a><button data-a="home">Home</button></div></div>`; }

// ---------- online play
G.net={pub:false,join:null}; let Q=[], clock=0, lister=0;
const WHY={left:o=>`${o} left the debate.`,away:o=>`${o} lost connection.`,slow:o=>`${o} ran out of time.`,'left-me':()=>'You left the debate.','away-me':()=>'You were disconnected for too long.','slow-me':()=>'You ran out of time.'};
const invite=c=>location.origin+location.pathname+'?join='+c;
function netOff(){ clearInterval(lister); clearInterval(clock); Q=[]; if(NET.sess){ NET.send({t:'leave'}); NET.forget(); } setTimeout(()=>{ if(G.scr==='home') NET.stop(); },400); G.net={pub:false,join:null}; }
function lobby(){ music('title'); clearInterval(lister); clearInterval(clock); app.innerHTML=`<div class="wrap lob"><div class="bar"><button data-a="home">Back</button><h2 tabindex="-1">Play online</h2></div><p class="warn" role="status" ${G.net.err?'':'hidden'}>${G.net.err||''}</p>
  <div class="two2"><section><h3>Create a game</h3><p>You get a four-letter code to send to a friend.</p><div class="foot"><button class="go" data-a="host">Private game</button><button data-a="hostpub">Public game</button></div><p class="fine">Anyone can join a public game.</p></section>
  <section><h3>Join with a code</h3><form id="codef"><label for="code">Four letters</label><div class="foot"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KPTW"><button class="go">Join</button></div></form></section></div>
  <section><h3>Public games</h3><div id="games"><p>${NET.up?'Looking for games...':'Connecting...'}</p></div></section></div>`; G.net.err=null; const ask=()=>{ if(G.scr!=='lobby') return clearInterval(lister); NET.send({t:'list'}); }; ask(); lister=setInterval(ask,3000); }
function games(L){ const e=$('#games'); if(!e) return; const h=L.length?L.map(g=>`<button data-a="joinpub" data-code="${g.code}"><b>${g.name}</b><span>Waiting ${g.age<60?'less than a minute':Math.round(g.age/60)+' min'}</span><strong>Join</strong></button>`).join(''):'<p>Nobody is waiting right now. Create a public game and be first.</p>'; if(e.innerHTML!==h) e.innerHTML=h; }
function waiting(){ music('title'); const n=G.net; app.innerHTML=`<div class="wrap lob"><div class="bar"><button data-a="online">Cancel</button><h2 tabindex="-1">Waiting for an opponent</h2></div><section class="codebox"><p>${n.pub?'Your game is on the public list. You can also share the code.':'Send this code to a friend.'}</p><div class="code" aria-label="${n.code.split('').join(' ')}">${n.code}</div><div class="foot">${navigator.share?'<button class="go" data-a="sharelink">Share invite</button>':''}<button ${navigator.share?'':'class="go"'} data-a="copylink">Copy invite link</button></div><p id="link">${invite(n.code)}</p><p>You will play as <b>${n.me}</b>. The match starts as soon as they join.</p><p id="nets" role="status"></p></section></div>`; }
function tickClock(){ clearInterval(clock); const f=()=>{ const e=$('#clock'); if(!e||G.scr!=='battle') return clearInterval(clock); const s=Math.max(0,Math.min(90,Math.ceil((G.net.due-Date.now())/1000))); e.textContent=busy?'':s+'s'; e.classList.toggle('low',s<=15); }; clock=setInterval(f,500); f(); }
function netTake(d){ Object.assign(G.net,{n:d.n,acted:d.acted,due:Date.now()+d.left,opp:d.opp,me:d.me,code:d.code,why:d.why}); G.mode='net'; G.gym=null; G.S=d.S; }
function netNext(){ if(G.scr!=='battle'||busy) return; const d=Q.shift(); if(d){ pivot=null; const t=G.S.turn; netTake(d); if(dlg.open&&d.t==='end') dlg.close(); return play(d.L||[]).then(o=>{ if(o===false) return; G.tally=d.tally; if(d.t==='end'){ say(WHY[d.why]?.(d.opp)||''); paint(view(G.S)); return setTimeout(()=>{ if(G.scr==='battle'&&G.mode==='net') finish(); },1300); } if(G.S.turn!==t) G.log.push('#Turn '+G.S.turn); netNext(); }); }
  if(G.S.phase==='over') return finish(); tickClock(); if(!G.net.acted&&legal(G.S,0).length) return menu(0);
  const c=$('#ctl'); if(c){ c.inert=true; c.classList.add('off'); } say(`${G.net.off?`${G.net.opp} lost connection. Waiting for them to come back...`:`${G.net.opp} is thinking...`}`); }
function netStart(d){ clearInterval(lister); G.ask=null; G.askT=0; Q=[]; netTake(d); G.net.off=G.net.gone=false; G.net.again=null; G.bg=d.bg; G.teams=d.S.sides.map(x=>x.mons.map(m=>m.id)); G.kos=[]; G.tally=d.tally; G.log=['#Turn '+d.S.turn]; if(dlg.open) dlg.close(); offstage=[!!d.L,!!d.L]; show('battle'); G.view=null; music(tune());
  if(d.L){ play(d.L).then(netNext); } else netNext(); }
const rematchBtn=()=>{ const a=G.net.again; return `<button class="go" id="rem" data-a="again" ${G.net.gone||a==='asked'?'disabled':''}>${G.net.gone?'Opponent has left':a==='asked'?'Waiting for them...':a==='wanted'?'They want a rematch':'Rematch'}</button>`; };
const drawAgain=()=>{ const b=$('#rem'); if(b) b.outerHTML=rematchBtn(); };
NET.on=d=>{ const n=G.net, back=m=>{ n.err=m; n.join=null; show('lobby'); };
  switch(d.t){
    case 'list': if(G.scr==='lobby') games(d.games); break;
    case 'wait': Object.assign(n,{code:d.code,pub:d.pub,me:d.me}); if(G.scr!=='waiting') show('waiting'); else { const e=$('#nets'); if(e) e.textContent=''; } break;
    case 'start': netStart(d); break;
    case 'turn': case 'end': Q.push(d); netNext(); break;
    case 'sync': if(G.scr==='battle'&&G.mode==='net'&&G.S&&n.n===d.n){ if(!busy){ netTake(d); netNext(); } } else if(G.scr==='result'&&d.S.phase==='over') break; else netStart(d); break;
    case 'off': n.off=true; if(G.scr==='battle'&&!busy&&n.acted) netNext(); break;
    case 'on': n.off=false; if(G.scr==='battle'&&!busy&&n.acted) netNext(); break;
    case 'gone': n.gone=true; drawAgain(); break;
    case 'again': n.again='wanted'; drawAgain(); break;
    case 'lost': case 'moved': if(['battle','waiting'].includes(G.scr)&&(G.mode==='net'||G.scr==='waiting')||G.scr==='home'&&n.back) back(d.t==='moved'?'That game is open in another tab.':'That game has closed.'); break;
    case 'err': if(d.back) back(d.m); else open(`<h2 id="dlgt">Not yet</h2><p>${d.m}</p><div class="foot">${shut}</div>`); if(G.scr==='pick') tray(); break;
    case 'down': if(G.scr==='battle'&&G.mode==='net') say('Connection lost. Reconnecting...'); else if(G.scr==='lobby') $('#games').innerHTML='<p>Cannot reach the online server. It may be switched off. Still trying...</p>'; else if(G.scr==='waiting') $('#nets').textContent='Connection lost. Reconnecting...'; else if(G.scr==='pick'&&G.mode==='net') tray(); break;
    case 'up': if(G.scr==='lobby') NET.send({t:'list'}); break; } };
const goJoin=c=>{ c=c.toUpperCase().replace(/[^A-Z]/g,''); if(c.length!==4){ G.net.err='Codes are four letters.'; return show('lobby'); } G.mode='net'; G.gym=null; G.who=0; G.f=null; G.net.join=c; G.teams=[store.team.slice(),[]]; NET.start(); show('pick'); };
const goHost=p=>{ G.mode='net'; G.gym=null; G.who=0; G.f=null; G.net.join=null; G.net.pub=p; G.teams=[store.team.slice(),[]]; show('pick'); };

// ---------- input
const DO={
  online(){ if(NET.sess){ NET.send({t:'leave'}); NET.forget(); } G.net={pub:false,join:null}; NET.start(); show('lobby'); }, host:()=>goHost(false), hostpub:()=>goHost(true), joinpub:b=>goJoin(b.dataset.code),
  copylink(b){ navigator.clipboard?.writeText(invite(G.net.code)).then(()=>b.textContent='Copied',()=>getSelection().selectAllChildren($('#link'))); }, sharelink(){ navigator.share({title:'Philosopher Showdown',text:`Debate me. Game code: ${G.net.code}`,url:invite(G.net.code)}).catch(()=>{}); },
  home:()=>show('home'), help:showHelp, close:()=>dlg.close(), log:showLog, info:b=>showMon(b.dataset.id,true),
  quick(){ G.mode='ai'; G.gym=null; G.teams[0]=rand(); G.teams[1]=rand(G.teams[0]); G.quick=1; start(); },
  watch(){ G.mode='watch'; G.gym=null; G.teams=draftPair(); start(); },
  build(){ G.mode='ai'; G.gym=null; G.who=0; G.f=null; G.quick=0; G.teams[0]=store.team.slice(); show('pick'); }, schools:()=>show('schools'),
  two(){ G.mode='two'; G.gym=null; G.who=0; G.f=null; G.quick=0; G.teams=[store.team.slice(),[]]; show('pick'); },
  gym(b){ G.mode='gym'; G.gym=b.dataset.k; G.who=0; G.f=null; G.quick=0; G.teams[0]=store.team.slice(); show('pick'); },
  filter(b){ G.f=b.dataset.t==='All'?null:b.dataset.t; document.querySelectorAll('[data-a=filter]').forEach(x=>x.setAttribute('aria-pressed',x===b)); tray(); },
  step(b){ const L=shown(), n=+b.dataset.n; showMon(L[(L.indexOf(b.dataset.id)+n+L.length)%L.length],true); $(`.step[data-n="${n}"]`).focus({preventScroll:true}); },
  toggle(b){ const t=G.teams[G.who], i=t.indexOf(b.dataset.id); if(i>=0) t.splice(i,1); else if(t.length<4) t.push(b.dataset.id); else { document.querySelector('.slots').animate?.([{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}],160); return; } if(!G.who){ store.team=t.slice(); save(); } if(dlg.open) dlg.close(); tray(); },
  random(){ G.teams[G.who]=rand(); if(!G.who){ store.team=G.teams[0].slice(); save(); } tray(); },
  fight(){ if(G.mode==='net'){ $('[data-a=fight]').disabled=true; return NET.send(G.net.join?{t:'join',code:G.net.join,team:G.teams[0]}:{t:'host',pub:G.net.pub,team:G.teams[0]}); } if(G.mode==='two'&&!G.who){ G.who=1; G.f=null; return show('pick'); } if(G.mode==='ai') G.teams[1]=pickTeam(LEVELS[G.lv].ideas,G.teams[0]); start(); },
  again(){ if(G.mode!=='net') return start(); G.net.again='asked'; NET.send({t:'again'}); drawAgain(); }, fresh(){ if(G.mode==='net') return DO.online(); if(G.mode==='two') return DO.two(); if(G.mode==='watch') return DO.watch(); if(G.quick) G.teams[0]=rand(); else return DO.build(); G.teams[1]=rand(G.teams[0]); start(); },
  sound(){ store.sound=!store.sound; save(); document.querySelectorAll('[data-a=sound]').forEach(b=>{ b.textContent='Sound '+(store.sound?'on':'off'); b.setAttribute('aria-pressed',store.sound); }); music(cur); if(!store.sound) for(const k in TR) TR[k].pause(); },
  speed(b){ store.speed={slow:'normal',normal:'fast',fast:'slow'}[store.speed]; save(); b.textContent='Speed: '+store.speed; $('.battle').className='battle '+store.speed+(G.mode==='watch'?' watching':''); }, skip(){ if(G.mode!=='watch') skip=true; },
  hold(b){ G.held=!G.held; b.outerHTML=pauseBtn(); $('#hold').focus(); },
  ask(){ const q=askDone(); if(!q) return; if(!q.a) return showHelp(); open(`<div class="hd soc">${img('soc')}<h2 id="dlgt">${q.q}</h2></div><p>${q.a}</p><div class="foot"><button class="go" data-a="close">Got it</button><button data-a="${['strong','weak'].includes(q.k)?'types':'help'}">${['strong','weak'].includes(q.k)?'Type chart':'How to play'}</button></div>`); },
  unask(){ askDone(); }, tips(b){ store.quiet=!store.quiet; if(store.quiet){ G.ask=null; $('.ask')?.remove(); } else store.seen=[]; save(); b.outerHTML=tipsBtn(); dlg.querySelector('[data-a=tips]').focus(); },
  explain(b){ const id=b.dataset.id; open(`<h2 id="dlgt">${BY[id].n}</h2><ul>${moveLine(b.dataset.k,BY[id].m[0]===b.dataset.k,id)}</ul><div class="foot">${shut}</div>`); },
  look(b){ const v=G.view.sides[b.dataset.s]; showMon(v.mons[v.a].id,false,v.mons[v.a],v.hz); },
  mate(b){ const v=G.view.sides[b.dataset.s], i=+b.dataset.i; showMon(v.mons[i].id,false,v.mons[i],i===v.a&&v.hz); }, types:showTypes,
  field(){ const k=G.view.field; if(k) open(`<h2 id="dlgt">${FIELDS[k].n}</h2><p>${FIELDS[k].b.map(chip).join(' ')}</p><p>${fieldTip(k,G.view.fieldN)}</p><p>The damage shown on each move already includes this. Another age replaces it.</p><div class="foot">${shut}</div>`); },
  ready(b){ b.parentNode.remove(); menu(+b.dataset.s); },
  move(b){ if(busy) return; const i=+b.dataset.i, m=MOVES[BY[act(G.S,G.cur).id].m[i]]; if(m.piv&&bench(G.S,G.cur).length){ pivot=i; return menu(G.cur); } commit({k:'m',i}); },
  switch(b){ if(busy) return; const to=+b.dataset.i; commit(pivot!=null?{k:'m',i:pivot,to}:{k:'s',to}); }, unpivot(){ pivot=null; menu(G.cur); },
  quit(){ open(`<h2 id="dlgt">Leave this debate?</h2><p>${G.mode==='net'?`${G.net.opp} will win the match.`:G.mode==='watch'?'The match will stop here.':'The match will be lost.'}</p><div class="foot"><button class="go" data-a="leave">Leave</button><button data-a="close">Keep arguing</button></div>`); }, leave(){ dlg.close(); show('home'); },
  copy(b){ const t=shareText()+(shareUrl()?'\n'+shareUrl():''); navigator.clipboard?.writeText(t).then(()=>b.textContent='Copied',()=>open(`<h2 id="dlgt">Copy your result</h2><p style="white-space:pre-wrap;user-select:all">${t}</p><div class="foot">${shut}</div>`)); },
};
document.addEventListener('click',e=>{ if(!woke){ woke=true; music(cur); } if(e.target===dlg) return dlg.close(); const b=e.target.closest('[data-a]'); if(!b||b.disabled) return; if(b.tagName==='BUTTON') sfx('tap'); DO[b.dataset.a](b,e); });
// ---------- dragging: a slot onto another slot swaps them; a thinker from the grid onto a slot takes that place
let drag=null, dropped=0;
const slotAt=(x,y)=>{ const b=document.elementFromPoint(x,y)?.closest('.slots button'); return b?[...b.parentNode.children].indexOf(b):-1; };
function place(id,k){ const t=G.teams[G.who], i=t.indexOf(id); k=Math.min(k,i>=0?t.length-1:t.length); if(k<0||k===i) return false; if(i>=0) [t[i],t[k]]=[t[k],t[i]]; else t[k]=id; if(!G.who){ store.team=t.slice(); save(); } sfx('tap'); tray(); return true; }
function lift(){ const d=drag; if(!d||d.g) return; clearTimeout(d.t); d.g=document.body.appendChild(Object.assign(document.createElement('div'),{className:'ghost',innerHTML:img(d.id)})); d.el.classList.add('held'); try{ d.el.setPointerCapture(d.p); }catch{} carry(d.x,d.y); }
function carry(x,y){ const d=drag, k=slotAt(x,y); d.x=x; d.y=y; d.g.style.transform=`translate(${x}px,${y}px)`; document.querySelectorAll('.slots button').forEach((b,i)=>b.classList.toggle('over',i===k)); }
function letGo(put){ const d=drag; drag=null; if(!d) return; clearTimeout(d.t); if(!d.g) return; d.g.remove(); d.el.classList.remove('held'); document.querySelectorAll('.slots .over').forEach(b=>b.classList.remove('over')); dropped=Date.now(); if(put) place(d.id,slotAt(d.x,d.y)); }
document.addEventListener('pointerdown',e=>{ if(G.scr!=='pick'||e.button||drag) return; const el=e.target.closest('[data-a=toggle]'); if(!el||dlg.open) return; const slot=!!el.closest('.slots');
  drag={id:el.dataset.id,el,p:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,wait:e.pointerType!=='mouse'&&!slot}; if(drag.wait) drag.t=setTimeout(lift,260); }); // on a touch screen, hold a thinker in the grid for a moment, so that swiping still scrolls
document.addEventListener('pointermove',e=>{ const d=drag; if(!d||e.pointerId!==d.p) return; if(!d.g){ if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<8) return; if(d.wait) return letGo(); d.x=e.clientX; d.y=e.clientY; lift(); } carry(e.clientX,e.clientY); });
document.addEventListener('pointerup',e=>{ if(drag&&e.pointerId===drag.p) letGo(true); }); document.addEventListener('pointercancel',e=>{ if(drag&&e.pointerId===drag.p) letGo(); });
document.addEventListener('touchmove',e=>{ if(drag?.g) e.preventDefault(); },{passive:false}); document.addEventListener('dragstart',e=>e.preventDefault()); document.addEventListener('contextmenu',e=>{ if(drag?.g||drag?.wait) e.preventDefault(); });
document.addEventListener('click',e=>{ if(Date.now()-dropped<300&&e.detail){ dropped=0; e.stopPropagation(); e.preventDefault(); } },true); // letting go is not a tap
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&drag?.g) return letGo(); { const st=dlg.open&&$(`.step[data-n="${{ArrowLeft:-1,ArrowRight:1}[e.key]}"]`); if(st){ e.preventDefault(); return DO.step(st); } } const b=e.target.closest?.('.slots [data-a=toggle]'), n={ArrowLeft:-1,ArrowRight:1}[e.key]; if(!b||!n) return; e.preventDefault(); const k=[...b.parentNode.children].indexOf(b)+n; if(k>=0&&k<G.teams[G.who].length&&place(b.dataset.id,k)) document.querySelectorAll('.slots button')[k].focus(); });
document.addEventListener('submit',e=>{ if(e.target.id==='codef'){ e.preventDefault(); goJoin($('#code').value); } });
document.addEventListener('change',e=>{ if(e.target.id==='lv'){ G.lv=store.lv=e.target.value; save(); } });

// ---------- hover tips (mouse and keyboard; on phones the same things open on tap)
const tip=document.createElement('div'); tip.id='tip'; tip.setAttribute('role','tooltip'); tip.hidden=true; document.body.append(tip); let tipped=null;
function showTip(t){ tipped=t; tip.hidden=!t; if(!t) return; tip.textContent=t.dataset.tip; const r=t.getBoundingClientRect(), w=tip.offsetWidth, h=tip.offsetHeight; tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px'; tip.style.top=(r.bottom+h+12<innerHeight?r.bottom+8:r.top-h-8)+'px'; }
document.addEventListener('pointerover',e=>{ if(e.pointerType==='mouse') showTip(e.target.closest?.('[data-tip]')); });
document.addEventListener('focusin',e=>showTip(e.target.matches(':focus-visible')?e.target.closest('[data-tip]'):null)); document.addEventListener('click',()=>showTip(null)); addEventListener('scroll',()=>showTip(null),true);
new MutationObserver(()=>{ if(tipped&&!tipped.isConnected) showTip(null); }).observe(app,{childList:true,subtree:true});

let booted=false; function resumeNet(){ G.net.back=true; NET.start(); }
// ---------- boot: pick up where a page update interrupted
const hot=window.claude?.hot; hot?.snapshot?.(()=>({G:{...G,view:null}}));
function boot(d){ if(d?.G?.scr){ booted=true; try{ Object.assign(G,d.G); if(G.scr==='battle'&&G.S){ G.pend=null; offstage=[false,false]; show('battle'); return next(); } return show(G.scr); }catch{ G.scr='home'; } } const j=new URLSearchParams(location.search).get('join'); if(j&&NET.ok){ history.replaceState(null,'',location.pathname); if(!NET.sess){ booted=true; return goJoin(j); } } const s=NET.sess; show('home'); booted=true; if(s&&NET.ok) resumeNet(); }
hot?.ready?hot.ready(boot):boot(hot?.data);
}
