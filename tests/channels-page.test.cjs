const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const chat=fs.readFileSync('js/portal-985-chat.js','utf8');
test('Channels and Messages share one page layout and one message design',()=>{
 assert.match(chat,/classList\.add\("p-chat-page",messages\?"p-messages-page":"p-channels-page"\)/);
 assert.equal(chat.split('drawBubbles(shown, seen)').length,2);assert.doesNotMatch(chat,/p-channel-message/);
});
test('polls and channel notification choices stay available',()=>{
 assert.match(chat,/if \(m\.pollID\)[^\n]*P\.poll\(m\.pollID, poll\)/);assert.match(chat,/channelMenu\(r, more,/);
});
