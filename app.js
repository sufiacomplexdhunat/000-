/* সুফিয়া কমপ্লেক্স - সম্পূর্ণ app.js */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY='rent_manager_free_v1';

let db=JSON.parse(localStorage.getItem(KEY)||'null')||{
 admin:{phone:'01700000000',password:'ChangeMe123!'},
 units:[],tenants:[],charges:[],payments:[],receiptSeq:0
};

db.units||=[];
db.tenants||=[];
db.charges||=[];
db.payments||=[];
db.waivers||=[];

db.tenants.forEach(t=>{
 if(t.active===undefined)t.active=true;
});

const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

const monthNow=()=>{
 let d=new Date();
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
};

const money=n=>'৳'+Number(n||0).toLocaleString('bn-BD');

function save(){
 localStorage.setItem(KEY,JSON.stringify(db));
 render();
}

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
}

function bnToEn(s){
 return String(s??'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
}

function room(t){
 let old=db.units.find(u=>u.id===t.unit);
 return old?old.unit:(t.unit||'—');
}

function tname(id){
 return db.tenants.find(t=>t.id===id)?.name||'অজানা';
}

function activeTenants(){
 return db.tenants.filter(t=>t.active!==false&&!t.archived);
}

function findTenant(id){
 return db.tenants.find(t=>t.id===id);
}

function waived(c){
 return db.waivers.filter(w=>
  w.tenant===c.tenant&&w.month===c.month&&
  (w.type==='সব'||w.type===c.type)
 ).reduce((s,w)=>s+Number(w.amount||0),0);
}

function billPaid(c){
 return db.payments.filter(p=>
  p.tenant===c.tenant&&p.month===c.month&&p.type===c.type
 ).reduce((s,p)=>s+Number(p.amount||0),0);
}

function totals(id){
 let c=db.charges.filter(x=>x.tenant===id)
  .reduce((a,x)=>a+Number(x.amount||0),0);
 let w=db.waivers.filter(x=>x.tenant===id)
  .reduce((a,x)=>a+Number(x.amount||0),0);
 let p=db.payments.filter(x=>x.tenant===id)
  .reduce((a,x)=>a+Number(x.amount||0),0);
 return {charge:c-w,paid:p,due:c-w-p};
}

function waiversTotal(id){
 return db.waivers.filter(w=>w.tenant===id)
  .reduce((s,w)=>s+Number(w.amount||0),0);
}

/* প্রতি মাসের ভাড়া বিল তৈরি */
function ensureBills(){
 let m=monthNow();

 activeTenants().forEach(t=>{
  if(t.rent&&!db.charges.some(c=>
   c.tenant===t.id&&c.month===m&&c.type==='ভাড়া'
  )){
   db.charges.push({
    id:uid(),tenant:t.id,month:m,type:'ভাড়া',amount:Number(t.rent)
   });
  }
 });

 db.autoLastMonth=m;
 localStorage.setItem(KEY,JSON.stringify(db));
}

/* মেনু পরিবর্তন */
function showTab(id){
 $$('.page').forEach(x=>x.hidden=x.id!==id);

 $$('nav [data-tab]').forEach(x=>
  x.classList.toggle('active',x.dataset.tab===id)
 );

 render();

 if(id==='tenantRegisters')renderRegisters();
 if(id==='monthlyReport')renderMonthlyReport();
}

/* সব তথ্য রেন্ডার */
function render(){
 if($('#sTenants'))
  $('#sTenants').textContent=activeTenants().length.toLocaleString('bn-BD');

 if($('#sDue'))
  $('#sDue').textContent=money(
   activeTenants().reduce((a,t)=>a+Math.max(0,totals(t.id).due),0)
  );

 if($('#sPaid'))
  $('#sPaid').textContent=money(
   db.payments.reduce((a,p)=>a+Number(p.amount||0),0)
  );

 renderTenants();
 renderRegisters();
 renderBills();
 renderReceipts();
 fillTenantSelects();
 renderStatement();
 renderExtra();
}

/* ভাড়াটিয়া নির্বাচন */
function fillTenantSelects(){
 let opts=activeTenants().map(t=>
  `<option value="${esc(t.id)}">${esc(t.accountNo||'')} — ${esc(t.name)} — ${esc(room(t))}</option>`
 ).join('');

 ['certTenant','statementTenant','miscTenant','waiverTenant','manualTenant']
 .forEach(id=>{
  let el=$('#'+id);
  if(!el)return;

  let old=el.value;
  el.innerHTML=opts;

  if(activeTenants().some(t=>t.id===old))el.value=old;
 });
}

/* ফর্ম খালি করা */
function clearForm(){
 if(!$('#tenantForm'))return;

 $('#tenantForm').reset();
 $('#tenantId').value='';

 if($('#registerType'))$('#registerType').value='';

 $('#tenantFormTitle').textContent='নতুন ভাড়াটিয়া যোগ';

 if($('#termLabel'))$('#termLabel').hidden=true;

 if($('#unitLabel')&&$('#unitLabel').childNodes[0]){
  $('#unitLabel').childNodes[0].textContent='বাসা/রুম নম্বর *';
 }
}

/* সাধারণ ভাড়াটিয়া তালিকা */
function renderTenants(){
 if(!$('#tenantList'))return;

 let q=($('#tenantSearch')?.value||'').toLowerCase();

 let a=activeTenants().filter(t=>
  [t.name,t.accountNo,t.phone,t.address,t.nid,room(t)]
   .join(' ').toLowerCase().includes(q)
 );

 $('#tenantList').innerHTML=a.map(t=>`
  <div class="tenant">
   <div class="row">
    <div>
     <h3>${esc(t.name)}
      <span class="status">চালু</span>
     </h3>
     <div>হিসাব: ${esc(t.accountNo||'—')} | রুম: ${esc(room(t))}</div>
     <div>
      মোবাইল: ${esc(t.phone||'—')} |
      ভাড়া: ${money(t.rent)} |
      বকেয়া: ${money(Math.max(0,totals(t.id).due))}
     </div>
    </div>
    <div>
     <button class="smallbtn" onclick="profile('${t.id}','tenantInfo')">বিস্তারিত</button>
    </div>
   </div>
  </div>
 `).join('')||'<p>কোনো ভাড়াটিয়া পাওয়া যায়নি।</p>';
}

/* =================================
   দোকান ও বাসা ভাড়া রেজিস্টার
================================= */

window.currentRegisterType='';

function accountNumber(t){
 return Number(bnToEn(t.accountNo).replace(/\D/g,''));
}

function tenantType(t){
 if(t.registerType==='shop'||t.registerType==='house'){
  return t.registerType;
 }

 let n=accountNumber(t);

 if(n>=1&&n<=50)return 'shop';
 if(n>=51&&n<=100)return 'house';

 return 'shop';
}

/* সর্বশেষ ব্যবহৃত হিসাব নম্বর */
function bnAccount(n){
 return String(n).padStart(2,'0').replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[Number(d)]);
}

function renderAccountNumberGuidance(){
 const input=$('#accountNo');
 const type=$('#registerType')?.value;

 if(!input||!type)return;

 let box=$('#accountNumberGuidance');

 if(!box){
  box=document.createElement('div');
  box.id='accountNumberGuidance';
  box.style.cssText=
   'margin-top:6px;padding:9px;border-radius:8px;background:#eef7f0;color:#17452b;font-size:14px;line-height:1.8';

  input.insertAdjacentElement('afterend',box);
 }

 const start=type==='shop'?1:51;
 const end=type==='shop'?50:100;

 const used=db.tenants
  .filter(t=>tenantType(t)===type)
  .map(accountNumber)
  .filter(n=>Number.isInteger(n)&&n>=start&&n<=end);

 const last=used.length?Math.max(...used):null;

 box.textContent='সর্বশেষ ব্যবহৃত হিসাব নম্বর: '+
  (last===null?'এখনো কোনো নম্বর ব্যবহার হয়নি':bnAccount(last));
}

/* দোকান অথবা বাসার রেজিস্টার খোলা */
function showRegister(type){
 if(type!=='shop'&&type!=='house')return;

 window.currentRegisterType=type;

 if($('#registerChoices'))$('#registerChoices').hidden=true;
 if($('#registerView'))$('#registerView').hidden=false;

 if($('#shopRegisterList'))
  $('#shopRegisterList').hidden=type!=='shop';

 if($('#houseRegisterList'))
  $('#houseRegisterList').hidden=type!=='house';

 if($('#registerHeading')){
  $('#registerHeading').textContent=
   type==='shop'?'দোকান ভাড়া রেজিস্টার':'বাসা ভাড়া রেজিস্টার';
 }

 if($('#registerSearch'))$('#registerSearch').value='';

 renderRegisters();
}

