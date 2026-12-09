const $=id=>document.getElementById(id), W=820,H=500,R=26, EPSS=['ε','eps','λ','lambda'];
const PRESETS={
"DFA – string berakhiran ab":`states: q0,q1,q2
alphabet: a,b
start: q0
final: q2
transitions:
q0,a -> q1
q0,b -> q0
q1,a -> q1
q1,b -> q2
q2,a -> q1
q2,b -> q0`,
"NFA – mengandung substring aba":`states: q0,q1,q2,q3
alphabet: a,b
start: q0
final: q3
transitions:
q0,a -> q0,q1
q0,b -> q0
q1,b -> q2
q2,a -> q3
q3,a -> q3
q3,b -> q3`,
"NFA-ε – a* diikuti b*":`states: s0,s1,s2
alphabet: a,b
start: s0
final: s2
transitions:
s0,a -> s0
s0,ε -> s1
s1,b -> s1
s1,ε -> s2`,
"DFA – jumlah a genap":`states: even,odd
alphabet: a,b
start: even
final: even
transitions:
even,a -> odd
even,b -> even
odd,a -> even
odd,b -> odd`};
let M=null,pos={},hist=[],input='',drag=null;

for(const k in PRESETS)$('preset').add(new Option(k,k));
const F={states:'fStates',alphabet:'fAlpha',input:'fAlpha',start:'fStart',initial:'fStart',final:'fFinal',accept:'fFinal'};
function fill(txt){
  ['fStates','fAlpha','fStart','fFinal','fTrans'].forEach(i=>$(i).value='');
  const tr=[];
  for(const l of txt.split('\n')){
    const t=l.trim();if(!t||/^transitions\s*:?$/i.test(t))continue;
    if(/->/.test(t)){tr.push(t);continue}
    const k=t.match(/^(\w+)\s*:\s*(.*)$/);
    if(k&&F[k[1].toLowerCase()])$(F[k[1].toLowerCase()]).value=k[2];
  }
  $('fTrans').value=tr.join('\n');
}
const compose=()=>`states: ${$('fStates').value}\nalphabet: ${$('fAlpha').value}\nstart: ${$('fStart').value}\nfinal: ${$('fFinal').value}\ntransitions:\n${$('fTrans').value}`;
$('preset').onchange=()=>{fill(PRESETS[$('preset').value]);load()};
$('clear').onclick=()=>{fill('');$('preset').selectedIndex=-1;$('err').textContent='';M=null;$('svg').innerHTML='';$('status').textContent='Siap';$('status').className='chip';$('tape').innerHTML='';$('log').innerHTML='';$('fStates').focus()};
let tmr;['fStates','fAlpha','fStart','fFinal','fTrans'].forEach(i=>$(i).addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(load,350)}));

