// Pure battle engine. State is plain JSON; all randomness comes from state.seed.
const TEAM = 4, RESTLESS = 25;
function rnd(S){ S.seed=(S.seed+0x6D2B79F5)|0; let t=Math.imul(S.seed^S.seed>>>15,1|S.seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
function eff(type,id){ let m=1; for(const d of BY[id].t){ if(TYPES[type].strong[d]) m*=SE; else if(TYPES[type].weak.includes(d)) m*=NVE; } return m; }
function newMon(id){ const s=BY[id].s; return {id,hp:s[0],max:s[0],st:null,sl:0,b:{atk:0,def:0,spe:0},last:null,used:{},prot:0,protN:0,cog:0}; }
function newBattle(t0,t1,seed){
  const S={seed:seed|0,turn:1,phase:'choose',need:[false,false],field:null,fieldN:0,winner:null,met:'',
    sides:[t0,t1].map(t=>({a:0,hz:0,mons:t.map(newMon)}))};
  const L=[]; ev(S,L,'start','The debate begins.');
  const o=quick(S,0)>=quick(S,1)?[0,1]:[1,0]; for(const s of o) enter(S,L,s,true);
  { const r=RIVALS.findIndex(x=>x.includes(t0[0])&&x.includes(t1[0])); if(r>=0) meet(S,L,r); }
  return {S,log:L};
}
const act=(S,s)=>S.sides[s].mons[S.sides[s].a];
const nm=m=>BY[m.id].n;
function abil(S,s){ const m=act(S,s), f=act(S,1-s); let a=m.no||m.hush?null:BY[m.id].ab; if(f.hp>0&&BY[f.id].ab==='silence'&&!f.no&&!f.hush&&a!=='silence') return null; if(a==='copy'&&m.cp) a=m.cp; return a==='letters'&&S.sides[s].ghost||a; }
const facing=(S,s,a)=>abil(S,1-s)===a&&act(S,1-s).hp>0; // is the foe out, standing, with this ability
const lv=(S,s,k)=>{ const v=act(S,s).b[k]; return v>0&&facing(S,s,'camera')?-v:v; }; // a stat level as it counts right now
const pos=b=>Object.values(b).reduce((t,v)=>t+Math.max(0,v),0);
const blank=S=>abil(S,0)==='slate'||abil(S,1)==='slate';
const quick=(S,s)=>spd(S,s)*(abil(S,0)==='helio'||abil(S,1)==='helio'?-1:1); // turn order value
const stage=n=>n>=0?(3+n)/3:3/(3-n);
function spd(S,s){ const m=act(S,s); return BY[m.id].s[3]*(blank(S)?1:stage(lv(S,s,'spe')))*(m.st==='aporia'?.5:1); }
function view(S){ return {turn:S.turn,field:S.field,fieldN:S.fieldN,sides:S.sides.map(d=>({a:d.a,hz:d.hz&&(d.hzn||'trolley'),mons:d.mons.map(m=>({id:m.id,hp:m.hp,max:m.max,st:m.st,b:{...m.b}}))}))}; }
function ev(S,L,k,t,x){ if(L) L.push({k,t,...x,v:view(S)}); }
function hurt(S,L,s,amt,why,k){ const m=act(S,s); if(m.hp<=0||abil(S,s)==='occasion'&&!why.startsWith('The audience')) return 0; amt=Math.max(1,Math.round(amt)); const d=Math.min(m.hp,amt); m.hp-=d; ev(S,L,k||'chip',why,{s,d}); if(m.hp<=0) faint(S,L,s); return d; }
function faint(S,L,s){ const m=act(S,s), d=S.sides[s]; if(abil(S,s)==='autoicon') d.icon=1; if(abil(S,s)==='sisyphus'&&!m.again&&bench(S,s).length){ m.again=1; d.hill=d.a; } if(!['copy','letters','silence'].includes(BY[m.id].ab)) d.ghost=BY[m.id].ab; m.hp=0; m.st=null; ev(S,L,'faint',`${nm(m)} concedes the point!`,{s}); }
function heal(S,L,s,amt,why){ const m=act(S,s); if(m.hp<=0||m.hp>=m.max) return; if(facing(S,s,'entitle')){ ev(S,L,'abil',`${nm(m)} may not recover: ${ABILITIES.entitle[0]}.`,{s:1-s}); return; } if(abil(S,1-s)==='trap'&&act(S,1-s).hp>0) amt/=2; m.hp=Math.min(m.max,m.hp+Math.round(amt)); ev(S,L,'heal',why,{s}); }
const SN={atk:'Attack',def:'Defence',spe:'Speed'};
function boost(S,L,s,b,byFoe){
  const m=act(S,s); if(m.hp<=0) return;
  if(Object.values(b).some(v=>v>0)&&facing(S,s,'entitle')){ b=Object.fromEntries(Object.entries(b).filter(x=>x[1]<0)); ev(S,L,'abil',`${nm(m)} gains nothing: ${ABILITIES.entitle[0]}.`,{s:1-s}); }
  for(const k in b){ let v=b[k];
    if(byFoe&&v<0&&abil(S,s)==='defiant'){ ev(S,L,'abil',`${nm(m)} is ${ABILITIES.defiant[0]}!`,{s}); boost(S,L,s,{atk:2}); continue; }
    if(byFoe&&v<0&&abil(S,s)==='tradition'){ ev(S,L,'abil',`${nm(m)} stands by Tradition.`,{s}); continue; }
    if(byFoe&&v<0&&abil(S,s)==='rebuttal'){ ev(S,L,'abil',`${nm(m)} turns it back!`,{s}); boost(S,L,1-s,{[k]:v}); continue; }
    const o=m.b[k]; m.b[k]=Math.max(-4,Math.min(4,o+v)); const d=m.b[k]-o;
    if(d) ev(S,L,d>0?'up':'down',`${nm(m)}'s ${SN[k]} ${d>1?'soared':d>0?'rose':d<-1?'plunged':'fell'}.`,{s});
    if(d>0&&act(S,1-s).hp>0&&abil(S,1-s)==='lunch'){ hurt(S,L,s,m.max/12,`${nm(m)} finds there is no free lunch.`); if(m.hp<=0) return; }
    if(d>0&&abil(S,s)==='delight') heal(S,L,s,m.max*.08,`${nm(m)} studies with delight.`);
  }
}
function inflict(S,L,s,st,loud,back){
  const m=act(S,s), a=abil(S,s); if(m.hp<=0) return;
  if(a==='light'){ ev(S,L,'abil',`${nm(m)} sees by the Light of Reason.`,{s}); boost(S,L,s,{atk:1}); return; }
  if(a==='rebuttal'&&!back){ ev(S,L,'abil',`${nm(m)} turns it back!`,{s}); inflict(S,L,1-s,st,loud,true); return; }
  const no=m.st||(st==='angst'&&a==='pessimism')||(st==='slumber'&&(a==='universal'||S.sides[s].mons.some(x=>x.st==='slumber'&&x.hp>0)));
  if(no){ if(loud) ev(S,L,'fail','But it has no effect.',{s}); return; }
  m.st=st; m.sl=st==='slumber'?1+(rnd(S)<.5?1:0):0;
  ev(S,L,'status',{aporia:`${nm(m)} is lost in Aporia!`,angst:`${nm(m)} is seized by Angst!`,slumber:`${nm(m)} falls into a dogmatic slumber!`}[st],{s});
}
function enter(S,L,s,first){
  const d=S.sides[s], m=act(S,s); m.came=1; m.row=0; m.veil=1; m.ad=null; ev(S,L,'in',`${nm(m)} takes the floor.`,{s});
  if(d.hz&&abil(S,s)!=='occasion') hurt(S,L,s,m.max/8,`${nm(m)} is hit by the ${d.hzn||'trolley'}!`);
  if(m.hp<=0) return;
  { const f=act(S,1-s).id, r=RIVALS.findIndex(x=>x.includes(m.id)&&x.includes(f)); if(!first&&r>=0&&act(S,1-s).hp>0) meet(S,L,r); }
  if(BY[m.id].ab==='copy'&&!m.no){ const f=act(S,1-s); m.cp=null; if(f.hp>0&&abil(S,s)&&!['copy','silence'].includes(BY[f.id].ab)){ m.cp=BY[f.id].ab; ev(S,L,'abil',`${nm(m)} imitates ${ABILITIES[m.cp][0]}.`,{s}); } if(f.hp>0) for(const k in f.b) if(f.b[k]>0) m.b[k]=f.b[k]; }
  const a=abil(S,s), say=()=>ev(S,L,'abil',`${nm(m)}: ${ABILITIES[a][0]}.`,{s});
  if(a==='sovereign'&&act(S,1-s).hp>0){ say(); boost(S,L,1-s,{atk:-1},true); }
  if(a==='spies'&&act(S,1-s).hp>0){ say(); boost(S,L,1-s,{def:-1,spe:-1},true); }
  if(a==='slate') ev(S,L,'abil',`${nm(m)}: Blank Slate. Stat changes count for nothing.`,{s});
  if(a==='transcend'){ say(); boost(S,L,s,{spe:1}); }
  if(a==='order'){ say(); for(let q=0;q<2;q++) boost(S,L,s,{[['atk','def','spe'][Math.floor(rnd(S)*3)]]:1}); }
  if(a==='dizzy'&&!m.st){ m.st='angst'; ev(S,L,'status',`${nm(m)} looks down and feels the Dizziness of Freedom.`,{s}); }
  if(a==='letters') say(); else if(BY[m.id].ab==='letters'&&a) ev(S,L,'abil',`${nm(m)} writes to the dead, and gains ${ABILITIES[a][0]}.`,{s});
  if(a==='tracks'&&!S.sides[1-s].hz){ say(); S.sides[1-s].hz=1; S.sides[1-s].hzn='trolley'; ev(S,L,'hz','A runaway trolley now crosses the other side.',{s:1-s}); }
  { const f=act(S,1-s), gap=(x,y)=>{ if(x.hp<=0||first&&x.gap) return; x.gap=1+Math.floor(rnd(S)*4); ev(S,L,'abil',`Undecidable: ${nm(x)} cannot use ${callIt(x.id,BY[x.id].m[x.gap-1])} against ${nm(y)}.`,{s:y===m?s:1-s}); }; if(a==='incomplete') gap(f,m); if(facing(S,s,'incomplete')) gap(m,f); }
  if(d.icon){ d.icon=0; ev(S,L,'abil','The Auto-Icon looks on from its cabinet.',{s}); boost(S,L,s,{atk:1,def:1}); }
  if(a==='minimax'&&act(S,1-s).hp>0){ say(); boost(S,L,s,BY[act(S,1-s).id].t.some(t=>eff(t,m.id)>1.01)?{def:1}:{atk:1}); }
  if(!first&&facing(S,s,'comers')){ ev(S,L,'abil',`${nm(act(S,1-s))} takes on All Comers.`,{s:1-s}); boost(S,L,1-s,{atk:1}); }
  if(a==='silence') ev(S,L,'abil',`${nm(m)} brings a hush. Abilities fall silent.`,{s});
}
function meet(S,L,r){ if(S.met.includes('|'+r+'|')) return; S.met+='|'+r+'|'; ev(S,L,'rival',RIVALS[r][2]); }
function leave(S,L,s,to){
  const d=S.sides[s], m=act(S,s); let gift=false, pass=null;
  if(m.hp>0){ const a=abil(S,s); if(a==='impartial'){ const u=Object.entries(m.b).filter(x=>x[1]>0); if(u.length) pass=Object.fromEntries(u); }
    if(m.hp>1&&facing(S,s,'encircle')) hurt(S,L,s,Math.min(m.hp-1,m.max/6),`${nm(m)} breaks out of the Encirclement.`);
    if(a==='series') m.hp=Math.min(m.max,m.hp+Math.round(m.max/3));
    gift=a==='ritual'; ev(S,L,'out',`${nm(m)} steps back.`,{s}); }
  m.b={atk:0,def:0,spe:0}; m.last=null; m.same=m.mask=m.disN=m.taunt=m.halt=m.stay=m.held=m.plug=m.ahead=m.gap=m.unseen=m.hush=m.lit=m.end=0; m.protN=0; m.prot=0; d.a=to; enter(S,L,s);
  if(pass&&act(S,s).hp>0){ ev(S,L,'abil',`${nm(m)}'s care is passed on.`,{s}); boost(S,L,s,pass); }
  if(gift&&act(S,s).hp>0) heal(S,L,s,act(S,s).max*.25,`${nm(act(S,s))} is steadied by Filial Order.`);
}
const reps=mv=>mv.fade?2-.5**(mv.hits-1):mv.hits||1;          // total strength of all its hits
const mean=mv=>reps(mv)*(mv.cond==='wager'?1.5:1);            // the same, counting luck: for previews and the computer
const streak=(m,mv)=>MOVES[m.last]===mv?(m.same||0)+1:0;     // times in a row he has just used it
const share=(S,s)=>S.sides[s].mons.reduce((t,x)=>t+x.hp/x.max,0);
const fittest=(S,s)=>bench(S,s).map(i=>S.sides[s].mons[i]).filter(x=>x.hp>1).sort((x,y)=>y.hp-x.hp)[0];
const dare=(m,mv)=>mv.cond==='brinkman'?Math.min(.8,.2*(streak(m,mv)+1)):0; // chance that a threat goes off
// Power adjustments for signature moves
function power(S,s,mv){
  const m=act(S,s), f=act(S,1-s); let p=mv.p; if(facing(S,s,'beside')) return p;
  switch(mv.cond){
    case 'hurt': if(m.tookHit) p*=1.5; break;
    case 'hurt2': if(f.st||f.hp<f.max/2) p*=1.25; break;
    case 'faster': if(spd(S,s)>spd(S,1-s)) p*=1.2; break;
    case 'allies': p+=10*S.sides[s].mons.filter((x,i)=>i!==S.sides[s].a&&x.hp>0).length; break;
    case 'finish': if(f.hp<f.max/2) p*=1.35; break;
    case 'status': if(f.st) p*=1.4; break;
    case 'boosted': p+=25*Math.min(3,pos(f.b)); break;
    case 'crowd': p+=9*bench(S,1-s).length; break;
    case 'population': p+=7*S.sides.reduce((t,d)=>t+d.mons.filter(x=>x.hp>0).length,0); break;
    case 'emerge': if((m.stay||0)<1) p*=1.4; break;
    case 'brink': if(m.hp<m.max/3) p*=1.6; break;
    case 'thoughtless': if(f.same) p*=1.4; break;
    case 'dimin': p-=25*Math.min(3,streak(m,mv)); break;
    case 'graduated': p+=20*Math.min(3,streak(m,mv)); break;
    case 'edge': p+=60*(1-m.hp/m.max); break;
    case 'fair': if(share(S,s)<share(S,1-s)-.001) p*=1.35; break;
    case 'late': p+=3*Math.min(15,S.turn); break;
    case 'fewer': p+=12*S.sides[1-s].mons.filter(x=>x.hp<=0).length; break;
    case 'confess': if(m.st) p*=1.5; break;
    case 'polymath': p+=15*BY[m.id].m.filter((q,i)=>MOVES[q]!==mv&&(m.mask||0)>>i&1).length; break;
    case 'pursuit': if(S.chase) p*=1.6; break;
    case 'accumulate': p+=15*Math.min(4,m.acc||0); break;
    case 'fitter': if(m.hp/m.max>f.hp/f.max) p*=1.3; break;
    case 'optimist': if(f.hp>f.max*.7) p*=1.5; break;
    case 'slower': if(spd(S,s)<spd(S,1-s)) p*=1.2; break;
    case 'heavy': p+=50*f.hp/f.max; break;
    case 'richer': if(f.hp/f.max>m.hp/m.max) p*=1.25; break;
    case 'mass': if(m.hp>m.max/4) p+=35; break;
    case 'ambush': if(S.quiet&&S.quiet[1-s]) p*=1.45; break;
    case 'cross': p+=7*new Set(S.sides[s].mons.filter(x=>x.hp>0).flatMap(x=>BY[x.id].t)).size; break;
    case 'perplexed': if(f.st==='aporia') p*=1.5; break;
    case 'avenge': p+=18*S.sides[s].mons.filter(x=>x.hp<=0).length; break;
    case 'unshown': p+=12*[0,1,2,3].filter(i=>!((f.mask||0)>>i&1)).length; break;
    case 'climb': p+=12*Math.min(4,m.stay||0); break;
    case 'fort': p+=20*Math.min(3,pos(m.b)); break;
    case 'track': if(S.sides[1-s].hz) p*=1.3; break;
    case 'unequal': { const q=S.sides[1-s].mons.filter(x=>x.hp>0).map(x=>x.hp/x.max); if(q.length) p+=50*(Math.max(...q)-Math.min(...q)); break; }
    case 'river': if(MOVES[m.last]!==mv) p*=1.3; break;
    case 'pressed': p+=12*Math.min(4,f.stay||0); break;
    case 'struggle': p+=12*Math.min(4,m.blows||0); break;
    case 'planner': if(f.last&&MOVES[f.last].p>=80) p*=1.35; break;
    case 'guilty': if(f.kills) p*=1.5; break;
    case 'rebel': if(bench(S,s).length<bench(S,1-s).length) p*=1.35; break;
    case 'desperate': if(m.hp<m.max/2) p*=1.4; break;
  }
  return p;
}
function damage(S,s,mv,roll,crit){
  const m=act(S,s), f=act(S,1-s), A=abil(S,s), D=mv.cond==='control'?null:abil(S,1-s);
  let ab=D==='camera'?lv(S,s,'atk'):m.b.atk, db=lv(S,1-s,'def'); if(crit){ ab=Math.max(0,ab); db=Math.min(0,db); }
  if(A==='slate'||D==='slate') ab=db=0;
  if(D==='tradition') ab=Math.min(0,ab); if(A==='tradition') db=Math.min(0,db);
  let atk=BY[m.id].s[1]*stage(ab); if(mv.cond==='defence') atk=BY[m.id].s[2]*(A==='slate'||D==='slate'?1:stage(lv(S,s,'def')))*1.05;
  if(mv.cond==='square') atk=BY[m.id].s[3]*(A==='slate'||D==='slate'?1:stage(lv(S,s,'spe'))); if(mv.cond==='hypot') atk=Math.hypot(atk,BY[m.id].s[2]*(A==='slate'||D==='slate'?1:stage(lv(S,s,'def'))));
  if(mv.cond==='foul') atk=BY[f.id].s[1]*(D==='slate'?1:stage(lv(S,1-s,'atk'))); if(mv.cond==='plain') db=Math.min(0,db);
  const E=t=>A==='flux'||D==='flux'?1/eff(t,f.id):eff(t,f.id); let ty=mv.t; if(mv.cond==='synth') ty=BY[m.id].t.reduce((a,t)=>E(t)>E(a)?t:a,mv.t);
  let e=E(ty); if(D==='empty') e=Math.min(1,e); if(A==='universal') e=Math.max(1,e);
  let wall=BY[f.id].s[2]*stage(db); if(mv.cond==='soft') wall=Math.min(80,wall);
  let x=power(S,s,mv)*atk/wall*.88*e*roll*(crit?1.5:1);
  if(BY[m.id].t.includes(ty)) x*=1.3;
  if(m.st==='angst') x*=A==='dizzy'?1.35:.8;
  if(S.field&&FIELDS[S.field].b.includes(ty)) x*=1.25;
  if(A==='class'&&f.hp/f.max>m.hp/m.max) x*=1.2;
  if(A==='falsify'&&e>1) x*=1.35;
  if(A==='asabiyya') x*=1+.05*S.sides[s].mons.filter((q,i)=>i!==S.sides[s].a&&q.hp>0).length;
  if(A==='cash'&&mv.p<=75) x*=1.2;
  const own=BY[m.id].t.includes(mv.t);
  if(A==='compare'&&!own) x*=1.35;
  if(A==='founded') x*=1+.1*[0,1,2,3].filter(i=>(f.mask||0)>>i&1).length;
  if(A==='library'&&m.last&&MOVES[m.last]!==mv) x*=1.2;
  if(A==='light'&&!S.field) x*=1.15;
  if(A==='defiant'&&m.hp<m.max/2) x*=1.2;
  if(D==='tradition'&&mv===MOVES[BY[m.id].m[0]]) x*=.8;
  if(D==='occasion') x*=.9;
  if(A==='ends'&&(f.st||Object.values(f.b).some(v=>v<0))) x*=1.35;
  if(A==='known') x*=1+.12*(m.seen||'').split('|').filter(Boolean).length;
  if(A==='wit'&&mv.p<=60) x*=1.4;
  if(A==='dialectic'&&(m.row||0)%3===2) x*=2;
  if(D==='maya'&&f.veil) x*=.55;
  if(D==='adapt'&&f.ad===ty) x*=.65;
  if(D==='types'&&own) x*=.8;
  if(A==='margin'&&f.hp<f.max/2) x*=1.35;
  if(A==='learning') x*=1+.08*Math.min(4,m.row||0);
  if(A==='wuwei'&&m.last&&!MOVES[m.last].p) x*=1.5;
  if(A==='essai'&&!((m.mask||0)>>BY[m.id].m.findIndex(q=>MOVES[q]===mv)&1)) x*=1.35;
  if(A==='relative'&&spd(S,s)>spd(S,1-s)) x*=1.2; if(D==='relative'&&spd(S,1-s)<spd(S,s)) x*=.8;
  if(A==='loop'&&m.last&&MOVES[m.last]===mv) x*=1.3;
  if(A==='contrib'&&S.sides[s].mons.some((q,i)=>i!==S.sides[s].a&&q.hp>0&&BY[q.id].t.includes(ty))) x*=1.25;
  if(D==='negative'&&e<.99) x*=.5;
  if(D==='city') x*=1-S.sides[1-s].mons.reduce((t,q,i)=>t+(i!==S.sides[1-s].a&&q.hp>0?WOMEN.includes(q.id)?.12:.06:0),0);
  if(A==='oddeven'&&S.turn%2===0) x*=1.3; if(D==='oddeven'&&S.turn%2) x*=.75;
  if(A==='arrows') x*=1.2;
  if(A==='commit') x*=1.3;
  if(D==='endure') x*=1-.08*Math.min(4,f.end||0);
  if(D==='astrolabe'&&(m.mask||0)>>BY[m.id].m.findIndex(q=>MOVES[q]===mv)&1) x*=.75;
  if(f.lit) x*=1.15;
  x*=1+dare(m,mv);
  if(m.plug) x*=.7;
  if(D==='reed') x*=1-.35*(1-f.hp/f.max);
  if(D==='commons'&&fittest(S,1-s)) x*=.8;
  if(D==='steady') x*=.92;
  if(D==='bargain'&&f.came) x*=.35;
  if(D==='forms'&&e>1) x*=.65;
  if(D==='citadel'&&f.hp>f.max*.7) x*=.65;
  if(D==='banality'&&mv.p>=100) x*=.7;
  if(D==='induction'&&m.last&&MOVES[m.last]===mv) x*=.7;
  if(D==='mean') x=Math.min(x,f.max*.4);
  if(D==='half'&&f.hp>f.max/4) x=Math.min(x,f.hp/2);
  return {x,e};
}
function useMove(S,L,s,i,to,ghost){ // ghost: a last move by someone already knocked out
  const m=act(S,s), id=BY[m.id].m[i], mv=MOVES[id], o=1-s, f=act(S,o);
  if(m.hp<=0&&!ghost) return;
  if(m.st==='slumber'){ if(m.sl>0){ m.sl--; ev(S,L,'fail',`${nm(m)} is in a dogmatic slumber.`,{s}); m.protN=0; return; } m.st=null; ev(S,L,'cure',`${nm(m)} wakes from dogmatic slumber!`,{s}); }
  if(m.st==='aporia'&&rnd(S)<.2){ ev(S,L,'fail',`${nm(m)} is lost for words.`,{s}); m.protN=0; return; }
  if(m.halt){ m.halt=0; ev(S,L,'fail',`${nm(m)} halts.`,{s}); m.protN=0; return; }
  const rep=streak(m,mv), done=()=>{ m.same=rep; m.last=id; m.mask=(m.mask||0)|1<<i; };
  if(mv.u) m.used[id]=(m.used[id]||0)+1;
  ev(S,L,'use',`${nm(m)} uses ${callIt(m.id,id)}!`.replace("?!","?"),{s,mv:id});
  if(!mv.p&&facing(S,s,'eyes')){ hurt(S,L,s,m.max/10,`${nm(m)} is caught by the Eyes on the Street.`); if(m.hp<=0){ done(); return; } }
  if(mv.prot){ if(m.protN){ m.protN=0; ev(S,L,'fail','But nobody is fooled twice.',{s}); } else { m.prot=1; m.protN=1; m.row=0; ev(S,L,'guard',`${nm(m)} cannot be judged this turn.`,{s}); } done(); return; }
  m.protN=0;
  const targets=mv.p||mv.st||mv.phaze||mv.foe, D=mv.cond==='control'?null:abil(S,o);
  if(targets&&f.hp<=0){ ev(S,L,'fail','But nobody is there to argue with.',{s}); done(); return; }
  if(targets&&f.prot&&mv.cond!=='pierce'){ ev(S,L,'guard',`${nm(f)} is behind the veil.`,{s:o}); done(); return; }
  if(targets&&!mv.p&&D==='shameless'){ ev(S,L,'abil',`${nm(f)} is Shameless. It has no effect.`,{s:o}); done(); return; }
  if(targets&&abil(S,s)!=='determined'&&rnd(S)*100>=(mv.a||100)){ ev(S,L,'miss','The argument misses its mark.',{s:o}); if(mv.cond==='learn') boost(S,L,s,{atk:1}); done(); return; }
  if(mv.p&&D==='dream'&&rnd(S)<.15){ ev(S,L,'miss',`${nm(f)} was only a dream.`,{s:o}); done(); return; }
  if(mv.p&&D==='esse'&&f.unseen&&rnd(S)<.4){ ev(S,L,'miss',`Nobody was looking, so ${nm(f)} was not there.`,{s:o}); done(); return; }
  if(mv.p){ const paid=mv.cond==='mass'&&m.hp>m.max/4, dull=m.plug;
    let tot=0,e=1,load=null; const odds=dare(m,mv), twin=abil(S,s)==='arrows'; let bet=mv.cond==='wager'&&rnd(S)<.5?2:1; if(bet>1) ev(S,L,'note','The coin lands his way. Double!',{s}); if(odds){ if(rnd(S)<odds){ bet=2; ev(S,L,'note','The threat goes off. Double!',{s}); } bet/=1+odds; } if(twin) bet/=1.2; const steal=mv.cond==='steal'&&['atk','def','spe'].find(k=>f.b[k]>0);
    if(steal){ f.b[steal]--; ev(S,L,'down',`${nm(m)} expropriates a boost!`,{s:o}); boost(S,L,s,{[steal]:1}); }
    for(let h=0;h<(mv.hits||1)&&f.hp>0;h++){
      const det=abil(S,s)==='determined', best=D==='best', crit=rnd(S)<.05&&!best, r=damage(S,s,mv,det?1:best?.88:.88+rnd(S)*.12,crit); e=r.e;
      let d=Math.max(1,Math.round(r.x*bet*(mv.fade?.5**h:1)));
      if(D==='half'&&f.hp>f.max/4) d=Math.min(d,Math.max(1,Math.floor(f.hp/2)));
      if(D==='commons'){ const q=fittest(S,o); if(q){ load=q; q.hp-=Math.min(q.hp-1,Math.round(d/4)); } }
      if(d>=f.hp&&D==='cogito'&&!f.cog&&f.hp>1){ f.cog=1; d=f.hp-1; f.hp=1; tot+=d; ev(S,L,'hit',null,{s:o,d,e}); ev(S,L,'abil',`${nm(f)} thinks, therefore he still is!`,{s:o}); break; }
      d=Math.min(d,f.hp); f.hp-=d; tot+=d; ev(S,L,'hit',crit?'A devastating point!':null,{s:o,d,e,crit});
    }
    if(twin&&f.hp>0){ const d=Math.min(f.hp,Math.max(1,Math.round(tot*.2))); f.hp-=d; tot+=d; ev(S,L,'hit','The second arrow lands.',{s:o,d,e}); }
    f.blows=(f.blows||0)+1; if(D==='endure') f.end=Math.min(4,(f.end||0)+1);
    if(mv.cond==='confess'&&m.st){ m.st=null; ev(S,L,'cure',`${nm(m)} confesses, and is cured.`,{s}); }
    if(mv.cond==='accumulate') m.acc=(m.acc||0)+1;
    if(mv.cond==='echo'&&!S.sides[o].ecN){ S.sides[o].ec=tot; S.sides[o].ecN=2; }
    if(load) ev(S,L,'note',`${nm(load)} carries part of the load.`,{s:o});
    f.tookHit=1; f.veil=0; f.ad=mv.t; if(dull) m.plug=0;
    if(e>1.01) ev(S,L,'note',"It's super effective!",{s:o}); else if(e<.99) ev(S,L,'note',"It's not very persuasive...",{s:o});
    m.row=(m.row||0)+1;
    if(f.hp<=0){ m.kills=(m.kills||0)+1; faint(S,L,o); if(abil(S,s)==='creative'){ ev(S,L,'abil',`${nm(m)}: Creative Destruction.`,{s}); boost(S,L,s,{atk:1,spe:1}); } }
    else {
      if(D==='grace'&&!f.cog&&f.hp<f.max*.35){ f.cog=1; f.st=null; ev(S,L,'abil',`${nm(f)} is touched by Grace.`,{s:o}); heal(S,L,o,f.max*.25,`${nm(f)} recovers.`); }
      if(D==='spirits'&&!f.cog&&f.hp<f.max/2){ f.cog=1; ev(S,L,'abil',`${nm(f)} is seized by Animal Spirits!`,{s:o}); boost(S,L,o,{atk:1,spe:1}); }
      if(D==='turning'&&!f.cog&&f.hp<f.max/2){ f.cog=1; ev(S,L,'abil',`${nm(f)}: the Turning Point.`,{s:o}); hurt(S,L,s,tot,`${nm(m)} gets it straight back.`); }
      if(e>1.01&&D==='stronger'){ ev(S,L,'abil',`${nm(f)}: what does not kill him...`,{s:o}); boost(S,L,o,{atk:1,spe:1}); }
      if(D==='gadfly'&&!m.st&&rnd(S)<.25){ ev(S,L,'abil',`${nm(f)} is a Gadfly.`,{s:o}); inflict(S,L,s,'aporia'); }
      if(mv.cond==='taunt'&&D!=='occasion'&&D!=='silence'&&!f.taunt){ f.taunt=2; ev(S,L,'down',`${nm(f)} is provoked!`,{s:o}); }
      if(mv.cond==='forbid'&&f.last&&D!=='occasion'&&D!=='silence'){ f.dis=f.last; f.disN=2; ev(S,L,'down',`${callIt(f.id,f.last)} is ruled out for a turn.`,{s:o}); }
      if(mv.cond==='watch'&&D!=='occasion'&&D!=='silence'){ f.held=2; ev(S,L,'down',`${nm(f)} is being watched, and cannot leave.`,{s:o}); }
      if(mv.cond==='plug'&&D!=='occasion'&&D!=='silence'){ f.plug=1; ev(S,L,'down',`${nm(f)} is plugged in, and thinks it is winning.`,{s:o}); }
      if(mv.cond==='focus'&&D!=='occasion'&&D!=='silence'&&!f.lit){ f.lit=1; ev(S,L,'down',`${nm(f)} is in sharp focus.`,{s:o}); }
      if(mv.cond==='hush'&&D!=='occasion'&&D!=='silence'){ f.hush=2; ev(S,L,'down',`${nm(f)}'s ability falls out of tune.`,{s:o}); }
      if(mv.cond==='conic'&&D!=='occasion'&&D!=='silence'){ boost(S,L,o,{[['def','spe','atk'][(m.cone||0)%3]]:-1},true); m.cone=(m.cone||0)+1; }
      if(mv.cond==='zerosum'&&D!=='occasion'&&D!=='silence'&&rnd(S)<.4){ const k=['atk','def','spe'][Math.floor(rnd(S)*3)], b=f.b[k]; boost(S,L,o,{[k]:-1},true); if(f.b[k]<b) boost(S,L,s,{[k]:1}); }
      if(mv.halt&&D!=='occasion'&&D!=='silence'&&rnd(S)*100<mv.halt) f.halt=1;
      if(mv.cond==='swap'&&D!=='occasion'&&D!=='silence'&&['atk','def','spe'].some(k=>f.b[k]!==m.b[k])&&!(['tradition','defiant','rebuttal'].includes(D)&&['atk','def','spe'].some(k=>m.b[k]<f.b[k]))){ const t=f.b; f.b=m.b; m.b=t; ev(S,L,'note',`${nm(m)} and ${nm(f)} trade stat changes. Who is playing with whom?`,{s}); }
      if(mv.cond==='reset'&&Object.values(f.b).some(v=>v>0)){ for(const k in f.b) f.b[k]=Math.min(0,f.b[k]); ev(S,L,'down',`${nm(f)}'s boosts are declared incoherent.`,{s:o}); }
    }
    if(mv.cond==='console'&&m.hp<m.max/2) heal(S,L,s,tot*.4,`${nm(m)} is consoled.`);
    if(paid) hurt(S,L,s,m.max*.08,`${nm(m)} turns some of himself into energy.`);
    if(mv.drain) heal(S,L,s,tot*mv.drain,`${nm(m)} draws strength.`);
    if(abil(S,s)==='monopsony') heal(S,L,s,tot*.17,`${nm(m)} extracts a surplus.`);
    if(D==='thirdlaw') hurt(S,L,s,tot*.15,'Equal and opposite reaction!');
    if(D==='harm') hurt(S,L,s,m.max*.08,`${nm(m)} violates the Harm Principle.`);
    if(mv.recoil) hurt(S,L,s,tot*mv.recoil,`${nm(m)} is hurt by the recoil.`);
  }
  if(m.hp>0){
    if(!mv.p){ m.row=0; if(abil(S,s)==='sitting') boost(S,L,s,{def:1}); if(abil(S,s)==='leisure') heal(S,L,s,m.max*.18,`${nm(m)} enjoys some leisure.`); }
    if(mv.self&&(!mv.sch||rnd(S)*100<mv.sch*(abil(S,s)==='double'?2:1))) boost(S,L,s,mv.self);
    if(mv.heal) heal(S,L,s,m.max*mv.heal,`${nm(m)} recovers composure.`);
    if((mv.cure||mv.cond==='cure')&&m.st){ m.st=null; ev(S,L,'cure',`${nm(m)} clears his mind.`,{s}); }
    if(mv.cond==='castoff'&&(m.st||Object.values(m.b).some(v=>v<0))){ m.st=null; for(const k in m.b) m.b[k]=Math.max(0,m.b[k]); ev(S,L,'cure',`${nm(m)} lets go of body and mind.`,{s}); }
    if(mv.cond==='program') m.ahead=2;
    if(mv.cond==='tome'){ m.dis=id; m.disN=2; }
    if(mv.cond==='stimulus'){ const q=S.sides[s].mons.filter((x,j)=>j!==S.sides[s].a&&x.hp>0&&x.hp<x.max).sort((x,y)=>x.hp/x.max-y.hp/y.max)[0]; if(q){ q.hp=Math.min(q.max,q.hp+Math.round(q.max*.1)); ev(S,L,'heal',`${nm(q)} is stimulated from the bench.`,{s,bench:1}); } }
    if(mv.cond==='garden'){ const q=bench(S,s).map(j=>S.sides[s].mons[j]).filter(x=>x.hp<x.max); if(q.length){ q.forEach(x=>x.hp=Math.min(x.max,x.hp+Math.round(x.max*.06))); ev(S,L,'heal','His friends rest in the Garden.',{s,bench:1}); } }
    if(mv.cond==='medic'&&S.sides[s].mons.some(x=>x.st&&x.hp>0)){ S.sides[s].mons.forEach(x=>x.st=null); ev(S,L,'cure',`${nm(m)} treats the whole team.`,{s}); }
    if(mv.cond==='dispel'&&(S.field||S.sides[0].hz||S.sides[1].hz)){ S.field=null; S.fieldN=0; S.sides[0].hz=S.sides[1].hz=0; ev(S,L,'field','The illusion lifts. The field and both sides are clear.',{s}); }
    if(mv.fld){ S.field=mv.fld; S.fieldN=5; ev(S,L,'field',`The ${FIELDS[mv.fld].n} dawns. ${FIELDS[mv.fld].b.join(' and ')} moves hit 25% harder.`,{s}); }
    if(mv.hz){ if(S.sides[o].hz) ev(S,L,'fail',`A ${S.sides[o].hzn} is already in the way.`,{s}); else { S.sides[o].hz=1; S.sides[o].hzn=runaway(m.id); ev(S,L,'hz',`A runaway ${runaway(m.id)} now crosses the other side.`,{s:o}); } }
    if(mv.clr&&S.sides[s].hz){ S.sides[s].hz=0; ev(S,L,'hz',`The runaway ${S.sides[s].hzn||'trolley'} is stopped.`,{s}); }
  }
  if(f.hp>0&&!(mv.p&&(D==='occasion'||D==='silence'))&&(mv.foe||mv.st)&&rnd(S)*100<(mv.ch||100)*(abil(S,s)==='double'?2:1)){ if(mv.foe) boost(S,L,o,mv.foe,true); if(mv.st) inflict(S,L,o,mv.st,!mv.p); }
  done();
  if(mv.phaze&&f.hp>0){ const c=bench(S,o); if(c.length){ leave(S,L,o,c[Math.floor(rnd(S)*c.length)]); return 'phazed'; } ev(S,L,'fail','But there is nowhere to send them.',{s}); }
  if(mv.piv&&m.hp>0&&to!=null&&S.sides[s].mons[to]&&S.sides[s].mons[to].hp>0&&to!==S.sides[s].a) leave(S,L,s,to);
}
const bench=(S,s)=>S.sides[s].mons.map((m,i)=>i).filter(i=>i!==S.sides[s].a&&S.sides[s].mons[i].hp>0);
// Legal actions: {k:'m',i,to?} or {k:'s',to}
function legal(S,s){
  if(S.phase==='over') return [];
  const B=bench(S,s);
  if(S.phase==='replace') return S.need[s]?B.map(to=>({k:'s',to})):[];
  const m=act(S,s), out=[];
  BY[m.id].m.forEach((id,i)=>{ const mv=MOVES[id]; if(mv.u&&(m.used[id]||0)>=mv.u||m.disN&&m.dis===id||m.taunt&&!mv.p) return;
    if(mv.piv&&B.length) B.forEach(to=>out.push({k:'m',i,to})); else out.push({k:'m',i}); });
  if(m.gap&&facing(S,s,'incomplete')){ const k=out.filter(a=>a.i!==m.gap-1); if(k.length) out.splice(0,out.length,...k); }
  if(m.last&&abil(S,s)==='commit'){ const k=out.filter(a=>BY[m.id].m[a.i]===m.last); if(k.length) out.splice(0,out.length,...k); }
  if(!m.held||!out.length||act(S,1-s).hp<=0) B.forEach(to=>out.push({k:'s',to})); return out;
}
function over(S,L){
  const al=S.sides.map(d=>d.mons.some(m=>m.hp>0)); if(al[0]&&al[1]) return false;
  S.phase='over'; S.winner=al[0]?0:al[1]?1:-1; ev(S,L,'over',S.winner<0?'Both sides are speechless. A draw!':'The debate is over.'); return true;
}
function settle(S,L){ if(over(S,L)) return; S.need=[0,1].map(s=>act(S,s).hp<=0); S.phase=S.need[0]||S.need[1]?'replace':'choose'; }
function step(S,A,log=true){
  const L=log?[]:null;
  if(S.phase==='replace'){ const n=S.need.slice(); for(const s of [0,1]) if(n[s]) leave(S,L,s,A[s].to); for(const s of [0,1]){ const D=S.sides[s]; if(n[s]&&D.hill!=null){ const q=D.mons[D.hill]; D.hill=null; q.hp=Math.round(q.max*.25); ev(S,L,'heal',`${nm(q)} starts back up the hill.`,{s,bench:1}); } } settle(S,L); return L||[]; }
  for(const s of [0,1]){ const m=act(S,s), f=act(S,1-s).id; m.tookHit=0; m.came=0; if(!(m.seen||'').includes('|'+f+'|')) m.seen=(m.seen||'')+'|'+f+'|'; }
  const mvOf=s=>MOVES[BY[act(S,s).id].m[A[s].i]], pr=s=>A[s].k==='s'?9:(mvOf(s).pri||0)+(act(S,s).ahead&&mvOf(s).cond!=='program'?1:0), p=[pr(0),pr(1)], v=[quick(S,0),quick(S,1)];
  const first=p[0]!==p[1]?(p[0]>p[1]?0:1):v[0]!==v[1]?(v[0]>v[1]?0:1):rnd(S)<.5?0:1, phz=[0,0];
  S.quiet=[0,1].map(s=>A[s].k==='s'||!mvOf(s).p);
  const ch=[0,1].find(s=>A[s].k==='m'&&A[1-s].k==='s'&&MOVES[BY[act(S,s).id].m[A[s].i]].cond==='pursuit');
  if(ch!==undefined){ S.chase=1; useMove(S,L,ch,A[ch].i); S.chase=0; }
  for(const s of [first,1-first]){
    if(act(S,s).hp<=0&&!phz[s]&&s!==ch&&A[s].k==='m'&&abil(S,s)==='lastword'){ ev(S,L,'abil',`${nm(act(S,s))} mutters: and yet it moves.`,{s}); useMove(S,L,s,A[s].i,null,true); }
    if(act(S,s).hp<=0||phz[s]||s===ch) continue;
    if(A[s].k==='s') leave(S,L,s,A[s].to); else if(useMove(S,L,s,A[s].i,A[s].to)==='phazed') phz[1-s]=1;
  }
  S.quiet=null;
  for(const s of [first,1-first]){ const m=act(S,s), D=S.sides[s]; m.prot=0; m.unseen=!m.came&&!m.tookHit&&abil(S,s)==='esse'?1:0; if(m.held) m.held--; if(m.ahead) m.ahead--; if(!m.came) m.stay=(m.stay||0)+1; m.came=0; m.halt=0; if(m.disN) m.disN--; if(m.taunt) m.taunt--; if(m.hush) m.hush--;
    if(D.ecN&&--D.ecN===0) hurt(S,L,s,D.ec,`The harmony was pre-established. ${nm(m)} is hit again!`); if(m.hp<=0) continue; const a=abil(S,s);
    if(m.st==='angst') hurt(S,L,s,m.max/12,`${nm(m)} is worn down by Angst.`);
    if(m.hp>0&&m.st&&abil(S,1-s)==='pessimism'&&act(S,1-s).hp>0) hurt(S,L,s,m.max/12,`${nm(m)} sinks into Pessimism.`);
    if(m.hp>0&&a==='hand') heal(S,L,s,m.max/16,`${nm(m)} is helped by an Invisible Hand.`);
    if(m.hp>0&&a==='steady') for(const k in m.b) if(m.b[k]<0) m.b[k]++;
    if(m.hp>0&&a==='wheel'&&Object.values(m.b).some(v=>v<0)){ ev(S,L,'abil',`${nm(m)}: ${ABILITIES.wheel[0]}.`,{s}); for(const k in m.b) if(m.b[k]<0){ const v=-m.b[k]; m.b[k]=0; boost(S,L,s,{[k]:v}); } }
    if(m.hp>0&&m.stay&&facing(S,s,'rent')) hurt(S,L,s,m.max*Math.min(4,m.stay)/32,`${nm(m)} pays rent on this ground.`);
    if(m.hp>0&&a==='canon') heal(S,L,s,m.max*.05,`${nm(m)} takes his own medicine.`);
    if(m.hp>0&&a==='ataraxia'&&!m.tookHit) heal(S,L,s,m.max*.1,`${nm(m)} enjoys the absence of pain.`);
    if(m.hp>0&&a==='viriditas'){ const q=D.mons.filter(x=>x.hp>0&&x.hp<x.max); if(q.length){ q.forEach(x=>x.hp=Math.min(x.max,x.hp+Math.round(x.max*.02))); ev(S,L,'heal','The greening power of Viriditas.',{s,bench:1}); } }
    if(m.hp>0&&a==='worstoff'){ const q=D.mons.filter(x=>x.hp>0).sort((x,y)=>x.hp/x.max-y.hp/y.max)[0]; if(q===m) heal(S,L,s,m.max*.06,`${nm(m)}, now the worst off, recovers.`); else if(q.hp<q.max){ q.hp=Math.min(q.max,q.hp+Math.round(q.max*.06)); ev(S,L,'heal',`${nm(q)}, the worst off, recovers.`,{s,bench:1}); } }
    if(m.hp>0&&abil(S,1-s)==='trap'&&act(S,1-s).hp>0) hurt(S,L,s,m.max/24,`${nm(m)} goes hungry.`);
    if(m.hp>0&&a==='canon'&&m.st){ m.st=null; ev(S,L,'cure',`${nm(m)} prescribes himself a cure.`,{s}); }
    if(m.hp>0&&S.turn>=RESTLESS) hurt(S,L,s,m.max*(S.turn-RESTLESS+1)/16,`The audience is restless! ${nm(m)} is heckled.`);
  }
  if(S.field&&--S.fieldN<=0){ const n=FIELDS[S.field].n; S.field=null; ev(S,L,'field',`The ${n} ends.`); }
  S.turn++; settle(S,L); return L||[];
}
