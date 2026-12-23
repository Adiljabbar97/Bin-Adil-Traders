const sb=supabase.createClient(CFG.url,CFG.key),$=s=>document.querySelector(s);
let D={},role,view='list',tab='today',q='';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const rs=n=>Number(n||0).toLocaleString('en-PK');
const pk=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(d);
const hour=()=>+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',hourCycle:'h23'}).format(new Date());
const dmy=s=>s?s.slice(0,10).split('-').reverse().join('-'):'-';
const status=c=>!c.expires_on||c.expires_on<pk()?'inactive':c.expires_on===pk()&&hour()>=8?'today':'active';
const bal=m=>+(D.balances.find(b=>b.mobile===m)?.bal||0);
const table=(h,r)=>`<div class="scroll"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.join('')||`<tr><td colspan="${h.length}">No records</td></tr>`}</table></div>`;
const tr=c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`;
const field=(id,l,extra='')=>`<label for="${id}">${l}</label><input id="${id}" ${extra}>`;
const val=id=>$('#'+id).value.trim();
async function run(p){const{data,error}=await p;if(error){alert(error.message);throw error}return data}
async function all(t,order){let out=[],i=0,d;do{d=await run(sb.from(t).select('*').order(order).range(i,i+999));out.push(...d);i+=1000}while(d.length===1000);return out}
async function load(){const[customers,balances,entries,packages,settings,staff]=await Promise.all([all('customers','mobile'),all('balances','mobile'),all('entries','id'),all('packages','id'),all('settings','id'),all('staff','user_id')]);D={customers,balances,entries,packages,s:settings[0]||{},staff}}
function login(msg=''){$('#root').innerHTML=`<form class="card login" id="f"><h2 style="margin:0">Bin Adil Traders</h2><div>Ghalla Mandi Yazman · 0302-3812712</div><p class="err">${esc(msg)}</p>${field('em','Email','type="email" required')}${field('pw','Password','type="password" required')}<p><button style="width:100%">Sign in</button></p></form>`;
 $('#f').onsubmit=async e=>{e.preventDefault();const{error}=await sb.auth.signInWithPassword({email:val('em'),password:$('#pw').value});error?login('Wrong email or password.'):start()}}
async function start(){const{data:{session}}=await sb.auth.getSession();if(!session)return login();role=await run(sb.rpc('my_role'));if(!role){await sb.auth.signOut();return login('This account has no access.')}await load();draw()}
function draw(){const menu=[['add','Add New Customer'],['list','Customer List'],...(role==='admin'?[['rev','Revenue']]:[]),['set','Settings']];
 $('#root').innerHTML=`<div class="app"><aside><h3>${esc(D.s.shop)}</h3>${menu.map(([k,l])=>`<button data-v="${k}" class="${view===k?'on':''}">${l}</button>`).join('')}<button id="out">Sign out</button></aside><main id="m"></main></div>`;
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;q='';draw()});
 $('#out').onclick=async()=>{await sb.auth.signOut();login()};
 ({add,list,rev,set:sett})[view]()}
function add(){$('#m').innerHTML=`<form class="card" id="f"><h2>Add New Customer</h2>${field('mob','Mobile No','inputmode="numeric" maxlength="11" placeholder="03000000000" required')}<div class="err" id="dup"></div>${field('nm','Name','required')}${field('bz','Business Name')}${field('ad','Address')}${field('rf','Referred By')}${field('op','Opening Balance (old udhaar)','type="number" min="0"')}<p><button id="sv">Save</button></p></form>`;
 $('#mob').oninput=e=>{const v=e.target.value=e.target.value.replace(/\D/g,''),d=D.customers.some(c=>c.mobile===v);$('#dup').textContent=d?'This number is already in the customer list. Please try another number.':v.length===11&&!/^03/.test(v)?'Use the format 03000000000':'';$('#sv').disabled=d};
 $('#f').onsubmit=async e=>{e.preventDefault();if(!/^03\d{9}$/.test(val('mob')))return alert('Use the format 03000000000');$('#sv').disabled=true;try{await run(sb.rpc('add_customer',{m:val('mob'),n:val('nm'),b:val('bz'),a:val('ad'),r:val('rf'),opening:+val('op')||0}))}catch{$('#sv').disabled=false;return}await load();view='list';tab='inactive';draw()}}
function list(){const tabs={today:'Today Expired',active:'Active',inactive:'Inactive',all:'All'};
 $('#m').innerHTML=`<div class="row">${Object.entries(tabs).map(([k,l])=>`<button class="${tab===k?'on':'alt'}" data-t="${k}">${l} (${D.customers.filter(c=>k==='all'||status(c)===k).length})</button>`).join('')}</div><div class="card"><div class="row"><input id="q" placeholder="Search name or mobile" value="${esc(q)}"><button id="bs">Balance Sheet (Excel)</button><button class="alt" id="pr">Print / PDF balance sheet</button></div><div id="t"></div></div>`;
 const rows=()=>{$('#t').innerHTML=table(['Name','Mobile','Business','Expiry','Balance',''],D.customers.filter(c=>(tab==='all'||status(c)===tab)&&(c.name+c.mobile+(c.business||'')).toLowerCase().includes(q.toLowerCase())).map(c=>tr([esc(c.name),c.mobile,esc(c.business),dmy(c.expires_on),rs(bal(c.mobile)),`<button data-o="${c.mobile}">Open</button> <button class="alt" data-w="${c.mobile}">WhatsApp</button>`])));
  document.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>open_(b.dataset.o));
  document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const c=D.customers.find(x=>x.mobile===b.dataset.w),x=bal(c.mobile);window.open(`https://wa.me/92${c.mobile.slice(1)}?text=${encodeURIComponent(`Assalam o Alaikum ${c.name}, aap ke package ki expiry: ${dmy(c.expires_on)}.${x>0?` Baqaya Rs. ${rs(x)}.`:''} ${D.s.shop} ${D.s.phone}`)}`)})};
 rows();$('#q').oninput=e=>{q=e.target.value;rows()};
 document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;list()});
 const due=()=>D.customers.filter(c=>bal(c.mobile)!==0).map(c=>[c.name,c.mobile,c.business||'',bal(c.mobile)]);
 $('#bs').onclick=()=>csv('balance-sheet',[['Name','Mobile','Business','Balance'],...due()]);
 $('#pr').onclick=()=>{$('#m').innerHTML=`<div class="card"><button class="alt" id="bk">Back</button> <button onclick="print()">Print / Save PDF</button><h2>${esc(D.s.shop)} - Balance Sheet ${dmy(pk())}</h2>${table(['Name','Mobile','Business','Balance'],due().map(r=>tr([esc(r[0]),r[1],esc(r[2]),rs(r[3])])))}<h3>Net total: Rs. ${rs(due().reduce((s,r)=>s+r[3],0))}</h3></div>`;$('#bk').onclick=list}}
