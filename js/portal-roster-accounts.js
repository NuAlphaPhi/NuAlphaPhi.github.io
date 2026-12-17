(function(){'use strict';const P=P985;let selected='unlinked',query='',cached=null,pending=null,loadedAt=0;
async function records(force=false){if(!force&&cached&&Date.now()-loadedAt<30000)return cached;if(!pending)pending=P.call('rosterAccountAdmin',{action:'list'}).then(v=>{cached=v;loadedAt=Date.now();return v;}).finally(()=>{pending=null;});return pending;}
const confirm=message=>window.napConfirm?window.napConfirm(message,{title:'Confirm change',confirmLabel:'Confirm'}):window.confirm(message);
const labels={fullName:'Full name',pledgeName:'Pledge name',pledgeNumber:'Pledge number',chapter:'Chapter',pledgeClass:'Class',semesterCrossed:'Crossing semester',yearCrossed:'Crossing year'};
const norm=(key,value)=>key==='pledgeNumber'&&/^\d{1,2}$/.test(String(value))?String(Number(value)):String(value??'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
const differences=a=>Object.keys(labels).filter(k=>norm(k,a.account[k])!==norm(k,a.roster[k]));
P.renderRosterAccounts=root=>{
 root.replaceChildren(P.el('p','p-muted','Link accounts to verified master-roster records. Linking does not overwrite details. Review differences and choose which record to correct.'));
 const toolbar=P.row(),tabs=P.row(),search=P.field('Search accounts by real name, pledge name or chapter','search',query),list=P.el('div');root.append(toolbar,tabs,search.wrap,list);let data,limit=30;
 async function load(force=false){const status=P.el('p','p-muted p-working','Loading accounts and roster…');status.setAttribute('role','status');list.replaceChildren(status);try{data=await records(force);if(root.isConnected)draw();}catch(e){list.replaceChildren(P.empty(e.message||'Could not load links.'));}}
 const refresh=P.button('Refresh links',()=>P.busy(refresh,'Refreshing…',()=>load(true)));toolbar.append(refresh);search.input.oninput=()=>{query=search.input.value;limit=30;draw();};
 // Apply only confirmed changes. Reconciliation tokens must come from a fresh list.
 function updateLink(a,record){
  Object.assign(a,{rosterID:record?.id||'',roster:record||{},missingRoster:false,token:null});
  cached=null;
  draw();
  P.toast(record?'Account linked':'Account unlinked');
 }
 function draw(){if(!data)return;tabs.replaceChildren();list.replaceChildren();for(const [key,label,test]of [['linked','Linked',a=>!!a.rosterID],['unlinked','Unlinked',a=>!a.rosterID],['discrepancies','Linked discrepancies',a=>a.rosterID&&(a.missingRoster||differences(a).length)]]){const b=P.button(label+' ('+data.accounts.filter(test).length+')',()=>{selected=key;limit=30;draw();},'p-btn');b.setAttribute('aria-pressed',String(selected===key));tabs.append(b);}
 const rows=data.accounts.filter(a=>(selected==='linked'?!!a.rosterID:selected==='unlinked'?!a.rosterID:!!a.rosterID&&(a.missingRoster||differences(a).length))&&[a.name,a.pledgeName,a.chapter].join(' ').toLowerCase().includes(query.toLowerCase()));
 if(!rows.length)list.append(P.empty('No matching accounts.'));
 for(const a of rows.slice(0,limit)){const card=P.el('section','p-card'),head=P.row();head.append(P.button(a.pledgeName||a.name||'Brother',()=>P.profile(a.uid),'p-name'),P.el('span','p-muted',a.name+' · '+a.chapter+(a.disabled?' · Deactivated':'')));card.append(head);
 if(!a.rosterID){card.append(P.button('Link roster entry',()=>choose(a)));}
 else {card.append(P.el('p','p-muted',a.missingRoster?'Linked roster entry is missing. Unlink it and select a valid entry.':'Linked to '+a.roster.fullName+' · '+a.roster.pledgeName));const diff=differences(a);if(!a.missingRoster){if(!diff.length)card.append(P.el('p','','All compared details match.'));else{const table=P.el('table','p-link-comparison'),header=P.el('tr');for(const t of ['Field','Account','Master roster','Correct'])header.append(P.el('th','',t));table.append(header);for(const k of diff){const tr=P.el('tr'),actions=P.el('td');tr.append(P.el('th','',labels[k]),P.el('td','',String(a.account[k]||'Not recorded')),P.el('td','',String(a.roster[k]||'Not recorded')));const field=['chapter','pledgeClass','semesterCrossed','yearCrossed'].includes(k)?'class':k;actions.append(P.button('Use roster → account',e=>P.busy(e.currentTarget,'Updating…',()=>correct(a,field,'account'))),P.button('Use account → roster',e=>P.busy(e.currentTarget,'Updating…',()=>correct(a,field,'roster'))));tr.append(actions);table.append(tr);}const scroll=P.el('div','p-link-scroll');scroll.append(table);card.append(scroll);}}
 card.append(P.button('Unlink account',e=>{const button=e.currentTarget;return P.run(card,async()=>{if(await confirm('Unlink '+a.pledgeName+' from this roster entry? Both records will be kept.')){await P.busy(button,'Unlinking…',async()=>{await P.call('portalAction',{action:'unlinkProfile',uid:a.uid,expectedRosterID:a.rosterID});updateLink(a,null);});}},null);}));}
 list.append(card);}
 if(rows.length>limit)list.append(P.button('Show more ('+(rows.length-limit)+' remaining)',()=>{limit+=30;draw();}));
 }
 async function correct(a,field,target){
 if(!a.token){
  try {
   const latest=await records(true);
   const next=latest.accounts.find(x=>x.uid===a.uid);
   const unchanged=next && next.rosterID===a.rosterID && !next.missingRoster &&
     Object.keys(labels).every(k=>next.account[k]===a.account[k] && next.roster[k]===a.roster[k]);
   data=latest;draw();
   if(!unchanged){P.toast('Details changed. Review them before saving.');return;}
   a=next;
  }catch(error){P.error(root,error);return;}
 }
 const source=target==='account'?a.roster:a.account;const detail=field==='class'?['chapter','pledgeClass','semesterCrossed','yearCrossed'].map(k=>labels[k]+': '+(source[k]||'Not recorded')).join('\n'):labels[field]+': '+source[field];if(!await confirm('Update '+(target==='account'?'the account':'the roster record')+' using these values?\n\n'+detail+(field==='class'?'\n\nChapter, class and crossing semester/year are corrected together. If the chapter and class already match, correcting the crossing date updates that entire roster class.':'')))return;await P.run(root,async()=>{await P.call('rosterAccountAdmin',{action:'reconcile',uid:a.uid,rosterID:a.rosterID,token:a.token,field,target});P.toast('Details updated');await load(true);});}
 function choose(a){const box=P.el('div'),f=P.field('Search the master roster','search',a.pledgeName),results=P.el('div');box.append(P.el('p','p-muted','Choose the matching brother. Already-linked roster entries are excluded.'),f.wrap,results);const dialog=P.dialog('Link '+(a.pledgeName||a.name),box),used=new Set(data.accounts.map(x=>x.rosterID).filter(Boolean));function drawOptions(){results.replaceChildren();const q=f.input.value.toLowerCase();const matches=data.roster.filter(r=>!used.has(r.id)&&[r.fullName,r.pledgeName,r.chapter,r.pledgeClass,r.pledgeNumber].join(' ').toLowerCase().includes(q));for(const r of matches.slice(0,50)){const button=P.button(r.fullName+' · '+r.pledgeName+' #'+r.pledgeNumber+' · '+r.chapter+' / '+r.pledgeClass,()=>P.run(box,async()=>{if(box.hasAttribute('aria-busy')||!await confirm('Link '+a.name+' to '+r.fullName+' ('+r.chapter+' / '+r.pledgeClass+')?'))return;if(box.hasAttribute('aria-busy'))return;
 box.setAttribute('aria-busy','true');f.input.disabled=true;
 try{
  await P.busy(button,'Linking…',()=>P.call('portalAction',{action:'linkProfile',uid:a.uid,rosterID:r.id}));
  dialog.close();updateLink(a,r);
 }finally{box.removeAttribute('aria-busy');f.input.disabled=false;}
 }));results.append(button);}if(!matches.length)results.append(P.empty('No unlinked roster entries match.'));}f.input.oninput=drawOptions;drawOptions();}
 load();
};
})();
