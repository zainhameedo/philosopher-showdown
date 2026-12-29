// AI: simulate every pairing of (my action, their action), then weigh average and worst case.
const LEVELS={easy:{n:'Undergraduate',noise:.55,k:1},mid:{n:'Postdoc',noise:.12,k:1},hard:{n:'Tenured',noise:0,k:1,deep:5}};
function clone(S){ return {...S,need:S.need.slice(),sides:S.sides.map(d=>({...d,mons:d.mons.map(m=>({...m,b:{...m.b},used:{...m.used}}))}))}; }
function score(S,s){
  if(S.phase==='over') return S.winner===s?10:S.winner<0?0:-10;
  const f=x=>{ const d=S.sides[x]; let v=-.16*d.hz*Math.min(2,bench(S,x).length)-(d.ecN&&act(S,x).hp>0?Math.min(act(S,x).hp,d.ec)/act(S,x).max:0);
    if(S.field) v+=.02*S.fieldN*d.mons.filter(m=>m.hp>0&&BY[m.id].t.some(t=>FIELDS[S.field].b.includes(t))).length;
    d.mons.forEach((m,i)=>{ if(m.hp<=0) return; v+=.45+m.hp/m.max; if(m.st) v-=m.st==='slumber'?.3:.2; if(i===d.a) v+=.13*m.b.atk+.1*m.b.def+.08*m.b.spe; }); return v; };
  // matchup of the two on the floor
  let mu=0; if(act(S,0).hp>0&&act(S,1).hp>0){ const b=x=>Math.max(...BY[act(S,x).id].m.map(q=>MOVES[q].p?damage(S,x,MOVES[q],.94,false).x*(MOVES[q].hits||1)*(MOVES[q].a||100)/100:0))/act(S,1-x).max; mu=.35*(Math.min(1,b(s))-Math.min(1,b(1-s)))+(quick(S,s)>quick(S,1-s)?.06:-.06); }
  return f(s)-f(1-s)+mu;
}
// Quick instinct used inside lookahead: strongest attack, or the bench thinker with the best matchup.
function instinct(S,s){
  const m=act(S,s), f=act(S,1-s);
  if(S.phase==='replace'){ if(!S.need[s]) return null; let b=-1,t=0; for(const i of bench(S,s)){ const x=S.sides[s].mons[i], e=Math.max(...BY[x.id].t.map(q=>eff(q,f.id)))/Math.max(...BY[f.id].t.map(q=>eff(q,x.id)))*(.4+x.hp/x.max); if(e>b){b=e;t=i;} } return {k:'s',to:t}; }
  let b=-1,r=null; BY[m.id].m.forEach((id,i)=>{ const q=MOVES[id]; if(!q.p||m.disN&&m.dis===id) return; const d=Math.min(f.hp,damage(S,s,q,.94,false).x*(q.hits||1))*(q.a||100)/100+(q.pri>0&&f.hp<f.max*.2?20:0); if(d>b){b=d;r={k:'m',i};} });
  return r||legal(S,s)[0];
}
function playout(S,s,n){ for(let t=0;t<n&&S.phase!=='over';t++) step(S,[instinct(S,0),instinct(S,1)],false); return score(S,s); }
function choose(S,s,level='hard',R=Math.random){
  const mine=legal(S,s), L=LEVELS[level]; if(mine.length<2) return mine[0];
  let theirs=legal(S,1-s); if(!theirs.length) theirs=[null];
  const run=(a,b)=>{ let t=0; for(let k=0;k<L.k;k++){ const C=clone(S); C.seed=(R()*2**32)|0; step(C,s?[b,a]:[a,b],false); t+=score(C,s); } return t/L.k; };
  const M=mine.map(a=>theirs.map(b=>run(a,b)));
  // opponent reply weights: how good each of their actions is on average against mine
  const col=theirs.map((_,j)=>-M.reduce((t,r)=>t+r[j],0)/M.length), top=Math.max(...col), w=col.map(c=>Math.exp((c-top)*5)), W=w.reduce((a,b)=>a+b);
  if(L.deep){ // play the most promising options out for several turns against the likeliest replies
    const val=M.map(r=>r.reduce((t,v,j)=>t+v*w[j],0)/W), mi=val.map((v,i)=>[v,i]).sort((x,y)=>y[0]-x[0]).slice(0,5), th=w.map((v,i)=>[v,i]).sort((x,y)=>y[0]-x[0]).slice(0,3), tw=th.reduce((t,x)=>t+x[0]+.15,0);
    let b=-1e9,pick=mi[0][1]; for(const [v,i] of mi){ let t=0; for(const [q,j] of th){ let u=0; for(let k=0;k<L.deep;k++){ const C=clone(S); C.seed=(R()*2**32)|0; step(C,s?[theirs[j],mine[i]]:[mine[i],theirs[j]],false); u+=playout(C,s,7); } t+=u/L.deep*(q+.15)/tw; } t+=.25*v; if(t>b){b=t;pick=i;} }
    return mine[pick];
  }
  let best=0,bv=-1e9; M.forEach((r,i)=>{ const avg=r.reduce((t,v,j)=>t+v*w[j],0)/W, v=.8*avg+.2*Math.min(...r)+(R()-.5)*(L.noise*2+.04); if(v>bv){bv=v;best=i;} });
  return mine[best];
}
