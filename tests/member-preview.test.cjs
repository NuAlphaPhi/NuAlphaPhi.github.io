const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
test('member preview is session-local, reversible, and never changes the account role',()=>{
 const {window,document}=parseHTML('<html><body></body></html>');
 const storage=new Map(),routes=[];
 window.location={assign:p=>routes.push(p)};
 const source=fs.readFileSync('js/portal-auth.js','utf8');
 vm.runInNewContext(source.slice(source.indexOf('  window.napPreviewProfile ='),source.indexOf('  var portalApp =')), {window,document,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
 const admin={isAdmin:true,chapter:'Kappa'};
 assert.equal(window.napPreviewProfile(admin,'owner').isAdmin,true);
 assert.equal(document.querySelector('#napMemberPreviewBar'),null);
 storage.set('nap-member-preview:owner','1');
 const preview=window.napPreviewProfile(admin,'owner');
 assert.equal(preview.isAdmin,false);assert.equal(admin.isAdmin,true);assert.equal(preview.chapter,'Kappa');
 assert.equal(window.napPreviewProfile(admin,'other-admin').isAdmin,true);
 window.napPreviewProfile(admin,'owner');document.querySelector('button').click();
 assert.equal(window.napPreviewProfile(admin,'owner').isAdmin,true);
 storage.set('nap-member-preview:member','1');
 assert.equal(window.napPreviewProfile({isAdmin:false},'member').isAdmin,false);
 assert.equal(document.querySelector('#napMemberPreviewBar'),null);assert.equal(routes.length,1);
});
test('tree pan events batch into one frame using the latest position',()=>{
 const source=fs.readFileSync('js/portal-familytree.js','utf8');
 const callbacks=[],updates=[];
 const ctx={requestAnimationFrame:fn=>{callbacks.push(fn);return callbacks.length},document:{getElementById:()=>({setAttribute:(k,v)=>updates.push(v)})},panX:0,panY:0,zoom:1};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('  var transformFrame'),source.indexOf('  function clamp')),ctx);
 for(let i=0;i<100;i++){ctx.panX=i;ctx.applyTransform()}
 assert.equal(callbacks.length,1);callbacks[0]();assert.deepEqual(updates,['translate(99,0) scale(1)']);
});
