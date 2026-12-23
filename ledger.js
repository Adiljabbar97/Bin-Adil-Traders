let P=[],V=[],C=[],acc='';
const oldLoad=load,oldViews={add,list,rev,set:sett};
load=async()=>{await oldLoad();[P,V,C]=await Promise.all(['parties','vouchers','contracts'].map(t=>all(t,'id')))};
const pn=id=>esc(P.find(p=>p.id===id)?.name);
const no=(t,i)=>t+'-'+String(i).padStart(5,'0');
const drcr=n=>rs(Math.abs(n))+(n>0?' Dr':n<0?' Cr':'');
// Dr = party ne hamein dena hai, Cr = hum ne dena hai
const lines=id=>[...V.filter(v=>!v.cancelled&&v.party_id===id).map(v=>({d:v.date,n:no(v.type,v.id),t:v.detail||'',dr:+v.dr,cr:+v.cr})),
 ...C.filter(c=>!c.cancelled).flatMap(c=>{const t=`${c.item} ${c.bags} bag @ `;return[
  c.buyer_id===id&&{d:c.date,n:no('SL',c.id),t:t+c.b_rate,dr:c.bags*c.b_rate,cr:0},
  c.supplier_id===id&&{d:c.date,n:no('PU',c.id),t:t+c.s_rate,dr:0,cr:c.bags*c.s_rate}].filter(Boolean)})].sort((a,b)=>a.d.localeCompare(b.d)||a.n.localeCompare(b.n));
const balOf=id=>lines(id).reduce((s,l)=>s+l.dr-l.cr,0);
const opts=()=>`<datalist id="pl">${P.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>`;
const acct=(id,l)=>field(id,l,'list="pl" required autocomplete="off"');
async function party(name){name=name.trim().toUpperCase();let p=P.find(x=>x.name===name);
 if(!p){if(!confirm(`Naya account "${name}" banayein?`))throw 0;p=await run(sb.from('parties').insert({name}).select().single());P.push(p)}return p.id}
function form(title,body,save){$('#m').innerHTML=`<form class="card" id="f"><h2>${title}</h2>${body}${opts()}<p><button id="sv">Save</button></p></form>`;
 $('#f').onsubmit=async e=>{e.preventDefault();$('#sv').disabled=true;try{await save();await load();draw();alert('Save ho gaya')}catch{$('#sv').disabled=false}}}
const dateF=()=>field('dt','Date',`type="date" value="${pk()}" required`);
const amt=field('am','Amount','type="number" min="1" step="any" required');
function voucher(type,title){form(title,dateF()+acct('ac',type==='JV'?'Debit account':'Account')+(type==='JV'?acct('ac2','Credit account'):'')+amt+field('nt','Narration'),async()=>{
 const a=await party(val('ac')),n=+val('am'),base={date:val('dt'),type,detail:val('nt')},row=(party_id,dr,cr)=>({...base,party_id,dr,cr});
 const rows=type==='CR'?[row(a,0,n)]:type==='DV'?[row(a,n,0)]:[row(a,n,0),row(await party(val('ac2')),0,n)];
 await run(sb.from('vouchers').insert(rows))})}
function deal(){const num=(i,l)=>field(i,l,'type="number" min="0.01" step="any" required');
 form('New contract (sauda)',dateF()+field('it','Item','required')+num('bg','Qty (bags)')+num('kg','Weight per bag (kg)')+acct('su','Supplier')+num('sr','Supplier rate (per bag)')+acct('bu','Buyer')+num('br','Buyer rate (per bag)')+field('ld','Loading date / note'),async()=>{
 const supplier_id=await party(val('su')),buyer_id=await party(val('bu'));
 await run(sb.from('contracts').insert({date:val('dt'),item:val('it').toUpperCase(),bags:+val('bg'),kg:+val('kg'),supplier_id,buyer_id,s_rate:+val('sr'),b_rate:+val('br'),loading:val('ld')}))})}
async function cancel(t,id){if(!confirm('Ye entry cancel karein?'))return;const v=t==='vouchers'&&V.find(x=>x.id===id),ids=v&&v.type==='JV'?[id,+v.dr>0?id+1:id-1]:[id];await run(sb.from(t).update({cancelled:true}).in('id',ids));await load();draw()}
const xbtn=(t,id)=>role==='admin'?`<button class="alt" data-x="${t}:${id}">Cancel</button>`:'';
const bindX=()=>document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const[t,i]=b.dataset.x.split(':');cancel(t,+i)});
function deals(){const l=C.filter(c=>!c.cancelled),profit=c=>c.bags*(c.b_rate-c.s_rate);
 $('#m').innerHTML=`<div class="card"><h2>Contracts and profit</h2>${table(['No','Date','Item','Bags','Supplier','Purchase','Buyer','Sale','Profit','Loading',''],[...l].reverse().map(c=>tr([c.id,dmy(c.date),esc(c.item),rs(c.bags),pn(c.supplier_id),rs(c.bags*c.s_rate),pn(c.buyer_id),rs(c.bags*c.b_rate),rs(profit(c)),esc(c.loading),xbtn('contracts',c.id)])))}<h3>Total profit: Rs. ${rs(l.reduce((s,c)=>s+profit(c),0))}</h3></div>`;bindX()}
