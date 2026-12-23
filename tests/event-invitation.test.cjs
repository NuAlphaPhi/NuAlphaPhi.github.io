const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const fixture={id:'test',title:'Brotherhood gathering',description:'A night together.',start:Date.now()+86400000,end:Date.now()+90000000,deadline:Date.now()+3600000,timeZone:'America/New_York',locationTBD:true,capacity:20,reservedSeats:6,plusOnes:true,plusOneLimit:2,hosts:[{id:'host',name:'VIRO',fullName:'Aiden Yue',hasPhoto:true}]};
async function page(search=''){const {document}=parseHTML(fs.readFileSync('event/index.html','utf8'));const ctx=vm.createContext({document,location:{pathname:'/event/test',search},URLSearchParams,Intl,Date,AbortSignal,navigator:{},setTimeout,crypto:require('node:crypto').webcrypto,firebase:{auth:()=>({currentUser:null,onAuthStateChanged(){}})},fetch:async()=>({ok:true,json:async()=>fixture})});vm.runInContext(fs.readFileSync('js/portal-signin.js','utf8'),ctx);vm.runInContext(fs.readFileSync('event/event.js','utf8'),ctx);await new Promise(r=>setImmediate(r));return{document,ctx};}
test('invitation renders schedule, hosts, available capacity and authenticated RSVP gate',async()=>{const {document:d}=await page();assert.equal(d.getElementById('title').textContent,fixture.title);assert.match(d.getElementById('schedule').textContent,/Ends/);assert.match(d.getElementById('host').textContent,/Aiden Yue/);assert.match(d.getElementById('facts').textContent,/14 of 20 spots left/);assert.match(d.getElementById('facts').textContent,/TBD/);assert.equal(d.getElementById('response').hidden,true);assert.equal(d.getElementById('peopleContent').hidden,true);assert.equal(d.getElementById('login').hidden,false);});
test('plus-one form requires all four fields and activity distinguishes status updates',async()=>{const {document:d,ctx}=await page();vm.runInContext('guest()',ctx);assert.deepEqual([...d.querySelectorAll('#guests input')].map(i=>i.dataset.field),['firstName','lastName','phone','relationship']);assert.ok([...d.querySelectorAll('#guests input')].every(i=>i.required));vm.runInContext("renderActivity([{name:'VIRO',kind:'rsvp',status:'maybe',previousStatus:'going',plusOneCount:0},{name:'Mosaic',kind:'rsvp',status:'going',plusOneCount:0}])",ctx);assert.match(d.getElementById('comments').textContent,/Updated their RSVP to Maybe/);assert.match(d.getElementById('comments').textContent,/RSVP’d Going/);});
test('direct and fallback invitation markup stay identical',()=>{const get=f=>parseHTML(fs.readFileSync(f,'utf8')).document.getElementById('event').outerHTML;assert.equal(get('event/index.html'),get('404.html'));});
test('signing in confirms the chosen RSVP only for an approved member',async()=>{
 for(const approved of [true,false]){
  const {document:d,ctx}=await page();let user=null,calls=[];
  ctx.firebase={auth:()=>({currentUser:user,signInWithEmailAndPassword:async()=>{user={uid:'test',email:'test@example.test',getIdToken:async()=> 'fixture-token'};}}),firestore:()=>({doc:()=>({get:async()=>({exists:true,data:()=>({status:'pending',eventRSVP:{eventID:'test'}})})})})};
  ctx.fetch=async(url,options)=>{if(!options?.body)return{ok:true,json:async()=>fixture};const data=JSON.parse(options.body).data;calls.push(data.action);if(!approved)return{ok:false,json:async()=>({error:{message:'Approval required'}})};const result=data.action==='attendance'?{status:null,guests:[]}:data.action==='rsvp'?{status:'maybe'}:{rows:[],next:null,attendeesUnlocked:true};return{ok:true,json:async()=>({result})};};
  vm.runInContext("pendingStatus='maybe'",ctx);d.getElementById('email').value='test@example.test';d.getElementById('password').value='synthetic-test';await d.getElementById('login').onsubmit({preventDefault(){},submitter:{disabled:false}});
  assert.equal(calls.includes('rsvp'),approved);assert.match(d.getElementById('notice').textContent,approved?/RSVP confirmed: maybe/:/pending account approval/);
 }
});

test('Open in 985 uses HTTPS and the web fallback keeps RSVP available without a loop',async()=>{
 const {document}=await page();
 const link=new URL(document.getElementById('open').href);
 assert.equal(link.origin,'https://www.nualphaphi.com');
 assert.equal(link.pathname,'/event/test');
 const {document:fallback}=await page(link.search);
 assert.equal(fallback.getElementById('open').hasAttribute('href'),false);
 assert.equal(fallback.getElementById('event').hidden,false);
 assert.equal(fallback.getElementById('login').hidden,false);
});

test('calendar download preserves dates, escapes user content and includes a reminder',async()=>{
 const {document,ctx}=await page();
 let file;
 ctx.Blob=Blob;
 ctx.URL={createObjectURL(blob){file=blob;return 'blob:test'},revokeObjectURL(){}};
 ctx.setTimeout=fn=>fn();
 ctx.sample={title:'Gala, 2026; chapter',description:'Line one\nLine two',location:'Boston',start:'2026-11-10T20:00:00Z'};
 vm.runInContext('event=sample',ctx);
 document.getElementById('calendar').click();
 assert.match(file.type,/^text\/calendar/);
 const body=await file.text();
 assert.match(body,/DTSTART:20261110T200000Z/);
 assert.match(body,/DTEND:20261110T210000Z/);
 assert.ok(body.includes('SUMMARY:Gala\\, 2026\\; chapter'));
 assert.ok(body.includes('DESCRIPTION:Line one\\nLine two'));
 assert.ok(body.includes('BEGIN:VALARM\r\nTRIGGER:-PT15M\r\nACTION:DISPLAY'));
 ctx.sample.end='2026-11-10T22:30:00Z';
 document.getElementById('calendar').click();
 assert.match(await file.text(),/DTEND:20261110T223000Z/);
});