function backToRegisterChoices(){
 window.currentRegisterType='';

 if($('#registerChoices'))$('#registerChoices').hidden=false;
 if($('#registerView'))$('#registerView').hidden=true;

 if($('#registerSearch'))$('#registerSearch').value='';
}
/* নির্বাচিত রেজিস্টারের তালিকা */
function renderRegisters(){
 if(!$('#shopRegisterList')||!$('#houseRegisterList'))return;

 let type=window.currentRegisterType;

 if(!type){
  $('#shopRegisterList').innerHTML='';
  $('#houseRegisterList').innerHTML='';
  return;
 }

 let q=bnToEn($('#registerSearch')?.value||'').trim();

 let list=db.tenants.filter(t=>
  !t.archived&&
  tenantType(t)===type&&
  (!q||bnToEn(t.accountNo||'').includes(q))
 ).sort((a,b)=>accountNumber(a)-accountNumber(b));

 let html=list.map(t=>`
  <div class="tenant register-tenant">
   <div class="row">
    <div>
     <b>হিসাব নম্বর: ${esc(t.accountNo||'—')}</b>
     <div>নাম: ${esc(t.name||'—')}</div>
    </div>
    <div>
     <button class="smallbtn" onclick="profile('${t.id}')">বিস্তারিত</button>
    </div>
   </div>
  </div>
 `).join('');

 if(type==='shop'){
  $('#shopRegisterList').innerHTML=html||
   '<p>দোকান ভাড়া রেজিস্টারে কোনো ভাড়াটিয়া পাওয়া যায়নি।</p>';
 }

 if(type==='house'){
  $('#houseRegisterList').innerHTML=html||
   '<p>বাসা ভাড়া রেজিস্টারে কোনো ভাড়াটিয়া পাওয়া যায়নি।</p>';
 }
}

if($('#registerSearch')){
 $('#registerSearch').oninput=renderRegisters;
}

/* নতুন ভাড়াটিয়ার ফর্ম */
function openRegisterForm(type){
 clearForm();

 if($('#registerType'))$('#registerType').value=type;

 $('#tenantFormTitle').textContent=
  type==='shop'?'নতুন দোকান ভাড়াটিয়া যোগ':'নতুন বাসা ভাড়াটিয়া যোগ';

 if($('#termLabel'))$('#termLabel').hidden=type!=='shop';

 if($('#unitLabel')&&$('#unitLabel').childNodes[0]){
  $('#unitLabel').childNodes[0].textContent=
   type==='shop'?'রুম নম্বর *':'বাসা নম্বর *';
 }

 showTab('newTenant');

 /* নতুন ফর্মে সর্বশেষ ব্যবহৃত হিসাব নম্বর দেখানো */
 renderAccountNumberGuidance();
}

window.openRegisterForm=openRegisterForm;
window.showRegister=showRegister;
window.backToRegisterChoices=backToRegisterChoices;

/* হিসাব নম্বরের ধরন পরিবর্তন হলে তথ্য আপডেট */
if($('#registerType')){
 $('#registerType').addEventListener('change',renderAccountNumberGuidance);
}

/* হিসাব বন্ধ বা চালু */
function setTenantActive(id,active){
 let t=findTenant(id);
 if(!t)return;

 if(!confirm(active
  ?`${t.name}-এর হিসাব আবার চালু করবেন?`
  :`${t.name}-এর হিসাব বন্ধ করবেন? বন্ধ থাকলে নতুন মাসিক বিল তৈরি হবে না।`
 ))return;

 t.active=active;

 save();

 if($('#modal')&&!$('#modal').hidden){
  profile(id);
 }
}

/* ভাড়াটিয়া আড়াল করা */
function deleteTenant(id){
 let t=findTenant(id);
 if(!t||t.archived)return;

 if(!confirm(
  `${t.name}-কে রেজিস্টার থেকে আড়াল করবেন?\nপুরোনো বিল, রসিদ ও পেমেন্টের ইতিহাস সংরক্ষিত থাকবে।`
 ))return;

 t.archived=true;
 t.active=false;

 save();
 clearForm();

 if($('#modal'))$('#modal').hidden=true;
}

/* হিসাব নম্বর যাচাই */
function validateAccountNo(value,type,editingId){
 let n=Number(bnToEn(value).trim());

 if(!Number.isInteger(n))return 'সঠিক হিসাব নম্বর লিখুন।';

 if(type==='shop'&&(n<1||n>50))
  return 'দোকানের হিসাব নম্বর ০১ থেকে ৫০-এর মধ্যে হতে হবে।';

 if(type==='house'&&(n<51||n>100))
  return 'বাসার হিসাব নম্বর ৫১ থেকে ১০০-এর মধ্যে হতে হবে।';

 let duplicate=db.tenants.find(t=>
  !t.archived&&t.id!==editingId&&
  Number(bnToEn(t.accountNo))===n
 );

 if(duplicate)return 'এই হিসাব নম্বরটি আগে থেকেই ব্যবহার করা হয়েছে।';

 return '';
}

/* ভাড়াটিয়া তথ্য সংরক্ষণ */
if($('#tenantForm')){
 $('#tenantForm').onsubmit=e=>{
  e.preventDefault();

  let id=$('#tenantId').value;
  let old=id?findTenant(id):null;

  let type=$('#registerType')?.value||old?.registerType||'';

  if(!type){
   let n=Number(bnToEn($('#accountNo').value));
   type=n>=51?'house':'shop';
  }

  let accountNo=bnToEn($('#accountNo').value.trim());
  let error=validateAccountNo(accountNo,type,id);

  if(error)return alert(error);

  let t={
   ...(old||{}),
   id:id||uid(),
   accountNo,
   name:$('#name').value.trim(),
   fatherName:$('#fatherName')?.value.trim()||'',
   phone:$('#phone').value.trim(),
   address:$('#address').value.trim(),
   nid:$('#nid').value.trim(),
   meterNo:$('#meterNo')?.value.trim()||'',
   unit:$('#unit').value.trim(),
   rent:Number($('#rent').value),
   deposit:Number($('#deposit').value||0),
   term:type==='shop'?($('#term')?.value.trim()||''):'',
   registerType:type,
   entryDate:old?.entryDate||localToday(),
   active:old?old.active!==false:true,
   archived:false
  };

  if(id){
   let i=db.tenants.findIndex(x=>x.id===id);
   if(i>=0)db.tenants[i]=t;
  }else{
   db.tenants.push(t);

   if(t.rent&&t.active!==false){
    db.charges.push({
     id:uid(),
     tenant:t.id,
     month:monthNow(),
     type:'ভাড়া',
     amount:t.rent
    });
   }
  }

  save();
  clearForm();

  alert('তথ্য সংরক্ষণ হয়েছে');

  showTab('tenantRegisters');

  if(type==='shop'||type==='house'){
   showRegister(type);
  }
 };
}

/* ভাড়াটিয়া তথ্য সম্পাদনা */
function editTenant(id){
 let t=findTenant(id);
 if(!t)return;

 $('#tenantId').value=t.id;
 $('#registerType').value=tenantType(t);

 [
  'accountNo','name','fatherName','phone','address',
  'nid','meterNo','rent','deposit','term'
 ].forEach(k=>{
  if($('#'+k))$('#'+k).value=t[k]??'';
 });

 $('#unit').value=room(t);

 if($('#termLabel'))$('#termLabel').hidden=tenantType(t)!=='shop';

 if($('#unitLabel')&&$('#unitLabel').childNodes[0]){
  $('#unitLabel').childNodes[0].textContent=
   tenantType(t)==='shop'?'রুম নম্বর *':'বাসা নম্বর *';
 }

 $('#tenantFormTitle').textContent='ভাড়াটিয়ার তথ্য সম্পাদনা';

 if($('#modal'))$('#modal').hidden=true;

 showTab('newTenant');
}

/* অগ্রিম ভাড়া যোগ */
function addAdvance(id){
 let t=findTenant(id);

 if(!t||t.archived||t.active===false)
  return alert('বন্ধ হিসাবের জন্য অগ্রিম বিল যোগ করা যাবে না।');

 let n=Number(prompt('অগ্রিম বিলের পরিমাণ লিখুন:'));

 if(!Number.isFinite(n)||n<=0)return;

 let month=prompt('কোন মাসের বিল? YYYY-MM লিখুন:',monthNow());

 if(!month||! /^\d{4}-\d{2}$/.test(month))
  return alert('মাস সঠিকভাবে লিখুন।');

 db.charges.push({
  id:uid(),
  tenant:id,
  month,
  type:'অগ্রিম',
  amount:n
 });

 save();

 if($('#modal'))profile(id);

 alert('অগ্রিম বিল যোগ হয়েছে।');
}