function ledger(){$('#m').innerHTML=`<div class="card noprint"><h2>Account ledger</h2>${field('ac','Account name','list="pl" autocomplete="off"')}${opts()}${field('a','From (khali = shuru se)','type="date"')}${field('b','To','type="date"')}<label><input type="checkbox" id="wo" style="width:auto;min-height:0"> Without opening</label></div><div class="card" id="t">Account chunein.</div>`;
 const show=()=>{const p=P.find(x=>x.name===val('ac').toUpperCase());if(!p)return;acc=p.name;const a=val('a'),b=val('b')||'9999',L=lines(p.id);
  let bl=val('a')&&!$('#wo').checked?L.filter(l=>l.d<a).reduce((s,l)=>s+l.dr-l.cr,0):0,td=0,tc=0;
  const R=a&&!$('#wo').checked?[tr(['','','Opening balance','','',drcr(bl)])]:[];
  for(const l of L.filter(l=>l.d>=a&&l.d<=b)){bl+=l.dr-l.cr;td+=l.dr;tc+=l.cr;
   R.push(tr([l.n,dmy(l.d),esc(l.t),rs(l.dr),rs(l.cr),drcr(bl)+(/^(CR|DV|JV|OLD)/.test(l.n)?' '+xbtn('vouchers',+l.n.split('-')[1]):'')]))}
  R.push(tr(['','','<b>Totals</b>',rs(td),rs(tc),`<b>${drcr(bl)}</b>`]));
  $('#t').innerHTML=`<h2>${esc(D.s.shop)}</h2><div>${esc(D.s.address)} ${esc(D.s.phone)}</div><h3>Account ledger: ${p.id} ${esc(p.name)}</h3>${table(['Voucher #','Date','Narration','Debit','Credit','Balance'],R)}<p><button onclick="print()">Print / Save PDF</button></p>`;bindX()};
 $('#ac').value=acc;['ac','a','b','wo'].forEach(i=>$('#'+i).onchange=show);show()}
function trial(){const R=P.map(p=>[p.name,balOf(p.id)]).filter(r=>r[1]).sort((a,b)=>a[0].localeCompare(b[0])),sum=s=>R.reduce((t,r)=>t+Math.max(0,s*r[1]),0);
 $('#m').innerHTML=`<div class="card"><h2>All balances</h2><p><button id="ex">Excel</button> <button class="alt" onclick="print()">Print / PDF</button></p>${table(['Account','Balance'],R.map(r=>tr([esc(r[0]),drcr(r[1])])))}<h3>Lene hain: Rs. ${rs(sum(1))}<br>Dene hain: Rs. ${rs(sum(-1))}</h3></div>`;
 $('#ex').onclick=()=>csv('balances',[['Account','Lene (Dr)','Dene (Cr)'],...R.map(r=>[r[0],Math.max(0,r[1]),Math.max(0,-r[1])])])}
function home(){const t=V.filter(v=>!v.cancelled&&v.date===pk()),s=(k,f)=>t.filter(v=>v.type===k).reduce((n,v)=>n+ +v[f],0),b=P.map(p=>balOf(p.id));
 $('#m').innerHTML=`<div class="card"><h2>Daily activity</h2>${table(['',''],[['Cash received today',s('CR','cr')],['Cash paid today',s('DV','dr')],['Total lene hain',b.filter(x=>x>0).reduce((a,x)=>a+x,0)],['Total dene hain',-b.filter(x=>x<0).reduce((a,x)=>a+x,0)]].map(r=>tr([r[0],'Rs. '+rs(r[1])])))}</div>`}
const views={home:['Daily activity',home],cr:['Cash receiving voucher',()=>voucher('CR','Cash receiving voucher')],dv:['Cash payment voucher',()=>voucher('DV','Cash payment voucher')],jv:['Journal voucher',()=>voucher('JV','Journal voucher')],deal:['New contract',deal],deals:['Contracts and profit',deals],ledger:['Account ledger',ledger],trial:['All balances',trial],add:['Add package customer',oldViews.add],list:['Package customers',oldViews.list],rev:['Package revenue',oldViews.rev],set:['Settings',oldViews.set]};
view='home';
draw=()=>{$('#root').innerHTML=`<div class="app"><aside><h3>${esc(D.s.shop)}</h3>${Object.entries(views).filter(([k])=>k!=='rev'||role==='admin').map(([k,v])=>`<button data-v="${k}" class="${view===k?'on':''}">${v[0]}</button>`).join('')}<button id="out">Sign out</button></aside><main id="m"></main></div>`;
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;q='';draw()});
 $('#out').onclick=async()=>{await sb.auth.signOut();login()};views[view][1]()};
start();
