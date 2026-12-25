(function () {
  "use strict";
  const P = P985;
  let stats = {},
    sort = "latest", feedMode = "all";
  const feedSeen = {}, feedReadPending = {}, moreControls = {};
  let feedLoading = true, feedHasMore = true;
  function updateMore() {
    Object.values(moreControls).forEach(button => {
      button.disabled = feedLoading || !feedHasMore;
      button.textContent = feedLoading ? "Loading posts…" : feedHasMore ? "Load more" : "You’ve reached the beginning — no older posts.";
      button.classList.toggle("is-complete", !feedLoading && !feedHasMore);
    });
  }
  const PAGE = 20, RANKED = 100;
  let latestPosts=[],pinnedPosts=[],issues=[],rankedPosts=[];
  const olderPosts = new Map(), rankedLoaded = new Set();
  let cursor = null;
  let nextEventID='',nextStatus,stopNext=null;
  const RSVP={going:'Going',maybe:'Maybe',busy:'Not going',waitlist:'Waitlisted'};
  // Older and ranked copies are not all live, so apply this brother's own changes to them.
  function patchPost(id, change) {
    const apply = p => p.id === id ? { ...p, ...change } : p;
    if (change) {
      rankedPosts = rankedPosts.map(apply);
      if (olderPosts.has(id)) olderPosts.set(id, apply(olderPosts.get(id)));
    } else {
      rankedPosts = rankedPosts.filter(p => p.id !== id); olderPosts.delete(id);
      latestPosts = latestPosts.filter(p => p.id !== id); pinnedPosts = pinnedPosts.filter(p => p.id !== id);
    }
    mergePosts();
  }
  // Follow counts only for posts on screen, in groups. Firestore allows 30 IDs per query.
  const statWanted = new Set(), statQueue = new Set();
  let statTimer = null;
  function wantStats(id) {
    if (!id || statWanted.has(id)) return;
    statWanted.add(id); statQueue.add(id);
    if (statTimer === null) statTimer = setTimeout(flushStats, 0);
  }
  function flushStats() {
    statTimer = null;
    const ids = [...statQueue]; statQueue.clear();
    if (!P.uid) { ids.forEach(id => statWanted.delete(id)); return; }
    for (let i = 0; i < ids.length; i += 30)
      P.watch(db.collection("postStatistics").where(firebase.firestore.FieldPath.documentId(), "in", ids.slice(i, i + 30)), rows => {
        rows.forEach(r => { stats[r.id] = r; showCounts(r.id); });
        if (sort !== "latest") renderLists();
      });
  }
  function showCounts(id) {
    const likes = Math.max(0, Number(stats[id]?.likeCount) || 0), total = Math.max(0, Number(stats[id]?.replyCount) || 0);
    document.querySelectorAll("[data-like-count]").forEach(b => { if (b.dataset.likeCount === id) b.textContent = String(likes); });
    document.querySelectorAll("[data-comment-post]").forEach(b => {
      if (b.dataset.commentPost !== id) return;
      b.querySelector(".p-comment-count").textContent = String(total);
      b.setAttribute("aria-label", `View comments (${total})`);
    });
  }
  // Whether this brother liked a post, shared by every copy of its card.
  const liked = new Map();
  function showLiked(id) {
    document.querySelectorAll("[data-like-post]").forEach(b => { if (b.dataset.likePost === id) paintLike(b, id); });
  }
  function paintLike(button, id) {
    button.classList.toggle("selected", !!liked.get(id));
    button.setAttribute("aria-pressed", String(!!liked.get(id)));
  }
  P.mergeIssues = rows => { issues = rows; mergePosts(); };
  function mergePosts(){P.posts=[...new Map([...rankedPosts,...olderPosts.values(),...latestPosts,...pinnedPosts,...issues].map(p=>[p.id,p])).values()];render();}
  function feedBadges() {
    if(!P.uid)return;
    for(const tab of ["home","announcements"]){
      const posts=P.posts.filter(p=>!P.blocks.has(p.authorUid) && p.authorUid!==P.uid && (tab==="home" || p.kind==="announcement"));
      const newest=Math.max(0,...posts.map(p=>P.date(p.createdAt).getTime()));
      let hasNew=newest>(feedSeen[tab]||0);
      if(hasNew && !document.hidden && P.root(tab)?.closest("[data-panel]")?.hidden === false && !feedReadPending[tab]){
        const previous=feedSeen[tab]||0;
        feedSeen[tab]=Math.max(Date.now(),newest);hasNew=false;feedReadPending[tab]=true;
        db.doc("roomReads/"+P.uid+"/rooms/feed-"+tab).set({readAt:P.stamp()}).catch(()=>{feedSeen[tab]=previous;}).finally(()=>{feedReadPending[tab]=false;});
      }
      const nav=document.querySelector('[data-tab="'+tab+'"]');
      if(nav){let badge=nav.querySelector('.p-feed-badge');if(!badge){badge=P.el('span','p-feed-badge');badge.dataset.count='New';nav.append(badge);}badge.hidden=!hasNew;nav.setAttribute('aria-label',(tab==='home'?'Home':'Announcements')+(hasNew?', new posts':''));}
    }
  }
  document.addEventListener("nap:tab-changed",feedBadges);
  document.addEventListener("visibilitychange",feedBadges);
  document.addEventListener("p985:posts",feedBadges);
  const icons = {
    like: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z",
    reply: "M21 15a3 3 0 0 1-3 3H8l-5 4V5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z",
    save: "M5 3h14v19l-7-5-7 5z",
    share: "M22 2 9 15M22 2l-7 20-6-7-7-6z",
  };
  function action(type, label, fn) {
    const b = P.button("", fn, "p-action");
    b.dataset.action = type;
    b.setAttribute("aria-label", label);
    b.title = label;
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS(s.namespaceURI, "path");
    p.setAttribute("d", icons[type]);
    s.append(p);
    b.append(s);
    return b;
  }
  // Redraw every open copy of a poll after this brother changes it.
  function refreshPoll(id) {
    document.querySelectorAll("[data-poll]").forEach(box => {
      if (box.dataset.poll === id) P.poll(id, box.parentNode, box);
    });
  }
  // Votes from other brothers appear when Home is reopened.
  let pollsAt = Date.now();
  document.addEventListener("nap:tab-changed", e => {
    if (e.detail.tab !== "home" || Date.now() - pollsAt < 60000) return;
    pollsAt = Date.now();
    new Set([...(lists.home?.querySelectorAll("[data-poll]") || [])].map(b => b.dataset.poll)).forEach(refreshPoll);
  });
  P.poll = async (id, root, previous) => {
    try {
      const snap = await db.doc("polls/" + id).get();
      if (!snap.exists) return;
      const d = snap.data();
      const vote = await db.doc("polls/"+id+"/votes/"+P.uid).get();
      const box = P.el("div", "p-card");
      box.dataset.poll = id;
      box.append(P.el("h3", "", d.question));
      d.options.forEach((t, i) => {
        const b = P.button((vote.data()?.option===i?"✓ ":"")+t + " · " + Math.round((d.counts[i] || 0)/Math.max(1,d.total)*100)+"% · " + (d.counts[i] || 0), () =>
          P.run(box, async () => {
            await P.call("pollAction", { action: "vote", id, option: i });
            refreshPoll(id);
          }),
        );
        b.disabled =
          d.closed || (d.closesAt && P.date(d.closesAt) <= new Date());
        b.classList.add("p-poll-option"); b.style.setProperty("--percent",Math.round((d.counts[i]||0)/Math.max(1,d.total)*100)+"%");
        box.append(b);
      });
      box.append(
        P.el("small", "", d.total + " votes" + (d.closed ? " · Closed" : "")),
      );
      if(d.closesAt)box.append(P.el('small','p-muted','Closes '+P.when(d.closesAt)));
      if(!d.closed && (d.creator===P.uid || P.me.isAdmin))box.append(P.button('Close voting',()=>P.run(box,async()=>{await P.call('pollAction',{action:'close',id});refreshPoll(id);})));
      if (previous) previous.replaceWith(box);
      else root.append(box);
    } catch (e) {
      P.error(root, e);
    }
  };
  P.newPoll = (scope) => {
    const form = P.el("form", "p-poll-editor"), q = P.field("Question"), rows = P.el("div", "p-poll-options");
    q.input.placeholder = "What would you like to ask?";
    q.input.required = true; q.input.maxLength = 300;
    const answers = [];
    const add = P.button("+ Add option", () => addOption(), "p-btn p-poll-add");
    function refresh() {
      answers.forEach((item, i) => {
        item.input.placeholder = "Option " + (i + 1);
        item.input.setAttribute("aria-label", "Option " + (i + 1));
        item.number.textContent = String(i + 1);
        item.remove.disabled = answers.length <= 2;
        item.remove.setAttribute("aria-label", "Remove option " + (i + 1));
      });
      add.disabled = answers.length >= 6;
    }
    function addOption() {
      if (answers.length >= 6) return;
      const row = P.el("div", "p-poll-option"), input = P.el("input"), number = P.el("span", "p-poll-number");
      input.required = true; input.maxLength = 100;
      const item = { row, input, number };
      item.remove = P.button("×", () => { if (answers.length <= 2) return; answers.splice(answers.indexOf(item), 1); row.remove(); refresh(); }, "p-btn p-poll-remove");
      row.append(number, input, item.remove); answers.push(item); rows.append(row); refresh();
    }
    addOption(); addOption();
    const settings = P.el("details", "p-poll-settings"), closes = P.field("Closing time (your local time)", "datetime-local");
    settings.append(P.el("summary", "", "Set a closing time"), closes.wrap);
    const id = crypto.randomUUID();
    const submit = P.button("Publish poll", () => {}, "p-btn primary"); submit.type = "submit";
    const footer = P.el("div", "p-poll-footer");
    footer.append(P.button("Cancel", () => d.close()), submit);
    form.append(q.wrap, P.el("label", "p-poll-label", "Answer options"), rows, add, settings, footer);
    form.onsubmit = e => {
      e.preventDefault(); if (submit.disabled) return;
      P.run(form, async () => {
        const options = answers.map(a => a.input.value.trim());
        if (!q.input.value.trim() || options.some(o => !o)) throw Error("Add a question and fill in every option.");
        if (new Set(options.map(o => o.toLowerCase())).size !== options.length) throw Error("Each option needs to be different.");
        const closesAt = closes.input.value ? new Date(closes.input.value).getTime() : null;
        if (closesAt !== null && (!Number.isFinite(closesAt) || closesAt <= Date.now())) throw Error("Choose a closing time in the future.");
        submit.disabled = true;
        try {
          await P.call("pollAction", {action:"create",id,scope:scope?"channel":"post",roomID:scope||"",question:q.input.value.trim(),options,closesAt});
          d.close();
        } finally { submit.disabled = false; }
      });
    };
    const d = P.dialog("Create a poll", form); d.classList.add("p-poll-dialog");
  };
  let previewFrame;
  function measurePreviews() {
    cancelAnimationFrame(previewFrame);
    previewFrame = requestAnimationFrame(() => {
      document.querySelectorAll(".p-post-preview").forEach(body => {
        const more = body.nextElementSibling;
        if (more?.classList.contains("p-post-more"))
          more.hidden = !body.clientHeight || body.scrollHeight <= body.clientHeight + 1;
      });
    });
  }
  window.addEventListener("resize", measurePreviews);
  document.addEventListener("nap:tab-changed", measurePreviews);
  document.fonts?.ready.then(measurePreviews);
  function showPostLikes(post) {
    const box = P.el("div", "p-suggestions");
    box.style.maxHeight = "min(60vh, 420px)";
    box.style.overflowY = "auto";
    box.append(P.empty("Loading likes…"));
    const dialog = P.dialog("Liked by", box);
    dialog.cleanup = db.collection("forumPosts/" + post.id + "/likes").onSnapshot(snapshot => {
      box.replaceChildren();
      if (snapshot.empty) box.append(P.empty("No likes yet."));
      snapshot.forEach(doc => {
        const person = P.person(doc.id);
        const row = P.button("", () => { dialog.close(); P.profile(doc.id); }, "p-group-member");
        if (person) row.append(P.avatar(person), P.el("span", "", P.name(person)));
        else { row.disabled = true; row.append(P.el("span", "", "Former or unavailable brother")); }
        box.append(row);
      });
    }, () => box.replaceChildren(P.empty("Likes are unavailable. Please try again.")));
  }
  function addPinAction(menu, post, close) {
    if (!P.me.isAdmin) return;
    const event = post.kind === "event" && post.eventID;
    if (!event && post.kind !== "announcement") return;
    const label = event ? "event" : "announcement";
    const wasPinned = !!post.pinned;
    async function save(pinned) {
      await P.call("portalAction", {action:"pinPost", id:post.id, pinned});
      patchPost(post.id, {pinned});
    }
    const button = P.button((wasPinned ? "Unpin " : "Pin ") + label, () =>
      P.run(menu, async () => {
        button.disabled = true;
        try {
          await save(!wasPinned);
          close();
          P.toast((event ? "Event" : "Announcement") + (wasPinned ? " unpinned" : " pinned"),
            () => save(wasPinned));
        } finally { button.disabled = false; }
      }));
    menu.append(button);
  }
  P.postCard = (post, detail = false) => {
    const c = P.el("article", "p-card p-feed-post");
    const author = P.author(post.authorUid, post.authorName);
    const meta = P.el("small", "p-post-meta");
    const date = P.date(post.createdAt);
    const shortDate = Number.isFinite(date.getTime())
      ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(date.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) })
      : "";
    meta.append(P.el("span", "", [post.chapter, shortDate].filter(Boolean).join(" · ")));
    const timestamps = "Posted " + P.when(post.createdAt) + (post.editedAt ? " · Edited " + P.when(post.editedAt) : "");
    meta.title = timestamps;
    meta.tabIndex = 0;
    meta.setAttribute("aria-label", timestamps);
    if (post.editedAt) meta.append(P.el("span", "p-post-edited", " · edited"));
    if (post.pinned) meta.append(P.el("span", "p-post-pinned", "Pinned"));
    c.append(author, meta);
    const body = P.text(post.body, post);
    if (P.isIssue?.(post)) c.append(P.el("h3","",post.issueTitle));
    c.append(body);
    if (!detail) {
      body.classList.add("p-post-preview");
      const more = P.button("Show more", () => P.openPost(post.id), "p-post-more");
      more.hidden = true;
      more.setAttribute("aria-label", "Show full post");
      c.append(more);
      measurePreviews();
    }
    if (P.isIssue?.(post)) c.append(P.issueButton(post));
    if (post.photoPath) {
      const img = P.image(post.photoPath);
      img.onclick = () => P.expand(post.photoPath);
      c.append(img);
    }
    if (post.pollID) P.poll(post.pollID, c);
    if (post.eventID)
      c.append(
        P.button(
          "View event",
          () => P.openEvent(post.eventID),
          "p-btn primary",
        ),
      );
    const actions = P.el("div", "p-actions");
    const like = action("like", "Like post", () =>
      P.run(c, async () => {
        const ref = db.doc("forumPosts/" + post.id + "/likes/" + P.uid);
        await db.runTransaction(async (tx) => {
          const d = await tx.get(ref);
          if (d.exists) tx.delete(ref);
          else tx.set(ref, { createdAt: P.stamp() });
        });
        await refreshLike();
      }),
    );
    like.dataset.likePost = post.id;
    wantStats(post.id);
    const count = P.button(String(stats[post.id]?.likeCount || 0), () => showPostLikes(post), "p-action");
    count.dataset.likeCount = post.id;
    count.title = "See who liked this post";
    count.setAttribute("aria-label", "See who liked this post");
    const likeGroup = P.el("div", "p-post-like-group");
    likeGroup.style.display = "inline-flex";
    likeGroup.style.alignItems = "center";
    likeGroup.append(like, count);
    async function refreshLike() {
      const d = await db.doc("forumPosts/" + post.id + "/likes/" + P.uid).get();
      liked.set(post.id, d.exists);
      paintLike(like, post.id); showLiked(post.id);
    }
    if (liked.has(post.id)) paintLike(like, post.id);
    else refreshLike().catch(() => {});
    const reply = action("reply", "View comments", () => {
      if (post.eventID) P.openEvent(post.eventID);
      else if (detail)
        document.querySelector(".p-thread-input textarea")?.focus();
      else P.openPost(post.id);
    });
    const replyCount = Math.max(0, Number(stats[post.id]?.replyCount) || 0);
    reply.dataset.commentPost = post.id;
    reply.append(P.el("span", "p-comment-count", String(replyCount)));
    reply.setAttribute("aria-label", `View comments (${replyCount})`);
    const share = action("share", "Share post", () => {
      const box = P.el("div");
      box.append(
        P.button("Send to a brother or group", () => {
          d.close();
          P.sharePost(post);
        }),
        P.button("Copy link", () =>
          P.run(box, async () => {
            await navigator.clipboard.writeText(
              location.origin +
                "/portal/home/" +
                encodeURIComponent(post.id),
            );
            box.append(
              P.el("p", "", "Link copied. Brothers must sign in to view it."),
            );
          }),
        ),
      );
      const d = P.dialog("Share post", box);
    });
    actions.append(likeGroup, reply, share);
      c.append(
        P.button(
          "•••",
          () => {
            const menu = P.el("div", "p-action-sheet");
    if(post.authorUid===P.uid && !post.eventID && !post.pollID)menu.append(P.button('Edit post',()=>{
      d.close();
      const f=P.field('Post','textarea',post.body),box=P.el('div');f.input.maxLength=2000;
      box.append(f.wrap,P.button('Save changes',()=>P.run(box,async()=>{await P.call('portalAction',{action:'editPost',id:post.id,body:f.input.value});patchPost(post.id,{body:f.input.value.trim()});editDialog.close();P.toast('Post updated');})));const editDialog=P.dialog('Edit post',box);
    }));
            addPinAction(menu, post, () => d.close());

            menu.append(P.button("View likes", () => { d.close(); showPostLikes(post); }));
            menu.append(P.button("Report post", () => { d.close(); P.reportContent("forumPosts/" + post.id); }));
            if (!post.eventID && (post.authorUid === P.uid || P.me.isAdmin)) menu.append(
              P.button(
                "Delete post",
                () =>
                  P.run(menu, async () => {
                    if (await P.confirm("Delete this post for everyone?")) {
                      await db.doc("forumPosts/" + post.id).delete();
                      patchPost(post.id);
                      d.close();
                    }
                  }),
                "p-btn danger",
              ),
            );
            const d = P.dialog("Post options", menu);
          },
          "p-post-menu",
        ),
      );
    c.querySelector(".p-post-menu")?.setAttribute("aria-label","Post options");
    c.append(actions);
    if (!detail)
      c.addEventListener("click", (e) => {
        if (!e.target.closest("button,a,img,input")) P.openPost(post.id);
      });
    return c;
  };
  let postOff = null,
    postGeneration = 0;
  document.addEventListener("nap:tab-changed", (e) => {
    if (e.detail.tab !== "post") {
      postGeneration++;
      postOff?.();
      postOff = null;
    }
  });
  P.openPost = async (id) => {
    postOff?.();
    const generation = ++postGeneration;
    document
      .querySelectorAll("dialog.p-dialog[open]")
      .forEach((d) => d.close());
    window.napSetTab("post", "home", window.NAP_ROUTES.options("home", id));
    const root = P.root("post");
    root.replaceChildren();
    root.classList.add("p-thread-page");
    const back = P.button("←", () => P.go("home"), "p-thread-back");
    back.setAttribute("aria-label", "Back to feed");
    const header = P.row(back, P.el("h1", "", "Post"));
    header.classList.add("p-thread-header");
    const box = P.el("div");
    root.append(header, box);
    P.run(box, async () => {
      const snap = await db.doc("forumPosts/" + id).get();
      if (generation !== postGeneration) return;
      if (!snap.exists) throw Error("This post is no longer available.");
      const post = { id, ...snap.data() };
      if (post.eventID) {
        P.go("events");
        P.openEvent(post.eventID);
        return;
      }
      if (P.blocks.has(post.authorUid))
        throw Error("You have blocked this brother.");
      const card = P.postCard(post, true);
      card.classList.add("p-expanded-post");
      box.append(card);
      const metadata = card.querySelector(":scope > small");
      if (metadata) {
        metadata.remove();
        card.insertBefore(metadata, card.querySelector(".p-actions"));
      }
      const replies = P.el("div", "p-thread-replies"),
        form = P.el("form", "p-thread-compose"),
        field = P.field("Your reply", "textarea"),
        hint = P.el("div", "p-thread-hint");
      field.input.maxLength = 1000;
      field.input.placeholder = "Post your reply";
      field.input.rows = 1;
      field.wrap.className = "p-thread-input";
      field.wrap.firstChild.className = "p-sr-only";
      let replyToID = "";
      P.mentionPicker(field.input);
      const avatar = P.avatar(P.me),
        send = P.button("Reply", () => form.requestSubmit(), "p-btn primary");
      const composeRow = P.row(avatar, field.wrap, send);
      form.append(hint, composeRow);
      box.append(form, replies);
      postOff = db
        .collection("forumPosts/" + id + "/replies")
        .orderBy("createdAt")
        .onSnapshot(
          (s) => {
            if (generation !== postGeneration) return;
            replies.replaceChildren();
            const rows = s.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((r) => !P.blocks.has(r.senderUid)),
              byID = new Map(rows.map((r) => [r.id, r])),
              seen = new Set();
            function draw(r, depth = 0) {
              if (seen.has(r.id)) return;
              seen.add(r.id);
              const c = P.el(
                "article",
                "p-thread-reply" + (depth ? " p-thread-child" : ""),
              );
              c.style.setProperty("--thread-depth", Math.min(depth, 2));
              c.append(
                P.author(r.senderUid, r.senderName),
                P.el("small", "p-reply-date", P.when(r.createdAt)),
              );
              const parent = byID.get(r.replyToID);
              if (r.replyToID)
                c.append(
                  P.el(
                    "div",
                    "p-reply-context",
                    parent
                      ? "Replying to " + parent.senderName
                      : "Replying to an earlier comment",
                  ),
                );
              c.append(P.text(r.body, r));
              const controls = P.row();
              controls.classList.add("p-thread-controls");
              controls.append(
                action("reply", "Reply to " + r.senderName, () => {
                  replyToID = r.id;
                  hint.replaceChildren(
                    P.row(
                      P.el("span", "", "Replying to " + r.senderName),
                      P.button("Cancel", () => {
                        replyToID = "";
                        hint.replaceChildren();
                      }),
                    ),
                  );
                  field.input.focus();
                  form.scrollIntoView({ behavior: "smooth", block: "center" });
                }),
              );
              if (r.senderUid === P.uid || P.me.isAdmin) {
                const more = P.button(
                  "•••",
                  () => {
                    const menu = P.el("div");
                    menu.append(
                      P.button(
                        "Delete reply",
                        () =>
                          P.run(menu, async () => {
                            if (await P.confirm("Delete this reply?")) {
                              await db
                                .doc("forumPosts/" + id + "/replies/" + r.id)
                                .delete();
                              d.close();
                            }
                          }),
                        "p-btn danger",
                      ),
                    );
                    const d = P.dialog("Reply options", menu);
                  },
                  "p-post-menu",
                );
                more.setAttribute("aria-label", "Reply options");
                c.append(more);
              }
              controls.append(P.button("Report",()=>P.reportContent("forumPosts/"+id+"/replies/"+r.id)));
              c.append(controls);
              replies.append(c);
              rows
                .filter((child) => child.replyToID === r.id)
                .forEach((child) => draw(child, depth + 1));
            }
            rows
              .filter((r) => !r.replyToID || !byID.has(r.replyToID))
              .forEach((r) => draw(r));
            rows.forEach((r) => draw(r));
            if (!rows.length)
              replies.append(P.empty("Start the conversation."));
          },
          (e) => P.error(box, e),
        );
      form.onsubmit = (e) => {
        e.preventDefault();
        P.run(form, async () => {
          const body = field.input.value.trim();
          if (!body) throw Error("Write a reply.");
          send.disabled = true;
          try {
            await db.collection("forumPosts/" + id + "/replies").add({
              senderUid: P.uid,
              senderName: P.name(P.me),
              body,
              createdAt: P.stamp(),
              replyToID,
              ...P.mentions(field.input),
            });
            field.input.value = "";
            field.input._mentions = {};
            replyToID = "";
            hint.replaceChildren();
          } finally {
            send.disabled = false;
          }
        });
      };
    });
  };
  function composer(kind) {
    const form = P.el("form", "p-post-composer"),
      text = P.field(
        kind === "announcement"
          ? "Announcement"
          : "What’s happening, brother?",
        "textarea",
      ),
      file = P.field("Add a photo", "file"),
      status = P.el("p", "p-muted");
    file.input.accept = "image/*";
    text.input.maxLength = 2000;
    const key = "985.draft." + P.uid + "." + kind;
    text.input.value = localStorage.getItem(key) || "";
    try { text.input._mentions=JSON.parse(localStorage.getItem(key+".mentions")||"{}"); } catch (_) {}
    text.input.oninput = () => {localStorage.setItem(key, text.input.value);localStorage.setItem(key+".mentions",JSON.stringify(text.input._mentions||{}));};
    P.mentionPicker(text.input);
    const send = P.button(
      kind === "announcement" ? (P.me.isAdmin ? "Publish announcement" : "Submit for approval") : "Post",
      () => form.requestSubmit(),
      "p-btn primary",
    );
    text.wrap.className = "p-post-input";
    text.wrap.firstChild.className = "p-sr-only";
    text.input.placeholder =
      kind === "announcement"
        ? "Share an update with the brotherhood…"
        : "What’s happening?";
    text.input.rows = 2;
    file.wrap.hidden = true;
    const body = P.el("div", "p-post-compose-body"),
      avatar = P.button("", () => P.profile(P.uid), "p-avatar-button");
    avatar.append(P.avatar(P.me));
    const toolbar = P.el("div", "p-post-toolbar"),
      tools = P.row();
    const photo = P.button("", () => file.input.click(), "p-compose-icon");
    photo.title = "Add photo";
    photo.setAttribute("aria-label", "Add photo");
    photo.append(P.icon("photo"));
    tools.append(photo);
    if (kind === "post") {
      const poll = P.button("", () => P.newPoll(), "p-compose-icon");
      poll.title = "Create poll";
      poll.setAttribute("aria-label", "Create poll");
      poll.append(P.icon("poll"));
      tools.append(poll);
    }
    const emoji = P.button(
      "",
      () => P.emojiPicker(text.input, emoji),
      "p-compose-icon",
    );
    emoji.setAttribute("aria-label", "Add emoji");
    emoji.title = "Add emoji";
    emoji.append(P.icon("smile"));
    tools.append(emoji);
    const count = P.el("small", "p-compose-count", "");
    text.input.addEventListener("input", () => {
      count.textContent =
        text.input.value.length > 1600 ? text.input.value.length + "/2000" : "";
    });
    toolbar.append(tools, P.row(count, send));
    const attachment = P.el("div", "p-attachment");
    const photoAttachment = P.photoAttachment(form, file.input, attachment, () => send.disabled, key);
    body.append(text.wrap, attachment, toolbar, status);
    form.append(avatar, body, file.wrap);
    let pendingID = null;
    form.onsubmit = (e) => {
      e.preventDefault();
      P.run(form, async () => {
        const body = text.input.value.trim();
        if (!body && !photoAttachment.file)
          throw Error("Write something or add a photo.");
        send.disabled = true;
        pendingID = pendingID || crypto.randomUUID();
        try {
          let result;
          const ref = db.doc("forumPosts/" + pendingID);
          if (!(await ref.get()).exists) {
            let photoPath = "";
            if (photoAttachment.file)
              photoPath = await P.upload(
                photoAttachment.file,
                "postPhotos/" + pendingID + "/" + P.uid + ".jpg",
                status,
              );
            const data = {
              authorUid: P.uid,
              authorName: P.name(P.me),
              chapter: P.me.chapter || "",
              body,
              photoPath,
              kind,
              createdAt: P.stamp(),
              ...P.mentions(text.input),
            };
            if (kind === "announcement") result = await P.call("announcementAction", {action:"submit", id:pendingID, body, photoPath, ...P.mentions(text.input)});
            else await ref.set(data);
          }
          pendingID = null;
          text.input.value = "";
          photoAttachment.clear();
          count.textContent = "";
          localStorage.removeItem(key);localStorage.removeItem(key+".mentions");
          status.textContent = result?.status === "pending" ? "Submitted. An admin will review your announcement before it appears in the feed." : "Posted.";
        } finally {
          send.disabled = false;
        }
      });
    };
    return form;
  }
  const lists = {}, cards = { home: new Map(), announcements: new Map() };
  // Everything a card shows except its counts, which update in place.
  function cardKey(post) {
    const person = id => { const b = P.person(id); return b && [P.name(b), b.firstName, b.lastName, b.avatarPath, String(b.photoDataUrl || "").length, b.isAdmin]; };
    return JSON.stringify([post, person(post.authorUid), (post.mentionIds || []).map(person), P.me.isAdmin === true]);
  }
  // Reuse unchanged cards and move only what needs to move.
  function fillList(kind, list, posts, message) {
    const old = cards[kind], next = new Map();
    const nodes = posts.map(post => {
      const key = cardKey(post), known = old.get(post.id);
      const entry = known?.key === key ? known : { key, node: P.postCard(post) };
      next.set(post.id, entry);
      return entry.node;
    });
    cards[kind] = next;
    if (!nodes.length) { list.replaceChildren(P.empty(message)); return; }
    const keep = new Set(nodes);
    for (const child of [...list.childNodes]) if (!keep.has(child)) child.remove();
    nodes.forEach((node, i) => { if (list.childNodes[i] !== node) list.insertBefore(node, list.childNodes[i] || null); });
  }
  function render() {
    renderLists();
    updates();
    document.dispatchEvent(new Event("p985:posts"));
  }
  function renderLists() {
    for (const kind of ["home", "announcements"]) {
      const list = lists[kind];
      if (!list) continue;
      let posts = P.posts.filter(
        (p) =>
          !P.blocks.has(p.authorUid) &&
          (kind === "home" || p.kind === "announcement"),
      );
      if(kind==='home' && feedMode==='you')posts=posts.filter(p=>p.pinned||p.authorUid===P.uid||p.chapter===P.me.chapter||p.mentionIds?.includes(P.uid)||p.mentionChapters?.includes(P.me.chapter));
      const order=kind==='home'?sort:'latest',now=Date.now();
      // Posts fetched only for ranking would leave gaps in a chronological feed.
      if(order==='latest'||order==='activity'){
        const inFeed=new Set([...olderPosts.keys(),...[...latestPosts,...pinnedPosts,...issues].map(p=>p.id)]);
        posts=posts.filter(p=>inFeed.has(p.id));
      }
      if(order.startsWith('top-')){
        const start=new Date();start.setHours(0,0,0,0);
        if(order==='top-week')start.setDate(start.getDate()-start.getDay());
        if(order==='top-month')start.setDate(1);
        posts=posts.filter(p=>p.pinned || P.date(p.createdAt)>=start);
      }
      const rank=p=>{
        const s=stats[p.id]||{},hours=Math.max(0,(now-P.date(p.createdAt))/3600000);
        return (1+Math.log1p(3*(s.likeCount||0)+2*(s.replyCount||0))+(P.me.chapter&&p.chapter===P.me.chapter ? 0.4:0))/Math.pow(1+hours/24,.8);
      };
      posts.sort((a, b) =>
        order==='relevant'?rank(b)-rank(a):
        order.startsWith("top")
          ? (stats[b.id]?.likeCount || 0) - (stats[a.id]?.likeCount || 0)
          : P.date(
              order === "activity"
                ? stats[b.id]?.lastActivityAt || b.createdAt
                : b.createdAt,
            ) -
            P.date(
              order === "activity"
                ? stats[a.id]?.lastActivityAt || a.createdAt
                : a.createdAt,
            ),
      );
      posts.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
      fillList(kind, list, posts, kind === "home" ? "Be the first to post." : "No announcements yet.");
    }
  }
  P.ready(() => {
    P.watch(db.collection('forumPosts').where('pinned','==',true),rows=>{
      // Older pages are snapshots. Clear their pin when another admin unpins.
      const ids = new Set(rows.map(p => p.id));
      for (const previous of pinnedPosts) {
        if (ids.has(previous.id)) continue;
        const older = olderPosts.get(previous.id);
        if (older) olderPosts.set(previous.id, {...older, pinned:false});
        rankedPosts = rankedPosts.map(p => p.id === previous.id ? {...p, pinned:false} : p);
      }
      pinnedPosts = rows;
      mergePosts();
    });
    for(const tab of ["home","announcements"])P.watch(db.doc("roomReads/"+P.uid+"/rooms/feed-"+tab),value=>{feedSeen[tab]=Math.max(feedSeen[tab]||0,P.date(value?.readAt).getTime());feedBadges();});

    for (const kind of ["home", "announcements"]) {
      let r = P.root(kind);
      if (kind === "home") {
        r.replaceChildren();
        const layout = P.el("div", "p-home-layout"),
          center = P.el("div", "p-home-center"),
          rail = P.el("aside", "p-updates");
        rail.id = "p985-updates";
        rail.setAttribute("aria-label", "Brotherhood updates");
        layout.append(center, rail);
        r.append(layout);
        window.napHomeScroll(layout, center, rail);
        r = center;
      }
      r.classList.add("p-feed");
      r.replaceChildren(
        P.header(
          kind === "home" ? "Home" : "Announcements",
          kind === "home"
            ? "The brotherhood, in one place."
            : "Announcements from the brotherhood. Admins publish directly; other submissions are reviewed.",
        ),
      );
      const top = P.row();
      if (kind === "home") {
        const sortChoices=[['latest','Latest'],['activity','Recent activity'],['relevant','Relevant'],['top-today','Top today'],['top-week','Top this week'],['top-month','Top this month'],['top','Top all time']];
        const sortMenu=P.el('details','p-sort-picker'),sortLabel=P.el('summary','',new Map(sortChoices).get(sort)),sortOptions=P.el('div','p-sort-options');
        sortLabel.setAttribute('aria-label','Sort posts');sortMenu.append(sortLabel,sortOptions);
        sortChoices.forEach(([value,label])=>{const option=P.button(label,()=>{sort=value;loadRanked();sortLabel.textContent=label;sortMenu.open=false;for(const b of sortOptions.children)b.setAttribute('aria-pressed',String(b.dataset.sort===value));render();sortLabel.focus();},'p-sort-option');option.dataset.sort=value;option.setAttribute('aria-pressed',String(sort===value));sortOptions.append(option);});
        r.querySelector('.p-header').append(sortMenu);
        const modes=P.el('div','p-feed-switch');modes.setAttribute('role','group');modes.setAttribute('aria-label','Feed');
        [['all','All brothers'],['you','For you']].forEach(([value,label])=>{const b=P.button(label,()=>{feedMode=value;for(const tab of modes.children)tab.setAttribute('aria-pressed',String(tab.dataset.mode===value));render();},'p-feed-switch__tab');b.dataset.mode=value;b.setAttribute('aria-pressed',String(feedMode===value));modes.append(b);});r.append(modes);
        const strip=P.el('div','p-home-status');strip.id='p985-personal-status';strip.hidden=true;r.append(strip);
        r.append(composer("post"));
      } else {
        const holder = P.el("div");
        r.append(holder);
        P.issueArchive?.(holder);
        holder.append(composer("announcement"));
        const requests = P.el("div", "p-announcement-requests");
        r.append(requests);
        P.watch(db.collection("announcementRequests").where("authorUid", "==", P.uid), rows => {
          requests.replaceChildren();
          const pending = rows.filter(x => x.status !== "published");
          if (pending.length) requests.append(P.el("h3", "", "Your submissions"));
          pending.sort((a,b) => P.date(b.createdAt)-P.date(a.createdAt)).forEach(x => {
            const row = P.el("div", "p-card");
            row.append(P.el("strong", "", x.status === "pending" ? "Awaiting approval" : "Not approved"), P.el("p", "p-muted", x.body.slice(0,160)));
            requests.append(row);
          });
        }, requests);
      }
      lists[kind] = P.el("div");
      moreControls[kind] = P.button("Loading posts…", () => {
        if(feedLoading || !feedHasMore) return;
        loadOlder();
      }, "p-feed-more");
      r.append(lists[kind], moreControls[kind]);
      updateMore();
    }
    subscribe();
    const id = new URLSearchParams(location.search).get("post");
    if (id) P.openPost(id);
  });
  // Follow this brother's own RSVP for the next event, instead of asking the server on every update.
  function followNext(id){
    if(id===nextEventID)return;
    stopNext?.();stopNext=null;nextEventID=id;nextStatus=undefined;
    if(!id)return;
    const show=status=>{if(id!==nextEventID)return;nextStatus=status||'';personalStatus();};
    stopNext=db.doc('appEvents/'+id+'/attendees/'+P.uid).onSnapshot(s=>show(s.exists?s.data().status:''),()=>{P.event('attendance',id).then(own=>show(own.status)).catch(()=>{});});
    P.listeners.push(stopNext);
  }
  function personalStatus(){
    const strip=document.getElementById('p985-personal-status');if(!strip)return;
    const unread=(P.activity||[]).filter(i=>!i.read&&!P.blocks.has(i.actor)).length;
    strip.replaceChildren();strip.hidden=false;
    if(unread)strip.append(P.button(unread+' new update'+(unread===1?'':'s'),()=>document.getElementById('notificationBellBtn').click(),'p-home-status__link'));
    else strip.append(P.el('span','p-home-status__caught-up','You’re all caught up'));
    const next=(P.events||[]).filter(e=>e.status==='published'&&P.date(e.start)>new Date()).sort((a,b)=>P.date(a.start)-P.date(b.start))[0];
    followNext(next?.id||'');
    if(next){const b=P.button(next.title,()=>P.openEvent(next.id),'p-home-status__event');b.title=next.title;if(nextStatus!==undefined)b.replaceChildren(P.el('span','p-home-status__event-name',next.title),P.el('span','p-home-status__rsvp',RSVP[nextStatus]||'RSVP'));strip.append(b);}

  }
  document.addEventListener('p985:activity',personalStatus);
  document.addEventListener('p985:events',personalStatus);
  function updates() {
    const rail = document.getElementById("p985-updates");
    if (!rail) return;
    rail.replaceChildren();
    rail.append(P.searchButton());
    function card(title, tab) {
      const c = P.el("section", "p-updates-card");
      c.append(
        P.row(
          P.el("h2", "", title),
          P.button("View all", () => P.go(tab), "p-update-link"),
        ),
      );
      rail.append(c);
      return c;
    }
    const events = card("Coming up", "events");
    const next = (P.events || [])
      .filter(
        (e) =>
          e.status === "published" && P.date(e.end || e.start) >= new Date(),
      )
      .sort((a, b) => P.date(a.start) - P.date(b.start))
      .slice(0, 3);
    next.forEach((e) => {
      const item = P.button("", () => P.openEvent(e.id), "p-update-item");
      const date = P.el("div", "p-date-tile");
      date.append(
        P.el(
          "small",
          "",
          P.date(e.start).toLocaleDateString(undefined, { month: "short" }),
        ),
        P.el("strong", "", P.date(e.start).getDate()),
      );
      const info = P.el("div");
      info.append(
        P.el("strong", "", e.title),
        P.el(
          "small",
          "",
          e.locationTBD ? "Location to be announced" : e.location,
        ),
      );
      item.append(date, info);
      events.append(item);
    });
    if (!next.length)
      events.append(P.el("p", "p-muted", "No upcoming events yet."));
    const announcements = card("Announcements", "announcements");
    const latest = P.posts
      .filter((p) => p.kind === "announcement" && !P.blocks.has(p.authorUid))
      .slice(0, 3);
    latest.forEach((p) => {
      const item = P.button("", () => P.openPost(p.id), "p-update-item");
      const info = P.el("div");
      info.append(
        P.el(
          "small",
          "",
          P.name(P.person(p.authorUid)) +
            " · " +
            P.date(p.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            }),
        ),
        P.el(
          "strong",
          "",
          p.body.slice(0, 130) + (p.body.length > 130 ? "…" : ""),
        ),
      );
      item.append(info);
      announcements.append(item);
    });
    if (!latest.length)
      announcements.append(
        P.el("p", "p-muted", "National updates will appear here."),
      );
    const birthdays = card("Birthdays", "birthdays"),
      today = new Date();
    today.setHours(0, 0, 0, 0);
    const coming = P.brothers
      .filter((b) => b.birthday && !P.blocks.has(b.uid))
      .map((b) => {
        const parts = b.birthday.split("-").map(Number);
        if (parts.length !== 3) return null;
        let date = new Date(today.getFullYear(), parts[1] - 1, parts[2]);
        if (date < today)
          date = new Date(today.getFullYear() + 1, parts[1] - 1, parts[2]);
        return { b, date, days: Math.round((date - today) / 86400000) };
      })
      .filter((x) => x && x.days <= 30)
      .sort((a, b) => a.days - b.days)
      .slice(0, 4);
    coming.forEach(({ b, date, days }) => {
      const item = P.button("", () => P.profile(b.uid), "p-update-item"),
        info = P.el("div");
      info.append(
        P.el("strong", "", P.name(b)),
        P.el(
          "small",
          "",
          days === 0
            ? "Today 🎂"
            : date.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              }) +
                " · " +
                b.chapter,
        ),
      );
      item.append(P.avatar(b), info);
      birthdays.append(item);
    });
    if (!coming.length)
      birthdays.append(
        P.el("p", "p-muted", "No shared birthdays in the next 30 days."),
      );
    rail.append(
      P.el("p", "p-rail-footer", "985 · Nu Alpha Phi · Brothers for life"),
    );
  }
  document.addEventListener("p985:events", updates);
  document.addEventListener("p985:people", () => { renderLists(); updates(); });
  function newestFirst() { return db.collection("forumPosts").orderBy("createdAt", "desc"); }
  function oldest(rows) { return rows.reduce((last, p) => p.createdAt && (!last || P.date(p.createdAt) < P.date(last.createdAt)) ? p : last, null); }
  // The live first page. Posts pushed off its end by newer ones stay in the feed.
  function subscribe() {
    P.feedComplete = false;
    feedLoading = true; updateMore();
    let first = true;
    P.watch(newestFirst().limit(PAGE), rows => {
      if (first) { first = false; feedLoading = false; feedHasMore = rows.length >= PAGE; P.feedComplete = !feedHasMore; updateMore(); }
      const kept = new Set(rows.map(p => p.id)), end = rows.length >= PAGE ? oldest(rows) : null;
      for (const p of latestPosts) if (!kept.has(p.id)) {
        if (end && p.createdAt && P.date(p.createdAt) < P.date(end.createdAt)) olderPosts.set(p.id, p);
        else { olderPosts.delete(p.id); rankedPosts = rankedPosts.filter(x => x.id !== p.id); }
      }
      latestPosts = rows;
      mergePosts();
    });
  }
  // Each older page is fetched once and then only its changes are delivered.
  function loadOlder() {
    const from = cursor || oldest(latestPosts);
    if (!from) return;
    feedLoading = true; updateMore();
    let shown = [], first = true;
    P.watch(newestFirst().startAfter(from.createdAt).limit(PAGE), rows => {
      const kept = new Set(rows.map(p => p.id));
      shown.forEach(id => { if (!kept.has(id)) olderPosts.delete(id); });
      rows.forEach(p => olderPosts.set(p.id, p));
      shown = [...kept];
      if (first) { first = false; feedLoading = false; cursor = oldest(rows) || from; feedHasMore = rows.length >= PAGE; P.feedComplete = !feedHasMore; updateMore(); }
      mergePosts();
    });
  }
  // Ranked views need more than the first page, but never the whole history.
  async function loadRanked() {
    if (P.feedComplete || !(sort === "relevant" || sort.startsWith("top")) || rankedLoaded.has(sort)) return;
    const want = sort;
    rankedLoaded.add(want);
    try {
      let rows;
      const posts = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
      if (want === "top") {
        const top = await db.collection("postStatistics").orderBy("likeCount", "desc").limit(RANKED).get();
        const ids = top.docs.map(d => d.id), groups = [];
        top.docs.forEach(d => { stats[d.id] = { ...d.data(), id: d.id }; });
        for (let i = 0; i < ids.length; i += 30) groups.push(db.collection("forumPosts").where(firebase.firestore.FieldPath.documentId(), "in", ids.slice(i, i + 30)).get());
        rows = (await Promise.all(groups)).flatMap(posts);
      } else {
        let query = newestFirst();
        if (want !== "relevant") {
          const start = new Date(); start.setHours(0, 0, 0, 0);
          if (want === "top-week") start.setDate(start.getDate() - start.getDay());
          if (want === "top-month") start.setDate(1);
          query = query.where("createdAt", ">=", start);
        }
        rows = posts(await (want === "relevant" ? query.limit(RANKED) : query).get());
      }
      const known = new Set(rankedPosts.map(p => p.id));
      rankedPosts = [...rankedPosts, ...rows.filter(p => !known.has(p.id))];
      rows.forEach(p => wantStats(p.id));
      mergePosts();
    } catch (e) {
      rankedLoaded.delete(want);
      P.error(P.root("home"), e);
    }
  }
  document.addEventListener('click',e=>{document.querySelectorAll('.p-sort-picker[open]').forEach(d=>{if(!d.contains(e.target))d.open=false;});});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.p-sort-picker[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus();});});
  document.addEventListener("p985:blocks", render);
  P.ready(() => window.NAP_ROUTES.register("home", id => { if(id) P.openPost(id); }));
})();