function open_(m){const c=D.customers.find(x=>x.mobile===m);let run_=0;
 const es=D.entries.filter(e=>e.mobile===m),lines=es.map(e=>{if(!e.cancelled)run_+=e.dr-e.cr;return`<tr class="${e.cancelled?'cut':''}">${[dmy(pk(new Date(e.at))),esc([e.detail,e.method,e.cancelled].filter(Boolean).join(' · ')),rs(e.dr),rs(e.cr),rs(run_),role==='admin'&&!e.cancelled?`<button class="alt" data-c="${e.id}">Cancel</button>`:''].map(x=>`<td>${x}</td>`).join('')}</tr>`});
 $('#m').innerHTML=`<div class="card noprint"><button class="alt" id="bk">Back</button><h2>${esc(c.name)} (${m})</h2><form id="f"><label>Package</label><select id="pkg"><option value="">Custom</option>${D.packages.map(p=>`<option value="${p.id}">${esc(p.name)} - Rs. ${rs(p.price)} / ${p.days} days</option>`).join('')}</select>${field('pr','Package Price','type="number" min="0" value="0"')}${field('dy','Package Days','type="number" min="0" value="0"')}${field('am','Amount Received','type="number" min="0" value="0"')}<label>Method</label><select id="mt"><option>Cash</option><option>Easypaisa</option><option>JazzCash</option></select><p><button id="sv">Save</button></p><small>Sirf udhaar wasooli ke liye Price aur Days 0 rakhein.</small></form></div><div class="card"><h2>${esc(D.s.shop)} - Ledger</h2><div>${esc(c.name)} · ${m} · Expiry ${dmy(c.expires_on)}</div>${table(['Date','Detail','Dr (Package)','Cr (Received)','Balance',''],lines)}<h3>Balance: Rs. ${rs(run_)}</h3><button onclick="print()">Print / Save PDF</button></div>`;
 $('#bk').onclick=list;
 $('#pkg').onchange=e=>{const p=D.packages.find(x=>x.id==e.target.value);if(p){$('#pr').value=p.price;$('#dy').value=p.days}};
 $('#f').onsubmit=async e=>{e.preventDefault();const price=+val('pr'),got=+val('am'),d=+val('dy');if(!price&&!got&&!d)return alert('Enter days or an amount');if(price&&!d)return alert('Enter package days');$('#sv').disabled=true;try{await run(sb.rpc('add_entry',{m,price,received:got,d,meth:got?val('mt'):null,note:d?`${d} din package`:'Payment received'}))}catch{$('#sv').disabled=false;return}await load();open_(m)};
 document.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const r=prompt('Cancel ki wajah?');if(r===null)return;await run(sb.rpc('cancel_entry',{eid:+b.dataset.c,reason:r}));await load();open_(m)})}
