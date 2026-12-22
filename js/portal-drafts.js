(function(P){
  let database;
  function connect(){
    if(!database)database=new Promise((resolve,reject)=>{
      const req=indexedDB.open('985-local-drafts',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    return database;
  }
  function use(run){
    if(!window.indexedDB)return;
    connect().then(db=>{
      const tx=db.transaction('drafts','readwrite');
      tx.onabort=()=>P.toast('Could not save the local draft.');
      run(tx.objectStore('drafts'));
    }).catch(()=>P.toast('Local draft storage is unavailable.'));
  }
  P.localDraft=(key,restore)=>{
    const uid=P.uid,id=uid+'|'+key;
    let touched=false;
    use(store=>{
      const read=store.get(id);
      read.onsuccess=()=>{if(!touched&&P.uid===uid&&read.result)restore(read.result);};
    });
    return value=>{touched=true;use(store=>value?store.put(value,id):store.delete(id));};
  };
  P.clearLocalDrafts=uid=>{
    use(store=>store.delete(IDBKeyRange.bound(uid+'|',uid+'|\uffff')));
    for(const key of Object.keys(localStorage))if(key.startsWith('985.draft.'+uid+'.'))localStorage.removeItem(key);
  };
})(P985);
