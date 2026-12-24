/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — SPORTSBOOK, FUTURES & SIMULATOR ENGINE
   ========================================================================== */
(function (global) {
  'use strict';

  const DEFAULT_BANKROLL = 1000;
  const VIG = 1.045;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  function probToAmerican(prob, applyVig) {
    const pRaw = clamp(Number(prob) || 0.5, 0.015, 0.985);
    const p = applyVig === false ? pRaw : clamp(pRaw * VIG, 0.02, 0.985);
    return p >= 0.5 ? Math.round((-p / (1 - p)) * 100) : Math.round(((1 - p) / p) * 100);
  }

  function formatAmerican(odds) {
    const n = Math.round(Number(odds) || -110);
    return n > 0 ? '+' + n : String(n);
  }

  function americanToDecimal(odds) {
    const n = Number(odds) || -110;
    return n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
  }

  function calcPayout(stake, americanOdds) {
    return r2(Math.max(0, Number(stake) || 0) * americanToDecimal(americanOdds));
  }

  function normalCdf(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.39894228 * Math.exp((-z * z) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }

  function buildKalshiTrend(finalPct, seedNum, momentumShift) {
    const target = clamp(Math.round(finalPct), 3, 97);
    const start = clamp(Math.round(target - clamp(Number(momentumShift) || 0, -16, 16)), 5, 95);
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const wave = Math.sin((seedNum + i) * 1.7) * (1 - t) * 4.5;
      pts.push(i === 5 ? target : clamp(Math.round(start + (target - start) * t + wave), 2, 98));
    }
    return pts;
  }

  function buildMatchupMarkets(data) {
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye);
    const byId = data.franchiseMap || {};
    return matchups.map((m, idx) => {
      const h = byId[m.homeOwnerId];
      const a = byId[m.awayOwnerId];
      if (!h || !a) return null;
      const projHome = Number(m.homeProj) || h.last3Ppg || h.avgPpg || 115;
      const projAway = Number(m.awayProj) || a.last3Ppg || a.avgPpg || 115;
      const liveStarted = !m.isZeroZero && (m.homePoints > 0 || m.awayPoints > 0);
      const liveMargin = liveStarted ? (m.homePoints - m.awayPoints) : 0;
      const liveW = liveStarted ? 0.55 : 0;
      const expectedMargin = (projHome - projAway) * (1 - liveW * 0.5) + (h.elo - a.elo) * 0.02 + ((h.last3Ppg || h.avgPpg) - (a.last3Ppg || a.avgPpg)) * 0.25 + liveMargin * liveW;
      const std = Math.sqrt(Math.pow(Math.max(10, h.volatility || 16), 2) + Math.pow(Math.max(10, a.volatility || 16), 2)) * (liveStarted ? 0.72 : 1);
      const homeProb = clamp(normalCdf(expectedMargin / Math.max(12, std)), 0.04, 0.96);
      const homeCents = Math.round(homeProb * 100);
      const spreadHome = r1(-Math.round(expectedMargin * 2) / 2);
      const momentum = (h.last3Ppg - h.avgPpg) - (a.last3Ppg - a.avgPpg) + (liveStarted ? liveMargin * 0.35 : 0);
      return {
        matchupId: m.matchupId, week: m.week, season: data.season, bracketLabel: m.bracketLabel,
        isPlayoff: m.isPlayoff, isRivalry: m.isRivalry, isBmfBout: m.isBmfBout, bmfDefenderId: m.bmfDefenderId,
        significanceScore: m.significanceScore, liveStarted, homeOwnerId: h.ownerId, awayOwnerId: a.ownerId,
        homePoints: m.homePoints, awayPoints: m.awayPoints, homeProj: r1(projHome), awayProj: r1(projAway),
        homeProb: r2(homeProb * 100), awayProb: r2((1 - homeProb) * 100), homeCents, awayCents: 100 - homeCents,
        spreadHome, spreadAway: r1(-spreadHome), homeML: probToAmerican(homeProb, true), awayML: probToAmerican(1 - homeProb, true),
        overUnder: r1(Math.round((projHome + projAway) * 2) / 2), kalshiSeries: buildKalshiTrend(homeCents, idx * 7 + (m.week || 1), momentum)
      };
    }).filter(Boolean);
  }

  function determineBracketEligibility(data) {
    const latest = data.latestSeason;
    const teams = latest.teams || [];
    const r2o = {};
    teams.forEach((t) => { r2o[t.rosterId] = t.ownerId; });
    const allOwners = new Set(teams.map((t) => t.ownerId));
    const seedOne = teams.find((t) => t.regSeed === 1);
    const clinchedId = (data.inPlayoffs || data.isComplete) && seedOne ? seedOne.ownerId : null;
    if (!data.inPlayoffs || data.isOffseason || data.isComplete) {
      return { champAlive: allOwners, pick101Alive: allOwners, loserAlive: allOwners, regSeasonClinchedOwnerId: clinchedId };
    }
    const wb = latest.winnersBracket || [];
    const lb = latest.losersBracket || [];
    const pCount = latest.playoffTeams || 6;
    const wbElim = new Set(), wbPart = new Set(), champAlive = new Set(), pick101Alive = new Set(), loserAlive = new Set();
    wb.forEach((b) => {
      if (b.t1) wbPart.add(b.t1);
      if (b.t2) wbPart.add(b.t2);
      if (b.l) wbElim.add(b.l);
      if (b.p && b.p > 1) { if (b.t1) wbElim.add(b.t1); if (b.t2) wbElim.add(b.t2); }
    });
    teams.forEach((t) => { if (t.regSeed <= pCount) wbPart.add(t.rosterId); });
    wbPart.forEach((rid) => { if (!wbElim.has(rid) && r2o[rid]) champAlive.add(r2o[rid]); });

    const p1m = lb.find((b) => b.p === 1);
    if (p1m && p1m.t1 && p1m.t2) {
      if (p1m.w && r2o[p1m.w]) pick101Alive.add(r2o[p1m.w]);
      else { if (r2o[p1m.t1]) pick101Alive.add(r2o[p1m.t1]); if (r2o[p1m.t2]) pick101Alive.add(r2o[p1m.t2]); }
    } else {
      teams.forEach((t) => { if (t.regSeed > pCount && t.regSeed <= pCount + 4) pick101Alive.add(t.ownerId); });
    }
    const maxP = lb.reduce((mx, b) => Math.max(mx, Number(b.p) || 0), 0);
    const bot = lb.find((b) => b.p === maxP && maxP > 0);
    if (bot && bot.t1 && bot.t2) {
      if (bot.l && r2o[bot.l]) loserAlive.add(r2o[bot.l]);
      else { if (r2o[bot.t1]) loserAlive.add(r2o[bot.t1]); if (r2o[bot.t2]) loserAlive.add(r2o[bot.t2]); }
    } else {
      teams.forEach((t) => { if (t.regSeed > teams.length - 4) loserAlive.add(t.ownerId); });
    }
    if (!champAlive.size) teams.slice(0, pCount).forEach((t) => champAlive.add(t.ownerId));
    if (!pick101Alive.size) teams.slice(pCount).forEach((t) => pick101Alive.add(t.ownerId));
    if (!loserAlive.size) teams.slice(pCount).forEach((t) => loserAlive.add(t.ownerId));
    return { champAlive, pick101Alive, loserAlive, regSeasonClinchedOwnerId: clinchedId };
  }

  function runMonteCarlo(candidates, strengthFn, n) {
    const iters = n || 2000;
    const wins = {};
    candidates.forEach((c) => { wins[c.id] = 0; });
    if (!candidates.length) return wins;
    if (candidates.length === 1) { wins[candidates[0].id] = iters; return wins; }
    let s = 918273;
    const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    const norm = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * Math.cos(2 * Math.PI * rnd());
    const parsed = candidates.map((c) => ({ id: c.id, mean: strengthFn(c), vol: Math.max(10, c.vol || 18) }));
    for (let i = 0; i < iters; i++) {
      let bestId = parsed[0].id, bestVal = -Infinity;
      for (let j = 0; j < parsed.length; j++) {
        const val = parsed[j].mean + norm() * parsed[j].vol;
        if (val > bestVal) { bestVal = val; bestId = parsed[j].id; }
      }
      wins[bestId] += 1;
    }
    return wins;
  }

  function buildFuturesMarkets(data, alumniActive) {
    const F = data.franchises || [];
    const elig = determineBracketEligibility(data);
    const isOff = Boolean(data.isOffseason || data.isComplete);
    const cupName = alumniActive ? 'The Alumni Cup' : 'League Champion';
    const targetSeason = isOff ? data.season + 1 : data.season;

    const makeTeamMarket = (prefix, aliveSet, strFn, subAlive, subOut, deadStatus, seedOff) => {
      const pool = F.filter((f) => isOff || aliveSet.has(f.ownerId));
      const wins = runMonteCarlo(pool.map((f) => ({ id: f.ownerId, f, vol: f.volatility || 18 })), strFn, 2000);
      return F.map((f, idx) => {
        const alive = isOff || aliveSet.has(f.ownerId);
        const prob = alive ? clamp((wins[f.ownerId] || 0) / 2000, 0.01, 0.96) : 0;
        const pct = r1(prob * 100);
        return {
          id: prefix + '_' + f.ownerId, ownerId: f.ownerId, label: f.displayName,
          subLabel: alive ? subAlive(f) : subOut, status: alive ? 'ALIVE' : deadStatus,
          probPct: pct, kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
          americanOdds: alive ? probToAmerican(prob, true) : null,
          kalshiSeries: alive ? buildKalshiTrend(pct, idx + seedOff, (f.last3Ppg - f.avgPpg) * 0.5) : [14, 10, 6, 3, 1, 0]
        };
      }).sort((a, b) => b.probPct - a.probPct);
    };

    const championMarket = makeTeamMarket('fut_champ', elig.champAlive,
      (x) => isOff ? (x.f.elo * 0.12 + x.f.avgPpg * 0.55 + Math.max(-18, (26.5 - (x.f.avgStarterAge || 26)) * 5.5) + (x.f.futurePickScore || 50) * 0.18) : (x.f.elo * 0.14 + x.f.last3Ppg * 0.55 + x.f.avgPpg * 0.3),
      (f) => isOff ? ('Age ' + f.avgStarterAge + ' • Cap ' + f.futurePickScore) : ('ELO ' + Math.round(f.elo) + ' • L3 ' + f.last3Ppg),
      'Eliminated', 'ELIMINATED', 11);

    const pick101Market = makeTeamMarket('fut_101', elig.pick101Alive,
      (x) => isOff ? (alumniActive ? 140 - Math.abs(x.f.elo - 1465) * 0.22 + x.f.last3Ppg * 0.15 : 220 - x.f.elo * 0.11) : (x.f.elo * 0.13 + x.f.last3Ppg * 0.55),
      () => alumniActive ? '7th/8th 1.01 Contender' : '1.01 Lottery Contender',
      'Ineligible (Other Bracket)', 'INELIGIBLE', 31);

    const loserMarket = makeTeamMarket('fut_loser', elig.loserAlive,
      (x) => 260 - x.f.elo * 0.14 - x.f.last3Ppg * 0.45,
      (f) => 'ELO ' + Math.round(f.elo) + ' • Danger Zone',
      'Safe From Last Place', 'SAFE', 51);

    const regClinched = Boolean(!isOff && elig.regSeasonClinchedOwnerId);
    const regWins = regClinched ? {} : runMonteCarlo(F.map((f) => ({ id: f.ownerId, f, vol: 16 })),
      (x) => x.f.elo * 0.12 + x.f.avgPpg * 0.55 + ((x.f.currentSeasonStats && x.f.currentSeasonStats.wins) || 0) * 6, 2000);
    const regSeasonMarket = F.map((f, idx) => {
      if (regClinched) {
        const won = f.ownerId === elig.regSeasonClinchedOwnerId;
        return {
          id: 'fut_reg_' + f.ownerId, ownerId: f.ownerId, label: f.displayName,
          subLabel: won ? 'CLINCHED — #1 Regular Season Seed' : 'Regular Season Complete',
          status: won ? 'CLINCHED' : 'ELIMINATED', probPct: won ? 100 : 0, kalshiCents: won ? 100 : 0,
          americanOdds: null, kalshiSeries: won ? [42, 58, 72, 84, 95, 100] : [20, 14, 9, 4, 0, 0]
        };
      }
      const prob = clamp((regWins[f.ownerId] || 0) / 2000, 0.01, 0.96);
      const pct = r1(prob * 100);
      return {
        id: 'fut_reg_' + f.ownerId, ownerId: f.ownerId, label: f.displayName,
        subLabel: 'ELO ' + Math.round(f.elo) + ' • Avg ' + f.avgPpg, status: 'ALIVE',
        probPct: pct, kalshiCents: Math.max(1, Math.round(pct)), americanOdds: probToAmerican(prob, true),
        kalshiSeries: buildKalshiTrend(pct, idx + 71, 3)
      };
    }).sort((a, b) => b.probPct - a.probPct);

    const mvpCands = Object.values(data.playerCareerMap || []).map((p) => {
      const lastSeg = p.ownerTimeline && p.ownerTimeline.length ? p.ownerTimeline[p.ownerTimeline.length - 1] : null;
      return { playerId: p.playerId, name: p.name, pos: p.pos, pts: (p.bySeason && p.bySeason[data.season]) || 0, ownerId: lastSeg ? lastSeg.ownerId : null };
    }).filter((p) => p.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, 8);
    const mvpWins = runMonteCarlo(mvpCands.map((p) => ({ id: p.playerId, p, vol: 22 })), (x) => x.p.pts, 2000);
    const mvpMarket = mvpCands.map((p, idx) => {
      const prob = clamp((mvpWins[p.playerId] || 0) / 2000, 0.01, 0.96);
      const pct = r1(prob * 100);
      const owner = data.franchiseMap[p.ownerId];
      return {
        id: 'fut_mvp_' + p.playerId, playerId: p.playerId, ownerId: p.ownerId,
        label: p.name + ' (' + p.pos + ')', subLabel: r1(p.pts) + ' pts • ' + (owner ? owner.displayName : 'League'),
        status: 'ALIVE', probPct: pct, kalshiCents: Math.max(1, Math.round(pct)),
        americanOdds: probToAmerican(prob, true), kalshiSeries: buildKalshiTrend(pct, idx + 91, 5)
      };
    }).sort((a, b) => b.probPct - a.probPct);

    return {
      isOffseasonMode: isOff, targetSeason,
      markets: [
        { key: 'champion', title: targetSeason + ' ' + cupName + (isOff ? ' (Way-Too-Early)' : ''), entries: championMarket },
        { key: 'pick_101', title: targetSeason + ' 1.01 Champion' + (alumniActive ? ' (Alumni 7th/8th)' : ''), entries: pick101Market },
        { key: 'loser', title: targetSeason + ' League Loser', entries: loserMarket },
        { key: 'reg_season', title: targetSeason + ' Regular Season #1 Seed', entries: regSeasonMarket },
        { key: 'mvp', title: data.season + ' League MVP', entries: mvpMarket }
      ]
    };
  }

  function storageKey(leagueId) { return 'ddsn_bankroll_v1_' + (leagueId || 'demo'); }

  function loadBankrollState(leagueId) {
    try {
      const parsed = JSON.parse(global.localStorage.getItem(storageKey(leagueId)) || 'null');
      if (parsed && typeof parsed.balance === 'number' && Array.isArray(parsed.tickets)) return parsed;
    } catch (_) {}
    return { leagueId: leagueId || 'demo', balance: DEFAULT_BANKROLL, startingBalance: DEFAULT_BANKROLL, wins: 0, losses: 0, pushes: 0, slipLegs: [], tickets: [], updatedAt: Date.now() };
  }

  function saveBankrollState(state) {
    try { state.updatedAt = Date.now(); global.localStorage.setItem(storageKey(state.leagueId), JSON.stringify(state)); } catch (_) {}
    return state;
  }

  function addLegToSlip(leagueId, leg) {
    const st = loadBankrollState(leagueId);
    const idx = st.slipLegs.findIndex((x) => x.legId === leg.legId);
    if (idx >= 0) st.slipLegs.splice(idx, 1); else st.slipLegs.push(leg);
    return saveBankrollState(st);
  }

  function clearSlip(leagueId) {
    const st = loadBankrollState(leagueId);
    st.slipLegs = [];
    return saveBankrollState(st);
  }

  function computeParlayOdds(legs) {
    if (!legs || !legs.length) return -110;
    if (legs.length === 1) return Math.round(Number(legs[0].americanOdds) || -110);
    const dec = legs.reduce((prod, l) => prod * americanToDecimal(l.americanOdds), 1);
    return dec >= 2 ? Math.round((dec - 1) * 100) : Math.round(-100 / Math.max(0.01, dec - 1));
  }

  function placeBetTicket(leagueId, stake) {
    const st = loadBankrollState(leagueId);
    const wager = r2(Number(stake) || 0);
    if (!st.slipLegs.length) return { ok: false, error: 'Add at least one pick to your bet slip.' };
    if (wager <= 0) return { ok: false, error: 'Enter a valid wager amount.' };
    if (wager > st.balance) return { ok: false, error: 'Insufficient bankroll ($' + st.balance.toFixed(2) + ' available).' };
    const odds = computeParlayOdds(st.slipLegs);
    const ticket = {
      id: 'DDSN-' + Date.now().toString(36).toUpperCase().slice(-6),
      type: st.slipLegs.length > 1 ? st.slipLegs.length + '-Leg Parlay' : 'Straight Bet',
      placedAt: new Date().toISOString(), stake: wager, americanOdds: odds,
      potentialPayout: calcPayout(wager, odds), status: 'OPEN',
      legs: st.slipLegs.map((l) => Object.assign({}, l, { result: 'OPEN' }))
    };
    st.balance = r2(st.balance - wager);
    st.tickets.unshift(ticket);
    st.slipLegs = [];
    saveBankrollState(st);
    return { ok: true, ticket, state: st };
  }

  function autoGradeTickets(data) {
    const st = loadBankrollState(data.leagueId);
    let gradedCount = 0;
    st.tickets.forEach((tk) => {
      if (tk.status !== 'OPEN') return;
      let allSettled = true, anyLost = false, allPushed = true;
      tk.legs.forEach((leg) => {
        if (leg.result && leg.result !== 'OPEN') {
          if (leg.result === 'LOST') anyLost = true;
          if (leg.result !== 'PUSH') allPushed = false;
          return;
        }
        const sObj = data.seasons.find((s) => s.season === Number(leg.season));
        if (leg.kind === 'matchup') {
          const wkObj = sObj && sObj.weeks ? sObj.weeks.find((w) => w.week === Number(leg.week)) : null;
          const g = wkObj && wkObj.games ? wkObj.games.find((x) => String(x.matchupId) === String(leg.matchupId)) : null;
          const isFinal = Boolean(sObj && (sObj.isComplete || Number(leg.week) < data.currentWeek));
          if (!isFinal || !g || g.isZeroZero) { allSettled = false; return; }
          if (leg.market === 'total') {
            const tot = g.homePoints + g.awayPoints, line = Number(leg.line) || 220;
            leg.result = leg.side === 'over' ? (tot > line ? 'WON' : (tot < line ? 'LOST' : 'PUSH')) : (tot < line ? 'WON' : (tot > line ? 'LOST' : 'PUSH'));
          } else {
            const pick = leg.side === 'home' ? g.homePoints : g.awayPoints;
            const opp = leg.side === 'home' ? g.awayPoints : g.homePoints;
            const adj = pick + (leg.market === 'spread' ? (Number(leg.line) || 0) : 0);
            leg.result = adj > opp ? 'WON' : (adj < opp ? 'LOST' : 'PUSH');
          }
        } else if (leg.kind === 'future') {
          if (!sObj || !sObj.isComplete) { allSettled = false; return; }
          const winId = leg.market === 'champion' ? sObj.championOwnerId : (leg.market === 'pick_101' ? sObj.pick101OwnerId : (leg.market === 'loser' ? sObj.loserOwnerId : null));
          if (!winId) { allSettled = false; return; }
          leg.result = winId === leg.ownerId ? 'WON' : 'LOST';
        } else { allSettled = false; }
        if (leg.result === 'LOST') anyLost = true;
        if (leg.result !== 'PUSH') allPushed = false;
      });
      if (anyLost) { tk.status = 'LOST'; st.losses += 1; gradedCount += 1; }
      else if (allSettled) {
        if (allPushed) { tk.status = 'PUSH'; st.pushes += 1; st.balance = r2(st.balance + tk.stake); }
        else { tk.status = 'WON'; st.wins += 1; st.balance = r2(st.balance + tk.potentialPayout); }
        gradedCount += 1;
      }
    });
    if (gradedCount > 0) saveBankrollState(st);
    return { state: st, gradedCount };
  }

  function exportSaveCode(leagueId) {
    const st = loadBankrollState(leagueId);
    return btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, l: st.leagueId, b: st.balance, w: st.wins, ls: st.losses, p: st.pushes, t: st.tickets.slice(0, 25) }))));
  }

  function importSaveCode(leagueId, codeStr) {
    try {
      const p = JSON.parse(decodeURIComponent(escape(atob(String(codeStr || '').trim()))));
      if (typeof p.b !== 'number') throw new Error('Invalid');
      const st = loadBankrollState(leagueId);
      st.balance = r2(p.b); st.wins = Number(p.w) || 0; st.losses = Number(p.ls) || 0; st.pushes = Number(p.p) || 0;
      st.tickets = Array.isArray(p.t) ? p.t : [];
      return { ok: true, state: saveBankrollState(st) };
    } catch (_) {
      return { ok: false, error: 'Invalid DDSN Save Code.' };
    }
  }

  function resetBankroll(leagueId) {
    return saveBankrollState({ leagueId: leagueId || 'demo', balance: DEFAULT_BANKROLL, startingBalance: DEFAULT_BANKROLL, wins: 0, losses: 0, pushes: 0, slipLegs: [], tickets: [], updatedAt: Date.now() });
  }

  function runPlayoffMachine(data, overrides, alumniActive) {
    const ov = overrides || {};
    const latest = data.latestSeason;
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye);
    const byOwner = {};
    latest.teams.forEach((t) => {
      const f = data.franchiseMap[t.ownerId];
      byOwner[t.ownerId] = { ownerId: t.ownerId, rosterId: t.rosterId, displayName: f ? f.displayName : t.teamName, teamName: t.teamName, accountName: t.accountName, wins: t.wins, losses: t.losses, pf: t.pf, regSeed: t.regSeed, finalRank: t.finalRank, elo: f ? f.elo : 1500, scenarioNote: '' };
    });
    matchups.forEach((m) => {
      const key = m.week + '_' + m.matchupId;
      const picked = ov[key] || (m.homeProj >= m.awayProj ? m.homeOwnerId : m.awayOwnerId);
      const loser = picked === m.homeOwnerId ? m.awayOwnerId : m.homeOwnerId;
      const wT = byOwner[picked], lT = byOwner[loser];
      if (!wT || !lT) return;
      if (!m.isPlayoff) {
        wT.wins += 1; wT.pf = r1(wT.pf + (picked === m.homeOwnerId ? m.homeProj : m.awayProj));
        lT.losses += 1; lT.pf = r1(lT.pf + (loser === m.homeOwnerId ? m.homeProj : m.awayProj));
      } else {
        if (wT.finalRank > lT.finalRank) { const tmp = wT.finalRank; wT.finalRank = lT.finalRank; lT.finalRank = tmp; }
        const isWinBr = m.bracketLabel.indexOf('WINNERS') >= 0 || m.bracketLabel.indexOf('CHAMPIONSHIP') >= 0;
        wT.scenarioNote = isWinBr ? 'Advances in Winners Bracket' : (alumniActive ? 'Wins Consolation -> Moves Up Draft Board' : 'Wins Consolation');
        lT.scenarioNote = isWinBr ? 'Eliminated from Championship' : 'Drops in Consolation Bracket';
      }
    });
    const arr = Object.values(byOwner);
    const pCount = latest.playoffTeams || 6;
    if (!data.inPlayoffs) {
      arr.sort((a, b) => b.wins - a.wins || b.pf - a.pf);
      arr.forEach((t, i) => {
        t.projSeed = i + 1; t.finalRank = i + 1;
        t.scenarioNote = i < pCount ? (i < 2 ? 'Clinches First-Round Bye' : 'Playoff Seed #' + (i + 1)) : (i === pCount && alumniActive ? 'Enters 7th/8th 1.01 Bracket' : (i === arr.length - 1 ? 'Danger: League Loser Slot' : 'Consolation Bracket'));
      });
    } else {
      arr.sort((a, b) => a.finalRank - b.finalRank || a.regSeed - b.regSeed);
      arr.forEach((t, i) => { t.finalRank = i + 1; t.projSeed = t.regSeed; });
    }
    return { matchups, standings: arr, draftOrder: global.DDSNEngine.computeDraftOrder({ orderedTeams: arr, playoffTeams: pCount }, alumniActive) };
  }

  function simulateCrossEra(data, ownerA, seasonA, ownerB, seasonB) {
    const profile = (oid, yr) => {
      const f = data.franchiseMap[oid];
      const sObj = data.seasons.find((s) => s.season === Number(yr)) || data.latestSeason;
      const sc = [];
      (sObj.weeks || []).forEach((wk) => wk.games.forEach((g) => {
        if (g.isZeroZero) return;
        if (g.homeOwnerId === oid && g.homePoints > 0) sc.push(g.homePoints);
        if (g.awayOwnerId === oid && g.awayPoints > 0) sc.push(g.awayPoints);
      }));
      const mean = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : ((f && f.avgPpg) || 115);
      const vari = sc.length >= 2 ? sc.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / sc.length : 280;
      const log = f && f.seasonLogs ? f.seasonLogs.find((l) => l.season === Number(yr)) : null;
      return { ownerId: oid, season: Number(yr), label: yr + ' ' + (log ? log.teamName : ((f && f.displayName) || 'Team')), record: log ? log.wins + '-' + log.losses : '0-0', mean: r1(mean), sd: r1(Math.max(11, Math.min(34, Math.sqrt(vari)))), high: sc.length ? r1(Math.max.apply(null, sc)) : r1(mean + 35), low: sc.length ? r1(Math.min.apply(null, sc)) : r1(mean - 30) };
    };
    const pA = profile(ownerA, seasonA), pB = profile(ownerB, seasonB);
    const SIMS = 10000;
    let wA = 0, wB = 0, ties = 0, sA = 0, sB = 0, mA = 0, mB = 0, close = 999;
    const norm = () => Math.sqrt(-2 * Math.log(Math.max(1e-7, Math.random()))) * Math.cos(2 * Math.PI * Math.random());
    for (let i = 0; i < SIMS; i++) {
      const a = Math.max(40, pA.mean + norm() * pA.sd), b = Math.max(40, pB.mean + norm() * pB.sd), diff = a - b;
      sA += a; sB += b;
      if (Math.abs(diff) < close) close = Math.abs(diff);
      if (diff > 0.05) { wA++; if (diff > mA) mA = diff; }
      else if (diff < -0.05) { wB++; if (-diff > mB) mB = -diff; }
      else ties++;
    }
    return { iterations: SIMS, teamA: pA, teamB: pB, winsA: wA, winsB: wB, ties, winPctA: r1((wA / SIMS) * 100), winPctB: r1((wB / SIMS) * 100), avgScoreA: r1(sA / SIMS), avgScoreB: r1(sB / SIMS), maxMarginA: r1(mA), maxMarginB: r1(mB), closestMargin: r2(close) };
  }

  global.DDSNSportsbook = { probToAmerican, formatAmerican, calcPayout, computeParlayOdds, buildMatchupMarkets, buildFuturesMarkets, loadBankrollState, saveBankrollState, addLegToSlip, clearSlip, placeBetTicket, autoGradeTickets, exportSaveCode, importSaveCode, resetBankroll, runPlayoffMachine, simulateCrossEra };
})(window);
