'use strict';
async function membershipCall(name,data,authenticated=true){
 const headers={'Content-Type':'application/json'};
 if(authenticated){const user=firebase.auth().currentUser;if(!user)throw Error('Sign in again to finish your request.');headers.Authorization='Bearer '+await user.getIdToken();}
 const response=await fetch(api+name,{method:'POST',headers,body:JSON.stringify({data}),signal:AbortSignal.timeout(30000)}),body=await response.json();
 if(body.error)throw Error(body.error.message||'Could not submit your request.');if(!response.ok)throw Error('Could not connect. Please try again.');return body.result;
}
let signupClasses=[],signupClassGeneration=0;
const signupDialog=$('signup-dialog');
function signupGuestVisibility(){const visible=event?.plusOnes&&$('signup-response').value==='going';$('signup-guest-section').hidden=!visible;$('signup-guests').querySelectorAll('input').forEach(i=>i.disabled=!visible);$('signup-add-guest').disabled=event?.plusOneLimit!=null&&$('signup-guests').children.length>=event.plusOneLimit;}
$('signup').onclick=()=>{$('signup-error').textContent='';$('signup-response').value=pendingStatus||'going';signupGuestVisibility();signupDialog.showModal();};
$('signup-close').onclick=()=>signupDialog.close();
$('signup-response').onchange=signupGuestVisibility;
$('signup-add-guest').onclick=()=>{
 const row=document.createElement('div');row.className='guest';
 for(const [key,label,type] of [['firstName','Guest first name','text'],['lastName','Guest last name','text'],['phone','Guest phone number','tel'],['relationship','Relationship to you','text']]){const wrap=textElement('label',label),input=document.createElement('input');input.dataset.field=key;input.type=type;input.required=true;input.maxLength=key==='phone'?40:80;wrap.append(input);row.append(wrap);}
 const remove=textElement('button','Remove guest','text');remove.type='button';remove.onclick=()=>{row.remove();signupGuestVisibility();};row.append(remove);$('signup-guests').append(row);signupGuestVisibility();
};
function signupOption(value,label=value){const o=textElement('option',label);o.value=value;return o;}
async function signupLoadClasses(){
 const generation=++signupClassGeneration,chapter=$('signup-chapter').value,select=$('signup-class');signupClasses=[];select.disabled=true;select.replaceChildren(signupOption('',chapter?'Loading classes…':'Choose a chapter first'));$('signup-class-status').textContent='';$('signup-class-retry').hidden=true;if(!chapter)return;
 try{const result=await membershipCall('membershipClasses',{chapter},false);if(generation!==signupClassGeneration)return;signupClasses=result.classes||[];select.replaceChildren(signupOption('','Choose your class'),...signupClasses.map(c=>signupOption(c)));select.disabled=!signupClasses.length;if(!signupClasses.length)$('signup-class-status').textContent='No classes are recorded for this chapter. Contact an administrator.';}
 catch{if(generation!==signupClassGeneration)return;$('signup-class-status').textContent='Could not load classes. Please retry.';$('signup-class-retry').hidden=false;}
}
$('signup-chapter').onchange=signupLoadClasses;$('signup-class-retry').onclick=signupLoadClasses;
const birthParts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
$('signup-birthday').max=`${birthParts.year}-${birthParts.month}-${birthParts.day}`;
$('event-signup-form').onsubmit=async e=>{
 e.preventDefault();$('signup-error').textContent='';if(!e.target.reportValidity())return;
 const password=$('signup-password').value,email=$('signup-email').value.trim();if(password!==$('signup-confirm').value){$('signup-error').textContent='Your passwords do not match.';return;}
 if(!signupClasses.includes($('signup-class').value)){$('signup-error').textContent='Choose a class from your chapter’s master roster.';return;}
 const fields={middleName:'',notifications:true};for(const k of ['firstName','lastName','birthday','phone','pledgeName','chapter'])fields[k]=$('signup-'+k).value.trim();fields.pledgeClass=$('signup-class').value;fields.pledgeNumber=$('signup-number').value;
 if(!/^[0-9]{1,2}$/.test(fields.pledgeNumber)){$('signup-error').textContent='Enter a pledge number from 00–99 using one or two digits.';return;}
 const status=$('signup-response').value,guests=status==='going'&&event.plusOnes?[...$('signup-guests').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(i=>[i.dataset.field,i.value.trim()]))):[];
 fields.eventRSVP={eventID:id,status,guests};
 $('signup-submit').disabled=true;$('signup-submit').textContent='Submitting…';
 try{
  await membershipCall('membershipReadiness',{},false);
  const current=firebase.auth().currentUser;
  if(!current||current.email?.toLowerCase()!==email.toLowerCase())await firebase.auth().createUserWithEmailAndPassword(email,password);
  await membershipCall('submitMembership',fields);
  $('signup-password').value='';$('signup-confirm').value='';signupDialog.close();await account(firebase.auth().currentUser);
  notice('Your account application and RSVP request have been received. Your RSVP will only be confirmed after an administrator approves your account; if the event fills up, you may be waitlisted. Please try signing in again in 24 hours. An administrator may text or email you for more information and will usually let you know when you’re approved.');
 }catch(error){$('signup-error').textContent=error.code==='auth/email-already-in-use'?'An account already uses this email. Close this form and sign in to RSVP.':error.message||'Could not submit. Please try again.';}
 finally{$('signup-submit').disabled=false;$('signup-submit').textContent='RSVP and sign up';}
};
