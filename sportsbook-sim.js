/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — SPORTSBOOK, FUTURES & SIMULATOR ENGINE
   Unified Vegas + Kalshi odds, strict playoff eligibility, $1,000 localStorage
   auto-grading bankroll + Save Code backup, Playoff Machine & 10k Film Room.
   ========================================================================== */

(function (global) {
  'use strict';

  const DEFAULT_BANKROLL = 1000;
  const VIG = 1.045; // Standard ~4.5% sportsbook overround

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function r1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  }

  function r2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  /* ------------------------------------------------------------------------
     PROBABILITY <-> AMERICAN ODDS CONVERTERS
     ------------------------------------------------------------------------ */
  function probToAmerican(prob, applyVig) {
    const pRaw = clamp(Number(prob) || 0.5, 0.015, 0.985);
    const p = applyVig === false ? pRaw : clamp(pRaw * VIG, 0.02, 0.985);
    if (p >= 0.5) {
      return Math.round((-p / (1 - p)) * 100);
    }
    return Math.round(((1 - p) / p) * 100);
  }

  function formatAmerican(odds) {
    const n = Math.round(Number(odds) || -110);
    return n > 0 ? `+${n}` : `${n}`;
  }

  function americanToDecimal(odds) {
    const n = Number(odds) || -110;
    return n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
  }

  function calcPayout(stake, americanOdds) {
    const s = Math.max(0, Number(stake) || 0);
    return r2(s * americanToDecimal(americanOdds));
  }

  /* Normal CDF approximation for win probability */
  function normalCdf(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.39894228 * Math.exp((-z * z) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }

  /* Deterministic 6-point Kalshi probability trend series */
  function buildKalshiTrend(finalPct, seedNum, momentumShift) {
    const target = clamp(Math.round(finalPct), 3, 97);
    const shift = clamp(Number(momentumShift) || 0, -16, 16);
    const start = clamp(Math.round(target - shift), 5, 95);
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const wave = Math.sin((seedNum + i) * 1.7) * (1 - t) * 4.5;
      const v = i === 5 ? target : clamp(Math.round(start + (target - start) * t + wave), 2, 98);
      pts.push(v);
    }
    return pts;
  }

  /* ------------------------------------------------------------------------
     1. UNIFIED VEGAS + KALSHI MATCHUP MARKETS
     Blends starter projections, last-3 PPG, season PPG, ELO, volatility & live score.
     ------------------------------------------------------------------------ */
  function buildMatchupMarkets(data) {
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye);
    const byId = data.franchiseMap || {};

    return matchups.map((m, idx) => {
      const h = byId[m.homeOwnerId];
      const a = byId[m.awayOwnerId];
      if (!h || !a) return null;

      // Blend projections, 3-week form, season PPG, and ELO edge
      const eloEdgePts = (h.elo - a.elo) * 0.045;
      const projHome = Number(m.homeProj) || h.last3Ppg || h.avgPpg || 115;
      const projAway = Number(m.awayProj) || a.last3Ppg || a.avgPpg || 115;
      const formEdge = ((h.last3Ppg || h.avgPpg) - (a.last3Ppg || a.avgPpg)) * 0.25;

      // Live score adjustment if games have kicked off
      const liveStarted = !m.isZeroZero && (m.homePoints > 0 || m.awayPoints > 0);
      const liveMargin = liveStarted ? (m.homePoints - m.awayPoints) : 0;
      const liveWeight = liveStarted ? 0.55 : 0;

      const expectedMargin =
        (projHome - projAway) * (1 - liveWeight * 0.5) +
        eloEdgePts * 0.45 +
        formEdge * 0.35 +
        liveMargin * liveWeight;

      const combinedStd = Math.sqrt(
        Math.pow(Math.max(10, h.volatility || 16), 2) +
        Math.pow(Math.max(10, a.volatility || 16), 2)
      ) * (liveStarted ? 0.72 : 1.0);

      const homeProb = clamp(normalCdf(expectedMargin / Math.max(12, combinedStd)), 0.04, 0.96);
      const awayProb = 1 - homeProb;

      const spreadHome = r1(-Math.round(expectedMargin * 2) / 2); // standard .0 / .5 hook
      const spreadAway = r1(-spreadHome);
      const overUnder = r1(Math.round((projHome + projAway) * 2) / 2);

      const homeML = probToAmerican(homeProb, true);
      const awayML = probToAmerican(awayProb, true);
      const homeCents = Math.round(homeProb * 100);
      const awayCents = 100 - homeCents;

      const momentum = (h.last3Ppg - h.avgPpg) - (a.last3Ppg - a.avgPpg) + (liveStarted ? liveMargin * 0.35 : 0);
      const kalshiSeries = buildKalshiTrend(homeCents, idx * 7 + (m.week || 1), momentum);

      return {
        matchupId: m.matchupId,
        week: m.week,
        season: data.season,
        bracketLabel: m.bracketLabel,
        isPlayoff: m.isPlayoff,
        isRivalry: m.isRivalry,
        isBmfBout: m.isBmfBout,
        bmfDefenderId: m.bmfDefenderId,
        significanceScore: m.significanceScore,
        liveStarted,
        homeOwnerId: h.ownerId,
        awayOwnerId: a.ownerId,
        homePoints: m.homePoints,
        awayPoints: m.awayPoints,
        homeProj: r1(projHome),
        awayProj: r1(projAway),
        homeProb: r2(homeProb * 100),
        awayProb: r2(awayProb * 100),
        homeCents,
        awayCents,
        spreadHome,
        spreadAway,
        homeML,
        awayML,
        overUnder,
        kalshiSeries
      };
    }).filter(Boolean);
  }

  /* ------------------------------------------------------------------------
     2. PLAYOFF-AWARE & WAY-TOO-EARLY OFFSEASON FUTURES MARKETS
     Strictly enforces active Winners Bracket / Consolation 1.01 / Loser paths.
     ------------------------------------------------------------------------ */
  function determineBracketEligibility(data) {
    const latest = data.latestSeason;
    const teams = latest.teams || [];
    const rosterToOwner = {};
    teams.forEach((t) => { rosterToOwner[t.rosterId] = t.ownerId; });

    const allOwners = new Set(teams.map((t) => t.ownerId));
    const champAlive = new Set();
    const pick101Alive = new Set();
    const loserAlive = new Set();

    if (!data.inPlayoffs || data.isOffseason || data.isComplete) {
      return {
        champAlive: allOwners,
        pick101Alive: allOwners,
        loserAlive: allOwners,
        regSeasonClinchedOwnerId: (data.inPlayoffs || data.isComplete)
          ? (teams.find((t) => t.regSeed === 1)?.ownerId || null)
          : null
      };
    }

    const wb = latest.winnersBracket || [];
    const lb = latest.losersBracket || [];
    const playoffTeams = latest.playoffTeams || 6;

    // Winners Bracket: alive for Champion if in wb and NOT lost a championship-path game
    const wbEliminated = new Set();
    const wbParticipants = new Set();
    wb.forEach((b) => {
      if (b.t1) wbParticipants.add(b.t1);
      if (b.t2) wbParticipants.add(b.t2);
      // Any team that lost a non-placement or placement >1 game is eliminated from Championship
      if (b.l) wbEliminated.add(b.l);
      if (b.p && b.p > 1) {
        if (b.t1) wbEliminated.add(b.t1);
        if (b.t2) wbEliminated.add(b.t2);
      }
    });

    // Include bye teams (top seeds) even if their Round 2 game hasn't started
    teams.forEach((t) => {
      if (t.regSeed <= playoffTeams) {
        wbParticipants.add(t.rosterId);
      }
    });

    wbParticipants.forEach((rid) => {
      if (!wbEliminated.has(rid) && rosterToOwner[rid]) {
        champAlive.add(rosterToOwner[rid]);
      }
    });

    // Consolation 1.01 Path (7th/8th game: p === 1 in losersBracket)
    const p1Match = lb.find((b) => b.p === 1);
    if (p1Match && p1Match.t1 && p1Match.t2) {
      if (p1Match.w) {
        if (rosterToOwner[p1Match.w]) pick101Alive.add(rosterToOwner[p1Match.w]);
      } else {
        if (rosterToOwner[p1Match.t1]) pick101Alive.add(rosterToOwner[p1Match.t1]);
        if (rosterToOwner[p1Match.t2]) pick101Alive.add(rosterToOwner[p1Match.t2]);
      }
    } else {
      // Consolation Round 1 still active: teams outside winners bracket not yet dropped to bottom tier
      teams.forEach((t) => {
        if (t.regSeed > playoffTeams && t.regSeed <= playoffTeams + 4) {
          pick101Alive.add(t.ownerId);
        }
      });
    }

    // League Loser Path (bottom consolation game: highest `p` in losersBracket)
    const maxP = lb.reduce((mx, b) => Math.max(mx, Number(b.p) || 0), 0);
    const bottomMatch = lb.find((b) => b.p === maxP && maxP > 0);
    if (bottomMatch && bottomMatch.t1 && bottomMatch.t2) {
      if (bottomMatch.l) {
        if (rosterToOwner[bottomMatch.l]) loserAlive.add(rosterToOwner[bottomMatch.l]);
      } else {
        if (rosterToOwner[bottomMatch.t1]) loserAlive.add(rosterToOwner[bottomMatch.t1]);
        if (rosterToOwner[bottomMatch.t2]) loserAlive.add(rosterToOwner[bottomMatch.t2]);
      }
    } else {
      teams.forEach((t) => {
        if (t.regSeed > teams.length - 4) loserAlive.add(t.ownerId);
      });
    }

    // Safety fallback if bracket data is sparse in a custom Sleeper league
    if (!champAlive.size) teams.slice(0, playoffTeams).forEach((t) => champAlive.add(t.ownerId));
    if (!pick101Alive.size) teams.slice(playoffTeams).forEach((t) => pick101Alive.add(t.ownerId));
    if (!loserAlive.size) teams.slice(playoffTeams).forEach((t) => loserAlive.add(t.ownerId));

    return {
      champAlive,
      pick101Alive,
      loserAlive,
      regSeasonClinchedOwnerId: teams.find((t) => t.regSeed === 1)?.ownerId || null
    };
  }

  function runMonteCarloShares(candidates, strengthFn, iterations) {
    const n = iterations || 2000;
    const wins = {};
    candidates.forEach((c) => { wins[c.id] = 0; });
    if (!candidates.length) return wins;
    if (candidates.length === 1) {
      wins[candidates[0].id] = n;
      return wins;
    }

    // Fast deterministic-ish PRNG for crisp reproducible simulation
    let s = 918273;
    const nextRand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    const randNorm = () => {
      const u1 = Math.max(1e-6, nextRand());
      const u2 = nextRand();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };

    const parsed = candidates.map((c) => ({
      id: c.id,
      mean: strengthFn(c),
      vol: Math.max(10, c.vol || 18)
    }));

    for (let i = 0; i < n; i++) {
      let bestId = parsed[0].id;
      let bestVal = -Infinity;
      for (let j = 0; j < parsed.length; j++) {
        const sample = parsed[j].mean + randNorm() * parsed[j].vol;
        if (sample > bestVal) {
          bestVal = sample;
          bestId = parsed[j].id;
        }
      }
      wins[bestId] += 1;
    }
    return wins;
  }

  function buildFuturesMarkets(data, alumniActive) {
    const F = data.franchises || [];
    const elig = determineBracketEligibility(data);
    const isOffseasonMode = Boolean(data.isOffseason || data.isComplete);
    const cupName = alumniActive ? 'The Alumni Cup' : 'League Champion';
    const targetSeason = isOffseasonMode ? data.season + 1 : data.season;

    // 1. Champion / Alumni Cup Market
    const champPool = F.filter((f) => isOffseasonMode || elig.champAlive.has(f.ownerId));
    const champWins = runMonteCarloShares(
      champPool.map((f) => ({ id: f.ownerId, f, vol: f.volatility || 17 })),
      (item) => {
        const f = item.f;
        if (isOffseasonMode) {
          const ageBonus = Math.max(-18, (26.5 - (f.avgStarterAge || 26)) * 5.5);
          return f.elo * 0.12 + f.avgPpg * 0.55 + ageBonus + (f.futurePickScore || 50) * 0.18;
        }
        return f.elo * 0.14 + f.last3Ppg * 0.55 + f.avgPpg * 0.3;
      },
      2000
    );

    const championMarket = F.map((f, idx) => {
      const alive = isOffseasonMode || elig.champAlive.has(f.ownerId);
      const prob = alive ? clamp((champWins[f.ownerId] || 0) / 2000, 0.01, 0.96) : 0;
      const pct = r1(prob * 100);
      return {
        id: `fut_champ_${f.ownerId}`, ownerId: f.ownerId, label: f.displayName, subLabel: isOffseasonMode ? `Age ${f.avgStarterAge} • Cap ${f.futurePickScore}` : `ELO ${Math.round(f.elo)} • L3 ${f.last3Ppg}`, status: alive ? 'ALIVE' : 'ELIMINATED', probPct: pct, kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0, americanOdds: alive ? probToAmerican(prob, true) : null, kalshiSeries: alive ? buildKalshiTrend(pct, idx + 11, (f.last3Ppg - f.avgPpg) * 0.6) : [18, 14, 10, 6, 2, 0] }; }).sort((a, b) => b.probPct - a.probPct);  // 2. 1.01 Champion Market (strictly consolation 7th/8th alive during playoffs) const p101Pool = F.filter((f) => isOffseasonMode \vert{}\vert{} elig.pick101Alive.has(f.ownerId)); const p101Wins = runMonteCarloShares( p101Pool.map((f) => ({ id: f.ownerId, f, vol: f.volatility \vert{}\vert{} 18 })), (item) => { const f = item.f; if (isOffseasonMode) { // Mid-lower ELO teams have highest odds to land in the 7th/8th Alumni slot return alumniActive ? 140 - Math.abs(f.elo - 1465) * 0.22 + f.last3Ppg * 0.15 : 220 - f.elo * 0.11; } return f.elo * 0.13 + f.last3Ppg * 0.55; }, 2000 );  const pick101Market = F.map((f, idx) => { const alive = isOffseasonMode \vert{}\vert{} elig.pick101Alive.has(f.ownerId); const prob = alive ? clamp((p101Wins[f.ownerId] \vert{}\vert{} 0) / 2000, 0.01, 0.96) : 0; const pct = r1(prob * 100); return { id: `fut_101_${f.ownerId}`,
        ownerId: f.ownerId,
        label: f.displayName,
        subLabel: alive ? (alumniActive ? '7th/8th 1.01 Contender' : '1.01 Lottery Contender') : 'Ineligible (Other Bracket)',
        status: alive ? 'ALIVE' : 'INELIGIBLE',
        probPct: pct,
        kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
        americanOdds: alive ? probToAmerican(prob, true) : null,
        kalshiSeries: alive ? buildKalshiTrend(pct, idx + 31, 4) : [10, 8, 5, 2, 0, 0]
      };
    }).sort((a, b) => b.probPct - a.probPct);

    // 3. League Loser Market (strictly bottom consolation bracket alive during playoffs)
    const loserPool = F.filter((f) => isOffseasonMode || elig.loserAlive.has(f.ownerId));
    const loserWins = runMonteCarloShares(
      loserPool.map((f) => ({ id: f.ownerId, f, vol: f.volatility || 18 })),
      (item) => 260 - item.f.elo * 0.14 - item.f.last3Ppg * 0.45,
      2000
    );

    const loserMarket = F.map((f, idx) => {
      const alive = isOffseasonMode || elig.loserAlive.has(f.ownerId);
      const prob = alive ? clamp((loserWins[f.ownerId] || 0) / 2000, 0.01, 0.96) : 0;
      const pct = r1(prob * 100);
      return {
        id: `fut_loser_${f.ownerId}`, ownerId: f.ownerId, label: f.displayName, subLabel: alive ? `ELO ${Math.round(f.elo)} • Danger Zone` : 'Safe From Last Place',
        status: alive ? 'ALIVE' : 'SAFE',
        probPct: pct,
        kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
        americanOdds: alive ? probToAmerican(prob, true) : null,
        kalshiSeries: alive ? buildKalshiTrend(pct, idx + 51, -3) : [12, 8, 4, 1, 0, 0]
      };
    }).sort((a, b) => b.probPct - a.probPct);

    // 4. Regular Season Winner Market (CLINCHED during playoffs)
    const regClinched = Boolean(!isOffseasonMode && elig.regSeasonClinchedOwnerId);
    const regWins = regClinched ? {} : runMonteCarloShares(
      F.map((f) => ({ id: f.ownerId, f, vol: 16 })),
      (item) => item.f.elo * 0.12 + item.f.avgPpg * 0.55 + (item.f.currentSeasonStats?.wins || 0) * 6,
      2000
    );

    const regSeasonMarket = F.map((f, idx) => {
      if (regClinched) {
        const won = f.ownerId === elig.regSeasonClinchedOwnerId;
        return {
          id: `fut_reg_${f.ownerId}`,
          ownerId: f.ownerId,
          label: f.displayName,
          subLabel: won ? 'CLINCHED — #1 Regular Season Seed' : 'Regular Season Complete',
          status: won ? 'CLINCHED' : 'ELIMINATED',
          probPct: won ? 100 : 0,
          kalshiCents: won ? 100 : 0,
          americanOdds: null,
          kalshiSeries: won ? [42, 58, 72, 84, 95, 100] : [20, 14, 9, 4, 0, 0]
        };
      }
      const prob = clamp((regWins[f.ownerId] || 0) / 2000, 0.01, 0.96);
      const pct = r1(prob * 100);
      return {
        id: `fut_reg_${f.ownerId}`, ownerId: f.ownerId, label: f.displayName, subLabel: `ELO ${Math.round(f.elo)} • Avg ${f.avgPpg}`, status: 'ALIVE', probPct: pct, kalshiCents: Math.max(1, Math.round(pct)), americanOdds: probToAmerican(prob, true), kalshiSeries: buildKalshiTrend(pct, idx + 71, 3) }; }).sort((a, b) => b.probPct - a.probPct);  // 5. League MVP Market (Top 8 active players in current season) const mvpCandidates = Object.values(data.playerCareerMap \vert{}\vert{} {}) .map((p) => ({ playerId: p.playerId, name: p.name, pos: p.pos, pts: p.bySeason[data.season] \vert{}\vert{} 0, ownerId: p.ownerTimeline[p.ownerTimeline.length - 1]?.ownerId \vert{}\vert{} null })) .filter((p) => p.pts > 0) .sort((a, b) => b.pts - a.pts) .slice(0, 8);  const mvpWins = runMonteCarloShares( mvpCandidates.map((p) => ({ id: p.playerId, p, vol: 22 })), (item) => item.p.pts, 2000 );  const mvpMarket = mvpCandidates.map((p, idx) => { const prob = clamp((mvpWins[p.playerId] \vert{}\vert{} 0) / 2000, 0.01, 0.96); const pct = r1(prob * 100); const owner = data.franchiseMap[p.ownerId]; return { id: `fut_mvp_${p.playerId}`,
        playerId: p.playerId,
        ownerId: p.ownerId,
        label: `${p.name} (${p.pos})`,
        subLabel: `${r1(p.pts)} pts • ${owner ? owner.displayName : 'League'}`,
        status: 'ALIVE',
        probPct: pct,
        kalshiCents: Math.max(1, Math.round(pct)),
        americanOdds: probToAmerican(prob, true),
        kalshiSeries: buildKalshiTrend(pct, idx + 91, 5)
      };
    }).sort((a, b) => b.probPct - a.probPct);

    return {
      isOffseasonMode,
      targetSeason,
      markets: [
        { key: 'champion', title: `${targetSeason}${cupName}${isOffseasonMode ? ' (Way-Too-Early)' : ''}`, entries: championMarket }, { key: 'pick_101', title: `${targetSeason} 1.01 Champion${alumniActive ? ' (Alumni 7th/8th)' : ''}`, entries: pick101Market }, { key: 'loser', title: `${targetSeason} League Loser`, entries: loserMarket },
        { key: 'reg_season', title: `${targetSeason} Regular Season #1 Seed`, entries: regSeasonMarket },
        { key: 'mvp', title: `${data.season} League MVP`, entries: mvpMarket }
      ]
    };
  }

  /* ------------------------------------------------------------------------
     3. $1,000 LOCALSTORAGE BANKROLL, TICKET SLIP, AUTO-GRADING & SAVE CODE
     ------------------------------------------------------------------------ */
  function storageKey(leagueId) {
    return `ddsn_bankroll_v1_${leagueId \vert{}\vert{} 'demo'}`; }  function loadBankrollState(leagueId) { try { const raw = global.localStorage.getItem(storageKey(leagueId)); if (raw) { const parsed = JSON.parse(raw); if (parsed && typeof parsed.balance === 'number' && Array.isArray(parsed.tickets)) { return parsed; } } } catch (_) { /* fallback below */ } return { leagueId: leagueId \vert{}\vert{} 'demo', balance: DEFAULT_BANKROLL, startingBalance: DEFAULT_BANKROLL, wins: 0, losses: 0, pushes: 0, slipLegs: [], tickets: [], updatedAt: Date.now() }; }  function saveBankrollState(state) { try { state.updatedAt = Date.now(); global.localStorage.setItem(storageKey(state.leagueId), JSON.stringify(state)); } catch (_) { /* ignore quota errors */ } return state; }  function addLegToSlip(leagueId, leg) { const st = loadBankrollState(leagueId); const exists = st.slipLegs.findIndex((x) => x.legId === leg.legId); if (exists >= 0) st.slipLegs.splice(exists, 1); else st.slipLegs.push(leg); return saveBankrollState(st); }  function clearSlip(leagueId) { const st = loadBankrollState(leagueId); st.slipLegs = []; return saveBankrollState(st); }  function computeParlayOdds(legs) { if (!legs \vert{}\vert{} !legs.length) return -110; if (legs.length === 1) return Math.round(Number(legs[0].americanOdds) \vert{}\vert{} -110); const dec = legs.reduce((prod, l) => prod * americanToDecimal(l.americanOdds), 1); if (dec >= 2) return Math.round((dec - 1) * 100); return Math.round(-100 / Math.max(0.01, dec - 1)); }  function placeBetTicket(leagueId, stake) { const st = loadBankrollState(leagueId); const wager = r2(Number(stake) \vert{}\vert{} 0); if (!st.slipLegs.length) return { ok: false, error: 'Add at least one pick to your bet slip.' }; if (wager <= 0) return { ok: false, error: 'Enter a valid wager amount.' }; if (wager > st.balance) return { ok: false, error: `Insufficient bankroll ($${st.balance.toFixed(2)} available).` };

    const combinedOdds = computeParlayOdds(st.slipLegs);
    const potentialPayout = calcPayout(wager, combinedOdds);
    const ticket = {
      id: `DDSN-${Date.now().toString(36).toUpperCase().slice(-6)}`, type: st.slipLegs.length > 1 ? `${st.slipLegs.length}-Leg Parlay` : 'Straight Bet',
      placedAt: new Date().toISOString(),
      stake: wager,
      americanOdds: combinedOdds,
      potentialPayout,
      status: 'OPEN', // OPEN | WON | LOST | PUSH
      legs: st.slipLegs.map((l) => ({ ...l, result: 'OPEN' }))
    };

    st.balance = r2(st.balance - wager);
    st.tickets.unshift(ticket);
    st.slipLegs = [];
    saveBankrollState(st);
    return { ok: true, ticket, state: st };
  }

  /* Auto-grade OPEN tickets whenever Sleeper final week scores or season awards settle */
  function autoGradeTickets(data) {
    const st = loadBankrollState(data.leagueId);
    let gradedCount = 0;

    st.tickets.forEach((tk) => {
      if (tk.status !== 'OPEN') return;

      let allSettled = true;
      let anyLost = false;
      let allPushed = true;

      tk.legs.forEach((leg) => {
        if (leg.result && leg.result !== 'OPEN') {
          if (leg.result === 'LOST') anyLost = true;
          if (leg.result !== 'PUSH') allPushed = false;
          return;
        }

        // Matchup leg grading (only settles once week is finished — i.e., week < currentWeek or season complete)
        if (leg.kind === 'matchup') {
          const sObj = data.seasons.find((s) => s.season === Number(leg.season));
          const wkObj = sObj?.weeks.find((w) => w.week === Number(leg.week));
          const isFinal = Boolean(sObj && (sObj.isComplete || Number(leg.week) < data.currentWeek));
          const g = wkObj?.games.find((x) => String(x.matchupId) === String(leg.matchupId));

          if (!isFinal || !g || g.isZeroZero) {
            allSettled = false;
            return;
          }

          const hp = g.homePoints;
          const ap = g.awayPoints;
          if (leg.market === 'ml') {
            const pickPts = leg.side === 'home' ? hp : ap;
            const oppPts = leg.side === 'home' ? ap : hp;
            leg.result = pickPts > oppPts ? 'WON' : (pickPts < oppPts ? 'LOST' : 'PUSH');
          } else if (leg.market === 'spread') {
            const pickPts = leg.side === 'home' ? hp : ap;
            const oppPts = leg.side === 'home' ? ap : hp;
            const adj = pickPts + (Number(leg.line) || 0);
            leg.result = adj > oppPts ? 'WON' : (adj < oppPts ? 'LOST' : 'PUSH');
          } else if (leg.market === 'total') {
            const tot = hp + ap;
            const line = Number(leg.line) || 220;
            if (leg.side === 'over') leg.result = tot > line ? 'WON' : (tot < line ? 'LOST' : 'PUSH');
            else leg.result = tot < line ? 'WON' : (tot > line ? 'LOST' : 'PUSH');
          }
        } else if (leg.kind === 'future') {
          const sObj = data.seasons.find((s) => s.season === Number(leg.season));
          if (!sObj || !sObj.isComplete) {
            allSettled = false;
            return;
          }
          const winnerId =
            leg.market === 'champion' ? sObj.championOwnerId
              : leg.market === 'pick_101' ? sObj.pick101OwnerId
              : leg.market === 'loser' ? sObj.loserOwnerId
              : null;
          if (!winnerId) { allSettled = false; return; }
          leg.result = winnerId === leg.ownerId ? 'WON' : 'LOST';
        } else {
          allSettled = false;
        }

        if (leg.result === 'LOST') anyLost = true;
        if (leg.result !== 'PUSH') allPushed = false;
      });

      if (anyLost) {
        tk.status = 'LOST';
        st.losses += 1;
        gradedCount += 1;
      } else if (allSettled) {
        if (allPushed) {
          tk.status = 'PUSH';
          st.pushes += 1;
          st.balance = r2(st.balance + tk.stake);
        } else {
          tk.status = 'WON';
          st.wins += 1;
          st.balance = r2(st.balance + tk.potentialPayout);
        }
        gradedCount += 1;
      }
    });

    if (gradedCount > 0) saveBankrollState(st);
    return { state: st, gradedCount };
  }

  function exportSaveCode(leagueId) {
    const st = loadBankrollState(leagueId);
    const payload = JSON.stringify({
      v: 1,
      l: st.leagueId,
      b: st.balance,
      w: st.wins,
      ls: st.losses,
      p: st.pushes,
      t: st.tickets.slice(0, 25)
    });
    return btoa(unescape(encodeURIComponent(payload)));
  }

  function importSaveCode(leagueId, codeStr) {
    try {
      const json = decodeURIComponent(escape(atob(String(codeStr || '').trim())));
      const p = JSON.parse(json);
      if (typeof p.b !== 'number') throw new Error('Invalid code');
      const st = loadBankrollState(leagueId);
      st.balance = r2(p.b);
      st.wins = Number(p.w) || 0;
      st.losses = Number(p.ls) || 0;
      st.pushes = Number(p.p) || 0;
      st.tickets = Array.isArray(p.t) ? p.t : [];
      saveBankrollState(st);
      return { ok: true, state: st };
    } catch (_) {
      return { ok: false, error: 'Invalid DDSN Save Code. Make sure you copied the full string.' };
    }
  }

  function resetBankroll(leagueId) {
    const fresh = {
      leagueId: leagueId || 'demo',
      balance: DEFAULT_BANKROLL,
      startingBalance: DEFAULT_BANKROLL,
      wins: 0,
      losses: 0,
      pushes: 0,
      slipLegs: [],
      tickets: [],
      updatedAt: Date.now()
    };
    return saveBankrollState(fresh);
  }

  /* ------------------------------------------------------------------------
     4. INTERACTIVE ESPN PLAYOFF & ALUMNI DRAFT-ORDER MACHINE
     Allows clicking winners of active/remaining matchups to recalculate
     standings, seeds, Alumni 1.01-1.12 slots & clinch/elimination tags.
     ------------------------------------------------------------------------ */
  function runPlayoffMachine(data, overrides, alumniActive) {
    const ov = overrides || {};
    const latest = data.latestSeason;
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye);
    const byOwner = {};

    latest.teams.forEach((t) => {
      const f = data.franchiseMap[t.ownerId];
      byOwner[t.ownerId] = {
        ownerId: t.ownerId,
        rosterId: t.rosterId,
        displayName: f ? f.displayName : t.teamName,
        teamName: t.teamName,
        accountName: t.accountName,
        wins: t.wins,
        losses: t.losses,
        pf: t.pf,
        regSeed: t.regSeed,
        finalRank: t.finalRank,
        elo: f ? f.elo : 1500,
        scenarioNote: ''
      };
    });

    // Apply user-picked outcomes for active slate
    matchups.forEach((m) => {
      const key = `${m.week}_${m.matchupId}`;
      const picked = ov[key] || (m.homeProj >= m.awayProj ? m.homeOwnerId : m.awayOwnerId);
      const loser = picked === m.homeOwnerId ? m.awayOwnerId : m.homeOwnerId;
      const winTeam = byOwner[picked];
      const loseTeam = byOwner[loser];
      if (!winTeam || !loseTeam) return;

      if (!m.isPlayoff) {
        winTeam.wins += 1;
        winTeam.pf = r1(winTeam.pf + (picked === m.homeOwnerId ? m.homeProj : m.awayProj));
        loseTeam.losses += 1;
        loseTeam.pf = r1(loseTeam.pf + (loser === m.homeOwnerId ? m.homeProj : m.awayProj));
      } else {
        // Postseason swap: elevate winner ahead of loser in projected final finish
        if (winTeam.finalRank > loseTeam.finalRank) {
          const tmp = winTeam.finalRank;
          winTeam.finalRank = loseTeam.finalRank;
          loseTeam.finalRank = tmp;
        }
        winTeam.scenarioNote = m.bracketLabel.includes('WINNERS') || m.bracketLabel.includes('CHAMPIONSHIP')
          ? 'Advances in Winners Bracket'
          : (alumniActive ? 'Wins Consolation -> Moves Up Draft Board' : 'Wins Consolation Game');
        loseTeam.scenarioNote = m.bracketLabel.includes('WINNERS')
          ? 'Eliminated from Championship'
          : 'Drops in Consolation Bracket';
      }
    });

    const teamsArr = Object.values(byOwner);
    const playoffTeams = latest.playoffTeams || 6;

    if (!data.inPlayoffs) {
      teamsArr.sort((a, b) => b.wins - a.wins || b.pf - a.pf);
      teamsArr.forEach((t, i) => {
        t.projSeed = i + 1;
        t.finalRank = i + 1;
        if (i < playoffTeams) {
          t.scenarioNote = i < 2 ? 'Clinches First-Round Bye' : `Playoff Seed #${i + 1}`;
        } else if (i === playoffTeams) {
          t.scenarioNote = alumniActive ? 'Enters 7th/8th 1.01 Bracket' : 'First Team Out';
        } else if (i === teamsArr.length - 1) {
          t.scenarioNote = 'Danger: League Loser Slot';
        } else {
          t.scenarioNote = 'Consolation Bracket';
        }
      });
    } else {
      teamsArr.sort((a, b) => a.finalRank - b.finalRank || a.regSeed - b.regSeed);
      teamsArr.forEach((t, i) => {
        t.finalRank = i + 1;
        t.projSeed = t.regSeed;
      });
    }

    const simulatedDraftOrder = global.DDSNEngine.computeDraftOrder(
      { orderedTeams: teamsArr, playoffTeams },
      alumniActive
    );

    return {
      matchups,
      standings: teamsArr,
      draftOrder: simulatedDraftOrder
    };
  }

  /* ------------------------------------------------------------------------
     5. 10,000-GAME CROSS-ERA "FILM ROOM" MONTE CARLO SIMULATOR
     Pit any franchise from any season against any other franchise & season.
     ------------------------------------------------------------------------ */
  function simulateCrossEra(data, ownerA, seasonA, ownerB, seasonB) {
    const extractEraProfile = (oid, yr) => {
      const f = data.franchiseMap[oid];
      const sObj = data.seasons.find((s) => s.season === Number(yr)) || data.latestSeason;
      const scores = [];
      (sObj.weeks || []).forEach((wk) => {
        wk.games.forEach((g) => {
          if (g.isZeroZero) return;
          if (g.homeOwnerId === oid && g.homePoints > 0) scores.push(g.homePoints);
          if (g.awayOwnerId === oid && g.awayPoints > 0) scores.push(g.awayPoints);
        });
      });
      const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : (f?.avgPpg || 115);
      const variance = scores.length >= 2
        ? scores.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / scores.length
        : 280;
      const sd = Math.max(11, Math.min(34, Math.sqrt(variance)));
      const log = f?.seasonLogs?.find((l) => l.season === Number(yr));
      return {
        ownerId: oid,
        season: Number(yr),
        label: `${yr}${log ? log.teamName : (f?.displayName || 'Team')}`,
        record: log ? `${log.wins}-${log.losses}` : `${f?.wins \vert{}\vert{} 0}-${f?.losses || 0}`,
        mean: r1(mean),
        sd: r1(sd),
        high: scores.length ? r1(Math.max(...scores)) : r1(mean + 35),
        low: scores.length ? r1(Math.min(...scores)) : r1(mean - 30)
      };
    };

    const profA = extractEraProfile(ownerA, seasonA);
    const profB = extractEraProfile(ownerB, seasonB);

    const SIMS = 10000;
    let winsA = 0, winsB = 0, ties = 0;
    let sumA = 0, sumB = 0;
    let maxMarginA = 0, maxMarginB = 0;
    let closest = 999;

    const randNorm = () => {
      const u1 = Math.max(1e-7, Math.random());
      const u2 = Math.random();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };

    for (let i = 0; i < SIMS; i++) {
      const scA = Math.max(40, profA.mean + randNorm() * profA.sd);
      const scB = Math.max(40, profB.mean + randNorm() * profB.sd);
      sumA += scA;
      sumB += scB;
      const diff = scA - scB;
      const absDiff = Math.abs(diff);
      if (absDiff < closest) closest = absDiff;
      if (diff > 0.05) {
        winsA += 1;
        if (diff > maxMarginA) maxMarginA = diff;
      } else if (diff < -0.05) {
        winsB += 1;
        if (-diff > maxMarginB) maxMarginB = -diff;
      } else {
        ties += 1;
      }
    }

    return {
      iterations: SIMS,
      teamA: profA,
      teamB: profB,
      winsA,
      winsB,
      ties,
      winPctA: r1((winsA / SIMS) * 100),
      winPctB: r1((winsB / SIMS) * 100),
      avgScoreA: r1(sumA / SIMS),
      avgScoreB: r1(sumB / SIMS),
      maxMarginA: r1(maxMarginA),
      maxMarginB: r1(maxMarginB),
      closestMargin: r2(closest)
    };
  }

  /* ------------------------------------------------------------------------
     EXPORT PUBLIC API
     ------------------------------------------------------------------------ */
  global.DDSNSportsbook = {
    probToAmerican,
    formatAmerican,
    calcPayout,
    computeParlayOdds,
    buildMatchupMarkets,
    buildFuturesMarkets,
    loadBankrollState,
    saveBankrollState,
    addLegToSlip,
    clearSlip,
    placeBetTicket,
    autoGradeTickets,
    exportSaveCode,
    importSaveCode,
    resetBankroll,
    runPlayoffMachine,
    simulateCrossEra
  };
})(window);