function parse(txt){
  const m={states:[],alpha:[],start:'',final:[],tr:[]},er=[];
  const list=s=>s.replace(/[{}]/g,'').split(/[,\s]+/).filter(Boolean).map(x=>EPSS.includes(x)?'ε':x);
  for(const raw of txt.split('\n')){
    const l=raw.replace(/#.*/,'').trim();
    if(!l||/^transitions?\s*:?$/i.test(l))continue;
    const a=l.match(/^(.+?)\s*(?:->|=>|→)\s*(.+)$/);
    if(a){const L=list(a[1]);if(L.length!==2)er.push('Transisi tidak valid: '+l);else m.tr.push([L[0],L[1],list(a[2])]);continue}
    const k=l.match(/^(\w+)\s*:\s*(.*)$/);
    if(!k){er.push('Baris tidak dikenali: '+l);continue}
    const key=k[1].toLowerCase(),v=list(k[2]);
    if(key==='states')m.states=v;
    else if(key==='alphabet'||key==='input')m.alpha=v;
    else if(key==='start'||key==='initial')m.start=v[0]||'';
    else if(key==='final'||key==='accept')m.final=v;
    else if(key!=='transitions')er.push('Kunci tidak dikenal: '+key);
  }
  if(!m.states.length)er.push('states: belum diisi.');
  if(!m.alpha.length)m.alpha=[...new Set(m.tr.map(t=>t[1]).filter(s=>s!=='ε'))];
  if(!m.states.includes(m.start))er.push('State awal "'+m.start+'" tidak ada di himpunan states.');
  m.final.forEach(f=>{if(!m.states.includes(f))er.push('State akhir "'+f+'" tidak ada di states.')});
  m.d={};m.e={};let nd=false;
  for(const [p,s,to] of m.tr){
    if(!m.states.includes(p))er.push('State "'+p+'" tidak dikenal.');
    if(s!=='ε'&&!m.alpha.includes(s))er.push('Simbol "'+s+'" tidak ada di alphabet.');
    if(s==='ε')nd=true;
    const key=p+'\t'+s;(m.d[key]=m.d[key]||new Set());
    for(const q of to){
      if(!m.states.includes(q))er.push('State "'+q+'" tidak dikenal.');
      m.d[key].add(q);const ek=p+'\t'+q;(m.e[ek]=m.e[ek]||new Set()).add(s);
    }
    if(m.d[key].size>1)nd=true;
  }
  m.nfa=nd;
  return {m,er:[...new Set(er)]};
}

function layout(){
  const n=M.states.length,r=n===1?0:Math.min(190,60+n*30);
  pos={};
  M.states.forEach((s,i)=>{const t=Math.PI+i*2*Math.PI/n;pos[s]={x:W/2+r*1.25*Math.cos(t),y:H/2+r*.85*Math.sin(t)}});
}
function load(){
  const {m,er}=parse(compose());
  $('err').textContent=er.join('\n');
  if(er.length)return;
  M=m;layout();init();
}
function init(){
  if(!M)return;
  input=$('str').value.trim();
  hist=[{set:clo(new Set([M.start])),used:new Set(),sym:null}];
  draw();
}
function clo(S){
  const r=new Set(S),st=[...S];
  while(st.length){const p=st.pop();for(const q of M.d[p+'\tε']||[])if(!r.has(q)){r.add(q);st.push(q)}}
  return r;
}
const cur=()=>hist[hist.length-1].set;
function fwd(){
  if(!M)return false;
  const i=hist.length-1;
  if(i>=input.length||!cur().size)return false;
  const c=input[i],next=new Set(),used=new Set();
  for(const p of cur())for(const q of M.d[p+'\t'+c]||[]){next.add(q);used.add(p+'\t'+q)}
  hist.push({set:clo(next),used,sym:c});
  return true;
}
function state(){
  const i=hist.length-1,end=i>=input.length||!cur().size;
  const ok=end&&i===input.length&&[...cur()].some(s=>M.final.includes(s));
  return {i,end,ok};
}
$('bStart').onclick=init;
$('bFwd').onclick=()=>{fwd();draw()};
$('bBack').onclick=()=>{if(hist.length>1)hist.pop();draw()};
$('bRun').onclick=()=>{while(fwd());draw()};
$('str').oninput=init;
$('apply').onclick=load;

function edgeGeom(a,b){
  const A=pos[a],B=pos[b];
  if(a===b){
    let th=Math.atan2(A.y-H/2,A.x-W/2);if(M.states.length===1)th=-Math.PI/2;
    const P=(d,t)=>[A.x+d*Math.cos(t),A.y+d*Math.sin(t)],p1=P(R,th-.55),p2=P(R+4,th+.55),c1=P(R+62,th-.4),c2=P(R+62,th+.4),l=P(R+52,th);
    return {d:`M${p1} C${c1} ${c2} ${p2}`,l};
  }
  const dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
  const rev=M.e[b+'\t'+a]?1:0,off=rev?56:0;
  const c={x:(A.x+B.x)/2+nx*off,y:(A.y+B.y)/2+ny*off};
  const u=(P,Q,d)=>{const L=Math.hypot(Q.x-P.x,Q.y-P.y);return [P.x+(Q.x-P.x)/L*d,P.y+(Q.y-P.y)/L*d]};
  const s=u(A,c,R),e=u(B,c,R+4);
  const lx=.25*s[0]+.5*c.x+.25*e[0],ly=.25*s[1]+.5*c.y+.25*e[1],k=rev?0:13;
  return {d:`M${s} Q${c.x},${c.y} ${e}`,l:[lx+nx*k,ly+ny*k]};
}

function draw(){
  if(!M)return;
  const {i,end,ok}=state(),last=hist[hist.length-1];
  let s=`<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`;
  const st=pos[M.start];
  s+=`<path class="start" d="M${st.x-R-46},${st.y} L${st.x-R-3},${st.y}" marker-end="url(#ar)"/>`;
  for(const k in M.e){
    const [a,b]=k.split('\t'),g=edgeGeom(a,b),hot=last.used.has(k);
    s+=`<path class="edge${hot?' hot':''}" d="${g.d}" marker-end="url(#ar)"/><text class="lbl" x="${g.l[0]}" y="${g.l[1]}">${[...M.e[k]].join(',')}</text>`;
  }
  for(const q of M.states){
    const p=pos[q],on=cur().has(q);
    s+=`<g class="node${on?' on':''}" data-s="${q}"><circle class="o" cx="${p.x}" cy="${p.y}" r="${R}"/>${M.final.includes(q)?`<circle class="in" cx="${p.x}" cy="${p.y}" r="${R-5}"/>`:''}<text x="${p.x}" y="${p.y}">${q}</text></g>`;
  }
  const sv=$('svg');sv.innerHTML=s;sv.setAttribute('class',end?(ok?'acc':'rej'):'');
  $('type').textContent=M.nfa?'NFA':'DFA';
  const stt=$('status');
  stt.className='chip '+(end?(ok?'acc':'rej'):(i?'run':''));
  stt.textContent=end?(ok?'ACCEPTED':'REJECTED'):(i?'Berjalan':'Siap');
  $('tape').innerHTML=[...input].map((c,j)=>`<div class="cell${j<i?' done':j===i&&!end?' next':''}">${c}</div>`).join('')||'<span class="hint">String kosong (ε)</span>';
  $('log').innerHTML=hist.map((h,j)=>{
    const set='{'+[...h.set].join(', ')+'}';
    return `<li class="${j===hist.length-1?'cur':''}">${j?`Baca <b>${h.sym}</b> &rarr; `:'Awal &rarr; '}${set}${!h.set.size?' (tidak ada jalur)':''}</li>`;
  }).join('')+(end&&i<input.length&&!cur().size?`<li>Berhenti: tidak ada transisi untuk simbol "${input[i]}".</li>`:'');
  $('bBack').disabled=hist.length<2;
  $('bFwd').disabled=end;$('bRun').disabled=end;
}

/* seret node */
const sv=$('svg');
const pt=e=>{const p=sv.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(sv.getScreenCTM().inverse())};
sv.addEventListener('pointerdown',e=>{const g=e.target.closest('.node');if(g){drag=g.dataset.s;sv.setPointerCapture(e.pointerId)}});
sv.addEventListener('pointermove',e=>{if(!drag)return;const p=pt(e);pos[drag]={x:Math.max(R+4,Math.min(W-R-4,p.x)),y:Math.max(R+4,Math.min(H-R-4,p.y))};draw()});
window.addEventListener('pointerup',()=>drag=null);

fill(PRESETS[$('preset').value]);
load();
