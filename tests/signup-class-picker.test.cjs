const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
test('signup loads classes by chapter, resets selection and rejects malformed pledge numbers',async()=>{
 const {window,document}=parseHTML(fs.readFileSync('portal/login/index.html','utf8'));
 for(const select of document.querySelectorAll('select'))Object.defineProperty(select,'value',{value:'',writable:true});
 const requests=[];
 vm.runInNewContext(fs.readFileSync('js/portal-login.js','utf8'),{
   document,window,Intl,Date,setTimeout,URLSearchParams,location:{search:''},
   fetch:async(url,options)=>{
     const {chapter}=JSON.parse(options.body).data;requests.push(chapter);
     return {json:async()=>({result:{classes:chapter==='Alpha'?['Alpha','Beta']:['Psi']}})};
   }
 });
 const chapter=document.getElementById('portal-signup-chapter'),cls=document.getElementById('portal-signup-pledgeClass');
 assert.equal(cls.disabled,true);chapter.value='Alpha';chapter.dispatchEvent(new window.Event('change'));await new Promise(setImmediate);
 assert.deepEqual([...cls.options].map(o=>o.value),['','Alpha','Beta']);
 cls.value='Beta';chapter.value='Theta';chapter.dispatchEvent(new window.Event('change'));await new Promise(setImmediate);
 assert.deepEqual([...cls.options].map(o=>o.value),['','Psi']);assert.deepEqual(requests,['Alpha','Theta']);assert.equal(cls.value,'');
 const n=document.getElementById('portal-signup-pledgeNumber');let error='';n.setCustomValidity=value=>error=value;
 for(const value of ['00','01','1','2','99']){n.value=value;n.dispatchEvent(new window.Event('input'));assert.equal(error,'');}
 for(const value of ['100','1x','-1','1.0',' 1']){n.value=value;n.dispatchEvent(new window.Event('input'));assert.ok(error);assert.equal(n.value,value);}
});
