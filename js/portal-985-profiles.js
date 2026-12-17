(function () {
  "use strict";
  const P = P985;
  P.rosterProfile = function(b, data = P.rosterData) {
    if(!b)return b;
    const norm=v=>String(v||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
    const linked=data?.accountLinks?.[b.uid]?.rosterID;
    let record=linked?data.people.find(r=>r.id===linked):null;
    if(!linked && data){
      const full=norm([b.firstName,b.middleName,b.lastName].filter(Boolean).join(' '));
      const matches=data.people.filter(r=>full&&norm(r.fullName)===full&&norm(r.pledgeName)===norm(b.pledgeName)&&data.classes.some(c=>c.id===r.classID&&norm(c.chapter)===norm(b.chapter)));
      if(matches.length===1)record=matches[0];
    }
    const c=record&&data.classes.find(c=>c.id===record.classID);
    const crossing=c&&P.rosterClassCrossing?P.rosterClassCrossing(c,data.tree||[]):null;
    const label=c?.semesterCrossed&&c?.yearCrossed?[c.semesterCrossed,c.yearCrossed].join(' '):crossing?.label||'';
    const [term,year]=label.split(' ');
    return {...b,chapter:c?.chapter||'',pledgeClass:c?.pledgeClass||'',crossingTerm:term||'',semesterCrossed:term||'',crossingYear:year||'',yearCrossed:year||'',rosterID:record?.id,rosterLinked:!!c};
  };
  P.classLeadershipCard = function(b) {
    const data=P.rosterData,box=P.el('section','p-card p-class-profile-leadership');
    if(!data)return document.createDocumentFragment();
    const id=b.rosterOnly?b.id:(data.accountLinks?.[b.uid]?.rosterID||b.rosterID);
    const record=data.people.find(r=>r.id===id);if(!record)return document.createDocumentFragment();
    const own=data.classes.find(c=>c.id===record.classID);
    box.append(P.el('h3','','Pledge Class Leadership'));
    for(const [key,label,role] of [['pledgeMasterIDs','Pledge Masters','Pledge Master'],['pledgeWardenIDs','Pledge Wardens','Pledge Warden']]){
      const ids=own?.[key]||[];
      if(ids.length){const section=P.el('div','p-class-profile-role');section.append(P.el('h4','',label));
        const names=P.el('div','p-class-leadership-names');ids.forEach(personID=>{
          const r=data.people.find(p=>p.id===personID);if(!r)return;
          const account=Object.entries(data.accountLinks||{}).find(([,v])=>v.rosterID===personID)?.[0];
          names.append(P.button((r.pledgeName||'Brother')+' · '+r.fullName,()=>P.profile(account||'roster_'+r.id),'p-btn'));
        });section.append(names);box.append(section);
      }
      const served=data.classes.filter(c=>(c[key]||[]).includes(id));
      if(served.length){const section=P.el('div','p-class-profile-role');section.append(P.el('h4','','Served as '+role));
        served.forEach(c=>{const crossing=P.rosterClassCrossing(c,data.tree||[]).label;
          section.append(P.button(c.chapter+' · '+c.pledgeClass.replace(/ class$/i,'')+' Class'+(crossing?' · '+crossing:''),()=>P.openRosterClass(c.id),'p-btn'));
        });box.append(section);
      }
    }
    return box.children.length>1?box:document.createDocumentFragment();
  };
  P.profileStatus = function(b, data = P.rosterData) {
    const norm=v=>String(v||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
    const people=data?.people||[], classes=data?.classes||[];
    const linkedID=b.rosterOnly?b.id:data?.accountLinks?.[b.uid]?.rosterID;
    let record=linkedID?people.find(r=>r.id===linkedID):null;
    if(!linkedID){
      const name=norm(b.fullName||[b.firstName,b.middleName,b.lastName].filter(Boolean).join(' '));
      const matches=people.filter(r=>{const c=classes.find(c=>c.id===r.classID);return name && norm(b.pledgeName) && norm(b.chapter) && norm(r.fullName)===name && norm(r.pledgeName)===norm(b.pledgeName) && norm(c?.chapter)===norm(b.chapter);});
      if(matches.length===1)record=matches[0];
    }
    return {disaffiliated:record?.disaffiliated===true||b.disaffiliated===true,fallen:record?.fallen===true||b.fallen===true};
  };
  P.profileStatusBadges = function(b) {
    const status=P.profileStatus(b),box=P.el('div','p-profile-status');
    if(status.disaffiliated)box.append(P.el('span','p-profile-status-badge is-delettered','Delettered'));
    if(status.fallen)box.append(P.el('span','p-profile-status-badge is-rip','RIP · In Memoriam'));
    return box;
  };
  // Relationships come only from familyTree; profile text never supplies lineage.
  P.profileLineage = function (brother, data = P.rosterData) {
    if (!data) return {status:'loading', big:null, littles:[]};
    const tree = data.tree || [], account = data.accountLinks?.[brother.uid];
    const rosterID = brother.rosterOnly ? brother.id : account?.rosterID;
    const selected = data.links?.[rosterID]?.treeID;
    const norm = value => String(value || '').normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
    let node;
    if (selected) node = tree.find(t => t.id === selected);
    else if (rosterID) {
      // A verified roster identity takes precedence over account display names.
      const record = data.people?.find(r => r.id === rosterID);
      const cohort = record && data.classes?.find(c => c.id === record.classID);
      const classKey = v => norm(v).replace(/ class$/, '');
      const name = norm(record?.fullName), pledge = norm(record?.pledgeName);
      const chapter = norm(cohort?.chapter), group = classKey(cohort?.pledgeClass);
      if (name && pledge && chapter && group) {
        const matches = tree.filter(t => norm(t.name) === name && norm(t.pledgeName) === pledge &&
          norm(t.chapter) === chapter && classKey(t.pledgeClass) === group);
        if (matches.length === 1 && !Object.values(data.links || {}).some(l => l.treeID === matches[0].id))
          node = matches[0];
      }
    } else {
      // A complete, unique identity match can be displayed without merging records.
      const fullName = norm([brother.firstName, brother.middleName, brother.lastName].filter(Boolean).join(' '));
      const matches = tree.filter(t => fullName && norm(brother.pledgeName) && norm(brother.chapter) && norm(t.name) === fullName && norm(t.pledgeName) === norm(brother.pledgeName) && norm(t.chapter) === norm(brother.chapter));
      if (matches.length === 1) node = matches[0];
    }
    if (!node) return {status:'unmatched', big:null, littles:[]};
    return {status:'linked', node, big:tree.find(t => t.id === node.bigId) || null, littles:tree.filter(t => t.bigId === node.id)};
  };
  function lineageCard(b) {
    const family=P.profileLineage(b),box=P.el('section','p-card p-profile-lineage');
    const header=P.el('div','p-lineage-header');
    const heading=P.el('div');heading.append(P.el('h3','','Family Tree'),P.el('span','p-muted','Your brotherhood connections'));
    header.append(heading);
    if(family.status==='linked') header.append(P.button('View tree ↗',()=>window.napFocusFamilyMember(family.node.id),'p-lineage-link'));
    box.append(header);
    if(family.status!=='linked') {
      box.append(P.el('p','p-lineage-empty',family.status==='loading'?'Loading connections…':'No verified family tree match yet. An administrator can review the tree record.'));
      return box;
    }
    const grid=P.el('div','p-lineage-grid');
    const row=(label,nodes,empty)=>{
      const group=P.el('div','p-lineage-group');group.append(P.el('strong','p-lineage-label',label));
      if(!nodes.length)group.append(P.el('span','p-lineage-empty',empty));
      nodes.forEach(n=>{
        const button=P.button('',()=>window.napFocusFamilyMember(n.id),'p-lineage-person');
        const monogram=P.el('span','p-lineage-avatar',(n.pledgeName||n.name||'?').slice(0,2).toUpperCase());
        monogram.setAttribute('aria-hidden','true');
        const text=P.el('span','p-lineage-identity');text.append(P.el('strong','',n.pledgeName||n.name||'Brother'));
        if(n.name)text.append(P.el('small','',n.name));
        button.append(monogram,text,P.el('span','p-lineage-arrow','›'));group.append(button);
      });grid.append(group);
    };
    row('Big',family.big?[family.big]:[],family.node.bigId?'Record unavailable':'Not recorded');
    row(family.littles.length===1?'Little':'Littles',family.littles,'No littles yet');
    box.append(grid);
    return box;
  }
  P.profileLineageCard = lineageCard;
  let current;
  let profileTab = "about";
  const slogans = [
    "ALMIGHTY ALPHAS",
    "BROLIC BETAS",
    "GRIMACING GAMMAS",
    "DIESEL DELTAS",
    "ELECTRIFYING EPSILONS",
    "ZEALOUS ZETAS",
    "ETERNAL ETAS",
    "THUNDEROUS THETAS",
    "INVINCIBLE IOTAS",
    "KARNAGE KAPPAS",
  ];
  P.chapterSlogan = chapter => slogans[P.chapters.indexOf(chapter)] || "THE BROTHERHOOD";
  const schools = [
      "SUNY Albany",
      "CITY",
      "SUNY Stony Brook",
      "SUNY Buffalo",
      "New York University",
      "SUNY Binghamton",
      "Syracuse University",
      "Stevens Institute of Technology",
      "Rutgers University",
      "Boston University",
    ],
    founded = [
      "March 18, 1994",
      "1996",
      "1997",
      "1998",
      "2000",
      "2002",
      "2007",
      "2008",
      "2011",
      "June 6, 2026",
    ];
  let chapterGeneration = 0;
  P.chapter = (c) => {
    const i = P.chapters.indexOf(c);
    if (i < 0) return;
    const generation = ++chapterGeneration;
    const root = P.root("chapter");
    root.className = "p-feed p-profile-page p-chapter-page";
    root.replaceChildren();
    document.querySelectorAll("dialog.p-dialog[open]").forEach(d => d.close());
    const heading = P.el("header", "p-profile-heading");
    const back = P.button("←", () => P.go("directory"), "p-profile-back");
    back.setAttribute("aria-label", "Back to directory");
    const name = P.el("div");
    name.append(P.el("h1", "", c + " Chapter"), P.el("small", "", "Nu Alpha Phi"));
    heading.append(back, name);
    const cover = P.el("div", "p-profile-cover");
    cover.append(P.el("span", "p-profile-cover-label", "NU ALPHA PHI · EST. " + founded[i].slice(-4)), P.el("strong", "", slogans[i]));
    const intro = P.el("section", "p-profile-intro");
    const seal = P.el("div", "p-chapter-seal", ["Α", "Β", "Γ", "Δ", "Ε", "Ζ", "Η", "Θ", "Ι", "Κ"][i]);
    seal.setAttribute("aria-hidden", "true");
    intro.append(seal, P.el("h2", "p-profile-realname", c + " Chapter"), P.el("p", "p-profile-handle", "@" + c.toLowerCase()));
    const facts = P.el("div", "p-profile-summary");
    facts.append(P.el("span", "", schools[i]), P.el("span", "", "Founded " + founded[i]));
    const members = P.brothers.filter(b => b.chapter === c);
    const active = members.filter(b => b.membershipStanding === "active").length;
    const stats = P.el("div", "p-chapter-stats");
    [[active, "Active on portal"], [members.length, "Brothers on portal"]].forEach(([count, label]) => {
      const stat = P.el("div"); stat.append(P.el("strong", "", String(count)), P.el("span", "", label)); stats.append(stat);
    });
    intro.append(facts, stats);
    const tabs = P.el("div", "p-profile-tabs");
    tabs.setAttribute("role", "tablist");
    const content = P.el("section", "p-chapter-content");
    const memberList = P.el("div", "p-chapter-grid");
    const founderList = P.el("div", "p-chapter-grid");
    const card = (pledgeName, realName, brother, subtitle) => {
      const row = brother ? P.button("", () => P.profile(brother.uid), "p-chapter-person") : P.el("div", "p-chapter-person");
      row.append(P.avatar(brother || {pledgeName, firstName:realName}));
      const identity = P.el("div");
      identity.append(P.el("strong", "", pledgeName || realName), P.el("span", "", realName || ""));
      if (subtitle) identity.append(P.el("small", "", subtitle));
      row.append(identity);
      return row;
    };
    members.sort((a,b) => P.name(a).localeCompare(P.name(b))).forEach(b => memberList.append(card(b.pledgeName, [b.firstName,b.lastName].filter(Boolean).join(" "), b, (b.pledgeClass ? b.pledgeClass + " Class · " : "") + (b.membershipStanding === "active" ? "Active" : b.membershipStanding === "alumni" ? "Alumni" : "Untagged"))));
    if (!members.length) memberList.append(P.empty("No brothers from this chapter have joined the portal yet."));
    founderList.append(P.empty("Loading the founding class…"));
    ["Brothers", "Founding class"].forEach((label,index) => {
      const button = P.button(label, () => {
        [...tabs.children].forEach((b,j) => {b.classList.toggle("is-selected", j === index); b.setAttribute("aria-selected", String(j === index));});
        content.replaceChildren(index ? founderList : memberList);
      }, "p-profile-tab" + (index === 0 ? " is-selected" : ""));
      button.setAttribute("role", "tab"); button.setAttribute("aria-selected", String(index === 0));
      tabs.append(button);
    });
    content.append(memberList);
    root.append(heading, cover, intro, tabs, content);
    window.napSetTab("chapter", "directory");
    P.run(founderList, async () => {
      const classes = await db.collection("masterRosterClasses").where("chapter", "==", c).get();
      const cls = classes.docs.find(d => (d.data().pledgeClass || "").trim().toLowerCase() === "alpha");
      const rows = cls ? await db.collection("masterRoster").where("classID", "==", cls.id).get() : null;
      if (generation !== chapterGeneration) return;
      founderList.replaceChildren();
      (rows?.docs || []).forEach(d => {
        const r = d.data();
        const matches = members.filter(b => (b.pledgeName || "").trim().toLowerCase() === (r.pledgeName || "").trim().toLowerCase());
        founderList.append(card(r.pledgeName, r.fullName, matches.length === 1 ? matches[0] : null, "Alpha Class · " + (c === "Alpha" ? "Founding Father" : "Founder")));
      });
      if (!founderList.childElementCount) founderList.append(P.empty("The founding class has not been added to the master roster yet."));
    });
  };
  function age(value) {
    if (!value) return "";
    const d = new Date(value + "T12:00:00"),
      now = new Date();
    if (!Number.isFinite(d.getTime())) return "";
    return (
      now.getFullYear() -
      d.getFullYear() -
      (now.getMonth() < d.getMonth() ||
      (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())
        ? 1
        : 0)
    );
  }
  function titles(b) {
    const a = [];
    if (b.uid === "vfC9YS7AqvY3Hyr0pfGYg38GVzs1") a.push("App Developer");
    if ((b.pledgeClass || "").toLowerCase() === "alpha")
      a.push(b.chapter === "Alpha" ? "Founding Father" : "Founder");
    const leadership = Array.isArray(b.leadershipTitles)
      ? b.leadershipTitles
      : [];
    a.push(...leadership.filter((x) => x !== "Admin" && x !== "App Developer"));
    const alphabet =
      "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega".split(
        " ",
      );
    const rank = (v) =>
      String(v || "")
        .toLowerCase()
        .replace(/ class$/, "")
        .split(" ")
        .reduce((n, w) => n * 24 + alphabet.indexOf(w) + 1, 0);
    const chapterClasses=(P.rosterData?.classes||[]).filter(c=>c.chapter===b.chapter).sort((a,b)=>rank(b.pledgeClass)-rank(a.pledgeClass));
    const diff = chapterClasses.length && b.pledgeClass ? rank(chapterClasses[0].pledgeClass) - rank(b.pledgeClass) : -1;
    if (diff === 0) a.push("NEO");
    else if (diff === 1) a.push("GEO");
    if (["active","alumni"].includes(b.membershipStanding)) a.push(b.membershipStanding === "active" ? "Active" : b.membershipStanding === "alumni" ? "Alumni" : "Untagged");
    const priority = (t) => t === "App Developer" ? 0 : t === "Founding Father" ? 1 : t === "Founder" ? 2 : /National/.test(t) ? (/Intern/.test(t) ? 4 : 3) : t === "NEO" ? 7 : t === "GEO" ? 8 : /^(Active|Alumni)$/.test(t) ? 9 : 5;
    return [...new Set(a)].sort((a, b) => priority(a) - priority(b));
  }
  P.profile = async (uid, options = {}) => {
    document
      .querySelectorAll("dialog.p-dialog[open]")
      .forEach((d) => d.close());
    current = uid;
    profileTab = "about";
    const b=P.person(uid)||(uid===P.uid?P.me:P.rosterPerson?.(uid));
    const slug=P.profileSlug?.(b?.pledgeName);
    if(!options.fromRoute || uid===P.uid)await window.napSetTab(uid===P.uid?'myprofile':'profile',undefined,{replace:!!options.fromRoute,...(uid!==P.uid&&slug?{profilePath:'/portal/profile/'+slug}:{})});
    render();
  };
  window.napOpenProfileModal = (uid) => P.profile(uid);
  const contactCache=new Map();
  document.addEventListener("p985:privacy",()=>{contactCache.clear();render();});
  function render() {
    if (!current) return;
    if(current.startsWith("roster_")){P.renderRosterProfile(current,P.root("profile"));return;}
    const b =
        P.rosterProfile(P.person(current) ||
        (current === P.uid ? { uid: P.uid, ...P.me } : null)),
      root = P.root(current === P.uid ? "myprofile" : "profile");
    if(b){
      if(contactCache.has(current))Object.assign(b,{phone:'',currentLocation:'',location:''},contactCache.get(current));
      else {const target=current;contactCache.set(target,{});P.call('profileContacts',{uid:target}).then(v=>{contactCache.set(target,v);if(current===target)render();}).catch(()=>{});}
    }
    root.replaceChildren();
    if (!b) {
      root.append(P.empty("This profile is unavailable."));
      return;
    }
    root.classList.add("p-feed", "p-profile-page");
    const top = P.el("header", "p-profile-heading");
    const back = P.button("←", () => P.go("directory"), "p-profile-back");
    back.setAttribute("aria-label", "Back to directory");
    const heading = P.el("div");
    heading.append(P.el("h1", "", P.name(b)), P.el("small", "", (b.chapter || "Nu Alpha Phi") + " Chapter"));
    top.append(back, heading);
    const cover = P.el("div", "p-profile-cover");
    cover.append(P.el("span", "p-profile-cover-label", "NU ALPHA PHI · " + (b.chapter || "Brotherhood").toUpperCase()), P.el("strong", "", slogans[P.chapters.indexOf(b.chapter)] || "THE BROTHERHOOD"));
    const intro = P.el("section", "p-profile-intro");
    const actions = P.el("div", "p-profile-actions");
    const avatar = P.button("", () => {
      if (b.avatarPath || b.photoDataUrl) P.expand(b.avatarPath || b.photoDataUrl);
    }, "p-avatar-button p-profile-avatar");
    avatar.setAttribute("aria-label", "View profile photo");
    avatar.append(P.avatar(b));
    actions.append(avatar);
    const controls = P.el("div", "p-row");
    actions.append(controls);
    const realName = [b.firstName, b.middleName, b.lastName].filter(Boolean).join(" ") || b.fullName || P.name(b);
    const identity = P.row(P.el("h2", "p-profile-realname", realName));
    const handle = P.row(P.el("span", "p-profile-handle", "@" + (b.pledgeName || P.name(b))));
    if (b.isAdmin) {
      const shield = P.button("", () => P.dialog("Administrator", P.el("p", "", "This brother is an administrator of 985.")), "p-profile-shield");
      shield.append(P.icon("shield"));
      shield.setAttribute("aria-label", "Administrator information");
      handle.append(shield);
    }
    intro.append(actions, identity, handle, P.profileStatusBadges(b));
    root.append(top, cover, intro);
    const chips = P.el("div", "p-profile-titles");
    titles(b).forEach((t) =>
      chips.append(
        P.button(
          t,
          () =>
            P.dialog(
              t,
              P.el(
                "p",
                "",
                t === "App Developer"
                  ? "Only the great VIRO holds this title. He designed and built 985 for the brotherhood."
                  : t === "Founder"
                    ? "A member of the chapter’s founding Alpha class."
                    : t === "Founding Father"
                      ? "A founding member of Nu Alpha Phi: Alpha Chapter, Alpha Class."
                      : t === "NEO"
                        ? "A member of the most recent class to cross in this chapter."
                        : t === "GEO"
                          ? "A member of the second-most-recent class to cross in this chapter."
                          : t === "Active"
                            ? "Designated active by chapter leadership."
                            : t === "Alumni"
                              ? "A brother who is not currently on the active roster."
                              : "Appointed through the organization’s leadership roster.",
              ),
            ),
          "p-profile-title " + (/Founder|Founding Father|Developer/.test(t) ? "p-title-distinguished" : /National/.test(t) ? "p-title-leadership" : ""),
        ),
      ),
    );
    intro.append(chips);
    if (b.bio) intro.append(P.text(b.bio));
    const summary = P.el("div", "p-profile-summary");
    if (b.chapter) summary.append(P.button(b.chapter + " Chapter", () => P.chapter(b.chapter), "p-profile-chapter"));
    if (b.school) summary.append(P.el("span", "", b.school));
    if(!b.rosterLinked)summary.append(P.el("span", "p-muted", "Roster link pending"));
    const crossed = [b.crossingTerm || b.semesterCrossed, b.crossingYear || b.yearCrossed].filter(Boolean).join(" ");
    if (crossed) summary.append(P.el("span", "", "Crossed " + crossed));
    intro.append(summary);
    const dl = P.el("dl", "p-info");
    const fields = [
      ["Chapter", b.chapter],
      ["Class", b.pledgeClass],
      ["Pledge number", b.pledgeNumber],
      [
        "Crossed",
        [b.crossingTerm || b.semesterCrossed, b.crossingYear || b.yearCrossed]
          .filter(Boolean)
          .join(" "),
      ],
      ["Birthday", b.birthday],
      ["Age", age(b.birthday)],
      ["Phone", window.napPhone.format(b.phone)],
      ["Email", b.email],
      ["School", b.school],
      ["Major", b.major],
      ["Education", b.educationStatus],
      ["Graduation", b.graduationYear],
      ["Job", b.job || b.occupation],
      ["Hometown", b.hometown],
      ["Current Location", b.currentLocation || b.location],
    ];
    fields.forEach(([label, value]) => {
      if (value) {
        const v = P.el("div");
        v.append(P.el("dt", "", label), P.el("dd", "", String(value)));
        dl.append(v);
      }
    });
    const links = P.el("div", "p-profile-socials");
    for (const [key, host, prefix] of [
      ["instagram", "instagram.com", ""],
      ["facebook", "facebook.com", ""],
      ["linkedin", "linkedin.com", "in/"],
      ["twitter", "x.com", ""],
    ]) {
      const raw =
        b[key + "ProfileURL"] || b[key] || b[key === "twitter" ? "x" : ""];
      if (!raw) continue;
      try {
        const u = new URL(
          raw.startsWith("http")
            ? raw
            : "https://" + host + "/" + prefix + raw.replace(/^@/, ""),
        );
        if (
          u.protocol !== "https:" ||
          ![
            host,
            "www." + host, "m." + host, "mobile." + host,
            ...(key === "twitter" ? ["twitter.com", "www.twitter.com", "m.twitter.com", "mobile.twitter.com"] : []),
          ].includes(u.hostname)
        )
          continue;
        const labels = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", twitter: "X / Twitter" };
        const a = P.el("a", "p-profile-social");
        const mark = P.el("span", "p-social-mark", {instagram: "◎", facebook: "f", linkedin: "in", twitter: "𝕏"}[key]);
        mark.setAttribute("aria-hidden", "true");
        a.append(mark, P.el("span", "", labels[key]));
        a.setAttribute("aria-label", "Open " + labels[key] + " profile (new tab)");
        a.href = u.href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        links.append(a);
      } catch {}
    }
    intro.append(links);
    P.appendDiscordSocial?.(links,b.uid);
    if (b.uid === P.uid || P.me.isAdmin)
      controls.append(P.button("Edit profile", () => edit(b)));
    if (b.uid !== P.uid)
      controls.append(
        P.row(
          P.button("Message", () => P.newConversation([b.uid])),
          P.button(P.blocks.has(b.uid) ? "Unblock" : "Block", () =>
            P.run(root, async () => {
              const ref = db.doc("blocks/" + P.uid + "/members/" + b.uid);
              if (P.blocks.has(b.uid)) await ref.delete();
              else if (
                await window.napConfirm(
                  "Hide this brother’s posts and direct messages? Group messages remain visible, without notifications.",
                  { title: "Block brother", confirmLabel: "Block" },
                )
              )
                await ref.set({ createdAt: P.stamp() });
              render();
            }),
          ),
        ),
      );
    const tabs = P.el("div", "p-profile-tabs");
    tabs.setAttribute("role", "tablist");
    ["about", "brotherhood", "posts"].forEach((tab) => {
      const button = P.button(tab === "posts" ? "Posts" : tab === "brotherhood" ? "Brotherhood" : "About", () => { profileTab = tab; render(); }, "p-profile-tab" + (profileTab === tab ? " is-selected" : ""));
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(profileTab === tab));
      tabs.append(button);
    });
    root.append(tabs);
    if (profileTab === "about") root.append(dl, P.classLeadershipCard(b), lineageCard(b));
    else if(profileTab==='brotherhood'){
      const data=P.rosterData||{classes:[],people:[],tree:[],links:{}},norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
      const suggested=data.people.filter(r=>{const c=data.classes.find(c=>c.id===r.classID);return c?.chapter===b.chapter && ((b.pledgeName&&norm(r.pledgeName)===norm(b.pledgeName))||norm(r.fullName)===norm([b.firstName,b.lastName].filter(Boolean).join(' ')));});
      const verified=data.accountLinks?.[b.uid],matches=verified?data.people.filter(r=>r.id===verified.rosterID):[];
      const box=P.el('section','p-brotherhood-layout');root.append(box);
      const admin=P.el('details','p-brotherhood-admin');admin.append(P.el('summary','','Manage roster link'));
      const membership=P.el('section','p-card p-membership-card');box.append(membership);
      if(verified&&P.me.isAdmin)admin.append(P.button('Remove verified link',()=>P.run(box,async()=>{if(!await P.confirm('Remove this account’s verified roster link? The account and roster entry will remain.'))return;await P.call('portalAction',{action:'unlinkProfile',uid:b.uid,expectedRosterID:verified.rosterID});P.toast('Profile link removed',()=>P.call('portalAction',{action:'linkProfile',uid:b.uid,rosterID:verified.rosterID}));})));
      if(!verified&&P.me.isAdmin){
        const candidates=suggested.length?suggested:data.people,choice=P.select('Verify roster identity',[['','Choose a roster entry'],...candidates.map(r=>[r.id,(r.fullName||'')+' · '+r.pledgeName+' · '+(data.classes.find(c=>c.id===r.classID)?.chapter||'')])]);
        admin.append(choice.wrap,P.button('Confirm account link',()=>P.run(box,()=>{if(!choice.input.value)throw Error('Choose a roster entry first.');return P.call('portalAction',{action:'linkProfile',uid:b.uid,rosterID:choice.input.value});})));
      }
      membership.append(P.el('h2','','Chapter & class'),P.button(b.chapter+' Chapter',()=>P.chapter(b.chapter),'p-btn p-chapter-link'));
      if(matches.length!==1){membership.append(P.el('p','p-muted','Class details will appear once your roster entry is verified.'));if(P.me.isAdmin)admin.append(P.button('Review roster',()=>P.go('roster')));}
      else {
        const r=matches[0],c=data.classes.find(c=>c.id===r.classID);
        membership.append(P.el('h3','',c?.pledgeClass+' Class'),(()=>{const names=P.el('div','p-class-members');data.people.filter(p=>p.classID===r.classID).forEach(p=>names.append(P.el('span','',p.pledgeName||p.fullName)));return names;})());

      }
      box.append(P.classLeadershipCard(b),lineageCard(b));
      const leadership=P.el('section','p-card p-leadership-card');leadership.append(P.el('h2','','Leadership'));
      const titles=P.el('div','p-leadership-titles');(b.leadershipTitles||[]).forEach(title=>titles.append(P.el('span','p-chip',title)));
      if(!titles.childNodes.length)titles.append(P.el('span','p-muted','No current appointments'));leadership.append(titles);box.append(leadership);
      if(P.me.isAdmin)box.append(admin);
      const history=P.el('div');leadership.append(history);db.collection('leadershipHistory/'+b.uid+'/entries').orderBy('createdAt','desc').limit(50).get().then(s=>{if(!history.isConnected)return;s.docs.forEach(d=>{const h=d.data();history.append(P.el('p','p-muted',P.when(h.createdAt)+' · '+((h.titles||[]).join(', ')||'Appointment ended')));});}).catch(e=>P.error(history,e));
    }
    else {
      const posts = P.posts.filter((p) => p.authorUid === b.uid && !P.blocks.has(b.uid));
      root.append(...posts.map((p) => P.postCard(p)));
      if (!posts.length) root.append(P.empty("No recent posts."));
    }
  }

  P.editOwnProfile=()=>edit(P.rosterProfile(P.person(P.uid)||{uid:P.uid,...P.me}));
  async function edit(b) {
    try{b={...b,...await P.call('profileContacts',{uid:b.uid,editing:true})};}catch(e){P.toast('Could not load profile details. Please try again.');return;}
    const form = P.el("form"),
      fields = {};
    const keys = [
      "bio",
      "birthday",
      "phone",
      "hometown",
      "currentLocation",
      "school",
      "major",
      "educationStatus",
      "graduationYear",
      "job",
      "instagram",
      "facebook",
      "linkedin",
      "twitter",
    ];
    if (P.me.isAdmin)
      keys.unshift(
        "firstName",
        "middleName",
        "lastName",
        "pledgeName",
        "pledgeNumber",
      );
    form.append(P.el("p", "p-muted", "Chapter, pledge class, and crossing date come from the master roster. Big and little relationships come from the family tree."));
    const roster=P.rosterData;
    const ownRecord=roster?.people.find(r=>r.id===(roster.accountLinks?.[b.uid]?.rosterID||b.rosterID));
    const ownClass=roster?.classes.find(c=>c.id===ownRecord?.classID);
    if(b.uid===P.uid && ownClass && (!(ownClass.pledgeMasterIDs||[]).length || !(ownClass.pledgeWardenIDs||[]).length)) form.append(P.classRequestForm(ownClass,true));
    keys.forEach((k) => {
      const labels = { phone: "Phone Number", job: "Occupation", educationStatus: "Education Status", linkedin: "LinkedIn", twitter: "X / Twitter" };
      const value = k === "job" ? (b.job || b.occupation || "") : k === "currentLocation" ? (b.currentLocation || b.location || "") : b[k + "ProfileURL"] || b[k];
      const f = P.field(
        labels[k] || k.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()),
        k === "birthday" ? "date" : k === "bio" ? "textarea" : k === "phone" ? "tel" : "text",
        k === "phone" ? window.napPhone.format(value) : value,
      );
      fields[k] = f.input;
      form.append(f.wrap);
    });
    const photo = P.field("Profile Photo", "file"),
      status = P.el("p");
    photo.input.accept = "image/*";
    photo.wrap.hidden = b.uid !== P.uid;
    form.classList.add("profile-editor");
    photo.wrap.hidden = true;
    const body = P.el("div", "profile-editor__body");
    while (form.firstChild) body.append(form.firstChild);
    const picture = P.el("section", "profile-editor__photo");
    const photoButton = P.button("", () => photo.input.click(), "profile-editor__avatar");
    photoButton.setAttribute("aria-label", "Change profile picture");
    photoButton.append(P.avatar(b));
    const photoActions = P.el("div");
    photoActions.append(P.el("strong", "", "Profile Picture"), P.el("p", "", "Choose a photo, then adjust the crop."));
    const removePhoto = P.button("Remove photo", () => {
      pendingPhoto = null; removedPhoto = true; crop.hidden = true;
      photoButton.replaceChildren(P.avatar({...b, avatarPath: "", photoDataUrl: ""}));
    });
    photoActions.append(P.button("Change photo", () => photo.input.click()), removePhoto);
    picture.append(photoButton, photoActions);
    picture.hidden = b.uid !== P.uid;
    const crop = P.el("div", "profile-editor__crop"); crop.hidden = true;
    const canvas = P.el("canvas"); canvas.width = canvas.height = 480;
    canvas.tabIndex = 0; canvas.setAttribute("aria-label", "Drag to position photo. Arrow keys move the crop.");
    const zoom = P.field("Zoom", "range", 1); zoom.input.min = 1; zoom.input.max = 4; zoom.input.step = 0.01;
    let bitmap = null, pendingPhoto = null, removedPhoto = false, offsetX = 0, offsetY = 0, drag = null;
    function drawCrop() {
      if (!bitmap) return;
      const scale = Math.max(480 / bitmap.width, 480 / bitmap.height) * Number(zoom.input.value);
      const w = bitmap.width * scale, h = bitmap.height * scale;
      offsetX = Math.max(-(w-480)/2, Math.min((w-480)/2, offsetX));
      offsetY = Math.max(-(h-480)/2, Math.min((h-480)/2, offsetY));
      canvas.getContext("2d").drawImage(bitmap, (480-w)/2+offsetX, (480-h)/2+offsetY, w, h);
    }
    zoom.input.oninput = drawCrop;
    canvas.onpointerdown = e => { drag = {x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY}; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (!drag) return; const scale = 480/canvas.getBoundingClientRect().width; offsetX=drag.ox+(e.clientX-drag.x)*scale; offsetY=drag.oy+(e.clientY-drag.y)*scale; drawCrop(); };
    canvas.onpointerup = canvas.onpointercancel = () => { drag=null; };
    canvas.onkeydown = e => { const moves={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}; if(moves[e.key]){e.preventDefault();offsetX+=moves[e.key][0];offsetY+=moves[e.key][1];drawCrop();} };
    crop.append(canvas, P.el("p", "", "Drag to reposition · Use the slider to zoom"), zoom.wrap);
    photo.input.onchange = () => P.run(form, async () => {
      const file=photo.input.files[0]; if(!file) return;
      if(!file.type.startsWith("image/") || file.size>20*1024*1024) throw Error("Choose an image under 20 MB.");
      const next=await createImageBitmap(file); bitmap?.close(); bitmap=next;
      pendingPhoto=file; removedPhoto=false; offsetX=offsetY=0; zoom.input.value=1;
      crop.hidden=false; drawCrop();
      photoButton.replaceChildren(P.el("span", "", "Adjust below"));
      photo.input.value="";
    });
    body.prepend(picture, crop); body.append(photo.wrap);
    form.append(body);
    const initial = JSON.stringify(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])));
    const dirty = () => pendingPhoto || removedPhoto || initial !== JSON.stringify(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])));
    let saving = false, allowClose = false;

    const save = P.button(
      "Save profile",
      () =>
        P.run(footer, async () => {
          save.disabled = true; saving = true; body.inert = true;
          try {
            const data = Object.fromEntries(
              Object.entries(fields).map(([k, v]) => [k, v.value.trim()]),
            );
            if (data.phone) {
              data.phone = window.napPhone.canonical(data.phone, "+1");
              if (!data.phone) throw Error("Enter a valid phone number, including the country code for numbers outside the US or Canada.");
            }
            // Keep the older directory and settings views consistent with this editor.
            data.occupation = data.job;
            if (data.pledgeNumber && !/^\d{1,2}$/.test(data.pledgeNumber))
              throw Error("Pledge number must have one or two digits.");
            for (const [key, hosts] of [
              ["instagram", ["instagram.com"]],
              ["facebook", ["facebook.com"]],
              ["linkedin", ["linkedin.com"]],
              ["twitter", ["x.com", "twitter.com"]],
            ]) {
              if (!data[key]) continue;
              if (data[key].includes("://")) {
                const u = new URL(data[key]);
                if (
                  u.protocol !== "https:" ||
                  !hosts.includes(u.hostname.replace(/^www\./, ""))
                )
                  throw Error("Use a valid " + key + " profile link.");
              } else if (!/^[\w.@-]+$/.test(data[key]))
                throw Error("Enter a username or a full " + key + " link.");
            }
            for (const key of [
              "instagram",
              "facebook",
              "linkedin",
              "twitter",
            ]) {
              const raw = data[key];
              data[key + "ProfileURL"] = raw
                ? raw.startsWith("http")
                  ? raw
                  : "https://" +
                    (key === "twitter" ? "x.com" : key + ".com") +
                    "/" +
                    (key === "linkedin" ? "in/" : "") +
                    raw.replace(/^@/, "")
                : "";
              delete data[key];
            }
            if (removedPhoto) { data.avatarPath = ""; data.photoDataUrl = ""; }
            if (pendingPhoto) {
              const cropped = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .9));
              if (!cropped) throw Error("Could not prepare your photo. Please try again.");
              data.avatarPath = await P.upload(
                cropped,
                "profilePhotos/" + b.uid + "/" + crypto.randomUUID() + ".jpg",
                status,
              );
              data.photoDataUrl = "";
            }
            const contacts={phone:data.phone||'',currentLocation:data.currentLocation||''};
            delete data.phone;delete data.currentLocation;
            await P.call('updateProfileContacts',{uid:b.uid,fields:contacts});
            contactCache.delete(b.uid);if(b.uid===P.uid)P.ownContacts=contacts;
            await db.doc("users/" + b.uid).update(data);
            allowClose = true;
            dialog.close();
          } finally {
            save.disabled = false; saving = false; body.inert = false;
          }
        }),
      "p-btn primary",
    );
    const footer = P.el("div", "profile-editor__footer");
    status.setAttribute("role", "status");
    const discard = P.button("Don’t Save", async () => {
      if(saving) return;
      const confirmed = !dirty() || (window.napConfirm
        ? await window.napConfirm("Discard your profile changes? Nothing you edited will be saved.", {title:"Discard Changes?",confirmLabel:"Yes, Discard"})
        : window.confirm("Discard your profile changes?"));
      if(confirmed) { allowClose=true; dialog.close(); }
    });
    footer.append(status, discard, save); form.append(footer);
    form.onsubmit = e => { e.preventDefault(); save.click(); };
    const dialog = P.dialog("Edit Profile", form);
    dialog.classList.add("profile-editor-dialog");
    const close = dialog.close.bind(dialog);
    dialog.close = () => {
      if(!allowClose && (dirty() || saving)) {
        status.textContent = saving ? "Saving your profile…" : "Save your changes or choose Don’t Save.";
        save.classList.remove("shake"); void save.offsetWidth; save.classList.add("shake");
        return;
      }
      close();
    };
    dialog.addEventListener("cancel", e => { e.preventDefault(); dialog.close(); });
    const beforeUnload = e => { if(dirty() && !allowClose) { e.preventDefault(); e.returnValue=""; } };
    window.addEventListener("beforeunload", beforeUnload);
    const previousGuard = window.napBeforeTabChange;
    const guard = tab => { if(dirty() || saving) { dialog.close(); return false; } return previousGuard ? previousGuard(tab) : true; };
    window.napBeforeTabChange = guard;
    dialog.cleanup = () => {
      bitmap?.close(); window.removeEventListener("beforeunload", beforeUnload);
      if(window.napBeforeTabChange === guard) window.napBeforeTabChange = previousGuard;
    };

  }
  document.addEventListener("nap:tab-changed", (e) => {
    if (e.detail.tab === "myprofile") {
      current = P.uid;
      render();
    }
  });
  document.addEventListener("p985:people", render);
  document.addEventListener("p985:posts", render);
  document.addEventListener("p985:roster", render);
  P.ready(() => {
    if (window.napCurrentTab === "myprofile") {
      current = P.uid;
      render();
    }
  });
})();
