const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/portal-985-chat.js','utf8');
test('conversation ages read now, minutes, hours, days, then weeks',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('  function sinceMessage('),source.indexOf('  function messagesWelcome(')),ctx);
 const now=1e12,age=minutes=>ctx.sinceMessage(new Date(now-minutes*60000),now);
 assert.deepEqual([-1,0,5,59,60,1439,1440,10079,10080].map(age),['now','now','5m','59m','1h','23h','1d','6d','1w']);
});
test('the compose icon keeps a readable name',()=>{
 assert.match(source,/compose\.setAttribute\("aria-label","New message"\)/);
});
