const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function form(birthday){
 const {document,window}=parseHTML(fs.readFileSync('portal/login/index.html','utf8'));
 const calls=[];let created=0;
 for(const [id,value] of Object.entries({firstname:'Test',lastname:'Brother',email:'test@example.com',password:'password123',confirm:'password123',birthday,phone:'2125550100',pledgeName:'Test',pledgeClass:'Alpha',pledgeNumber:'01'}))document.getElementById('portal-signup-'+id).value=value;
 for(const [id,value] of [['chapter','Alpha'],['country','+1']])Object.defineProperty(document.getElementById('portal-signup-'+id),'value',{value,configurable:true});
 const b=document.getElementById('portal-signup-birthday');b.min=b.getAttribute('min');
 document.getElementById('portalSignupForm').reset=()=>{};
 window.napPhone={canonical:()=>'+12125550100'};
 const auth={currentUser:{getIdToken:async()=>'test'},createUserWithEmailAndPassword:async()=>{created++;return {user:{uid:'test'}};}};
 vm.runInNewContext(fs.readFileSync('js/portal-login.js','utf8'),{window,document,auth,db:{},URLSearchParams,location:{search:''},fetch:async(url,options)=>{calls.push({url,data:JSON.parse(options.body).data});return {json:async()=>({result:{submitted:true}})};}});
 document.getElementById('portalSignupForm').dispatchEvent(new window.Event('submit',{cancelable:true}));
 return {calls,created:()=>created,document};
}
test('missing, impossible and future birthdays stop signup before account creation',async()=>{
 for(const birthday of ['', '2003-02-29','2999-01-01','1899-12-31']){
  const h=form(birthday);await new Promise(setImmediate);assert.equal(h.created(),0);assert.equal(h.calls.length,0);assert.match(h.document.getElementById('signup-error').textContent,/date of birth/);
 }
});
test('valid leap-day birthday is included in membership request',async()=>{
 const h=form('2004-02-29');await new Promise(setImmediate);assert.equal(h.created(),1);assert.equal(h.calls.find(c=>c.url.endsWith('/submitMembership')).data.birthday,'2004-02-29');
});
