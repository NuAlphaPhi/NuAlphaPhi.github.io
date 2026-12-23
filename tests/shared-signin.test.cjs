const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function load({main,server}){
 const calls=[];
 const auth={signInWithEmailAndPassword:async(e,p)=>{calls.push(['main',e,p]);if(main)throw main;return 'main';},signInWithCustomToken:async t=>{calls.push(['token',t]);return 'token';}};
 const c=vm.createContext({firebase:{auth:()=>auth},fetch:async(url,o)=>{const name=url.split('/').pop();calls.push([name,JSON.parse(o.body).data]);if(server instanceof Error)throw server;return {ok:!server?.error,json:async()=>server};}});
 vm.runInContext(fs.readFileSync('js/portal-signin.js','utf8'),c);return {c,calls};
}
const plain=v=>JSON.parse(JSON.stringify(v));
test('a main email signs in directly without asking the server',async()=>{
 const {c,calls}=load({});assert.equal(await c.napSignIn(' bro@example.com ','pw'),'main');assert.deepEqual(plain(calls),[['main','bro@example.com','pw']]);
});
test('an extra sign-in email falls back to the server only after a credential failure',async()=>{
 const {c,calls}=load({main:{code:'auth/invalid-credential'},server:{result:{token:'t'}}});assert.equal(await c.napSignIn('extra@example.com','pw'),'token');
 assert.deepEqual(plain(calls.slice(1)),[['emailAliasSignIn',{email:'extra@example.com',password:'pw'}],['token','t']]);
 const limited=load({main:{code:'auth/too-many-requests'}});await assert.rejects(limited.c.napSignIn('a@example.com','pw'),e=>/Too many attempts/.test(limited.c.napSignInError(e)));assert.equal(limited.calls.length,1);
});
test('a phone number uses phone sign-in',async()=>{
 const {c,calls}=load({server:{result:{token:'t'}}});await c.napSignIn('212-555-0100','pw');assert.deepEqual(plain(calls),[['phoneSignIn',{phone:'212-555-0100',password:'pw'}],['token','t']]);
});
test('wrong passwords, lost connections and blanks each say what happened',async()=>{
 const message=async(o,id='1',pw='pw')=>{const {c}=load(o);try{await c.napSignIn(id,pw);}catch(e){return c.napSignInError(e);}};
 assert.match(await message({server:{error:{message:'Incorrect phone number or password.'}}}),/Incorrect phone/);
 assert.match(await message({server:TypeError('Failed to fetch')}),/Could not connect/);
 assert.match(await message({},'',''),/Enter your email or phone/);
});
test('every sign-in page loads the shared sign-in before its own script',()=>{
 for(const [page,script] of [['portal/login/index.html','js/portal-login.js'],['event/index.html','/event/event.js'],['event/fallback.js','/event/event.js'],['operations/index.html','/operations/operations.js'],['form-view.html','js/form-view.js']]){
  const s=fs.readFileSync(page,'utf8');assert.ok(s.indexOf('js/portal-signin.js')>0&&s.indexOf('js/portal-signin.js')<s.indexOf(script),page);
 }
 for(const f of ['js/portal-login.js','js/form-view.js','event/event.js','operations/operations.js'])assert.match(fs.readFileSync(f,'utf8'),/napSignIn\(/,f);
});
