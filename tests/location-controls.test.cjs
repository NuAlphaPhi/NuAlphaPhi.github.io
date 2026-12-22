const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function harness(tab='globe'){
 const {window,document}=parseHTML('<html><body><main></main></body></html>');const root=document.querySelector('main'),calls=[];
 const brothers=[{uid:'a',pledgeName:'Alpha Bro',firstName:'Alex',chapter:'Alpha',membershipStanding:'active'},{uid:'b',pledgeName:'Beta Bro',firstName:'Ben',chapter:'Beta',membershipStanding:'alumni'}];
 const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const field=(label,type='text')=>{const wrap=el('label'),input=el('input');input.type=type;input.value='';input.setAttribute('aria-label',label);wrap.append(input);return {wrap,input};};
 const select=(label,choices,value)=>{const wrap=el('label'),input=el('select');Object.defineProperty(input,'value',{value,writable:true});input.setAttribute('aria-label',label);wrap.append(input);return {wrap,input};};
 window.napCurrentTab=tab;
 const P={listeners:[],uid:'me',brothers,blocks:new Set(),ready:f=>f(),root:()=>root,header:()=>el('header'),el,field,select,row:(...n)=>{const r=el('div');r.append(...n);return r;},button:(text,fn)=>{const b=el('button','',text);b.onclick=fn;return b;},person:id=>brothers.find(b=>b.uid===id),name:b=>b?.pledgeName||'',author:id=>el('span','',id),when:()=>'',empty:t=>el('p','',t),error:()=>{},call:async(name,data)=>{calls.push({name,data});if(name==='locationSharingSettings')return data.action==='read'?{enabled:false,audience:'all',hiddenUIDs:[]}:{saved:true};return {rows:brothers.map(b=>({id:b.uid,label:'City '+b.chapter,latitudeCell:b.uid==='a'?100:200,longitudeCell:100,updatedAt:new Date().toISOString()}))};}};
 vm.runInNewContext(fs.readFileSync('js/portal-985-map.js','utf8'),{P985:P,P985Policy:{freshArea:()=>true},window,document,Event:window.Event,clearTimeout,setInterval:()=>{},setTimeout:()=>{}});
 return {window,document,root,calls};
}
test('map filters combine chapter, standing and real-name search',async()=>{
 const h=harness();await new Promise(setImmediate);
 const count=()=>h.root.querySelector('.p-map-count').textContent;
 assert.match(count(),/^2 brothers/);
 const status=h.root.querySelector('select[aria-label="Status"]');status.value='alumni';status.onchange();assert.match(count(),/^1 brother/);
 const chapter=h.root.querySelector('select[aria-label="Chapter"]');chapter.value='Alpha';chapter.onchange();assert.match(count(),/^0 brothers/);
 status.value='all';status.onchange();const q=h.root.querySelector('input[type="search"]');q.value='Alex';q.oninput();assert.match(count(),/^1 brother/);
});
test('sharing defaults off and saved exclusions preserve audience and selected account',async()=>{
 const h=harness();await new Promise(setImmediate);
 const privacy=h.root.querySelector('details');privacy.open=true;privacy.dispatchEvent(new h.window.Event('toggle'));await new Promise(setImmediate);
 const enabled=h.root.querySelector('input[aria-label="Share my approximate area"]');assert.equal(enabled.checked,false);
 enabled.checked=true;const audience=h.root.querySelector('select[aria-label="Share with"]');audience.value='active';
 const hidden=[...h.root.querySelectorAll('details input[type="checkbox"]')].filter(n=>n!==enabled);hidden[0].checked=true;hidden[0].onchange();
 await [...h.root.querySelectorAll('button')].find(b=>b.textContent==='Save location privacy').onclick();
 const save=h.calls.find(c=>c.name==='locationSharingSettings'&&c.data.action==='save');assert.equal(save.data.enabled,true);assert.equal(save.data.audience,'active');assert.deepEqual([...save.data.hiddenUIDs],['a']);
});

test('no background map scans and no location settings request before opening privacy', async()=>{
 const h=harness('home');
 const emit=name=>h.document.dispatchEvent(new h.window.Event(name));
 emit('p985:blocks');emit('p985:privacy');
 assert.equal(h.calls.length,0);
 h.window.napCurrentTab='globe';emit('nap:tab-changed');
 assert.deepEqual(h.calls.map(c=>c.name),['visibleBrotherLocations']);
 h.window.napCurrentTab='home';emit('nap:tab-changed');
 await new Promise(setImmediate);
 assert.doesNotMatch(h.root.textContent,/City Alpha/);
 emit('p985:blocks');assert.equal(h.calls.length,1);
});