/* পুরোনো প্রিন্ট রেজিস্টার ফাংশন */
function printRegister(type){
 let list=activeTenants().filter(t=>tenantType(t)===type)
  .sort((a,b)=>accountNumber(a)-accountNumber(b));

 let title=type==='shop'?'দোকান ভাড়া রেজিস্টার':'বাসা ভাড়া রেজিস্টার';

 let rows=list.map(t=>{
  let history=db.payments.filter(p=>p.tenant===t.id)
   .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));

  let historyRows=history.map(p=>`
   <tr>
    <td>${esc(p.date||'—')}</td>
    <td>${esc(p.receiptNo||'—')}
    }</td>
    <td>${esc(p.month||'—')}</td>
    <td>${money(p.amount)}</td>
   </tr>
  `).join('');

  return `
   <tr>
    <td>${esc(t.accountNo||'—')}</td>
    <td>${esc(t.meterNo||'—')}</td>
    <td>${esc(room(t))}</td>
    <td>${money(t.rent)}</td>
    <td>${money(t.deposit)}</td>
    ${type==='shop'?`<td>${esc(t.term||'—')}</td>`:''}
    <td>${esc(t.name||'—')}</td>
    <td>${esc(t.fatherName||'—')}</td>
    <td>${esc(t.phone||'—')}</td>
    <td>${esc(t.entryDate||'—')}</td>
   </tr>
   <tr>
    <td colspan="${type==='shop'?10:9}">
     <b>লেনদেনের ইতিহাস</b>
     <table class="history">
      <tr><th>তারিখ</th><th>রসিদ নম্বর</th><th>মাসের নাম</th><th>ভাড়ার পরিমাণ</th></tr>
      ${historyRows||'<tr><td colspan="4">কোনো লেনদেন নেই</td></tr>'}
     </table>
    </td>
   </tr>
  `;
 }).join('');

 let leftHeaders=`
  <th>হিসাব নম্বর</th><th>মিটার নম্বর</th>
  <th>${type==='shop'?'রুম নম্বর':'বাসা নম্বর'}</th>
  <th>ভাড়ার পরিমাণ</th><th>জামানত</th>
  ${type==='shop'?'<th>মেয়াদ</th>':''}
 `;

 let rightHeaders=`
  <th>নাম</th><th>পিতার নাম</th>
  <th>মোবাইল নম্বর</th><th>তারিখ</th>
 `;

 printHTML(`
  <h2 style="text-align:center">সুফিয়া কমপ্লেক্স</h2>
  <p style="text-align:center">ধুনট, বগুড়া।</p>
  <h3 style="text-align:center">${title}</h3>
  <table class="register-table">
   <tr>${leftHeaders}${rightHeaders}</tr>
   ${rows||`<tr><td colspan="${type==='shop'?10:9}">কোনো তথ্য নেই</td></tr>`}
  </table>
  <style>
   .register-table{width:100%;border-collapse:collapse;font-size:10px}
   .register-table th,.register-table td{border:1px solid #555;padding:5px}
   .register-table th{background:#eee;text-align:center}
   .history{width:100%;border-collapse:collapse;margin-top:5px}
   .history th,.history td{border:1px solid #888;padding:4px}
   @media print{.register-table{font-size:9px}}
  </style>
 `);
}

window.printRegister=printRegister;

/* ভাড়াটিয়ার বিস্তারিত */
function profile(id,source='register'){
 let t=findTenant(id);
 if(!t)return;

 let b=totals(id);
 let type=tenantType(t);

 let bills=db.charges.filter(c=>c.tenant===id)
  .sort((a,b)=>String(b.month||'').localeCompare(String(a.month||'')));

 let payments=db.payments.filter(p=>p.tenant===id)
  .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));

 let billRows=bills.map(c=>{
  let paid=billPaid(c);
  let discount=waived(c);
  let due=Number(c.amount)-paid-discount;

  return `
   <tr>
    <td>${esc(c.month||'—')}</td>
    <td>${esc(c.type||'ভাড়া')}</td>
    <td>${money(c.amount)}</td>
    <td>${money(paid)}</td>
    <td>${money(Math.max(0,due))}</td>
   </tr>
  `;
 }).join('');

 let paymentRows=payments.map(p=>`
  <tr>
   <td>${esc(p.date||'—')}</td>
   <td>${esc(p.receiptNo||'—')}</td>
   <td>${esc(p.month||'—')}</td>
   <td>${money(p.amount)}</td>
   <td>
    <button class="smallbtn" onclick="printReceipt('${p.id}')">রসিদ</button>
   </td>
  </tr>
 `).join('');

 $('#modalBody').innerHTML=`
  <h2>${esc(t.name)}</h2>

  ${source==='register'?`
   <div class="actions" style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0">
    <button type="button" onclick="editTenant('${t.id}')">সম্পাদনা</button>
    <button type="button" onclick="addAdvance('${t.id}')">অগ্রিম ভাড়া</button>
    <button type="button" class="warning"
     onclick="setTenantActive('${t.id}',${t.active===false?'true':'false'})">
     ${t.active===false?'হিসাব চালু করুন':'হিসাব বন্ধ করুন'}
    </button>
   </div>
  `:''}

  <hr>

  <h3>ভাড়াটিয়ার তথ্য</h3>
  <p>হিসাব নম্বর: ${esc(t.accountNo||'—')}</p>
  <p>নাম: ${esc(t.name||'—')}</p>
  <p>মিটার নম্বর: ${esc(t.meterNo||'—')}</p>
  <p>${type==='shop'?'রুম':'বাসা'} নম্বর: ${esc(room(t))}</p>
  <p>হিসাবের অবস্থা: <b>${t.active===false?'বন্ধ':'চালু'}</b></p>
  <p>পিতার নাম: ${esc(t.fatherName||'—')}</p>
  <p>মোবাইল: ${esc(t.phone||'—')}</p>
  <p>ঠিকানা: ${esc(t.address||'—')}</p>
  <p>জাতীয় পরিচয়পত্র: ${esc(t.nid||'—')}</p>
  <p>মাসিক ভাড়া: ${money(t.rent)}</p>
  <p>জামানত: ${money(t.deposit)}</p>
  ${type==='shop'?`<p>মেয়াদ: ${esc(t.term||'—')}</p>`:''}

  <hr>

  <h3>হিসাবের সারাংশ</h3>
  <p>মোট বিল: ${money(b.charge+waiversTotal(id))}</p>
  <p>আদায়: ${money(b.paid)}</p>
  <p>বকেয়া: ${money(Math.max(0,b.due))}</p>

  <hr>

  <h3>বিলের ইতিহাস</h3>
  <div style="overflow-x:auto">
   <table style="width:100%;border-collapse:collapse">
    <tr>
     <th>মাস</th><th>বিবরণ</th><th>বিল</th>
     <th>আদায়</th><th>বকেয়া</th>
    </tr>
    ${billRows||'<tr><td colspan="5">কোনো বিল নেই।</td></tr>'}
   </table>
  </div>

  <hr>

  <h3>আদায় ও রসিদের ইতিহাস</h3>
  <div style="overflow-x:auto">
   <table style="width:100%;border-collapse:collapse">
    <tr>
     <th>তারিখ</th><th>রসিদ নম্বর</th>
     <th>মাস</th><th>আদায়</th><th>রসিদ</th>
    </tr>
    ${paymentRows||'<tr><td colspan="5">কোনো আদায়ের তথ্য নেই।</td></tr>'}
   </table>
  </div>

  <hr>

  <button type="button" class="secondary"
   onclick="showStatementFor('${t.id}')">সম্পূর্ণ হিসাব বিবরণী</button>

  <div style="margin-top:16px">
   <button type="button" onclick="printTenantDetails('${t.id}')">
    প্রিন্ট
   </button>
  </div>
 `;

 $('#modal').hidden=false;
}

/* বিস্তারিত তথ্য প্রিন্ট */
function printTenantDetails(id){
 let t=findTenant(id);
 if(!t)return;

 let b=totals(id);
 let type=tenantType(t);

 let bills=db.charges.filter(c=>c.tenant===id)
  .sort((a,b)=>String(a.month||'').localeCompare(String(b.month||'')));

 let payments=db.payments.filter(p=>p.tenant===id)
  .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));

 let billRows=bills.map(c=>{
  let paid=billPaid(c);
  let due=Number(c.amount)-paid-waived(c);

  return `<tr>
   <td>${esc(c.month||'—')}</td>
   <td>${esc(c.type||'ভাড়া')}</td>
   <td>${money(c.amount)}</td>
   <td>${money(paid)}</td>
   <td>${money(Math.max(0,due))}</td>
  </tr>`;
 }).join('');

 let paymentRows=payments.map(p=>`
  <tr>
   <td>${esc(p.date||'—')}</td>
   <td>${esc(p.receiptNo||'—')}</td>
   <td>${esc(p.month||'—')}</td>
   <td>${money(p.amount)}</td>
  </tr>
 `).join('');

 printHTML(`
  <h2>সুফিয়া কমপ্লেক্স</h2>
  <p style="text-align:center">ধুনট, বগুড়া।</p>
  <h3 style="text-align:center">ভাড়াটিয়ার বিস্তারিত তথ্য</h3>

  <h3>ব্যক্তিগত তথ্য</h3>
  <p>হিসাব নম্বর: ${esc(t.accountNo||'—')}</p>
  <p>নাম: ${esc(t.name||'—')}</p>
  <p>পিতার নাম: ${esc(t.fatherName||'—')}</p>
  <p>মোবাইল: ${esc(t.phone||'—')}</p>
  <p>ঠিকানা: ${esc(t.address||'—')}</p>
  <p>জাতীয় পরিচয়পত্র: ${esc(t.nid||'—')}</p>
  <p>মিটার নম্বর: ${esc(t.meterNo||'—')}</p>
  <p>${type==='shop'?'রুম':'বাসা'} নম্বর:
  <button id="confirmPaymentDate">ঠিক আছে</button>
   </div>
  </div>
 `;

 document.body.appendChild(wrap);

 $('#paymentDatePicker',wrap).value=localToday();
 $('#paymentReceiptNo',wrap).value=nextReceiptNo();

 $('#cancelPaymentDate',wrap).onclick=()=>wrap.remove();

 $('#confirmPaymentDate',wrap).onclick=()=>{
  const date=$('#paymentDatePicker',wrap).value;
  const receiptNo=$('#paymentReceiptNo',wrap).value.trim();

  if(!date||!receiptNo){
   alert('তারিখ ও রসিদ নম্বর দিন।');
   return;
  }

  wrap.remove();

  db.payments.push({
   id:uid(),
   tenant:t.id,
   charge:c.id,
   date,
   receiptNo,
   month:c.month,
   amount:n,
   type:'ভাড়া'
  });

  save();
  renderBills();
  printReceipt(db.payments[db.payments.length-1].id);
 };
}

