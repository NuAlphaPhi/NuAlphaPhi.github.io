const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const chat=fs.readFileSync('js/portal-985-chat.js','utf8'),feed=fs.readFileSync('js/portal-985-feed.js','utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
function channelState(){
 const opened=[];const q={where(f,o,v){this.since=v;return this;},orderBy(){return this;},limit(n){this.max=n;return this;},onSnapshot(){opened.push(this);return()=>{};}};
 const c={P:{uid:'me',accessReady:true,me:{createdAt:new Date(1)},blocks:new Set(),date:v=>new Date(v||0)},reads:{},readsLoaded:false,channelStreams:new Map(),channelUnread:{},mutes:new Set(),channelPreferences:{},channels:()=>[{id:'general'}],lists(){},db:{collection:()=>Object.create(q)}};
 vm.createContext(c);vm.runInContext(cut(chat,'  const UNREAD_LIMIT','  const previews')+';this.sync=syncChannelUnread;this.markers=readMarkers;',c);return {c,opened};
}
test('channels wait for read markers and never reopen when a channel is read',()=>{
 const {c,opened}=channelState();c.sync();assert.equal(opened.length,0);
 c.readsLoaded=true;c.reads={'channel-general':{readAt:new Date(5000)}};c.sync();
 assert.equal(opened.length,1);assert.equal(opened[0].since.getTime(),5000);assert.equal(opened[0].max,100);
 c.reads=c.markers([{id:'channel-general',readAt:null}],new Date(9000));c.sync();
 c.reads=c.markers([{id:'channel-general',readAt:new Date(9100)}]);c.sync();assert.equal(opened.length,1);
});
test('a read marker still being saved counts as read',()=>{
 const {c}=channelState();c.channelUnread.general=[{senderUid:'bro',createdAt:8000}];
 c.reads=c.markers([{id:'channel-general',readAt:null}],new Date(9000));assert.equal(c.channelStatus({id:'general'}).unread,false);
});
test('feed keeps unchanged cards and moves only what changed',()=>{
 let made=0;const list={childNodes:[],insertBefore(n,at){const i=this.childNodes.indexOf(n);if(i>=0)this.childNodes.splice(i,1);n.moves=(n.moves||0)+1;n.remove=()=>this.childNodes.splice(this.childNodes.indexOf(n),1);this.childNodes.splice(at?this.childNodes.indexOf(at):this.childNodes.length,0,n);},replaceChildren(...n){this.childNodes=n;}};
 const c={P:{person:()=>null,name:()=>'',me:{},empty:t=>t,postCard:p=>({id:p.id,n:++made})},cards:{home:new Map()}};
 vm.createContext(c);vm.runInContext(cut(feed,'  function cardKey(','  function render() {')+';this.fill=fillList;',c);
 const a={id:'a',body:'1'},b={id:'b',body:'1'},n={id:'n',body:'1'};
 c.fill('home',list,[a,b],'');c.fill('home',list,[a,b],'');assert.equal(made,2);
 const first=list.childNodes[0];c.fill('home',list,[n,a,b],'');assert.equal(made,3);assert.equal(list.childNodes[1],first);assert.equal(first.moves,1);
 c.fill('home',list,[n,{...a,body:'2'}],'');assert.equal(made,4);assert.deepEqual(list.childNodes.map(x=>x.id),['n','a']);
 c.fill('home',list,[],'None');assert.deepEqual(list.childNodes,['None']);
});
test('no view downloads a whole posts or statistics collection',()=>{
 const search=fs.readFileSync('js/portal-985-search.js','utf8');
 for(const s of [feed,search]){assert.doesNotMatch(s,/collection\(["'](forumPosts|postStatistics)["']\)(\.orderBy\([^)]*\))?\.get\(/);assert.doesNotMatch(s,/watch\(db\.collection\("postStatistics"\),/);assert.doesNotMatch(s,/MAX_SAFE_INTEGER/);}
 assert.doesNotMatch(cut(search,'P.search = ','P.searchButton'),/collection\(/);
});
test('rules in the repo cover the newsletter, presence and private notes, and gallery limits apply to everyone',()=>{
 const db=fs.readFileSync('firestore.rules','utf8'),files=fs.readFileSync('storage.rules','utf8');
 for(const name of ['portalSessions','disaffiliationNotes','memberPlatformUsage'])assert.match(db,new RegExp('match /'+name+'/'));
 assert.match(files,/match \/newsletters\//);
 assert.match(files,/&& \(request\.resource\.metadata\.uploaderUid == request\.auth\.uid\s+\|\| [^\n]+createdByUid == request\.auth\.uid\)\s+&& request\.resource\.size/);
});

test('event pin controls are admin only, reversible and preserve announcement pins',async()=>{
 const calls=[],patches=[],buttons=[];
 let undo,closed=false;
 const P={me:{isAdmin:false},button:(label,click)=>({label,click}),run:(_,fn)=>fn(),
  call:async(name,data)=>calls.push([name,data.action,data.id,data.pinned]),
  toast:(text,fn)=>{undo=fn;}};
 const c={P,patchPost:(id,change)=>patches.push([id,change.pinned])};
 vm.runInNewContext(cut(feed,'  function addPinAction','  P.postCard ='),c);
 const menu={append:b=>buttons.push(b)},post={kind:'event',id:'event-abc',eventID:'abc'};
 const add=p=>c.addPinAction(menu,p,()=>{closed=true;});
 add(post);P.me.isAdmin=true;add({kind:'post'});add({kind:'event'});
 assert.equal(buttons.length,0);
 add(post);assert.equal(buttons[0].label,'Pin event');await buttons[0].click();
 assert.ok(closed);await undo();
 add({...post,pinned:true});assert.equal(buttons[1].label,'Unpin event');await buttons[1].click();
 assert.deepEqual(calls,[true,false,false].map(value=>['portalAction','pinPost',post.id,value]));
 assert.deepEqual(patches,[[post.id,true],[post.id,false],[post.id,false]]);
 add({kind:'announcement'});assert.equal(buttons[2].label,'Pin announcement');
});
