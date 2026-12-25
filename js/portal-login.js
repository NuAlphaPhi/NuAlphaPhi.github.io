/* Sign in / sign up handlers for portal.html */
(function () {
  "use strict";

  async function callable(name,data,authenticated) {
    const headers={'Content-Type':'application/json'};
    if(authenticated)headers.Authorization='Bearer '+await auth.currentUser.getIdToken();
    const response=await fetch('https://us-central1-nualphaphi-6b330.cloudfunctions.net/'+name,{method:'POST',headers,body:JSON.stringify({data})});
    const result=await response.json();if(result.error)throw Error(result.error.message);return result.result;
  }
  function destination(){
    let next=new URLSearchParams(location.search).get('next');
    if(next)next=next.replace(/^\/portal-home(?:\.html)?(?=\/|[?#]|$)/,'/portal');
    // Both current and legacy newsletter sign-ins go straight to the dedicated reader.
    const issue = /^(?:\/nusletter|\/portal\/announcements)\/?\?issue=(nus-letter-[a-z0-9-]{1,80})$/.exec(next);
    if (issue) return "/nusletter/?issue=" + issue[1];
    if (next === "/nusletter" || next === "/nusletter/") return "/nusletter/?issue=nus-letter-2025-2026";
    return next&&/^\/portal(?:\/(?!login(?:[/?#]|$))[a-z-]+(?:\/[A-Za-z0-9_-]+)?)?\/?(?:[?#].*)?$/.test(next)?next:'/portal';
  }
  var toggleBtns = document.querySelectorAll(".portal-auth__toggle-btn");
  const newsletterLink = window.location?.search && destination().startsWith("/nusletter/");
  if (newsletterLink) {
    document.title = "Read NU’S LETTER · Nu Alpha Phi";
    document.querySelector(".portal-panel .section-title").textContent = "NU’S LETTER";
    document.querySelector(".portal-panel__text").textContent = "Sign in with your 985 account to read the annual newsletter. New here? Request an account, then return to this link and sign in once an admin approves you.";
  }
  var panels = {
    signin: document.getElementById("authPanelSignin"),
    reset: document.getElementById("authPanelReset"),
    signup: document.getElementById("authPanelSignup"),
  };

  function setAuthView(view) {
    Object.keys(panels).forEach(function (key) {
      if (panels[key]) panels[key].hidden = key !== view;
    });
    toggleBtns.forEach(function (btn) {
      var active = btn.getAttribute("data-auth-view") === view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  toggleBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setAuthView(btn.getAttribute("data-auth-view"));
    });
  });

  var AUTH_ERROR_MESSAGES = {
    "auth/email-already-in-use": "An account with that email already exists.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/user-not-found": "Incorrect email or password.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  };

  function showError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function hideError(el) {
    if (!el) return;
    el.hidden = true;
  }

  function authErrorMessage(err) {
    return AUTH_ERROR_MESSAGES[err.code] || err.message || "Something went wrong. Please try again.";
  }

  document.getElementById('forgotPasswordButton').addEventListener('click', function () {
    document.getElementById('reset-email').value = document.getElementById('portal-signin-email').value.includes('@') ? document.getElementById('portal-signin-email').value.trim() : '';
    setAuthView('reset');
    document.getElementById('reset-email').focus();
  });
  document.getElementById('backToSignin').addEventListener('click', function () {
    setAuthView('signin');
    document.getElementById('portal-signin-email').focus();
  });
  async function requestReset(email) {
    try { await auth.sendPasswordResetEmail(email); }
    catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
  }
  document.getElementById('passwordResetForm').addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!this.reportValidity()) return;
    var button = this.querySelector('[type="submit"]');
    if (button.disabled) return;
    var feedback = document.getElementById('reset-feedback');
    button.disabled = true; button.textContent = 'Sending…'; feedback.hidden = true;
    try {
      const email=document.getElementById('reset-email').value.trim();
      await requestReset(email);
      feedback.textContent = 'If an account uses this email, a reset link is on its way. Check your inbox and spam folder.';
      feedback.className = 'form-feedback form-feedback--success';
    } catch (error) {
      feedback.textContent = error.code === 'auth/network-request-failed' ? 'Could not connect. Check your connection and try again.' : (AUTH_ERROR_MESSAGES[error.code] || 'Could not send a reset link. Please try again.');
      feedback.className = 'form-error';
    } finally {
      feedback.hidden = false; button.disabled = false; button.textContent = 'Send reset link';
    }
  });

  /* Sign in */
  var signinForm = document.getElementById("portalSigninForm");
  var signinError = document.getElementById("signin-error");

  if (signinForm) {
    signinForm.addEventListener("submit", function (e) {
      e.preventDefault();
      hideError(signinError);

      var email = document.getElementById("portal-signin-email").value.trim();
      var password = document.getElementById("portal-signin-password").value;
      var submitBtn = signinForm.querySelector(".form-submit");
      var originalText = submitBtn.textContent;

      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in…";

      window.napSignIn(email, password)
        .then(async function (credential) {
          const profile=await db.doc('users/'+credential.user.uid).get();
          const value=profile.data();
          if(!value||value.disabled||(value.membershipStatus&&value.membershipStatus!=='approved')){
            const application=await db.doc('membershipApplications/'+credential.user.uid).get();
            if (newsletterLink) await auth.signOut();
            throw Error(application.exists?'Your application is '+application.data().status+'. You will be notified when a decision is made.':'Your signup is incomplete. Select Request Account and enter the same email and current password to finish.');
          }
          if (newsletterLink) window.location.replace(destination());
          else window.location.href = destination();
        })
        .catch(function (err) {
          showError(signinError, window.napSignInError(err));
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        });
    });
  }

  /* Sign up */
  var signupForm = document.getElementById("portalSignupForm");
  var signupError = document.getElementById("signup-error");

  if (signupForm) {
    const recovery = document.getElementById('signup-recovery');
    const resetButton = document.getElementById('signup-reset');
    const resetStatus = document.getElementById('signup-reset-status');
    const signupEmail = document.getElementById('portal-signup-email');
    signupEmail.addEventListener('input', () => {
      recovery.hidden = true;
      hideError(signupError);
    });
    resetButton.addEventListener('click', async () => {
      const email = signupEmail.value.trim();
      resetButton.disabled = true;
      resetStatus.textContent = 'Sending…';
      try {
        await requestReset(email);
        if (email !== signupEmail.value.trim()) return;
        resetStatus.textContent = 'Check your inbox and spam folder. After resetting your password, return here, enter the new password in both fields and tap Request Account.';
        document.getElementById('portal-signup-password').value = '';
        document.getElementById('portal-signup-confirm').value = '';
      } catch (error) {
        resetStatus.textContent = AUTH_ERROR_MESSAGES[error.code] || 'Could not send a reset link. Please try again.';
      } finally {
        resetButton.disabled = false;
      }
    });
    const chapterInput=document.getElementById('portal-signup-chapter'),classInput=document.getElementById('portal-signup-pledgeClass'),classStatus=document.getElementById('signup-classes-status'),classRetry=document.getElementById('signup-classes-retry');
    let classRequest=0,availableClasses=[];
    const option=(value,label)=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;};
    async function loadClasses(){
      const request=++classRequest,chapter=chapterInput.value;availableClasses=[];classInput.disabled=true;classInput.replaceChildren(option('',chapter?'Loading classes…':'Choose your chapter first'));classInput.value='';classStatus.textContent='';classRetry.hidden=true;
      if(!chapter)return;
      try{const result=await callable('membershipClasses',{chapter},false);if(request!==classRequest)return;
        availableClasses=result.classes||[];classInput.replaceChildren(option('','Select your class'),...availableClasses.map(name=>option(name,name)));classInput.value='';classInput.disabled=!availableClasses.length;
        if(!availableClasses.length)classStatus.textContent='No classes are recorded for this chapter yet. Contact an administrator.';
      }catch(error){if(request!==classRequest)return;classStatus.textContent='Could not load classes. Please retry.';classRetry.hidden=false;classInput.replaceChildren(option('','Classes unavailable'));}
    }
    chapterInput.addEventListener('change',loadClasses);classRetry.addEventListener('click',loadClasses);loadClasses();
    const numberInput=document.getElementById('portal-signup-pledgeNumber');
    numberInput.addEventListener('input',()=>numberInput.setCustomValidity(numberInput.value&&!/^[0-9]{1,2}$/.test(numberInput.value)?'Enter one or two digits from 00–99.':''));
    signupForm.addEventListener('reset',()=>{setTimeout(loadClasses,0);numberInput.setCustomValidity('');});
    const birthInput=document.getElementById('portal-signup-birthday');
    const birthParts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    birthInput.max=`${birthParts.year}-${birthParts.month}-${birthParts.day}`;
    signupForm.addEventListener("submit", function (e) {
      e.preventDefault();
      hideError(signupError);
      if (!signupForm.reportValidity()) return;

      var firstName = document.getElementById("portal-signup-firstname").value.trim();
      var lastName = document.getElementById("portal-signup-lastname").value.trim();
      var email = document.getElementById("portal-signup-email").value.trim();
      var password = document.getElementById("portal-signup-password").value;
      var confirmPassword = document.getElementById("portal-signup-confirm").value;
      if (password !== confirmPassword) {
        showError(signupError, "Passwords don't match.");
        return;
      }

      var submitBtn = signupForm.querySelector(".form-submit");
      var originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating account…";

      Promise.resolve().then(async function () {
          const fields={firstName,lastName,middleName:'',notifications:true};
          for(const key of ['phone','pledgeName','pledgeClass','pledgeNumber','chapter','birthday'])fields[key]=key==='pledgeNumber'?numberInput.value:document.getElementById('portal-signup-'+key).value.trim();
          if(!availableClasses.includes(fields.pledgeClass)||classInput.disabled)throw Error('Choose a class from your chapter’s master roster.');
          const birthdayDate=/^\d{4}-\d{2}-\d{2}$/.test(fields.birthday)?new Date(fields.birthday+'T00:00:00Z'):null;
          if(!birthdayDate||!Number.isFinite(birthdayDate.getTime())||birthdayDate.toISOString().slice(0,10)!==fields.birthday||fields.birthday<birthInput.min||fields.birthday>birthInput.max)throw Error('Enter a valid date of birth that is not in the future.');
          const selector=document.getElementById('portal-signup-country');
          const code=selector.value==='custom'?document.getElementById('portal-signup-custom-code').value.trim():selector.value;
          fields.phone=window.napPhone.canonical(fields.phone,code);
          if(!fields.phone)throw Error('Enter a valid country code and phone number. US and Canadian numbers need 10 digits.');
          if(!/^[0-9]{1,2}$/.test(fields.pledgeNumber))throw Error('Enter one or two digits from 00–99, such as 00, 01, 1, or 2.');

          await callable('membershipReadiness',{},false);
          recovery.hidden = true;
          resetStatus.textContent = '';
          try {
            await auth.createUserWithEmailAndPassword(email,password);
          } catch (error) {
            if (error.code !== 'auth/email-already-in-use') throw error;
            let user;
            try {
              ({user} = await auth.signInWithEmailAndPassword(email,password));
            } catch (loginError) {
              if (!['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(loginError.code)) throw loginError;
              recovery.hidden = false;
              showError(signupError, 'This email already has a login. To finish an incomplete signup, enter your existing password in both fields or reset it below. Already approved? Choose Sign In.');
              recovery.scrollIntoView?.({block:'nearest'});
              return;
            }
            const application = await db.doc('membershipApplications/'+user.uid).get();
            if (application.exists) {
              const status = application.data().status;
              if (newsletterLink) await auth.signOut();
              showError(signupError, status === 'approved' ? 'Your application was already approved. Choose Sign In.' :
                'Your application is already on file. Current status: ' + status + '. Contact an administrator if you need help.');
              return;
            }
          }
          try {
            await callable('submitMembership',fields,true);
          } catch (error) {
            throw Error((error.message || 'Could not confirm submission.') + ' Your login exists. Use the same email and password if you retry.');
          }
          if (newsletterLink) await auth.signOut();
          signupForm.reset();document.getElementById('portal-signup-custom-code').hidden=true;document.getElementById('portal-signup-custom-code').required=false;showError(signupError,'Your application is being reviewed. Please try signing in again in 24 hours. An administrator may contact you by text or email if more information is needed. In most cases, you’ll also receive a text or email once you’re approved.');
        })
        .catch(function (err) {
          showError(signupError, authErrorMessage(err));
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        });
    });
  }
})();

document.getElementById('portal-signup-country')?.addEventListener('change',function(){
 const custom=document.getElementById('portal-signup-custom-code');custom.hidden=this.value!=='custom';custom.required=!custom.hidden;
});
