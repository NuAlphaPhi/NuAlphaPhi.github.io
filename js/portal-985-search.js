/* Search only collections that the signed-in member is permitted to read. */
(function () {
  'use strict';
  const P = P985;
  const PAGE = 300;
  let albums = [], olderPosts = [], dialog, resultRoot, input;
  let loaded = false, loading = null, cursor = null, morePosts = true;
  const key = () => '985.search.' + P.uid;
  function history() { try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch (_) { return []; } }
  function remember(value) { try { localStorage.setItem(key(), JSON.stringify([value, ...history().filter(x => x !== value)].slice(0, 8))); } catch (_) {} }
  function records() {
    return [
      ...P.brothers.filter(b => !P.blocks.has(b.uid)).map(b => ({group:'Brothers', title:P.name(b), detail:[b.firstName,b.lastName,b.chapter,b.pledgeClass].filter(Boolean).join(' · '), open:()=>P.profile(b.uid)})),
      ...[...new Map([...olderPosts,...P.posts].map(p=>[p.id,p])).values()].filter(p=>!P.blocks.has(p.authorUid)).map(p=>({group:'Posts',id:p.id,by:p.authorUid,title:p.body || 'Photo or poll',detail:P.name(P.person(p.authorUid)),open:()=>P.openPost(p.id)})),
      ...(P.events || []).map(e=>({group:'Events',title:e.title,detail:e.location || '',open:()=>P.openEvent(e.id)})),
      ...albums.map(a=>({group:'Albums',id:a.id,title:a.title,detail:a.description || '',open:()=>window.napOpenAlbum(a.id)})),
      ...(P.rosterData?.people || []).map(r=>({group:'Roster',title:r.pledgeName || r.fullName || r.realName || r.name || 'Roster entry',detail:[r.fullName,r.realName,(P.rosterData?.classes||[]).find(c=>c.id===r.classID)?.chapter,(P.rosterData?.classes||[]).find(c=>c.id===r.classID)?.pledgeClass,r.chapter,r.pledgeClass,r.className].filter(Boolean).join(' · '),open:()=>{P.go('roster'); const field=P.root('roster')?.querySelector('input[type="search"],input'); if(field){field.value=r.pledgeName || r.realName || '';field.dispatchEvent(new Event('input'));}}}))
    ];
  }
  // Load once per visit, when a brother actually searches. Newest posts first.
  function load(older = false) {
    if (loading || (loaded && !(older && morePosts))) return;
    let query = db.collection('forumPosts').orderBy('createdAt','desc').limit(PAGE);
    if (cursor) query = query.startAfter(cursor);
    const needPosts = morePosts && (older || !P.feedComplete), uid = P.uid;
    loading = Promise.all([loaded ? null : db.collection('galleryAlbums').get(), needPosts ? query.get() : null]).then(([a,p]) => {
      if (P.uid !== uid) return;
      const rows = s => s.docs.map(d=>({...d.data(),id:d.id}));
      if (a) albums = rows(a);
      if (p) { olderPosts.push(...rows(p)); cursor = p.docs.at(-1) || cursor; morePosts = p.docs.length === PAGE; }
      else morePosts = false;
      loaded = true;
    }).catch(e => { if (resultRoot?.isConnected) P.error(resultRoot.parentNode, e); }).finally(() => { loading = null; if (loaded) draw(); });
  }
  // Recent posts and albums can reopen by ID without downloading everything.
  function reopen(item) {
    if (!item.id || P.blocks.has(item.by)) return null;
    return item.group==='Posts' ? ()=>P.openPost(item.id) : item.group==='Albums' ? ()=>window.napOpenAlbum(item.id) : null;
  }
  function draw() {
    if(!resultRoot?.isConnected) return;
    resultRoot.replaceChildren();
    const q=input.value.trim().toLowerCase();
    if(!q){
      let recent=[];try{recent=JSON.parse(localStorage.getItem(key()+'.items')||'[]');}catch(_){}
      if(recent.some(r=>r.group==="Roster")) P.ensureRoster(false);
      const available=records();
      if(recent.length)resultRoot.append(P.el('h3','','Recently opened'));
      recent.forEach(item=>{const open=reopen(item),r=available.find(r=>r.group===item.group&&r.title===item.title&&r.detail===item.detail)||(open&&{...item,open});if(r)resultRoot.append(P.button(r.group+' · '+r.title.slice(0,80),()=>{dialog.close();r.open();},'p-search-result'));});
      resultRoot.append(P.el('h3','','Recent searches'));
      history().forEach(v=>resultRoot.append(P.button(v,()=>{input.value=v;draw();},'p-search-result')));
      if(!history().length)resultRoot.append(P.empty('Find a brother, post, event, album, or roster entry.'));
      if(history().length)resultRoot.append(P.button('Clear history',()=>{localStorage.removeItem(key());draw();}));
      return;
    }
    P.ensureRoster(false);load();
    const matches=records().filter(r=>(r.title+' '+r.detail).toLowerCase().includes(q));
    for(const group of ['Brothers','Posts','Events','Albums','Roster']) {
      const rows=matches.filter(r=>r.group===group);if(!rows.length)continue;
      resultRoot.append(P.el('h3','',group+' · '+rows.length));
      rows.slice(0,20).forEach(r=>{
        const b=P.button('',()=>{remember(input.value.trim());let items=[];try{items=JSON.parse(localStorage.getItem(key()+'.items')||'[]');localStorage.setItem(key()+'.items',JSON.stringify([{group:r.group,title:r.title,detail:r.detail,...(r.id?{id:r.id,by:r.by||''}:{})},...items.filter(x=>x.title!==r.title||x.group!==r.group)].slice(0,6)));}catch(_){}dialog.close();r.open();},'p-search-result');
        b.append(P.el('strong','',r.title.slice(0,160)),P.el('small','p-muted',r.detail));resultRoot.append(b);
      });
    }
    if(!matches.length)resultRoot.append(P.empty(loaded && P.rosterData?.peopleLoaded?'No matches. Try a name, chapter, or different phrase.':'Searching…'));
    if(loaded&&morePosts){const more=P.button(loading?'Searching…':'Search older posts',()=>{more.disabled=true;more.textContent='Searching…';load(true);});more.disabled=!!loading;resultRoot.append(more);}
  }
  P.search = () => {
    if(dialog?.open){input.focus();return;}
    const box=P.el('div','p-global-search'), field=P.field('Search the portal','search');
    input=field.input;input.placeholder='Brothers, posts, events, albums, roster…';
    resultRoot=P.el('div','p-search-results');resultRoot.setAttribute('aria-live','polite');
    box.append(field.wrap,resultRoot);dialog=P.dialog('Search 985',box);
    input.oninput=draw;draw();input.focus();
  };
  P.searchButton=()=>{
    const b=P.button('',P.search,'p-search-launch');b.setAttribute('aria-label','Search the portal');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const circle=document.createElementNS(icon.namespaceURI,'circle');circle.setAttribute('cx','10.5');circle.setAttribute('cy','10.5');circle.setAttribute('r','6.5');
    const line=document.createElementNS(icon.namespaceURI,'path');line.setAttribute('d','M16 16l4.5 4.5');icon.append(circle,line);
    const mac=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/i.test(navigator.platform||'');
    b.append(icon,P.el('span','p-search-launch__label','Search the portal'),P.el('kbd','',mac?'⌘ K':'Ctrl K'));return b;
  };
  document.addEventListener('keydown',e=>{if(P.uid&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();P.search();}});
  document.addEventListener('p985:blocks',draw);
  document.addEventListener('p985:roster',draw);
})();
