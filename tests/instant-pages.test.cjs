const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function roster(){
 const {document,Event,CustomEvent}=parseHTML('<div id="p985-roster"></div>');
 const frames=[],feeds={},window={napCurrentTab:'home'};let ready;
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 const field=()=>({wrap:el('label'),input:el('input')});let draws=0;
 const P={uid:'me',me:{},grant:{},brothers:[],chapters:['Alpha'],listeners:[],el,field,select:field,name:b=>b.pledgeName,
  button:(t,f,c)=>{const b=el('button',c,t);b.onclick=f;return b;},row:(...n)=>{const r=el('div');r.append(...n);return r;},empty:t=>el('p','',t),
  header:(t,s)=>{if(s)draws++;const h=el('header');h.append(el('h1','',t),el('p','',s));return h;},
  root:t=>document.getElementById('p985-'+t),ready:f=>{ready=f;},watch:(name,fn,root,failed)=>{feeds[name]={fn,failed};}};
 const ctx={P985:P,window,document,Event,CustomEvent,auth:{},db:{collection:n=>n},requestAnimationFrame:f=>frames.push(f),setTimeout:f=>f()};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/portal-985-roster.js','utf8'),ctx);ready();
 return {root:P.root('roster'),feeds,draws:()=>draws,frame:()=>{for(const f of frames.splice(0))f();},
  open:tab=>{window.napCurrentTab=tab;document.dispatchEvent(new CustomEvent('nap:tab-changed',{detail:{tab}}));},
  load(){feeds.masterRosterClasses.fn([{id:'c',chapter:'Alpha',pledgeClass:'Beta'}]);feeds.masterRoster.fn([{id:'r',classID:'c',fullName:'A B',pledgeName:'ONE'}]);feeds.rosterTreeLinks.fn([]);feeds.familyTree.fn([]);}};
}
test('the roster shows a loading view at once and draws only after it can appear',()=>{
 const r=roster();r.open('roster');assert.ok(r.root.querySelector('.portal-panel-loading'));
 r.load();assert.ok(r.root.querySelector('.portal-panel-loading'));assert.equal(r.draws(),0);
 r.frame();assert.equal(r.draws(),1);assert.match(r.root.textContent,/ONE/);assert.equal(r.root.querySelector('.portal-panel-loading'),null);
});
test('returning to an unchanged roster keeps it, and edits made elsewhere refresh it',()=>{
 const r=roster();r.open('roster');r.load();r.frame();
 r.open('home');r.open('roster');r.frame();assert.equal(r.draws(),1);
 r.open('home');r.feeds.masterRoster.fn([{id:'r',classID:'c',fullName:'A B',pledgeName:'TWO'}]);r.open('roster');r.frame();
 assert.equal(r.draws(),2);assert.match(r.root.textContent,/TWO/);
});
test('a failed source never leaves the roster loading forever',()=>{
 const r=roster();r.open('roster');r.feeds.masterRosterClasses.fn([]);r.feeds.masterRoster.failed();r.feeds.rosterTreeLinks.fn([]);r.feeds.familyTree.fn([]);r.frame();
 assert.equal(r.root.querySelector('.portal-panel-loading'),null);assert.match(r.root.textContent,/couldn’t load/);
});
test('the family tree yields to its loading view and reuses a finished drawing',()=>{
 const s=fs.readFileSync('js/portal-familytree.js','utf8');const frames=[];let renders=0;
 const data={settled:false,treeLoaded:false,tree:[{id:'a'}],people:[],classes:[],links:{}};
 const ctx={window:{napCurrentTab:'family-tree',P985:{rosterData:data}},document:{addEventListener(){}},currentUid:'me',newLineageBtn:null,allMembers:[],emptyEl:{},loadingEl:{hidden:true},drawn:null,drawQueued:false,pendingFocus:'',
  isAdmin:()=>false,syncExportAccess(){},findMember(){},focusOnMember(){},render(){renders++;},requestAnimationFrame:f=>frames.push(f),setTimeout:f=>f()};
 vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('  function syncTree()'),s.indexOf('  /* ---------- Layout')),ctx);
 const frame=()=>{for(const f of frames.splice(0))f();};
 ctx.syncTree();assert.equal(ctx.loadingEl.hidden,false);assert.equal(frames.length,0);
 ctx.window.P985.rosterData={...data,settled:true,treeLoaded:true};ctx.syncTree();assert.equal(renders,0);assert.equal(ctx.loadingEl.hidden,false);
 frame();assert.equal(renders,1);assert.equal(ctx.loadingEl.hidden,true);
 ctx.syncTree();frame();assert.equal(renders,1);
 ctx.window.P985.rosterData={...ctx.window.P985.rosterData,tree:[{id:'b'}]};ctx.syncTree();frame();assert.equal(renders,2);
});
