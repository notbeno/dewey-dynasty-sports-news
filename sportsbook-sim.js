/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — SPORTSBOOK, FUTURES & SIMULATOR ENGINE
   Unified Vegas + Kalshi odds, strict playoff eligibility, $1,000 localStorage
   auto-grading bankroll + Save Code backup, Playoff Machine & 10k Film Room.
   ========================================================================== */

(function (global) {
  'use strict';

  const DEFAULT_BANKROLL = 1000;
  const VIG = 1.045;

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

  function normalCdf(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.39894228 * Math.exp((-z * z) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }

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
     ------------------------------------------------------------------------ */
  function buildMatchupMarkets(data) {
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye);
    const byId = data.franchiseMap || {};

    return matchups.map((m, idx) => {
      const h = byId[m.homeOwnerId];
      const a = byId[m.awayOwnerId];
      if (!h || !a) return null;

      const eloEdgePts = (h.elo - a.elo) * 0.045;
      const projHome = Number(m.homeProj) || h.last3Ppg || h.avgPpg || 115;
      const projAway = Number(m.awayProj) || a.last3Ppg || a.avgPpg || 115;
      const formEdge = ((h.last3Ppg || h.avgPpg) - (a.last3Ppg || a.avgPpg)) * 0.25;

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

      const spreadHome = r1(-Math.round(expectedMargin * 2) / 2);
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
      let clinchedId = null;
      if (data.inPlayoffs || data.isComplete) {
        const seedOne = teams.find((t) => t.regSeed === 1);
        clinchedId = seedOne ? seedOne.ownerId : null;
      }
      return {
        champAlive: allOwners,
        pick101Alive: allOwners,
        loserAlive: allOwners,
        regSeasonClinchedOwnerId: clinchedId
      };
    }

    const wb = latest.winnersBracket || [];
    const lb = latest.losersBracket || [];
    const playoffTeams = latest.playoffTeams || 6;

    const wbEliminated = new Set();
    const wbParticipants = new Set();
    wb.forEach((b) => {
      if (b.t1) wbParticipants.add(b.t1);
      if (b.t2) wbParticipants.add(b.t2);
      if (b.l) wbEliminated.add(b.l);
      if (b.p && b.p > 1) {
        if (b.t1) wbEliminated.add(b.t1);
        if (b.t2) wbEliminated.add(b.t2);
      }
    });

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

    const p1Match = lb.find((b) => b.p === 1);
    if (p1Match && p1Match.t1 && p1Match.t2) {
      if (p1Match.w) {
        if (rosterToOwner[p1Match.w]) pick101Alive.add(rosterToOwner[p1Match.w]);
      } else {
        if (rosterToOwner[p1Match.t1]) pick101Alive.add(rosterToOwner[p1Match.t1]);
        if (rosterToOwner[p1Match.t2]) pick101Alive.add(rosterToOwner[p1Match.t2]);
      }
    } else {
      teams.forEach((t) => {
        if (t.regSeed > playoffTeams && t.regSeed <= playoffTeams + 4) {
          pick101Alive.add(t.ownerId);
        }
      });
    }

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

    if (!champAlive.size) teams.slice(0, playoffTeams).forEach((t) => champAlive.add(t.ownerId));
    if (!pick101Alive.size) teams.slice(playoffTeams).forEach((t) => pick101Alive.add(t.ownerId));
    if (!loserAlive.size) teams.slice(playoffTeams).forEach((t) => loserAlive.add(t.ownerId));

    const seedOne = teams.find((t) => t.regSeed === 1);
    return {
      champAlive,
      pick101Alive,
      loserAlive,
      regSeasonClinchedOwnerId: seedOne ? seedOne.ownerId : null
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
        id: `fut_champ_${f.ownerId}`,
        ownerId: f.ownerId,
        label: f.displayName,
        subLabel: isOffseasonMode
          ? `Age ${f.avgStarterAge} • Cap ${f.futurePickScore}`
          : `ELO ${Math.round(f.elo)} • L3 ${f.last3Ppg}`,
        status: alive ? 'ALIVE' : 'ELIMINATED',
        probPct: pct,
        kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
        americanOdds: alive ? probToAmerican(prob, true) : null,
        kalshiSeries: alive
          ? buildKalshiTrend(pct, idx + 11, (f.last3Ppg - f.avgPpg) * 0.6)
          : [18, 14, 10, 6, 2, 0]
      };
    }).sort((a, b) => b.probPct - a.probPct);

    // 2. 1.01 Champion Market
    const p101Pool = F.filter((f) => isOffseasonMode || elig.pick101Alive.has(f.ownerId));
    const p101Wins = runMonteCarloShares(
      p101Pool.map((f) => ({ id: f.ownerId, f, vol: f.volatility || 18 })),
      (item) => {
        const f = item.f;
        if (isOffseasonMode) {
          if (alumniActive) {
            return 140 - Math.abs(f.elo - 1465) * 0.22 + f.last3Ppg * 0.15;
          }
          return 220 - f.elo * 0.11;
        }
        return f.elo * 0.13 + f.last3Ppg * 0.55;
      },
      2000
    );

    const pick101Market = F.map((f, idx) => {
      const alive = isOffseasonMode || elig.pick101Alive.has(f.ownerId);
      const prob = alive ? clamp((p101Wins[f.ownerId] || 0) / 2000, 0.01, 0.96) : 0;
      const pct = r1(prob * 100);
      let subLabel = 'Ineligible (Other Bracket)';
      if (alive) {
        subLabel = alumniActive ? '7th/8th 1.01 Contender' : '1.01 Lottery Contender';
      }
      return {
        id: `fut_101_${f.ownerId}`,
        ownerId: f.ownerId,
        label: f.displayName,
        subLabel,
        status: alive ? 'ALIVE' : 'INELIGIBLE',
        probPct: pct,
        kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
        americanOdds: alive ? probToAmerican(prob, true) : null,
        kalshiSeries: alive ? buildKalshiTrend(pct, idx + 31, 4) : [10, 8, 5, 2, 0, 0]
      };
    }).sort((a, b) => b.probPct - a.probPct);

    // 3. League Loser Market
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
        id: `fut_loser_${f.ownerId}`,
        ownerId: f.ownerId,
        label: f.displayName,
        subLabel: alive ? `ELO ${Math.round(f.elo)} • Danger Zone` : 'Safe From Last Place',
        status: alive ? 'ALIVE' : 'SAFE',
        probPct: pct,
        kalshiCents: alive ? Math.max(1, Math.round(pct)) : 0,
        americanOdds: alive ? probToAmerican(prob, true) : null,
        kalshiSeries: alive ? buildKalshiTrend(pct, idx + 51, -3) : [12, 8, 4, 1, 0, 0]
      };
    }).sort((a, b
