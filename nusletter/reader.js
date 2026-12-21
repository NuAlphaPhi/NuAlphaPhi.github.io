const $ = id => document.getElementById(id);
const reader = $("reader"), pages = $("pages"), contents = $("contents");
const standard = "nus-letter-2025-2026";
const id = new URLSearchParams(location.search).get("issue") || standard;
const mobile = matchMedia("(max-width:960px)");
const sections = [
  ["Opening pages", [[1,"Cover"],[2,"About the letter"],[3,"Contents"],[4,"985 app"]]],
  ["Upcoming events", [[5,"Event calendar"],[6,"Alumni Social"],[7,"National Meeting"]]],
  ["National Board", [[8,"Meet the board"],[11,"Meet the interns"]]],
  ["National events", [[12,"Spring Service"],[13,"Neo Retreat"],[14,"Chapter Wars"],[15,"National Gala"]]],
  ["Alumni & business", [[16,"Distinguished Alumni Award"],[17,"Brothers in Business"],[18,"NANO Nuclear Energy"],[20,"MKC Threads"],[22,"Sterling Grapes & Grains"],[24,"Evergreen on 38"],[26,"Our donors"]]],
  ["Chapters", [[27,"Chapter directory"],[28,"Alpha"],[29,"Beta"],[31,"Gamma"],[32,"Delta"],[33,"Epsilon"],[34,"Zeta"],[35,"Eta"],[37,"Theta"],[39,"Iota"],[40,"Boston University (Kappa)"]]],
  ["Looking forward", [[43,"The future of Nu Alpha Phi"],[44,"Closing letter"],[45,"What’s next"],[46,"Chapter advisors"],[47,"Chapter requirements"],[48,"Board of Directors"],[49,"Pledging policies"],[50,"Moving forward"],[51,"Back cover"]]]
];
// Four business profiles expanded to two pages each, and page 47 is new.
function revisedPage(page) {
  return page + [19,20,21,22,43].filter(start=>page>=start).length;
}
let pdf, lib, loading, owner, positionKey, current=1, zoom=1, mode="width", marked=false;
const rendered=new Map();
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const approved = p => p && !p.disabled && (!p.membershipStatus || p.membershipStatus==="approved");
function fail(message) {
  $("notice").hidden=false;
  $("message").textContent=message;
  $("loading").hidden=true;
  $("retry").hidden=false;
}
$("retry").onclick=()=>location.reload();

function setMenu(open) {
  contents.hidden=!open;
  $("menu").setAttribute("aria-expanded",String(open));
}
$("menu").onclick=()=>setMenu(contents.hidden);
reader.addEventListener("pointerdown",()=>{if(mobile.matches)setMenu(false)});
mobile.onchange=()=>setMenu(!mobile.matches);

function navigation() {
  const groups=id===standard && pdf.numPages===51 ? sections : [["Pages",Array.from({length:pdf.numPages},(_,i)=>[i+1,"Page "+(i+1)])]];
  for(const [label,items] of groups) {
    const heading=document.createElement("h2");
    heading.textContent=label;
    contents.append(heading);
    for(const [n,title] of items) {
      if(n>pdf.numPages) continue;
      const button=document.createElement("button"), number=document.createElement("small");
      button.textContent=title;
      number.textContent=String(n).padStart(2,"0");
      button.append(number);
      button.dataset.page=n;
      button.onclick=()=>{if(mobile.matches)setMenu(false);jump(n)};
      contents.append(button);
    }
  }
  setMenu(!mobile.matches);
  $("total").textContent="/ "+pdf.numPages;
  $("prev").onclick=()=>jump(current-1);
  $("next").onclick=()=>jump(current+1);
  $("page").onfocus=e=>e.target.select();
  $("jump").onsubmit=e=>{
    e.preventDefault();
    const n=Number($("page").value);
    $("page").blur();
    jump(Number.isInteger(n)&&n>0?n:current);
  };
  $("page").onblur=()=>{$("page").value=current};
  $("fit").onclick=()=>{mode=mode==="width"?"page":"width";layout()};
  for(const [name,factor] of [["in",1.2],["out",1/1.2]]) {
    $(name).onclick=()=>{mode="manual";zoom=clamp(zoom*factor,0.3,4);layout()};
  }
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape")setMenu(false);
    if(event.target.tagName==="INPUT"||event.metaKey||event.ctrlKey||event.altKey)return;
    if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
      event.preventDefault();jump(current+(event.key==="ArrowLeft"?-1:1));
    }
  });
  $("save").onclick=async()=>{
    $("save").disabled=true;
    try{
      const data=await pdf.getData();
      if(auth.currentUser?.uid!==owner)return;
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([data],{type:"application/pdf"}));
      a.download=id+".pdf";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch{alert("Download failed. Please try again.")}
    finally{$("save").disabled=false}
  };
}