function printReceipt(id){
 let p=db.payments.find(x=>x.id===id);
 if(!p)return;

 let t=findTenant(p.tenant);
 if(!t)return;

 const token=p.qrToken||p.qr_token||'';
 const verifyUrl=token
  ?`${location.origin}${location.pathname}?receipt=${encodeURIComponent(token)}`
  :'';

 const qr=verifyUrl
  ?`<img class="receipt-qr" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(verifyUrl)}" alt="QR">`
  :'';

 const copy=`
  <div class="receipt-paper">
   <h3>সুফিয়া কমপ্লেক্স</h3>
   <p style="text-align:center">ধুনট, বগুড়া।</p>
   <h3>ভাড়া আদায়ের রসিদ</h3>
   <p>রসিদ নম্বর: ${esc(p.receiptNo||'—')}</p>
   <p>তারিখ: ${esc(p.date||'—')}</p>
   <div class="receipt-layout">
    <div class="receipt-details">
     <p>নাম: ${esc(t.name||'—')}</p>
     <p>হিসাব নম্বর: ${esc(t.accountNo||'—')}</p>
     <p>রুম/বাসা: ${esc(room(t))}</p>
     <p>মাস: ${esc(p.month||'—')}</p>
     <p>আদায়ের পরিমাণ: ${money(p.amount)}</p>
     <p>এই রসিদটি ভাড়াটিয়া পোর্টাল হতে তৈরি, কোন স্বাক্ষর প্রয়োজন নেই</p>
    </div>
    ${qr}
   </div>
  </div>
 `;

 printHTML(copy+copy);
}

/* ===== অগ্রিম ভাড়া ===== */
function addAdvance(id){
 let t=findTenant(id);
 if(!t)return;

 const amount=Number(prompt('অগ্রিম ভাড়ার পরিমাণ লিখুন'));
 if(!amount||amount<=0)return;

 const date=localToday();
 const month=monthNow();

 db.payments.push({
  id:uid(),
  tenant:id,
  date,
  receiptNo:nextReceiptNo(),
  month,
  amount,
  type:'অগ্রিম'
 });

 save();
 profile(id);
 alert('অগ্রিম ভাড়া সংরক্ষণ হয়েছে।');
}

/* ===== হিসাব বিবরণী ===== */
function showStatementFor(id){
 let t=findTenant(id);
 if(!t)return;

 let charges=db.charges.filter(c=>c.tenant===id);
 let payments=db.payments.filter(p=>p.tenant===id);

 let totalBill=charges.reduce((s,c)=>s+Number(c.amount||0),0);
 let totalPaid=payments.reduce((s,p)=>s+Number(p.amount||0),0);

 printHTML(`
  <h2>সুফিয়া কমপ্লেক্স</h2>
  <h3 style="text-align:center">সম্পূর্ণ হিসাব বিবরণী</h3>
  <p>নাম: ${esc(t.name)}</p>
  <p>হিসাব নম্বর: ${esc(t.accountNo||'—')}</p>
  <p>মোট বিল: ${money(totalBill)}</p>
  <p>মোট আদায়: ${money(totalPaid)}</p>
  <p>বকেয়া: ${money(Math.max(0,totalBill-totalPaid))}</p>
 `);
}

/* ===== রিপোর্ট ===== */
function renderReports(){
 const host=$('#reportList');
 if(!host)return;

 const selected=$('#reportMonth')?.value||monthNow();

 const payments=db.payments.filter(p=>
  String(p.month||'').slice(0,7)===selected&&p.type==='ভাড়া'
 ).sort((a,b)=>
  String(a.date||'').localeCompare(String(b.date||''))
 );

 const total=payments.reduce((s,p)=>s+Number(p.amount||0),0);

 host.innerHTML=`
  <div class="card">
   <h3>মাসিক আদায় রিপোর্ট</h3>
   <p>মাস: ${esc(selected)}</p>
   <p>মোট আদায়: <b>${money(total)}</b></p>
   <button type="button" onclick="printMonthlyReport('${selected}')">প্রিন্ট</button>
  </div>
  ${payments.map(p=>`
   <div class="bill">
    ${esc(tname(p.tenant))} —
    ${esc(p.receiptNo||'—')} —
    ${money(p.amount)}
   </div>
  `).join('')||'<p>এই মাসে কোনো আদায় নেই।</p>'}
 `;
}

