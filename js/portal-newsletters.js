/* Annual editions are announcement posts. Only the latest prompts members. */
(function (P) {
  "use strict";
  const valid = post => post?.kind === "announcement" && post.issueTitle && /^nus-letter-[a-z0-9-]{1,80}$/.test(post.id);
  const path = issue => "newsletters/" + issue.id + ".pdf";
  const receipt = issue => db.doc("roomReads/" + P.uid + "/rooms/" + issue.id);
  const key = issue => "985.issue." + P.uid + "." + issue.id;
  let current, popup, checking, archive;
  function remember(issue) {
    localStorage.setItem(key(issue), "read");
    receipt(issue).set({readAt: P.stamp()}).catch(() => P.toast("Saved on this device. Reconnect to sync."));
    if (current?.id === issue.id) popup?.close();
  }
  async function read(issue) {
    const box = P.el("div", "nu-reader"), status = P.el("p", "", "Opening PDF…");
    box.append(status);
    const dialog = P.dialog(issue.issueTitle, box), controller = new AbortController();
    dialog.classList.add("nu-reader-dialog");
    let url;
    dialog.cleanup = () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
    try {
      const user = auth.currentUser;
      if (user?.uid !== P.uid) throw Error();
      const response = await fetch("https://firebasestorage.googleapis.com/v0/b/" +
        firebase.app().options.storageBucket + "/o/" + encodeURIComponent(path(issue)) + "?alt=media",
        {headers:{Authorization:"Firebase " + await user.getIdToken()},signal:controller.signal});
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (await blob.slice(0,5).text() !== "%PDF-" || !dialog.open || auth.currentUser?.uid !== user.uid) throw Error();
      url = URL.createObjectURL(blob);
      const link = P.el("a","p-btn","Open in new tab");
      link.href = url; link.target = "_blank"; link.rel = "noopener";
      link.onclick = () => remember(issue);
      const frame = P.el("iframe");
      frame.title = issue.issueTitle;
      frame.onload = () => { if (dialog.open && frame.src === url && navigator.pdfViewerEnabled !== false) remember(issue); };
      frame.src = url;
      box.replaceChildren(link,frame);
    } catch {
      if (dialog.open) status.textContent = "Couldn’t load the PDF. Check your connection and try again.";
    }
  }
  P.issueButton = issue => P.button("Open PDF", () => read(issue), "p-btn nu-open");
  P.isIssue = valid;
  async function prompt(issue) {
    const session = key(issue) + "." + auth.currentUser?.metadata?.lastSignInTime;
    if (checking === session || localStorage.getItem(key(issue)) || sessionStorage.getItem(session)) return;
    checking = session;
    try {
      const snap = await receipt(issue).get();
      if (snap.exists || snap.metadata.fromCache || issue.id !== current?.id || auth.currentUser?.uid !== P.uid || localStorage.getItem(key(issue))) return;
      const box = P.el("div","nu-issue");
      box.append(P.el("strong","","NU ALPHA PHI   /   ANNUAL NEWSLETTER"),P.el("h2","",issue.issueTitle),
        P.el("p","",issue.body),P.issueButton(issue),
        P.button("Dismiss", () => popup.close()), P.button("Don’t show again", () => remember(issue)));
      popup?.close();
      popup = P.dialog("New release",box);
      popup.classList.add("nu-popup");
      sessionStorage.setItem(session,"dismissed");
    } catch { /* Leave the release accessible in Announcements while offline. */ }
    finally { if (checking === session) checking = null; }
  }
  function publish(){
    const form = P.el("form","nu-publish"), title = P.el("input"), body = P.el("textarea"), file = P.el("input");
    title.value = "NU’S LETTER "; title.maxLength = 100; body.maxLength = 2000;
    file.type = "file"; file.accept = "application/pdf";
    for (const [name,input] of [["Edition title",title],["Announcement",body],["PDF · up to 100 MB",file]]) {
      const label = P.el("label","",name); input.required = true; label.append(input); form.append(label);
    }
    const submit = P.el("button","p-btn nu-open","Publish to all brothers"), status = P.el("p");
    status.role = "status";
    form.append(submit,status);
    const dialog = P.dialog("Publish NU’S LETTER", form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const pdf=file.files[0], issueTitle=title.value.trim(), message=body.value.trim();
      submit.disabled=true;
      try {
        if (!issueTitle || !message || !pdf || pdf.size>100*1024*1024 || await pdf.slice(0,5).text()!=="%PDF-") {
          status.textContent="Enter a title, announcement and valid PDF up to 100 MB."; return;
        }
        const ref=db.collection("forumPosts").doc("nus-letter-"+crypto.randomUUID());
        status.textContent="Uploading PDF…";
        await storage.ref(path(ref)).put(pdf,{contentType:"application/pdf",cacheControl:"private, no-store"});
        await ref.set({authorUid:P.uid,authorName:P.name(P.me),chapter:P.me.chapter||"",kind:"announcement",issueTitle,body:message,createdAt:P.stamp()});
        dialog.close(); P.toast("Newsletter published");
      } catch { status.textContent="Couldn’t publish. Check your connection and permissions."; }
      finally { submit.disabled=false; }
    };
  }
  P.issueArchive = root => {
    const requested = new URLSearchParams(window.location?.search).get("issue");
    let opened = false;
    const section=P.el("section","p-card nu-archive");
    archive=P.el("details");
    section.append(archive);
    if(P.me.isAdmin) section.append(P.button("Publish issue",publish));
    root.append(section);
    P.watch(db.collection("forumPosts").where("kind","==","announcement"), posts=>{
      const issues=posts.filter(valid).sort((a,b)=>P.date(b.createdAt)-P.date(a.createdAt));
      section.hidden=!P.me.isAdmin&&!issues.length;
      archive.replaceChildren(P.el("summary","","NU’S LETTER · Releases ("+issues.length+")"));
      for(const issue of issues) archive.append(P.row(P.el("strong","",issue.issueTitle),P.issueButton(issue)));
      if(current?.id!==issues[0]?.id)popup?.close();
      current=issues[0];
      if (requested) {
        const target = issues.find(issue => issue.id === requested);
        if (target && !opened) {
          opened = true;
          archive.open = true;
          read(target);
        }
      } else if (current) prompt(current);
      P.mergeIssues(issues);
    }, section);
  };
})(window.P985);
