/* Shared with the native Brotherhood Library and Saved screens. */
(function(P){
  const el=P.el, button=P.button;
  let folders=[], files=[], saved=[], folder='', search='', loaded=false;
  const retries=new Map();
  const coll=()=>db.collection('saved').doc(P.uid).collection('items');
  function saveButton(kind,target,title){
    const id=kind+'-'+target;
    const b=button('',async()=>{
      b.disabled=true;
      try{
        const ref=coll().doc(id);
        if(saved.some(x=>x.id===id))await ref.delete();
        else await ref.set({kind,target,title:title.slice(0,300),createdAt:P.stamp()});
      }catch(e){P.toast(e.message);}finally{b.disabled=false;}
    },'p-btn');
    b.dataset.save985=id;
    sync(b);return b;
  }
  function sync(b){
    const on=saved.some(x=>x.id===b.dataset.save985);
    b.textContent=on?'✓ Saved':'Save';
    b.setAttribute('aria-pressed',String(on));
    b.title=on?'Remove from Saved':'Add to Saved';
  }
  P.saveButton=saveButton;
  function action(action,id,extra={}){return P.call('libraryAction',{action,id,...extra});}
  function rename(item,type){
    const form=el('form','p-card'),field=P.field('Name','text',item?.name||'');
    field.input.maxLength=160;field.input.required=true;
    const submit=el('button','p-btn primary','Save');form.append(field.wrap,submit);
    const d=P.dialog(item?'Rename':'New collection',form);
    form.onsubmit=e=>{e.preventDefault();P.run(form,async()=>{
      submit.disabled=true;
      try{await action(item?'rename'+type:'createFolder',item?.id||crypto.randomUUID(),{name:field.input.value});d.close();}
      finally{submit.disabled=false;}
    });};
  }
  async function open(file,download){
    const response=await fetch('https://firebasestorage.googleapis.com/v0/b/'+firebase.app().options.storageBucket+'/o/'+encodeURIComponent('brotherLibrary/'+file.id+'/asset')+'?alt=media',{headers:{Authorization:'Firebase '+await auth.currentUser.getIdToken()}});
    if(!response.ok)throw Error('File unavailable. Refresh the library and try again.');
    const blob=await response.blob(),url=URL.createObjectURL(blob);
    const link=el('a','p-btn','Download');link.href=url;link.download=file.filename;
    if(download){link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);return;}
    const box=el('div','lib-preview');
    if(blob.type==='application/pdf'||/\.pdf$/i.test(file.filename)){
      const frame=el('iframe');frame.title=file.name;frame.src=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));box.append(frame);
    }else if(/^image\/(png|jpeg|gif|webp|avif)$/.test(blob.type)){
      const img=el('img');img.src=url;img.alt=file.name;box.append(img);
    }else box.append(el('p','p-muted','Download this file to open it on your device.'));
    box.append(link);const d=P.dialog(file.name,box);
    d.addEventListener('close',()=>{URL.revokeObjectURL(url);if(box.querySelector('iframe'))URL.revokeObjectURL(box.querySelector('iframe').src);},{once:true});
  }
  function fileRow(file,root){
    const row=el('article','lib-row');
    row.append(button(file.name,()=>P.run(root,()=>open(file,false)),'lib-title'),saveButton('document',file.id,file.name),button('Download',()=>P.run(root,()=>open(file,true))));
    if(P.me.isAdmin)row.append(button('Manage',()=>{
      const box=el('div','lib-actions'),d=P.dialog(file.name,box);
      box.append(button('Rename',()=>{d.close();rename(file,'File');}));
      const options=folders.filter(f=>f.id!==file.folderId&&(!f.pdfOnly||/\.pdf$/i.test(file.filename)));
      if(options.length){
        const to=P.select('Move to',options.map(f=>[f.id,f.name]),options[0].id);
        box.append(to.wrap,button('Move file',()=>P.run(box,async()=>{await action('moveFile',file.id,{folderId:to.input.value});d.close();})));
      }
      box.append(button('Delete file',()=>P.run(box,async()=>{if(await P.confirm('Permanently delete this file?')){await action('deleteFile',file.id);d.close();}}),'p-btn danger'));
    }));
    return row;
  }
  async function upload(job){
    if(job.running)return;
    job.running=true;job.error='';draw();
    const {file,id,folderId}=job;
    try{
      if(!job.sent){
        const ref=storage.ref('brotherLibrary/'+id+'/asset');
        await ref.put(file,{contentType:/\.pdf$/i.test(file.name)?'application/pdf':file.type||'application/octet-stream'});
        job.sent=true;
      }
      await action('addFile',id,{folderId,filename:file.name,name:file.name});
      retries.delete(id);
    }catch(e){job.error=e.message;}finally{job.running=false;draw();}
  }
  function draw(){
    const root=P.root('library'),book=P.root('saved');
    if(!root||!book)return;
    book.replaceChildren(P.header('Saved','Your bookmarked events and library files.'));
    if(!saved.length)book.append(P.empty('Save an event or document to find it here.'));
    for(const mark of saved){
      const file=files.find(x=>x.id===mark.target);
      if(mark.kind==='document'&&file)book.append(fileRow(file,book));
      else{
        const row=el('article','lib-row');
        row.append(mark.kind==='event'?button(mark.title,()=>P.openEvent(mark.target),'lib-title'):el('span','lib-title',mark.title),saveButton(mark.kind,mark.target,mark.title));book.append(row);
      }
    }
    const current=folders.find(f=>f.id===folder);
    root.replaceChildren(P.header(current?.name||'Brotherhood Library',current?'Documents in this collection':'Explore shared documents and resources.'));
    if(!current)root.append(el('p','p-muted','Browse collections or search for a document across the library.'));
    const tools=el('div','lib-actions');
    if(current)tools.append(button('← Collections',()=>{folder='';search='';draw();}));
    const input=P.field('Search','search',search);
    input.input.placeholder=current?'Find a file':'Find a collection or file';
    input.input.oninput=()=>{search=input.input.value;renderList();};tools.append(input.wrap);
    if(P.me.isAdmin){
      if(!current)tools.append(button('＋ New collection',()=>rename(null),'p-btn primary'));
      else{
        const pick=el('input');pick.type='file';pick.multiple=true;pick.hidden=true;if(current.pdfOnly)pick.accept='.pdf';
        pick.onchange=async()=>{
          for(const file of [...pick.files]){
            if(!file.size||file.size>52428800||file.name.length>160||(current.pdfOnly&&!/\.pdf$/i.test(file.name))){P.toast('Choose a valid file up to 50 MB with a shorter filename.');continue;}
            const job={id:crypto.randomUUID(),folderId:current.id,file};retries.set(job.id,job);await upload(job);
          }
        };
        tools.append(pick,button('Upload files',()=>pick.click(),'p-btn primary'),button('Rename',()=>rename(current,'Folder')));
        if(!files.some(x=>x.folderId===current.id))tools.append(button('Delete empty collection',()=>P.run(root,async()=>{if(await P.confirm('Delete this empty collection?'))await action('deleteFolder',current.id); })));
      }
    }
    const list=el('div','lib-list');root.append(tools,list);
    function renderList(){
      list.replaceChildren();
      const match=x=>x.name.toLowerCase().includes(search.toLowerCase());
      if(!current){
        const grid=el('div','lib-grid');
        for(const f of folders.filter(match)){
          const card=button('',()=>{folder=f.id;search='';draw();},'lib-folder');
          card.append(el('small','',files.filter(x=>x.folderId===f.id).length+' FILES  ↗'),el('strong','',f.name));grid.append(card);
        }
        if(grid.childElementCount)list.append(grid);
      }
      for(const job of retries.values())if(current?.id===job.folderId){
        const row=el('div','lib-row');row.append(el('span','lib-title',job.file.name),el('span','p-muted',job.error||'Uploading…'));
        if(job.error)row.append(button('Retry',()=>upload(job)),button('Dismiss',()=>{retries.delete(job.id);draw();}));list.append(row);
      }
      if(current||search)for(const f of files.filter(f=>(!current||f.folderId===current.id)&&match(f)))list.append(fileRow(f,root));
      if(!list.childElementCount)list.append(P.empty(search?'No matches.':current?'No files yet.':'No collections yet.'));
    }
    renderList();
  }
  P.ready(()=>{
    P.watch(coll().orderBy('createdAt','desc'),rows=>{saved=rows;document.querySelectorAll('[data-save985]').forEach(sync);draw();},P.root('saved'));
    function load(){
      if(loaded||!['library','saved'].includes(window.napCurrentTab))return;
      loaded=true;
      for(const key of ['libraryFolders','libraryFiles'])P.watch(db.collection(key),rows=>{
        rows.sort((a,b)=>a.name.localeCompare(b.name));
        if(key==='libraryFiles')files=rows;else folders=rows;
        draw();
      },P.root('library'));
    }
    document.addEventListener("p985:access",draw);load();document.addEventListener('nap:tab-changed',load);
    P.listeners.push(()=>{document.removeEventListener("p985:access",draw);document.removeEventListener('nap:tab-changed',load);loaded=false;folders=[];files=[];saved=[];retries.clear();folder=search='';});
  });
  P.deleteSelf=async()=>{
    const user=auth.currentUser, box=el('form','lib-actions'),pwd=P.field('Current password','password'),confirm=P.field('Type DELETE to confirm','text');
    if(!user)return;
    const d=P.dialog('Delete my account',box);
    box.append(el('p','','Permanently remove your sign-in, profile, messages, posts, location and event registrations. Historical roster and family tree records remain. This cannot be undone.'));
    await P.run(box,async()=>{
      const authority=P.me.isAdmin?await db.doc('organization/adminAuthority').get():null;
      let next;
      if(authority?.data()?.ownerUid===user.uid){
        next=P.select('Transfer ownership to',[['','Choose an administrator'],...P.brothers.filter(b=>b.isAdmin&&b.uid!==user.uid&&!b.disabled).map(b=>[b.uid,P.name(b)])],'');
        box.append(next.wrap);
      }
      const submit=el('button','p-btn danger','Delete my account');submit.type='submit';pwd.input.required=true;pwd.input.autocomplete='current-password';box.append(pwd.wrap,confirm.wrap,submit);
      box.onsubmit=e=>{e.preventDefault();P.run(box,async()=>{
        if(submit.disabled||confirm.input.value!=='DELETE'||(next&&!next.input.value))throw Error('Complete the confirmation first.');
        if(!await P.confirm('Permanently delete your 985 account?'))return;
        submit.disabled=true;
        try{
          await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email,pwd.input.value));
          await user.getIdToken(true);
          if(auth.currentUser?.uid!==user.uid)throw Error('Please sign in again.');
          await P.call('requestAccountDeletion',{confirmation:'DELETE',successorUid:next?.input.value||''});
          P.clearLocalDrafts?.(user.uid);
          d.close();await auth.signOut();
        }finally{pwd.input.value='';submit.disabled=false;}
      });};
    });
  };
})(window.P985);
