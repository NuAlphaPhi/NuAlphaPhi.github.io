(function () {
  "use strict";
  const P = P985;
  document.addEventListener("p985:roster",()=>{ if(["Roster discrepancies","Statistics","Leadership","Newly Crossed","Class leadership requests","Alumni advisors"].includes(section) && P.me.isAdmin) render(); });
  document.addEventListener("p985:platform-usage",()=>{if(section==="Statistics"&&P.me.isAdmin)render();});
  let accounts = [], sessions = [], presenceError = false;
  let reports = [];
  let announcementRequests = [];
  let apps = [],
    audit = [],
    slots = {},
    owner = "",
    section = "Applications",
    offs = [];
  let selectedChapter = "All chapters", rosterSearch = "", standingFilter="all";
  const seats = [
    ["national-president", "National President"],
    ["national-vicePresident", "National Vice President"],
    ["national-secretary", "National Secretary"],
    ["national-treasurer", "National Treasurer"],
    ["national-brandDirector", "National Brand Director"],
    ["national-eventCoordinator", "National Event Coordinator"],
    ["national-brotherhood", "National Brotherhood"],
    ["national-webmaster", "National Webmaster"],
  ];
  function group(content, title, description) {
    const area = P.el("section", "p-admin-group");
    const header = P.el("div", "p-admin-section-heading");
    header.append(P.el("h2", "", title), P.el("p", "p-muted", description));
    const grid = P.el("div", "p-admin-grid");
    area.append(header, grid); content.append(area); return grid;
  }
  function seatCard(slot, label, chapter) {
    const c = P.el("div", "p-admin-seat");
    c.append(P.el("h3", "", label));
    const incumbent = slots[slot];
    c.append(incumbent ? P.author(incumbent) : P.el("p", "p-admin-vacant", "Not assigned"));
    const can = !slot.startsWith("national-") || P.uid === owner;
    if (can) {
      const actions = P.row(P.button(incumbent ? "Change" : "Assign brother", () =>
        choose(label, uid => P.call("manageLeadership", {action:"assign", slot, uid, expectedUid:incumbent || ""}), b => !chapter || b.chapter === chapter, true), "p-btn"));
      if (incumbent) actions.append(P.button("Remove", () => P.run(c, () => P.call("manageLeadership", {action:"assign", slot, uid:"", expectedUid:incumbent})), "p-btn p-admin-remove"));
      c.append(actions);
    } else c.append(P.el("small", "p-muted", "Only the account owner can change this position because it grants admin access."));
    return c;
  }
  P.ready(() => window.NAP_ROUTES.register("admin", id => {
    section = window.NAP_ROUTES.sections.find(s => window.NAP_ROUTES.slug(s) === id) || "Applications";
    render();
  }));
  let applicationTab = null, approvalSearch = "";
  P.reviewApplications = () => {
    applicationTab = null;
    approvalSearch = "";
    section = "Applications";
    window.napSetTab("admin", "admin", window.NAP_ROUTES.options("admin","applications"));
    render();
  };
  let stopSessions;
  function render() {
    const viewingStats = P.me.isAdmin && window.napCurrentTab === "admin" && section === "Statistics";
    if (!viewingStats && stopSessions) {
      stopSessions(); stopSessions = null; sessions = [];
    } else if (viewingStats && !stopSessions) {
      stopSessions = db.collection("portalSessions").where("lastSeenAt",">",new Date(Date.now()-120000)).onSnapshot(snapshot=>{
        sessions=snapshot.docs.map(d=>d.data()); presenceError=false; render();
      },()=>{sessions=[];presenceError=true;render();});
      P.loadPlatformUsage();
    }
    document.getElementById("adminNavBtn").hidden = !P.me.isAdmin;
    if (window.napCurrentTab !== "admin") return;
    if (P.me.isAdmin &&
        ["Roster discrepancies","Statistics","Leadership","Newly Crossed","Class leadership requests","Alumni advisors"].includes(section)) P.ensureRoster?.();
    // Keep open pickers, search and in-flight requests alive across unrelated snapshots.
    const pendingCounts={'Applications':apps.filter(a=>['pending','hold'].includes(a.status)).length,'Content reports':reports.filter(r=>r.status==='open').length,'Events':(P.events||[]).filter(e=>e.status==='pending').length,'Announcements':announcementRequests.filter(r=>r.status==='pending').length};
    const active = P.root("admin")?.querySelector(".p-admin-content");
    if (P.me.isAdmin && active?.dataset.adminUid === P.uid &&
        active.getAttribute("aria-label") === section && ["Roster links","Discord Links"].includes(section)) {
      P.root("admin").querySelectorAll(".p-admin-nav-item").forEach(button=>{
        const count=pendingCounts[button.firstChild.textContent];
        if(count===undefined)return;
        button.querySelector(".p-admin-nav-count")?.remove();
        if(count)button.append(P.el("span","p-admin-nav-count",count));
      });
      return;
    }
    const root = P.root("admin");
    root.classList.add("p-admin-page");
    root.replaceChildren(
      P.header(
        "Administration",
        "Membership, leadership, and the brotherhood’s shared spaces.",
      ),
    );
    const president = Object.keys(slots).some(
      (k) => k.startsWith("president-") && slots[k] === P.uid,
    );
    if (!P.me.isAdmin) {
      root.append(P.empty("Administrator access is required."));
      return;
    }
    const tabs = P.el("nav", "p-admin-nav"),
      options = P.me.isAdmin
        ? [
            "Applications",
            "Class leadership requests",
            "Accounts",
            "Roster links",
            "Content reports",
            "Events",
            "Announcements",
            "Leadership",
            "Pledging",
            "Actives & alumni",
            "Alumni advisors",
            "Admins",
            "Activity",
            "Statistics",
            "Roster discrepancies",
            "Newly Crossed",
          ]
        : ["Actives & alumni"];
    if(P.uid==='vfC9YS7AqvY3Hyr0pfGYg38GVzs1')options.push('Discord Links');
    if (!options.includes(section)) section = options[0];
    window.NAP_ROUTES.adminSection = window.NAP_ROUTES.slug(section);

    tabs.setAttribute('aria-label','Administration sections');
    for(const [label,sections] of [['Review',['Class leadership requests','Applications','Content reports','Events','Announcements']],['People',['Discord Links','Accounts','Roster links','Leadership','Pledging','Actives & alumni','Alumni advisors','Admins']],['Records',['Newly Crossed','Statistics','Roster discrepancies','Activity']]]){
      const available=sections.filter(t=>options.includes(t));if(!available.length)continue;
      const group=P.el('div','p-admin-nav-group');group.append(P.el('h2','',label));
      available.forEach(t=>{const button=P.button('',()=>{section=t;render();window.napSetTab("admin", "admin", window.NAP_ROUTES.options("admin",window.NAP_ROUTES.slug(t)));},'p-admin-nav-item');button.append(P.el('span','',t));if(pendingCounts[t])button.append(P.el('span','p-admin-nav-count',pendingCounts[t]));if(section===t)button.setAttribute('aria-current','page');group.append(button);});tabs.append(group);
    }
    const header=root.firstElementChild,headingText=P.el('div');headingText.append(...Array.from(header.childNodes));header.append(headingText);
    const layout=P.el('div','p-admin-layout');layout.append(tabs);root.append(layout);
    if(P.me.isAdmin)header.append(P.button('Preview as member',()=>{sessionStorage.setItem('nap-member-preview:'+P.uid,'1');window.location.assign('/portal-home');},'p-member-preview-entry'));
    if(P.me.isAdmin)header.append(P.button('Permission preview',()=>choose('Choose a brother to inspect',async uid=>{
      const snap=await db.doc('socialAccess/'+uid).get(),grant=snap.data()||{},box=P.el('div'),person=P.person(uid);
      box.append(P.el('h3','',P.name(person)),P.el('p','p-muted','Current circle access is based on the server membership record. Administrator access does not automatically include every private circle.'));
      const roles=P.select('Preview role',['','president','pledgeMaster','pledgeWarden','nationalBoard','nationalIntern','alumniAdvisor'],grant.role||''),list=P.el('div');
      const draw=()=>{list.replaceChildren(...P985Policy.channels({...grant,role:roles.input.value,roles:roles.input.value===grant.role?grant.roles:[]}).map(r=>P.el('p','',r.title)));};
      roles.input.onchange=draw;box.append(roles.wrap,list,P.el('small','p-muted','Preview only. To change access, use the leadership or membership controls.'));draw();P.dialog('Permission preview',box);
    }),'p-admin-header-action'));

    const content = P.el("section", "p-admin-content");content.dataset.adminUid=P.uid;content.setAttribute('aria-label',section);layout.append(content);
    const title=P.el('header','p-admin-content-heading');title.append(P.el('h2','',section));
    if(pendingCounts[section])title.append(P.el('span','p-admin-nav-count',pendingCounts[section]+' to review'));
    content.append(title);
    if(section==='Discord Links'&&P.uid==='vfC9YS7AqvY3Hyr0pfGYg38GVzs1')P.renderDiscordLinks(content);
    if (section === "Roster links") P.renderRosterAccounts(content);
    if (section === "Newly Crossed") P.renderNewlyCrossed(content);
    if (section === "Statistics") P.renderAdminStatistics(content,accounts,sessions,presenceError);
    if (section === "Roster discrepancies") {
      if(P.renderRosterDiscrepancies) P.renderRosterDiscrepancies(content);
      else content.append(P.empty("Loading roster records…"));
    }
    if (section === "Class leadership requests") P.renderClassRequests(content);
    if (section === "Accounts") {
      const search = P.field("Search accounts", "search"), list = P.el("div", "p-admin-account-list");
      content.append(P.el("p", "p-muted", "Deactivation immediately blocks portal access. Reactivation restores sign-in. Deletion permanently removes the account and its associated personal data."), search.wrap, list);
      function draw() {
        list.replaceChildren();
        const query=search.input.value.trim().toLowerCase();
        const rows=accounts.filter(b=>[b.firstName,b.lastName,b.pledgeName,b.email,b.chapter].join(" ").toLowerCase().includes(query));
        rows.sort((a,b)=>(a.pledgeName||a.firstName||"").localeCompare(b.pledgeName||b.firstName||""));
        rows.forEach(b=>{
          const uid=b.id, card=P.el("div", "p-card"), name=[b.firstName,b.lastName].filter(Boolean).join(" ")||b.pledgeName||"Brother";
          card.append(P.el("h3", "", name+(b.pledgeName?" · "+b.pledgeName:"")),P.el("p", "p-muted", [b.email,b.chapter].filter(Boolean).join(" · ")),P.el("strong", "", b.deletionRequestedAt?"Deleting…":b.disabled?"Deactivated":"Active"));
          if(uid===owner||uid===P.uid||b.isAdmin&&P.uid!==owner)card.append(P.el("p", "p-muted", uid===owner?"Protected owner account":uid===P.uid?"Your account":"Only the owner can manage this administrator."));
          else if(!b.deletionRequestedAt){
            const actions=P.row();
            actions.append(P.button(b.disabled?"Reactivate":"Deactivate",()=>accountAction(b,b.disabled?"reactivate":"deactivate"),"p-btn"),P.button("Delete account",()=>accountAction(b,"delete"),"p-btn p-admin-remove"));card.append(actions);
          }
          list.append(card);
        });
        if(!rows.length)list.append(P.empty("No matching accounts."));
      }
      search.input.oninput=draw;draw();
    }
    if (section === "Applications") {
      const pending = apps.filter((a) =>
        ["pending", "hold"].includes(a.status),
      );
      const approved = apps.filter(a => a.status === "approved")
        .sort((a,b) => (b.reviewedAt?.toMillis?.() || 0) - (a.reviewedAt?.toMillis?.() || 0));
      const history = applicationTab ?? (!pending.length && approved.length > 0);
      const filters = P.row();
      for (const [value,label,count] of [[false,"Pending",pending.length],[true,"Approved",approved.length]]) {
        const button = P.button(label+" ("+count+")", () => { applicationTab=value; render(); }, history===value?"p-btn primary":"p-btn");
        button.setAttribute("aria-pressed",String(history===value));
        filters.append(button);
      }
      content.append(filters);
      if (history) {
        const field=P.field("Search by name, chapter or class","search",approvalSearch), list=P.el("div");
        content.append(field.wrap,list);
        const reviewers = new Map(accounts.map(user => {
          const fullName = [user.firstName,user.middleName,user.lastName].filter(Boolean).join(" ");
          return [user.id, [user.pledgeName,fullName].filter(Boolean).join(" · ")];
        }));
        function drawApprovals(){
          list.replaceChildren();
          const query=approvalSearch.trim().toLowerCase();
          for(const a of approved){
            const name=[a.firstName,a.middleName,a.lastName].filter(Boolean).join(" ");
            const details=[a.pledgeName,a.chapter,a.pledgeClass].filter(Boolean).join(" · ");
            if(!(name+" "+details).toLowerCase().includes(query))continue;
            const card=P.el("article","p-card"), date=a.reviewedAt?.toDate?.();
            const reviewer = reviewers.get(a.reviewedBy);
            const approval = reviewer ? "✓ Approved by "+reviewer : "✓ Approved · Reviewer unavailable";
            card.append(P.el("h3","",name||a.pledgeName||"Brother"),P.el("p","p-muted",details),
              P.el("small","",approval+(date?" · "+date.toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"")));
            list.append(card);
          }
          if(!list.childElementCount)list.append(P.empty(query?"No matching applications.":"No approved applications yet."));
        }
        field.input.oninput=()=>{approvalSearch=field.input.value;drawApprovals();};
        drawApprovals();
        return;
      }
      if(pending.length)content.append(P.el("p","p-muted","Review membership requests and welcome new brothers."));
      pending.forEach((a) => {
        const c = P.el("div", "p-card");
        c.append(
          P.el("h2", "", [a.firstName, a.lastName].filter(Boolean).join(" ")),
          P.el(
            "p",
            "",
            a.pledgeName +
              " · " +
              a.chapter +
              " · " +
              a.pledgeClass +
              " · #" +
              a.pledgeNumber,
          ),
          P.el(
            "p",
            "p-muted",
            [a.email, a.phone, a.birthday ? 'Date of birth: '+a.birthday : '', a.status].filter(Boolean).join(" · "),
          ),
        );
        if(a.eventRSVP)c.append(P.el("p","p-muted","Pending event RSVP: "+a.eventRSVP.title+" · "+a.eventRSVP.status+(a.eventRSVP.guests?.length?" · +"+a.eventRSVP.guests.length+" guests":"")+". Approval will confirm the response or waitlist the party if full."));
        const note = P.field(
          "Review note / information needed",
          "textarea",
          a.reviewNote,
        );
        c.append(note.wrap);
        const buttons = P.row();
        for (const [decision, label] of [
          ["approved", "Approve"],
          ["declined", "Deny"],
          ["hold", "Hold"],
        ])
          buttons.append(
            P.button(
              label,
              () =>
                P.run(c, async () => {
                  await P.call("reviewMembership", {
                    uid: a.id,
                    decision,
                    note: note.input.value,
                  });
                }),
              decision === "approved" ? "p-btn primary" : "p-btn",
            ),
          );
        c.append(buttons);
        content.append(c);
      });
      if (!pending.length)
        {const empty=P.el('div','p-admin-empty');empty.append(P.el('span','p-admin-empty-icon','✓'),P.el('h3','','You’re all caught up'),P.el('p','','New membership applications will appear here for review.'));content.append(empty);}
    }
    if (section === "Events") {
      content.append(
        P.button("Create event", () => P.editEvent(), "p-btn primary"),
      );
      const rows = P.events.filter((e) => e.status === "pending");
      content.append(P.el("h2", "", "Pending review"));
      rows.forEach((e) =>
        content.append(P.button(e.title, () => P.openEvent(e.id))),
      );
      if (!rows.length)
        content.append(P.empty("No events waiting for approval."));
      content.append(P.button("Manage all events", () => P.go("events")));
    }
    if (section === "Content reports") {
      content.append(P.el("h2","","Content reports"),P.el("p","p-muted","Review reported content promptly. Remove content that violates community standards or dismiss the report."));
      const pending = reports.filter(r => r.status === "open");
      if (!pending.length) content.append(P.empty("No reports awaiting review."));
      pending.forEach(r => {
        const card = P.el("article","p-card");
        card.append(P.el("h3","",r.reason),P.el("p","",r.body),P.el("p","p-muted",r.details));
        if (r.photoPath) card.append(P.image(r.photoPath));
        for (const [action,label] of [["remove","Remove content"],["dismiss","Dismiss report"]]) card.append(P.button(label, () => P.run(card, () => P.call("reviewContentReport",{id:r.id,action})),action === "remove" ? "p-btn danger":"p-btn"));
        content.append(card);
      });
    }
    if (section === "Announcements") {
      content.append(P.el("h2", "", "Announcement requests"), P.el("p", "p-muted", "Approved announcements appear in Home and Announcements, with the original brother as the author."));
      const pending = announcementRequests.filter(r => r.status === "pending");
      if (!pending.length) content.append(P.empty("No announcements waiting for approval."));
      pending.forEach(item => {
        const card = P.el("article", "p-card");
        card.append(P.author(item.authorUid, item.authorName), P.el("small", "p-muted", item.chapter + " · " + P.when(item.createdAt)), P.text(item.body,item));
        if (item.photoPath) card.append(P.image(item.photoPath));
        const actions = P.row();
        [["approve", "Approve & publish"], ["decline", "Decline"]].forEach(([action,label]) => {
          const button = P.button(label, () => P.run(card, async () => {
            [...actions.querySelectorAll("button")].forEach(b => b.disabled = true);
            try { await P.call("announcementAction", {action,id:item.id}); }
            finally { [...actions.querySelectorAll("button")].forEach(b => b.disabled = false); }
          }), action === "approve" ? "p-btn primary" : "p-btn");
          actions.append(button);
        });
        card.append(actions); content.append(card);
      });
    }
    if (section === "Leadership") {
      const multiple=(title,prefix)=>{
        const members=Object.entries(slots).filter(([key,uid])=>key.startsWith(prefix)&&uid);
        const grid=group(content,title,'');
        grid.className='p-team-list';
        const heading=grid.previousElementSibling;
        heading.classList.add('p-team-heading');
        heading.querySelector('p').remove();
        heading.firstChild.append(P.el('span','p-team-count',String(members.length)));
        const add=P.button('+ Add member',()=>choose(title,uid=>P.call("manageLeadership",{action:"assign",slot:prefix+uid,uid,expectedUid:slots[prefix+uid]||""}),()=>true,true),'p-btn primary');
        add.setAttribute('aria-label','Add member to '+title);
        heading.append(add);
        for(const [key,uid] of members){
          const roster=uid.startsWith('roster_');
          const person=(roster?P.rosterPerson(uid):P.person(uid))||{};
          const name=P.name(person),row=P.el('div','p-team-row');
          const profile=P.button('',()=>P.profile(uid),'p-team-profile');
          const text=P.el('span','p-team-info');
          text.append(P.el('strong','',name),P.el('small','p-muted',[person.chapter,person.pledgeClass].filter(Boolean).join(' · ')));
          profile.append(P.avatar(person),text);
          if(roster)profile.append(P.el('span','p-team-badge','Roster only'));
          const remove=P.button('Remove',()=>P.run(row,()=>P.call("manageLeadership",{action:"assign",slot:key,uid:"",expectedUid:uid})),'p-team-remove');
          remove.setAttribute('aria-label','Remove '+name+' from '+title);
          row.append(profile,remove);grid.append(row);
        }
        if(!members.length)grid.append(P.el('p','p-muted','No members assigned yet.'));
      };
      multiple("Board of Directors","director-");
      const national=group(content,"National Board","Assign national officers.");
      seats.forEach(([slot,label])=>national.append(seatCard(slot,label)));
      multiple("National Interns","intern-");
      group(content,"Chapter Advisors","Advisors may come from any chapter. Multiple advisors can serve each chapter.");
      P.chapters.forEach(chapter=>multiple(chapter+" Advisors","chapterAdvisor-"+chapter+"-"));
      const presidents=group(content,"Chapter Presidents","One president for each chapter.");
      P.chapters.forEach(chapter=>presidents.append(seatCard("president-"+chapter,chapter+" Chapter President",chapter)));
    }
    if (section === "Pledging") {
      group(content, "National pledge warden", "One warden oversees pledging across the organization.").append(seatCard("warden", "National Pledge Warden"));
      P.chapters.forEach(chapter => {
        const grid = group(content, chapter + " Chapter", "Two pledge master positions.");
        [1,2].forEach(n => grid.append(seatCard("master-" + chapter + "-" + n, "Pledge Master " + n, chapter)));
      });
    }
    if (section === "Alumni advisors") {
      for (const [prefix, label] of [
        ...(section === "Leadership" ? [["intern-", "National Interns"]] : [["advisor-", "Alumni Advisors"]]),
      ]) {
        const c = P.el("div", "p-card");
        c.append(
          P.el("h3", "", label),
          P.button("Add", () =>
            choose(
              label,
              async (uid) =>
                P.call("manageLeadership", {
                  action: "assign",
                  slot: prefix + uid,
                  uid,
                  expectedUid: slots[prefix + uid] || "",
                }),
              prefix === "advisor-"
                ? (b) => b.membershipStanding !== "active"
                : () => true,
              true,
            ),
          ),
        );
        Object.entries(slots)
          .filter(([s]) => s.startsWith(prefix))
          .forEach(([s, uid]) =>
            c.append(
              P.row(
                P.author(uid),
                P.button("Remove", () =>
                  P.run(c, () =>
                    P.call("manageLeadership", {
                      action: "assign",
                      slot: s,
                      uid: "",
                      expectedUid: uid,
                    }),
                  ),
                ),
              ),
            ),
          );
        content.append(c);
      }
    }
    if (section === "Actives & alumni") {
      const chapter=P.select('Chapter',['All chapters',...P.chapters],selectedChapter),filter=P.select('Show',[['all','All statuses'],['','Untagged'],['active','Active'],['alumni','Alumni']],standingFilter),search=P.field('Search brothers','search',rosterSearch),summary=P.el('p','p-muted'),list=P.el('div','p-admin-roster');
      content.append(P.el('p','p-muted','Only admins assign membership status. Untagged brothers have no Active or Alumni badge. Changes sync with the app and channel access.'),P.row(chapter.wrap,filter.wrap),search.wrap,summary,list);
      if(P.uid===owner)content.append(P.button('Reset all statuses to untagged',()=>P.run(content,async()=>{if(await window.napConfirm('Reset every account to untagged? This reset runs once and preserves leadership roles and account access.',{title:'Reset membership status',confirmLabel:'Reset to untagged'})){const result=await P.call('resetMembershipStanding',{});P.toast(result.alreadyCompleted?'The reset has already been completed.':result.reset+' accounts reset to untagged.');}}),'p-btn'));
      function draw(){const members=P.brothers.filter(b=>selectedChapter==='All chapters'||b.chapter===selectedChapter);summary.textContent=members.filter(b=>b.membershipStanding==='active').length+' active · '+members.filter(b=>b.membershipStanding==='alumni').length+' alumni · '+members.filter(b=>!['active','alumni'].includes(b.membershipStanding)).length+' untagged';list.replaceChildren();
      members.filter(b=>(standingFilter==='all'||(b.membershipStanding||'')===standingFilter)&&[P.name(b),b.firstName,b.lastName,b.chapter].join(' ').toLowerCase().includes(rosterSearch.toLowerCase())).sort((a,b)=>P.name(a).localeCompare(P.name(b))).forEach(b=>{const row=P.el('div','p-admin-roster-row'),info=P.el('div'),choice=P.select('Status',[['','Untagged'],['active','Active'],['alumni','Alumni']],b.membershipStanding||'');info.append(P.author(b.uid),P.el('small','p-muted',[b.firstName,b.lastName,b.chapter].filter(Boolean).join(' · ')));choice.input.onchange=()=>{const previous=b.membershipStanding||'',next=choice.input.value;choice.input.disabled=true;P.run(row,async()=>{try{await P.call('manageLeadership',{action:'standing',uid:b.uid,standing:next});b.membershipStanding=next;draw();}catch(e){choice.input.value=previous;throw e;}finally{choice.input.disabled=false;}});};row.append(info,choice.wrap);list.append(row);});if(!list.childElementCount)list.append(P.empty('No matching brothers.'));}
      chapter.input.onchange=()=>{selectedChapter=chapter.input.value;draw();};filter.input.onchange=()=>{standingFilter=filter.input.value;draw();};search.input.oninput=()=>{rosterSearch=search.input.value;draw();};draw();
    }
    if (section === "Admins") {
      content.append(
        P.el(
          "p",
          "p-muted",
          P.uid === owner
            ? "Only you can grant or remove administrator access."
            : "Only the account owner can grant or remove administrator access.",
        ),
      );
      P.brothers
        .filter((b) => b.isAdmin)
        .forEach((b) => {
          const row = P.row(P.author(b.uid), P.el("small", "", b.chapter));
          row.classList.add("p-card");
          if (P.uid === owner && b.uid !== owner)
            row.append(
              P.button("Remove access", () =>
                P.run(content, async () => {
                  if (
                    await window.napConfirm(
                      "Remove administrator access from " + P.name(b) + "?",
                      { title: "Remove admin access", confirmLabel: "Remove" },
                    )
                  )
                    await P.call("manageLeadership", {
                      action: "admin",
                      uid: b.uid,
                      enabled: false,
                    });
                }),
              ),
            );
          content.append(row);
        });
      if (P.uid === owner)
        content.append(
          P.button(
            "Add admin",
            () =>
              choose("Give admin access", (uid) =>
                P.call("manageLeadership", {
                  action: "admin",
                  uid,
                  enabled: true,
                }),
              ),
            "p-btn primary",
          ),
        );
    }
    if (section === "Activity") {
      P.renderActivity(content,audit);
      if(audit.length>=100)content.append(P.button('Load older activity',()=>P.run(content,async()=>{
        const last=await db.doc('leadershipAudit/'+audit[audit.length-1].id).get();
        const next=await db.collection('leadershipAudit').orderBy('createdAt','desc').startAfter(last).limit(100).get();
        const known=new Set(audit.map(a=>a.id));next.docs.forEach(d=>{if(!known.has(d.id))audit.push({...d.data(),id:d.id});});
        if(next.empty){content.append(P.empty('You have reached the beginning of the activity log.'));return;}
        render();
      })));

    }
  }
  function accountAction(b, action) {
    const name=[b.firstName,b.lastName].filter(Boolean).join(" ")||b.pledgeName||"this brother";
    const box=P.el("div"), destructive=action==="delete";
    box.append(P.el("p", "", destructive?"Permanently delete "+name+"? Their account and associated personal data will be removed. This cannot be undone.":action==="deactivate"?"Deactivate "+name+"? Their access will be blocked and their connected portal session will sign out.":"Restore sign-in for "+name+"? They will need to log in again."));
    let confirmation;
    if(destructive){confirmation=P.field("Type DELETE to confirm", "text");box.append(confirmation.wrap);}
    const button=P.button(destructive?"Permanently delete":action==="deactivate"?"Deactivate account":"Reactivate account",()=>P.run(box,async()=>{
      if(destructive&&confirmation.input.value!=="DELETE")throw new Error("Type DELETE to confirm.");
      button.disabled=true;
      try{await P.call("adminAccountAction",{uid:b.id,action,confirmation:confirmation?.input.value||""});dialog.close();}finally{button.disabled=false;}
    }),"p-btn"+(destructive?" p-admin-remove":""));
    box.append(button);
    const dialog=P.dialog(destructive?"Delete account":action==="deactivate"?"Deactivate account":"Reactivate account",box);
  }
  function choose(title, save, filter = () => true, includeRoster = false) {
    const box = P.el("div"),
      search = P.field("Search brothers", "search"),
      list = P.el("div", "p-suggestions");
    box.append(search.wrap, list);
    function draw() {
      list.replaceChildren();
      (includeRoster ? P.roleCandidates() : P.brothers)
        .filter(
          (b) =>
            filter(b) &&
            (P.name(b) + " " + b.firstName + " " + b.lastName + " " + b.chapter)
              .toLowerCase()
              .includes(search.input.value.toLowerCase()),
        )
        .slice(0, 50)
        .forEach((b) => {
          const choice = P.button("", async () => {
            if (box.getAttribute("aria-busy") === "true") return;
            box.setAttribute("aria-busy", "true");
            list.querySelectorAll("button").forEach(button => button.disabled = true);
            action.textContent = "Saving…";action.classList.add("p-working");
            try {
              box.querySelector(".p-error")?.remove();
              await save(b.uid);
              d.close();
            } catch (error) {
              P.error(box, error);
              action.textContent = "Select →";action.classList.remove("p-working");
            } finally {
              box.removeAttribute("aria-busy");
              list.querySelectorAll("button").forEach(button => button.disabled = false);
            }
          }, "p-choice p-role-choice");
          const details = P.el("span");
          details.append(P.el("strong", "", P.name(b)),
            P.el("small", "p-muted", b.chapter + (b.rosterOnly ? " · No portal account" : "")));
          const action = P.el("span", "p-role-choice-action", "Select →");
          choice.append(details, action);
          list.append(choice);
        });
    }
    search.input.oninput = draw;
    draw();
    const d = P.dialog(title, box);
  }
  P.reviewReports = () => {section = "Content reports"; render(); P.go("admin");};
  P.reviewAnnouncements = () => {section = "Announcements"; render(); P.go("admin");};
  let subscribed = false;
  function setup() {
    const needed = !!P.me.isAdmin && window.napCurrentTab === "admin";
    if (needed === subscribed) { render(); return; }
    subscribed = needed;
    offs.forEach((f) => f());
    offs = [];
    if (needed) {
      offs.push(
        P.watch(db.collection("users"), rows => {accounts = rows; render();}, P.root("admin")),
        P.watch(db.collection("contentReports"), rows => {reports = rows; render();}, P.root("admin")),
        P.watch(db.collection("announcementRequests"), rows => {announcementRequests = rows; render();}, P.root("admin")),
        P.watch(
          db.collection("membershipApplications"),
          (r) => {
            apps = r;
            render();
          },
          P.root("admin"),
        ),
        P.watch(
          db
            .collection("leadershipAudit")
            .orderBy("createdAt", "desc")
            .limit(100),
          (r) => {
            audit = r;
            render();
          },
          P.root("admin"),
        ),
      );
    } else {
      accounts = []; sessions = []; P.platformUsage=null;
      reports = [];
      announcementRequests = [];
      apps = [];
      audit = [];
    }
    render();
  }
  P.ready(() => {
    P.listeners.push(()=>stopSessions?.());
    const clock=setInterval(()=>{if(P.me.isAdmin&&section==="Statistics")render();},30000);P.listeners.push(()=>clearInterval(clock));
    P.watch(
      db.doc("organization/leadership"),
      (d) => {
        slots = d?.slots || {};
        render();
      },
      P.root("admin"),
    );
    P.watch(
      db.doc("organization/adminAuthority"),
      (d) => {
        owner = d?.ownerUid || "";
        render();
      },
      P.root("admin"),
    );
    setup();
  });
  document.addEventListener("nap:tab-changed", () => { if (P.uid) setup(); });
  document.addEventListener("p985:access", () => {
    if (P.uid) setup();
  });
  document.addEventListener("p985:people", () => {
    if (P.uid) render();
  });
  document.addEventListener("p985:events", () => {
    if (P.uid) render();
  });
})();