function jump(n) {
  current=clamp(n,1,pdf.numPages);
  const node=pages.children[current-1];
  reader.scrollTop=node.offsetTop-pages.offsetTop;
  sync();
}
function sync(){
  const y=reader.scrollTop+reader.clientHeight*.36;
  let n=1;
  for(const node of pages.children){
    if(node.offsetTop-pages.offsetTop>y)break;
    n=Number(node.dataset.page);
  }
  current=n;
  if(document.activeElement!==$("page"))$("page").value=n;
  $("prev").disabled=n===1;$("next").disabled=n===pdf.numPages;
  $("progress").style.width=100*n/pdf.numPages+"%";
  const entries=[...contents.querySelectorAll("button")];
  const selected=entries.filter(b=>Number(b.dataset.page)<=n).at(-1);
  for(const b of entries) {
    if(b===selected)b.setAttribute("aria-current","location");
    else b.removeAttribute("aria-current");
  }
  if(marked)try{localStorage.setItem(positionKey,n)}catch{}
}
function layout(){
  const w=reader.clientWidth, margin=w<740?10:20;
  const first=pages.firstElementChild;
  if(mode==="width")zoom=Math.min(900,w-margin*2)/first.dataset.width;
  if(mode==="page")zoom=Math.min((reader.clientHeight-margin*2)/first.dataset.height,(w-margin*2)/first.dataset.width);
  $("fit").textContent=mode==="width"?"Fit page":"Fit width";
  $("out").disabled=zoom<=.3;$("in").disabled=zoom>=4;
  for(const node of pages.children){
    node.style.width=Math.floor(node.dataset.width*zoom)+"px";
    node.style.height=Math.floor(node.dataset.height*zoom)+"px";
  }
  reader.scrollLeft=(reader.scrollWidth-w)/2;
  jump(current);
  for(const node of [...rendered.keys()]){unload(node);paint(node)}
}
function unload(node){
  const item=rendered.get(node);
  if(!item)return;
  rendered.delete(node);
  item.render?.cancel();
  item.text?.cancel();
  node.replaceChildren();
  if(item.canvas)item.canvas.width=0;
  item.page?.cleanup();
}
async function links(page,node,viewport){
  const annotations=await page.getAnnotations();
  for(const a of annotations){
    if(a.subtype!=="Link"||(!a.dest&&!/^https?:\/\//i.test(a.url)))continue;
    const link=document.createElement("a");
    if(a.dest){
      link.href="#";
      link.onclick=async e=>{
        e.preventDefault();
        const dest=typeof a.dest==="string"?await pdf.getDestination(a.dest):a.dest;
        if(dest)jump(1+(typeof dest[0]==="number"?dest[0]:await pdf.getPageIndex(dest[0])));
      };
    } else {link.href=a.url;link.target="_blank";link.rel="noopener noreferrer"}
    link.setAttribute("aria-label",a.url||"Go to section");
    const [x,y,x2,y2]=viewport.convertToViewportRectangle(a.rect);
    Object.assign(link.style,{left:Math.min(x,x2)+"px",top:Math.min(y,y2)+"px",width:Math.abs(x-x2)+"px",height:Math.abs(y-y2)+"px"});
    if(rendered.get(node)?.page===page)node.append(link);
  }
}
async function paint(node){
  if(rendered.has(node))return;
  const item={};
  rendered.set(node,item);
  try {
    const page=await pdf.getPage(Number(node.dataset.page));
    if(rendered.get(node)!==item)return;
    item.page=page;
    const viewport=page.getViewport({scale:zoom});
    node.style.height=Math.floor(viewport.height)+"px";
    node.dataset.height=viewport.height/zoom;
    node.dataset.width=viewport.width/zoom;
    node.style.width=Math.floor(viewport.width)+"px";
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(6500000/(viewport.width*viewport.height)));
    const canvas=item.canvas=document.createElement("canvas");
    canvas.width=Math.ceil(viewport.width*ratio);
    canvas.height=Math.ceil(viewport.height*ratio);
    item.render=page.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
    await item.render.promise;
    if(rendered.get(node)!==item||auth.currentUser?.uid!==owner)return;
    node.replaceChildren(canvas);
    if(!marked&&Number(node.dataset.page)===current){
      marked=true;
      $("notice").hidden=true;
      try{localStorage.setItem("985.issue."+owner+"."+id,"read")}catch{}
      db.doc("roomReads/"+owner+"/rooms/"+id).set({readAt:firebase.firestore.FieldValue.serverTimestamp()}).catch(()=>{});
    }
    const layer=document.createElement("div");
    layer.className="textLayer";
    layer.style.setProperty("--total-scale-factor",zoom);
    node.append(layer);
    links(page,node,viewport).catch(()=>{});
    item.text=new lib.TextLayer({textContentSource:page.streamTextContent(),container:layer,viewport});
    item.text.render().catch(()=>{});
  }catch(e){
    if(rendered.get(node)!==item||node.querySelector("canvas"))return;
    if(!marked)fail("Couldn’t display this issue. Please try again.");
    else {
      const retry=document.createElement("button");
      retry.style.color="#61162a";retry.textContent="Reload page";
      retry.onclick=()=>{unload(node);paint(node)};
      node.replaceChildren(retry);
    }
  }
}

async function openIssue(user){
  const post=(await db.doc("forumPosts/"+id).get({source:"server"})).data();
  if(post?.kind!=="announcement"||!post.issueTitle)return fail("This issue is unavailable.");
  document.title=post.issueTitle+" · Nu Alpha Phi";
  $("edition").textContent=post.issueTitle.replace(/^NU[’']S LETTER\s+/i,"");
  lib=await import("/vendor/pdfjs/pdf.js");
  lib.GlobalWorkerOptions.workerSrc="/vendor/pdfjs/worker.js";
  const token=await user.getIdToken();
  if(auth.currentUser?.uid!==owner)return;
  loading=lib.getDocument({
    url:"https://firebasestorage.googleapis.com/v0/b/"+firebase.app().options.storageBucket+"/o/"+encodeURIComponent("newsletters/"+id+".pdf")+"?alt=media",
    httpHeaders:{Authorization:"Firebase "+token},rangeChunkSize:524288,
    standardFontDataUrl:location.origin+"/vendor/pdfjs/standard_fonts/",
    wasmUrl:location.origin+"/vendor/pdfjs/wasm/"
  });
  loading.onProgress=({loaded,total})=>{if(total)$("loading").value=loaded/total};
  pdf=await loading.promise;
  const first=(await pdf.getPage(1)).getViewport({scale:1});
  for(let i=1;i<=pdf.numPages;i++){
    const node=document.createElement("section");
    node.className="page";node.dataset.page=i;
    node.dataset.width=first.width;node.dataset.height=first.height;
    node.setAttribute("aria-label","Page "+i);
    pages.append(node);
  }
  const previousKey="985.reading."+owner+"."+id;
  const revised=id===standard && pdf.numPages===51;
  positionKey=revised ? previousKey+".51" : previousKey;
  try {
    const saved=parseInt(localStorage.getItem(positionKey),10);
    const prior=!saved && revised ? parseInt(localStorage.getItem(previousKey),10) : 0;
    current=clamp(saved || revisedPage(prior || 1),1,pdf.numPages);
  } catch {}
  $("tools").hidden=$("save").hidden=false;
  navigation();
  layout();
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting)paint(entry.target);else unload(entry.target);
  },{root:reader,rootMargin:"350px 0px"});
  for(const node of pages.children)observer.observe(node);
  let width=reader.clientWidth;
  new ResizeObserver(()=>{if(width!==reader.clientWidth){width=reader.clientWidth;layout()}}).observe(reader);
  reader.addEventListener("scroll",sync,{passive:true});
}
function signIn(){
  pages.replaceChildren();
  loading?.destroy();
  location.replace("/portal/login/?next="+encodeURIComponent("/nusletter/?issue="+id));
}
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
if(!/^nus-letter-[a-z0-9-]{1,80}$/.test(id))fail("Invalid newsletter link.");
else if(!window.auth)fail("Couldn’t connect to the portal.");
else auth.onAuthStateChanged(user=>{
  if(!user||(owner&&owner!==user.uid))return signIn();
  if(owner)return;
  owner=user.uid;
  let started=false;
  db.doc("users/"+owner).onSnapshot({includeMetadataChanges:true},snap=>{
    if(snap.metadata.fromCache)return;
    if(!approved(snap.data()))return signIn();
    if(!started){
      started=true;
      openIssue(user).catch(()=>fail("Couldn’t open the newsletter. Check your connection and try again."));
    }
  },signIn);
});
