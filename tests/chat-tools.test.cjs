const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const chat=fs.readFileSync('js/portal-985-chat.js','utf8'),rules=fs.readFileSync('firestore.rules','utf8');
function tools(){
 const {document,window}=parseHTML('<body></body>'),ctx={window,document,console,setTimeout};window.P985={
  el:(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},date:v=>v?.toDate?v.toDate():new Date(v||0)};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/portal-chat-tools.js','utf8'),ctx);return window.P985;
}
test('last active shows now, minutes, hours, then nothing after a day or when unknown',()=>{
 const P=tools(),now=1e12,at=minutes=>P.activeLabel(new Date(now-minutes*60000),now);
 assert.deepEqual([-1,0,2,3,59,60,1439,1440].map(at),['Active now','Active now','Active now','Active 3m ago','Active 59m ago','Active 1h ago','Active 23h ago','']);
 assert.equal(P.activeLabel(null,now),'');
});
test('every emoji has search words and appears once per set',()=>{
 for(const set of tools().emojiSets){
  assert.ok(set.rows.every(r=>r.emoji&&/^[a-z]/.test(r.words)),set.name);
  assert.equal(new Set(set.rows.map(r=>r.emoji)).size,set.rows.length,set.name);
 }
});
test('a sticker is readable text the phone app can show, and ordinary text is never a sticker',()=>{
 const P=tools();
 for(const body of P.stickers){assert.ok(body.length<40);assert.match(P.sticker(body).src,/^data:image\/svg\+xml,/);}
 assert.equal(P.sticker('see you at 8'),null);assert.equal(P.sticker(''),null);
});
test('members can only write their own presence and clear their own chats',()=>{
 const presence=rules.slice(rules.indexOf('match /memberPresence/'),rules.indexOf('match /pushDevices/'));
 assert.match(presence,/allow get:/);assert.doesNotMatch(presence,/allow (read|list)/);
 assert.match(presence,/create, update: if isSocialMember\(\) && request\.auth\.uid == uid/);
 assert.match(presence,/blocks\/\$\(uid\)\/members\/\$\(request\.auth\.uid\)/);
 assert.match(rules,/hasOnly\(\['muted','shareReceipts','clearedAt'\]\)/);
});
test('blocking and deleting ask first',()=>{
 for(const title of ['Block " + name','Delete chat?'])assert.ok(chat.includes('P.askTo({ title: "'+title),title);
});