function printMonthlyReport(month){
 const payments=db.payments.filter(p=>
  String(p.month||'').slice(0,7)===month&&p.type==='ভাড়া'
 );

 const total=payments.reduce((s,p)=>s+Number(p.amount||0),0);

 printHTML(`
  <h2>সুফিয়া কমপ্লেক্স</h2>
  <h3 style="text-align:center">মাসিক আদায় রিপোর্ট</h3>
  <p>মাস: ${esc(month)}</p>
  <p>মোট আদায়: ${money(total)}</p>
  <table>
   <tr><th>তারিখ</th><th>হিসাব</th><th>নাম</th><th>রসিদ</th><th>পরিমাণ</th></tr>
   ${payments.map(p=>{
    const t=findTenant(p.tenant);
    return `<tr>
     <td>${esc(p.date||'—')}</td>
     <td>${esc(t?.accountNo||'—')}</td>
     <td>${esc(t?.name||'—')}</td>
     <td>${esc(p.receiptNo||'—')}</td>
     <td>${money(p.amount)}</td>
    </tr>`;
   }).join('')}
  </table>
 `);
}
</div>
 `;
}

function printReceipt(id){
 let p=db.payments.find(x=>x.id===id);
 if(!p)return;

 printHTML(
  receiptMarkup(p,'ভাড়াটিয়ার কপি')+
  receiptMarkup(p,'মালিকের কপি')
 );
}

/* ===== হিসাব বিবরণী ===== */
function monthLabel(m){
 let [y,n]=m.split('-');

 return [
  'জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন',
  'জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'
 ][Number(n)-1]+' '+y;
}

function statementHTML(id){
 let cs=db.charges.filter(c=>c.tenant===id);
 let ws=db.waivers.filter(w=>w.tenant===id);
 let ps=db.payments.filter(p=>p.tenant===id);

 let months=[...new Set([...cs,...ws,...ps].map(x=>x.month))]
  .filter(Boolean).sort();

 let rows=months.map(m=>{
  let bill=cs.filter(x=>x.month===m)
   .reduce((s,x)=>s+Number(x.amount),0);

  let waive=ws.filter(x=>x.month===m)
   .reduce((s,x)=>s+Number(x.amount),0);

  let paid=ps.filter(x=>x.month===m)
   .reduce((s,x)=>s+Number(x.amount),0);

  return `
   <tr>
    <td>${monthLabel(m)}</td>
    <td>${money(bill)}</td>
    <td>${money(waive)}</td>
    <td>${money(paid)}</td>
    <td>${money(bill-waive-paid)}</td>
    <td>${ps.filter(x=>x.month===m).map(x=>esc(x.receiptNo)).join(', ')||'—'}</td>
   </tr>
  `;
 }).join('');

 return `
  <table>
   <tr>
    <th>মাস</th><th>মোট বিল</th><th>ছাড়</th>
    <th>আদায়</th><th>বকেয়া</th><th>রসিদ নম্বর</th>
   </tr>
   ${rows}
  </table>
 `;
}

function renderStatement(){
 let id=$('#statementTenant')?.value;

 if(!$('#statementView'))return;

 if(!id){
  $('#statementView').innerHTML='<p>ভাড়াটিয়া নির্বাচন করুন।</p>';
  return;
 }

 let t=findTenant(id);
 let b=totals(id);

 $('#statementView').innerHTML=`
  <div class="card">
   <h3>${esc(t?.name||'')} — ${esc(room(t||{}))}</h3>
   <p>
    মোট বিল: ${money(b.charge+waiversTotal(id))} |
    ছাড়: ${money(waiversTotal(id))} |
    আদায়: ${money(b.paid)} |
    বকেয়া: ${money(Math.max(0,b.due))}
   </p>
   ${statementHTML(id)}
   <button onclick="printStatement('${id}')">বিবরণী প্রিন্ট</button>
  </div>
 `;
}

function printStatement(id){
 let t=findTenant(id);
 if(!t)return;

 printHTML(`
  <h2>ভাড়াটিয়ার হিসাব বিবরণী</h2>
  <p>${esc(t.name)} | রুম: ${esc(room(t))}</p>
  ${statementHTML(id)}
 `);
}

function showStatementFor(id){
 $('#modal').hidden=true;
 showTab('statements');
 $('#statementTenant').value=id;
 renderStatement();
}

/* ===== বিবিধ বিল ও পুরোনো সংরক্ষিত তথ্য ===== */
function renderExtra(){
 if(!$('#extraList'))return;

 let ws=db.waivers||[];

 $('#extraList').innerHTML=ws.length
  ?'<h3>সংরক্ষিত তথ্য</h3>'+ws.map(w=>`
    <div class="bill">
     ${esc(tname(w.tenant))} |
     ${esc(w.month)} |
     ${money(w.amount)} |
     ${esc(w.reason||'')}
     <button class="smallbtn danger" onclick="deleteWaiver('${w.id}')">মুছুন</button>
    </div>
   `).join('')
  :'';
}

function deleteWaiver(id){
 if(!confirm('এই সংরক্ষিত তথ্য মুছে ফেলবেন?'))return;

 db.waivers=db.waivers.filter(w=>w.id!==id);
 save();
}

if($('#miscForm')){
 $('#miscForm').onsubmit=e=>{
  e.preventDefault();

  let tenant=$('#miscTenant').value;
  let month=$('#miscMonth').value;
  let title=$('#miscTitle').value.trim();
  let amount=Number($('#miscAmount').value);

  if(!tenant||!month||!title||amount<=0)return;

  db.charges.push({
   id:uid(),
   tenant,
   month,
   type:'বিবিধ: '+title,
   amount
  });

  save();
  e.target.reset();

  alert('বিবিধ বিল যোগ হয়েছে');
 };
}

if($('#waiverForm')){
 $('#waiverForm').onsubmit=e=>{
  e.preventDefault();

  let tenant=$('#waiverTenant').value;
  let month=$('#waiverMonth').value;
  let amount=Number($('#waiverAmount').value);

  if(!tenant||!month||amount<=0)return;

  let available=
   db.charges.filter(c=>c.tenant===tenant&&c.month===month)
    .reduce((s,c)=>s+Number(c.amount),0)
   -db.payments.filter(p=>p.tenant===tenant&&p.month===month)
    .reduce((s,p)=>s+Number(p.amount),0)
   -db.waivers.filter(w=>w.tenant===tenant&&w.month===month)
    .reduce((s,w)=>s+Number(w.amount),0);

  if(amount>available)
   return alert('পরিমাণ ওই মাসের অবশিষ্ট বিলের চেয়ে বেশি হতে পারবে না');

  db.waivers.push({
   id:uid(),
   tenant,
   month,
   amount,
   reason:$('#waiverReason').value.trim(),
   type:'সব'
  });

  save();
  e.target.reset();

  alert('তথ্য সংরক্ষণ হয়েছে');
 };
}

function refreshMonths(){
 let opts=[];
 let d=new Date();

 for(let i=0;i<24;i++){
  let x=new Date(d.getFullYear(),d.getMonth()-i,1);
  let m=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0');

  opts.push(`<option value="${m}">${monthLabel(m)}</option>`);
 }

 if($('#waiverMonth'))$('#waiverMonth').innerHTML=opts.join('');
 if($('#miscMonth'))$('#miscMonth').value=monthNow();
}

/* ===== মাসিক রিপোর্ট ===== */
function renderMonthlyReport(){
 if(!$('#monthlyReportView'))return;

 let selected=$('#reportMonth')?.value||monthNow();

 let payments=db.payments.filter(p=>
  String(p.month||'').slice(0,7)===selected&&p.type==='ভাড়া'
 ).sort((a,b)=>
  String(a.date||'').localeCompare(String(b.date||''))
 );

 let rows=payments.map(p=>{
  let t=findTenant(p.tenant)||{};

  return `
   <tr>
    <td>${esc(t.accountNo||'—')}</td>
    <td>${esc(t.name||'অজানা')}</td>
    <td>${esc(p.receiptNo||'—')}</td>
    <td>${money(p.amount)}</td>
    <td>${esc(p.date||'—')}</td>
   </tr>
  `;
 }).join('');

 let total=payments.reduce((s,p)=>s+Number(p.amount||0),0);

 $('#monthlyReportView').innerHTML=`
  <div class="monthly-report">
   <h2 style="text-align:center">সুফিয়া কমপ্লেক্স</h2>
   <p style="text-align:center">ধুনট, বগুড়া।</p>
   <h3 style="text-align:center">মাসিক ভাড়া আদায়ের রিপোর্ট</h3>
   <p><b>মাসের নাম:</b> ${esc(monthLabel(selected))}</p>
   <table style="width:100%;border-collapse:collapse">
    <thead>
     <tr>
      <th>হিসাব নম্বর</th><th>নাম</th><th>রসিদ নম্বর</th>
      <th>ভাড়ার পরিমাণ</th><th>তারিখ</th>
     </tr>
    </thead>
    <tbody>
     ${rows||'<tr><td colspan="5" style="text-align:center">এই মাসে কোনো ভাড়া আদায় পাওয়া যায়নি।</td></tr>'}
    </tbody>
    <tfoot>
     <tr>
      <th colspan="3" style="text-align:right">মোট আদায়</th>
      <th>${money(total)}</th><th></th>
     </tr>
    </tfoot>
   </table>
  </div>
 `;
}

function printMonthlyReport(){
 if(!$('#monthlyReportView'))return;

 renderMonthlyReport();

 printHTML(`
  <style>
   .monthly-report table{width:100%;border-collapse:collapse}
   .monthly-report th,.monthly-report td{border:1px solid #555;padding:8px;text-align:left}
   .monthly-report th{text-align:center}
  </style>
  ${$('#monthlyReportView').innerHTML}
 `);
}

/* ===== বাটন ও ফর্ম ===== */
if($('#printTenantList'))$('#printTenantList').onclick=printTenantList;

if($('#manualPaymentForm'))
 $('#manualPaymentForm').onsubmit=submitManualPayment;

if($('#manualMonth'))$('#manualMonth').value=monthNow();
if($('#manualDate'))$('#manualDate').value=localToday();

if($('#receiptSearch'))$('#receiptSearch').oninput=renderReceipts;
if($('#statementTenant'))$('#statementTenant').onchange=renderStatement;
if($('#miscMonth'))$('#miscMonth').value=monthNow();

if($('#reportMonth')){
 $('#reportMonth').value=monthNow();
 $('#reportMonth').onchange=renderMonthlyReport;
}

if($('#showMonthlyReport'))
 $('#showMonthlyReport').onclick=renderMonthlyReport;

if($('#printMonthlyReport'))
 $('#printMonthlyReport').onclick=printMonthlyReport;

if($('#printCert')){
 $('#printCert').onclick=()=>{
  let t=findTenant($('#certTenant').value);

  if(!t)return alert('আগে ভাড়াটিয়া যোগ করুন');

  printHTML(`
   <h2 style="text-align:center">প্রত্যয়নপত্র</h2>
   <p>
    এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${esc(t.name)},
    বাসা/রুম নম্বর ${esc(room(t))}-এ ভাড়াটিয়া হিসেবে বসবাস করছেন।
   </p>
   <p>বিষয়: ${esc($('#certPurpose').value)}</p>
   <p>প্রয়োজনীয় কাজে ব্যবহারের জন্য এই প্রত্যয়নপত্র প্রদান করা হলো।</p>
   <p style="margin-top:70px">
    তারিখ: ____________
    <span style="float:right">মালিকের স্বাক্ষর</span>
   </p>
  `);
 };
}

/* ব্যাকআপ */
if($('#backupBtn')){
 $('#backupBtn').onclick=()=>{
  let a=document.createElement('a');

  a.href=URL.createObjectURL(new Blob(
   [JSON.stringify(db,null,2)],
   {type:'application/json'}
  ));

  a.download='sufia-rent-backup.json';
  a.click();

  URL.revokeObjectURL(a.href);
 };
}

/* ব্যাকআপ ফিরিয়ে আনা */
if($('#restoreFile')){
 $('#restoreFile').onchange=e=>{
  let f=e.target.files[0];
  if(!f)return;

  let r=new FileReader();

  r.onload=()=>{
   try{
    let d=JSON.parse(r.result);

    if(!d.tenants||!d.charges||!d.payments)throw 0;

    if(!confirm('বর্তমান ডাটা প্রতিস্থাপন করবেন?'))return;

    db=d;

    db.tenants.forEach(t=>{
     if(t.active===undefined)t.active=true;
    });

    db.waivers||=[];
    db.units||=[];

    localStorage.setItem(KEY,JSON.stringify(db));

    render();

    alert('ব্যাকআপ ফিরিয়ে আনা হয়েছে');

   }catch{
    alert('সঠিক ব্যাকআপ ফাইল নয়');
   }
  };

  r.readAsText(f);
 };
}

/* লগইন তথ্য সংরক্ষণ */
if($('#saveLogin')){
 $('#saveLogin').onclick=()=>{
  if($('#newPhone').value.trim())
   db.admin.phone=$('#newPhone').value.trim();

  if($('#newPass').value)
   db.admin.password=$('#newPass').value;

  save();

  alert('লগইন তথ্য সংরক্ষণ হয়েছে');
 };
}

if($('#tenantSearch'))$('#tenantSearch').oninput=renderTenants;
if($('#clearTenant'))$('#clearTenant').onclick=clearForm;
if($('#closeModal'))$('#closeModal').onclick=()=>$('#modal').hidden=true;

/* মূল মেনু */
$$('nav [data-tab]').forEach(b=>{
 b.onclick=()=>showTab(b.dataset.tab);
});

/* লগইন ও লগআউট */
if($('#loginBtn')){
 $('#loginBtn').onclick=()=>{
  if(
   $('#loginPhone').value===db.admin.phone&&
   $('#loginPass').value===db.admin.password
  ){
   sessionStorage.setItem('rentLogged','1');
   start();
  }else{
   alert('মোবাইল বা পাসওয়ার্ড সঠিক নয়');
  }
 };
}

if($('#logoutBtn')){
 $('#logoutBtn').onclick=()=>{
  sessionStorage.removeItem('rentLogged');
  location.reload();
 };
}

/* ভাড়াটিয়া পোর্টালে তথ্য পাঠানোর বাটন */
if($('#tenantPortalSyncBtn')){
 $('#tenantPortalSyncBtn').onclick=syncTenantPortal;
}

function start(){
 $('#login').hidden=true;
 $('#app').hidden=false;
 $('#logoutBtn').hidden=false;

 const syncBtn=$('#tenantPortalSyncBtn');
 if(syncBtn)syncBtn.hidden=false;

 ensureBills();
 refreshMonths();
 render();
}

function hideLoggedInButtons(){
 if($('#logoutBtn'))$('#logoutBtn').hidden=true;
 if($('#tenantPortalSyncBtn'))$('#tenantPortalSyncBtn').hidden=true;
}

if(sessionStorage.getItem('rentLogged')){
 start();
}else{
 hideLoggedInButtons();
}

/* Service Worker */
if('serviceWorker'in navigator){
 window.addEventListener('load',()=>{
  navigator.serviceWorker.register('./sw.js');
 });
}

/* ===== Tenant Portal Sync ===== */
async function syncTenantPortal(){
 const key=prompt("গোপন ADMIN_KEY লিখুন:");
 if(!key)return;

 db.payments.forEach(ensureReceiptQrToken);

 localStorage.setItem(KEY,JSON.stringify(db));

 const tenants=activeTenants().map(t=>({
  id:String(t.id),
  accountNo:String(t.accountNo||"").trim(),
  name:t.name||"",
  phone:t.phone||"",
  room:room(t),
  unit:String(t.unit||""),
  address:t.address||"",
  rent:Number(t.rent)||0,
  active:t.active!==false
 }));

 const accountById=new Map(
  db.tenants.map(t=>[
   String(t.id),
   String(t.accountNo||"").trim()
  ])
 );

 const charges=db.charges.map(x=>({
  id:String(x.id),
  tenantId:String(x.tenant),
  accountNo:accountById.get(String(x.tenant))||"",
  month:x.month||"",
  amount:Number(x.amount)||0,
  title:x.type||"ভাড়া"
 })).filter(x=>x.accountNo);

 const payments=db.payments.map(x=>({
  id:String(x.id),
  tenantId:String(x.tenant),
  accountNo:accountById.get(String(x.tenant))||"",
  receiptNo:x.receiptNo||"",
  month:x.month||"",
  amount:Number(x.amount)||0,
  paidAt:x.date||"",
  qrToken:x.qrToken||""
 })).filter(x=>x.accountNo);

 const waivers=db.waivers.map(x=>({
  id:String(x.id),
  tenantId:String(x.tenant),
  accountNo:accountById.get(String(x.tenant))||"",
  month:x.month||"",
  amount:Number(x.amount)||0,
  reason:x.reason||"",
  type:x.type||""
 })).filter(x=>x.accountNo);

 try{
  const response=await fetch(SUFIA_PORTAL_URL+"/api/sync",{
   method:"POST",
   headers:{"Content-Type":"text/plain;charset=UTF-8"},
   body:JSON.stringify({
    adminKey:key,
    tenants,
    charges,
    payments,
    waivers
   })
  });

  const result=await response.json();

  if(!response.ok)
   throw new Error(
    (result.error||"সিঙ্ক ব্যর্থ")+" | "+
    (result.details||"বিস্তারিত পাওয়া যায়নি")
   );

  alert("সিঙ্ক সফল হয়েছে। ভাড়াটিয়া: "+result.tenants);

 }catch(error){
  alert("সিঙ্ক হয়নি: "+error.message);
 }
}

window.syncTenantPortal=syncTenantPortal;

/* ===== সংশোধনের আবেদন ব্যবস্থাপনা ===== */
(function () {
  const PORTAL = "https://sufia-tenant-portal.sufiacomplexdhunat.workers.dev";

  const page = document.querySelector("#correctionRequests");
  if (!page) return;

  const newList = page.querySelector("#correctionRequestList");
  const resolvedList = page.querySelector("#resolvedCorrectionList");
  const refreshButton = page.querySelector("#refreshCorrectionRequests");
  const tabButtons = [...page.querySelectorAll("[data-correction-tab]")];

  let cachedRequests = [];
 let adminKey = "";
  let loading = false;
  let searchText = "";

  const bnDigits = "০১২৩৪৫৬৭৮৯";

  function digits(value) {
    return String(value ?? "").replace(/[০-৯]/g, d =>
      String(bnDigits.indexOf(d))
    );
  }

  function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function applicationNo(r) {
    const value = r.application_no ?? r.applicationNo ?? r.id ?? "";
    return digits(value).padStart(3, "0");
  }

  function accountNo(r) {
    return r.account_no ?? r.accountNo ?? "—";
  }

  function getId(r) {
    return r.id ?? r.request_id ?? "";
  }

  function getAdminKey() {
    if (adminKey) return adminKey;

    const key = prompt("অ্যাডমিন কী লিখুন:");
    if (!key || !key.trim()) return "";

    adminKey = key.trim();
    return adminKey;
  }

  function parseData(value) {
    if (!value) return {};
    if (typeof value === "object") return value;

    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }

  function formatDate(value) {
    if (!value) return "—";

    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return safe(value);

    return d.toLocaleDateString("bn-BD", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  }

  function fieldLabel(key) {
    const labels = {
      name: "নাম",
      fatherName: "পিতার নাম",
      father_name: "পিতার নাম",
      phone: "মোবাইল নম্বর",
      mobile: "মোবাইল নম্বর",
      account_no: "হিসাব নম্বর",
      accountNo: "হিসাব নম্বর",
      room: "রুম নম্বর",
      roomNo: "রুম নম্বর",
      room_no: "রুম নম্বর",
      address: "ঠিকানা",
      nid: "জাতীয় পরিচয়পত্র নম্বর",
      rent: "ভাড়ার পরিমাণ",
      meter: "মিটার নম্বর"
    };

    return labels[key] || key;
  }

  function displayValue(value) {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "object") return safe(JSON.stringify(value));
    return safe(value);
  }

  /* Worker-এর decision ফিল্ডকে অগ্রাধিকার */
  function isPending(r) {
    const decision = String(r.decision ?? "").trim().toLowerCase();

    if (decision === "pending") return true;
    if (decision === "approved" || decision === "rejected") return false;

    const status = String(r.status ?? "").trim().toLowerCase();

    return [
      "নতুন",
      "নতুন আবেদন",
      "অপেক্ষমাণ",
      "অপেক্ষমান",
      "উত্তর দেওয়া হয়েছে"
    ].includes(status);
  }

  const cellStyle = `
    border:1px solid #cbd5e1;
    padding:7px 9px;
    text-align:left;
    white-space:nowrap;
    vertical-align:middle;
  `;

  function correctionTable(r) {
    const oldData = parseData(r.old_data ?? r.oldData);
    const newData = parseData(r.new_data ?? r.newData);

    const keys = [...new Set([
      ...Object.keys(oldData),
      ...Object.keys(newData)
    ])].filter(key =>
      JSON.stringify(oldData[key]) !== JSON.stringify(newData[key])
    );

    if (!keys.length) {
      return `<p style="padding:10px;color:#64748b">সংশোধনের তথ্য পাওয়া যায়নি।</p>`;
    }

    return `
      <div style="
        width:100%;
        max-width:100%;
        overflow-x:auto;
        overflow-y:hidden;
        -webkit-overflow-scrolling:touch;
        border:1px solid #cbd5e1;
        border-radius:7px;
      ">
        <table style="
          border-collapse:collapse;
          width:max-content;
          min-width:100%;
          font-size:12px;
          white-space:nowrap;
        ">
          <thead>
            <tr style="background:#e8f3ec">
              <th style="${cellStyle}">বিবরণ</th>
              <th style="${cellStyle}">বিদ্যমান তথ্য</th>
              <th style="${cellStyle}">চাহিত সংশোধন</th>
            </tr>
          </thead>
          <tbody>
            ${keys.map(key => `
              <tr>
                <td style="${cellStyle}">${safe(fieldLabel(key))}</td>
                <td style="${cellStyle}">${displayValue(oldData[key])}</td>
                <td style="${cellStyle}">${displayValue(newData[key])}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  /* সার্চ বার */
  let searchBox = page.querySelector("#correctionSearchInput");

  if (!searchBox) {
    searchBox = document.createElement("input");
    searchBox.id = "correctionSearchInput";
    searchBox.type = "search";
    searchBox.placeholder = "আবেদন নম্বর বা হিসাব নম্বর দিয়ে খুঁজুন";

    searchBox.style.cssText = `
      display:block;
      width:100%;
      box-sizing:border-box;
      padding:11px;
      margin:10px 0;
      border:1px solid #cbd5e1;
      border-radius:8px;
      font-size:14px;
      background:white;
    `;

    if (refreshButton && refreshButton.parentNode) {
      refreshButton.parentNode.insertBefore(searchBox, refreshButton);
    } else {
      page.insertBefore(searchBox, page.firstChild);
    }
  }

  searchBox.addEventListener("input", () => {
    searchText = digits(searchBox.value).trim().toLowerCase();
    renderRequests();
  });

  /* বিস্তারিত দেখানোর উইন্ডো */
  function ensureModal() {
    if (document.querySelector("#correctionDetailModal")) return;

    const modal = document.createElement("div");
    modal.id = "correctionDetailModal";

    modal.style.cssText = `
      display:none;
      position:fixed;
      inset:0;
      z-index:99999;
      background:rgba(15,23,42,.65);
      padding:10px;
      overflow-y:auto;
      box-sizing:border-box;
    `;

    modal.innerHTML = `
      <div style="
        background:white;
        width:100%;
        max-width:560px;
        margin:18px auto;
        border-radius:10px;
        padding:13px;
        box-sizing:border-box;
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          margin-bottom:12px;
        ">
          <strong style="font-size:17px">আবেদনের বিস্তারিত</strong>
          <button type="button" id="closeCorrectionDetail"
            style="border:0;background:#fee2e2;color:#991b1b;padding:7px 12px;border-radius:6px">
            বন্ধ করুন
          </button>
        </div>
        <div id="correctionDetailContent"></div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector("#closeCorrectionDetail").onclick = () => {
      modal.style.display = "none";
    };

    modal.addEventListener("click", e => {
     if (e.target === modal) modal.style.display = "none";
    });
  }

  function showDetail(id) {
    const r = cachedRequests.find(x =>
      String(getId(x)) === String(id)
    );

    if (!r) {
      alert("আবেদনের তথ্য পাওয়া যায়নি।");
      return;
    }

    ensureModal();

    const pending = isPending(r);
    const reply = r.reply ?? "";

    const statusText =
      r.status ||
      (r.decision === "approved" ? "অনুমোদিত" :
       r.decision === "rejected" ? "বাতিল" : "অপেক্ষমাণ");

    const content = document.querySelector("#correctionDetailContent");

    content.innerHTML = `
      <div style="
        display:grid;
        grid-template-columns:1fr 1fr;
        gap:9px;
        font-size:13px;
        margin-bottom:14px;
      ">
        <div><b>আবেদন নম্বর:</b> ${safe(applicationNo(r))}</div>
        <div><b>হিসাব নম্বর:</b> ${safe(accountNo(r))}</div>
        <div><b>বিষয়:</b> তথ্য সংশোধন</div>
        <div><b>তারিখ:</b> ${safe(formatDate(r.created_at))}</div>
        <div style="grid-column:1/-1">
          <b>আবেদনের অবস্থা:</b> ${safe(statusText)}
        </div>
      </div>

      <h4 style="font-size:14px;margin:12px 0 8px">সংশোধনের বিবরণ</h4>

      ${correctionTable(r)}

      <section style="
        margin-top:15px;
        padding:11px;
        border:1px solid #cbd5e1;
        border-radius:8px;
      ">
        <h4 style="margin:0 0 8px;font-size:14px">মন্তব্য</h4>

        <div style="
          font-size:13px;
          line-height:1.6;
          white-space:pre-wrap;
          margin-bottom:10px;
        ">${reply ? safe(reply) : "এখনো কোনো মন্তব্য দেওয়া হয়নি।"}</div>

        <label for="correctionCommentInput"
          style="display:block;font-size:13px;margin-bottom:5px">
          মন্তব্য লিখুন
        </label>

        <textarea id="correctionCommentInput" rows="3"
          placeholder="মন্তব্য লিখুন..."
          style="
            width:100%;
            box-sizing:border-box;
            padding:9px;
            border:1px solid #cbd5e1;
            border-radius:6px;
            font:inherit;
            font-size:13px;
          "></textarea>

        <button type="button" id="sendCorrectionComment"
          style="
            margin-top:8px;
            background:#166534;
            color:white;
            border:0;
            border-radius:6px;
            padding:9px 14px;
            font-size:13px;
          ">মন্তব্য পাঠান</button>
      </section>

      ${pending ? `
        <div style="display:flex;gap:8px;margin-top:14px">
          <button type="button" id="approveCorrection"
            style="flex:1;background:#15803d;color:white;border:0;border-radius:6px;padding:10px">
            অনুমোদন
          </button>
          <button type="button" id="rejectCorrection"
            style="flex:1;background:#b91c1c;color:white;border:0;border-radius:6px;padding:10px">
            প্রত্যাখ্যান
          </button>
        </div>
      ` : ""}
    `;

    document.querySelector("#correctionDetailModal").style.display = "block";

    document.querySelector("#sendCorrectionComment").onclick = () => {
      const comment = document.querySelector("#correctionCommentInput").value.trim();

      if (!comment) {
        alert("মন্তব্য লিখুন।");
        return;
      }

      sendReply(getId(r), comment);
    };

    if (pending) {
      document.querySelector("#approveCorrection").onclick = () =>
        sendDecision(getId(r), "approved");

      document.querySelector("#rejectCorrection").onclick = () =>
        sendDecision(getId(r), "rejected");
    }
  }

  /* তালিকা তৈরি */
  function renderRequests() {
    if (!newList || !resolvedList) return;

    const filtered = cachedRequests.filter(r => {
      if (!searchText) return true;

      const values = [
        applicationNo(r),
        accountNo(r),
        r.name,
        r.tenant_name
      ];

      return values.some(v =>
        digits(v).toLowerCase().includes(searchText)
      );
    });

    const pending = filtered.filter(isPending);
    const resolved = filtered.filter(r => !isPending(r));

    function makeRows(items) {
      if (!items.length) {
        return `
          <tr>
            <td colspan="3" style="text-align:center;padding:14px">
              কোনো আবেদন পাওয়া যায়নি।
            </td>
          </tr>
        `;
      }

      return items.map(r => `
        <tr>
          <td style="${cellStyle}">${safe(applicationNo(r))}</td>
          <td style="${cellStyle}">${safe(accountNo(r))}</td>
          <td style="${cellStyle}">
            <button type="button"
              data-correction-detail="${safe(getId(r))}"
              style="
                background:#166534;
                color:white;
                border:0;
                border-radius:5px;
                padding:6px 10px;
                font-size:12px;
                white-space:nowrap;
              ">বিস্তারিত</button>
          </td>
        </tr>
      `).join("");
    }

    function makeTable(items) {
      return `
        <div style="width:100%;max-width:100%;overflow-x:auto">
          <table style="
            width:100%;
            min-width:290px;
            border-collapse:collapse;
            font-size:12px;
            white-space:nowrap;
          ">
            <thead>
              <tr style="background:#e8f3ec">
                <th style="${cellStyle}">আবেদন নম্বর</th>
                <th style="${cellStyle}">হিসাব নম্বর</th>
                <th style="${cellStyle}">বিস্তারিত</th>
              </tr>
            </thead>
            <tbody>${makeRows(items)}</tbody>
          </table>
        </div>
      `;
    }

    newList.innerHTML = makeTable(pending);
    resolvedList.innerHTML = makeTable(resolved);
  }

  /* Worker থেকে আবেদন আনা */
  async function loadRequests() {
    if (loading) return;

    const key = getAdminKey();
    if (!key) return;

    loading = true;

    if (refreshButton) refreshButton.disabled = true;

    try {
      const response = await fetch(PORTAL + "/api/admin/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminKey: key })
      });

      const data = await response.json();

      if (!response.ok || data.error || data.success === false) {
        if (response.status === 401) adminKey = "";
        throw new Error(data.error || data.message || "আবেদন লোড করা যায়নি।");
      }

      cachedRequests = Array.isArray(data.requests)
        ? data.requests
       : [];

      adminKey = key;
      renderRequests();

    } catch (error) {
      alert("আবেদন লোড করতে সমস্যা হয়েছে: " + error.message);
    } finally {
      loading = false;
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  /* অনুমোদন / প্রত্যাখ্যান */
  async function sendDecision(id, decision) {
    const question = decision === "approved"
      ? "আবেদনটি অনুমোদন করবেন?"
      : "আবেদনটি প্রত্যাখ্যান করবেন?";

    if (!confirm(question)) return;

    const key = getAdminKey();
    if (!key) return;

    try {
      const response = await fetch(PORTAL + "/api/admin/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminKey: key, id, decision })
      });

      const data = await response.json();

      if (!response.ok || data.error || data.success === false) {
        throw new Error(data.error || data.message || "সিদ্ধান্ত পাঠানো যায়নি।");
      }

      alert("সিদ্ধান্ত পাঠানো হয়েছে।");
      document.querySelector("#correctionDetailModal").style.display = "none";
      await loadRequests();

    } catch (error) {
      alert("সমস্যা হয়েছে: " + error.message);
    }
  }

  /* মন্তব্য পাঠানো */
  async function sendReply(id, reply) {
    const key = getAdminKey();
    if (!key) return;

    try {
      const response = await fetch(PORTAL + "/api/admin/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminKey: key, id, reply })
      });

      const data = await response.json();

      if (!response.ok || data.error || data.success === false) {
        throw new Error(data.error || data.message || "মন্তব্য পাঠানো যায়নি।");
      }

      alert("মন্তব্য পাঠানো হয়েছে।");
      document.querySelector("#correctionDetailModal").style.display = "none";
      await loadRequests();

    } catch (error) {
      alert("সমস্যা হয়েছে: " + error.message);
    }
  }

  /* ট্যাব পরিবর্তন */
  function showCorrectionTab(tab, shouldScroll = false) {
    const newPanel = page.querySelector("#newCorrectionRequests");
    const resolvedPanel = page.querySelector("#resolvedCorrectionRequests");

    if (newPanel) newPanel.classList.toggle("hidden", tab !== "new");
    if (resolvedPanel) resolvedPanel.classList.toggle("hidden", tab !== "resolved");

    tabButtons.forEach(button => {
      const active = button.dataset.correctionTab === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (shouldScroll) {
      page.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  page.addEventListener("click", event => {
    const detailButton = event.target.closest("[data-correction-detail]");

    if (detailButton) {
      showDetail(detailButton.dataset.correctionDetail);
      return;
    }

    const tabButton = event.target.closest("[data-correction-tab]");

    if (tabButton) {
      showCorrectionTab(tabButton.dataset.correctionTab, true);
    }
  });

  if (refreshButton) {
    refreshButton.addEventListener("click", loadRequests);
  }

  showCorrectionTab("new");
  loadRequests();
})();

/* ===== সুফিয়া কমপ্লেক্স: সম্পূর্ণ প্রত্যয়ন ব্যবস্থাপনা ===== */
(function(){
  const $c = id => document.getElementById(id);

  if(!$c('certNew')) return;

  // পুরোনো ডেটা অক্ষত রেখে প্রত্যয়ন ডেটা তৈরি
  db.certificates = Array.isArray(db.certificates)
    ? db.certificates : [];
  db.certificateLastMemo = db.certificateLastMemo || '';

  let selectedTenantId = '';

  function saveCertificates(){
    localStorage.setItem(KEY, JSON.stringify(db));
  }

  function clean(value){
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&':'&amp;',
      '<':'&lt;',
      '>':'&gt;',
      '"':'&quot;',
      "'":'&#39;'
    }[ch]));
}

  function digitsBn(value){
    return String(value ?? '').replace(/\d/g,
      n => '০১২৩৪৫৬৭৮৯'[Number(n)]);
  }

  function dateBn(value){
    if(!value) return '';
    const p = value.split('-');
    if(p.length !== 3) return value;
    return digitsBn(p[2] + '/' + p[1] + '/' + p[0]);
  }

  function fatherNameOf(t){
    return t.fatherName || t.father || t.fathersName || '';
  }

  function memoKey(value){
    return String(value || '').trim().toLowerCase();
  }

  function findCertificate(memo){
    return db.certificates.find(c =>
      memoKey(c.memo) === memoKey(memo)
    );
  }

  function getTenant(id){
    return db.tenants.find(t =>
      String(t.id) === String(id)
    ) || (typeof findTenant === 'function'
      ? findTenant(id) : null);
  }

  function renderLastMemo(){
    const el = $c('certLastMemo');
    if(!el) return;

    el.textContent = db.certificateLastMemo
      ? 'সর্বশেষ ব্যবহৃত স্মারক নম্বর: ' +
        db.certificateLastMemo
      : 'এখনো কোনো স্মারক নম্বর ব্যবহার হয়নি';
  }

  function renderIssued(){
    const box = $c('certIssuedList');
    if(!box) return;

    const q = bnToEn(
      ($c('certIssuedSearch')?.value || '').trim()
    );

    const list = [...db.certificates].reverse().filter(c =>
      !q || bnToEn(c.memo).includes(q)
    );

    if(!list.length){
      box.innerHTML =
        '<p class="muted">কোনো প্রত্যয়ন পাওয়া যায়নি।</p>';
      return;
    }

    box.innerHTML = list.map(c => `
      <div class="card" style="margin:10px 0">
        <b>স্মারক নম্বর: ${clean(c.memo)}</b>
        <p>তারিখ: ${dateBn(c.date)}</p>
        <p>ভাড়াটিয়া: ${clean(c.tenantName)}</p>
        <p>হিসাব নম্বর: ${clean(c.accountNo)}</p>
        <button type="button"
          data-cert-detail="${clean(c.id)}">
          বিস্তারিত
        </button>
        <button type="button" class="secondary"
          data-cert-print="${clean(c.id)}">
          পুনরায় প্রিন্ট
        </button>
      </div>
    `).join('');
  }

  function showCertTab(tab){
    ['new','issued','verify'].forEach(name => {
      const el = $c(
        'cert' + name.charAt(0).toUpperCase() + name.slice(1)
      );
      if(el) el.hidden = name !== tab;
    });

    document.querySelectorAll('[data-cert-tab]').forEach(btn => {
      btn.classList.toggle(
        'active', btn.dataset.certTab === tab
      );
    });

    if(tab === 'issued') renderIssued();
  }

  document.querySelectorAll('[data-cert-tab]').forEach(btn => {
    btn.addEventListener('click', () =>
      showCertTab(btn.dataset.certTab)
    );
  });

  // ===== হিসাব নম্বর দিয়ে ভাড়াটিয়া খোঁজা =====

  $c('certSearchInput').addEventListener('input', function(){
   min-width:55mm;
          font-size:15px;
          line-height:1.7;
        ">
          <div style="margin-bottom:35px">
            কর্তৃপক্ষের স্বাক্ষর
          </div>
          <div style="border-top:1px solid #000;padding-top:5px">
            সুফিয়া কমপ্লেক্স
          </div>
        </div>

      </div>
    `;

    const w = window.open('', '_blank');
    if(!w) return alert('প্রিন্ট পপআপ চালু করুন।');

    w.document.write(`
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8">
        <title>প্রত্যয়নপত্র</title>
        <style>
          @page { size:A4; margin:0; }
          body { margin:0; padding:0; }
        </style>
      </head>
      <body>
        ${html}
        <script>
          window.onload = function(){
            setTimeout(function(){
              window.print();
            }, 700);
          };
        <\/script>
      </body>
      </html>
    `);
    w.document.close();
  }

  // ===== বিস্তারিত ও পুনরায় প্রিন্ট =====

  document.addEventListener('click', function(e){
    const detail = e.target.closest('[data-cert-detail]');
    const print = e.target.closest('[data-cert-print]');

    if(detail){
      const rec = db.certificates.find(c =>
        String(c.id) === String(detail.dataset.certDetail)
      );
      if(!rec) return;

      alert(
        'স্মারক নম্বর: ' + rec.memo +
        '\nতারিখ: ' + dateBn(rec.date) +
        '\nভাড়াটিয়ার নাম: ' + rec.tenantName +
        '\nহিসাব নম্বর: ' + rec.accountNo +
        '\nবাসা/রুম: ' + rec.roomNo
      );
    }

    if(print){
      const rec = db.certificates.find(c =>
        String(c.id) === String(print.dataset.certPrint)
      );
      if(rec) printCertificate(rec);
    }
  });

  // ===== স্মারক নম্বর দিয়ে প্রত্যয়ন যাচাই =====

  $c('certVerifyBtn').addEventListener('click', function(){
    const memo = $c('certVerifyMemo').value.trim();
    const result = $c('certVerifyResult');

    if(!memo){
      result.innerHTML =
        '<p class="muted">স্মারক নম্বর লিখুন।</p>';
      return;
    }

    const rec = findCertificate(memo);

    if(!rec){
      result.innerHTML =
        '<div class="card">' +
        '<b>কোনো প্রত্যয়ন পাওয়া যায়নি।</b>' +
        '</div>';
      return;
    }

    result.innerHTML = `
      <div class="card">
        <h3>প্রত্যয়ন পাওয়া গেছে</h3>
        <p>স্মারক নম্বর: <b>${clean(rec.memo)}</b></p>
        <p>প্রত্যয়ন প্রদানের তারিখ: ${dateBn(rec.date)}</p>
        <p>ভাড়াটিয়ার নাম: ${clean(rec.tenantName)}</p>
        <p>হিসাব নম্বর: ${clean(rec.accountNo)}</p>
        <p>বাসা/রুম নম্বর: ${clean(rec.roomNo || '—')}</p>
        <p style="color:green;font-weight:bold">অবস্থা: বৈধ</p>
      </div>
    `;
  });

  $c('certIssuedSearch')?.addEventListener(
    'input', renderIssued
  );

  renderLastMemo();
  renderIssued();
  showCertTab('new');
})();

/* ===== অ্যাপ চালু ===== */
renderAll();