function rev(){const t=pk();$('#m').innerHTML=`<div class="card"><h2>Revenue</h2><div class="row"><input type="date" id="a" value="${t.slice(0,8)}01"><input type="date" id="b" value="${t}"></div><div id="t"></div></div>`;
 const show=()=>{const es=D.entries.filter(e=>{const d=pk(new Date(e.at));return!e.cancelled&&d>=val('a')&&d<=val('b')}),sum=(k,l=es)=>l.reduce((s,e)=>s+ +e[k],0);
  $('#t').innerHTML=`<h3>Package sale: Rs. ${rs(sum('dr',es.filter(e=>e.detail!=='Opening balance')))}<br>Received: Rs. ${rs(sum('cr'))} (${['Cash','Easypaisa','JazzCash'].map(m=>`${m} ${rs(sum('cr',es.filter(e=>e.method===m)))}`).join(', ')})<br>Total baqaya (all time): Rs. ${rs(D.balances.reduce((s,b)=>s+Math.max(0,+b.bal),0))}</h3>`+table(['Date','Customer','Detail','Dr','Cr'],es.reverse().map(e=>tr([dmy(pk(new Date(e.at))),esc(D.customers.find(c=>c.mobile===e.mobile)?.name),esc(e.detail),rs(e.dr),rs(e.cr)])))};
 $('#a').onchange=$('#b').onchange=show;show()}
function csv(name,rows){const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^([=+\-@]|0\d)/.test(s))s="\t"+s;return`"${s.replace(/"/g,'""')}"`};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));a.download=`${name}-${pk()}.csv`;a.click()}
function sett(){const ad=role==='admin';$('#m').innerHTML=`<form class="card" id="pf"><h2>Password</h2>${field('np','New password','type="password" minlength="8" required')}<p><button>Change</button></p></form>${ad?`<form class="card" id="sf"><h2>Shop</h2>${field('sn','Name',`value="${esc(D.s.shop)}"`)}${field('sa','Address',`value="${esc(D.s.address)}"`)}${field('sp','Phone',`value="${esc(D.s.phone)}"`)}<p><button>Save</button></p></form><form class="card" id="kf"><h2>Packages</h2>${table(['Name','Price','Days',''],D.packages.map(p=>tr([esc(p.name),rs(p.price),p.days,`<button type="button" class="alt" data-d="${p.id}">Delete</button>`])))}${field('kn','Name','required')}${field('kp','Price','type="number" min="0" required')}${field('kd','Days','type="number" min="1" required')}<p><button>Add package</button></p></form><form class="card" id="uf"><h2>Staff</h2>${D.staff.map(u=>`<div class="row">${esc(u.email)} (${u.role})${u.role==='staff'?`<button type="button" class="alt" data-r="${u.user_id}">Remove</button>`:''}</div>`).join('')}${field('se','Staff email (pehle Supabase me user banayein)','type="email" required')}<p><button>Add staff</button></p></form><div class="card"><h2>Backup</h2><button id="bc">Customers</button> <button id="be">Ledger entries</button></div>`:''}`;
 const act=async p=>{await run(p);await load();draw()};
 $('#pf').onsubmit=async e=>{e.preventDefault();await run(sb.auth.updateUser({password:$('#np').value}));alert('Password changed')};
 if(!ad)return;
 $('#sf').onsubmit=e=>{e.preventDefault();act(sb.from('settings').update({shop:val('sn'),address:val('sa'),phone:val('sp')}).eq('id',1))};
 $('#kf').onsubmit=e=>{e.preventDefault();act(sb.from('packages').insert({name:val('kn'),price:+val('kp'),days:+val('kd')}))};
 $('#uf').onsubmit=e=>{e.preventDefault();act(sb.rpc('add_staff',{mail:val('se')}))};
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>confirm('Delete package?')&&act(sb.from('packages').delete().eq('id',+b.dataset.d)));
 document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>act(sb.rpc('remove_staff',{uid:b.dataset.r})));
 const dump=(n,l)=>l.length?csv(n,[Object.keys(l[0]),...l.map(Object.values)]):alert('No data');
 $('#bc').onclick=()=>dump('customers',D.customers);$('#be').onclick=()=>dump('entries',D.entries)}
start();
