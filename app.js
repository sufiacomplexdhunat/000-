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
 if(!t)return '—';

 // সংশোধিত রুম নম্বর সরাসরি থাকলে সেটিই দেখাবে
 if(t.roomOverride) return t.roomOverride;

 let old=db.units.find(u=>u.id===t.unit);

 return old ? old.unit : (t.unit || '—');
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
/* মাসভিত্তিক বকেয়া হিসাব */
function monthlyDue(id, month){
 let charge=db.charges
  .filter(x=>x.tenant===id&&x.month===month)
  .reduce((s,x)=>s+Number(x.amount||0),0);

 let waiver=db.waivers
  .filter(x=>x.tenant===id&&x.month===month)
  .reduce((s,x)=>s+Number(x.amount||0),0);

 let paid=db.payments
  .filter(x=>x.tenant===id&&x.month===month)
  .reduce((s,x)=>s+Number(x.amount||0),0);

 return Math.max(0,charge-waiver-paid);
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

 let now=new Date();
 let currentMonth=
  now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');

 let prevDue=0;
 let currentDue=0;

 activeTenants().forEach(t=>{
  const months=[...new Set(
   db.charges
    .filter(c=>c.tenant===t.id&&c.month)
    .map(c=>c.month)
  )];

  months.forEach(m=>{
   if(m<currentMonth){
    prevDue+=monthlyDue(t.id,m);
   }else if(m===currentMonth){
    currentDue+=monthlyDue(t.id,m);
   }
  });
 });

 if($('#sPrevDue'))
  $('#sPrevDue').textContent=money(prevDue);

 if($('#sCurrentDue'))
  $('#sCurrentDue').textContent=money(currentDue);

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
     <div>রুম নম্বর: ${esc(room(t))}</div>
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

 if(active){
  t.closedAt='';
 }else{
  t.closedAt=new Date().toISOString();
 }

 t.updatedAt=new Date().toISOString();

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
   updatedAt:new Date().toISOString(),
   accountNo,
   name:$('#name').value.trim(),
   fatherName:$('#fatherName')?.value.trim()||'',
   phone:$('#phone').value.trim(),
   address:$('#address').value.trim(),
   nid:$('#nid').value.trim(),
   meterNo:$('#meterNo')?.value.trim()||'',
   unit:$('#unit').value.trim(),
   roomOverride:$('#unit').value.trim(),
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
   if(i>=0){
    db.tenants[i]=t;
   }
  }else{
   // একই রুম/বাসার আগের বন্ধ হিসাব খোঁজা
   const previous = db.tenants
    .filter(x =>
     x.id !== t.id &&
     x.active === false &&
     !x.archived &&
     String(room(x)).trim() === String(room(t)).trim() &&
     !x.nextAccountNo
    )
    .sort((a,b) =>
     String(b.closedAt||'').localeCompare(String(a.closedAt||''))
    );

   if(previous.length === 1){
    previous[0].nextAccountNo = String(t.accountNo);
    t.previousAccountNo = String(previous[0].accountNo);
    previous[0].updatedAt = new Date().toISOString();
   }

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
    <td>${esc(p.receiptNo||'—')}</td>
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

${source==='register' && t.nextAccountNo?`
 <p style="text-align:center;color:#1E40AF;font-weight:bold;font-size:17px">
  পরবর্তী হিসাব নম্বর: ${esc(t.nextAccountNo)}
 </p>
`:''}

${source==='register' && t.previousAccountNo?`
 <p style="text-align:center;color:#15803D;font-weight:bold;font-size:17px">
  আগত হিসাব নম্বর: ${esc(t.previousAccountNo)}
 </p>
`:''}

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
  <p>${type==='shop'?'রুম':'বাসা'} নম্বর: ${esc(room(t))}</p>
  <p>মাসিক ভাড়া: ${money(t.rent)}</p>
  <p>জামানত: ${money(t.deposit)}</p>
  ${type==='shop'?`<p>মেয়াদ: ${esc(t.term||'—')}</p>`:''}
  <p>হিসাবের অবস্থা: ${t.active===false?'বন্ধ':'চালু'}</p>

  <h3>হিসাবের সারাংশ</h3>
  <p>মোট বিল: ${money(b.charge+waiversTotal(id))}</p>
  <p>মোট আদায়: ${money(b.paid)}</p>
  <p>মোট বকেয়া: ${money(Math.max(0,b.due))}</p>

  <h3>বিলের ইতিহাস</h3>
  <table>
   <tr><th>মাস</th><th>বিবরণ</th><th>বিল</th><th>আদায়</th><th>বকেয়া</th></tr>
   ${billRows||'<tr><td colspan="5">কোনো বিল নেই</td></tr>'}
  </table>

  <h3>আদায় ও রসিদের ইতিহাস</h3>
  <table>
   <tr><th>তারিখ</th><th>রসিদ নম্বর</th><th>মাস</th><th>আদায়</th></tr>
   ${paymentRows||'<tr><td colspan="4">কোনো আদায় নেই</td></tr>'}
  </table>
 `);
}

/* ===== প্রিন্ট ===== */
function printHTML(html){
 let w=window.open('','_blank');

 if(!w){
  alert('প্রিন্ট উইন্ডো খুলতে অনুমতি দিন। Chrome-এর Pop-ups অনুমতি চালু করে আবার চেষ্টা করুন।');
  return;
 }

 w.document.open();

 w.document.write(`<!doctype html>
 <html lang="bn">
 <head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <title>সুফিয়া কমপ্লেক্স - প্রিন্ট</title>
 <style>
 @page{size:A4;margin:12mm}
 *{box-sizing:border-box}
 body{font-family:system-ui,'Noto Sans Bengali',sans-serif;padding:0;color:#111}
 .receipt-paper{border:1px solid #333;padding:12px;height:125mm;margin-bottom:3mm;page-break-inside:avoid}
 .receipt-paper h3{text-align:center}
 .receipt-layout{display:grid;grid-template-columns:minmax(0,1fr) 30mm;gap:5mm;align-items:center;min-height:82mm}
 .receipt-details{min-width:0}
 .receipt-qr{width:28mm;height:28mm;object-fit:contain;justify-self:center}
 table{width:100%;border-collapse:collapse;font-size:12px}
 td,th{border:1px solid #777;padding:6px;text-align:left}
 h2{text-align:center}
 @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 </style>
 </head>
 <body>${html}</body>
 </html>`);

 w.document.close();
 w.focus();

 const imgs=[...w.document.images];

 Promise.all(imgs.map(img=>img.complete
  ?Promise.resolve()
  :new Promise(resolve=>{
   img.onload=resolve;
   img.onerror=resolve;
   setTimeout(resolve,5000);
  })
 )).then(()=>{
  try{if(!w.closed)w.print()}catch(e){}
 });
}

function printTenant(id){
 let t=findTenant(id);
 if(!t)return;

 printHTML(`
  <h2>ভাড়াটিয়ার তথ্য</h2>
  <p>নাম: ${esc(t.name)}</p>
  <p>হিসাব নম্বর: ${esc(t.accountNo||'—')}</p>
  <p>মিটার নম্বর: ${esc(t.meterNo||'—')}</p>
  <p>রুম/বাসা: ${esc(room(t))}</p>
  <p>পিতার নাম: ${esc(t.fatherName||'—')}</p>
  <p>মোবাইল: ${esc(t.phone||'—')}</p>
  <p>ঠিকানা: ${esc(t.address||'—')}</p>
  <p>এনআইডি: ${esc(t.nid||'—')}</p>
  <p>মাসিক ভাড়া: ${money(t.rent)}</p>
  <p>জামানত: ${money(t.deposit)}</p>
 `);
}

function printTenantList(){
 let rows=activeTenants().map((t,i)=>`
  <tr>
   <td>${i+1}</td>
   <td>${esc(t.name)}</td>
   <td>${esc(t.accountNo||'—')}</td>
   <td>${esc(room(t))}</td>
   <td>${esc(t.phone||'—')}</td>
   <td>${money(t.rent)}</td>
   <td>${t.active===false?'বন্ধ':'চালু'}</td>
  </tr>
 `).join('');

 printHTML(`
  <h2 style="text-align:center">সুফিয়া কমপ্লেক্স — ভাড়াটিয়া তালিকা</h2>
  <table>
   <tr>
    <th>ক্রম</th><th>নাম</th><th>হিসাব</th><th>রুম</th>
    <th>মোবাইল</th><th>ভাড়া</th><th>অবস্থা</th>
   </tr>
   ${rows}
  </table>
 `);
}

/* ===== রসিদ ===== */
function nextReceiptNo(){
 db.receiptSeq=(Number(db.receiptSeq)||0)+1;
 return 'A '+String(db.receiptSeq).padStart(3,'0');
}

function localToday(){
 let d=new Date();

 return d.getFullYear()+'-'+
  String(d.getMonth()+1).padStart(2,'0')+'-'+
  String(d.getDate()).padStart(2,'0');
}

function renderBills(){
 if(!document.getElementById('rentCollectionPanels')){
  const host=document.getElementById('billList');
  if(!host)return;

  host.outerHTML=`
   <div id="rentCollectionPanels">
    <div class="card">
     <label>হিসাব নম্বর দিয়ে খুঁজুন
      <input id="collectionSearch" type="search" placeholder="হিসাব নম্বর লিখুন">
     </label>
    </div>
    <div class="card">
     <h3>বিগত মাসের বকেয়া</h3>
     <div id="pastDueList"></div>
    </div>
    <div class="card">
     <h3>চলতি মাসের বকেয়া</h3>
     <div id="currentDueList"></div>
    </div>
   </div>
  `;

  $('#collectionSearch').addEventListener('input',renderBills);
 }

 const q=($('#collectionSearch')?.value||'').trim().toLowerCase();
 const currentMonth=monthNow();

 const unpaid=db.charges.map(c=>{
  const tenant=findTenant(c.tenant);

  return {
   ...c,
   paid:billPaid(c),
   waived:waived(c),
   account:tenant?.accountNo||'',
   archived:tenant?.archived===true,
   active:tenant?.active!==false
  };
 }).filter(c=>
  !c.archived&&c.active&&
  Number(c.amount)>c.paid+c.waived&&
  (!q||String(c.account).toLowerCase().includes(q))
 );

 const past=unpaid.filter(c=>c.month<currentMonth);
 const current=unpaid.filter(c=>c.month===currentMonth);

 const card=c=>`
  <div class="bill">
   <div class="row">
    <div>
     <b>${esc(tname(c.tenant))}</b>
     <div>
      হিসাব: ${esc(c.account||'—')} |
      ${esc(c.month||'—')} |
      ${esc(c.type||'ভাড়া')} |
      বিল ${money(c.amount)} |
      ছাড় ${money(c.waived)} |
      বাকি ${money(Number(c.amount)-c.paid-c.waived)}
     </div>
    </div>
    <button class="smallbtn" onclick="collect('${c.id}')">আদায়</button>
   </div>
  </div>
 `;

 $('#pastDueList').innerHTML=past.map(card).join('')||
  '<p>বিগত মাসের কোনো বকেয়া নেই।</p>';

 $('#currentDueList').innerHTML=current.map(card).join('')||
  '<p>চলতি মাসের কোনো বকেয়া নেই।</p>';
}

function collect(id){
 let c=db.charges.find(x=>x.id===id);
 if(!c)return;

 let t=findTenant(c.tenant);

 if(!t||t.active===false||t.archived)
  return alert('এই হিসাবটি বন্ধ আছে।');

 let left=Number(c.amount)-billPaid(c)-waived(c);
 let n=Number(prompt(`আদায়ের পরিমাণ লিখুন (সর্বোচ্চ ${left})`,left));

 if(!n||n<=0||n>left)return;

 let wrap=document.createElement('div');

 wrap.style.cssText='position:fixed;inset:0;background:#0008;z-index:9999;display:grid;place-items:center;padding:16px';

 wrap.innerHTML=`
  <div style="background:white;color:#17251c;padding:22px;border-radius:12px;width:min(360px,100%)">
   <h3>রসিদের তারিখ ও নম্বর</h3>
   <label>তারিখ
    <input id="paymentDatePicker" type="date" style="display:block;width:100%;padding:12px;margin:10px 0">
   </label>
   <label>রসিদ নম্বর
    <input id="paymentReceiptNo" type="text" style="display:block;width:100%;padding:12px;margin:10px 0">
   </label>
   <div class="actions">
    <button id="cancelPaymentDate" class="secondary">বাতিল</button>
    <button id="confirmPaymentDate">নিশ্চিত</button>
   </div>
  </div>
 `;

 document.body.append(wrap);

 let picker=wrap.querySelector('#paymentDatePicker');
 let ri=wrap.querySelector('#paymentReceiptNo');

 picker.value=localToday();
 ri.value='A '+String((Number(db.receiptSeq)||0)+1).padStart(3,'0');

 wrap.querySelector('#cancelPaymentDate').onclick=()=>wrap.remove();

 wrap.querySelector('#confirmPaymentDate').onclick=()=>{
  if(!picker.value||!ri.value.trim())
   return alert('তারিখ ও রসিদ নম্বর দিন');

  let no=ri.value.trim();
  let m=no.match(/^A\s*(\d+)$/i);

  if(m)db.receiptSeq=Math.max(Number(db.receiptSeq)||0,Number(m[1]));
  else db.receiptSeq=(Number(db.receiptSeq)||0)+1;

  let p={
   id:uid(),
   tenant:c.tenant,
   date:picker.value,
   month:c.month,
   type:c.type,
   amount:n,
   receiptNo:no
  };

  ensureReceiptQrToken(p);
  db.payments.push(p);

  wrap.remove();
  save();
  printReceipt(p.id);
 };
}

function submitManualPayment(e){
 e.preventDefault();

 let tenant=$('#manualTenant').value;
 let month=$('#manualMonth').value;
 let amount=Number($('#manualAmount').value);
 let date=$('#manualDate').value;
 let customNo=$('#manualReceiptNo').value.trim();

 let t=findTenant(tenant);

 if(!t||t.archived||t.active===false)
  return alert('চালু ভাড়াটিয়া নির্বাচন করুন।');

 if(!month||!date||!Number.isFinite(amount)||amount<=0)
  return alert('সব তথ্য সঠিকভাবে দিন');

 let c=db.charges.find(x=>
  x.tenant===tenant&&x.month===month&&x.type==='ভাড়া'
 );

 if(!c){
  if(Number(t.rent||0)<=0)
   return alert('এই ভাড়াটিয়ার মাসিক ভাড়া নির্ধারণ করা নেই।');

  c={
   id:uid(),
   tenant,
   month,
   type:'ভাড়া',
   amount:Number(t.rent)
  };

  db.charges.push(c);
 }

 let left=Number(c.amount)-billPaid(c)-waived(c);

 if(left<=0)return alert('নির্বাচিত মাসের ভাড়া সম্পূর্ণ আদায় হয়েছে।');

 if(amount>left)
  return alert('আদায়ের পরিমাণ বকেয়া '+money(left)+' টাকার বেশি হতে পারবে না।');

 let no=customNo||('A '+String((Number(db.receiptSeq)||0)+1).padStart(3,'0'));
 let m=no.match(/^A\s*(\d+)$/i);

 if(m)db.receiptSeq=Math.max(Number(db.receiptSeq)||0,Number(m[1]));
 else if(!customNo)db.receiptSeq=(Number(db.receiptSeq)||0)+1;

 let payment={
  id:uid(),
  tenant,
  date,
  month,
  type:'ভাড়া',
  amount,
  receiptNo:no,
  manual:true
};

db.payments.push(payment);

 $('#manualPaymentForm').reset();
 $('#manualMonth').value=monthNow();
 $('#manualDate').value=localToday();

 save();

 alert('ম্যানুয়াল ভাড়া আদায় সংরক্ষণ হয়েছে।');

}

function deleteReceipt(id){
 let p=db.payments.find(x=>x.id===id);

 if(!p||!confirm(`রসিদ ${p.receiptNo} মুছে আদায়ের তথ্যও মুছে ফেলবেন?`))return;

 db.payments=db.payments.filter(x=>x.id!==id);
 save();
}

function renderReceipts(){
 if(!$('#receiptList'))return;

 let q=($('#receiptSearch')?.value||'').toLowerCase();

 $('#receiptList').innerHTML=[...db.payments].reverse()
 .filter(p=>(p.receiptNo+' '+tname(p.tenant)).toLowerCase().includes(q))
 .map(p=>`
  <div class="receipt">
   <div class="row">
    <div>
    <b>রসিদ নং ${esc(p.receiptNo)}${p.manual ? ' (ম্যানুয়াল)' : ''}</b>
     <div>${esc(tname(p.tenant))} | ${esc(p.date)} | ${money(p.amount)}</div>
    </div>
    <div>
     ${p.manual ? '' : `<button class="smallbtn" onclick="printReceipt('${p.id}')">পুনরায় প্রিন্ট</button>`}
   
    </div>
   </div>
  </div>
 `).join('')||'<p>কোনো রসিদ পাওয়া যায়নি।</p>';
}

/* টাকার পরিমাণ কথায় */
function amountInBanglaWords(value){
 let n=Math.floor(Math.abs(Number(value)||0));

 if(n===0)return'শূন্য';

 const a=[
  '','এক','দুই','তিন','চার','পাঁচ','ছয়','সাত','আট','নয়',
  'দশ','এগারো','বারো','তেরো','চৌদ্দ','পনেরো','ষোলো','সতেরো',
  'আঠারো','উনিশ','বিশ','একুশ','বাইশ','তেইশ','চব্বিশ','পঁচিশ',
  'ছাব্বিশ','সাতাশ','আটাশ','ঊনত্রিশ','ত্রিশ','একত্রিশ','বত্রিশ',
  'তেত্রিশ','চৌত্রিশ','পঁয়ত্রিশ','ছত্রিশ','সাঁইত্রিশ','আটত্রিশ',
  'ঊনচল্লিশ','চল্লিশ','একচল্লিশ','বিয়াল্লিশ','তেতাল্লিশ',
  'চুয়াল্লিশ','পঁয়তাল্লিশ','ছেচল্লিশ','সাতচল্লিশ','আটচল্লিশ',
  'ঊনপঞ্চাশ','পঞ্চাশ','একান্ন','বাহান্ন','তিপ্পান্ন','চুয়ান্ন',
  'পঞ্চান্ন','ছাপ্পান্ন','সাতান্ন','আটান্ন','ঊনষাট','ষাট',
  'একষট্টি','বাষট্টি','তেষট্টি','চৌষট্টি','পঁয়ষট্টি','ছেষট্টি',
  'সাতষট্টি','আটষট্টি','ঊনসত্তর','সত্তর','একাত্তর','বাহাত্তর',
  'তিয়াত্তর','চুয়াত্তর','পঁচাত্তর','ছিয়াত্তর','সাতাত্তর',
  'আটাত্তর','ঊনআশি','আশি','একাশি','বিরাশি','তিরাশি',
  'চুরাশি','পঁচাশি','ছিয়াশি','সাতাশি','আটাশি','ঊননব্বই',
  'নব্বই','একানব্বই','বিরানব্বই','তিরানব্বই','চুরানব্বই',
  'পঁচানব্বই','ছিয়ানব্বই','সাতানব্বই','আটানব্বই','নিরানব্বই'
 ];

 let out=[];

 for(let [v,l] of [
  [10000000,'কোটি'],
  [100000,'লক্ষ'],
  [1000,'হাজার'],
  [100,'শত']
 ]){
  if(n>=v){
   let q=Math.floor(n/v);
   out.push(q<100?a[q]:String(q));
   out.push(l);
   n%=v;
  }
 }

 if(n)out.push(a[n]||String(n));

 return out.join(' ');
}

function ensureReceiptQrToken(p){
 if(!p.qrToken){
  const bytes=new Uint8Array(24);
  crypto.getRandomValues(bytes);

  p.qrToken=Array.from(bytes,b=>
   b.toString(16).padStart(2,'0')
  ).join('');
 }

 return p.qrToken;
}

const SUFIA_PORTAL_URL=
 "https://sufia-tenant-portal.sufiacomplexdhunat.workers.dev";

function receiptMarkup(p,copy){
 let t=findTenant(p.tenant)||{};
 let [y,m]=String(p.month||'').split('-');

 let months=[
  'জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন',
  'জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'
 ];

 let monthLabel=(months[Number(m)-1]||p.month)+' '+(y||'');
 let token=ensureReceiptQrToken(p);

 localStorage.setItem(KEY,JSON.stringify(db));

 let receiptUrl=SUFIA_PORTAL_URL+'/?receipt='+encodeURIComponent(token);

 let qrUrl='https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data='+encodeURIComponent(receiptUrl);

 return `
  <div class="receipt-paper">
   <h3>সুফিয়া কমপ্লেক্স</h3>
   <p style="text-align:center;margin-top:-8px">ধুনট, বগুড়া</p>
   <p style="text-align:center">ভাড়া আদায়ের রসিদ — ${copy}</p>
   <hr>
   <div class="receipt-layout">
    <div class="receipt-details">
     <p>রসিদ নং: ${esc(p.receiptNo)} | তারিখ: ${esc(p.date)}</p>
     <p>ভাড়াটিয়া: ${esc(t.name||'')}</p>
     <p>হিসাব: ${esc(t.accountNo||'—')} | রুম: ${esc(room(t))}</p>
     <p>মাস: ${esc(monthLabel)} | বিবরণ: ${esc(p.type)}</p>
     <p>আদায়কৃত টাকা: <b>${money(p.amount)}</b></p>
     <p>কথায়: <b>${amountInBanglaWords(p.amount)} টাকা মাত্র</b></p>
     
     <p>গ্রহণকারীর স্বাক্ষর: __________________</p>
    </div>
    <img class="receipt-qr" src="${qrUrl}" alt="রসিদ যাচাই QR কোড">
   </div>
  </div>
 `;
}

function printReceipt(id){
 let p=db.payments.find(x=>x.id===id);
 if(!p||p.manual)return;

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
  if (portalSyncTimer) {
  clearInterval(portalSyncTimer);
  portalSyncTimer = null;
}
  if (portalSyncTimer) {
  clearInterval(portalSyncTimer);
  portalSyncTimer = null;
}
if (portalSyncTimer) {
  clearInterval(portalSyncTimer);
  portalSyncTimer = null;
}
 sessionStorage.removeItem('correctionAdminKey');
sessionStorage.removeItem('portalSyncAdminKey');
sessionStorage.removeItem('rentLogged');
location.reload();
};
}

/* =========================================
   SUFIA COMPLEX - SAFE TWO WAY SYNC
========================================= */

const tenantPortalSyncBtn = $('#tenantPortalSyncBtn');

let portalSyncAdminKey = sessionStorage.getItem('portalSyncAdminKey') || '';
let portalSyncTimer = null;
let portalSyncBusy = false;
let portalSyncLastCheck = '';
function portalSyncDigits(value) {
  const bn = '০১২৩৪৫৬৭৮৯';
  return String(value ?? '').replace(/[০-৯]/g, d => bn.indexOf(d));
}

function portalSyncAccount(value) {
  return portalSyncDigits(value).trim();
}

function portalSyncFindTenant(accountNo) {
  const key = portalSyncAccount(accountNo);
  return db.tenants.find(t =>
    portalSyncAccount(t.accountNo) === key
  );
}

function portalSyncAddUnique(list, item, isDuplicate) {
  const existing = list.find(old => isDuplicate(old, item));

  if (existing) {
    if (item.manual === true && existing.manual !== true) {
      existing.manual = true;
      return true;
    }
    return false;
  }

  list.push(item);
  return true;
}
async function syncTenantPortal(options = {}) {
  const automatic = options.automatic === true;
 
 // আগে ডিলিট করা ৬৯ নম্বর হিসাবের তথ্য সার্ভারে পাঠানো
let deletedTenantAccounts = JSON.parse(
  localStorage.getItem('deletedTenantAccounts') || '[]'
);

if (!deletedTenantAccounts.includes('69')) {
  deletedTenantAccounts.push('69');
  localStorage.setItem(
    'deletedTenantAccounts',
    JSON.stringify(deletedTenantAccounts)
  );
}
  if (!portalSyncAdminKey) {
  if (automatic) return;

  const key = prompt('ADMIN_KEY লিখুন:');
  if (!key || !key.trim()) return;
  portalSyncAdminKey = key.trim();
   sessionStorage.setItem('portalSyncAdminKey', portalSyncAdminKey);
}
if (portalSyncBusy) return;
portalSyncBusy = true;
  tenantPortalSyncBtn.disabled = true;
  const oldText = tenantPortalSyncBtn.textContent;
  tenantPortalSyncBtn.textContent = 'সিঙ্ক হচ্ছে...';

  try {
    db.tenants ||= [];
    db.charges ||= [];
    db.payments ||= [];
    db.waivers ||= [];

    const tenants = db.tenants.map(t => ({
  id: String(t.id || ''),
  updatedAt: t.updatedAt || '',
  accountNo: String(t.accountNo || ''),
  name: String(t.name || ''),
  fatherName: String(t.fatherName || ''),
  phone: String(t.phone || ''),
  address: String(t.address || ''),
  room: String(
    typeof room === 'function'
      ? room(t)
      : (t.roomOverride || t.unit || '')
  ),
  meterNo: String(t.meterNo || ''),
  rent: Number(t.rent || 0),
  deposit: Number(t.deposit || 0),
  term: String(t.term || ''),
 active: t.active !== false && !t.archived,
  closedAt: String(t.closedAt || ''),
  nextAccountNo: String(t.nextAccountNo || ''),
  previousAccountNo: String(t.previousAccountNo || '')
}));

    const charges = db.charges.map(c => {
      const t = db.tenants.find(x => x.id === c.tenant);
      if (!t) return null;

      return {
        id: String(c.id || ''),
        accountNo: String(t.accountNo || ''),
        month: String(c.month || ''),
        amount: Number(c.amount || 0),
        title: String(c.type || 'ভাড়া')
      };
    }).filter(x => x && x.id && x.accountNo);

    const payments = db.payments.map(p => {
      const t = db.tenants.find(x => x.id === p.tenant);
      if (!t) return null;

      return {
        id: String(p.id || ''),
        accountNo: String(t.accountNo || ''),
        date: String(p.date || ''),
        amount: Number(p.amount || 0),
        receiptNo: String(p.receiptNo || ''),
        month: String(p.month || ''),
        paidAt: String(p.paidAt || ''),
        qrToken: String(p.qrToken || '')
      };
    }).filter(x => x && x.id && x.accountNo);

    const waivers = db.waivers.map(w => {
      const t = db.tenants.find(x => x.id === w.tenant);
      if (!t) return null;

      return {
        id: String(w.id || ''),
        accountNo: String(t.accountNo || ''),
        month: String(w.month || ''),
        amount: Number(w.amount || 0),
        reason: String(w.reason || ''),
        type: String(w.type || '')
      };
    }).filter(x => x && x.id && x.accountNo);

    const base = 'https://sufia-tenant-portal.sufiacomplexdhunat.workers.dev';

    // অটো ও ম্যানুয়াল—দুই ক্ষেত্রেই ভাড়াটিয়ার তথ্য Worker-এ পাঠানো
   console.log('SYNC REQUEST STARTED:', base + '/api/sync');
const pushResponse = await fetch(base + '/api/sync', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    adminKey: portalSyncAdminKey,
    tenants,
   deletedTenants: JSON.parse(localStorage.getItem('deletedTenantAccounts') || '[]'),
    charges: automatic ? [] : charges,
    payments: automatic ? [] : payments,
    waivers: automatic ? [] : waivers
  })
});

const pushData = await pushResponse.json();

if (!pushResponse.ok || pushData.success !== true) {
  if (pushResponse.status === 401) {
    portalSyncAdminKey = '';
    
    sessionStorage.removeItem('portalSyncAdminKey');
  }

  throw new Error(pushData.error || 'তথ্য পাঠানো যায়নি।');
}
    // এরপর Worker থেকে সর্বশেষ তথ্য আনা
    const pullResponse = await fetch(base + '/api/admin/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adminKey: portalSyncAdminKey
      })
    });

    const pullData = await pullResponse.json();

   if (!pullResponse.ok || pullData.success !== true) {
  if (pullResponse.status === 401) {
    portalSyncAdminKey = '';
    sessionStorage.removeItem('portalSyncAdminKey');
  }

  throw new Error(pullData.error || 'সার্ভার থেকে তথ্য আনা যায়নি।');
}

  let changed = false;

// সার্ভারের সর্বশেষ ভাড়াটিয়া তথ্য স্থানীয়ভাবে প্রয়োগ
for (const remote of (pullData.tenants || [])) {
  const local = portalSyncFindTenant(remote.account_no);
  if (!local) continue;

  const serverTime = Date.parse(remote.updated_at || '');
  const localTime = Date.parse(local.updatedAt || '');

  // সার্ভারের তথ্য নতুন হলে তবেই স্থানীয় তথ্য আপডেট
  if (
    Number.isFinite(serverTime) &&
    (!Number.isFinite(localTime) || serverTime > localTime)
  ) {
    local.name = String(remote.name || '');
   local.fatherName = String(remote.father_name || '');
local.meterNo = String(remote.meter_no || '');
local.deposit = Number(remote.deposit || 0);
local.term = String(remote.term || '');
    local.phone = String(remote.phone || '');
    local.address = String(remote.address || '');
    local.roomOverride = String(remote.room || remote.unit || '');
    local.unit = String(remote.unit || remote.room || '');
    local.rent = Number(remote.rent || 0);
    local.active = remote.active !== false && remote.active !== 0;
    local.closedAt = String(remote.closed_at || '');
    local.nextAccountNo = String(remote.next_account_no || '');
    local.previousAccountNo = String(remote.previous_account_no || '');
    local.updatedAt = remote.updated_at;

    changed = true;
  }
}
    // সার্ভারের নতুন ভাড়ার চার্জ যুক্ত
    for (const r of (pullData.charges || [])) {
      const local = portalSyncFindTenant(r.account_no);
      if (!local) continue;

      const item = {
        id: String(r.id || uid()),
        tenant: local.id,
        month: String(r.month || ''),
        amount: Number(r.amount || 0),
        type: String(r.title || 'ভাড়া')
      };

      const added = portalSyncAddUnique(
        db.charges,
        item,
        (a, b) =>
          a.id === b.id ||
          (
            a.tenant === b.tenant &&
            a.month === b.month &&
            a.type === b.type
          )
      );

      if (added) changed = true;
    }

    // সার্ভারের নতুন পেমেন্ট যুক্ত
    for (const r of (pullData.payments || [])) {
      const local = portalSyncFindTenant(r.account_no);
      if (!local) continue;

      const item = {
        id: String(r.id || uid()),
        tenant: local.id,
        date: String(r.date || ''),
        amount: Number(r.amount || 0),
        receiptNo: String(r.receipt_no || ''),
month: String(r.month || ''),
type: 'ভাড়া',
paidAt: String(r.paid_at || ''),
qrToken: String(r.qr_token || ''),
manual: Number(r.manual) === 1 || r.manual === true
      };

      const added = portalSyncAddUnique(
        db.payments,
        item,
        (a, b) =>
          a.id === b.id ||
          (
            a.tenant === b.tenant &&
            a.receiptNo &&
            a.receiptNo === b.receiptNo
          )
      );

      if (added) changed = true;
    }

    // সার্ভারের নতুন মওকুফ যুক্ত
    for (const r of (pullData.waivers || [])) {
      const local = portalSyncFindTenant(r.account_no);
      if (!local) continue;

      const item = {
        id: String(r.id || uid()),
        tenant: local.id,
        month: String(r.month || ''),
        amount: Number(r.amount || 0),
        reason: String(r.reason || ''),
        type: String(r.type || '')
      };

      const added = portalSyncAddUnique(
        db.waivers,
        item,
        (a, b) =>
          a.id === b.id ||
          (
            a.tenant === b.tenant &&
            a.month === b.month &&
            a.amount === b.amount &&
            a.reason === b.reason &&
            a.type === b.type
          )
      );

      if (added) changed = true;
    }

    if (changed) {
      save();
    }

    if (!automatic) {
  alert('সিঙ্ক সফল হয়েছে।\nকম্পিউটার ও পোর্টালের তথ্য হালনাগাদ হয়েছে।');
}

  } catch (error) {
    console.error('Portal Sync Error:', error);
if (!automatic) {
  alert('সিঙ্ক সম্পন্ন হয়নি:\n' + (error.message || 'সার্ভারে সমস্যা হয়েছে।'));
}
  } finally {
    tenantPortalSyncBtn.disabled = false;
    tenantPortalSyncBtn.textContent = oldText;
   portalSyncBusy = false;
  }
}

if (tenantPortalSyncBtn) {
  tenantPortalSyncBtn.onclick = syncTenantPortal;
}
function startPortalAutoSync(){
  if (portalSyncTimer) {
    clearInterval(portalSyncTimer);
  }

  portalSyncTimer = setInterval(() => {
    if (
      sessionStorage.getItem('rentLogged') &&
      !document.hidden &&
      !portalSyncBusy &&
      portalSyncAdminKey
    ) {
      syncTenantPortal({ automatic: true });
    }
  }, 30000);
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

 // লগইনের পর একবার ADMIN_KEY নেওয়া
 if(!portalSyncAdminKey){
  const key=prompt('ADMIN_KEY লিখুন:');

  if(key && key.trim()){
   portalSyncAdminKey=key.trim();
   sessionStorage.setItem('portalSyncAdminKey',portalSyncAdminKey);
  }
 }

 // ADMIN_KEY থাকলে সঙ্গে সঙ্গে সিঙ্ক
 if(portalSyncAdminKey){
  syncTenantPortal();
 }

 startPortalAutoSync();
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


/* ===== সংশোধনের আবেদন ব্যবস্থাপনা ===== */
(function () {
  const PORTAL = "https://sufia-tenant-portal.sufiacomplexdhunat.workers.dev";

  const page = document.querySelector("#correctionRequests");
  if (!page) return;

  const newList = page.querySelector("#correctionRequestList");
  const processingList = page.querySelector("#processingCorrectionList");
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

  function toBangla(value) {
    return String(value ?? "").replace(/[0-9]/g, d => bnDigits[Number(d)]);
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
    const number = digits(value).replace(/\D/g, "");
    return toBangla(number.padStart(3, "0"));
  }

  function accountNo(r) {
    return r.account_no ?? r.accountNo ?? "—";
  }

  function getId(r) {
    return r.id ?? r.request_id ?? "";
  }

function getAdminKey() {
    if (portalSyncAdminKey) {
      adminKey = portalSyncAdminKey;
      return adminKey;
    }

    return "";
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

    return toBangla(d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }));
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

 function isNew(r) {
  const decision = String(r.decision ?? "").trim().toLowerCase();
  if (["approve", "reject", "approved", "rejected"].includes(decision)) {
    return false;
  }

  const status = String(r.status ?? "").trim();
  return ["নতুন", "নতুন আবেদন", "অপেক্ষমাণ", "অপেক্ষমান", ""].includes(status);
}

function isProcessing(r) {
  const decision = String(r.decision ?? "").trim().toLowerCase();
  if (["approve", "reject", "approved", "rejected"].includes(decision)) {
    return false;
  }

  return String(r.status ?? "").trim() === "প্রক্রিয়াধীন";
}

function isResolved(r) {
  const decision = String(r.decision ?? "").trim().toLowerCase();
  return ["approve", "reject", "approved", "rejected"].includes(decision);
}

  const cellStyle = `
    border:1px solid #cbd5e1;
    padding:7px 9px;
    text-align:left;
    white-space:nowrap;
    vertical-align:middle;
  `;
/* অনুমোদনপত্র ও বাতিলের সিদ্ধান্ত প্রিন্ট */
function printCorrectionDecision(r) {
  const decision = String(r.decision || "").trim().toLowerCase();

  const isApproved = ["approve", "approved"].includes(decision);
  const isRejected = ["reject", "rejected"].includes(decision);

  if (!isApproved && !isRejected) {
    alert("আবেদনটির চূড়ান্ত সিদ্ধান্ত পাওয়া যায়নি।");
    return;
  }

  const oldData = parseData(r.old_data ?? r.oldData);
  const newData = parseData(r.new_data ?? r.newData);

  // শুধু প্রকৃত পরিবর্তিত এবং নতুন তথ্য আছে এমন ঘরগুলো নেওয়া হবে
  const keys = Object.keys(newData).filter(key => {
    const value = newData[key];

    if (value === null || value === undefined || String(value).trim() === "") {
      return false;
    }

    return JSON.stringify(oldData[key]) !== JSON.stringify(value);
  });

  const rows = keys.map(key => `
    <tr>
      <td>${safe(fieldLabel(key))}</td>
      <td>${displayValue(oldData[key])}</td>
      <td>${displayValue(newData[key])}</td>
    </tr>
  `).join("");

  const changes = keys.map(key =>
    `${safe(fieldLabel(key))} ${displayValue(newData[key])}`
  ).join(" এবং ");

  const appNo = safe(applicationNo(r));
  const accNo = safe(accountNo(r));

  // ভাড়াটিয়ার নামের জন্য একাধিক সম্ভাব্য উৎস পরীক্ষা
  const tenantNameValue =
    r.name ||
    r.tenant_name ||
    oldData.name ||
    oldData.tenantName ||
    newData.name ||
    newData.tenantName ||
    "—";

  const tenantName = safe(tenantNameValue);

  const applicationDate = safe(
    formatDate(r.created_at ?? r.createdAt)
  );

  const decisionDate = safe(
    formatDate(r.decided_at ?? r.decidedAt)
  );

  const heading = isApproved
    ? "অনুমোদনপত্র"
    : "বাতিলের সিদ্ধান্ত";

  const paragraph = isApproved
    ? `আবেদন নম্বর ${appNo}-এর সংশোধনের আবেদনটি যাচাই করে গ্রহণযোগ্য বিবেচিত হওয়ায় অনুমোদন করা হলো। আবেদনকারীর চাহিত ${changes || "সংশোধন"} প্রতিস্থাপন করা হলো। এছাড়া হিসাবের অন্যান্য সকল তথ্য অপরিবর্তিত থাকবে। অনুমোদিত সংশোধন ডিজিটাল রেকর্ডে হালনাগাদ করা হয়েছে এবং মূল ম্যানুয়াল রেজিস্টারে সংশোধনের জন্য এই অনুমোদন কপিটি সংরক্ষণ করা হলো।`
    : `আবেদন নম্বর ${appNo}-এর সংশোধনের আবেদনটি যাচাই করে গ্রহণযোগ্য বিবেচিত না হওয়ায় বাতিল করা হলো। আবেদনকারীর চাহিত সংশোধন অনুমোদন করা সম্ভব নয়। ফলে সংশ্লিষ্ট ভাড়াটিয়ার বিদ্যমান তথ্য ও হিসাবের রেকর্ড অপরিবর্তিত থাকবে।`;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("প্রিন্ট উইন্ডো খোলা যায়নি। ব্রাউজারের পপ-আপ অনুমতি দিন।");
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${heading}</title>

      <style>
        @page {
          size: A4;
          margin: 18mm;
        }

        * {
          box-sizing: border-box;
        }

        body {
          font-family: "Noto Sans Bengali", "SolaimanLipi", sans-serif;
          color: #17202a;
          font-size: 13px;
          line-height: 1.8;
          margin: 0;
        }

        .sheet {
          min-height: 260mm;
          display: flex;
          flex-direction: column;
        }

       .heading {
  text-align: center;
  margin-bottom: 25px;
  padding-bottom: 12px;
}

        .heading h1 {
          margin: 0;
          font-size: 23px;
          color: #14532d;
        }

        .heading h2 {
          margin: 2px 0 0;
          font-size: 16px;
          font-weight: normal;
        }

        .info {
          margin-bottom: 22px;
          line-height: 2.1;
        }

       .info div {
  border-bottom: none;
}
        }

        h3 {
          font-size: 14px;
          margin: 12px 0 8px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
          font-size: 12px;
        }

        th, td {
          border: 1px solid #94a3b8;
          padding: 8px;
          text-align: left;
          vertical-align: middle;
        }

        th {
          background: #e8f3ec;
        }

        .decision {
          text-align: justify;
          margin-top: 12px;
          line-height: 2;
        }
.signature-area {
  margin-top: 35px;
  display: flex;
  justify-content: flex-end;
  padding-top: 15px;
  page-break-inside: avoid;
}

        .signature {
          width: 190px;
          text-align: center;
          line-height: 1.6;
        }

        .signature .role {
          font-weight: bold;
          margin-bottom: 0px;
        }

        .signature img {
          width: 125px;
          height: 65px;
          object-fit: contain;
          display: block;
          margin: 0 auto -4px;
        }

        .signature .date {
          margin-top: 0;
          margin-bottom: 5px;
        }

        .footer {
          border-top: 1px solid #cbd5e1;
          text-align: center;
          font-size: 10px;
          color: #475569;
          margin-top: 25px;
          padding-top: 8px;
        }

        @media screen {
          body {
            padding: 20px;
            background: #e5e7eb;
          }

          .sheet {
            background: white;
            max-width: 210mm;
            margin: auto;
            padding: 18mm;
          }
        }

        @media print {
          .sheet {
            min-height: 260mm;
          }
        }
      </style>
    </head>

    <body>
      <div class="sheet">

        <div class="heading">
          <h1>সুফিয়া কমপ্লেক্স</h1>
          <h2>ধুনট, বগুড়া।</h2>
        <div style="border-top:1px solid #166534;margin:12px 0;"></div>
          <h2>ভাড়াটিয়ার তথ্য সংশোধন</h2>
          <h2>${heading}</h2>
        </div>

        <div class="info">
          <div><b>আবেদন নম্বর:</b> ${appNo}</div>
          <div><b>আবেদনের তারিখ:</b> ${applicationDate}</div>
          <div><b>হিসাব নম্বর:</b> ${accNo}</div>
          <div><b>ভাড়াটিয়ার নাম:</b> ${tenantName}</div>
        </div>

        <h3>সংশোধনের বিবরণ</h3>

        <table>
          <thead>
            <tr>
              <th>বিবরণ</th>
              <th>বিদ্যমান তথ্য</th>
              <th>চাহিত সংশোধন</th>
            </tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="3">সংশোধনের তথ্য পাওয়া যায়নি।</td></tr>`}
          </tbody>
        </table>

        <h3>কর্তৃপক্ষের সিদ্ধান্ত</h3>

        <div class="decision">
          ${paragraph}
        </div>

        <div class="signature-area">
          <div class="signature">

            <div class="role">
              ${isApproved ? "অনুমোদনকারী" : "সিদ্ধান্ত প্রদানকারী"}
            </div>

            <img
              src="https://github.com/sufiacomplexdhunat/000-/raw/refs/heads/main/signature.png"
              alt="স্বাক্ষর"
            >
                     <div class="date">${decisionDate}</div>

            <div><b>মোঃ অপূর্ব রহমান</b></div>
            <div>স্বত্বাধিকারী</div>
            <div>সুফিয়া কমপ্লেক্স</div>
          </div>
        </div>


      </div>

      <script>
        window.onload = function() {
          const img = document.querySelector(".signature img");

          function startPrint() {
            setTimeout(function() {
              window.print();
            }, 500);
          }

          if (img.complete && img.naturalWidth > 0) {
            startPrint();
          } else {
            img.onload = startPrint;
            img.onerror = startPrint;
          }
        };
      <\/script>
    </body>
    </html>
  `);

  printWindow.document.close();
}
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
      box-sizing:border-box;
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

    const subNav = page.querySelector("#correctionSubNav");

if (subNav && subNav.parentNode) {
  subNav.parentNode.insertBefore(
    searchBox,
    subNav.nextSibling
  );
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

  async function showDetail(id) {
    const r = cachedRequests.find(x =>
      String(getId(x)) === String(id)
    );

    if (!r) {
      alert("আবেদনের তথ্য পাওয়া যায়নি।");
      return;
    }
if (isNew(r)) {
      try {
        const key = getAdminKey();

        const response = await fetch(PORTAL + "/api/admin/processing", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            adminKey: key,
            id: getId(r)
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "আবেদনের অবস্থা পরিবর্তন করা যায়নি।");
        }

        r.status = "প্রক্রিয়াধীন";
        renderRequests();
      } catch (error) {
        alert(error.message || "সার্ভারের সঙ্গে যোগাযোগ করা যায়নি।");
        return;
      }
    }
    ensureModal();

    const pending = !isResolved(r);
    const reply = r.reply ?? "";

    const statusText =
  r.status ||
  (r.decision === "approved" ? "অনুমোদিত" :
   r.decision === "rejected" ? "বাতিল" :
   r.status === "প্রক্রিয়াধীন" ? "প্রক্রিয়াধীন" : "নতুন");

    const content = document.querySelector("#correctionDetailContent");

   const decision = String(r.decision || "").toLowerCase();
    const isApproved = ["approve", "approved"].includes(decision);
    const isRejected = ["reject", "rejected"].includes(decision);

    content.innerHTML = `
      <div style="
        font-size:13px;
        line-height:1.9;
        margin-bottom:12px;
      ">
        <div><b>আবেদন নম্বর:</b> ${safe(applicationNo(r))}</div>
        <div><b>হিসাব নম্বর:</b> ${safe(accountNo(r))}</div>
        <div><b>তারিখ:</b> ${safe(formatDate(r.created_at ?? r.createdAt))}</div>
        <div><b>বিষয়:</b> তথ্য সংশোধন</div>
        <div><b>আবেদনের অবস্থা:</b> ${safe(statusText)}</div>
        ${isApproved ? `
          <div><b>অনুমোদনের তারিখ:</b> ${safe(formatDate(r.decided_at))}</div>
        ` : ""}
        ${isRejected ? `
          <div><b>বাতিলের তারিখ:</b> ${safe(formatDate(r.decided_at))}</div>
        ` : ""}
      </div>

      <h4 style="font-size:14px;margin:12px 0 8px">সংশোধনের বিবরণ</h4>

      ${correctionTable(r)}

      ${pending ? `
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
      ` : `
        <button type="button" id="printCorrectionDecision"
          style="
            width:100%;
            margin-top:15px;
            background:#166534;
            color:white;
            border:0;
            border-radius:7px;
            padding:11px;
            font-size:14px;
            font-weight:bold;
          ">
          ${isApproved ? "অনুমোদন কপি প্রিন্ট" : "বাতিলপত্র প্রিন্ট"}
        </button>
      `}
    `;

    document.querySelector("#correctionDetailModal").style.display = "block";

    if (pending) {
      document.querySelector("#sendCorrectionComment").onclick = () => {
        const comment = document.querySelector("#correctionCommentInput").value.trim();

        if (!comment) {
          alert("মন্তব্য লিখুন।");
          return;
        }

        sendReply(getId(r), comment);
      };

      document.querySelector("#approveCorrection").onclick = () =>
        sendDecision(getId(r), "approve");

      document.querySelector("#rejectCorrection").onclick = () =>
        sendDecision(getId(r), "reject");

    } else {
      document.querySelector("#printCorrectionDecision").onclick = () =>
        printCorrectionDecision(r);
    }
  }

  /* তালিকা তৈরি */
  function renderRequests() {
   if (!newList || !processingList || !resolvedList) return;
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

   const newRequests = filtered.filter(isNew);
const processingRequests = filtered.filter(isProcessing);
const resolvedRequests = filtered.filter(isResolved);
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

   newList.innerHTML = makeTable(newRequests);
processingList.innerHTML = makeTable(processingRequests);
resolvedList.innerHTML = makeTable(resolvedRequests);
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
      if (response.status === 401) {
  adminKey = "";
  portalSyncAdminKey = "";
  sessionStorage.removeItem('portalSyncAdminKey');
}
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

  /* অনুমোদিত সংশোধন মূল অ্যাপের ভাড়াটিয়া তথ্যে প্রয়োগ */
  function normalizeAccount(value) {
    return digits(value).replace(/[^0-9a-z]/gi, "").toLowerCase();
  }

  function prepareLocalCorrection(id) {
    const request = cachedRequests.find(r =>
      String(getId(r)) === String(id)
    );

    if (!request) {
      throw new Error("আবেদনের তথ্য পাওয়া যায়নি। তালিকা রিফ্রেশ করুন।");
    }

    const account = normalizeAccount(accountNo(request));
    if (!account) throw new Error("হিসাব নম্বর পাওয়া যায়নি।");

    const matches = db.tenants.filter(t =>
      normalizeAccount(t.accountNo) === account
    );

    if (matches.length !== 1) {
      throw new Error(
        matches.length === 0
          ? "মূল অ্যাপে এই ভাড়াটিয়া পাওয়া যায়নি।"
          : "একই হিসাব নম্বরে একাধিক ভাড়াটিয়া পাওয়া গেছে।"
      );
    }

    const changes = parseData(request.new_data ?? request.newData);
const allowed = ["name", "fatherName", "father_name", "phone", "room", "address"];

    const fields = allowed.filter(key =>
      Object.prototype.hasOwnProperty.call(changes, key) &&
      changes[key] !== null &&
      String(changes[key]).trim() !== ""
    );

    if (!fields.length) {
      throw new Error("সংশোধিত তথ্য পাওয়া যায়নি।");
    }

    return { tenant: matches[0], changes, fields };
  }

function applyLocalCorrection(prepared) {
  const { tenant, changes, fields } = prepared;

  fields.forEach(key => {
    const value = String(changes[key]).trim();

    if (key === "name") {
      tenant.name = value;
    }
if (key === "fatherName" || key === "father_name") {
  tenant.fatherName = value;
}
    if (key === "phone") {
      tenant.phone = value;
    }

    if (key === "address") {
      tenant.address = value;
    }

    if (key === "room") {
      tenant.roomOverride = value;
    }
  });

  save();
}

/* অনুমোদন / প্রত্যাখ্যান */
async function sendDecision(id, decision) {
  const isApprove =
    decision === "approve" || decision === "approved";

  const question = isApprove
    ? "আবেদনটি অনুমোদন করবেন? মূল অ্যাপের তথ্য ও রেজিস্টারও আপডেট হবে।"
    : "আবেদনটি প্রত্যাখ্যান করবেন?";

  if (!confirm(question)) return;

  const key = getAdminKey();
  if (!key) return;

  let localCorrection = null;

  if (isApprove) {
    try {
      localCorrection = prepareLocalCorrection(id);
    } catch (error) {
      alert("অনুমোদন করা যাচ্ছে না: " + error.message);
      return;
    }
  }

  try {
    const response = await fetch(
      PORTAL + "/api/admin/decision",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          adminKey: key,
          id,
          decision: isApprove ? "approve" : "reject"
        })
      }
    );

    const data = await response.json();

    if (
      !response.ok ||
      data.error ||
      data.success === false
    ) {
      throw new Error(
        data.error ||
        data.message ||
        "সিদ্ধান্ত পাঠানো যায়নি।"
      );
    }

    if (isApprove) {
      applyLocalCorrection(localCorrection);

      alert(
        "আবেদন অনুমোদিত হয়েছে। ভাড়াটিয়ার তথ্য ও রেজিস্টার আপডেট হয়েছে।"
      );
    } else {
      alert("আবেদন বাতিল করা হয়েছে।");
    }

    const modal = document.querySelector(
      "#correctionDetailModal"
    );

    if (modal) {
      modal.style.display = "none";
    }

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
    const response = await fetch(
      PORTAL + "/api/admin/reply",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          adminKey: key,
          id,
          reply
        })
      }
    );

    const data = await response.json();

    if (
      !response.ok ||
      data.error ||
      data.success === false
    ) {
      throw new Error(
        data.error ||
        data.message ||
        "মন্তব্য পাঠানো যায়নি।"
      );
    }

    alert("মন্তব্য পাঠানো হয়েছে।");

    const modal = document.querySelector(
      "#correctionDetailModal"
    );

    if (modal) {
      modal.style.display = "none";
    }

    await loadRequests();

  } catch (error) {
    alert("সমস্যা হয়েছে: " + error.message);
  }
}

/* ট্যাব পরিবর্তন */
function showCorrectionTab(tab, shouldScroll = false) {
  const newPanel = page.querySelector(
    "#newCorrectionRequests"
  );
const processingPanel = page.querySelector("#processingCorrectionRequests");
  const resolvedPanel = page.querySelector(
    "#resolvedCorrectionRequests"
  );

  if (newPanel) {
    const showNew = tab === "new";
    newPanel.hidden = !showNew;
    newPanel.classList.toggle("hidden", !showNew);
  }
if (processingPanel) {
  const showProcessing = tab === "processing";
  processingPanel.hidden = !showProcessing;
  processingPanel.classList.toggle("hidden", !showProcessing);
}
  if (resolvedPanel) {
    const showResolved = tab === "resolved";
    resolvedPanel.hidden = !showResolved;
    resolvedPanel.classList.toggle("hidden", !showResolved);
  }

  tabButtons.forEach(button => {
    const active =
      button.dataset.correctionTab === tab;

    button.classList.toggle("active", active);

    button.setAttribute(
      "aria-pressed",
      active ? "true" : "false"
    );
  });

  if (shouldScroll) {
    page.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

page.addEventListener("click", event => {
  const detailButton = event.target.closest(
    "[data-correction-detail]"
  );

  if (detailButton) {
    showDetail(detailButton.dataset.correctionDetail);
    return;
  }

  const tabButton = event.target.closest(
    "[data-correction-tab]"
  );

  if (tabButton) {
    showCorrectionTab(
      tabButton.dataset.correctionTab,
      true
    );
  }
});

if (refreshButton) {
  refreshButton.addEventListener(
    "click",
    loadRequests
  );
}

showCorrectionTab("new");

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
    const q = bnToEn(this.value.trim());
    const box = $c('certSearchResults');

    selectedTenantId = '';
    $c('certSelectedTenant').hidden = true;
    $c('certMemoArea').hidden = true;

    if(!q){
      box.innerHTML = '';
      return;
    }

    const matches = db.tenants
      .filter(t => !t.archived &&
        bnToEn(String(accountNumber(t))).includes(q))
      .sort((a,b) =>
        Number(accountNumber(a)) - Number(accountNumber(b))
      );

    if(!matches.length){
      box.innerHTML =
        '<p class="muted">কোনো ভাড়াটিয়া পাওয়া যায়নি।</p>';
      return;
    }

    box.innerHTML = matches.map(t => `
      <button type="button"
        data-cert-tenant="${clean(t.id)}"
        class="secondary"
        style="display:block;width:100%;margin:5px 0;text-align:left">
        হিসাব নম্বর: ${clean(bnAccount(t))}
        — ${clean(t.name)}
      </button>
    `).join('');
  });

  $c('certSearchResults').addEventListener('click', function(e){
    const btn = e.target.closest('[data-cert-tenant]');
    if(!btn) return;

    const t = getTenant(btn.dataset.certTenant);
    if(!t) return;

    selectedTenantId = t.id;

    $c('certSelectedTenant').hidden = false;
    $c('certSelectedTenant').innerHTML = `
      <b>নির্বাচিত ভাড়াটিয়া</b>
      <p>নাম: ${clean(t.name)}</p>
      <p>পিতার নাম: ${clean(fatherNameOf(t))}</p>
      <p>হিসাব নম্বর: ${clean(bnAccount(t))}</p>
      <p>বাসা/রুম নম্বর: ${clean(room(t))}</p>
    `;

    $c('certMemoArea').hidden = false;
    $c('certSearchInput').value = String(accountNumber(t));
    $c('certSearchResults').innerHTML = '';
    $c('certMemo').value = '';
    $c('certDate').value = localToday();

    renderLastMemo();
  });

  // ===== নতুন প্রত্যয়ন তৈরি =====

  $c('createCertBtn').addEventListener('click', function(){
    const t = getTenant(selectedTenantId);
    if(!t) return alert('আগে ভাড়াটিয়া নির্বাচন করুন।');

    const memo = $c('certMemo').value.trim();
    const date = $c('certDate').value;

    if(!memo) return alert('স্মারক নম্বর লিখুন।');
    if(!date) return alert('প্রত্যয়ন প্রদানের তারিখ নির্বাচন করুন।');

    if(findCertificate(memo)){
      return alert('এই স্মারক নম্বর দিয়ে আগে প্রত্যয়ন তৈরি করা হয়েছে।');
    }

    const due = Math.max(
      0, Number(totals(t.id).due) || 0
    );

    const dueText = due <= 0
      ? 'প্রতিষ্ঠানের সংরক্ষিত হিসাব অনুযায়ী তাঁর ভাড়া পরিশোধিত রয়েছে এবং কোনো বকেয়া নেই।'
      : 'প্রতিষ্ঠানের হিসাব অনুযায়ী তাঁর ' +
        digitsBn(due.toFixed(2)) +
        ' টাকা ভাড়া বকেয়া রয়েছে।';

    const record = {
      id: Date.now(),
      memo: memo,
      date: date,
      tenantId: t.id,
      tenantName: t.name || '',
      fatherName: fatherNameOf(t),
      accountNo: bnAccount(accountNumber(t)),
      roomNo: room(t) || '',
      dueText: dueText,
      status: 'বৈধ'
    };

    db.certificates.push(record);
    db.certificateLastMemo = memo;

    saveCertificates();
    renderLastMemo();
    renderIssued();

    printCertificate(record);
  });

  
  // ===== প্রত্যয়নপত্র প্রিন্ট =====

  function printCertificate(rec){
    const d = dateBn(rec.date);
    const memoText = String(rec.memo ?? '').trim();
    const accountText = String(rec.accountNo ?? '').trim();

    const qrText =
      'স্মারক নম্বর: ' + memoText + '\n' +
      'প্রত্যয়ন প্রদানের তারিখ: ' + d + '\n' +
      'ভাড়াটিয়ার নাম: ' + String(rec.tenantName ?? '') + '\n' +
      'হিসাব নম্বর: ' + accountText;

    const qrUrl =
      'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=2&data=' +
      encodeURIComponent(qrText);

    const html = `
      <div style="
        font-family:Arial,'Noto Sans Bengali',sans-serif;
        color:#000;
        position:relative;
        min-height:267mm;
        padding:12mm 5mm 42mm;
        box-sizing:border-box;
      ">

        <!-- প্রতিষ্ঠানের নাম ও ঠিকানা -->
        <div style="
  text-align:center;
  line-height:1.4;
  padding-top:5mm;
">
  <div style="
    font-size:38px;
    font-weight:bold;
    margin-bottom:2px;
  ">
    সুফিয়া কমপ্লেক্স
  </div>

  <div style="font-size:16.5px">
    ধুনট, বগুড়া। মোবা: ০১৩০৯-৪৯৩০৬৯
  </div>

  <div style="font-size:13">
    ই-মেইল: sufiacomplexdhunat@gmail.com
  </div>
</div>

        <!-- পুরো পৃষ্ঠার প্রস্থজুড়ে দাগ -->
        <div style="
          width:100%;
          border-top:1.8px solid #000;
          margin-top:10px;
        "></div>

        <!-- স্মারক নম্বর ও তারিখ -->
        <div style="
          display:flex;
          justify-content:space-between;
          gap:12px;
          margin-top:18px;
          font-size:15px;
        ">
          <div>স্মারক নম্বর: ${clean(memoText)}</div>
          <div>তারিখ: ${clean(d)}</div>
        </div>

        <!-- শিরোনাম -->
        <h2 style="
          text-align:center;
          margin-top:30px;
          margin-bottom:25px;
          font-size:23px;
          text-decoration:underline;
        ">
          প্রত্যয়নপত্র
        </h2>

        <!-- মূল বক্তব্য -->
        <div style="
          font-size:17px;
          line-height:2.1;
          text-align:justify;
        ">
          <p style="text-indent:35px;margin:0">
            এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,
            <b>${clean(rec.tenantName || '')}</b>,
            পিতা: <b>${clean(rec.fatherName || '—')}</b>,
            হিসাব নম্বর: <b>${clean(accountText || '—')}</b>,
            সুফিয়া কমপ্লেক্সের একজন নিয়মিত ভাড়াটিয়া।
            তিনি <b>${clean(rec.roomNo || '—')}</b> নম্বর বাসা/দোকানে
            ভাড়াটিয়া হিসেবে বসবাস/ব্যবসা পরিচালনা করছেন।
            ${clean(rec.dueText || '')}
          </p>

          <p style="text-indent:35px;margin-top:12px">
            আমি তাঁর সার্বিক মঙ্গল ও উন্নতি কামনা করছি।
          </p>
        </div>

        <!-- নিচে বাম পাশে QR কোড -->
        <div style="
          position:absolute;
          left:5mm;
          bottom:22mm;
          width:48mm;
          text-align:center;
        ">
          <img src="${qrUrl}" alt="QR Code"
            style="
              display:block;
              width:28mm;
              height:28mm;
              object-fit:contain;
              margin:0 auto;
            ">
          <div style="font-size:10px;margin-top:3px;line-height:1.4">
            QR কোড স্ক্যান করে তথ্য দেখুন
          </div>
        </div>

        <!-- নিচে ডান পাশে কর্তৃপক্ষ -->
        <div style="
          position:absolute;
          right:5mm;
          bottom:22mm;
          text-align:center;
          width:55mm;
        ">
          <div style="
            border-top:1px solid #000;
            padding-top:6px;
            font-size:15px;
          ">
            কর্তৃপক্ষ
          </div>
        </div>

      </div>
    `;

    printHTML(`
      <style>
        @page{size:A4;margin:12mm}
        html,body{margin:0;padding:0;color:#000!important}
        *{color:#000!important;box-shadow:none!important}
        @media print{
          body{
            -webkit-print-color-adjust:exact;
            print-color-adjust:exact;
          }
        }
      </style>
      ${html}
    `);
  }


  // ===== প্রদানকৃত প্রত্যয়ন: বিস্তারিত ও পুনরায় প্রিন্ট =====

  $c('certIssuedSearch').addEventListener('input', renderIssued);

  $c('certIssuedList').addEventListener('click', function(e){
    const detailBtn = e.target.closest('[data-cert-detail]');
    const printBtn = e.target.closest('[data-cert-print]');

    if(detailBtn){
      const c = db.certificates.find(x =>
        String(x.id) === detailBtn.dataset.certDetail
      );
      if(!c) return;

      $c('certIssuedDetails').innerHTML = `
        <div class="card">
          <h3>প্রত্যয়নের বিস্তারিত</h3>
          <p>স্মারক নম্বর: ${clean(c.memo)}</p>
          <p>প্রত্যয়ন প্রদানের তারিখ: ${dateBn(c.date)}</p>
          <p>ভাড়াটিয়ার নাম: ${clean(c.tenantName)}</p>
          <p>পিতার নাম: ${clean(c.fatherName)}</p>
          <p>হিসাব নম্বর: ${clean(c.accountNo)}</p>
          <p>বাসা/রুম নম্বর: ${clean(c.roomNo)}</p>
          <p>${clean(c.dueText || '')}</p>
          <p>প্রত্যয়নের অবস্থা: <b>বৈধ</b></p>
          <button type="button"
            data-detail-print="${clean(c.id)}">
            প্রিন্ট করুন
          </button>
        </div>
      `;
    }

    if(printBtn){
      const c = db.certificates.find(x =>
        String(x.id) === printBtn.dataset.certPrint
      );
      if(c) printCertificate(c);
    }
  });

  $c('certIssuedDetails').addEventListener('click', function(e){
    const btn = e.target.closest('[data-detail-print]');
    if(!btn) return;

    const c = db.certificates.find(x =>
      String(x.id) === btn.dataset.detailPrint
    );
    if(c) printCertificate(c);
  });

  // ===== স্মারক নম্বর দিয়ে প্রত্যয়ন যাচাই =====

  function verifyCertificate(){
    const memo = $c('certVerifyMemo').value.trim();
    const result = $c('certVerifyResult');

    if(!memo){
      result.innerHTML = '<p>স্মারক নম্বর লিখুন।</p>';
      return;
    }

    const c = findCertificate(memo);

    if(!c){
      result.innerHTML = `
        <div class="card">
          <b>কোনো প্রত্যয়ন পাওয়া যায়নি।</b>
        </div>
      `;
      return;
    }

    result.innerHTML = `
      <div class="card" style="margin-top:12px">
        <h3>প্রত্যয়ন যাচাইয়ের ফলাফল</h3>
        <p>স্মারক নম্বর: <b>${clean(c.memo)}</b></p>
        <p>প্রত্যয়ন প্রদানের তারিখ: <b>${dateBn(c.date)}</b></p>
        <p>ভাড়াটিয়ার নাম: <b>${clean(c.tenantName)}</b></p>
        <p>হিসাব নম্বর: <b>${clean(c.accountNo)}</b></p>
        <p>বাসা/রুম নম্বর: <b>${clean(c.roomNo)}</b></p>
        <p>প্রত্যয়নের অবস্থা: <b>বৈধ</b></p>
      </div>
    `;
  }

  $c('certVerifyBtn').addEventListener(
    'click', verifyCertificate
  );

  $c('certVerifyMemo').addEventListener('keydown', function(e){
    if(e.key === 'Enter'){
      e.preventDefault();
      verifyCertificate();
    }
  });

  renderLastMemo();
  renderIssued();

})();

/* ===== আলাদা ভাড়াটিয়া তথ্য ও A4 তথ্যপত্র ===== */
console.log("TENANT INFO SCRIPT STARTED");
(function () {
  const section = document.getElementById("tenants");
  if (!section) return;

  const searchInput = document.getElementById("tenantInfoSearch");
  const searchButton = document.getElementById("tenantInfoSearchBtn");
  const results = document.getElementById("tenantInfoResults");
  const sheet = document.getElementById("tenantInfoSheet");
  const printButton = document.getElementById("tenantInfoPrintBtn");

  if (!searchInput || !searchButton || !results || !sheet || !printButton) {
    return;
  }

  let searchMode = "account";
  let selectedTenant = null;

  const infoDigits = "০১২৩৪৫৬৭৮৯";

  function infoBn(value) {
    return String(value ?? "").replace(/[0-9]/g, d =>
      infoDigits[Number(d)]
    );
  }

  function infoEn(value) {
    return String(value ?? "").replace(/[০-৯]/g, d =>
      String(infoDigits.indexOf(d))
    );
  }

  function infoSafe(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function infoDate(value) {
    if (!value) return "—";

    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
      return infoBn(match[3] + "/" + match[2] + "/" + match[1]);
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return infoSafe(value);

    return infoBn(date.toLocaleDateString("en-GB"));
  }

  function tenantAccount(t) {
    return t.accountNo ?? t.account_no ?? "";
  }

  function tenantPhone(t) {
    return t.phone ?? t.mobile ?? "";
  }

  function tenantRoom(t) {
    if (typeof room === "function") return room(t) || "—";
    return t.roomOverride || t.unit || "—";
  }

  function tenantEntryDate(t) {
    return t.entryDate || t.createdAt || t.openingDate || "";
  }

  /* অনুসন্ধানের ধরন পরিবর্তন */
  section.querySelectorAll("[data-info-mode]").forEach(button => {
    button.addEventListener("click", () => {
      searchMode = button.dataset.infoMode;

      section.querySelectorAll("[data-info-mode]").forEach(item => {
        const active = item === button;
        item.classList.toggle("active", active);
        item.classList.toggle("secondary", !active);
      });

      searchInput.value = "";
      searchInput.placeholder = searchMode === "account"
        ? "হিসাব নম্বর লিখুন"
        : "মোবাইল নম্বর লিখুন";

      results.innerHTML = "";
      sheet.hidden = true;
      printButton.hidden = true;
      selectedTenant = null;
    });
  });

  /* ভাড়াটিয়া অনুসন্ধান */
  function searchTenantInfo() {
    const query = infoEn(searchInput.value).replace(/\s/g, "").trim();

    results.innerHTML = "";
    sheet.hidden = true;
    printButton.hidden = true;
    selectedTenant = null;

    if (!query) {
      results.innerHTML =
        '<p class="muted">অনুসন্ধানের তথ্য লিখুন।</p>';
      return;
    }

    const matches = db.tenants.filter(t => {
      const value = searchMode === "account"
        ? tenantAccount(t)
        : tenantPhone(t);

      return infoEn(value).replace(/\s/g, "").includes(query);
    });

    if (!matches.length) {
      results.innerHTML =
        '<p class="muted">কোনো ভাড়াটিয়া পাওয়া যায়নি।</p>';
      return;
    }

    results.innerHTML = matches.map(t => `
      <button type="button"
        data-tenant-info-id="${infoSafe(t.id)}"
        class="secondary"
        style="display:block;width:100%;text-align:left;margin:6px 0;padding:11px">
        হিসাব নম্বর: ${infoSafe(infoBn(tenantAccount(t) || "—"))}
        — ${infoSafe(t.name || "নাম নেই")}
        <br>
        মোবাইল: ${infoSafe(infoBn(tenantPhone(t) || "—"))}
      </button>
    `).join("");
  }

  searchButton.addEventListener("click", searchTenantInfo);

  searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchTenantInfo();
    }
  });

  /* A4 তথ্যপত্র তৈরি */
  function showTenantInfo(t) {
    selectedTenant = t;

    const account = tenantAccount(t) || "—";
    const father = t.fatherName || t.father || t.fathersName || "—";
    const phone = tenantPhone(t) || "—";
    const address = t.address || "—";
    const meter = t.meterNo || t.meter || "—";
    const openingDate = tenantEntryDate(t);

    sheet.innerHTML = `
      <div id="tenantInfoPrintable" style="
        background:#fff;
        border:1px solid #d7e5dc;
        border-radius:10px;
        padding:22px;
        margin-top:16px;
        color:#173b2b;
        box-sizing:border-box;
      ">
        <div style="
          text-align:center;
          padding:12px 5px 16px;
          border-bottom:2px solid #b8d8c4;
        ">
          <div style="font-size:27px;font-weight:800;color:#14532d">
            সুফিয়া কমপ্লেক্স
          </div>
          <div style="font-size:14px;margin-top:4px">
            ধুনট, বগুড়া।
          </div>
          <div style="
            display:inline-block;
            margin-top:14px;
            padding:7px 25px;
            border-radius:20px;
            background:#eaf5ee;
            color:#14532d;
            font-size:19px;
            font-weight:bold;
          ">
            ভাড়াটিয়া তথ্য
          </div>
        </div>

        <div style="margin-top:20px">
          <div style="
            background:#eaf5ee;
            padding:9px 12px;
            border-left:4px solid #278451;
            font-weight:bold;
            margin-bottom:10px;
          ">পরিচিতি</div>

          <table style="
            width:100%;
            border-collapse:collapse;
            font-size:14px;
          ">
            <tr>
              <td style="padding:10px;border:1px solid #dce8df;width:38%">হিসাব নম্বর</td>
              <td style="padding:10px;border:1px solid #dce8df;font-weight:bold">${infoSafe(infoBn(account))}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">ভাড়াটিয়ার নাম</td>
              <td style="padding:10px;border:1px solid #dce8df;font-weight:bold">${infoSafe(t.name || "—")}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">পিতার নাম</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(father)}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">মোবাইল নম্বর</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(infoBn(phone))}</td>
            </tr>
          </table>
        </div>

        <div style="margin-top:22px">
          <div style="
            background:#edf4fa;
            padding:9px 12px;
            border-left:4px solid #5b91bd;
            font-weight:bold;
            margin-bottom:10px;
            color:#214967;
          ">ঠিকানা ও অন্যান্য তথ্য</div>

          <table style="
            width:100%;
            border-collapse:collapse;
            font-size:14px;
          ">
            <tr>
              <td style="padding:10px;border:1px solid #dce8df;width:38%">বাসা/রুম নম্বর</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(infoBn(tenantRoom(t)))}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">ঠিকানা</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(address)}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">মিটার নম্বর</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(infoBn(meter))}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #dce8df">হিসাব খোলার তারিখ</td>
              <td style="padding:10px;border:1px solid #dce8df">${infoSafe(infoDate(openingDate))}</td>
            </tr>
          </table>
        </div>

        <div style="
          margin-top:35px;
          padding:12px 8px;
          text-align:center;
          border-top:1px solid #dce8df;
          color:#557565;
          font-size:12px;
          line-height:1.7;
        ">
          উপরে প্রদর্শিত তথ্যসমূহ সুফিয়া কমপ্লেক্সের অভ্যন্তরীণ রেকর্ড হতে তৈরি।
        </div>
      </div>
    `;

    sheet.hidden = false;
    printButton.hidden = false;
    sheet.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* অনুসন্ধানের ফলাফল থেকে ভাড়াটিয়া নির্বাচন */
  results.addEventListener("click", event => {
    const button = event.target.closest("[data-tenant-info-id]");
    if (!button) return;

    const tenant = db.tenants.find(t =>
      String(t.id) === String(button.dataset.tenantInfoId)
    );

    if (!tenant) {
      alert("ভাড়াটিয়ার তথ্য পাওয়া যায়নি।");
      return;
    }

    showTenantInfo(tenant);
  });

  /* A4 প্রিন্ট / PDF */
  printButton.addEventListener("click", () => {
    if (!selectedTenant) {
      alert("আগে একজন ভাড়াটিয়া নির্বাচন করুন।");
      return;
    }

    const printable = document.getElementById("tenantInfoPrintable");
    if (!printable) return;

    const printStyles = `
      <style>
        @page {
          size: A4;
          margin: 15mm;
        }

        html, body {
          margin: 0;
          padding: 0;
          font-family: Arial, "Noto Sans Bengali", sans-serif;
          color: #173b2b;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        #tenantInfoPrintable {
          border: 1px solid #d7e5dc !important;
          border-radius: 0 !important;
          padding: 12mm !important;
          margin: 0 !important;
          min-height: 245mm;
          box-sizing: border-box;
        }

        table {
          page-break-inside: avoid;
        }
      </style>
    `;

    if (typeof printHTML === "function") {
      printHTML(printStyles + printable.outerHTML);
    } else {
      alert("প্রিন্ট ব্যবস্থা পাওয়া যায়নি।");
    }
  });

})();



