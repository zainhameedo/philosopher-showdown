// Connection to the online game server. Reconnects by itself; ui.js decides what to show.
const NET=(()=>{
  const cfg=window.SHOWDOWN||{}, at=cfg.server==='same'?location.origin.replace(/^http/,'ws')+'/ws':cfg.server;
  let ws=null, q=[], tries=0, want=false, timer=0, heard=0; const N={on:null,ok:!!at,up:false,sess:null};
  const keep=()=>{ try{ N.sess?sessionStorage.setItem('showdown-net',JSON.stringify(N.sess)):sessionStorage.removeItem('showdown-net'); }catch{} };
  try{ N.sess=JSON.parse(sessionStorage.getItem('showdown-net')); }catch{}
  function dial(){ clearTimeout(timer); if(ws&&ws.readyState<2) return; const w=ws=new WebSocket(at);
    w.onopen=()=>{ tries=0; heard=Date.now(); N.up=true; if(N.sess) w.send(JSON.stringify({t:'resume',...N.sess})); q.splice(0).forEach(m=>w.send(m)); N.on?.({t:'up'}); };
    w.onmessage=e=>{ heard=Date.now(); let d; try{ d=JSON.parse(e.data); }catch{ return; } if(d.key){ N.sess={code:d.code,key:d.key}; keep(); } if(d.t==='lost'||d.t==='moved'){ N.sess=null; keep(); } N.on?.(d); };
    w.onclose=()=>{ if(ws!==w) return; ws=null; const was=N.up; N.up=false; if(!want) return; tries++; if(was||tries===2) N.on?.({t:'down'}); timer=setTimeout(dial,Math.min(8000,500*2**Math.min(tries,5))); }; }
  N.start=()=>{ if(!N.ok) return; want=true; dial(); };
  N.send=d=>{ N.start(); const m=JSON.stringify(d); if(ws?.readyState===1) ws.send(m); else if(d.t!=='list'&&d.t!=='act') q.push(m); };
  N.forget=()=>{ N.sess=null; keep(); };
  N.stop=()=>{ want=false; q=[]; clearTimeout(timer); const w=ws; ws=null; N.up=false; w?.close(); };
  // Phones can drop a connection without saying so. Ask regularly, and redial if nothing comes back.
  setInterval(()=>{ if(ws?.readyState!==1) return; if(Date.now()-heard>75e3){ const w=ws; ws=null; N.up=false; w.onclose=null; w.close(); N.on?.({t:'down'}); if(want) dial(); } else ws.send('{"t":"ping"}'); },25e3);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&want&&!ws) dial(); }); addEventListener('online',()=>{ if(want&&!ws) dial(); });
  return N; })();
