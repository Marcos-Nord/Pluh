/* Core rules engine for Diadochi. No DOM dependencies — also runs under Node for tests. */
(function (root) {
  'use strict';
  const DG = root.DG = root.DG || {};
  const D = DG.DATA;
  const E = DG.ENGINE = DG.ENGINE || {};

  const ARMY_CAP = 30000;
  const MANPOWER_CAP = 80000;
  const COLONY = ['Agesilaus', 'Leonnatus', 'Ariston', 'Hipparchus', 'Theodorus', 'Menon', 'Cleombrotus', 'Diodorus', 'Nicander', 'Lysanias', 'Pythias', 'Eudemus', 'Straton', 'Hegesander', 'Menoetas'];
  const CAPTAIN_MARTIAL = 3;

  // ---------- RNG ----------
  function nextRand(state) {
    let x = state.rng | 0;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x |= 0;
    state.rng = x;
    return ((x >>> 0) % 1000000) / 1000000;
  }

  // ---------- Dates ----------
  function dateForTurn(turn) {
    const season = D.SEASONS[(turn - 1) % 4];
    const year = D.START_YEAR - Math.floor((turn - 1) / 4);
    return { season, year, label: season + ' ' + year + ' BC', short: season.slice(0, 3) + ' ' + year };
  }
  function seasonWheel(turn) { return (turn - 1) % 4; }

  // ---------- Diplomacy keys ----------
  function pairKey(a, b) {
    const ia = D.FACTION_ORDER.indexOf(a), ib = D.FACTION_ORDER.indexOf(b);
    return ia < ib ? a + '|' + b : b + '|' + a;
  }
  function getDip(state, a, b) {
    if (a === b) return null;
    return state.diplomacy[pairKey(a, b)];
  }
  function isAtWar(state, a, b) {
    if (a === b) return false;
    if (a === 'free' || b === 'free') return true;
    const d = getDip(state, a, b);
    return !!(d && d.war);
  }
  function areAllied(state, a, b) {
    if (a === b) return false;
    if (a === 'free' || b === 'free') return false;
    const d = getDip(state, a, b);
    return !!(d && d.allied);
  }
  function hasTruce(state, a, b) {
    const d = getDip(state, a, b);
    return !!(d && d.truceUntil && state.turn < d.truceUntil);
  }
  function majorFactions(state) {
    return D.FACTION_ORDER.filter(f => state.factions[f] && state.factions[f].alive);
  }
  function provincesOf(state, f) {
    return D.PROVINCES.filter(p => state.provinces[p.id].owner === f);
  }
  function armiesOf(state, f) {
    return state.armies.filter(a => a.faction === f);
  }
  function armyAt(state, provId, faction) {
    return state.armies.find(a => a.prov === provId && a.faction === faction) || null;
  }
  function armiesAt(state, provId) {
    return state.armies.filter(a => a.prov === provId);
  }
  function seatProvince(state, f) {
    const owned = provincesOf(state, f);
    if (!owned.length) return null;
    return owned.find(p => p.capital) || owned.find(p => p.imperial) || owned.slice().sort((a, b) => b.income - a.income)[0];
  }
  function generalOf(state, army) {
    return army ? (state.generals[army.generalId] || { name: 'Unknown', epithet: '', martial: CAPTAIN_MARTIAL }) : null;
  }

  // ---------- Setup ----------
  const INITIAL_RELATIONS = {
    'antigonus|cassander': -28, 'antigonus|ptolemy': -32, 'antigonus|seleucus': -18, 'antigonus|lysimachus': -12, 'antigonus|eumenes': -85,
    'cassander|ptolemy': 8, 'cassander|seleucus': 4, 'cassander|lysimachus': 16, 'cassander|eumenes': -75,
    'ptolemy|seleucus': 22, 'ptolemy|lysimachus': 14, 'ptolemy|eumenes': 4,
    'seleucus|lysimachus': 14, 'seleucus|eumenes': -4,
    'lysimachus|eumenes': 0,
  };
  const INITIAL_WARS = [['antigonus', 'eumenes'], ['cassander', 'eumenes']];
  const START_RESOURCES = {
    antigonus: { gold: 260, manpower: 14000, renown: 28 },
    cassander: { gold: 280, manpower: 12000, renown: 24 },
    ptolemy: { gold: 320, manpower: 15000, renown: 22 },
    seleucus: { gold: 240, manpower: 11000, renown: 18 },
    lysimachus: { gold: 220, manpower: 9000, renown: 14 },
    eumenes: { gold: 200, manpower: 8500, renown: 16 },
  };

  E.newGame = function (playerFaction, seed) {
    seed = (seed === undefined ? Math.floor(Math.random() * 0x7fffffff) : seed) | 0;
    if (!seed) seed = 123456789;
    const state = {
      v: 1, rng: seed, turn: 1, player: playerFaction, over: null,
      factions: {}, provinces: {}, armies: [], generals: {}, diplomacy: {},
      nextArmyId: 1, nextGeneralId: 1, log: [], pendingEvent: null, usedEvents: [], triggeredTP: {},
      stats: { battlesWon: 0, battlesLost: 0, captures: 0, armiesLost: 0 },
      report: [], flags: { startYear: D.START_YEAR },
    };
    D.FACTION_ORDER.forEach(f => {
      state.factions[f] = {
        id: f, alive: true, kingship: false, envoyUsed: false, permanentAttack: 0,
        freeGenerals: [], gold: 0, manpower: 0, renown: 0,
      };
      Object.assign(state.factions[f], START_RESOURCES[f]);
    });
    D.PROVINCES.forEach(p => {
      state.provinces[p.id] = { owner: p.owner, walls: p.walls, agora: p.agora, recruitedTurn: 0, builtTurn: 0, capturedTurn: 0 };
    });
    // diplomacy
    for (let i = 0; i < D.FACTION_ORDER.length; i++) for (let j = i + 1; j < D.FACTION_ORDER.length; j++) {
      const a = D.FACTION_ORDER[i], b = D.FACTION_ORDER[j];
      state.diplomacy[pairKey(a, b)] = {
        relation: INITIAL_RELATIONS[pairKey(a, b)] ?? 0, war: false, warSince: 0, truceUntil: 0, allied: false,
      };
    }
    INITIAL_WARS.forEach(([a, b]) => {
      const d = getDip(state, a, b); d.war = true; d.warSince = 1; d.relation = Math.min(d.relation, -70);
    });
    // generals
    D.GENERALS.forEach(g => {
      state.generals[g.id] = { id: g.id, faction: g.faction, name: g.name, epithet: g.epithet, martial: g.martial, bio: g.bio };
      state.factions[g.faction].freeGenerals.push(g.id);
    });
    // armies
    D.START_ARMIES.forEach(sa => {
      const g = state.generals[sa.general];
      const army = {
        id: 'a' + (state.nextArmyId++), faction: sa.faction, generalId: sa.general, prov: sa.prov,
        troops: sa.troops, horse: sa.horse, morale: 85, moves: 2, moved: false,
      };
      state.armies.push(army);
      if (g) {
        const arr = state.factions[sa.faction].freeGenerals;
        const ix = arr.indexOf(sa.general); if (ix >= 0) arr.splice(ix, 1);
      }
    });
    E.addLog(state, 'The death of Alexander has left an empire without a master. Six wolves circle the throne.', 'world');
    E.addLog(state, 'You hold the seal of ' + D.FACTIONS[playerFaction].name + '. The game for the whole world begins.', 'info');
    state.initialSnapshot = null;
    return state;
  };

  // ---------- Logging ----------
  E.addLog = function (state, text, type, important) {
    state.log.push({ turn: state.turn, text, type: type || 'info', important: !!important });
    if (state.log.length > 500) state.log.splice(0, state.log.length - 500);
    if (important) state.report.push({ turn: state.turn, text, type: type || 'info' });
  };

  // ---------- Economy ----------
  E.provinceTax = function (state, provId, faction) {
    const pd = D.PROVINCE_MAP[provId], ps = state.provinces[provId];
    let tax = pd.income + 3 * ps.agora + (pd.capital ? 3 : 0);
    if (faction === 'ptolemy') tax *= 1.18;
    if (ps.capturedTurn && ps.capturedTurn === state.turn) tax *= 0.5; // recently sacked
    return Math.round(tax * 10) / 10;
  };
  E.incomeBreakdown = function (state, f) {
    let tax = 0, mp = 0;
    provincesOf(state, f).forEach(p => {
      tax += E.provinceTax(state, p.id, f);
      mp += p.manpower;
    });
    const income = Math.round(tax);
    const upkeep = armiesOf(state, f).reduce((s, a) => s + Math.ceil(a.troops * 0.0025), 0);
    return { income, upkeep, net: income - upkeep, manpowerIncome: Math.round(mp * 0.28) };
  };
  E.collectIncome = function (state, f) {
    const fac = state.factions[f];
    if (!fac || !fac.alive) return;
    const b = E.incomeBreakdown(state, f);
    fac.gold = Math.max(0, Math.round((fac.gold + b.net) * 10) / 10);
    fac.manpower = Math.min(MANPOWER_CAP, fac.manpower + b.manpowerIncome);
  };
  E.wallCost = function (state, provId) {
    const ps = state.provinces[provId], pd = D.PROVINCE_MAP[provId];
    const base = 70 + 30 * ps.walls;
    return Math.round(base * (pd.owner === 'cassander' ? 0.8 : 1));
  };
  E.agoraCost = function (state, provId) {
    const ps = state.provinces[provId];
    const fac = state.factions[ps.owner];
    const base = 60 + 25 * ps.agora;
    return Math.round(base * ((fac && fac.id === 'cassander') ? 0.8 : 1));
  };
  // Note: builder trait should belong to current OWNER, not original owner.
  function ownerOf(state, provId) { return state.provinces[provId].owner; }
  E.wallCost = function (state, provId) {
    const ps = state.provinces[provId];
    const base = 70 + 30 * ps.walls;
    return Math.round(base * (ownerOf(state, provId) === 'cassander' ? 0.8 : 1));
  };
  E.agoraCost = function (state, provId) {
    const ps = state.provinces[provId];
    const base = 60 + 25 * ps.agora;
    return Math.round(base * (ownerOf(state, provId) === 'cassander' ? 0.8 : 1));
  };

  E.factionSummary = function (state, f) {
    const owned = provincesOf(state, f);
    const armies = armiesOf(state, f);
    const b = E.incomeBreakdown(state, f);
    const capitals = D.IMPERIAL_CAPITALS.filter(id => state.provinces[id].owner === f);
    return {
      provinces: owned.length, troops: armies.reduce((s, a) => s + a.troops, 0), armies: armies.length,
      income: b.income, upkeep: b.upkeep, net: b.net, manpowerIncome: b.manpowerIncome,
      gold: state.factions[f].gold, manpower: state.factions[f].manpower, renown: state.factions[f].renown,
      imperialCount: capitals.length, imperial: capitals, hegemony: owned.length >= D.HEGEMONY_PROVINCES && capitals.length >= D.HEGEMONY_CAPITALS,
    };
  };
  E.scoreFaction = function (state, f) {
    const s = E.factionSummary(state, f);
    return Math.round(s.provinces * 3 + s.imperialCount * 6 + s.renown * 0.5 + s.gold / 100 + s.troops / 2000);
  };
  E.militaryPower = function (state, f) {
    return armiesOf(state, f).reduce((s, a) => s + a.troops * (0.6 + 0.4 * a.morale / 100), 0);
  };

  // ---------- Generals & armies ----------
  function makeCaptain(state, faction) {
    const used = new Set(Object.values(state.generals).map(g => g.name));
    const name = COLONY.find(n => !used.has(n)) || ('Hegesias ' + state.nextGeneralId);
    const id = 'cap_' + (state.nextGeneralId++);
    state.generals[id] = { id, faction, name, epithet: 'Mercenary Captain', martial: CAPTAIN_MARTIAL, bio: 'A captain of fortune promoted from the ranks.' };
    return id;
  }
  function bestGeneral(state, faction) {
    const fac = state.factions[faction];
    if (fac.freeGenerals.length) {
      let bestIx = 0;
      fac.freeGenerals.forEach((gid, i) => { if ((state.generals[gid]?.martial || 0) > (state.generals[fac.freeGenerals[bestIx]]?.martial || 0)) bestIx = i; });
      return fac.freeGenerals.splice(bestIx, 1)[0];
    }
    return makeCaptain(state, faction);
  }
  function releaseGeneral(state, generalId, keepInPool) {
    const g = state.generals[generalId];
    if (!g) return;
    if (keepInPool && state.factions[g.faction] && state.factions[g.faction].alive) {
      if (!state.factions[g.faction].freeGenerals.includes(generalId)) state.factions[g.faction].freeGenerals.push(generalId);
    } else {
      delete state.generals[generalId];
    }
  }
  E.createArmy = function (state, faction, provId, troops, horse, opts) {
    opts = opts || {};
    const generalId = opts.generalId || bestGeneral(state, faction);
    const army = {
      id: 'a' + (state.nextArmyId++), faction, generalId, prov: provId, troops: Math.round(troops), horse: Math.round(horse || 0),
      morale: opts.morale === undefined ? 78 : opts.morale, moves: opts.moves === undefined ? 2 : opts.moves, moved: false,
    };
    state.armies.push(army);
    return army;
  };
  function destroyArmy(state, army, opts) {
    opts = opts || {};
    const ix = state.armies.indexOf(army);
    if (ix >= 0) state.armies.splice(ix, 1);
    const g = state.generals[army.generalId];
    if (g) {
      const dieChance = opts.deathChance === undefined ? 0.4 : opts.deathChance;
      const dies = opts.alwaysRelease ? false : (nextRand(state) < dieChance);
      if (dies) delete state.generals[army.generalId];
      else if (state.factions[g.faction] && state.factions[g.faction].alive) {
        if (!state.factions[g.faction].freeGenerals.includes(g.id)) state.factions[g.faction].freeGenerals.push(g.id);
      } else delete state.generals[army.generalId];
    }
    if (army.faction === state.player && state.stats) state.stats.armiesLost++;
  }
  function mergeArmies(state, into, other) {
    // Merge `other` into `into`; keep the better commander. Returns excess men sent to reserves.
    const total = into.troops + other.troops;
    let excess = 0;
    if (total > ARMY_CAP) excess = total - ARMY_CAP;
    const keepInto = (state.generals[into.generalId]?.martial || 0) >= (state.generals[other.generalId]?.martial || 0);
    const newTroops = total - excess;
    const horseRatio = total > 0 ? (into.horse + other.horse) / total : 0;
    const newMorale = Math.round(((into.morale * into.troops) + (other.morale * other.troops)) / Math.max(1, total)) || into.morale;
    into.troops = newTroops;
    into.horse = Math.round(newTroops * horseRatio);
    into.morale = newMorale;
    if (!keepInto) {
      releaseGeneral(state, into.generalId, true);
      into.generalId = other.generalId;
    } else {
      releaseGeneral(state, other.generalId, true);
    }
    const ix = state.armies.indexOf(other);
    if (ix >= 0) state.armies.splice(ix, 1);
    if (excess > 0) {
      state.factions[into.faction].manpower = Math.min(MANPOWER_CAP, state.factions[into.faction].manpower + Math.round(excess * 0.7));
    }
    return excess;
  }

  // ---------- Combat ----------
  function garrisonTroopsFor(state, provId) {
    const ps = state.provinces[provId];
    return (ps.owner === 'free' ? 900 : 500) + ps.walls * 650;
  }
  function armyPower(state, army, mode, terrain) {
    if (!army || army.troops <= 0) return 0;
    const g = state.generals[army.generalId];
    const martial = g ? g.martial : CAPTAIN_MARTIAL;
    const cav = army.faction === 'seleucus' ? 0.34 : 0.22;
    const cavShare = army.troops > 0 ? army.horse / army.troops : 0;
    let p = army.troops * (1 + cav * cavShare) * (0.86 + 0.035 * martial) * (0.65 + 0.35 * (army.morale / 100));
    if (army.faction === 'eumenes') p *= 1.10;
    const facState = state.factions[army.faction];
    if (facState && facState.permanentAttack) p *= (1 + facState.permanentAttack);
    if (mode === 'attack' && army.faction === 'antigonus') p *= 1.12;
    if (mode === 'defend' && army.faction === 'lysimachus' && (terrain === 'hills' || terrain === 'mountains')) p *= 1.25;
    return p;
  }
  E.defenseProfile = function (state, provId, defArmy) {
    const pd = D.PROVINCE_MAP[provId], ps = state.provinces[provId];
    const terrain = pd.terrain;
    const defBonus = D.TERRAIN[terrain].def + ps.walls * 0.09;
    const mult = 1 + defBonus;
    const gTroops = garrisonTroopsFor(state, provId);
    const garrisonPower = gTroops * mult * 0.72;
    const armyBase = (defArmy && defArmy.troops > 0) ? armyPower(state, defArmy, 'defend', terrain) : 0;
    const armyDef = armyBase * mult;
    return {
      province: provId, owner: ps.owner, terrain, walls: ps.walls, terrainDef: D.TERRAIN[terrain].def, defBonus,
      armyPower: armyDef, armyBase, garrisonTroops: gTroops, garrisonPower, total: armyDef + garrisonPower, defArmyExists: !!(defArmy && defArmy.troops > 0),
    };
  };
  function winProbability(adv) {
    if (adv >= 1.1 / 0.9) return 1;
    if (adv <= 0.9 / 1.1) return 0;
    let p = 0; const N = 120;
    for (let i = 0; i < N; i++) {
      const a = 0.9 + 0.2 * (i + 0.5) / N;
      const t = (adv * a - 0.9) / 0.2;
      p += Math.max(0, Math.min(1, t)) / N;
    }
    return p;
  }
  E.estimateBattle = function (state, attacker, provId) {
    const ps = state.provinces[provId];
    const defArmy = armyAt(state, provId, ps.owner);
    const dp = E.defenseProfile(state, provId, defArmy);
    const atkBase = armyPower(state, attacker, 'attack', null);
    const chance = winProbability(atkBase / Math.max(1, dp.total));
    let label, tone;
    if (chance >= 0.92) { label = 'Certain victory'; tone = 'great'; }
    else if (chance >= 0.72) { label = 'Favourable'; tone = 'good'; }
    else if (chance >= 0.45) { label = 'Even match'; tone = 'even'; }
    else if (chance >= 0.2) { label = 'Uphill fight'; tone = 'bad'; }
    else { label = 'Desperate'; tone = 'awful'; }
    return {
      province: provId, atkBase, defProfile: dp, winChance: Math.round(chance * 100), label, tone,
      defArmy: defArmy ? { id: defArmy.id, faction: defArmy.faction, generalId: defArmy.generalId, troops: defArmy.troops, horse: defArmy.horse, morale: defArmy.morale } : null,
      garrisonTroops: dp.garrisonTroops,
    };
  };
  function applyLosses(army, frac) {
    const before = army.troops;
    const killed = Math.min(before - 100 > 0 ? before - 100 : Math.floor(before * 0.9), Math.round(before * frac));
    const loss = Math.max(0, Math.min(before, killed));
    const horseLoss = before > 0 ? Math.round(army.horse * (loss / before)) : 0;
    army.troops = Math.max(0, before - loss);
    army.horse = Math.max(0, army.horse - horseLoss);
    return before - army.troops;
  }
  function retreatProvince(state, army, fromProvId) {
    const adj = DG.geo.adjacency[fromProvId] || [];
    const candidates = adj.filter(id => state.provinces[id].owner === army.faction && !armiesAt(state, id).some(a => a.faction !== army.faction));
    // prefer empty province, then any
    candidates.sort((a, b) => (armiesAt(state, a).length - armiesAt(state, b).length));
    return candidates[0] || null;
  }
  function applyBattle(state, attacker, destId) {
    const destDef = D.PROVINCE_MAP[destId], destPs = state.provinces[destId];
    const defOwner = destPs.owner;
    const defArmy = armyAt(state, destId, defOwner);
    const originId = attacker.prov;
    const dp = E.defenseProfile(state, destId, defArmy);
    const atkBase = armyPower(state, attacker, 'attack', null);
    const atkRoll = 0.9 + nextRand(state) * 0.2;
    const defRoll = 0.9 + nextRand(state) * 0.2;
    const atkEff = atkBase * atkRoll, defEff = dp.total * defRoll;
    const attackerWon = atkEff > defEff;
    const ratio = defEff / Math.max(1, atkEff);
    const r = nextRand(state);
    const result = {
      province: destId, provName: destDef.name, attackerFaction: attacker.faction, defenderFaction: defOwner,
      attackerGeneral: generalOf(state, attacker), defenderGeneral: defArmy ? generalOf(state, defArmy) : null,
      atkBase: Math.round(atkBase), defBase: Math.round(dp.total), atkEff: Math.round(atkEff), defEff: Math.round(defEff),
      winChance: Math.round(winProbability(atkBase / Math.max(1, dp.total)) * 100),
      attackerBefore: attacker.troops, defenderBefore: defArmy ? defArmy.troops : 0, garrison: dp.garrisonTroops,
      attackerLosses: 0, defenderLosses: 0, defenderRetreat: null, defenderDestroyed: false, captured: false,
      winner: attackerWon ? 'attacker' : 'defender', generalDied: null, important: (attacker.faction === state.player || defOwner === state.player),
    };
    if (attackerWon) {
      const atkFrac = Math.min(0.36, 0.07 + 0.17 * Math.min(ratio, 1.3) + r * 0.05);
      const defFrac = Math.min(0.58, 0.25 + 0.20 * Math.min(1 / Math.max(0.01, ratio) - 1, 1.2) + r * 0.06);
      result.attackerLosses = applyLosses(attacker, atkFrac);
      attacker.morale = Math.min(100, attacker.morale + 4);
      if (defArmy) {
        result.defenderLosses = applyLosses(defArmy, defFrac);
        defArmy.morale = Math.max(15, defArmy.morale - 12);
        if (defArmy.troops < 100) {
          result.defenderDestroyed = true; result.defenderLosses += defArmy.troops;
          const g = generalOf(state, defArmy); result.generalDied = g.name;
          destroyArmy(state, defArmy, { deathChance: 0.45 });
        } else {
          const ret = retreatProvince(state, defArmy, destId);
          if (ret) {
            const other = armyAt(state, ret, defArmy.faction);
            defArmy.prov = ret;
            if (other) mergeArmies(state, other, defArmy);
            defArmy.moves = 0; defArmy.moved = true;
            result.defenderRetreat = ret;
          } else {
            result.defenderDestroyed = true; result.defenderLosses += defArmy.troops;
            const g = generalOf(state, defArmy); result.generalDied = g.name;
            destroyArmy(state, defArmy, { deathChance: 0.45 });
          }
        }
      }
      attacker.moves = 0; attacker.moved = true; attacker.prov = destId;
      result.captured = captureProvince(state, destId, attacker.faction, defOwner, { army: attacker });
    } else {
      const inv = 1 / Math.max(0.01, ratio); // atkEff / defEff
      const atkFrac = Math.min(0.58, 0.25 + 0.20 * Math.min(inv - 1, 1.2) + r * 0.06);
      const defFrac = Math.min(0.36, 0.07 + 0.17 * Math.min(inv, 1.3) + r * 0.05);
      result.attackerLosses = applyLosses(attacker, atkFrac);
      attacker.morale = Math.max(15, attacker.morale - 12);
      attacker.moves = 0; attacker.moved = true;
      if (defArmy) {
        result.defenderLosses = applyLosses(defArmy, defFrac);
        defArmy.morale = Math.min(100, defArmy.morale + 4);
      }
    }
    // Renown for the victor
    const winnerFaction = attackerWon ? attacker.faction : defOwner;
    if (state.factions[winnerFaction]) state.factions[winnerFaction].renown += attackerWon ? 3 : 2;
    if (state.stats) {
      if (attacker.faction === state.player) { if (attackerWon) state.stats.battlesWon++; else state.stats.battlesLost++; }
      if (defOwner === state.player) { if (!attackerWon) state.stats.battlesWon++; else state.stats.battlesLost++; }
    }
    // Chronicle text
    const atkName = D.FACTIONS[attacker.faction].name, defName = defOwner === 'free' ? 'the Independent lords' : D.FACTIONS[defOwner].name;
    const verb = attackerWon ? 'defeated' : 'was repulsed by';
    const lossesText = 'Losses: ' + atkName + ' ' + fmtNum(result.attackerLosses) + (defArmy ? ', ' + defName + ' ' + fmtNum(result.defenderLosses) : '') + '.';
    E.addLog(state, 'Battle of ' + destDef.name + ': ' + atkName + ' ' + verb + ' ' + defName + '. ' + lossesText +
      (result.captured ? destDef.name + ' is taken!' : '') +
      (result.defenderRetreat ? ' The defeated army falls back to ' + D.PROVINCE_MAP[result.defenderRetreat].name + '.' : '') +
      (result.defenderDestroyed && defArmy ? ' The defending army is destroyed.' : ''),
      attackerWon ? (attacker.faction === state.player ? 'victory' : (defOwner === state.player ? 'defeat' : 'war')) : (defOwner === state.player ? 'victory' : (attacker.faction === state.player ? 'defeat' : 'war')), result.important);
    return result;
  }
  function fmtNum(n) { return Math.round(n).toLocaleString('en-US'); }
  E.fmtNum = fmtNum;

  function captureProvince(state, provId, newOwner, oldOwner, opts) {
    const pd = D.PROVINCE_MAP[provId], ps = state.provinces[provId];
    ps.owner = newOwner; ps.capturedTurn = state.turn; ps.recruitedTurn = 0; ps.builtTurn = 0;
    if (oldOwner === 'free') { /* free lords have no faction */ }
    let renownGain = 4 + (pd.capital ? 4 : 0) + (pd.imperial ? 8 : 0);
    if (oldOwner !== 'free' && state.factions[oldOwner]) {
      const remaining = provincesOf(state, oldOwner).length;
      if (remaining === 0) eliminateFaction(state, oldOwner, newOwner);
    }
    if (state.factions[newOwner]) {
      state.factions[newOwner].renown += renownGain;
      // A conquering army that was not the actor (never happens) would be handled here.
    }
    if (newOwner === state.player) state.stats.captures++;
    // Win / hegemony checks
    checkHegemony(state, newOwner);
    return true;
  }
  function checkHegemony(state, f) {
    if (state.over || !state.factions[f] || !state.factions[f].alive) return;
    const s = E.factionSummary(state, f);
    if (s.provinces >= D.HEGEMONY_PROVINCES && s.imperialCount >= D.HEGEMONY_CAPITALS) {
      state.over = { type: 'hegemony', winner: f, turn: state.turn, reason: D.FACTIONS[f].name + ' holds ' + s.provinces + ' provinces and ' + s.imperialCount + ' imperial capitals.' };
    }
  }
  function eliminateFaction(state, f, byFaction) {
    const fac = state.factions[f];
    if (!fac || !fac.alive) return;
    fac.alive = false;
    armiesOf(state, f).slice().forEach(a => destroyArmy(state, a, { alwaysRelease: true }));
    E.addLog(state, D.FACTIONS[f].realm + ' has fallen to ' + (byFaction && byFaction !== 'free' ? D.FACTIONS[byFaction].name : 'its enemies') + '.', f === state.player ? 'defeat' : 'world', true);
    if (f === state.player && !state.over) {
      state.over = { type: 'defeat', winner: byFaction || null, turn: state.turn, reason: 'Your last province has fallen.' };
    }
  }
  E.captureProvince = captureProvince;
  E.eliminateFaction = eliminateFaction;

  // ---------- Player / actor actions ----------
  function requirePlayerTurn(state) {
    return state && !state.over && state.player;
  }
  E.canRecruit = function (state, provId, kind) {
    const ps = state.provinces[provId], fac = state.factions[state.player];
    if (!requirePlayerTurn(state)) return { ok: false, reason: 'The game is over.' };
    if (ps.owner !== state.player) return { ok: false, reason: 'You do not hold this province.' };
    if (ps.recruitedTurn === state.turn) return { ok: false, reason: 'This province has already levied troops this season.' };
    const foot = kind === 'foot';
    const cost = foot ? 45 : 65, men = foot ? 2000 : 700, add = foot ? 2000 : 1000;
    if (fac.gold < cost) return { ok: false, reason: 'Not enough silver (' + cost + ' needed).' };
    if (fac.manpower < men) return { ok: false, reason: 'Not enough manpower (' + fmtNum(men) + ' needed).' };
    const army = armyAt(state, provId, state.player);
    if (army && army.troops + add > ARMY_CAP) return { ok: false, reason: 'Army at capacity (' + fmtNum(ARMY_CAP) + ' men).' };
    return { ok: true, cost, men, add };
  };
  E.recruit = function (state, provId, kind) {
    const chk = E.canRecruit(state, provId, kind);
    if (!chk.ok) return chk;
    const ps = state.provinces[provId], fac = state.factions[state.player];
    fac.gold -= chk.cost; fac.manpower -= chk.men; ps.recruitedTurn = state.turn;
    let army = armyAt(state, provId, state.player), created = false;
    if (army) {
      if (kind === 'foot') army.troops += 2000; else { army.troops += 1000; army.horse += 1000; }
    } else {
      army = E.createArmy(state, state.player, provId, kind === 'foot' ? 2000 : 1000, kind === 'foot' ? 0 : 1000, { morale: 74, moves: 2 });
      created = true;
    }
    E.addLog(state, (created ? 'A new army is raised at ' : 'Reinforcements join the army at ') + D.PROVINCE_MAP[provId].name + ' (' + (kind === 'foot' ? '+2,000 foot' : '+1,000 horse') + ').', 'info');
    return { ok: true, armyId: army.id, created };
  };
  // Generic recruitment used by the AI (no player checks)
  E.recruitFor = function (state, f, provId, kind, silent) {
    const ps = state.provinces[provId], fac = state.factions[f];
    const foot = kind === 'foot';
    const cost = foot ? 45 : 65, men = foot ? 2000 : 700, add = foot ? 2000 : 1000;
    if (!fac || !fac.alive || ps.owner !== f || ps.recruitedTurn === state.turn) return null;
    if (fac.gold < cost || fac.manpower < men) return null;
    let army = armyAt(state, provId, f);
    if (army && army.troops + add > ARMY_CAP) return null;
    fac.gold -= cost; fac.manpower -= men; ps.recruitedTurn = state.turn;
    let created = false;
    if (army) {
      if (foot) army.troops += 2000; else { army.troops += 1000; army.horse += 1000; }
    } else {
      army = E.createArmy(state, f, provId, foot ? 2000 : 1000, foot ? 0 : 1000, { morale: 74, moves: 0 });
      created = true;
    }
    if (!silent) E.addLog(state, D.FACTIONS[f].name + ' raises new troops at ' + D.PROVINCE_MAP[provId].name + '.', 'war');
    return army;
  };
  E.canBuild = function (state, provId, kind) {
    const ps = state.provinces[provId], pd = D.PROVINCE_MAP[provId];
    if (!requirePlayerTurn(state)) return { ok: false, reason: 'The game is over.' };
    if (ps.owner !== state.player) return { ok: false, reason: 'You do not hold this province.' };
    if (ps.builtTurn === state.turn) return { ok: false, reason: 'This province has already begun a project this season.' };
    const level = kind === 'walls' ? ps.walls : ps.agora;
    if (level >= 3) return { ok: false, reason: kind === 'walls' ? 'The walls are already impregnable.' : 'The agora is already thronging.' };
    const cost = kind === 'walls' ? E.wallCost(state, provId) : E.agoraCost(state, provId);
    if (state.factions[state.player].gold < cost) return { ok: false, reason: 'Not enough silver (' + cost + ' needed).' };
    return { ok: true, cost, level };
  };
  E.build = function (state, provId, kind) {
    const chk = E.canBuild(state, provId, kind);
    if (!chk.ok) return chk;
    const ps = state.provinces[provId], pd = D.PROVINCE_MAP[provId], fac = state.factions[state.player];
    fac.gold -= chk.cost; ps.builtTurn = state.turn;
    if (kind === 'walls') ps.walls++; else ps.agora++;
    if (state.stats) state.stats.built = (state.stats.built || 0) + 1;
    fac.renown += 1;
    E.addLog(state, (kind === 'walls' ? 'New walls rise at ' : 'A new agora opens at ') + pd.name + ' (−' + chk.cost + ' talents).', 'build');
    return { ok: true };
  };

  E.availableMoves = function (state, armyId) {
    const army = state.armies.find(a => a.id === armyId);
    if (!army || army.moves <= 0) return [];
    const out = [];
    (DG.geo.adjacency[army.prov] || []).forEach(destId => {
      const ps = state.provinces[destId], pd = D.PROVINCE_MAP[destId];
      if (destId === army.prov) return;
      let kind, allowed = false, reason = '';
      if (ps.owner === army.faction) {
        const other = armyAt(state, destId, army.faction);
        if (other && army.id !== other.id && other.troops + army.troops > ARMY_CAP) { allowed = false; reason = 'No room to merge'; }
        else { allowed = true; kind = 'move'; }
      } else if (ps.owner === 'free') {
        allowed = true; kind = 'attack';
      } else if (isAtWar(state, army.faction, ps.owner)) {
        allowed = true; kind = 'attack';
      } else {
        allowed = false; kind = 'blocked'; reason = hasTruce(state, army.faction, ps.owner) ? 'Truce in force' : (areAllied(state, army.faction, ps.owner) ? 'Allied territory' : 'Not at war');
      }
      let est = null;
      if (allowed && kind === 'attack') est = E.estimateBattle(state, army, destId);
      out.push({ id: destId, name: pd.name, kind, allowed, reason, est });
    });
    return out;
  };

  E.moveArmy = function (state, armyId, destId) {
    if (state.over) return { ok: false, error: 'The game is over.' };
    const army = state.armies.find(a => a.id === armyId);
    if (!army) return { ok: false, error: 'Army not found.' };
    if (army.moves <= 0) return { ok: false, error: 'This army has no movement left this season.' };
    if (!(DG.geo.adjacency[army.prov] || []).includes(destId)) return { ok: false, error: 'Provinces are not adjacent.' };
    const ps = state.provinces[destId], pd = D.PROVINCE_MAP[destId];
    if (ps.owner === army.faction) {
      const other = armyAt(state, destId, army.faction);
      if (other && other.id !== army.id && other.troops + army.troops > ARMY_CAP) return { ok: false, error: 'No room to merge there.' };
      army.prov = destId; army.moves -= 1; army.moved = true;
      let merged = false, excess = 0;
      if (other && other.id !== army.id) { excess = mergeArmies(state, army, other); merged = true; }
      return { ok: true, kind: 'move', armyId: army.id, dest: destId, merged, excess, movesLeft: army.moves };
    }
    if (ps.owner !== 'free' && !isAtWar(state, army.faction, ps.owner)) {
      return { ok: false, error: areAllied(state, army.faction, ps.owner) ? 'That land belongs to an ally.' : (hasTruce(state, army.faction, ps.owner) ? 'A truce is in force with them.' : 'You are not at war with ' + D.FACTIONS[ps.owner].name + '. Declare war in the Great Game first.') };
    }
    const battle = applyBattle(state, army, destId);
    return { ok: true, kind: 'battle', battle, armyId: army.id, dest: destId };
  };

  // ---------- Diplomacy ----------
  E.truceStance = function (state, ai, other) {
    const dip = getDip(state, ai, other);
    if (!dip || !dip.war) return { accept: false, score: -99, hint: 'You are not at war.', reason: '' };
    const ap = E.militaryPower(state, ai), op = E.militaryPower(state, other);
    const ratio = ap / Math.max(1, op);
    const dur = state.turn - (dip.warSince || state.turn);
    let score = 0; const reasons = [];
    if (ratio < 0.8) { score += 2; reasons.push('Their armies are badly outmatched.'); }
    else if (ratio < 1.0) { score += 1; reasons.push('They are the weaker side.'); }
    else if (ratio > 1.5) { score -= 2; reasons.push('They believe they can win.'); }
    else if (ratio > 1.2) { score -= 1; reasons.push('They fancy their chances.'); }
    if (dur >= 8) { score += 1; reasons.push('The war has dragged on.'); }
    if (dur >= 14) { score += 1; reasons.push('Their captains long for peace.'); }
    const otherWars = majorFactions(state).filter(x => x !== ai && x !== other && isAtWar(state, ai, x)).length;
    if (otherWars >= 1) { score += 1; reasons.push('They are beset by other wars.'); }
    if (dip.relation > -30) { score += 1; reasons.push('Relations are not yet poisoned beyond repair.'); }
    // if AI is close to winning hegemony, it will never accept a truce
    const aiSum = E.factionSummary(state, ai);
    if (aiSum.provinces >= D.HEGEMONY_PROVINCES) { score = -99; reasons.push('They are on the threshold of supremacy and will not stop.'); }
    const accept = score >= 2;
    return { accept, score, hint: accept ? 'They will accept a truce.' : 'They will refuse a truce.', reason: reasons.join(' ') };
  };
  E.allianceStance = function (state, ai, other) {
    const dip = getDip(state, ai, other);
    if (!dip) return { accept: false, hint: '', reason: '' };
    if (dip.allied) return { accept: false, hint: 'Already allied.', reason: '' };
    if (dip.war) return { accept: false, hint: 'They are at war with you.', reason: '' };
    const accept = dip.relation >= 35;
    return {
      accept, hint: accept ? 'They will accept an alliance.' : 'They will refuse an alliance (needs relation 35+).',
      reason: 'Relation ' + Math.round(dip.relation) + ' / 35 needed.',
    };
  };
  function callAllies(state, target, attacker, report) {
    const joined = [];
    majorFactions(state).forEach(c => {
      if (c === target || c === attacker) return;
      const d = getDip(state, c, target);
      if (d && d.allied) {
        const dac = getDip(state, c, attacker);
        if (dac && !dac.war) {
          dac.war = true; dac.warSince = state.turn; dac.allied = false; dac.relation = Math.min(dac.relation, -55); dac.truceUntil = 0;
          joined.push(c);
          const text = D.FACTIONS[c].name + ' honors the alliance with ' + D.FACTIONS[target].name + ' and joins the war against ' + D.FACTIONS[attacker].name + '!';
          E.addLog(state, text, 'diplomacy', true);
        }
      }
    });
    return joined;
  }
  E.declareWar = function (state, attacker, target, silent) {
    if (attacker === target || target === 'free') return { ok: false, error: 'Invalid target.' };
    if (!state.factions[attacker]?.alive || !state.factions[target]?.alive) return { ok: false, error: 'That power is no more.' };
    const d = getDip(state, attacker, target);
    if (d.war) return { ok: false, error: 'Already at war.' };
    if (d.allied) return { ok: false, error: 'You are allied with them.' };
    if (state.turn < d.truceUntil) return { ok: false, error: 'A truce is in force until ' + dateForTurn(d.truceUntil).label + '.' };
    d.war = true; d.warSince = state.turn; d.relation = Math.max(-100, Math.min(d.relation - 60, -60)); d.allied = false;
    const joined = callAllies(state, target, attacker);
    if (state.factions[attacker]) state.factions[attacker].renown = Math.max(0, state.factions[attacker].renown - 2);
    if (!silent) {
      let text = D.FACTIONS[attacker].name + ' declares war on ' + D.FACTIONS[target].name + '!';
      if (joined.length) text += ' ' + joined.map(j => D.FACTIONS[j].name).join(' and ') + ' answer the call to arms.';
      E.addLog(state, text, 'war', true);
    }
    return { ok: true, joined };
  };
  E.playerDiplomacy = function (state, action, targetId) {
    if (state.over) return { ok: false, error: 'The game is over.' };
    const me = state.player, fac = state.factions[me], other = state.factions[targetId];
    if (!other || !other.alive || targetId === 'free') return { ok: false, error: 'No envoy can be sent there.' };
    const d = getDip(state, me, targetId);
    const name = D.FACTIONS[targetId].name;
    if (action === 'war') {
      const res = E.declareWar(state, me, targetId, false);
      return res.ok ? { ok: true, message: 'War declared on ' + name + '.' + (res.joined.length ? ' Their allies join them: ' + res.joined.map(j => D.FACTIONS[j].name).join(', ') + '.' : '') } : res;
    }
    if (fac.envoyUsed) return { ok: false, error: 'Your envoy has already been dispatched this season.' };
    if (action === 'gift') {
      if (fac.gold < 40) return { ok: false, error: 'A fitting gift costs 40 talents.' };
      fac.gold -= 40; fac.envoyUsed = true;
      d.relation = Math.min(100, d.relation + 14);
      E.addLog(state, 'You send 40 talents and rich gifts to ' + D.FACTIONS[targetId].realm + '. Relations improve.', 'diplomacy');
      return { ok: true, message: name + ' accepts your gifts. Relations improve (+14).' };
    }
    if (action === 'truce') {
      if (!d.war) return { ok: false, error: 'You are not at war with them.' };
      const st = E.truceStance(state, targetId, me);
      fac.envoyUsed = true;
      if (st.accept) {
        d.war = false; d.warSince = 0; d.truceUntil = state.turn + 12; d.relation = Math.min(100, d.relation + 10);
        E.addLog(state, 'Truce of twelve seasons concluded with ' + name + '.', 'diplomacy', true);
        return { ok: true, message: name + ' agrees to a truce for twelve seasons.' };
      }
      d.relation = Math.max(-100, d.relation - 3);
      E.addLog(state, name + ' scorns your offer of truce.', 'diplomacy');
      return { ok: true, message: name + ' refuses a truce. ' + st.reason };
    }
    if (action === 'alliance') {
      if (d.allied) return { ok: false, error: 'You are already allied.' };
      if (d.war) return { ok: false, error: 'You are at war with them.' };
      const st = E.allianceStance(state, targetId, me);
      fac.envoyUsed = true;
      if (st.accept) {
        d.allied = true; d.relation = Math.min(100, d.relation + 8); d.truceUntil = 0;
        E.addLog(state, 'Alliance sworn with ' + name + '. Their enemies are now yours — and yours theirs.', 'diplomacy', true);
        return { ok: true, message: name + ' swears a defensive alliance with you.' };
      }
      d.relation = Math.max(-100, d.relation - 4);
      E.addLog(state, name + ' politely declines an alliance.', 'diplomacy');
      return { ok: true, message: name + ' declines an alliance. ' + st.reason };
    }
    return { ok: false, error: 'Unknown envoy action.' };
  };

  // ---------- Events ----------
  function findActiveEvent(state, id) {
    if (D.TURNING_POINTS[state.turn] && id === D.TURNING_POINTS[state.turn].id) return D.TURNING_POINTS[state.turn];
    return D.EVENTS.find(e => e.id === id) || null;
  }
  E.eventForState = function (state) {
    if (!state.pendingEvent) return null;
    return findActiveEvent(state, state.pendingEvent.id);
  };
  function maybeTriggerEvent(state) {
    if (state.turn > 1 && D.TURNING_POINTS[state.turn] && !state.triggeredTP[state.turn]) {
      state.triggeredTP[state.turn] = true;
      state.pendingEvent = { id: D.TURNING_POINTS[state.turn].id };
      return;
    }
    if (state.turn >= 3 && state.turn - (state.lastEventTurn || 0) >= 4 && state.turn % 4 !== 0) {
      const chance = 0.42;
      if (nextRand(state) < chance) {
        const pool = D.EVENTS.filter(e => !state.usedEvents.includes(e.id));
        if (pool.length) {
          const ev = pool[Math.floor(nextRand(state) * pool.length) % pool.length];
          state.usedEvents.push(ev.id);
          state.lastEventTurn = state.turn;
          state.pendingEvent = { id: ev.id };
        }
      }
    }
  }
  E.playerEventChoices = function (state) {
    const ev = E.eventForState(state);
    if (!ev) return [];
    const fac = state.factions[state.player];
    return ev.choices.map((c, i) => {
      const req = c.require || {};
      const disabled = [];
      if (req.gold && fac.gold < req.gold) disabled.push('Needs ' + req.gold + ' talents');
      if (req.manpower && fac.manpower < req.manpower) disabled.push('Needs ' + fmtNum(req.manpower) + ' men');
      return { index: i, label: c.label, hint: c.hint || '', disabled: disabled.length > 0, reason: disabled.join(' · ') };
    });
  };
  E.applyEventChoice = function (state, choiceIndex) {
    const ev = E.eventForState(state);
    if (!ev) return { ok: false };
    const choice = ev.choices[choiceIndex];
    if (!choice) return { ok: false };
    const me = state.player, fac = state.factions[me], eff = choice.effect || {};
    const summary = [];
    if (eff.gold) { fac.gold = Math.max(0, fac.gold + eff.gold); summary.push((eff.gold > 0 ? '+' : '') + eff.gold + ' talents'); }
    if (eff.manpower) { fac.manpower = Math.max(0, Math.min(MANPOWER_CAP, fac.manpower + eff.manpower)); summary.push((eff.manpower > 0 ? '+' : '') + fmtNum(eff.manpower) + ' manpower'); }
    if (eff.renown) { fac.renown = Math.max(0, fac.renown + eff.renown); summary.push((eff.renown > 0 ? '+' : '') + eff.renown + ' renown'); }
    if (eff.allArmyMorale) { armiesOf(state, me).forEach(a => { a.morale = Math.max(15, Math.min(100, a.morale + eff.allArmyMorale)); }); summary.push('armies ' + (eff.allArmyMorale > 0 ? '+' : '') + eff.allArmyMorale + ' morale'); }
    if (eff.allArmyMoves) { armiesOf(state, me).forEach(a => { a.moves = Math.max(0, a.moves + eff.allArmyMoves); }); summary.push('+' + eff.allArmyMoves + ' movement this season'); }
    if (eff.allRelations) {
      majorFactions(state).forEach(x => { if (x !== me) { const d = getDip(state, me, x); if (d) d.relation = Math.max(-100, Math.min(100, d.relation + eff.allRelations)); } });
      summary.push('relations ' + (eff.allRelations > 0 ? '+' : '') + eff.allRelations + ' with all rivals');
    }
    if (eff.permanentAttack) { fac.permanentAttack = (fac.permanentAttack || 0) + eff.permanentAttack; summary.push('armies permanently fight harder'); }
    if (eff.kingship) { fac.kingship = true; summary.push('you take the royal diadem'); }
    if (eff.recruitAtCapital) {
      const seat = seatProvince(state, me);
      if (seat) {
        const a = armyAt(state, seat.id, me);
        if (a) { a.troops += eff.recruitAtCapital; }
        else { E.createArmy(state, me, seat.id, eff.recruitAtCapital, 0, { morale: 78 }); }
        summary.push('+' + fmtNum(eff.recruitAtCapital) + ' troops at ' + seat.name);
      }
    }
    if (eff.wallAtCapital) {
      const seat = seatProvince(state, me);
      if (seat && state.provinces[seat.id].walls < 3) { state.provinces[seat.id].walls++; summary.push('walls strengthened at ' + seat.name); }
      else if (seat) { fac.gold += 30; summary.push('+30 talents (walls already full)'); }
    }
    if (eff.newGeneral) {
      const id = 'evt_' + (state.nextGeneralId++);
      const old = ['Antipater', 'Lysimachus', 'Diodotus', 'Straton', 'Hippomachus', 'Aristodemus'];
      const used = new Set(Object.values(state.generals).map(g => g.name));
      const name = old.find(n => !used.has(n)) || 'Hippomachus';
      state.generals[id] = { id, faction: me, name, epithet: 'the Turncoat', martial: 5 + Math.floor(nextRand(state) * 3), bio: 'A rival\'s officer who came over in the night with a fine horse and a better map.' };
      fac.freeGenerals.push(id);
      summary.push(name + ' joins your court');
    }
    if (eff.threatenRival) {
      const rivals = majorFactions(state).filter(x => x !== me);
      if (rivals.length) { const r = rivals[Math.floor(nextRand(state) * rivals.length) % rivals.length]; getDip(state, me, r).relation = Math.max(-100, getDip(state, me, r).relation - 8); summary.push(D.FACTIONS[r].name + ' is offended'); }
    }
    E.addLog(state, ev.title + ': ' + choice.label + (summary.length ? ' (' + summary.join(', ') + ')' : '') + '.', 'event');
    state.pendingEvent = null;
    return { ok: true, summary };
  };

  // ---------- Turn flow ----------
  E.resetArmiesForTurn = function (state, f, extraMoves) {
    armiesOf(state, f).forEach(a => { a.moves = 2 + (extraMoves || 0); a.moved = false; });
  };
  E.beginPlayerTurn = function (state) {
    if (state.over) return;
    const fac = state.factions[state.player];
    fac.envoyUsed = false;
    E.resetArmiesForTurn(state, state.player, 0);
    if (fac.alive) E.collectIncome(state, state.player);
    if (fac.alive) maybeTriggerEvent(state);
  };
  E.scoreTable = function (state) {
    return D.FACTION_ORDER.filter(f => state.factions[f].alive).map(f => ({ faction: f, score: E.scoreFaction(state, f), summary: E.factionSummary(state, f) })).sort((a, b) => b.score - a.score);
  };
  E.endTurn = function (state) {
    if (state.over) return { ok: false, over: state.over };
    const me = state.player;
    // --- AI phase ---
    state.report = [];
    const aiOrder = D.FACTION_ORDER.filter(f => f !== me);
    aiOrder.forEach(f => {
      if (state.over) return;
      if (!state.factions[f].alive) return;
      if (DG.AI && DG.AI.takeTurn) DG.AI.takeTurn(state, f);
    });
    if (state.over) return { ok: true, over: state.over, report: state.report.slice() };
    // --- advance calendar ---
    const finishedTurn = state.turn;
    state.turn += 1;
    if (state.turn > D.CAMPAIGN_TURNS) {
      const table = E.scoreTable(state);
      const top = table[0];
      state.over = { type: top.faction === me ? 'score_victory' : 'score_defeat', winner: top.faction, turn: finishedTurn, reason: 'The age of the Successors closes. ' + (top.faction === me ? 'Your realm stands foremost among the powers.' : D.FACTIONS[top.faction].name + ' towers above the rest.'), table };
      return { ok: true, over: state.over, report: state.report.slice() };
    }
    // drift relations & heal armies' morale slightly
    D.FACTION_ORDER.forEach(f => {
      if (!state.factions[f].alive) return;
      armiesOf(state, f).forEach(a => { if (a.morale < 100 && !a.moved) a.morale = Math.min(100, a.morale + 2); });
    });
    D.FACTION_ORDER.forEach((a, i) => {
      D.FACTION_ORDER.forEach((b, j) => {
        if (j <= i) return;
        const d = state.diplomacy[pairKey(a, b)];
        if (!d) return;
        if (!state.factions[a].alive || !state.factions[b].alive) return;
        if (d.war) { d.relation = Math.max(-100, d.relation - 1); return; }
        if (d.allied) { d.relation = Math.min(100, d.relation + 1); return; }
        if (d.truceUntil && state.turn >= d.truceUntil) d.truceUntil = 0;
        // slow drift toward neutral
        if (d.relation < -6) d.relation += 1; else if (d.relation > 6) d.relation -= 1;
      });
    });
    E.beginPlayerTurn(state);
    if (state.over) return { ok: true, over: state.over, report: state.report.slice() };
    return { ok: true, report: state.report.slice(), turn: state.turn, pendingEvent: !!state.pendingEvent };
  };
  E.continueAfterEvent = function (state) { /* placeholder for symmetry */ };

  E.dateForTurn = dateForTurn;
  E.pairKey = pairKey;
  E.getDip = getDip;
  E.isAtWar = isAtWar;
  E.areAllied = areAllied;
  E.hasTruce = hasTruce;
  E.majorFactions = majorFactions;
  E.provincesOf = provincesOf;
  E.armiesOf = armiesOf;
  E.armyAt = armyAt;
  E.armiesAt = armiesAt;
  E.seatProvince = seatProvince;
  E.generalOf = generalOf;
  E.nextRand = nextRand;
  E.mergeArmies = mergeArmies;
  E.destroyArmy = destroyArmy;
  E.ARMY_CAP = ARMY_CAP;
  E.MANPOWER_CAP = MANPOWER_CAP;
  E.fmtNum = fmtNum;
})(typeof window !== 'undefined' ? window : globalThis);
