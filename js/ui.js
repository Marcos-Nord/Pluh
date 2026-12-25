/* Diadochi: browser UI controller — screens, panels, modals, saves */
(function () {
  'use strict';
  const D = DG.DATA, E = DG.ENGINE;
  const SAVE_KEY = 'diadochi.save.v1';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fmt = E.fmtNum;
  const fmt1 = (n) => {
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? r.toLocaleString('en-US') : r.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signed = (n) => (n >= 0 ? '+' : '−') + fmt1(Math.abs(n));

  let G = null;
  let map = null;
  let modalState = null;
  let sel = { prov: null, army: null, faction: 'antigonus' };
  let moves = [];
  let quoteTimer = null;

  // ---------- Helpers ----------
  function factionOf(id) { return id === 'free' ? D.NEUTRAL : D.FACTIONS[id]; }
  function styleVars(f) { return '--fc:' + f.color + ';--fd:' + f.dark + ';--fl:' + f.light; }
  function crestHtml(f, extra) {
    return '<span class="crest ' + (extra || '') + '" style="' + styleVars(f) + '">' + esc(f.monogram) + '</span>';
  }
  function dateLabel(turn) { const d = E.dateForTurn(turn); return d.season + ' ' + d.year + ' BC'; }
  function dateShort(turn) { const d = E.dateForTurn(turn); return d.season.slice(0, 3) + ' ' + d.year; }
  function ownerName(owner) { return owner === 'free' ? 'Independent' : D.FACTIONS[owner].name; }
  function statusWithPlayer(owner) {
    if (!G) return { label: '', cls: '' };
    if (owner === G.player) return { label: 'Your realm', cls: 'own' };
    if (owner === 'free') return { label: 'Independent', cls: 'free' };
    if (E.areAllied(G, G.player, owner)) return { label: 'Allied', cls: 'ally' };
    if (E.isAtWar(G, G.player, owner)) return { label: 'At war', cls: 'war' };
    if (E.hasTruce(G, G.player, owner)) return { label: 'Truce', cls: 'truce' };
    return { label: 'At peace', cls: 'peace' };
  }
  function pipsHtml(n, max) {
    let h = '<span class="pips">';
    for (let i = 0; i < (max || 2); i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>';
    return h + '</span>';
  }
  function toast(msg, tone) {
    const host = $('#toasts'); if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (tone || 'info');
    el.innerHTML = '<span class="toast-dot"></span><span>' + esc(msg) + '</span>';
    host.appendChild(el);
    while (host.children.length > 4) host.firstChild.remove();
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, tone === 'error' ? 4600 : 3400);
  }
  function closeDrawers() { document.body.classList.remove('left-open', 'right-open'); }

  // ---------- Saves ----------
  function readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      const st = data && data.state ? data.state : data;
      if (!st || !st.factions || !st.provinces || !st.player || !D.FACTIONS[st.player]) return null;
      return { data, state: st };
    } catch (e) { return null; }
  }
  function saveGame(silent) {
    if (!G) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), state: G }));
      updateContinueButton();
      if (!silent) toast('Campaign saved.', 'good');
    } catch (e) { if (!silent) toast('Could not save the campaign.', 'error'); }
  }
  function updateContinueButton() {
    const btn = $('#btn-load'); if (!btn) return;
    const saved = readSave();
    if (saved) {
      btn.disabled = false;
      btn.innerHTML = 'Continue <small>' + esc(D.FACTIONS[saved.state.player].name) + '</small>';
    } else {
      btn.disabled = true;
      btn.textContent = 'Continue';
    }
  }

  // ---------- Title screen ----------
  function renderTitle() {
    const grid = $('#faction-grid'); if (!grid) return;
    grid.innerHTML = D.FACTION_ORDER.map(id => {
      const f = D.FACTIONS[id];
      const provs = D.PROVINCES.filter(p => p.owner === id).length;
      const men = D.START_ARMIES.filter(a => a.faction === id).reduce((s, a) => s + a.troops, 0);
      const stars = '★'.repeat(f.stars) + '☆'.repeat(Math.max(0, 4 - f.stars));
      return '<button type="button" class="faction-card" data-action="pick-faction" data-faction="' + id + '" aria-pressed="false" style="' + styleVars(f) + '">' +
        '<span class="fc-ribbon">' + esc(f.difficulty) + '</span>' +
        '<span class="fc-head">' + crestHtml(f, 'fc-crest') +
          '<span class="fc-title"><b>' + esc(f.name) + '</b><em>' + esc(f.epithet) + '</em></span>' +
          '<span class="fc-stars" title="Difficulty: ' + esc(f.difficulty) + '">' + stars + '</span>' +
        '</span>' +
        '<span class="fc-realm">' + esc(f.realm) + ' · ' + esc(f.title) + '</span>' +
        '<span class="fc-blurb">' + esc(f.blurb) + '</span>' +
        '<span class="fc-trait"><b>' + esc(f.trait) + '</b><span>' + esc(f.traitDesc) + '</span></span>' +
        '<span class="fc-foot"><span>' + provs + ' provinces</span><span>' + fmt(men) + ' men under arms</span></span>' +
      '</button>';
    }).join('');
    updateTitleSelection();
    setQuote();
    if (!quoteTimer) quoteTimer = setInterval(setQuote, 9000);
  }
  function setQuote() {
    const el = $('#title-quote'); if (!el) return;
    const q = D.QUOTES[Math.floor(Math.random() * D.QUOTES.length)];
    el.textContent = q;
  }
  function updateTitleSelection() {
    $$('.faction-card').forEach(c => {
      const on = c.dataset.faction === sel.faction;
      c.classList.toggle('selected', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const btn = $('#btn-start');
    if (btn) {
      const f = D.FACTIONS[sel.faction];
      btn.innerHTML = 'Claim the Diadem as ' + esc(f.name) + ' <span>▸</span>';
      btn.setAttribute('aria-label', 'Start Game');
    }
  }

  // ---------- Selection ----------
  function clearSelection() {
    sel.army = null; sel.prov = null; moves = [];
    if (map) map.setSelection(null, null, []);
  }
  function selectProvince(provId, opts) {
    sel.army = null; sel.prov = provId; moves = [];
    if (map) map.setSelection(provId, null, []);
    refreshAll();
    if (opts && opts.pan && map && map.cam.zoom > 1.01) map.focusOn(provId, map.cam.zoom);
  }
  function selectArmy(armyId, opts) {
    if (!G) return;
    const a = G.armies.find(x => x.id === armyId); if (!a) return;
    sel.army = armyId; sel.prov = a.prov;
    moves = (a.faction === G.player && !G.over) ? E.availableMoves(G, armyId) : [];
    if (map) map.setSelection(a.prov, armyId, moves);
    refreshAll();
    if (opts && opts.pan && map && map.cam.zoom > 1.01) map.focusOn(a.prov, map.cam.zoom);
  }

  // ---------- Refresh ----------
  function refreshAll(political) {
    if (!G) return;
    if (map && political) map.markDirty();
    renderTopbar(); renderRealm(); renderObjective(); renderArmyList(); renderLeftFoot();
    renderRight(); renderRibbon(); updateEndTurn();
  }

  function renderTopbar() {
    const fac = G.factions[G.player];
    const sum = E.factionSummary(G, G.player);
    const date = E.dateForTurn(G.turn);
    const strip = $('#resource-strip');
    strip.innerHTML =
      '<div class="res-chip" title="Treasury and net income each season">' +
        '<span class="res-ico ico-gold">◉</span><div class="res-txt"><span class="res-val">' + fmt1(fac.gold) + '</span>' +
        '<span class="res-lab">Talents <i class="' + (sum.net >= 0 ? 'pos' : 'neg') + '">' + signed(sum.net) + '/season</i></span></div></div>' +
      '<div class="res-chip" title="Manpower pool and men levied each season">' +
        '<span class="res-ico ico-men">♟</span><div class="res-txt"><span class="res-val">' + fmt(Math.round(fac.manpower)) + '</span>' +
        '<span class="res-lab">Manpower <i class="pos">+' + fmt(sum.manpowerIncome) + '/season</i></span></div></div>' +
      '<div class="res-chip" title="Renown: prestige among the Successors">' +
        '<span class="res-ico ico-ren">★</span><div class="res-txt"><span class="res-val">' + fmt(Math.round(fac.renown)) + '</span>' +
        '<span class="res-lab">Renown' + (fac.kingship ? ' <i class="gold">Basileus</i>' : '') + '</span></div></div>' +
      '<div class="res-chip" title="Provinces held and imperial capitals controlled">' +
        '<span class="res-ico ico-realm">⚑</span><div class="res-txt"><span class="res-val">' + sum.provinces + '<small>/' + D.HEGEMONY_PROVINCES + '</small></span>' +
        '<span class="res-lab">Provinces <i>' + sum.imperialCount + '/2 capitals</i></span></div></div>';
    const chip = $('#date-chip');
    chip.innerHTML = '<span class="season-dot s-' + date.season.toLowerCase() + '"></span>' +
      '<span class="date-txt"><b>' + date.season + ' ' + date.year + ' BC</b><small>Turn ' + G.turn + ' of ' + D.CAMPAIGN_TURNS + '</small></span>';
  }

  function renderRealm() {
    const f = G.factions[G.player], fd = D.FACTIONS[G.player];
    $('#realm-card').innerHTML =
      '<div class="realm-top" style="' + styleVars(fd) + '">' + crestHtml(fd, 'big') +
        '<div class="realm-id"><div class="realm-name">' + esc(fd.name) + ' <em>' + esc(fd.epithet) + '</em></div>' +
        '<div class="realm-sub">' + esc(fd.realm) + ' · ' + esc(fd.title) + '</div></div></div>' +
      '<div class="trait-line"><span class="trait-tag">' + esc(fd.trait) + '</span><p>' + esc(fd.traitDesc) + '</p></div>' +
      (f.kingship ? '<div class="kingship-badge">♛ Basileus — crowned king of the Successor world</div>' : '');
  }

  function renderObjective() {
    const sum = E.factionSummary(G, G.player);
    const pPct = Math.min(100, Math.round(sum.provinces / D.HEGEMONY_PROVINCES * 100));
    const caps = D.IMPERIAL_CAPITALS.map(id => {
      const pd = D.PROVINCE_MAP[id], mine = G.provinces[id].owner === G.player;
      return '<span class="cap-chip ' + (mine ? 'mine' : '') + '" title="' + esc(pd.name) + (mine ? ' — held by you' : ' — held by ' + esc(ownerName(G.provinces[id].owner))) + '">' + esc(pd.name) + '</span>';
    }).join('');
    $('#objective-card').innerHTML =
      '<div class="obj-head"><span class="eyebrow">Hegemony</span><span class="obj-score">Score ' + E.scoreFaction(G, G.player) + '</span></div>' +
      '<div class="obj-row"><span>Provinces held</span><b>' + sum.provinces + ' / ' + D.HEGEMONY_PROVINCES + '</b></div>' +
      '<div class="bar"><i style="width:' + pPct + '%"></i></div>' +
      '<div class="obj-row"><span>Imperial capitals</span><b>' + sum.imperialCount + ' / ' + D.HEGEMONY_CAPITALS + '</b></div>' +
      '<div class="cap-chips">' + caps + '</div>' +
      '<p class="obj-note">Hold ' + D.HEGEMONY_PROVINCES + ' provinces and ' + D.HEGEMONY_CAPITALS + ' great capitals to win — or lead the score when the ' + D.CAMPAIGN_TURNS + 'th season ends.</p>';
  }

  function renderArmyList() {
    const armies = E.armiesOf(G, G.player).slice().sort((a, b) => {
      if (sel.army === a.id) return -1; if (sel.army === b.id) return 1; return b.troops - a.troops;
    });
    $('#army-count').textContent = armies.length;
    const host = $('#army-list');
    if (!armies.length) { host.innerHTML = '<div class="empty-note">No armies stand in your name. Levy troops in one of your provinces.</div>'; return; }
    host.innerHTML = armies.map(a => {
      const g = E.generalOf(G, a), pd = D.PROVINCE_MAP[a.prov];
      const pct = Math.max(0, Math.min(100, a.morale));
      const mcls = pct > 65 ? 'good' : (pct > 40 ? 'mid' : 'low');
      return '<button type="button" class="army-item ' + (sel.army === a.id ? 'selected' : '') + '" data-action="select-army" data-army="' + a.id + '">' +
        '<span class="ai-top"><b>' + esc(g.name) + '</b><span class="ai-troops">' + fmt(a.troops) + '</span></span>' +
        '<span class="ai-sub"><span>' + esc(pd.name) + '</span><span>' + (a.morale >= 65 ? 'High spirits' : (a.morale >= 40 ? 'Steady' : 'Shaken')) + '</span></span>' +
        '<span class="ai-bot"><span class="morale-bar ' + mcls + '"><i style="width:' + pct + '%"></i></span>' + pipsHtml(a.moves, 2) +
          (a.moves === 0 ? '<span class="spent-tag">Spent</span>' : '') + '</span>' +
      '</button>';
    }).join('');
  }

  function renderLeftFoot() {
    const st = G.stats || {};
    $('#left-foot').innerHTML =
      '<div class="foot-stats"><span>Battles <b>' + (st.battlesWon || 0) + 'W · ' + (st.battlesLost || 0) + 'L</b></span>' +
        '<span>Conquests <b>' + (st.captures || 0) + '</b></span></div>' +
      '<div class="foot-btns">' +
        '<button type="button" class="btn tiny" data-action="save-game">Save</button>' +
        '<button type="button" class="btn tiny" data-action="open-help">Manual</button>' +
        '<button type="button" class="btn tiny ghost" data-action="to-title">Title</button>' +
      '</div>';
  }

  // ---------- Right panel ----------
  function renderRight() {
    const host = $('#detail-content');
    if (sel.army) {
      const a = G.armies.find(x => x.id === sel.army);
      if (a) { host.innerHTML = armyPanelHtml(a); return; }
      sel.army = null;
    }
    if (sel.prov && D.PROVINCE_MAP[sel.prov]) { host.innerHTML = provincePanelHtml(sel.prov); return; }
    host.innerHTML = overviewHtml();
  }

  function armyPanelHtml(a) {
    const isMine = a.faction === G.player;
    const fd = factionOf(a.faction), pd = D.PROVINCE_MAP[a.prov], ps = G.provinces[a.prov];
    const g = E.generalOf(G, a);
    const pct = Math.max(0, Math.min(100, a.morale));
    const mcls = pct > 65 ? 'good' : (pct > 40 ? 'mid' : 'low');
    const cavPct = a.troops > 0 ? Math.round(Math.min(100, a.horse / a.troops * 100)) : 0;
    const st = statusWithPlayer(a.faction);
    let h = '<div class="detail-head" style="' + styleVars(fd) + '">' + crestHtml(fd, 'detail-crest') +
      '<div class="detail-title"><div class="eyebrow">' + (isMine ? 'Your Army' : 'Rival Army') + ' · ' + esc(pd.name) + '</div>' +
      '<h2>' + esc(g.name) + (g.epithet ? ' <em>' + esc(g.epithet) + '</em>' : '') + '</h2>' +
      '<div class="detail-sub">' + esc(fd.name) + ' · Martial ' + g.martial + '</div></div></div>';
    h += '<div class="detail-tags">' +
      '<span class="tag faction-tag" style="' + styleVars(fd) + '">' + esc(fd.realm) + '</span>' +
      (isMine ? '<span class="tag own">Your command</span>' : '<span class="tag ' + st.cls + '">' + esc(st.label) + '</span>') +
      '<span class="tag">' + (a.moves > 0 ? a.moves + ' move' + (a.moves === 1 ? '' : 's') + ' left' : 'No moves left') + '</span></div>';
    h += '<div class="stat-grid four">' +
      statTile('Men', fmt(a.troops), 'foot & horse') + statTile('Horse', fmt(a.horse), cavPct + '% of host') +
      statTile('Morale', Math.round(a.morale), pct > 65 ? 'high spirits' : (pct > 40 ? 'steady' : 'shaken')) +
      statTile('Moves', a.moves, 'this season') + '</div>';
    h += '<div class="meter-block"><div class="meter-head"><span>Morale</span><b>' + Math.round(a.morale) + ' / 100</b></div>' +
      '<div class="morale-bar wide ' + mcls + '"><i style="width:' + pct + '%"></i></div></div>';
    h += '<div class="meter-block"><div class="meter-head"><span>Composition</span><b>' + fmt(a.troops - Math.min(a.troops, a.horse)) + ' foot · ' + fmt(Math.min(a.horse, a.troops)) + ' horse</b></div>' +
      '<div class="split-bar"><i class="cav" style="width:' + cavPct + '%"></i></div></div>';
    h += '<div class="mini-loc"><span class="eyebrow">Stationed at</span><div class="mini-loc-row"><b>' + esc(pd.name) + '</b>' +
      '<span class="tag ' + statusWithPlayer(ps.owner).cls + '">' + esc(ownerName(ps.owner)) + '</span></div></div>';
    if (isMine) {
      h += '<div class="section-title">Orders</div>';
      if (G.over) {
        h += '<p class="hint">The campaign is over.</p>';
      } else if (!moves.length) {
        h += '<p class="hint">' + (a.moves <= 0 ? 'This army has spent its movement for the season. It will march again next season.' : 'No neighbouring province can be entered from here.') + '</p>';
      } else {
        h += '<p class="hint">Choose a highlighted province on the map, or march from here. Attacks are resolved at once.</p><div class="dest-list">';
        const sorted = moves.slice().sort((x, y) => (y.allowed ? 1 : 0) - (x.allowed ? 1 : 0));
        sorted.forEach(m => {
          const mps = G.provinces[m.id], mpd = D.PROVINCE_MAP[m.id];
          const sea = (DG.geo.SEA_LANES || []).some(p => (p[0] === a.prov && p[1] === m.id) || (p[1] === a.prov && p[0] === m.id));
          let sub, right;
          if (m.kind === 'move') { sub = 'Own territory' + (sea ? ' · sea crossing' : ''); right = '<span class="tone move">March</span>'; }
          else if (m.kind === 'attack') {
            sub = (mps.owner === 'free' ? 'Independent city' : 'At war · ' + ownerName(mps.owner)) + (sea ? ' · sea crossing' : '');
            right = '<span class="tone ' + m.est.tone + '">' + esc(m.est.label) + '</span><small class="est-num">' + m.est.winChance + '% · ' + fmt(m.est.defProfile.total) + ' def.</small>';
          } else { sub = m.reason || 'Blocked'; right = '<span class="tone blocked">' + esc(m.reason || 'Blocked') + '</span>'; }
          h += '<button type="button" class="dest-btn ' + m.kind + (m.allowed ? '' : ' blocked') + '" data-action="move-to" data-dest="' + m.id + '"' + (m.allowed ? '' : ' disabled') + '>' +
            '<span class="dest-main"><b>' + esc(mpd.name) + '</b><small>' + esc(sub) + '</small></span><span class="dest-right">' + right + '</span></button>';
        });
        h += '</div>';
      }
      h += '<div class="btn-row"><button type="button" class="btn ghost small" data-action="select-province" data-prov="' + a.prov + '">View ' + esc(pd.name) + '</button>' +
        (G.armiesAt ? '' : '') + '</div>';
    } else {
      h += '<p class="hint">' + (E.isAtWar(G, G.player, a.faction)
        ? 'You are at war with ' + esc(fd.name) + '. Select one of your armies in an adjacent province and march here to give battle.'
        : 'You are not at war with ' + esc(fd.name) + '. Declare war in the Great Game to attack their armies.') + '</p>' +
        '<div class="btn-row"><button type="button" class="btn ghost small" data-action="select-province" data-prov="' + a.prov + '">View ' + esc(pd.name) + '</button></div>';
    }
    return h;
  }

  function statTile(label, value, sub) {
    return '<div class="stat-tile"><span class="st-lab">' + esc(label) + '</span><b class="st-val">' + esc(String(value)) + '</b>' +
      (sub ? '<small class="st-sub">' + esc(sub) + '</small>' : '') + '</div>';
  }

  function provincePanelHtml(pid) {
    const pd = D.PROVINCE_MAP[pid], ps = G.provinces[pid], owner = ps.owner, fd = factionOf(owner);
    const isMine = owner === G.player;
    const terr = D.TERRAIN[pd.terrain];
    const st = statusWithPlayer(owner);
    const tax = E.provinceTax(G, pid, owner);
    const defPct = Math.round((terr.def + ps.walls * 0.09) * 100);
    const defArmy = E.armyAt(G, pid, owner);
    const dp = E.defenseProfile(G, pid, defArmy);
    const station = E.armiesAt(G, pid);
    const tagBits = [];
    tagBits.push('<span class="tag terr-' + pd.terrain + '">' + esc(terr.name) + ' · +' + Math.round(terr.def * 100) + '% def</span>');
    if (pd.imperial) tagBits.push('<span class="tag imperial">Imperial Capital</span>');
    else if (pd.capital) tagBits.push('<span class="tag capital">Capital</span>');
    if (pd.coastal) tagBits.push('<span class="tag">Coastal</span>');
    tagBits.push('<span class="tag ' + st.cls + '">' + (isMine ? 'Your realm' : esc(owner === 'free' ? 'Independent' : fd.name + ' · ' + st.label)) + '</span>');

    let h = '<div class="detail-head" style="' + styleVars(fd) + '">' + crestHtml(fd, 'detail-crest') +
      '<div class="detail-title"><div class="eyebrow">' + esc(pd.region) + (pd.imperial ? ' · Great Capital' : (pd.capital ? ' · Seat of Power' : '')) + '</div>' +
      '<h2>' + esc(pd.name) + '</h2><div class="detail-sub">' + (owner === 'free' ? 'Independent lords & cities' : esc(fd.name) + ' · ' + esc(fd.realm)) + '</div></div></div>';
    h += '<div class="detail-tags">' + tagBits.join('') + '</div>';
    h += '<p class="flavor">' + esc(pd.flavor) + '</p>';
    h += '<div class="stat-grid four">' +
      statTile('Tax', fmt1(tax), 'talents / season') +
      statTile('Levy', fmt(pd.manpower), '+' + fmt(Math.round(pd.manpower * 0.28)) + ' men / season') +
      statTile('Walls', ps.walls + ' / 3', '+' + (ps.walls * 9) + '% defence') +
      statTile('Agora', ps.agora + ' / 3', '+' + (ps.agora * 3) + ' tax') + '</div>';
    h += '<div class="def-note"><span>Garrison <b>' + fmt(dp.garrisonTroops) + '</b> men</span><span>Total defence <b>' + fmt(Math.round(dp.total)) + '</b></span><span>Terrain + walls <b>+' + defPct + '%</b></span></div>';
    if (station.length) {
      h += '<div class="section-title">Armies Present</div><div class="station-list">';
      station.forEach(a => {
        const g = E.generalOf(G, a), afd = factionOf(a.faction);
        h += '<div class="station-row" style="' + styleVars(afd) + '">' + crestHtml(afd, 'tiny') +
          '<div class="station-info"><b>' + esc(g.name) + ' <span>· ' + fmt(a.troops) + ' men</span></b><small>' + esc(afd.name) + ' · morale ' + Math.round(a.morale) + ' · ' + a.moves + ' move' + (a.moves === 1 ? '' : 's') + '</small></div>' +
          '<button type="button" class="btn tiny" data-action="select-army" data-army="' + a.id + '">' + (a.faction === G.player ? 'Command' : 'Inspect') + '</button></div>';
      });
      h += '</div>';
    }
    if (isMine) {
      const rf = E.canRecruit(G, pid, 'foot'), rh = E.canRecruit(G, pid, 'horse');
      h += '<div class="section-title">Levies <small>one levy per province each season</small></div><div class="action-grid">';
      h += '<button type="button" class="action-btn" data-action="recruit" data-kind="foot"' + (rf.ok ? '' : ' disabled') + '>' +
        '<span class="ab-ico">♟</span><span class="ab-main"><b>Levy Foot</b><small>+2,000 spearmen · ' + (rf.cost || 45) + ' talents · ' + fmt(rf.men || 2000) + ' men</small></span>' +
        (rf.ok ? '<span class="ab-go">Recruit</span>' : '<span class="ab-no">' + esc(rf.reason) + '</span>') + '</button>';
      h += '<button type="button" class="action-btn" data-action="recruit" data-kind="horse"' + (rh.ok ? '' : ' disabled') + '>' +
        '<span class="ab-ico">♞</span><span class="ab-main"><b>Raise Horse</b><small>+1,000 riders · ' + (rh.cost || 65) + ' talents · ' + fmt(rh.men || 700) + ' men</small></span>' +
        (rh.ok ? '<span class="ab-go">Recruit</span>' : '<span class="ab-no">' + esc(rh.reason) + '</span>') + '</button>';
      h += '</div>';
      const bw = E.canBuild(G, pid, 'walls'), ba = E.canBuild(G, pid, 'agora');
      h += '<div class="section-title">Public Works <small>one project per province each season</small></div><div class="action-grid">';
      h += '<button type="button" class="action-btn" data-action="build" data-kind="walls"' + (bw.ok ? '' : ' disabled') + '>' +
        '<span class="ab-ico">▣</span><span class="ab-main"><b>' + (ps.walls >= 3 ? 'Walls Complete' : 'Fortify Walls Lv ' + (ps.walls + 1)) + '</b><small>' + (ps.walls >= 3 ? 'Impregnable defences' : (bw.cost || E.wallCost(G, pid)) + ' talents · +9% defence') + '</small></span>' +
        (bw.ok ? '<span class="ab-go">Build</span>' : '<span class="ab-no">' + esc(bw.reason) + '</span>') + '</button>';
      h += '<button type="button" class="action-btn" data-action="build" data-kind="agora"' + (ba.ok ? '' : ' disabled') + '>' +
        '<span class="ab-ico">⚖</span><span class="ab-main"><b>' + (ps.agora >= 3 ? 'Agora Thriving' : 'Build Agora Lv ' + (ps.agora + 1)) + '</b><small>' + (ps.agora >= 3 ? 'No further trade to gain' : (ba.cost || E.agoraCost(G, pid)) + ' talents · +3 tax / season') + '</small></span>' +
        (ba.ok ? '<span class="ab-go">Build</span>' : '<span class="ab-no">' + esc(ba.reason) + '</span>') + '</button>';
      h += '</div>';
    } else {
      let note;
      if (owner === 'free') note = 'Independent cities make no treaties and send no envoys. Any neighbouring army may march in and take them.';
      else if (E.areAllied(G, G.player, owner)) note = 'This land belongs to your ally ' + fd.name + '. Your armies may not enter unless the alliance is broken.';
      else if (E.isAtWar(G, G.player, owner)) note = 'You are at war with ' + fd.name + (E.hasTruce(G, G.player, owner) ? ' — a truce holds until ' + dateLabel(E.getDip(G, G.player, owner).truceUntil) + '.' : '. Select one of your armies in an adjacent province and march here to attack.');
      else if (E.hasTruce(G, G.player, owner)) note = 'A truce with ' + fd.name + ' holds until ' + dateLabel(E.getDip(G, G.player, owner).truceUntil) + '. You cannot invade until it expires.';
      else note = 'You are at peace with ' + fd.name + '. Declare war in the Great Game to invade, or send an envoy to improve relations.';
      h += '<div class="note-box">' + esc(note) + '</div>' +
        '<div class="btn-row"><button type="button" class="btn ghost small" data-action="open-diplomacy">Great Game</button></div>';
    }
    return h;
  }

  function overviewHtml() {
    const table = E.scoreTable(G);
    const rank = table.findIndex(r => r.faction === G.player) + 1;
    const meSum = E.factionSummary(G, G.player);
    let h = '<div class="overview-head"><div class="eyebrow">Council · Turn ' + G.turn + '</div><h2>The Shape of the World</h2>' +
      '<p class="overview-lede">You stand <b>' + (rank === 1 ? 'first' : (rank === 2 ? 'second' : (rank === 3 ? 'third' : rank + 'th'))) + '</b> among the Successors with ' + meSum.provinces + ' provinces and ' + meSum.imperialCount + ' imperial capital' + (meSum.imperialCount === 1 ? '' : 's') + '.</p></div>';
    h += '<div class="section-title">Standings</div><div class="standing-list">';
    table.forEach((r, i) => {
      const fd = D.FACTIONS[r.faction], isMe = r.faction === G.player, st = statusWithPlayer(r.faction);
      h += '<div class="standing-row ' + (isMe ? 'me' : '') + '" style="' + styleVars(fd) + '">' +
        '<span class="rank">' + (i + 1) + '</span>' + crestHtml(fd, 'tiny') +
        '<span class="standing-main"><b>' + esc(fd.name) + '</b><small>' + r.summary.provinces + ' prov. · ' + r.summary.imperialCount + ' capitals · ' + r.summary.armies + ' armies</small></span>' +
        '<span class="standing-side"><b>' + r.score + '</b>' + (isMe ? '<small class="own">You</small>' : '<small class="' + st.cls + '">' + esc(st.label) + '</small>') + '</span></div>';
    });
    h += '</div>';
    h += '<div class="quick-actions"><button type="button" class="btn primary small" data-action="open-diplomacy">Great Game</button>' +
      '<button type="button" class="btn ghost small" data-action="open-chronicle">Chronicle</button></div>';
    h += '<div class="section-title">Latest Dispatches</div><div class="dispatch-list">';
    const logs = G.log.slice(-6).reverse();
    if (!logs.length) h += '<p class="hint">Nothing has yet been written of your reign.</p>';
    logs.forEach(l => {
      h += '<div class="dispatch-row t-' + l.type + '"><span class="dispatch-date">' + dateShort(l.turn) + '</span><span>' + esc(l.text) + '</span></div>';
    });
    h += '</div>';
    h += '<div class="tip-card"><b>Field Orders</b><p>Click an army banner on the map or in your Host list to give orders, then click a glowing neighbouring province to march or attack. Click any province to inspect it, levy troops or begin public works.</p></div>';
    return h;
  }

  function renderRibbon() {
    const el = $('#map-ribbon'); if (!el || !G) return;
    const date = E.dateForTurn(G.turn);
    let text;
    if (G.over) text = 'The campaign has ended — ' + G.over.reason;
    else if (sel.army) {
      const a = G.armies.find(x => x.id === sel.army);
      if (a) {
        const g = E.generalOf(G, a);
        const nm = moves.filter(m => m.allowed && m.kind === 'move').length, na = moves.filter(m => m.allowed && m.kind === 'attack').length;
        text = g.name + ' · ' + fmt(a.troops) + ' men · ' + (a.moves > 0 ? (na ? na + ' attack' + (na === 1 ? '' : 's') + ' · ' : '') + (nm ? nm + ' march' + (nm === 1 ? '' : 'es') + ' available' : 'choose a highlighted province') : 'no movement left this season');
      }
    } else if (sel.prov) {
      const pd = D.PROVINCE_MAP[sel.prov], ps = G.provinces[sel.prov];
      text = pd.name + ' · ' + ownerName(ps.owner) + ' · walls ' + ps.walls + ' · ' + D.TERRAIN[pd.terrain].name;
    } else text = date.season + ' ' + date.year + ' BC · Select an army or province to begin';
    el.innerHTML = '<span class="ribbon-dot"></span><span>' + esc(text) + '</span>';
  }

  function updateEndTurn() {
    const btn = $('#end-turn-btn'), lab = $('#end-turn-label'), sub = $('#end-turn-sub'), hint = $('#turn-hint');
    if (!G) return;
    if (G.over) {
      lab.textContent = 'Campaign Over'; sub.textContent = '';
      btn.disabled = true; hint.textContent = 'The war of the Successors is decided.';
      return;
    }
    btn.disabled = false;
    const date = E.dateForTurn(G.turn);
    lab.textContent = 'End ' + date.season;
    sub.textContent = 'Turn ' + G.turn + ' of ' + D.CAMPAIGN_TURNS;
    const mine = E.armiesOf(G, G.player);
    const left = mine.reduce((s, a) => s + Math.max(0, a.moves), 0);
    if (G.pendingEvent) hint.textContent = 'An event demands your answer.';
    else if (!mine.length) hint.textContent = 'Raise an army before the rivals close in.';
    else if (left === 0) hint.textContent = 'All your armies have marched — end the season when ready.';
    else hint.textContent = left + ' move' + (left === 1 ? '' : 's') + ' remain this season.';
  }

  // ---------- Modal shell ----------
  function openModal(opts) {
    const overlay = $('#modal-overlay'), modal = $('#modal');
    modal.className = 'modal ' + (opts.modalClass || '');
    modal.innerHTML = opts.html || '';
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    modalState = { closable: opts.closable !== false, onClose: opts.onClose || null, kind: opts.kind || '' };
    setTimeout(() => {
      const f = modal.querySelector('button:not([disabled]), [tabindex]');
      if (f) f.focus({ preventScroll: true });
    }, 30);
  }
  function closeModal(force) {
    if (!modalState) return;
    if (!modalState.closable && !force) return;
    const cb = modalState.onClose;
    modalState = null;
    const overlay = $('#modal-overlay');
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (cb) cb();
  }

  function modalHead(kicker, title, closable) {
    return '<div class="modal-head"><div><div class="modal-kicker">' + esc(kicker) + '</div><h2 class="modal-title">' + esc(title) + '</h2></div>' +
      (closable === false ? '' : '<button type="button" class="modal-close" data-action="close-modal" aria-label="Close">×</button>') + '</div>';
  }

  // ---------- Dispatches after end of season ----------
  function openReportModal(report, onDone) {
    const rows = report.map(r =>
      '<div class="report-item t-' + esc(r.type || 'info') + '"><span class="report-dot"></span><p>' + esc(r.text) + '</p></div>').join('');
    openModal({
      modalClass: 'modal-dispatch', closable: true, onClose: onDone, kind: 'report',
      html: modalHead('Dispatches · ' + dateLabel(G.turn), 'News from the Great Game') +
        '<div class="modal-body"><p class="modal-lede">While your enemies moved, the world did not stand still.</p><div class="report-list">' + rows + '</div></div>' +
        '<div class="modal-actions"><button type="button" class="btn primary" data-action="close-modal">Continue</button></div>',
    });
  }

  // ---------- Events ----------
  function openEventModal() {
    if (!G || !G.pendingEvent) return;
    const ev = E.eventForState(G); if (!ev) { G.pendingEvent = null; return; }
    const choices = E.playerEventChoices(G);
    const btns = choices.map(c =>
      '<button type="button" class="event-choice" data-action="choose-event" data-index="' + c.index + '"' + (c.disabled ? ' disabled' : '') + '>' +
        '<span class="ec-label">' + esc(c.label) + '</span>' +
        (c.hint ? '<span class="ec-hint">' + esc(c.hint) + '</span>' : '') +
        (c.disabled ? '<span class="ec-reason">' + esc(c.reason) + '</span>' : '') + '</button>').join('');
    openModal({
      modalClass: 'modal-event', closable: false, kind: 'event',
      html: modalHead(ev.kicker || 'Event', ev.title, false) +
        '<div class="modal-body"><p class="event-text">' + esc(ev.text) + '</p><div class="event-choices">' + btns + '</div></div>',
    });
  }

  // ---------- Battle report ----------
  function openBattleModal(b, onClose) {
    const atk = factionOf(b.attackerFaction), def = factionOf(b.defenderFaction);
    const atkWon = b.winner === 'attacker';
    const playerWon = atkWon ? b.attackerFaction === G.player : b.defenderFaction === G.player;
    const atkGen = b.attackerGeneral ? (b.attackerGeneral.name + (b.attackerGeneral.epithet ? ' ' + b.attackerGeneral.epithet : '')) : 'A captain of fortune';
    const defGen = b.defenderGeneral ? (b.defenderGeneral.name + (b.defenderGeneral.epithet ? ' ' + b.defenderGeneral.epithet : '')) : 'The city garrison';
    const notes = [];
    notes.push(b.captured ? D.PROVINCE_MAP[b.province].name + ' falls to ' + atk.name + '.' : def.name + ' still holds ' + D.PROVINCE_MAP[b.province].name + '.');
    if (b.defenderRetreat) notes.push('The beaten army retreats to ' + D.PROVINCE_MAP[b.defenderRetreat].name + '.');
    if (b.defenderDestroyed) notes.push('The defending army is broken and scattered.');
    if (b.generalDied) notes.push(b.generalDied + ' is lost in the rout.');
    const html =
      modalHead((b.attackerFaction === G.player || b.defenderFaction === G.player) ? (playerWon ? 'Victory' : 'Defeat') : 'Battle Report', 'The Battle of ' + b.provName) +
      '<div class="modal-body">' +
        '<div class="battle-banner ' + (atkWon ? 'atk-win' : 'def-win') + '"><b>' + esc(atkWon ? atk.name + ' carries the day' : def.name + ' holds the field') + '</b>' +
          '<span>Attacker\'s odds before battle: ' + b.winChance + '%</span></div>' +
        '<div class="battle-sides">' +
          '<div class="battle-side ' + (atkWon ? 'winner' : '') + '" style="' + styleVars(atk) + '"><div class="bs-head">' + crestHtml(atk, 'tiny') +
            '<div><b>' + esc(atk.name) + '</b><small>Attacker · ' + esc(atkGen) + '</small></div></div>' +
            '<div class="bs-row"><span>Men before</span><b>' + fmt(b.attackerBefore) + '</b></div>' +
            '<div class="bs-row"><span>Losses</span><b class="loss">−' + fmt(b.attackerLosses) + '</b></div>' +
            '<div class="bs-row"><span>Battle power</span><span>' + fmt(b.atkBase) + ' → ' + fmt(b.atkEff) + '</span></div></div>' +
          '<div class="battle-vs">VS</div>' +
          '<div class="battle-side ' + (!atkWon ? 'winner' : '') + '" style="' + styleVars(def) + '"><div class="bs-head">' + crestHtml(def, 'tiny') +
            '<div><b>' + esc(def.name) + '</b><small>Defender · ' + esc(defGen) + '</small></div></div>' +
            '<div class="bs-row"><span>Men before</span><b>' + (b.defenderBefore ? fmt(b.defenderBefore) : '—') + '</b></div>' +
            '<div class="bs-row"><span>Losses</span><b class="loss">−' + fmt(b.defenderLosses) + '</b></div>' +
            '<div class="bs-row"><span>Battle power</span><span>' + fmt(b.defBase) + ' → ' + fmt(b.defEff) + '</span></div>' +
            '<div class="bs-row"><span>Garrison</span><span>' + fmt(b.garrison) + ' men</span></div></div>' +
        '</div>' +
        '<ul class="battle-notes">' + notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' +
      '</div>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-action="close-modal">Continue</button></div>';
    openModal({ modalClass: 'modal-battle', closable: true, onClose: onClose || null, kind: 'battle', html });
  }

  // ---------- Great Game (diplomacy) ----------
  function relationWord(v) {
    if (v >= 60) return 'Devoted'; if (v >= 30) return 'Friendly'; if (v >= 10) return 'Warm';
    if (v > -10) return 'Neutral'; if (v > -30) return 'Cool'; if (v > -60) return 'Hostile'; return 'Bitter';
  }
  function openDiplomacyModal(keepScroll) {
    if (!G) return;
    const prevBody = $('#modal .modal-body');
    const scroll = keepScroll && prevBody ? prevBody.scrollTop : 0;
    const me = G.player, fac = G.factions[me];
    const others = D.FACTION_ORDER.filter(f => f !== me && G.factions[f].alive);
    const rows = others.map(t => {
      const d = E.getDip(G, me, t), fd = D.FACTIONS[t], tf = G.factions[t];
      const rel = Math.round(d.relation);
      const war = E.isAtWar(G, me, t), allied = E.areAllied(G, me, t), truce = E.hasTruce(G, me, t);
      let stLabel, stCls;
      if (allied) { stLabel = 'Allied'; stCls = 'ally'; }
      else if (war) { stLabel = 'At war'; stCls = 'war'; }
      else if (truce) { stLabel = 'Truce until ' + dateLabel(d.truceUntil); stCls = 'truce'; }
      else { stLabel = 'At peace'; stCls = 'peace'; }
      const sum = E.factionSummary(G, t);
      let buttons = '';
      buttons += '<button type="button" class="btn tiny" data-action="diplo-action" data-diplo="gift" data-target="' + t + '"' + (fac.envoyUsed || fac.gold < 40 ? ' disabled' : '') + ' title="Send 40 talents in gifts: +14 relations">Send Gift · 40</button>';
      if (war) {
        const ts = E.truceStance(G, t, me);
        buttons += '<button type="button" class="btn tiny" data-action="diplo-action" data-diplo="truce" data-target="' + t + '"' + (fac.envoyUsed ? ' disabled' : '') + ' title="' + esc(ts.hint + ' ' + ts.reason) + '">Offer Truce</button>';
      } else if (!allied) {
        const as = E.allianceStance(G, t, me);
        buttons += '<button type="button" class="btn tiny" data-action="diplo-action" data-diplo="alliance" data-target="' + t + '"' + (fac.envoyUsed ? ' disabled' : '') + ' title="' + esc(as.hint + ' ' + as.reason) + '">Propose Alliance</button>';
        const blockedByTruce = G.turn < d.truceUntil;
        buttons += '<button type="button" class="btn tiny danger" data-action="diplo-action" data-diplo="war" data-target="' + t + '"' + (blockedByTruce ? ' disabled' : '') + ' title="Declare war — costs 2 renown, their allies may join">Declare War</button>';
      }
      let note;
      if (allied) note = 'Sworn allies. If either of you is attacked, the other is called to arms.';
      else if (war) { const ts = E.truceStance(G, t, me); note = 'War since ' + dateLabel(d.warSince || G.turn) + '. ' + ts.hint + ' ' + ts.reason; }
      else if (truce) note = 'A truce holds until ' + dateLabel(d.truceUntil) + '. You cannot declare war before then.';
      else if (!allied) { const as = E.allianceStance(G, t, me); note = 'Alliance: ' + (as.accept ? 'they would accept a pact.' : 'needs relation 35 (now ' + rel + ').'); }
      const fillCls = rel >= 0 ? 'pos' : 'neg';
      return '<div class="diplo-row" style="' + styleVars(fd) + '">' +
        '<div class="diplo-head">' + crestHtml(fd, '') +
          '<div class="diplo-id"><b>' + esc(fd.name) + ' <em>' + esc(fd.epithet) + '</em></b><small>' + esc(fd.realm) + ' · ' + sum.provinces + ' prov. · ' + fmt(sum.troops) + ' men</small></div>' +
          '<span class="tag ' + stCls + '">' + esc(stLabel) + '</span></div>' +
        '<div class="rel-row"><span class="rel-word">' + relationWord(rel) + '</span>' +
          '<div class="rel-track"><i class="rel-fill ' + fillCls + '" style="' + (rel >= 0 ? 'left:50%;width:' + (rel / 2) + '%' : 'right:50%;width:' + (-rel / 2) + '%') + '"></i><span class="rel-zero"></span></div>' +
          '<b class="rel-num ' + fillCls + '">' + (rel > 0 ? '+' : '') + rel + '</b></div>' +
        '<p class="diplo-note">' + esc(note) + '</p>' +
        '<div class="diplo-actions">' + buttons + '</div></div>';
    }).join('');
    const html = modalHead('The Great Game', 'Envoys, Treaties & War') +
      '<div class="modal-body">' +
        '<p class="modal-lede">' + (fac.envoyUsed
          ? 'Your envoy has already been dispatched this season. Declaring war requires no envoy.'
          : 'You may send one envoy each season — a gift, a truce offer or an alliance proposal. Declaring war requires no envoy.') + '</p>' +
        '<div class="diplo-list">' + rows + '</div>' +
        '<p class="fine-print">Gifts cost 40 talents and add +14 relations. Alliances require relations of 35 or more. Truces last 12 seasons. War costs 2 renown and may bring a rival\'s allies into the field.</p>' +
      '</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Close</button></div>';
    openModal({ modalClass: 'modal-wide', closable: true, kind: 'diplomacy', html });
    if (scroll) { const body = $('#modal .modal-body'); if (body) body.scrollTop = scroll; }
  }

  // ---------- Chronicle ----------
  function openChronicleModal(filter, keepScroll) {
    if (!G) return;
    filter = filter || 'all';
    const prevBody = $('#modal .modal-body');
    const scroll = keepScroll && prevBody ? prevBody.scrollTop : 0;
    const tabs = [['all', 'All'], ['war', 'War & Battles'], ['diplomacy', 'Great Game'], ['event', 'Events'], ['build', 'Works']];
    const match = (l) => {
      if (filter === 'all') return true;
      if (filter === 'war') return l.type === 'war' || l.type === 'victory' || l.type === 'defeat';
      if (filter === 'diplomacy') return l.type === 'diplomacy' || l.type === 'world';
      return l.type === filter;
    };
    const entries = G.log.filter(match).slice(-160).reverse();
    const tabHtml = tabs.map(t => '<button type="button" class="chip ' + (filter === t[0] ? 'on' : '') + '" data-action="chronicle-filter" data-filter="' + t[0] + '">' + t[1] + '</button>').join('');
    const rows = entries.length ? entries.map(l =>
      '<div class="log-entry t-' + esc(l.type || 'info') + (l.important ? ' important' : '') + '">' +
        '<div class="log-date">' + esc(dateLabel(l.turn)) + '</div><div class="log-text">' + esc(l.text) + '</div></div>').join('')
      : '<p class="hint">Nothing has been written under this heading yet.</p>';
    const html = modalHead('Chronicle of the Campaign', 'The Wars of the Successors') +
      '<div class="modal-body"><div class="chip-row">' + tabHtml + '</div><div class="log-list">' + rows + '</div></div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Close</button></div>';
    openModal({ modalClass: 'modal-wide', closable: true, kind: 'chronicle', html });
    if (scroll) { const body = $('#modal .modal-body'); if (body) body.scrollTop = scroll; }
  }

  // ---------- Field manual ----------
  function openHelpModal() {
    const html = modalHead('Field Manual', 'How to Rule and Conquer') +
      '<div class="modal-body help-body">' +
        '<section class="help-sec"><h3>The Goal</h3><p>Hold <b>' + D.HEGEMONY_PROVINCES + ' provinces</b> and <b>' + D.HEGEMONY_CAPITALS + ' of the four great capitals</b> — Pella, Alexandreia, Babylon and Susa — to proclaim hegemony and win at once. If no one has done so by the end of turn ' + D.CAMPAIGN_TURNS + ' (Winter 307 BC), the highest score wins. Lose your last province and your cause is ended.</p></section>' +
        '<section class="help-sec"><h3>Seasons &amp; Silver</h3><p>Each turn is a season. At the start of your turn you collect taxes and manpower, and all your armies regain their movement. Armies cost silver in upkeep every season. In each province you own you may <b>levy once</b> (2,000 foot for 45 talents and 2,000 men, or 1,000 horse for 65 talents and 700 men) and begin <b>one public work</b> — walls (+9% defence per level) or an agora (+3 tax per level), to a maximum of level 3.</p></section>' +
        '<section class="help-sec"><h3>Armies &amp; Battle</h3><p>Select one of your armies (click its banner on the map or in the Host panel), then click a glowing neighbouring province to march. Armies have 2 moves per season; attacking uses a move and ends that army\'s season. You may enter your own land, independent cities, or the land of a power you are at war with. A battle\'s odds depend on numbers, cavalry, morale, terrain, walls, the defending garrison and each commander\'s <b>martial</b> skill. Win to capture the province; lose and your army is mauled and thrown back.</p></section>' +
        '<section class="help-sec"><h3>The Great Game</h3><p>Once per season you may send an envoy to one rival: a <b>gift</b> of 40 talents (+14 relations), an offer of <b>truce</b> while at war (12 seasons, if they accept), or a <b>proposal of alliance</b> (they accept at relations of 35 or more). You may <b>declare war</b> at any time it is not forbidden by alliance or truce — it costs 2 renown and may bring the target\'s allies into the war against you. Allies fight together automatically. Independent cities make no treaties.</p></section>' +
        '<section class="help-sec"><h3>Events &amp; Turning Points</h3><p>Court events and historical turning points will demand a choice. Each option shows its reward and cost; some require silver. Read them carefully — there is rarely a free lunch.</p></section>' +
        '<section class="help-sec"><h3>Map &amp; Shortcuts</h3><p><b>Drag</b> to pan when zoomed, <b>scroll</b> or pinch to zoom, <b>double-click</b> to zoom in. <b>D</b> opens the Great Game, <b>C</b> the Chronicle, <b>H</b> this manual, <b>+ / −</b> zoom, <b>0</b> or <b>F</b> fits the whole world, <b>Esc</b> closes panels. Your campaign is saved automatically after every action.</p></section>' +
      '</div>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-action="close-modal">To the Map</button></div>';
    openModal({ modalClass: 'modal-wide modal-help', closable: true, kind: 'help', html });
  }

  // ---------- Campaign end ----------
  function showEndModal(over) {
    const table = over.table || E.scoreTable(G);
    const won = over.type === 'hegemony' ? over.winner === G.player : over.type === 'score_victory';
    let title;
    if (over.type === 'hegemony') title = won ? 'Basileus — Hegemony!' : 'The Diadem Passes';
    else if (over.type === 'score_victory') title = 'Foremost Among the Successors';
    else if (over.type === 'score_defeat') title = 'The Age of the Successors Closes';
    else title = 'Your Realm Has Fallen';
    const rows = table.map((r, i) => {
      const fd = D.FACTIONS[r.faction], isMe = r.faction === G.player;
      return '<div class="end-row ' + (isMe ? 'me' : '') + '" style="' + styleVars(fd) + '"><span class="rank">' + (i + 1) + '</span>' + crestHtml(fd, 'tiny') +
        '<span class="end-name">' + esc(fd.name) + ' <em>' + esc(fd.epithet) + '</em></span>' +
        '<span class="end-stats">' + r.summary.provinces + ' prov. · ' + r.summary.imperialCount + ' capitals</span>' +
        '<b class="end-score">' + r.score + '</b></div>';
    }).join('');
    const st = G.stats || {};
    const html = modalHead('Campaign Ended · Turn ' + over.turn, title) +
      '<div class="modal-body">' +
        '<div class="end-banner ' + (won ? 'victory' : 'defeat') + '">' + (won ? '♛ Victory' : 'Defeat') + '</div>' +
        '<p class="end-reason">' + esc(over.reason) + '</p>' +
        '<div class="section-title">Final Score</div><div class="end-table">' + rows + '</div>' +
        '<div class="end-stats-row"><span>Battles won <b>' + (st.battlesWon || 0) + '</b></span><span>Battles lost <b>' + (st.battlesLost || 0) + '</b></span><span>Provinces taken <b>' + (st.captures || 0) + '</b></span></div>' +
      '</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Survey the Map</button><button type="button" class="btn primary" data-action="to-title">New Campaign</button></div>';
    openModal({ modalClass: 'modal-end ' + (won ? 'is-victory' : 'is-defeat'), closable: true, kind: 'end', html });
  }

  // ---------- Actions ----------
  function executeMove(destId) {
    if (!G || G.over) return;
    const army = G.armies.find(a => a.id === sel.army);
    if (!army) return;
    const res = E.moveArmy(G, army.id, destId);
    if (!res.ok) { toast(res.error || 'The army cannot march there.', 'error'); refreshAll(); return; }
    map.markDirty();
    if (res.kind === 'battle') {
      map.addBattleEffect(destId);
      const still = G.armies.find(a => a.id === army.id);
      if (still) selectArmy(still.id);
      else { sel.army = null; sel.prov = destId; moves = []; map.setSelection(destId, null, []); refreshAll(); }
      saveGame(true);
      openBattleModal(res.battle, () => {
        if (!G) return;
        if (G.over) showEndModal(G.over);
        else refreshAll();
      });
    } else {
      const pd = D.PROVINCE_MAP[destId];
      if (res.merged) toast('Armies united at ' + pd.name + (res.excess ? ' · ' + fmt(res.excess) + ' men sent to reserves' : '') + '.', 'good');
      else toast('Army marches to ' + pd.name + '.', 'info');
      if (G.armies.find(a => a.id === army.id)) selectArmy(army.id);
      else { clearSelection(); refreshAll(); }
      saveGame(true);
    }
  }

  function doRecruit(kind) {
    if (!G || G.over || !sel.prov) return;
    const pd = D.PROVINCE_MAP[sel.prov];
    const res = E.recruit(G, sel.prov, kind);
    if (!res.ok) { toast(res.reason || 'You cannot levy troops here.', 'error'); refreshAll(); return; }
    toast((kind === 'foot' ? '2,000 spearmen levied' : '1,000 horsemen raised') + ' at ' + pd.name + '.', 'good');
    refreshAll(); saveGame(true);
  }

  function doBuild(kind) {
    if (!G || G.over || !sel.prov) return;
    const pd = D.PROVINCE_MAP[sel.prov];
    const res = E.build(G, sel.prov, kind);
    if (!res.ok) { toast(res.reason || 'No work can begin here.', 'error'); refreshAll(); return; }
    toast((kind === 'walls' ? 'New walls rise at ' : 'A new agora opens at ') + pd.name + '.', 'good');
    refreshAll(); saveGame(true);
  }

  function doDiplo(action, target) {
    if (!G || G.over) return;
    const res = E.playerDiplomacy(G, action, target);
    if (!res.ok) { toast(res.error || 'The envoy fails.', 'error'); return; }
    toast(res.message || 'The envoy has done his work.', 'good');
    refreshAll();
    saveGame(true);
    if (G.over) { closeModal(true); showEndModal(G.over); return; }
    openDiplomacyModal(true);
  }

  function chooseEvent(index) {
    if (!G) return;
    const res = E.applyEventChoice(G, index);
    if (!res.ok) { toast('That choice is not possible.', 'error'); return; }
    closeModal(true);
    refreshAll(); saveGame(true);
    const extra = res.summary && res.summary.length ? ': ' + res.summary.join(', ') : '';
    toast('Event resolved' + extra + '.', 'good');
    if (G.over) showEndModal(G.over);
  }

  function onEndTurn() {
    if (!G || G.over) return;
    if (G.pendingEvent) { openEventModal(); return; }
    closeDrawers();
    const res = E.endTurn(G);
    clearSelection();
    map.markDirty();
    refreshAll();
    saveGame(true);
    if (res.over) { showEndModal(res.over); return; }
    const report = res.report || [];
    if (report.length) openReportModal(report, () => { if (G && G.pendingEvent) openEventModal(); });
    else if (G.pendingEvent) openEventModal();
  }

  // ---------- Start / load / title ----------
  function enterGameplay(state) {
    G = state;
    closeModal(true);
    closeDrawers();
    document.body.classList.remove('title-open');
    const ts = $('#title-screen'); if (ts) ts.classList.add('hidden');
    if (map) { map.resize(); map.setGame(G); map.markDirty(); }
  }

  function startNewGame(faction) {
    const fac = faction || sel.faction || 'antigonus';
    const seed = ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
    G = E.newGame(fac, seed);
    E.beginPlayerTurn(G);
    sel = { prov: null, army: null, faction: fac };
    moves = [];
    enterGameplay(G);
    if (map) map.resetView();
    const seat = E.seatProvince(G, G.player);
    if (seat) selectProvince(seat.id); else refreshAll(true);
    saveGame(true);
    setTimeout(() => { if (G) map.resize(); }, 60);
  }

  function loadGame() {
    const saved = readSave();
    if (!saved) { toast('No saved campaign was found.', 'error'); updateContinueButton(); return; }
    G = saved.state;
    sel = { prov: null, army: null, faction: G.player };
    moves = [];
    enterGameplay(G);
    const seat = E.seatProvince(G, G.player);
    if (seat) selectProvince(seat.id);
    if (G.over) showEndModal(G.over);
    else if (G.pendingEvent) openEventModal();
    else toast('Campaign restored — ' + dateLabel(G.turn) + '.', 'good');
  }

  function toTitle() {
    closeModal(true);
    closeDrawers();
    if (G) saveGame(true);
    G = null; sel.prov = null; sel.army = null; moves = [];
    if (map) { map.setGame(null); map.resetView(); map.markDirty(); }
    document.body.classList.add('title-open');
    const ts = $('#title-screen'); if (ts) ts.classList.remove('hidden');
    $('#resource-strip').innerHTML = ''; $('#date-chip').innerHTML = '';
    $('#realm-card').innerHTML = ''; $('#objective-card').innerHTML = ''; $('#army-list').innerHTML = '';
    $('#left-foot').innerHTML = ''; $('#detail-content').innerHTML = ''; $('#map-ribbon').innerHTML = '';
    $('#turn-hint').textContent = ''; $('#end-turn-label').textContent = 'End Season'; $('#end-turn-sub').textContent = '';
    updateContinueButton(); renderTitle();
    const titleEl = $('#title-screen'); if (titleEl) titleEl.scrollTop = 0;
  }

  // ---------- Event wiring ----------
  function handleAction(action, el) {
    const ds = el.dataset || {};
    switch (action) {
      case 'pick-faction': sel.faction = ds.faction; updateTitleSelection(); break;
      case 'start-game': startNewGame(); break;
      case 'load-game': loadGame(); break;
      case 'open-help': openHelpModal(); break;
      case 'open-diplomacy': if (G) openDiplomacyModal(); break;
      case 'open-chronicle': if (G) openChronicleModal('all'); break;
      case 'close-modal': closeModal(); break;
      case 'close-drawers': closeDrawers(); break;
      case 'toggle-left': { const on = document.body.classList.toggle('left-open'); document.body.classList.remove('right-open'); if (on) renderLeftFoot(); break; }
      case 'toggle-right': { document.body.classList.toggle('right-open'); document.body.classList.remove('left-open'); break; }
      case 'mobile-end': closeDrawers(); onEndTurn(); break;
      case 'end-turn': onEndTurn(); break;
      case 'save-game': saveGame(false); break;
      case 'to-title': toTitle(); break;
      case 'select-army': if (G) { selectArmy(ds.army, { pan: true }); closeDrawers(); } break;
      case 'select-province': if (G) { selectProvince(ds.prov, { pan: true }); } break;
      case 'move-to': if (G) executeMove(ds.dest); break;
      case 'recruit': doRecruit(ds.kind); break;
      case 'build': doBuild(ds.kind); break;
      case 'diplo-action': doDiplo(ds.diplo, ds.target); break;
      case 'choose-event': chooseEvent(Number(ds.index)); break;
      case 'chronicle-filter': openChronicleModal(ds.filter, false); break;
      case 'zoom-in': if (map) map.zoomBy(1.2); break;
      case 'zoom-out': if (map) map.zoomBy(0.833); break;
      case 'zoom-fit': if (map) map.resetView(); break;
    }
  }

  function onMapClick(info) {
    if (!G || !info) return;
    if (sel.army && !G.over) {
      const a = G.armies.find(x => x.id === sel.army);
      if (a && a.faction === G.player) {
        const mv = moves.find(m => m.id === info.provinceId);
        if (mv) {
          if (mv.allowed) { executeMove(info.provinceId); return; }
          toast(mv.reason || 'That province cannot be entered.', 'error'); return;
        }
      }
    }
    if (info.armyId) { selectArmy(info.armyId); closeDrawers(); return; }
    if (info.provinceId) { selectProvince(info.provinceId); closeDrawers(); return; }
  }
  function onMapEmpty() {
    if (!G || G.over) return;
    clearSelection(); refreshAll();
  }

  function onKey(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { if (modalState) closeModal(); else closeDrawers(); return; }
    if (modalState) return;
    if (document.body.classList.contains('title-open') || !G) return;
    const k = e.key.toLowerCase();
    if (k === 'd') { e.preventDefault(); openDiplomacyModal(); }
    else if (k === 'c') { e.preventDefault(); openChronicleModal('all'); }
    else if (k === 'h' || k === '?') { e.preventDefault(); openHelpModal(); }
    else if (k === '+' || k === '=') map.zoomBy(1.16);
    else if (k === '-' || k === '_') map.zoomBy(0.86);
    else if (k === '0' || k === 'f') map.resetView();
  }

  function init() {
    map = new DG.MapView($('#map-canvas'));
    map.on({ onClick: onMapClick, onEmpty: onMapEmpty });
    renderTitle();
    updateContinueButton();
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      if (el.disabled) return;
      handleAction(el.dataset.action, el);
    });
    const overlay = $('#modal-overlay');
    overlay.addEventListener('mousedown', (e) => { if (e.target.id === 'modal-overlay') closeModal(); });
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => { if (map) map.resize(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
