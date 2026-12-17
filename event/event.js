'use strict';
const $=id=>document.getElementById(id);
const match=location.pathname.match(/^\/event\/([A-Za-z0-9_-]{1,128})\/?$/);
const id=match?.[1]||new URLSearchParams(location.search).get('id');
const valid=typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
const api='https://us-central1-nualphaphi-6b330.cloudfunctions.net/';
let event,member=false,authEpoch=0,loadedUser=null,pendingStatus=null;
const notice=s=>{$('notice').textContent=s;};
async function call(action,payload={}){
 const user=firebase.auth().currentUser;if(!user)throw Error('Sign in with your brother account first.');
 const token=await user.getIdToken();
 const response=await fetch(api+'eventAction',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({data:{action,eventID:id,requestID:crypto.randomUUID(),...payload}}),signal:AbortSignal.timeout(30000)});
 const body=await response.json();if(body.error)throw Error(body.error.message||'Could not update your RSVP.');if(!response.ok)throw Error('Could not connect. Try again.');return body.result;
}
function fact(label,value,icon){const row=document.createElement('div');row.className='fact';const symbol=document.createElement('span');symbol.className='fact-icon';symbol.setAttribute('aria-hidden','true');const paths={'Location':'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>','Capacity':'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/>','RSVP':'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>','Guest policy':'<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4Z"/><path d="m8 12 3 3 5-6"/>'};symbol.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+paths[label]+'</svg>';const content=document.createElement('div');content.append(textElement('small',label),textElement('div',value));row.append(symbol,content);$('facts').append(row);}
function avatar(name){const el=textElement('span',name.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase(),'avatar');el.setAttribute('aria-hidden','true');return el;}
function renderInvitation(){
 $('schedule').replaceChildren(textElement('div',new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:event.timeZone}).format(new Date(event.start)),'start-date'),textElement('div',new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:event.timeZone}).format(new Date(event.start)),'event-time'));
 if(event.end)$('schedule').append(textElement('div','Ends '+date(event.end),'end-time'));
 $('host').replaceChildren();const hosts=event.hosts?.length?event.hosts:(event.hostNames||[event.hostName||'Brother']).map(name=>({name,fullName:name}));
 for(const h of hosts){const el=document.createElement('div');el.className='host-person';el.tabIndex=0;el.setAttribute('aria-label',h.name+' · '+h.fullName);const pic=avatar(h.name);if(h.hasPhoto){const img=document.createElement('img');img.alt='';img.src=api+'publicEvent?id='+encodeURIComponent(id)+'&hostImage='+encodeURIComponent(h.id);img.onerror=()=>img.remove();pic.append(img);}el.append(pic,textElement('span',h.name,'host-name'),textElement('span',h.fullName||h.name,'tooltip'));$('host').append(el);}
 $('facts').replaceChildren();fact('Location',event.locationTBD||!event.location?'TBD':event.location,'⌖');fact('Capacity',event.capacity==null?'No capacity limit':`${Math.max(0,event.capacity-(event.reservedSeats||0))} of ${event.capacity} spots left`,'♧');fact('RSVP',event.deadline<=Date.now()||event.start<=Date.now()?'RSVP closed':'RSVP by '+date(event.deadline),'◷');fact('Guest policy',event.plusOnes?(event.plusOneLimit==null?'Plus-ones welcome':`Up to ${event.plusOneLimit} plus-ones per brother`):'Brothers only','♡');
}
function date(value){return new Intl.DateTimeFormat('en-US',{dateStyle:'full',timeStyle:'short',timeZone:event.timeZone}).format(new Date(value));}
async function load(){
 $('loading').hidden=false;$('unavailable').hidden=true;$('event').hidden=true;
 try{
  if(!valid)throw Error('Ask the host for a valid event link.');
  const response=await fetch(api+'publicEvent?id='+encodeURIComponent(id),{signal:AbortSignal.timeout(20000)});const body=await response.json();if(!response.ok)throw Error(body.error||'Could not load event.');event=body;
  document.title=event.title+' · 985';$('title').textContent=event.title;$('description').textContent=event.description;$('cover').src=api+'publicEvent?id='+encodeURIComponent(id)+'&image=1';$('cover').onerror=()=>{$('cover').removeAttribute('src');$('cover').alt='Event cover unavailable';};renderInvitation();
  // Use the other associated host so Safari can hand off a tapped universal link.
  // Without a handler, www redirects to the same web invitation.
  const appLink=$('open');
  if(new URLSearchParams(location.search).get('webFallback')==='1'){
   appLink.removeAttribute('href');
   appLink.textContent='You’re on the web. You can RSVP here.';
  }else{
   appLink.href='https://www.nualphaphi.com/event/'+id+'?webFallback=1';
  }
  $('event').hidden=false;await account(firebase.auth().currentUser);
 }catch(e){$('loadError').textContent=e.message;$('unavailable').hidden=false;}finally{$('loading').hidden=true;}
}
function guest(g={}){g={...g};if(!g.firstName&&g.name){const parts=g.name.split(/\s+/);g.firstName=parts.shift();g.lastName=parts.join(' ');}const row=document.createElement('div');row.className='guest';for(const [key,title,type] of [['firstName','First name','text'],['lastName','Last name','text'],['phone','Phone number','tel'],['relationship','Relationship to you','text']]){const label=document.createElement('label');label.textContent=title;const input=document.createElement('input');input.dataset.field=key;input.type=type;input.required=true;input.maxLength=key==='phone'?40:80;input.value=g[key]||'';label.append(input);row.append(label);}const remove=document.createElement('button');remove.type='button';remove.className='text';remove.textContent='Remove guest';remove.onclick=()=>{row.remove();guestVisibility();};row.append(remove);$('guests').append(row);guestVisibility();}
function guestVisibility(){const going=document.querySelector('[name=status]:checked')?.value==='going';$('guestSection').hidden=!event?.plusOnes||!going;$('guests').querySelectorAll('input').forEach(i=>i.disabled=$('guestSection').hidden);$('addGuest').disabled=event?.plusOneLimit!=null&&$('guests').children.length>=event.plusOneLimit;}
async function account(user){
 const epoch=++authEpoch;resetCommunity();member=false;loadedUser=null;$('response').hidden=true;$('guests').replaceChildren();$('login').hidden=!!user;$('signup').hidden=!!user;$('publicChoices').hidden=!!user;$('logout').hidden=!user;notice('');
 if(!event)return;
 if(!user){const closed=event.deadline<=Date.now()||event.start<=Date.now();$('signup').hidden=closed;$('publicChoices').querySelectorAll('button').forEach(b=>b.disabled=closed);$('accountState').textContent=closed?'RSVP closed. Sign in to see your response and join the conversation.':'Choose your response, then sign in or sign up to RSVP.';return;}
 $('accountState').textContent='Checking your brother account…';
 try{const own=await call('attendance');if(epoch!==authEpoch)return;member=true;loadedUser=user.uid;$('accountState').textContent='Signed in as '+(user.email||'a brother');refreshCommunity();$('response').hidden=false;document.querySelector(`[name=status][value="${pendingStatus||(['going','maybe','busy'].includes(own.status)?own.status:'going')}"]`).checked=true;for(const g of own.guests||[])guest(g);guestVisibility();if(own.status)notice('Your RSVP: '+own.status+(own.status==='waitlist'?' — we’ll notify you when your party has a spot.':'.'));document.querySelectorAll('[name=status]').forEach(i=>i.disabled=event.deadline<Date.now()&&i.value!=='busy');if(event.deadline<Date.now()&&!own.status){$('response').hidden=true;notice('RSVP closed.');}else if(event.start<=Date.now()){$('response').hidden=true;notice('This event has already started.');}else if(event.deadline<Date.now())notice('The RSVP deadline has passed. You may still cancel by choosing Busy.');}
 catch(e){if(epoch!==authEpoch)return;$('accountState').textContent='An approved brother account is required to RSVP.';notice(e.message);try{const application=await firebase.firestore().doc('membershipApplications/'+user.uid).get();if(epoch!==authEpoch)return;if(application.exists){const a=application.data();$('accountState').textContent='Your account application is '+a.status+'.';notice(a.eventRSVP?.eventID===id&&['pending','hold'].includes(a.status)?'Your RSVP request is saved and pending account approval. It is not confirmed yet. Please try signing in again in 24 hours. An administrator may contact you by text or email.':'Your application is '+a.status+'. Your RSVP has not been confirmed.');}else{$('signup').hidden=false;$('signup').textContent='Finish account request';}}catch{} }
}
$('login').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;notice('Signing in…');try{await firebase.auth().signInWithEmailAndPassword($('email').value.trim(),$('password').value);$('password').value='';await account(firebase.auth().currentUser);if(member&&pendingStatus){const status=pendingStatus,own=await call('attendance');try{const result=await call('rsvp',{status,guests:status==='going'?(own.guests||[]):[]});pendingStatus=null;await account(firebase.auth().currentUser);notice(result.status==='waitlist'?'Your party is on the waitlist.':'RSVP confirmed: '+result.status+'.'+(event.plusOnes&&status==='going'?' You can add plus-ones below and save your updated RSVP.':''));const fresh=await fetch(api+'publicEvent?id='+encodeURIComponent(id));if(fresh.ok){event=await fresh.json();renderInvitation();}}catch(error){notice('Signed in, but your RSVP was not saved: '+error.message);}}}catch{notice('Couldn’t sign in. Check your email and password, then try again.');}finally{b.disabled=false;}};
$('reset').onclick=async()=>{const email=$('email').value.trim();if(!email)return notice('Enter your email address first.');try{await firebase.auth().sendPasswordResetEmail(email);notice('If this email has an account, check its inbox for a reset link.');}catch{notice('Could not request a reset. Check the email address and try again.');}};
$('logout').onclick=()=>firebase.auth().signOut();
$('response').onsubmit=async e=>{e.preventDefault();if(!member||firebase.auth().currentUser?.uid!==loadedUser)return notice('Sign in with an approved brother account.');$('save').disabled=true;const status=document.querySelector('[name=status]:checked').value;const guests=status==='going'&&event.plusOnes?[...$('guests').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(i=>[i.dataset.field,i.value.trim()]))):[];try{const result=await call('rsvp',{status,guests});pendingStatus=null;notice(result.status==='waitlist'?'Your party is on the waitlist. We’ll notify you when enough places open.':'RSVP saved: '+result.status+'.');await refreshCommunity();const fresh=await fetch(api+'publicEvent?id='+encodeURIComponent(id));if(fresh.ok){event=await fresh.json();renderInvitation();}}catch(e){notice(e.message);}finally{$('save').disabled=false;}};
$('publicChoices').querySelectorAll('button').forEach(b=>b.onclick=()=>{pendingStatus=b.dataset.rsvp;$('publicChoices').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));notice('Sign in or sign up to continue. Your RSVP is not confirmed yet.');$('email').focus();});
$('addGuest').onclick=()=>guest();document.querySelectorAll('[name=status]').forEach(i=>i.onchange=guestVisibility);
$('share').onclick=async()=>{const url='https://nualphaphi.com/event/'+id;try{if(navigator.share)await navigator.share({title:event.title,url});else{await navigator.clipboard.writeText(url);notice('Event link copied.');}}catch(e){if(e.name!=='AbortError')notice('Copy this link: '+url);}};

