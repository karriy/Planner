const $=s=>document.querySelector(s),ls=(k,d)=>JSON.parse(localStorage.getItem(k))??d,put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let db=ls('db',{}),auth=ls('auth',null),srv=ls('srv',{url:'',key:''}),tab='Today',status='',pct='waking',weekMode='actual';
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),today=()=>iso(new Date()),add=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
let day=today();
const RANK=['Today','Soon','No consequence'],DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const all=t=>Object.values(db).filter(x=>x.t===t&&!x.del);
function save(o){o.id??=crypto.randomUUID();o.m=Date.now();o.dirty=1;db[o.id]=o;put('db',db);clearTimeout(save.h);save.h=setTimeout(sync,800);return o}
const cfg=()=>db.cfg||{id:'cfg',t:'cfg',wake:'07:00',sleep:'23:00',cats:'Essentials, Study, Personal, Sleep, Other'};
const cats=()=>cfg().cats.split(',').map(s=>s.trim()).filter(Boolean);
const rec=d=>db['day:'+d]||{id:'day:'+d,t:'day',d,miss:[],closed:false};
const min=s=>+s.slice(0,2)*60+ +s.slice(3),endMin=s=>min(s)||1440,dur=b=>endMin(b.e)-min(b.s),hrs=m=>+(m/60).toFixed(1)+'h';
const tasks=d=>all('task').filter(x=>x.d===d).sort((a,b)=>a.rank-b.rank);
const spans=(t,d)=>{const a=all(t).filter(x=>x.d===d);if(t==='block'){const w=new Date(d+'T12:00').getDay();for(const r of all('series'))if(d>=r.from&&d<=r.to&&r.days.includes(w)&&!(r.skips||[]).includes(d))a.push({id:r.id,ser:1,t:'block',d,title:r.title,s:r.s,e:r.e,cat:r.cat})}return a.sort((a,b)=>a.s.localeCompare(b.s))};
function move(k,d){if(k.d===d)return;if(k.d&&k.d<=today()&&k.rank==0&&!k.done){const r=rec(k.d);r.miss=[...new Set([...r.miss,k.id])];save(r)}k.d=d;k.moves=(k.moves||0)+(d||k.moves?1:0);save(k)}
function score(d){const now=tasks(d).filter(k=>k.rank==0),n=new Set([...now.map(k=>k.id),...rec(d).miss]).size,done=now.filter(k=>k.done).length;return{n,done,p:n?Math.round(done/n*100):0}}
const age=ts=>{const n=Math.floor((Date.now()-ts)/864e5);return new Date(ts).toLocaleDateString()+' · '+(n?n+'d old':'new today')};
const opt=(v,l,s)=>`<option value="${E(v)}"${v==s?' selected':''}>${E(l)}</option>`;
const btn=(a,id,l,c='')=>`<button type="button" class="${c}" data-a="${a}" data-id="${E(id)}">${l}</button>`;
const nav=()=>`<div class="r">${btn('prev','','‹')}<input type="date" data-c="day" value="${day}">${btn('next','','›')}</div>`;
function taskRow(k,closing){const sch=all('block').some(b=>b.d===k.d&&b.title===k.text);
return `<div class="r"><input type="checkbox" data-c="done" data-id="${k.id}" ${k.done?'checked':''}><span class="g ${k.done?'done':''}">${E(k.text)}<small>${age(k.born)}${k.moves?' · moved '+k.moves+'×':''}${sch?' · scheduled':k.d?' · not scheduled':''}</small></span>
<select data-c="rank" data-id="${k.id}">${RANK.map((r,i)=>opt(i,r,k.rank)).join('')}</select><input type="date" data-c="date" data-id="${k.id}" value="${k.d||''}">${closing&&!k.done?btn('tomorrow',k.id,'Tomorrow')+btn('back',k.id,'To list'):''}${btn('del',k.id,closing?'Drop':'✕')}</div>`}
const due=(h,d)=>h.freq==='week'||h.days.includes(new Date(d+'T12:00').getDay());
function habitRow(h){const id=`h:${h.id}:${day}`,c=db[id]?.n||0;let right,info='';
if(h.kind==='count')right=btn('minus',id,'−')+`<b>${c}/${h.goal}</b>`+btn('plus',id,'+');
else{right=`<input type="checkbox" data-c="check" data-id="${id}" ${done(h,day)?'checked':''}>`;
if(h.kind==='activity'){const sum=t=>spans(t,day).filter(b=>b.title.toLowerCase()===h.name.toLowerCase()).reduce((a,b)=>a+dur(b),0);info=`planned ${hrs(sum('block'))}, logged ${hrs(sum('log'))}`}}
if(h.freq==='week'){const s=add(day,-new Date(day+'T12:00').getDay());info+=` ${[0,1,2,3,4,5,6].filter(i=>done(h,add(s,i))).length}/${h.times} this week`}
return `<div class="r"><span class="g">${E(h.name)}<small>${info}</small></span>${right}</div>`}
function done(h,d){const c=db[`h:${h.id}:${d}`]?.n||0;if(h.kind==='count')return c>=h.goal;return c>0||(h.kind==='activity'&&spans('log',d).some(b=>b.title.toLowerCase()===h.name.toLowerCase()))}
const tl=(list)=>`<div class="col">${list.map(b=>`<div class="b ${b.spont?'x':''}" data-a="${b.ser?'ser':'delask'}" data-id="${b.id}" style="top:${min(b.s)/1.5}px;height:${Math.max(dur(b)/1.5,18)}px">${b.ser?'↻ ':''}${b.s} ${E(b.title)}</div>`).join('')}</div>`;
const V={
Today(){const s=score(day),k=tasks(day),old=all('task').filter(x=>x.d&&x.d<today()&&!x.done);
return `<h1>${day===today()?'Today':day}</h1>${nav()}<div class="big">${s.p}%</div><progress max="100" value="${s.p}"></progress><small>${s.done} of ${s.n} Today tasks done${rec(day).closed?' · day closed':''}</small>
${old.length?`<p>${btn('goto',old[0].d,'Unfinished tasks from '+old[0].d)}</p>`:''}
<h2>Tasks</h2>${k.map(x=>taskRow(x,1)).join('')||'<small>Nothing picked for this day. Add tasks in the Tasks tab.</small>'}
<h2>Time blocks</h2>${spans('block',day).map(b=>`<div class="r">${b.s}–${b.e} <span class="g">${E(b.title)}<small>${E(b.cat)}</small></span></div>`).join('')||'<small>Plan your day in the Plan tab.</small>'}
<h2>Habits</h2>${all('habit').filter(h=>due(h,day)).map(habitRow).join('')||'<small>No habits due.</small>'}
<p>${btn('close','',rec(day).closed?'Reopen day':'Close day','p')}</p>`},
Dump(){return `<h1>Mind dump</h1><form data-f="dump"><textarea name="text" rows="4" placeholder="One thought per line" required></textarea><button class="p">Save</button></form>
${all('thought').sort((a,b)=>b.born-a.born).map(x=>`<div class="r"><span class="g">${E(x.text)}<small>${age(x.born)}</small></span>${btn('totask',x.id,'Make task')}${btn('del',x.id,'✕')}</div>`).join('')}`},
Tasks(){const k=all('task').sort((a,b)=>(a.done-b.done)||(a.d||'').localeCompare(b.d||'')||a.rank-b.rank);
return `<h1>Tasks</h1><h2>From your dump</h2>${all('thought').map(x=>`<div class="r"><span class="g">${E(x.text)}<small>${age(x.born)}</small></span>${btn('totask',x.id,'Import')}</div>`).join('')||'<small>Nothing to import.</small>'}
<h2>To-do list</h2>${k.filter(x=>!x.done).map(x=>taskRow(x)).join('')}<h2>Done</h2>${k.filter(x=>x.done).slice(-20).map(x=>taskRow(x)).join('')}`},
Plan(){const names=[...tasks(day).map(k=>k.text),...all('habit').map(h=>h.name)];
return `<h1>Plan and actual</h1>${nav()}<form data-f="span"><input name="title" list="names" placeholder="Activity" required class="g"><datalist id="names">${names.map(n=>`<option value="${E(n)}">`).join('')}</datalist>
<input type="time" name="s" required><input type="time" name="e" required><select name="cat">${cats().map(c=>opt(c,c)).join('')}</select><label><input type="checkbox" name="spont"> Spontaneous</label>
<button class="p" name="to" value="block">Add to plan</button><button name="to" value="log">Log actual</button></form>
<div class="tl"><span></span><b>Plan</b><b>Actual</b><div class="hrs">${[...Array(24).keys()].map(h=>`<span style="top:${h*40}px">${String(h).padStart(2,'0')}:00</span>`).join('')}</div>${tl(spans('block',day))}${tl(spans('log',day))}</div><small>Midnight to midnight. Tap a block to delete it. Tap a ↻ block to skip that day or change the series.</small>
<h2>Repeat</h2><form data-f="series"><input name="title" placeholder="Repeating activity" required class="g"><label>From <input type="date" name="from" value="${day}" required></label><label>To <input type="date" name="to" required></label><input type="time" name="s" required><input type="time" name="e" required><select name="cat">${cats().map(c=>opt(c,c)).join('')}</select>
<div>${DOW.map((d,i)=>`<label><input type="checkbox" name="w${i}" ${i>0&&i<6?'checked':''}>${d}</label> `).join('')}</div><button class="p">Add repeating</button></form>`},
Habits(){return `<h1>Habits</h1><form data-f="habit"><input name="name" placeholder="Habit name" required><select name="kind">${opt('check','Check')}${opt('count','Counter')}${opt('activity','Activity')}</select>
<label>Counter goal <input type="number" name="goal" value="8" min="1" style="width:70px"></label><select name="freq">${opt('days','On chosen days')}${opt('week','Times per week')}</select><label>Times <input type="number" name="times" value="3" min="1" max="7" style="width:60px"></label>
<div>${DOW.map((d,i)=>`<label><input type="checkbox" name="d${i}" checked>${d}</label> `).join('')}</div><button class="p">Add habit</button></form>
${all('habit').map(h=>`<div class="r"><span class="g">${E(h.name)}<small>${h.kind}, ${h.freq==='week'?h.times+'× a week':h.days.map(i=>DOW[i]).join(' ')}</small></span>${btn('del',h.id,'✕')}</div>`).join('')}`},
Week(){const s=add(day,-new Date(day+'T12:00').getDay()),c=cfg(),waking=((min(c.sleep)-min(c.wake)+1440)%1440)*7,total=pct==='waking'?waking:10080,sum={};
for(let i=0;i<7;i++)for(const b of spans(weekMode==='actual'?'log':'block',add(s,i)))if(pct!=='waking'||b.cat!=='Sleep')sum[b.cat]=(sum[b.cat]||0)+dur(b);
const used=Object.values(sum).reduce((a,b)=>a+b,0),rows=[...Object.entries(sum).sort((a,b)=>b[1]-a[1]),['Untracked',Math.max(total-used,0)]];
return `<h1>Your ${pct==='waking'?'waking week':'168 hours'}</h1>${nav()}<small>Sunday ${s} to Saturday ${add(s,6)}</small><p>${btn('mode','',weekMode==='actual'?'Showing actual':'Showing plan')} ${btn('pct','',pct==='waking'?'Waking hours':'24 hours')}</p>
${rows.map(([n,m])=>`<div class="r"><span class="g">${E(n)}</span>${hrs(m)} · ${(m/total*100).toFixed(1)}%<progress max="${total}" value="${m}"></progress></div>`).join('')}`},
More(){const c=cfg();return `<h1>Settings</h1><form data-f="cfg"><label>Wake <input type="time" name="wake" value="${c.wake}"></label><label>Sleep <input type="time" name="sleep" value="${c.sleep}"></label><input class="g" name="cats" value="${E(c.cats)}"><button class="p">Save</button></form>
<h2>Sync</h2><small>${E(status)||(auth?'Signed in':'Not signed in. Data stays on this device.')}</small>${auth?btn('sync','','Sync now')+btn('out','','Sign out'):`<form data-f="login"><input name="url" placeholder="Supabase project URL" value="${E(srv.url)}" required class="g"><input name="key" placeholder="Publishable key" value="${E(srv.key)}" required class="g"><input type="email" name="email" placeholder="Email" required><input type="password" name="pw" placeholder="Password" required><button class="p">Sign in</button></form>`}
<h2>Backup</h2>${btn('export','','Export')} <label>Import <input type="file" accept=".json" data-c="import"></label>`}};
function render(){$('#v').innerHTML=V[tab]();$('#n').innerHTML=Object.keys(V).map(t=>btn('tab',t,t,t===tab?'on':'')).join('')}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const {a,id}=el.dataset,x=db[id];
if(a==='tab')tab=id;else if(a==='prev'||a==='next'){day=add(day,(a==='prev'?-1:1)*(tab==='Week'?7:1))}else if(a==='goto')day=id;
else if(a==='ser'){const q=db[id],c=prompt(q.title+' (repeating)\n1 = skip this day only\n2 = delete the whole series\n3 = change the time for the whole series');
if(c==='1'){q.skips=[...(q.skips||[]),day];save(q)}else if(c==='2'){q.del=1;save(q)}else if(c==='3'){const s=prompt('New start (HH:MM)',q.s),e=prompt('New end (HH:MM)',q.e);if(/^\d\d:\d\d$/.test(s)&&/^\d\d:\d\d$/.test(e)&&endMin(e)>min(s)){q.s=s;q.e=e;save(q)}else alert('Times must look like 09:30 and end after start.')}}
else if(a==='del'||a==='delask'){if(!confirm('Delete this?'))return;if(x.t==='task'&&x.d)move(x,'');x.del=1;save(x)}
else if(a==='totask'){x.del=1;save(x);save({t:'task',text:x.text,born:x.born,rank:1,d:'',done:false})}
else if(a==='tomorrow')move(x,add(x.d>today()?x.d:today(),1));else if(a==='back')move(x,'');
else if(a==='plus'||a==='minus')save({id,t:'mark',n:Math.max((x?.n||0)+(a==='plus'?1:-1),0)});
else if(a==='close'){const r=rec(day);if(!r.closed&&tasks(day).some(k=>!k.done))return alert('First finish, move or drop each unfinished task.');r.closed=!r.closed;save(r)}
else if(a==='mode')weekMode=weekMode==='actual'?'plan':'actual';else if(a==='pct')pct=pct==='waking'?'all':'waking';
else if(a==='sync')sync();else if(a==='out'){auth=null;put('auth',auth);status=''}
else if(a==='export'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(db)]));l.download='planner-backup.json';l.click()}
render()});
document.addEventListener('change',async e=>{const el=e.target,{c,id}=el.dataset,x=db[id];if(!c)return;
if(c==='day')day=el.value||today();else if(c==='done'){x.done=el.checked;save(x)}else if(c==='rank'){x.rank=+el.value;save(x)}else if(c==='date')move(x,el.value);
else if(c==='check')save({id,t:'mark',n:el.checked?1:0});
else if(c==='import'){try{for(const o of Object.values(JSON.parse(await el.files[0].text())))save(o)}catch{alert('That file is not a planner backup.')}}
render()});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,k=f.dataset.f,v=Object.fromEntries(new FormData(f));
if(k==='dump')v.text.split('\n').map(s=>s.trim()).filter(Boolean).forEach(text=>save({t:'thought',text,born:Date.now()}));
if(k==='span'){if(endMin(v.e)<=min(v.s))return alert('End must be after start. Split anything that crosses midnight.');const to=e.submitter?.value||'block';save({t:to,d:day,title:v.title,s:v.s,e:v.e,cat:v.cat,spont:to==='log'&&!!v.spont})}
if(k==='series'){const days=[0,1,2,3,4,5,6].filter(i=>v['w'+i]);if(!days.length||v.to<v.from||endMin(v.e)<=min(v.s))return alert('Pick at least one weekday, an end date after the start date, and an end time after the start time.');save({t:'series',title:v.title,from:v.from,to:v.to,s:v.s,e:v.e,cat:v.cat,days,skips:[]})}
if(k==='habit')save({t:'habit',name:v.name,kind:v.kind,goal:+v.goal,freq:v.freq,times:+v.times,days:[0,1,2,3,4,5,6].filter(i=>v['d'+i])});
if(k==='cfg')save({...cfg(),...v});
if(k==='login'){srv={url:v.url.trim().replace(/\/+$/,''),key:v.key.trim()};put('srv',srv);return login({email:v.email,password:v.pw},'password').then(sync).catch(err=>{status=err.message;render()})}
render()});
async function call(path,opt={}){const r=await fetch(srv.url+path,{...opt,headers:{apikey:srv.key,'Content-Type':'application/json',...(auth&&!path.startsWith('/auth')?{Authorization:'Bearer '+auth.access_token}:{}),...opt.headers}});
const t=await r.text(),j=t?JSON.parse(t):null;if(!r.ok)throw Error(j?.msg||j?.message||j?.error_description||'Sync failed');return j}
async function login(body,type){const j=await call('/auth/v1/token?grant_type='+type,{method:'POST',body:JSON.stringify(body)});auth={...j,until:Date.now()+(j.expires_in-60)*1000};put('auth',auth)}
let busy=false;
async function sync(){if(!auth||busy||!navigator.onLine)return;busy=true;try{
if(Date.now()>auth.until)await login({refresh_token:auth.refresh_token},'refresh_token');
const out=Object.values(db).filter(x=>x.dirty).map(x=>({id:x.id,m:x.m,data:{...x,dirty:0}}));
if(out.length){await call('/rest/v1/items?on_conflict=user_id,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify(out)});for(const o of out)if(db[o.id].m===o.m)db[o.id].dirty=0}
for(let i=0;;i+=500){const rows=await call(`/rest/v1/items?select=data&order=id&limit=500&offset=${i}`);for(const {data} of rows)if(!db[data.id]||data.m>db[data.id].m)db[data.id]=data;if(rows.length<500)break}
put('db',db);status='Synced '+new Date().toLocaleTimeString()}catch(err){status=err.message}busy=false;
if(!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))render()}
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>document.hidden||sync());
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
render();sync();
