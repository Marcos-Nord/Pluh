/* Artificial intelligence for the rival Successors */
(function (root) {
  'use strict';
  const DG = root.DG = root.DG || {};
  const D = DG.DATA, E = DG.ENGINE, AI = DG.AI = DG.AI || {};

  function borderPairs(state, f) {
    const mine = new Set(E.provincesOf(state, f).map(p => p.id));
    const targets = new Set();
    mine.forEach(id => (DG.geo.adjacency[id] || []).forEach(n => { if (!mine.has(n)) targets.add(n); }));
    return targets;
  }
  function adjacentMajors(state, f) {
    const owners = new Set();
    borderPairs(state, f).forEach(pid => { const o = state.provinces[pid].owner; if (o !== 'free' && o !== f) owners.add(o); });
    return Array.from(owners);
  }
  function coalitionPower(state, f, attacker) {
    let p = E.militaryPower(state, f);
    D.FACTION_ORDER.forEach(c => {
      if (c === f || c === attacker) return;
      const fac = state.factions[c];
      if (!fac || !fac.alive) return;
      if (E.areAllied(state, c, f) && !E.areAllied(state, c, attacker)) p += E.militaryPower(state, c) * 0.9;
    });
    return p;
  }

  function aiDiplomacy(state, f) {
    const me = state.factions[f];
    const myWars = E.majorFactions(state).filter(x => x !== f && E.isAtWar(state, f, x));
    const power = E.militaryPower(state, f);

    // 1. Make peace in long, indecisive wars against other AI powers
    myWars.forEach(t => {
      if (t === state.player) return;
      const d = E.getDip(state, f, t);
      const dur = state.turn - (d.warSince || state.turn);
      if ((dur >= 7 && E.nextRand(state) < 0.22) || (dur >= 12 && E.nextRand(state) < 0.45)) {
        d.war = false; d.warSince = 0; d.truceUntil = state.turn + 10; d.relation = Math.min(100, d.relation + 10);
        E.addLog(state, D.FACTIONS[f].name + ' and ' + D.FACTIONS[t].name + ' conclude a truce.', 'diplomacy');
      }
    });

    // 2. Alliances between AI powers
    D.FACTION_ORDER.forEach(t => {
      if (t === f || t === state.player) return;
      if (!state.factions[t].alive) return;
      const d = E.getDip(state, f, t);
      if (!d || d.war || d.allied) return;
      if (d.relation >= 55 && E.nextRand(state) < 0.07) {
        d.allied = true; d.truceUntil = 0;
        E.addLog(state, D.FACTIONS[f].name + ' and ' + D.FACTIONS[t].name + ' swear an alliance.', 'diplomacy');
      }
    });

    // 3. Declare war on weaker neighbours
    const warCountNow = E.majorFactions(state).filter(x => x !== f && E.isAtWar(state, f, x)).length;
    const maxWars = state.turn < 8 ? 1 : 2;
    if (warCountNow < maxWars) {
      const neighbours = adjacentMajors(state, f);
      let best = null;
      neighbours.forEach(t => {
        const tf = state.factions[t];
        if (!tf || !tf.alive) return;
        const d = E.getDip(state, f, t);
        if (!d || d.war || d.allied || state.turn < d.truceUntil) return;
        if (t === state.player && state.turn < 6) return;
        if (d.relation > -14) return;
        const targetCoalition = coalitionPower(state, t, f);
        const ratio = power / Math.max(1, targetCoalition);
        if (ratio < 1.22) return;
        const chance = 0.055 + Math.min(0.09, state.turn * 0.002) + (t === state.player ? -0.015 : 0.0);
        if (E.nextRand(state) > chance) return;
        const score = ratio + (t === state.player ? 0 : 0.1);
        if (!best || score > best.score) best = { t, score };
      });
      if (best) {
        const res = E.declareWar(state, f, best.t, false);
        if (res.ok) {
          E.addLog(state, D.FACTIONS[f].realm + ' masses its armies on your frontier.', 'war', true);
        }
      }
    }
  }

  function aiBuild(state, f) {
    const fac = state.factions[f];
    const owned = E.provincesOf(state, f);
    // Walls: seat first, then border provinces.
    if (fac.gold >= 150) {
      const border = new Set(adjacentMajors(state, f));
      const cands = owned.filter(p => state.provinces[p.id].walls < 3 && state.provinces[p.id].builtTurn !== state.turn)
        .sort((a, b) => {
          const sa = (state.provinces[a.id].walls === 0 ? 8 : 0) + (a.capital || a.imperial ? 6 : 0) + (border.has(state.provinces[a.id].owner) ? 0 : 0) + (D.TERRAIN[a.terrain].def * 6) - state.provinces[a.id].walls * 3;
          const sb = (state.provinces[b.id].walls === 0 ? 8 : 0) + (b.capital || b.imperial ? 6 : 0) + (D.TERRAIN[b.terrain].def * 6) - state.provinces[b.id].walls * 3;
          return sb - sa;
        });
      // prefer capitals and threatened provinces
      const cap = cands.find(p => p.capital || p.imperial) || cands[0];
      if (cap) {
        const cost = E.wallCost(state, cap.id);
        if (fac.gold - cost >= 60) {
          fac.gold -= cost; state.provinces[cap.id].walls++; state.provinces[cap.id].builtTurn = state.turn;
          E.addLog(state, D.FACTIONS[f].name + ' strengthens the walls of ' + cap.name + '.', 'build');
        }
      }
    }
    if (fac.gold >= 190) {
      const cands = owned.filter(p => state.provinces[p.id].agora < 3 && state.provinces[p.id].builtTurn !== state.turn)
        .sort((a, b) => (b.income + (b.capital ? 4 : 0) + state.provinces[b.id].agora * 3) - (a.income + (a.capital ? 4 : 0) + state.provinces[a.id].agora * 3));
      const pick = cands[0];
      if (pick) {
        const cost = E.agoraCost(state, pick.id);
        if (fac.gold - cost >= 90) {
          fac.gold -= cost; state.provinces[pick.id].agora++; state.provinces[pick.id].builtTurn = state.turn;
          E.addLog(state, D.FACTIONS[f].name + ' builds a new agora at ' + pick.name + '.', 'build');
        }
      }
    }
  }

  function aiRecruit(state, f) {
    const fac = state.factions[f];
    const owned = E.provincesOf(state, f);
    if (!owned.length) return;
    const summary = E.factionSummary(state, f);
    const atWar = E.majorFactions(state).some(x => x !== f && E.isAtWar(state, f, x));
    const target = 7000 + 1500 * summary.provinces + (atWar ? 4500 : 0);
    const maxLevies = atWar ? 3 : 2;
    let levies = 0;
    // Where to recruit: seat / existing armies / border provinces first
    const border = borderPairs(state, f);
    const order = owned.slice().sort((a, b) => {
      const sa = (a.capital || a.imperial ? 9 : 0) + (border.has(a.id) ? 5 : 0) + (E.armyAt(state, a.id, f) ? 3 : 0);
      const sb = (b.capital || b.imperial ? 9 : 0) + (border.has(b.id) ? 5 : 0) + (E.armyAt(state, b.id, f) ? 3 : 0);
      return sb - sa;
    });
    for (const p of order) {
      if (levies >= maxLevies) break;
      if (state.provinces[p.id].recruitedTurn === state.turn) continue;
      // peace-time recruitment: save some silver and don't bloat
      if (!atWar && summary.troops + levies * 1600 >= target) break;
      const reserve = atWar ? 25 : 85;
      if (fac.gold < reserve + 45) break;
      const army = E.armyAt(state, p.id, f);
      if (army && army.troops >= E.ARMY_CAP - 1000) continue;
      // cavalry share around 18-25%
      const wantHorse = summary.troops > 0 && (summary.troops * 0.22 > E.armiesOf(state, f).reduce((s, a) => s + a.horse, 0));
      let kind = wantHorse ? 'horse' : 'foot';
      if (kind === 'horse' && (fac.manpower < 700 || fac.gold < reserve + 65)) kind = 'foot';
      if (kind === 'foot' && (fac.manpower < 2000 || fac.gold < reserve + 45)) { kind = 'horse'; if (fac.manpower < 700 || fac.gold < reserve + 65) continue; }
      const before = armiesOfTroops(state, f);
      const armyNew = E.recruitFor(state, f, p.id, kind, true);
      if (armyNew) {
        const gained = armiesOfTroops(state, f) - before;
        summary.troops += gained;
        levies++;
        E.addLog(state, D.FACTIONS[f].name + ' musters ' + E.fmtNum(gained) + ' men at ' + p.name + '.', 'war');
      }
    }
  }
  function armiesOfTroops(state, f) { return E.armiesOf(state, f).reduce((s, a) => s + a.troops, 0); }

  function computeFrontDistance(state, f) {
    const mine = E.provincesOf(state, f).map(p => p.id);
    const mineSet = new Set(mine);
    const hostile = new Set();
    D.FACTION_ORDER.forEach(o => { if (o !== f && state.factions[o]?.alive && E.isAtWar(state, f, o)) hostile.add(o); });
    hostile.add('free');
    const frontier = new Set();
    D.PROVINCES.forEach(p => {
      if (mineSet.has(p.id)) return;
      if (hostile.has(state.provinces[p.id].owner)) frontier.add(p.id);
    });
    const dist = {};
    const queue = [];
    mine.forEach(id => {
      const adj = DG.geo.adjacency[id] || [];
      if (adj.some(n => frontier.has(n))) { dist[id] = 0; queue.push(id); }
      else dist[id] = Infinity;
    });
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      (DG.geo.adjacency[cur] || []).forEach(n => {
        if (mineSet.has(n) && dist[n] > dist[cur] + 1) { dist[n] = dist[cur] + 1; queue.push(n); }
      });
    }
    return { dist, frontier, mineSet, hostile };
  }

  function aiMilitary(state, f) {
    const { dist, frontier } = computeFrontDistance(state, f);
    const atWarWithMajor = E.majorFactions(state).some(x => x !== f && E.isAtWar(state, f, x));
    let guard = 0;
    for (let pass = 0; pass < 3 && guard < 24; pass++) {
      const armies = E.armiesOf(state, f).filter(a => a.moves > 0).sort((a, b) => b.troops - a.troops);
      if (!armies.length) break;
      let anyActed = false;
      for (const army of armies) {
        guard++;
        if (state.over) return;
        if (!state.armies.includes(army) || army.moves <= 0) continue;
        const options = E.availableMoves(state, army.id).filter(m => m.allowed);
        // 1. Score attacks
        let bestAttack = null;
        options.forEach(m => {
          if (m.kind !== 'attack' || !m.est) return;
          const ps = state.provinces[m.id], pd = D.PROVINCE_MAP[m.id];
          const chance = m.est.winChance;
          const threshold = ps.owner === 'free' ? (atWarWithMajor ? 58 : 66) : 56;
          if (chance < threshold) return;
          let score = chance * 1.0 + pd.income * 1.5 + (pd.capital ? 18 : 0) + (pd.imperial ? 14 : 0) + (ps.owner === 'free' ? 0 : 7);
          // free land is valuable when no war is on; during war prioritize enemies
          if (atWarWithMajor && ps.owner === 'free') score -= 10;
          // finishing a weakened faction or taking an undefended province is attractive
          if (!m.est.defArmy) score += 6;
          if (ps.owner === 'free' && state.turn < 4) score -= 8; // don't ignore real wars in the opening
          score += E.nextRand(state) * 6;
          if (!bestAttack || score > bestAttack.score) bestAttack = { m, score };
        });
        if (bestAttack) {
          const res = E.moveArmy(state, army.id, bestAttack.m.id);
          if (res.ok) anyActed = true;
          if (state.over) return;
          continue;
        }
        // 2. Move toward the nearest frontier
        const curDist = dist[army.prov] === undefined ? Infinity : dist[army.prov];
        if (curDist === 0 || curDist === Infinity) continue;
        const moves = options.filter(m => m.kind === 'move' && dist[m.id] < curDist).sort((a, b) => dist[a.id] - dist[b.id]);
        if (moves.length) {
          const res = E.moveArmy(state, army.id, moves[0].id);
          if (res.ok) anyActed = true;
        }
      }
      if (!anyActed) break;
    }
  }

  AI.takeTurn = function (state, f) {
    const fac = state.factions[f];
    if (!fac || !fac.alive || state.over) return;
    fac.envoyUsed = false;
    E.resetArmiesForTurn(state, f, 0);
    E.collectIncome(state, f);
    aiDiplomacy(state, f);
    if (state.over) return;
    aiBuild(state, f);
    aiRecruit(state, f);
    aiMilitary(state, f);
  };
})(typeof window !== 'undefined' ? window : globalThis);
