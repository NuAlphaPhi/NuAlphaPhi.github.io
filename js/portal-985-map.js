(function () {
  "use strict";
  const P = P985;
  let map,
    layer,
    rows = [],
    filter = "", chapterFilter = "all", statusFilter = "all";
  P.ready(() => {
    const root = P.root("globe");
    root.replaceChildren(
      P.header(
        "Where brothers are",
        "Approximate areas shared in 985. Locations disappear after seven days.",
      ),
    );
    const search = P.field("Find a brother or city", "search"),
      canvas = P.el("div", "p-map"),
      list = P.el("div", "p-map-people");
    search.input.placeholder = "Search a brother or city";
    const layout = P.el("div", "p-map-layout"),
      side = P.el("aside", "p-map-sidebar"),
      count = P.el("p", "p-map-count");
    canvas.id = "p985-world-map";
    canvas.setAttribute("aria-label", "Map of approximate brother locations");
    const chapters=['Alpha','Beta','Gamma','Delta','Epsilon','Zeta','Eta','Theta','Iota','Kappa'];
    const chapter=P.select('Chapter',[['all','All chapters'],...chapters], 'all');
    const status=P.select('Status',[['all','All brothers'],['active','Actives'],['alumni','Alumni']], 'all');
    chapter.input.onchange=()=>{chapterFilter=chapter.input.value;draw();};
    status.input.onchange=()=>{statusFilter=status.input.value;draw();};
    side.append(search.wrap,chapter.wrap,status.wrap,count,list);
    const privacy=P.el('details','p-card'),privacyTitle=P.el('summary','','My location privacy');privacy.append(privacyTitle);
    const enabled=P.field('Share my approximate area','checkbox');enabled.input.checked=false;
    const audience=P.select('Share with',[['all','All brothers'],['active','Active brothers only'],['alumni','Alumni only']],'all');
    const hideSearch=P.field('Hide from specific brothers','search'),hiddenList=P.el('div'),privacyMessage=P.el('p','p-muted');
    hiddenList.style.maxHeight='280px';hiddenList.style.overflowY='auto';
    let hiddenUIDs=new Set(),privacyReady=false;
    function drawHidden(){hiddenList.replaceChildren();const q=hideSearch.input.value.trim().toLowerCase();
      for(const b of P.brothers.filter(b=>b.uid!==P.uid&&[P.name(b),b.firstName,b.lastName,b.chapter].join(' ').toLowerCase().includes(q))){
        const label=P.el('label','p-row'),check=P.el('input');check.type='checkbox';check.checked=hiddenUIDs.has(b.uid);check.onchange=()=>{check.checked?hiddenUIDs.add(b.uid):hiddenUIDs.delete(b.uid);};
        label.append(check,P.el('span','',P.name(b)+' · '+[b.firstName,b.lastName].filter(Boolean).join(' ')+' · '+(b.chapter||'')));hiddenList.append(label);
      }
    }
    hideSearch.input.oninput=drawHidden;
    const savePrivacy=P.button('Save location privacy',async()=>{if(!privacyReady)return;savePrivacy.disabled=true;privacyMessage.textContent='Saving…';try{
      await P.call('locationSharingSettings',{action:'save',enabled:enabled.input.checked,audience:audience.input.value,hiddenUIDs:[...hiddenUIDs]});
      rows=[];draw();privacyMessage.textContent='Location privacy saved.';document.dispatchEvent(new Event('p985:privacy'));
    }catch(e){privacyMessage.textContent=e.message;}finally{savePrivacy.disabled=false;}});savePrivacy.disabled=true;
    privacy.append(enabled.wrap,P.el('p','p-muted','Off by default. Turn sharing on here, then open 985 with location permission to update your approximate city or neighborhood—not your precise location. Your approximate area refreshes each time you open or return to the app; never in the background. Turning it off removes your saved area.'),audience.wrap,hideSearch.wrap,hiddenList,P.el('p','p-muted','Blocked brothers cannot see your area, and you cannot see theirs. Existing profile privacy restrictions also apply.'),savePrivacy,privacyMessage);
    root.append(privacy);
    privacy.addEventListener('toggle', () => {
      if (!privacy.open || privacyReady) return;
      P.call('locationSharingSettings',{action:'read'}).then(d=>{enabled.input.checked=d.enabled===true;audience.input.value=d.audience||'all';hiddenUIDs=new Set(d.hiddenUIDs||[]);privacyReady=true;savePrivacy.disabled=false;drawHidden();}).catch(e=>{privacyMessage.textContent=e.message;});
    });
    document.addEventListener('p985:people',drawHidden);
    layout.append(canvas, side);
    root.append(
      layout,
      P.el(
        "p",
        "p-map-privacy",
        "Approximate areas only · Shared voluntarily · Updated in the 985 app · Expires after 7 days",
      ),
    );
    const controls = P.row(
      P.button("World view", () => {
        ensure();
        map?.setView([20, 0], 1);
      }),
      P.button("Fit brothers", () => {
        ensure();
        const points = rows
          .filter(matches)
          .map((r) => [r.latitudeCell / 50, r.longitudeCell / 50]);
        if (points.length)
          map.fitBounds(points, { padding: [45, 45], maxZoom: 10 });
      }),
    );
    controls.classList.add("p-map-controls");
    canvas.append(controls);
    function matches(r){const b=P.person(r.id);return P985Policy.freshArea(r)&&!P.blocks.has(r.id)&&(chapterFilter==='all'||b?.chapter===chapterFilter)&&(statusFilter==='all'||b?.membershipStanding===statusFilter)&&[r.label,P.name(b),b?.firstName,b?.lastName].join(' ').toLowerCase().includes(filter.toLowerCase());}
    function draw() {
      list.replaceChildren();
      layer?.clearLayers();
      const fresh = rows.filter(matches);
      const groups = new Map();
      for (const r of fresh) {
        const k = r.latitudeCell + "," + r.longitudeCell;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      }
      count.textContent =
        fresh.length +
        (fresh.length === 1 ? " brother" : " brothers") +
        " · " +
        groups.size +
        (groups.size === 1 ? " area" : " areas");
      for (const group of groups.values()) {
        const r = group[0],
          card = P.el("div", "p-map-area");
        card.append(P.el("h3", "", r.label));
        group.forEach((b) =>
          card.append(
            P.author(b.id),
            P.el("small", "", "Updated " + P.when(b.updatedAt)),
          ),
        );
        card.append(
          P.button("Show area", () => {
            ensure();
            map.setView([r.latitudeCell / 50, r.longitudeCell / 50], 11);
          }),
        );
        list.append(card);
        if (layer) {
          const popup = P.el("div", "p985");
          popup.append(P.el("strong", "", r.label));
          group.forEach((b) =>
            popup.append(
              P.button(P.name(P.person(b.id)), () => P.profile(b.id)),
            ),
          );
          L.circleMarker([r.latitudeCell / 50, r.longitudeCell / 50], {
            radius: Math.min(18, 7 + group.length * 2),
            color: "#fff",
            weight: 2,
            fillColor: "#a92251",
            fillOpacity: 0.95,
          })
            .bindPopup(popup)
            .addTo(layer);
        }
      }
      if (!fresh.length)
        list.append(P.empty("No recently shared locations match."));
    }
    function ensure() {
      if (map) return;
      if (!window.L) {
        P.error(
          root,
          Error(
            "The map could not load. You can still browse shared areas below.",
          ),
        );
        return;
      }
      map = L.map(canvas, {
        worldCopyJump: true,
        attributionControl: false,
        minZoom: 1,
        maxZoom: 13,
      }).setView([20, 0], 1);
      const credit = P.el("div", "p-map-credit");
      const creditLink = P.el("a", "", "© OpenStreetMap contributors");
      creditLink.href = "https://www.openstreetmap.org/copyright";
      creditLink.target = "_blank";
      creditLink.rel = "noopener";
      credit.append(creditLink);
      const info = P.button(
        "i",
        () => {
          credit.hidden = !credit.hidden;
        },
        "p-map-info",
      );
      info.setAttribute("aria-label", "Map data information");
      canvas.append(credit, info);
      L.DomEvent.disableClickPropagation(info);
      L.DomEvent.disableClickPropagation(credit);
      setTimeout(() => {
        credit.hidden = true;
      }, 5000);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 13,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      layer = L.layerGroup().addTo(map);
      draw();
    }
    search.input.oninput = () => {
      filter = search.input.value;
      draw();
    };
    let revision = 0, timer;
    const visible = () => window.napCurrentTab === 'globe' && !document.hidden && !!P.uid;
    function clearAreas() {
      ++revision;
      clearTimeout(timer);
      rows = [];
      draw();
    }
    async function refreshLocations() {
      if (!visible()) return;
      clearTimeout(timer);
      const request = ++revision;
      try {
        const response = await P.call('visibleBrotherLocations', {});
        if (request === revision && visible()) rows = response.rows;
      } catch {
        if (request === revision) rows = [];
      } finally {
        if (request === revision && visible()) {
          draw();
          timer = setTimeout(refreshLocations, 15000);
        }
      }
    }
    function reset() {
      clearAreas();
      if (!visible()) return;
      ensure();
      setTimeout(() => map?.invalidateSize(), 100);
      refreshLocations();
    }
    for (const event of ['nap:tab-changed','visibilitychange','p985:privacy','p985:blocks']) {
      document.addEventListener(event, reset);
      P.listeners.push(() => document.removeEventListener(event, reset));
    }
    P.listeners.push(clearAreas);
    document.addEventListener("p985:people", draw);
    reset();
  });
})();
