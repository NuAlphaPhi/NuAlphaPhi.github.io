const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const source=fs.readFileSync('js/portal-985-admin.js','utf8'),routes=fs.readFileSync('js/portal-routes.js','utf8');
test('administration draws when sign-in finished before its script loaded',()=>{
 const {document}=parseHTML('<button id="adminNavBtn"></button><div id="p985-admin"></div>');
 const drawn=new Error('reached the page');
 const P={uid:'me',me:{isAdmin:true},grant:{},events:[],listeners:[],ready:f=>f(),root:()=>{throw drawn;},ensureRoster(){}};
 const window={napCurrentTab:'admin',NAP_ROUTES:{sections:['Applications'],slug:s=>s.toLowerCase(),register:(_,fn)=>fn('applications')}};
 const ctx={P985:P,window,document,db:{},auth:{}};vm.createContext(ctx);
 assert.throws(()=>vm.runInContext(source,ctx),error=>error===drawn);
});
test('advisors are managed only under Leadership',()=>{
 assert.doesNotMatch(source+routes,/Alumni advisors/);
 assert.match(source,/multiple\(chapter\+" Advisors","chapterAdvisor-"/);
});
