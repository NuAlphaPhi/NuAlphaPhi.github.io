const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
async function form(birthday, overrides={}, db={}){
 const {document,window}=parseHTML(fs.readFileSync('portal/login/index.html','utf8'));
 const calls=[];let created=0;
 for(const [id,value] of Object.entries({firstname:'Test',lastname:'Brother',email:'test@example.com',password:'password123',confirm:'password123',birthday,phone:'2125550100',pledgeName:'Test',pledgeNumber:'01'}))document.getElementById('portal-signup-'+id).value=value;
 for(const [id,value] of [['chapter','Alpha'],['country','+1']])Object.defineProperty(document.getElementById('portal-signup-'+id),'value',{value,configurable:true});
 const classes=document.getElementById('portal-signup-pledgeClass');
 Object.defineProperty(classes,'value',{value:'',writable:true});
 // Exercise the application validation independently of browser constraint checks.
 document.getElementById('portalSignupForm').reportValidity=()=>true;
 const b=document.getElementById('portal-signup-birthday');b.min=b.getAttribute('min');
 document.getElementById('portalSignupForm').reset=()=>{};
 window.napPhone={canonical:()=>'+12125550100'};
 const auth={currentUser:{getIdToken:async()=>'test'},createUserWithEmailAndPassword:async()=>{created++;return {user:{uid:'test'}};}};
 Object.assign(auth,overrides);
 vm.runInNewContext(fs.readFileSync('js/portal-login.js','utf8'),{window,document,auth,db,URLSearchParams,location:{search:''},fetch:async(url,options)=>{calls.push({url,data:JSON.parse(options.body).data});return {json:async()=>({result:url.endsWith('/membershipClasses')?{classes:['Alpha']}:{submitted:true}})};}});
 await new Promise(setImmediate);
 assert.equal(classes.disabled,false);
 assert.equal(classes.querySelector('option[value="Alpha"]').textContent,'Alpha');
 classes.value='Alpha';
 document.getElementById('portalSignupForm').dispatchEvent(new window.Event('submit',{cancelable:true}));
 return {calls,created:()=>created,document};
}
test('missing, impossible and future birthdays stop signup before account creation',async()=>{
 for(const birthday of ['', '2003-02-29','2999-01-01','1899-12-31']){
  const h=await form(birthday);await new Promise(setImmediate);assert.equal(h.created(),0);assert.deepEqual(h.calls.map(c=>c.url.split('/').pop()),['membershipClasses']);assert.match(h.document.getElementById('signup-error').textContent,/date of birth/);
 }
});
test('valid leap-day birthday is included in membership request',async()=>{
 const h=await form('2004-02-29');await new Promise(setImmediate);assert.equal(h.created(),1);assert.equal(h.calls.find(c=>c.url.endsWith('/submitMembership')).data.birthday,'2004-02-29');
});
const existingLogin = {
 createUserWithEmailAndPassword: async()=>{throw {code:'auth/email-already-in-use'}},
 signInWithEmailAndPassword: async()=>({user:{uid:'test'}})
};
test('unfinished signup can reset and resume without losing other fields',async()=>{
 let sent,verified=false;
 const h=await form('2004-02-29',{
  ...existingLogin,
  signInWithEmailAndPassword:async()=>{
   if(!verified)throw {code:'auth/invalid-credential'};
   return {user:{uid:'test'}};
  },
  sendPasswordResetEmail:async email=>{sent=email}
 },{doc:()=>({get:async()=>({exists:false})})});
 await new Promise(setImmediate);
 const el=id=>h.document.getElementById(id);
 assert.equal(el('signup-recovery').hidden,false);
 assert.match(el('signup-error').textContent,/existing password/);
 assert.equal(h.calls.some(c=>c.url.endsWith('/submitMembership')),false);
 el('signup-reset').click();
 await new Promise(setImmediate);
 assert.equal(sent,'test@example.com');
 assert.equal(el('portal-signup-password').value,'');
 assert.equal(el('portal-signup-firstname').value,'Test');
 verified=true;
 el('portal-signup-password').value=el('portal-signup-confirm').value='reset-password';
 el('portalSignupForm').dispatchEvent(new h.document.defaultView.Event('submit'));
 await new Promise(setImmediate);
 assert.equal(h.calls.filter(c=>c.url.endsWith('/submitMembership')).length,1);
 assert.equal(el('signup-recovery').hidden,true);
});
test('approved member sees sign-in guidance without resubmitting',async()=>{
 const h=await form('2004-02-29',existingLogin,{doc:()=>({get:async()=>({exists:true,data:()=>({status:'approved'})})})});
 await new Promise(setImmediate);
 assert.match(h.document.getElementById('signup-error').textContent,/already approved/);
 assert.equal(h.calls.some(c=>c.url.endsWith('/submitMembership')),false);
});
