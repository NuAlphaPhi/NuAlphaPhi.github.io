const {test}=require("node:test");
const assert=require("node:assert/strict");
const {parseHTML}=require("linkedom");
const vm=require("node:vm");
const code=require("node:fs").readFileSync("js/portal-newsletters.js","utf8");
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const issue={id:"nus-letter-2025-2026",issueTitle:"NU’S LETTER 2025–2026",body:"Annual issue",createdAt:1,kind:"announcement"};
function setup({read=false,admin=false,ok=true,search=""}={}){
  const {document}=parseHTML("<html><body></body></html>");
  const mem=()=>{const values=new Map();return {setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)}};
  const dialogs=[],marks=[],user={uid:"me",metadata:{lastSignInTime:"today"},getIdToken:async()=>"test"};
  const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls||"";e.textContent=text||"";return e};
  const P={el,uid:"me",me:{isAdmin:admin},date:x=>x,stamp:()=>1,mergeIssues:()=>{},
    watch:(q,f)=>P.feed=f,button:(label,fn)=>{const b=el("button","",label);b.onclick=fn;return b},
    row:(...items)=>{const r=el("div");r.append(...items);return r},
    dialog:(title,body)=>{const d=el("dialog");d.open=true;d.append(body);d.close=()=>d.open=false;dialogs.push(d);return d}};
  const db={collection:()=>({where:()=>({})}),doc:path=>({get:async()=>({exists:read,metadata:{fromCache:false}}),set:async()=>marks.push(path)})};
  vm.runInNewContext(code,{window:{P985:P,location:{search}},URLSearchParams,db,auth:{currentUser:user},firebase:{app:()=>({options:{storageBucket:"test"}})},localStorage:mem(),sessionStorage:mem(),AbortController,URL,navigator:{pdfViewerEnabled:true},fetch:async()=>({ok,blob:async()=>new Blob(["%PDF-1.7"])})});
  P.issueArchive(document.body);P.feed([issue]);
  return {dialogs,marks,document,P,user};
}
test("dismiss lasts one login and permanent choice is per issue",async()=>{
  const {P,dialogs,marks,user,document}=setup();await wait();
  assert.equal(document.body.textContent.includes("Publish issue"),false);
  dialogs[0].querySelectorAll("button")[1].click();P.feed([issue]);await wait();
  assert.equal(dialogs.length,1);assert.equal(marks.length,0);
  user.metadata.lastSignInTime="tomorrow";P.feed([issue]);await wait();
  dialogs[1].querySelectorAll("button")[2].click();
  assert.deepEqual(marks,["roomReads/me/rooms/nus-letter-2025-2026"]);
  P.feed([issue,{...issue,id:"nus-letter-next",createdAt:2}]);await wait();
  assert.equal(dialogs.length,3);
});
test("server read marker suppresses popup but keeps archive and admin publisher",async()=>{
  const {document,dialogs}=setup({read:true,admin:true});await wait();
  assert.equal(dialogs.length,0);assert.match(document.body.textContent,/Open PDF/);assert.match(document.body.textContent,/Publish issue/);
});
test("only a loaded PDF counts as opened",async()=>{
  for(const ok of [true,false]){
    const {dialogs,marks}=setup({ok});await wait();dialogs[0].querySelector("button").click();await wait();
    assert.equal(marks.length,0);
    if(ok){dialogs[1].querySelector("iframe").onload();assert.equal(marks.length,1);dialogs[1].cleanup()}
    else assert.match(dialogs[1].textContent,/Couldn’t load/);
  }
});
test("share link opens the specified edition once, even after permanent dismissal",async()=>{
  const {dialogs,P}=setup({read:true,search:"?issue="+issue.id});
  await wait();
  P.feed([issue,{...issue,id:"nus-letter-new",createdAt:3}]);await wait();
  assert.equal(dialogs.length,1);
  assert.equal(dialogs[0].querySelector("iframe").title,issue.issueTitle);
  dialogs[0].cleanup();
});