let people=[],peopleFilter='going',peopleNext=null,commentsNext=null,communityGeneration=0;
function resetCommunity(){communityGeneration++;people=[];peopleNext=null;commentsNext=null;$('peopleRows').replaceChildren();$('comments').replaceChildren();$('commentBody').value='';$('commentNotice').textContent='';$('peopleContent').hidden=true;$('conversationContent').hidden=true;$('peopleGate').hidden=false;$('peopleGate').textContent='Sign in and RSVP to see the guest list.';$('conversationGate').hidden=false;$('peopleError').textContent='';$('conversationError').textContent='';}
function textElement(tag,text,className){const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node;}
function renderPeople(){
 $('peopleRows').replaceChildren();const rows=people.filter(p=>p.status===peopleFilter);
 for(const p of rows){const row=document.createElement('div');row.className='person';row.append(avatar(p.name));const info=document.createElement('div');info.className='person-info';info.append(textElement('strong',p.name),textElement('div',[p.realName,p.chapter&&p.chapter+' Chapter'].filter(Boolean).join(' · '),'muted fine'));row.append(info);if(p.plusOneCount)row.append(textElement('small','+'+p.plusOneCount+' guest'+(p.plusOneCount===1?'':'s')));$('peopleRows').append(row);}
 if(!rows.length)$('peopleRows').append(textElement('p',peopleNext?'No brothers in this response on the loaded pages. Load more to continue.':'No brothers here yet.','muted'));
 $('peopleMore').hidden=!peopleNext;
}
async function loadPeople(append=false,generation=communityGeneration){
 const result=await call('attendees',{cursor:append?peopleNext:null});if(generation!==communityGeneration||!member)return;
 people=append?[...people,...result.rows]:result.rows;peopleNext=result.next;$('peopleContent').hidden=false;$('peopleGate').hidden=true;renderPeople();
}
function renderActivity(rows){
 for(const item of rows){const row=document.createElement('div');row.className='comment';row.append(avatar(item.name),textElement('strong',item.name));if(item.createdAt)row.append(textElement('time',new Date(item.createdAt).toLocaleString(), 'muted fine'));
  row.append(textElement('p',item.kind==='comment'?item.body:`${item.previousStatus?'Updated their RSVP to':'RSVP’d'} ${item.status.charAt(0).toUpperCase()+item.status.slice(1)}${item.plusOneCount?' · +'+item.plusOneCount+' guest'+(item.plusOneCount===1?'':'s'):''}`));
  if(item.kind==='comment'){const reactions=document.createElement('div');reactions.className='reactions';for(const emoji of ['❤️','🔥','😂','🎉','👍']){const b=textElement('button',emoji+(item.reactions[emoji]?' '+item.reactions[emoji]:''),'secondary');b.type='button';b.setAttribute('aria-label','React '+emoji);b.setAttribute('aria-pressed',String(item.myReaction===emoji));b.onclick=async()=>{b.disabled=true;try{await call('react',{commentID:item.id,emoji:item.myReaction===emoji?'':emoji});await refreshCommunity();}catch(e){$('commentNotice').textContent=e.message;b.disabled=false;}};reactions.append(b);}row.append(reactions);}
  $('comments').append(row);
 }
}
async function loadComments(append=false,generation=communityGeneration){
 const result=await call('conversation',{cursor:append?commentsNext:null});if(generation!==communityGeneration||!member)return null;
 commentsNext=result.next;if(!append)$('comments').replaceChildren();renderActivity(result.rows);$('commentsMore').hidden=!commentsNext;
 if(!$('comments').children.length)$('comments').append(textElement('p',commentsNext?'No comments on this page. Load older activity to continue.':'Start the conversation.','muted'));
 $('conversationContent').hidden=false;$('conversationGate').hidden=true;return result;
}
async function refreshCommunity(){
 if(!member)return;const generation=++communityGeneration;$('peopleError').textContent='';$('conversationError').textContent='';
 try{const result=await loadComments(false,generation);if(!result||generation!==communityGeneration)return;
  if(result.attendeesUnlocked){try{await loadPeople(false,generation);}catch(e){if(generation===communityGeneration)$('peopleError').textContent=e.message;}}
  else{$('peopleContent').hidden=true;$('peopleGate').hidden=false;$('peopleGate').textContent='RSVP Going, Maybe or Busy to unlock the guest list.';}
 }catch(e){if(generation===communityGeneration){$('conversationError').textContent=e.message;$('conversationContent').hidden=true;$('peopleContent').hidden=true;}}
}
$('commentForm').onsubmit=async e=>{e.preventDefault();if(!member)return;const body=$('commentBody').value.trim();if(!body)return;const epoch=authEpoch;$('postComment').disabled=true;try{await call('comment',{body});if(epoch!==authEpoch)return;$('commentBody').value='';$('commentNotice').textContent='Comment posted.';await refreshCommunity();}catch(e){if(epoch===authEpoch)$('commentNotice').textContent=e.message;}finally{$('postComment').disabled=false;}};
$('peopleTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{peopleFilter=b.dataset.status;$('peopleTabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderPeople();});
$('peopleMore').onclick=async()=>{$('peopleMore').disabled=true;try{await loadPeople(true);}catch(e){$('peopleError').textContent=e.message;}finally{$('peopleMore').disabled=false;}};
$('commentsMore').onclick=async()=>{$('commentsMore').disabled=true;try{await loadComments(true);}catch(e){$('conversationError').textContent=e.message;}finally{$('commentsMore').disabled=false;}};
$('refreshCommunity').onclick=refreshCommunity;
// Refresh when returning to the page without interrupting an in-progress comment.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&member&&!$('commentBody').value.trim())refreshCommunity();});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText('https://nualphaphi.com/event/'+id);notice('Event link copied.');const feedback=$('copy-feedback');feedback.textContent='Link copied';feedback.hidden=false;clearTimeout(window.copyFeedbackTimer);window.copyFeedbackTimer=setTimeout(()=>{feedback.hidden=true;},3500);$('copy').setAttribute('aria-label','Link copied');setTimeout(()=>$('copy').setAttribute('aria-label','Copy link'),2500);}catch{notice('Copy this link: https://nualphaphi.com/event/'+id);}};
$('calendar').onclick=()=>{
 const escape=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nu Alpha Phi//985 Events//EN','BEGIN:VEVENT','UID:'+id+'@nualphaphi.com','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(event.start),'DTEND:'+stamp(event.end||new Date(event.start).getTime()+3600000),'SUMMARY:'+escape(event.title),'DESCRIPTION:'+escape(event.description),'LOCATION:'+escape(event.locationTBD?'TBD':event.location),'URL:https://nualphaphi.com/event/'+id,
  'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:'+escape(event.title||'Event reminder'),'END:VALARM',
  'END:VEVENT','END:VCALENDAR'];
 const blob=new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='985-event.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('retry').onclick=load;firebase.auth().onAuthStateChanged(account);load();
