/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — CORE SLEEPER API & ANALYTICS ENGINE
   ========================================================================== */

(function (global) {
  'use strict';

  const SLEEPER_BASE = 'https://api.sleeper.app/v1';
  const DB_NAME = 'ddsn_sleeper_cache_v1';
  const DB_STORE = 'kv';
  const PLAYERS_TTL_MS = 24 * 60 * 60 * 1000;
  const HISTORY_TTL_MS = 30 * 24 * 60 * 60 * 1000;

  /* ------------------------------------------------------------------------
     STAT FORMULA EXPLAINERS (? BUTTON REGISTRY)
     ------------------------------------------------------------------------ */
  const FORMULAS = {
    current_elo: {
      title: 'Current ELO Rating',
      formula: 'ELO_new = ELO_old + K * (Actual - Expected) * MarginMultiplier',
      detail: 'Starts every franchise at 1500 in the inaugural season with soft offseason mean-reversion (20% toward 1500). MarginMultiplier scales up to 1.65x for blowouts and K = 32 (40 in playoffs).'
    },
    power_index: {
      title: 'All-Time Power Index',
      formula: '0.32*WinPct + 0.22*PeakELO + 0.18*AllPlayPct + 0.16*TitlesScore + 0.12*AvgPlacementScore',
      detail: 'Composite career franchise score normalized to 0–100 combining win percentage, peak ELO, schedule-neutral All-Play %, championships/Alumni Cups, and playoff-first average finish.'
    },
    all_play: {
      title: 'All-Play Record & Luck Index',
      formula: 'Luck = Actual Wins - Expected All-Play Wins',
      detail: 'Each week compares your score against every other team in the league. Positive Luck means a favorable schedule; negative Luck signals tough opponent draws.'
    },
    efficiency: {
      title: 'Lineup Efficiency (Max PF %)',
      formula: 'Efficiency = (Actual Starters PF / Optimal Lineup Max PF) * 100',
      detail: 'Measures start/sit accuracy by comparing actual starting lineup scoring against the mathematically optimal lineup available on your roster each week.'
    },
    avg_placement: {
      title: 'Playoff-First Average Placement',
      formula: 'Mean(Final Postseason Bracket Finish across completed seasons)',
      detail: 'Prioritizes final bracket results over regular-season seeds (e.g., winning the 5th/6th place game records an official 5th-place finish). Regular-season seeds are displayed separately.'
    },
    alumni_order: {
      title: 'Alumni League 1.01 Linear Draft Order',
      formula: 'Consolation Brackets: 7th/8th = 1.01/1.02, 9th/10th = 1.03/1.04, 11th/12th = 1.05/1.06 | Winners Reversed = 1.07–1.12',
      detail: 'Rewards winning consolation games to prevent tanking. Automatically scales cleanly for 8, 10, 12, or 14-team leagues while keeping 1.01 Champion and League Loser separate.'
    },
    bmf_belt: {
      title: 'Lineal BMF Championship Belt',
      formula: 'Origin: Inaugural Season Week 1 High Scorer -> Transfers on any head-to-head loss',
      detail: 'Modeled after the UFC BMF title. Defended in regular season, playoff, and consolation games, carries over season-to-season, and stays with the champion in an exact tie.'
    },
    rivalry_index: {
      title: 'Arch-Rival Index',
      formula: 'Meetings*3 + PlayoffMeetings*12 + CloseGames(<10pts)*5 + ParityBonus',
      detail: 'Identifies each franchise’s #1 Arch-Rival based on frequency of clashes, postseason rematches, nail-biters decided by under 10 points, and series competitiveness.'
    },
    clutch_gene: {
      title: 'Playoff Clutch Gene Delta',
      formula: 'Clutch Delta = Career Playoff PPG - Career Regular Season PPG',
      detail: 'Positive delta flags Playoff Risers who elevate in Weeks 15–17; negative delta flags Regular Season Merchants whose scoring dips in the postseason.'
    },
    hot_seat: {
      title: 'GM Hot Seat Pressure (0–100)',
      formula: 'PlayoffDrought*18 + RecentELODrop + LowEfficiency + DraftMisses - TitleShield',
      detail: 'Higher score indicates warmer front-office pressure (Untouchable < 20, Extension 20–39, Safe 40–59, Warm Seat 60–79, Black Monday Watch 80+).'
    }
  };

  /* ------------------------------------------------------------------------
     2026 NFL TEAM BYE WEEKS (USED FOR BYE-WEEK APOCALYPSE MONITOR)
     ------------------------------------------------------------------------ */
  const NFL_BYE_WEEKS = {
    ARI: 11, ATL: 12, BAL: 14, BUF: 12, CAR: 11, CHI: 7, CIN: 12, CLE: 10,
    DAL: 7, DEN: 14, DET: 5, GB: 10, HOU: 14, IND: 14, JAX: 12, KC: 6,
    LAC: 5, LAR: 6, LV: 10, MIA: 6, MIN: 6, NE: 14, NO: 12, NYG: 11,
    NYJ: 12, PHI: 5, PIT: 9, SEA: 10, SF: 9, TB: 11, TEN: 5, WAS: 14
  };

  /* ------------------------------------------------------------------------
     EXCLUSIVE TITLE POOLS (ZERO DUPLICATES LEAGUE-WIDE)
     ------------------------------------------------------------------------ */
  const MAIN_TITLE_RULES = [
    { key: 'dynasty_king', label: 'The Franchise Standard', score: (f) => f.titles * 60 + f.powerIndex },
    { key: 'elo_titan', label: 'The Juggernaut', score: (f) => f.peakElo - 1400 + f.avgPpg * 1.5 },
    { key: 'bmf_brawler', label: 'The BMF Brawler', score: (f) => f.bmfWeeksHeld * 12 + f.bmfDefenses * 16 + (f.holdsBmf ? 35 : 0) },
    { key: 'playoff_assassin', label: 'December Assassin', score: (f) => f.playoffWins * 18 + f.clutchDelta * 2.5 },
    { key: 'scoring_machine', label: 'The Points Factory', score: (f) => f.careerPf / Math.max(1, f.gamesPlayed) * 1.8 },
    { key: 'trade_shark', label: 'The Deal Architect', score: (f) => f.tradeCount * 14 + f.tradeNetValue * 0.4 },
    { key: 'waiver_hawk', label: 'Midnight Waiver Hawk', score: (f) => f.waiverMoves * 8 + f.combine.waiverHustle },
    { key: 'draft_guru', label: 'War Room Savant', score: (f) => f.combine.draftValue * 1.5 + f.draftSteals * 15 },
    { key: 'heartbreak_kid', label: 'The Cardiac Kid', score: (f) => f.heartbreakers * 22 + f.closeWins * 10 },
    { key: 'iron_survivor', label: 'Battle-Tested Survivor', score: (f) => f.careerPa / Math.max(1, f.gamesPlayed) * 1.6 - f.luckIndex * 6 },
    { key: 'youth_architect', label: 'Future Blueprint', score: (f) => f.combine.youthBias * 1.4 + f.futurePickScore * 1.3 },
    { key: 'chaos_agent', label: 'Agent of Chaos', score: (f) => f.volatility * 3.5 + f.blowouts * 12 },
    { key: 'lottery_legend', label: 'The 1.01 Specialist', score: (f) => f.pick101Titles * 45 + f.loserTitles * 12 },
    { key: 'tactician', label: 'Lineup Tactician', score: (f) => f.efficiencyPct * 1.4 }
  ];

  const SUB_TITLE_RULES = [
    { key: 'qb_u', label: 'QB Factory', score: (f) => f.posDom.QB || 0 },
    { key: 'rb_u', label: 'Ground & Pound', score: (f) => f.posDom.RB || 0 },
    { key: 'wr_u', label: 'WR University', score: (f) => f.posDom.WR || 0 },
    { key: 'te_u', label: 'TE Whisperer', score: (f) => f.posDom.TE || 0 },
    { key: 'horseshoe', label: 'Schedule Magnet', score: (f) => f.luckIndex * 10 },
    { key: 'cursed', label: 'Schedule Cursed', score: (f) => -f.luckIndex * 10 },
    { key: 'bench_regret', label: 'Bench Blunderer', score: (f) => f.careerBenchLeft },
    { key: 'hammer', label: 'Mercy Rule', score: (f) => f.blowouts * 18 },
    { key: 'closer', label: 'Ice In The Veins', score: (f) => f.closeWins * 14 - f.closeLosses * 4 },
    { key: 'streaker', label: 'Heater Chaser', score: (f) => f.longestWinStreak * 15 },
    { key: 'boom_bust', label: 'Boom-or-Bust', score: (f) => f.volatility * 4 },
    { key: 'metronome', label: 'Human Metronome', score: (f) => 40 - f.volatility },
    { key: 'reg_merchant', label: 'Regular Season Merchant', score: (f) => -f.clutchDelta * 2 + f.regSeasonTitles * 20 },
    { key: 'playoff_riser', label: 'Playoff Riser', score: (f) => f.clutchDelta * 2.4 },
    { key: 'pro_bowl_mill', label: 'Pro-Bowl Pipeline', score: (f) => f.proBowlCount * 10 },
    { key: 'hof_curator', label: 'Canton Curator', score: (f) => f.hofCount * 18 },
    { key: 'pick_hoarder', label: 'Draft Capital Baron', score: (f) => f.futurePickScore * 1.5 },
    { key: 'win_now', label: 'All-In Contender', score: (f) => (f.avgStarterAge || 26) * 3 + f.currentElo * 0.03 },
    { key: 'trade_addict', label: 'Phone Always On', score: (f) => f.tradeCount * 10 },
    { key: 'loyalty_gm', label: 'Homegrown Roster', score: (f) => 50 - f.tradeCount * 4 },
    { key: 'stack_master', label: 'Stack Specialist', score: (f) => (f.bestStackPoints || 0) * 0.2 },
    { key: 'giant_killer', label: 'Giant Killer', score: (f) => f.upsetWins * 16 },
    { key: 'fast_starter', label: 'September Surge', score: (f) => f.earlySeasonPpg || 0 },
    { key: 'late_bloomer', label: 'November Climber', score: (f) => f.lateSeasonPpg || 0 },
    { key: 'rivalry_king', label: 'Rivalry Reaper', score: (f) => (f.archRivalWinPct || 0) * 100 },
    { key: 'silver_medal', label: 'Always The Bridesmaid', score: (f) => f.runnerUpCount * 35 },
    { key: 'nuclear_threat', label: 'Ceiling Shatterer', score: (f) => f.highestWeekScore || 0 },
    { key: 'iron_will', label: 'Gauntlet Tested', score: (f) => f.careerPa * 0.02 }
  ];

  /* ------------------------------------------------------------------------
     INDEXEDDB CACHE HELPERS (24H PLAYERS + COMPLETED SEASONS)
     ------------------------------------------------------------------------ */
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      const req = global.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function cacheGet(key, ttlMs) {
    try {
      const db = await openDb();
      if (!db) return null;
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => {
          const val = req.result;
          if (!val || !val.ts || (ttlMs && Date.now() - val.ts > ttlMs)) {
            resolve(null);
          } else {
            resolve(val.data);
          }
        };
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function cacheSet(key, data) {
    try {
      const db = await openDb();
      if (!db) return;
      await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put({ ts: Date.now(), data }, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {
      /* ignore quota errors */
    }
  }

  /* ------------------------------------------------------------------------
     THROTTLED SLEEPER FETCH PIPELINE
     ------------------------------------------------------------------------ */
  async function fetchJson(url, fallback) {
    try {
      const res = await fetch(url);
      if (!res.ok) return fallback !== undefined ? fallback : null;
      return await res.json();
    } catch (_) {
      return fallback !== undefined ? fallback : null;
    }
  }

  async function fetchInBatches(tasks, batchSize) {
    const results = [];
    const size = batchSize || 6;
    for (let i = 0; i < tasks.length; i += size) {
      const chunk = tasks.slice(i, i + size).map((fn) => fn());
      const done = await Promise.all(chunk);
      results.push(...done);
    }
    return results;
  }

  function avatarUrlFromId(avatarId) {
    if (!avatarId) return '';
    if (String(avatarId).startsWith('http')) return avatarId;
    return `https://sleepercdn.com/avatars/thumbs/${avatarId}`;
  }

  function round1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function stdDev(arr) {
    if (!arr || arr.length < 2) return 12;
    const mean = arr.reduce((s, x) => s + x, 0) / arr.length;
    const variance = arr.reduce((s, x) => s + (x - mean) * (x - mean), 0) / arr.length;
    return Math.sqrt(variance);
  }

  /* ------------------------------------------------------------------------
     PLAYER DICTIONARY HYDRATION (SLEEPER /v1/players/nfl CACHED 24H)
     ------------------------------------------------------------------------ */
  async function getPlayersDictionary(onProgress) {
    const cached = await cacheGet('sleeper_players_nfl', PLAYERS_TTL_MS);
    if (cached && Object.keys(cached).length > 1000) {
      return cached;
    }
    if (onProgress) onProgress(18, 'Downloading NFL player database (cached 24h)…');
    const raw = await fetchJson(`${SLEEPER_BASE}/players/nfl`, null);
    if (!raw) return {};

    // Trim payload to essential fields so IndexedDB stays light & fast
    const slim = {};
    for (const [id, p] of Object.entries(raw)) {
      if (!p) continue;
      const pos = p.position || (p.fantasy_positions && p.fantasy_positions[0]) || 'UNK';
      if (!['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].includes(pos)) continue;
      slim[id] = {
        id,
        name: p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || id,
        pos,
        team: p.team || null,
        age: Number(p.age) || null,
        yearsExp: p.years_exp != null ? Number(p.years_exp) : null,
        injuryStatus: p.injury_status || null,
        depthOrder: p.depth_chart_order != null ? Number(p.depth_chart_order) : null,
        rookieYear: p.metadata && p.metadata.rookie_year ? Number(p.metadata.rookie_year) : null
      };
    }
    await cacheSet('sleeper_players_nfl', slim);
    return slim;
  }

  async function fetchTrendingPlayers() {
    const [adds, drops] = await Promise.all([
      fetchJson(`${SLEEPER_BASE}/players/nfl/trending/add?lookback_hours=24&limit=40`, []),
      fetchJson(`${SLEEPER_BASE}/players/nfl/trending/drop?lookback_hours=24&limit=40`, [])
    ]);
    return {
      adds: Array.isArray(adds) ? adds : [],
      drops: Array.isArray(drops) ? drops : []
    };
  }

  /* ------------------------------------------------------------------------
     SLEEPER WEEKLY PROJECTIONS (OPTIONAL UNDOCUMENTED ENDPOINT + FALLBACK)
     ------------------------------------------------------------------------ */
  async function tryFetchWeeklyProjections(season, week, scoringSettings) {
    const url = `https://api.sleeper.com/projections/nfl/${season}/${week}?season_type=regular`;
    const data = await fetchJson(url, null);
    if (!Array.isArray(data) || !data.length) return {};

    const sc = scoringSettings || {};
    const out = {};
    for (const row of data) {
      if (!row || !row.player_id || !row.stats) continue;
      const s = row.stats;
      let pts = 0;
      if (sc.rec === 1 && s.pts_ppr != null) pts = Number(s.pts_ppr);
      else if (sc.rec === 0.5 && s.pts_half_ppr != null) pts = Number(s.pts_half_ppr);
      else if (s.pts_std != null) pts = Number(s.pts_std);
      else {
        pts =
          (s.pass_yd || 0) * (sc.pass_yd || 0.04) +
          (s.pass_td || 0) * (sc.pass_td || 4) +
          (s.pass_int || 0) * (sc.pass_int || -1) +
          (s.rush_yd || 0) * (sc.rush_yd || 0.1) +
          (s.rush_td || 0) * (sc.rush_td || 6) +
          (s.rec || 0) * (sc.rec != null ? sc.rec : 1) +
          (s.rec_yd || 0) * (sc.rec_yd || 0.1) +
          (s.rec_td || 0) * (sc.rec_td || 6);
      }
      if (pts > 0) out[row.player_id] = round2(pts);
    }
    return out;
  }

  /* ------------------------------------------------------------------------
     PLAYOFF BRACKET FINAL PLACEMENT RESOLVER (PLAYOFF-FIRST RULE)
     ------------------------------------------------------------------------ */
  function resolveFinalPlacements(seasonObj) {
    const teams = seasonObj.teams || [];
    const teamCount = teams.length;
    const regSorted = [...teams].sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.pf - a.pf;
    });

    regSorted.forEach((t, idx) => {
      t.regSeed = idx + 1;
      t.finalRank = idx + 1; // baseline before bracket overrides
    });

    const byRoster = {};
    teams.forEach((t) => { byRoster[t.rosterId] = t; });

    const wb = Array.isArray(seasonObj.winnersBracket) ? seasonObj.winnersBracket : [];
    const lb = Array.isArray(seasonObj.losersBracket) ? seasonObj.losersBracket : [];

    // Apply Sleeper bracket placement games (`p` = place the winner finishes)
    wb.forEach((m) => {
      if (m && m.p && m.w && m.l) {
        if (byRoster[m.w]) byRoster[m.w].finalRank = Number(m.p);
        if (byRoster[m.l]) byRoster[m.l].finalRank = Number(m.p) + 1;
      }
    });

    const playoffTeams = Number(seasonObj.playoffTeams) || (teamCount >= 12 ? 6 : 4);
    lb.forEach((m) => {
      if (m && m.p && m.w && m.l) {
        // Sleeper losers_bracket `p` is 1-based within the consolation bracket (1 = best consolation finish)
        const baseOffset = playoffTeams;
        const winRank = Number(m.p) > playoffTeams ? Number(m.p) : baseOffset + (Number(m.p) - 1) * 2 + 1;
        const loseRank = winRank + 1;
        if (byRoster[m.w] && winRank <= teamCount) byRoster[m.w].finalRank = winRank;
        if (byRoster[m.l] && loseRank <= teamCount) byRoster[m.l].finalRank = loseRank;
      }
    });

    // Guarantee unique 1..N ordering if any slot collided
    const used = new Set();
    const ordered = [...teams].sort((a, b) => {
      if (a.finalRank !== b.finalRank) return a.finalRank - b.finalRank;
      return a.regSeed - b.regSeed;
    });
    ordered.forEach((t, i) => {
      if (used.has(t.finalRank)) t.finalRank = i + 1;
      used.add(t.finalRank);
    });
    ordered.sort((a, b) => a.finalRank - b.finalRank);
    ordered.forEach((t, i) => { t.finalRank = i + 1; });

    // Extract explicit Champion, Runner-Up, 1.01 Winner, and League Loser
    const champMatch = wb.find((m) => m.p === 1);
    const champRosterId = champMatch && champMatch.w ? champMatch.w : (seasonObj.isComplete ? ordered[0]?.rosterId : null);
    const runnerUpRosterId = champMatch && champMatch.l ? champMatch.l : (seasonObj.isComplete ? ordered[1]?.rosterId : null);

    // Consolation 7th/8th game (p === 1 in losersBracket) wins 1.01
    const c101Match = lb.find((m) => m.p === 1);
    const pick101RosterId = c101Match && c101Match.w
      ? c101Match.w
      : (seasonObj.isComplete ? ordered[playoffTeams]?.rosterId : null);

    const lastTeam = ordered[ordered.length - 1];
    const loserRosterId = seasonObj.isComplete && lastTeam ? lastTeam.rosterId : null;

    seasonObj.championOwnerId = champRosterId && byRoster[champRosterId] ? byRoster[champRosterId].ownerId : null;
    seasonObj.runnerUpOwnerId = runnerUpRosterId && byRoster[runnerUpRosterId] ? byRoster[runnerUpRosterId].ownerId : null;
    seasonObj.pick101OwnerId = pick101RosterId && byRoster[pick101RosterId] ? byRoster[pick101RosterId].ownerId : null;
    seasonObj.loserOwnerId = loserRosterId && byRoster[loserRosterId] ? byRoster[loserRosterId].ownerId : null;
    seasonObj.orderedTeams = ordered;
  }

  /* ------------------------------------------------------------------------
     ALUMNI LEAGUE 1.01 LINEAR DRAFT ORDER CALCULATOR (AUTO-SCALES 8/10/12/14)
     12-team: 7th=1.01, 8th=1.02, 9th=1.03, 10th=1.04, 11th=1.05, 12th=1.06,
              Winners reversed: 6th=1.07, 5th=1.08, 4th=1.09, 3rd=1.10, 2nd=1.11, 1st=1.12
     10-team (4 playoff): 5th=1.01 .. 10th=1.06, 4th=1.07 .. 1st=1.10
     ------------------------------------------------------------------------ */
  function computeDraftOrder(seasonObj, alumniActive) {
    const ordered = seasonObj.orderedTeams || [];
    const n = ordered.length;
    if (!n) return [];

    const playoffTeams = Number(seasonObj.playoffTeams) || (n >= 12 ? 6 : 4);
    const winners = ordered.slice(0, playoffTeams); // ranks 1..P
    const consolation = ordered.slice(playoffTeams); // ranks P+1..N

    let draftSeq;
    if (alumniActive) {
      // Consolation finishes in ascending order (7th=1.01, 8th=1.02, ..., 12th=1.06),
      // followed by Winners Bracket reversed (6th=1.07 ... 1st=1.12)
      draftSeq = [...consolation, ...[...winners].reverse()];
    } else {
      // Standard reverse-standings order (Last place = 1.01 ... Champion = 1.12)
      draftSeq = [...ordered].reverse();
    }

    return draftSeq.map((team, idx) => {
      const slot = idx + 1;
      const pickCode = `1.${String(slot).padStart(2, '0')}`;
      let reason = '';
      if (alumniActive) {
        if (team.finalRank > playoffTeams) {
          const pairLow = playoffTeams + Math.floor((team.finalRank - playoffTeams - 1) / 2) * 2 + 1;
          const pairHigh = Math.min(n, pairLow + 1);
          const wonGame = team.finalRank === pairLow;
          reason = `${wonGame ? 'Winner' : 'Loser'} of ${pairLow}th/${pairHigh}th Game (${ordinal(team.finalRank)})`;
        } else {
          reason = `Winners Bracket Reversed (${ordinal(team.finalRank)} Place)`;
        }
      } else {
        reason = `Reverse Final Finish (${ordinal(team.finalRank)} Place)`;
      }

      return {
        slot,
        pickCode,
        originalOwnerId: team.ownerId,
        originalRosterId: team.rosterId,
        currentOwnerId: team.ownerId, // updated with traded_picks later
        teamName: team.teamName,
        accountName: team.accountName,
        finalRank: team.finalRank,
        regSeed: team.regSeed,
        reason
      };
    });
  }

  function ordinal(n) {
    const num = Number(n) || 0;
    const s = ['th', 'st', 'nd', 'rd'];
    const v = num % 100;
    return num + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  /* ------------------------------------------------------------------------
     LIVE SLEEPER MULTI-SEASON LOADER
     ------------------------------------------------------------------------ */
  async function loadSleeperLeague(leagueId, onProgress) {
    const report = (pct, msg) => { if (onProgress) onProgress(pct, msg); };

    report(8, 'Checking NFL calendar & Sleeper league state…');
    const nflState = await fetchJson(`${SLEEPER_BASE}/state/nfl`, {
      season: '2026',
      week: 16,
      season_type: 'regular'
    });

    const players = await getPlayersDictionary(onProgress);
    const trendingPromise = fetchTrendingPlayers();

    report(26, 'Tracing multi-season league history…');
    const leagueChain = [];
    let cursorId = String(leagueId).trim();
    const seen = new Set();

    while (cursorId && !seen.has(cursorId) && leagueChain.length < 8) {
      seen.add(cursorId);
      const meta = await fetchJson(`${SLEEPER_BASE}/league/${cursorId}`, null);
      if (!meta || !meta.league_id) break;
      leagueChain.push(meta);
      cursorId = meta.previous_league_id || null;
    }

    if (!leagueChain.length) {
      throw new Error('Could not find a Sleeper league with that ID.');
    }

    // Reverse to chronological order (oldest -> newest)
    leagueChain.reverse();

    const seasons = [];
    for (let sIdx = 0; sIdx < leagueChain.length; sIdx++) {
      const meta = leagueChain[sIdx];
      const isLatest = sIdx === leagueChain.length - 1;
      const isComplete = meta.status === 'complete' || (!isLatest && meta.status !== 'pre_draft');
      const cacheKey = `season_v1_${meta.league_id}`;

      report(
        30 + Math.round((sIdx / leagueChain.length) * 48),
        `Hydrating ${meta.season} season (${meta.name})…`
      );

      let rawSeason = isComplete ? await cacheGet(cacheKey, HISTORY_TTL_MS) : null;

      if (!rawSeason) {
        const [users, rosters, winnersBracket, losersBracket, drafts, tradedPicks] = await Promise.all([
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/users`, []),
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/rosters`, []),
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/winners_bracket`, []),
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/losers_bracket`, []),
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/drafts`, []),
          fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/traded_picks`, [])
        ]);

        const playoffStart = Number(meta.settings?.playoff_week_start) || 15;
        const maxWeek = isComplete
          ? Math.min(18, playoffStart + 2)
          : Math.min(18, Math.max(1, Number(nflState.week) || Number(meta.settings?.leg) || 1));

        const weekTasks = [];
        for (let w = 1; w <= maxWeek; w++) {
          weekTasks.push(async () => {
            const [matchups, txns] = await Promise.all([
              fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/matchups/${w}`, []),
              fetchJson(`${SLEEPER_BASE}/league/${meta.league_id}/transactions/${w}`, [])
            ]);
            return { week: w, matchups: Array.isArray(matchups) ? matchups : [], txns: Array.isArray(txns) ? txns : [] };
          });
        }
        const weeksData = await fetchInBatches(weekTasks, 5);

        // Fetch draft picks for the league's primary draft
        const draftBoards = [];
        for (const d of (Array.isArray(drafts) ? drafts : []).slice(0, 2)) {
          const picks = await fetchJson(`${SLEEPER_BASE}/draft/${d.draft_id}/picks`, []);
          draftBoards.push({
            draftId: d.draft_id,
            season: Number(d.season || meta.season),
            type: d.type || 'snake',
            status: d.status || 'complete',
            rounds: Number(d.settings?.rounds) || 4,
            slotToRosterId: d.slot_to_roster_id || {},
            picks: Array.isArray(picks) ? picks : []
          });
        }

        rawSeason = {
          meta,
          users: Array.isArray(users) ? users : [],
          rosters: Array.isArray(rosters) ? rosters : [],
          winnersBracket: Array.isArray(winnersBracket) ? winnersBracket : [],
          losersBracket: Array.isArray(losersBracket) ? losersBracket : [],
          weeksData,
          draftBoards,
          tradedPicks: Array.isArray(tradedPicks) ? tradedPicks : []
        };

        if (isComplete) {
          await cacheSet(cacheKey, rawSeason);
        }
      }

      seasons.push(normalizeSleeperSeason(rawSeason, players, isLatest, isComplete, nflState));
    }

    report(82, 'Fetching weekly projections & live waiver market…');
    const latestSeason = seasons[seasons.length - 1];
    const [trending, weeklyProjections] = await Promise.all([
      trendingPromise,
      latestSeason.isComplete
        ? Promise.resolve({})
        : tryFetchWeeklyProjections(latestSeason.season, latestSeason.currentWeek, latestSeason.scoringSettings)
    ]);

    report(90, 'Computing ELO curves, BMF Belt, HOF, Pro Bowls & Trade Grades…');
    return compileLeagueDataset({
      source: 'sleeper',
      nflState,
      players,
      trending,
      weeklyProjections,
      seasons
    });
  }

  function normalizeSleeperSeason(raw, players, isLatest, isComplete, nflState) {
    const meta = raw.meta;
    const seasonYear = Number(meta.season);
    const playoffStart = Number(meta.settings?.playoff_week_start) || 15;
    const playoffTeams = Number(meta.settings?.playoff_teams) || (raw.rosters.length >= 12 ? 6 : 4);
    const leagueType = Number(meta.settings?.type) || 0; // 2 = Dynasty, 1 = Keeper, 0 = Redraft

    const userMap = {};
    raw.users.forEach((u) => { userMap[u.user_id] = u; });

    const teams = raw.rosters.map((r) => {
      const u = userMap[r.owner_id] || {};
      const accountName = u.display_name || `Manager_${r.roster_id}`;
      const teamName = (u.metadata && u.metadata.team_name) || accountName;
      const avatarId = (u.metadata && u.metadata.avatar) || u.avatar || '';
      return {
        rosterId: r.roster_id,
        ownerId: r.owner_id || `orphan_${r.roster_id}`,
        accountName,
        teamName,
        avatarUrl: avatarUrlFromId(avatarId),
        players: Array.isArray(r.players) ? r.players : [],
        starters: Array.isArray(r.starters) ? r.starters : [],
        reserve: Array.isArray(r.reserve) ? r.reserve : [],
        taxi: Array.isArray(r.taxi) ? r.taxi : [],
        wins: Number(r.settings?.wins) || 0,
        losses: Number(r.settings?.losses) || 0,
        ties: Number(r.settings?.ties) || 0,
        pf: round2((Number(r.settings?.fpts) || 0) + (Number(r.settings?.fpts_decimal) || 0) / 100),
        pa: round2((Number(r.settings?.fpts_against) || 0) + (Number(r.settings?.fpts_against_decimal) || 0) / 100),
        maxPf: round2((Number(r.settings?.ppts) || 0) + (Number(r.settings?.ppts_decimal) || 0) / 100),
        waiverBudgetUsed: Number(r.settings?.waiver_budget_used) || 0
      };
    });

    const rosterToOwner = {};
    teams.forEach((t) => { rosterToOwner[t.rosterId] = t.ownerId; });

    // Normalize weekly matchups & detect live/active week
    const weeks = [];
    const transactions = [];
    let currentWeek = 1;

    raw.weeksData.forEach((wd) => {
      const w = wd.week;
      const byMid = {};
      wd.matchups.forEach((m) => {
        if (!m || m.roster_id == null) return;
        const mid = m.matchup_id || `bye_${m.roster_id}`;
        if (!byMid[mid]) byMid[mid] = [];
        byMid[mid].push(m);
      });

      const games = [];
      let totalWeekPts = 0;

      Object.entries(byMid).forEach(([mid, pair]) => {
        if (pair.length === 2) {
          const [a, b] = pair;
          const aPts = round2(a.points || 0);
          const bPts = round2(b.points || 0);
          totalWeekPts += aPts + bPts;
          games.push({
            matchupId: String(mid),
            week: w,
            isPlayoff: w >= playoffStart,
            homeRosterId: a.roster_id,
            awayRosterId: b.roster_id,
            homeOwnerId: rosterToOwner[a.roster_id],
            awayOwnerId: rosterToOwner[b.roster_id],
            homePoints: aPts,
            awayPoints: bPts,
            homeStarters: a.starters || [],
            awayStarters: b.starters || [],
            homePlayersPoints: a.players_points || {},
            awayPlayersPoints: b.players_points || {},
            isZeroZero: aPts === 0 && bPts === 0
          });
        } else if (pair.length === 1) {
          const a = pair[0];
          const aPts = round2(a.points || 0);
          totalWeekPts += aPts;
          games.push({
            matchupId: `bye_${a.roster_id}`,
            week: w,
            isPlayoff: w >= playoffStart,
            isBye: true,
            homeRosterId: a.roster_id,
            awayRosterId: null,
            homeOwnerId: rosterToOwner[a.roster_id],
            awayOwnerId: null,
            homePoints: aPts,
            awayPoints: 0,
            homeStarters: a.starters || [],
            awayStarters: [],
            homePlayersPoints: a.players_points || {},
            awayPlayersPoints: {},
            isZeroZero: aPts === 0
          });
        }
      });

      if (games.length) {
        weeks.push({
          week: w,
          isPlayoff: w >= playoffStart,
          totalPoints: round2(totalWeekPts),
          allZero: games.every((g) => g.isZeroZero),
          games
        });
        currentWeek = w;
      }

      wd.txns.forEach((tx) => {
        if (!tx || tx.status !== 'complete') return;
        transactions.push({
          id: tx.transaction_id,
          season: seasonYear,
          week: w,
          type: tx.type, // trade, waiver, free_agent
          created: tx.created || Date.now(),
          rosterIds: tx.roster_ids || [],
          adds: tx.adds || {},
          drops: tx.drops || {},
          draftPicks: tx.draft_picks || [],
          waiverBid: Number(tx.settings?.waiver_bid) || 0
        });
      });
    });

    if (!isComplete && nflState && Number(nflState.season) === seasonYear && Number(nflState.week)) {
      currentWeek = Math.min(18, Number(nflState.week));
    }

    const inPlayoffs = !isComplete && currentWeek >= playoffStart;
    const isOffseason = isLatest && (isComplete || (nflState && nflState.season_type === 'off'));

    return {
      leagueId: meta.league_id,
      leagueName: meta.name || 'DDSN Sleeper League',
      season: seasonYear,
      status: meta.status,
      isComplete,
      isLatest,
      isOffseason,
      inPlayoffs,
      currentWeek,
      playoffStart,
      playoffTeams,
      leagueType,
      isDynasty: leagueType === 2,
      formatLabel: leagueType === 2 ? 'Dynasty' : (leagueType === 1 ? 'Keeper' : 'Redraft'),
      rosterPositions: Array.isArray(meta.roster_positions) ? meta.roster_positions : ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'BN'],
      scoringSettings: meta.scoring_settings || { rec: 1 },
      taxiSlots: Number(meta.settings?.taxi_slots) || 0,
      taxiYears: Number(meta.settings?.taxi_years) || 2,
      reserveSlots: Number(meta.settings?.reserve_slots) || 2,
      teams,
      weeks,
      winnersBracket: raw.winnersBracket,
      losersBracket: raw.losersBracket,
      transactions,
      draftBoards: raw.draftBoards,
      tradedPicks: raw.tradedPicks
    };
  }

  /* ------------------------------------------------------------------------
     CORE COMPILATION ENGINE (RUNS IDENTICALLY ON LIVE SLEEPER & DEMO DATA)
     ------------------------------------------------------------------------ */
  function compileLeagueDataset(input) {
    const { source, nflState, players, trending, weeklyProjections, seasons } = input;
    const latest = seasons[seasons.length - 1];
    const isDynasty = Boolean(latest.isDynasty);

    // 1. Build franchise identity registry keyed by ownerId
    const franchiseMap = {};
    seasons.forEach((s) => {
      resolveFinalPlacements(s);
      s.teams.forEach((t) => {
        if (!franchiseMap[t.ownerId]) {
          franchiseMap[t.ownerId] = {
            ownerId: t.ownerId,
            rosterId: t.rosterId,
            accountName: t.accountName,
            teamName: t.teamName,
            displayName: isDynasty ? t.teamName : t.accountName,
            avatarUrl: t.avatarUrl,
            previousNames: [],
            avatarHistory: [],
            seasonsPlayed: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            playoffWins: 0,
            playoffLosses: 0,
            careerPf: 0,
            careerPa: 0,
            careerMaxPf: 0,
            careerBenchLeft: 0,
            gamesPlayed: 0,
            regGames: 0,
            regPf: 0,
            playoffGames: 0,
            playoffPf: 0,
            allPlayWins: 0,
            allPlayLosses: 0,
            titles: 0,
            runnerUpCount: 0,
            pick101Titles: 0,
            loserTitles: 0,
            regSeasonTitles: 0,
            completedPlacements: [],
            regSeeds: [],
            weeklyScores: [],
            earlyScores: [],
            lateScores: [],
            elo: 1500,
            peakElo: 1500,
            lowElo: 1500,
            weeksAtOne: 0,
            eloHistory: [],
            heartbreakers: 0,
            blowouts: 0,
            closeWins: 0,
            closeLosses: 0,
            upsetWins: 0,
            currentStreak: 0,
            longestWinStreak: 0,
            longestLossStreak: 0,
            highestWeekScore: 0,
            lowestWeekScore: 999,
            worstBenchBlunder: null,
            trophies: [],
            bmfWeeksHeld: 0,
            bmfDefenses: 0,
            holdsBmf: false,
            tradeCount: 0,
            tradeNetValue: 0,
            waiverMoves: 0,
            draftSteals: 0,
            proBowlCount: 0,
            hofCount: 0,
            posScoring: { QB: 0, RB: 0, WR: 0, TE: 0, K: 0, DEF: 0 },
            posCounts: { QB: 0, RB: 0, WR: 0, TE: 0, K: 0, DEF: 0 },
            posDom: { QB: 0, RB: 0, WR: 0, TE: 0, K: 0, DEF: 0 },
            h2h: {},
            oppPlayerDamage: {},
            seasonLogs: [],
            allTimePlayerMap: {},
            currentRoster: [],
            currentStarters: [],
            currentReserve: [],
            currentTaxi: [],
            currentSeasonStats: null
          };
        }
        const f = franchiseMap[t.ownerId];
        f.rosterId = t.rosterId;
        f.accountName = t.accountName;
        f.teamName = t.teamName;
        f.displayName = isDynasty ? t.teamName : t.accountName;
        if (t.avatarUrl) f.avatarUrl = t.avatarUrl;
        f.previousNames.push({ season: s.season, name: t.teamName, accountName: t.accountName });
        f.avatarHistory.push({ season: s.season, avatarUrl: t.avatarUrl, teamName: t.teamName });
        f.seasonsPlayed += 1;

        if (s.isLatest) {
          f.currentRoster = t.players || [];
          f.currentStarters = t.starters || [];
          f.currentReserve = t.reserve || [];
          f.currentTaxi = t.taxi || [];
          f.currentSeasonStats = t;
        }
      });
    });

    const franchises = Object.values(franchiseMap);
    const ownerIds = franchises.map((f) => f.ownerId);

    // 2. Chronological Week-by-Week Engine (ELO, H2H, All-Play, BMF Belt, Player Stats, Boogeyman, Records)
    const eloTimeline = [];
    const barChartRace = [];
    const bmfLineage = [];
    let bmfHolderId = null;
    let bmfCurrentReign = null;
    const playerCareerMap = {}; // playerId -> { seasonTotals, ownerHistory, totalPts, games, bestWeek }
    const leagueRecords = {
      highestWeekTeam: null,
      lowestWinTeam: null,
      biggestBlowout: null,
      closestFinish: null,
      highestSinglePlayer: null,
      longestWinStreak: null
    };
    const seasonAwards = [];
    const seasonProBowls = [];
    const seasonAllTimeSnapshots = {}; // season -> top players per slot (for 2-season HOF tracking)
    const weeklyRecaps = [];

    seasons.forEach((s, sIdx) => {
      // Soft ELO mean reversion between seasons (20% back toward 1500)
      if (sIdx > 0) {
        franchises.forEach((f) => {
          f.elo = round1(f.elo * 0.8 + 1500 * 0.2);
        });
      }

      const seasonPlayerPts = {}; // playerId -> { pts, games, byOwner: { ownerId: pts }, bestWeek }
      const seasonTeamMaxPf = {};
      const seasonTeamActualPf = {};
      const seasonTeamWins = {};
      const seasonTeamLosses = {};
      const seasonTeamPa = {};
      const seasonHighWeek = { score: 0, ownerId: null, week: 1 };

      s.teams.forEach((t) => {
        seasonTeamMaxPf[t.ownerId] = 0;
        seasonTeamActualPf[t.ownerId] = 0;
        seasonTeamWins[t.ownerId] = 0;
        seasonTeamLosses[t.ownerId] = 0;
        seasonTeamPa[t.ownerId] = 0;
      });

      s.weeks.forEach((wk) => {
        const activeGames = wk.games.filter((g) => !g.isZeroZero);
        if (!activeGames.length) return;

        // Collect all scores in this week for All-Play & Weekly Crowns
        const weekScores = [];
        activeGames.forEach((g) => {
          if (g.homeOwnerId) weekScores.push({ ownerId: g.homeOwnerId, pts: g.homePoints, game: g, side: 'home' });
          if (g.awayOwnerId) weekScores.push({ ownerId: g.awayOwnerId, pts: g.awayPoints, game: g, side: 'away' });
        });
        weekScores.sort((a, b) => b.pts - a.pts);

        const weekCrown = weekScores[0] || null;
        const weekLow = weekScores[weekScores.length - 1] || null;
        wk.highScorer = weekCrown ? { ownerId: weekCrown.ownerId, pts: weekCrown.pts } : null;
        wk.lowScorer = weekLow ? { ownerId: weekLow.ownerId, pts: weekLow.pts } : null;

        // Inaugural Season Week 1 High Scorer claims the very first BMF Belt
        if (!bmfHolderId && sIdx === 0 && wk.week === 1 && weekCrown) {
          bmfHolderId = weekCrown.ownerId;
          bmfCurrentReign = {
            ownerId: bmfHolderId,
            startSeason: s.season,
            startWeek: 1,
            defenses: 0,
            weeksHeld: 1,
            via: `Inaugural Week 1 High Scorer (${weekCrown.pts.toFixed(1)} pts)`
          };
          bmfLineage.push(bmfCurrentReign);
          if (franchiseMap[bmfHolderId]) franchiseMap[bmfHolderId].bmfWeeksHeld += 1;
        }

        // All-Play calculation for this week
        weekScores.forEach((entry) => {
          const f = franchiseMap[entry.ownerId];
          if (!f) return;
          const beaten = weekScores.filter((other) => other.ownerId !== entry.ownerId && entry.pts > other.pts).length;
          const lostTo = weekScores.filter((other) => other.ownerId !== entry.ownerId && entry.pts < other.pts).length;
          f.allPlayWins += beaten;
          f.allPlayLosses += lostTo;
          if (entry.pts > seasonHighWeek.score) {
            seasonHighWeek.score = entry.pts;
            seasonHighWeek.ownerId = entry.ownerId;
            seasonHighWeek.week = wk.week;
          }
          if (!leagueRecords.highestWeekTeam || entry.pts > leagueRecords.highestWeekTeam.value) {
            leagueRecords.highestWeekTeam = {
              value: entry.pts,
              ownerId: entry.ownerId,
              season: s.season,
              week: wk.week,
              label: `${entry.pts.toFixed(2)} pts`
            };
          }
        });

        // Process each head-to-head matchup
        let weekBiggestUpset = null;
        let weekClosest = null;
        let weekBlowout = null;
        let weekTopPlayer = null;
        let weekTopBench = null;
        let weekBiggestEloSwing = { swing: 0, ownerId: null };

        activeGames.forEach((g) => {
          const home = franchiseMap[g.homeOwnerId];
          const away = franchiseMap[g.awayOwnerId];

          // Helper to process lineup stats, Max PF, positional scoring, player history
          const ingestSide = (owner, oppOwner, starters, playersPts) => {
            if (!owner) return;
            const starterSet = new Set((starters || []).filter((id) => id && id !== '0'));
            const entries = Object.entries(playersPts || {});
            let actualStarterPts = 0;
            const byPos = { QB: [], RB: [], WR: [], TE: [], K: [], DEF: [] };

            entries.forEach(([pid, rawPts]) => {
              const pts = round2(rawPts || 0);
              const pInfo = players[pid] || { id: pid, name: `Player ${pid}`, pos: 'WR', team: null, age: 25 };
              const isStarter = starterSet.has(pid);

              if (byPos[pInfo.pos]) byPos[pInfo.pos].push({ pid, pts, isStarter, name: pInfo.name, pos: pInfo.pos });

              if (isStarter) {
                actualStarterPts += pts;
                if (owner.posScoring[pInfo.pos] != null) {
                  owner.posScoring[pInfo.pos] += pts;
                  owner.posCounts[pInfo.pos] += 1;
                }
                // Season & Career Player tracking
                if (!seasonPlayerPts[pid]) {
                  seasonPlayerPts[pid] = { pid, pts: 0, games: 0, bestWeek: 0, byOwner: {} };
                }
                seasonPlayerPts[pid].pts = round2(seasonPlayerPts[pid].pts + pts);
                seasonPlayerPts[pid].games += 1;
                if (pts > seasonPlayerPts[pid].bestWeek) seasonPlayerPts[pid].bestWeek = pts;
                seasonPlayerPts[pid].byOwner[owner.ownerId] = round2((seasonPlayerPts[pid].byOwner[owner.ownerId] || 0) + pts);

                if (!playerCareerMap[pid]) {
                  playerCareerMap[pid] = {
                    playerId: pid,
                    name: pInfo.name,
                    pos: pInfo.pos,
                    team: pInfo.team,
                    age: pInfo.age,
                    totalPts: 0,
                    games: 0,
                    bestSeasonPts: 0,
                    bestSeasonYear: s.season,
                    bestWeek: { pts: 0, season: s.season, week: wk.week, ownerId: owner.ownerId },
                    bySeason: {},
                    ownerTimeline: []
                  };
                }
                const pc = playerCareerMap[pid];
                pc.totalPts = round2(pc.totalPts + pts);
                pc.games += 1;
                pc.bySeason[s.season] = round2((pc.bySeason[s.season] || 0) + pts);
                if (pc.bySeason[s.season] > pc.bestSeasonPts) {
                  pc.bestSeasonPts = pc.bySeason[s.season];
                  pc.bestSeasonYear = s.season;
                }
                if (pts > pc.bestWeek.pts) {
                  pc.bestWeek = { pts, season: s.season, week: wk.week, ownerId: owner.ownerId };
                }

                // Ownership timeline tracking
                let tl = pc.ownerTimeline.find((seg) => seg.ownerId === owner.ownerId && seg.endSeason >= s.season - 1);
                if (!tl) {
                  tl = { ownerId: owner.ownerId, startSeason: s.season, endSeason: s.season, pts: 0, games: 0 };
                  pc.ownerTimeline.push(tl);
                }
                tl.endSeason = s.season;
                tl.pts = round2(tl.pts + pts);
                tl.games += 1;

                // Franchise All-Time Player tracking
                const key = `${pid}_${s.season}`;
                if (!owner.allTimePlayerMap[key]) {
                  owner.allTimePlayerMap[key] = { pid, name: pInfo.name, pos: pInfo.pos, season: s.season, pts: 0, games: 0 };
                }
                owner.allTimePlayerMap[key].pts = round2(owner.allTimePlayerMap[key].pts + pts);
                owner.allTimePlayerMap[key].games += 1;

                // Personal Boogeyman tracking against opponent
                if (oppOwner) {
                  if (!oppOwner.oppPlayerDamage[pid]) {
                    oppOwner.oppPlayerDamage[pid] = { pid, name: pInfo.name, pos: pInfo.pos, totalPts: 0, games: 0, worstGame: 0, lossesCaused: 0 };
                  }
                  const dmg = oppOwner.oppPlayerDamage[pid];
                  dmg.totalPts = round2(dmg.totalPts + pts);
                  dmg.games += 1;
                  if (pts > dmg.worstGame) dmg.worstGame = pts;
                }

                // Single-week player records
                if (!weekTopPlayer || pts > weekTopPlayer.pts) {
                  weekTopPlayer = { pid, name: pInfo.name, pos: pInfo.pos, pts, ownerId: owner.ownerId };
                }
                if (!leagueRecords.highestSinglePlayer || pts > leagueRecords.highestSinglePlayer.value) {
                  leagueRecords.highestSinglePlayer = {
                    value: pts,
                    playerId: pid,
                    playerName: pInfo.name,
                    ownerId: owner.ownerId,
                    season: s.season,
                    week: wk.week,
                    label: `${pInfo.name} — ${pts.toFixed(1)} pts`
                  };
                }
              } else {
                // Bench star check
                if (!weekTopBench || pts > weekTopBench.pts) {
                  weekTopBench = { pid, name: pInfo.name, pos: pInfo.pos, pts, ownerId: owner.ownerId };
                }
              }
            });

            // Compute Optimal Lineup (Max PF) for this week
            const optimal = computeOptimalLineupPts(byPos, s.rosterPositions, actualStarterPts);
            const benchLeft = Math.max(0, round2(optimal - actualStarterPts));
            seasonTeamMaxPf[owner.ownerId] = round2((seasonTeamMaxPf[owner.ownerId] || 0) + optimal);
            seasonTeamActualPf[owner.ownerId] = round2((seasonTeamActualPf[owner.ownerId] || 0) + actualStarterPts);
            owner.careerMaxPf = round2(owner.careerMaxPf + optimal);
            owner.careerBenchLeft = round2(owner.careerBenchLeft + benchLeft);

            if (!owner.worstBenchBlunder || benchLeft > owner.worstBenchBlunder.benchLeft) {
              owner.worstBenchBlunder = { season: s.season, week: wk.week, benchLeft, actual: actualStarterPts, optimal };
            }
          };

          ingestSide(home, away, g.homeStarters, g.homePlayersPoints);
          ingestSide(away, home, g.awayStarters, g.awayPlayersPoints);

          if (!home || !away || g.isBye) return;

          const margin = Math.abs(g.homePoints - g.awayPoints);
          const homeWon = g.homePoints > g.awayPoints;
          const tie = g.homePoints === g.awayPoints;
          const winner = homeWon ? home : away;
          const loser = homeWon ? away : home;
          const winPts = Math.max(g.homePoints, g.awayPoints);
          const losePts = Math.min(g.homePoints, g.awayPoints);

          // Career scoring & games
          [
            { f: home, pf: g.homePoints, pa: g.awayPoints, won: homeWon, lost: !homeWon && !tie },
            { f: away, pf: g.awayPoints, pa: g.homePoints, won: !homeWon && !tie, lost: homeWon }
          ].forEach(({ f, pf, pa, won, lost }) => {
            f.gamesPlayed += 1;
            f.careerPf = round2(f.careerPf + pf);
            f.careerPa = round2(f.careerPa + pa);
            f.weeklyScores.push(pf);
            if (wk.week <= 5) f.earlyScores.push(pf);
            if (wk.week >= 10 && !wk.isPlayoff) f.lateScores.push(pf);
            if (pf > f.highestWeekScore) f.highestWeekScore = pf;
            if (pf > 0 && pf < f.lowestWeekScore) f.lowestWeekScore = pf;

            seasonTeamPa[f.ownerId] = round2((seasonTeamPa[f.ownerId] || 0) + pa);

            if (wk.isPlayoff) {
              f.playoffGames += 1;
              f.playoffPf = round2(f.playoffPf + pf);
              if (won) f.playoffWins += 1;
              if (lost) f.playoffLosses += 1;
            } else {
              f.regGames += 1;
              f.regPf = round2(f.regPf + pf);
              if (won) {
                f.wins += 1;
                seasonTeamWins[f.ownerId] = (seasonTeamWins[f.ownerId] || 0) + 1;
              } else if (lost) {
                f.losses += 1;
                seasonTeamLosses[f.ownerId] = (seasonTeamLosses[f.ownerId] || 0) + 1;
              } else {
                f.ties += 1;
              }
            }

            // Streaks
            if (won) {
              f.currentStreak = f.currentStreak >= 0 ? f.currentStreak + 1 : 1;
              if (f.currentStreak > f.longestWinStreak) f.longestWinStreak = f.currentStreak;
            } else if (lost) {
              f.currentStreak = f.currentStreak <= 0 ? f.currentStreak - 1 : -1;
              if (Math.abs(f.currentStreak) > f.longestLossStreak) f.longestLossStreak = Math.abs(f.currentStreak);
            }
          });

          // Track losses caused by Boogeyman players
          if (!tie) {
            const winStarters = homeWon ? g.homeStarters : g.awayStarters;
            (winStarters || []).forEach((pid) => {
              if (loser.oppPlayerDamage[pid]) loser.oppPlayerDamage[pid].lossesCaused += 1;
            });
          }

          // Heartbreakers, Blowouts & Records
          if (!tie && margin < 5) {
            loser.heartbreakers += 1;
            winner.closeWins += 1;
            loser.closeLosses += 1;
          } else if (!tie && margin < 10) {
            winner.closeWins += 1;
            loser.closeLosses += 1;
          }
          if (margin >= 50) winner.blowouts += 1;

          if (!tie && (!leagueRecords.lowestWinTeam || winPts < leagueRecords.lowestWinTeam.value)) {
            leagueRecords.lowestWinTeam = {
              value: winPts,
              ownerId: winner.ownerId,
              season: s.season,
              week: wk.week,
              label: `${winPts.toFixed(2)} pts (vs ${losePts.toFixed(2)})`
            };
          }
          if (!leagueRecords.biggestBlowout || margin > leagueRecords.biggestBlowout.value) {
            leagueRecords.biggestBlowout = {
              value: round2(margin),
              ownerId: winner.ownerId,
              oppOwnerId: loser.ownerId,
              season: s.season,
              week: wk.week,
              label: `+${margin.toFixed(1)} pts (${winPts.toFixed(1)}–${losePts.toFixed(1)})`
            };
          }
          if (!tie && (!leagueRecords.closestFinish || margin < leagueRecords.closestFinish.value)) {
            leagueRecords.closestFinish = {
              value: round2(margin),
              ownerId: winner.ownerId,
              oppOwnerId: loser.ownerId,
              season: s.season,
              week: wk.week,
              label: `${margin.toFixed(2)} pts (${winPts.toFixed(2)}–${losePts.toFixed(2)})`
            };
          }

          // H2H Series Registry
          const initH2H = (a, b) => {
            if (!a.h2h[b.ownerId]) {
              a.h2h[b.ownerId] = {
                oppOwnerId: b.ownerId,
                wins: 0,
                losses: 0,
                ties: 0,
                pf: 0,
                pa: 0,
                playoffMeetings: 0,
                closeGames: 0,
                meetings: []
              };
            }
            return a.h2h[b.ownerId];
          };
          const hRec = initH2H(home, away);
          const aRec = initH2H(away, home);
          hRec.pf = round2(hRec.pf + g.homePoints);
          hRec.pa = round2(hRec.pa + g.awayPoints);
          aRec.pf = round2(aRec.pf + g.awayPoints);
          aRec.pa = round2(aRec.pa + g.homePoints);
          if (wk.isPlayoff) { hRec.playoffMeetings += 1; aRec.playoffMeetings += 1; }
          if (margin < 10) { hRec.closeGames += 1; aRec.closeGames += 1; }
          if (tie) { hRec.ties += 1; aRec.ties += 1; }
          else if (homeWon) { hRec.wins += 1; aRec.losses += 1; }
          else { hRec.losses += 1; aRec.wins += 1; }

          hRec.meetings.push({ season: s.season, week: wk.week, pf: g.homePoints, pa: g.awayPoints, isPlayoff: wk.isPlayoff });
          aRec.meetings.push({ season: s.season, week: wk.week, pf: g.awayPoints, pa: g.homePoints, isPlayoff: wk.isPlayoff });

          // Chronological ELO Update
          const expHome = 1 / (1 + Math.pow(10, (away.elo - home.elo) / 400));
          const actualHome = tie ? 0.5 : (homeWon ? 1 : 0);
          const marginMult = Math.min(1.65, Math.log(Math.max(1, margin) + 1) * 0.42 + 0.65);
          const kFactor = wk.isPlayoff ? 40 : 32;
          const delta = round1(kFactor * marginMult * (actualHome - expHome));

          // Check upset win (underdog by 50+ ELO)
          if (!tie) {
            const winPreElo = homeWon ? home.elo : away.elo;
            const losePreElo = homeWon ? away.elo : home.elo;
            if (losePreElo - winPreElo >= 35) {
              winner.upsetWins += 1;
              if (!weekBiggestUpset || (losePreElo - winPreElo) > weekBiggestUpset.eloGap) {
                weekBiggestUpset = {
                  winnerId: winner.ownerId,
                  loserId: loser.ownerId,
                  eloGap: round1(losePreElo - winPreElo),
                  score: `${winPts.toFixed(1)}–${losePts.toFixed(1)}`
                };
              }
            }
          }

          home.elo = round1(home.elo + delta);
          away.elo = round1(away.elo - delta);
          [home, away].forEach((f) => {
            if (f.elo > f.peakElo) f.peakElo = f.elo;
            if (f.elo < f.lowElo) f.lowElo = f.elo;
          });

          if (Math.abs(delta) > Math.abs(weekBiggestEloSwing.swing)) {
            weekBiggestEloSwing = {
              swing: delta,
              ownerId: delta >= 0 ? home.ownerId : away.ownerId
            };
          }

          // Weekly recap extremes
          if (!tie && (!weekClosest || margin < weekClosest.margin)) {
            weekClosest = { margin: round2(margin), winnerId: winner.ownerId, loserId: loser.ownerId, score: `${winPts.toFixed(2)}–${losePts.toFixed(2)}` };
          }
          if (!weekBlowout || margin > weekBlowout.margin) {
            weekBlowout = { margin: round2(margin), winnerId: winner.ownerId, loserId: loser.ownerId, score: `${winPts.toFixed(1)}–${losePts.toFixed(1)}` };
          }

          // BMF Belt Lineal Title Bout Check (active in Regular Season, Playoffs & Consolation)
          if (bmfHolderId && (g.homeOwnerId === bmfHolderId || g.awayOwnerId === bmfHolderId)) {
            g.isBmfBout = true;
            g.bmfDefenderId = bmfHolderId;
            if (!(sIdx === 0 && wk.week === 1)) {
              const defenderIsHome = g.homeOwnerId === bmfHolderId;
              const challenger = defenderIsHome ? away : home;
              const defenderWonOrTied = tie || (defenderIsHome ? homeWon : !homeWon);

              if (defenderWonOrTied) {
                bmfCurrentReign.defenses += 1;
                bmfCurrentReign.weeksHeld += 1;
                franchiseMap[bmfHolderId].bmfDefenses += 1;
                franchiseMap[bmfHolderId].bmfWeeksHeld += 1;
                g.bmfResult = tie ? 'RETAINED (TIE)' : 'DEFENDED';
              } else {
                bmfCurrentReign.endSeason = s.season;
                bmfCurrentReign.endWeek = wk.week;
                bmfCurrentReign.lostTo = challenger.ownerId;
                bmfHolderId = challenger.ownerId;
                bmfCurrentReign = {
                  ownerId: bmfHolderId,
                  startSeason: s.season,
                  startWeek: wk.week,
                  defenses: 0,
                  weeksHeld: 1,
                  via: `Defeated ${franchiseMap[g.bmfDefenderId]?.teamName || 'Champ'} (${winPts.toFixed(1)}–${losePts.toFixed(1)}${wk.isPlayoff ? ', Postseason' : ''})`
                };
                bmfLineage.push(bmfCurrentReign);
                challenger.bmfWeeksHeld += 1;
                g.bmfResult = 'NEW CHAMPION';
              }
            }
          }
        });

        // Snapshot ELO rankings for this week (for ELO line chart & Bar-Chart Race)
        const rankedElo = [...franchises].sort((a, b) => b.elo - a.elo);
        if (rankedElo[0]) rankedElo[0].weeksAtOne += 1;
        const pointLabel = `${s.season} W${wk.week}`;
        const snap = { season: s.season, week: wk.week, label: pointLabel, values: {} };
        franchises.forEach((f) => {
          snap.values[f.ownerId] = f.elo;
          f.eloHistory.push({ label: pointLabel, season: s.season, week: wk.week, elo: f.elo });
        });
        eloTimeline.push(snap);
        barChartRace.push({
          label: pointLabel,
          season: s.season,
          week: wk.week,
          entries: rankedElo.map((f) => ({ ownerId: f.ownerId, elo: f.elo, wins: f.wins, pf: f.careerPf }))
        });

        weeklyRecaps.push({
          season: s.season,
          week: wk.week,
          isPlayoff: wk.isPlayoff,
          highScorer: wk.highScorer,
          lowScorer: wk.lowScorer,
          weekMvp: weekTopPlayer,
          painfulBench: weekTopBench,
          closest: weekClosest,
          blowout: weekBlowout,
          biggestUpset: weekBiggestUpset,
          biggestEloSwing: weekBiggestEloSwing,
          bmfHolderId
        });
      });

      // Season-level Awards, Pro Bowls & Hall of Fame Snapshot
      const playerSeasonList = Object.values(seasonPlayerPts).map((sp) => {
        const info = players[sp.pid] || { name: `Player ${sp.pid}`, pos: 'WR', team: null, age: 25 };
        // Primary owner = who started them for the most points this season
        const ownerEntries = Object.entries(sp.byOwner).sort((a, b) => b[1] - a[1]);
        const primaryOwnerId = ownerEntries[0] ? ownerEntries[0][0] : ownerIds[0];
        const isRookie = info.rookieYear === s.season || (s.isLatest && info.yearsExp === 0);
        return {
          pid: sp.pid,
          name: info.name,
          pos: info.pos,
          team: info.team,
          pts: sp.pts,
          games: sp.games,
          ppg: round1(sp.pts / Math.max(1, sp.games)),
          ownerId: primaryOwnerId,
          isRookie
        };
      }).sort((a, b) => b.pts - a.pts);

      // Dual Pro-Bowl Rosters (Top 2 per pos + bench, min 1 player from every team)
      const pb = buildDualProBowls(s, playerSeasonList, s.teams);
      seasonProBowls.push(pb);

      // Season All-Time Leaderboard Snapshot (for 2-season HOF eligibility)
      const topBySlot = computeBestStartingLineup(playerSeasonList);
      seasonAllTimeSnapshots[s.season] = topBySlot.map((p) => p.pid);

      // Compute MOTY (Lineup Efficiency) & Iron Gauntlet (Most PA) & Waiver Steal
      let motyOwner = s.teams[0]?.ownerId;
      let bestEff = -1;
      let ironOwner = s.teams[0]?.ownerId;
      let maxPa = -1;
      let scoringOwner = s.teams[0]?.ownerId;
      let maxPf = -1;

      s.teams.forEach((t) => {
        const act = seasonTeamActualPf[t.ownerId] || t.pf;
        const opt = Math.max(act, seasonTeamMaxPf[t.ownerId] || t.maxPf || act);
        const eff = opt > 0 ? (act / opt) * 100 : 85;
        if (eff > bestEff) { bestEff = eff; motyOwner = t.ownerId; }
        const pa = seasonTeamPa[t.ownerId] || t.pa;
        if (pa > maxPa) { maxPa = pa; ironOwner = t.ownerId; }
        if (t.pf > maxPf) { maxPf = t.pf; scoringOwner = t.ownerId; }

        // Save season log to franchise profile
        const f = franchiseMap[t.ownerId];
        if (f) {
          if (s.isComplete) {
            f.completedPlacements.push(t.finalRank);
            if (s.championOwnerId === t.ownerId) f.titles += 1;
            if (s.runnerUpOwnerId === t.ownerId) f.runnerUpCount += 1;
            if (s.pick101OwnerId === t.ownerId) f.pick101Titles += 1;
            if (s.loserOwnerId === t.ownerId) f.loserTitles += 1;
          }
          f.regSeeds.push(t.regSeed);
          if (t.regSeed === 1 && (s.isComplete || s.inPlayoffs)) f.regSeasonTitles += 1;
          f.seasonLogs.push({
            season: s.season,
            teamName: t.teamName,
            wins: t.wins,
            losses: t.losses,
            ties: t.ties,
            pf: t.pf,
            pa: t.pa,
            regSeed: t.regSeed,
            finalRank: s.isComplete ? t.finalRank : null,
            efficiencyPct: round1(eff),
            isComplete: s.isComplete
          });
        }
      });

      // Waiver Wire Steal calculation
      const waiverSteal = findWaiverSteal(s, seasonPlayerPts, players);
      const mvp = playerSeasonList[0] || null;
      const opoy = playerSeasonList.find((p) => ['RB', 'WR', 'TE'].includes(p.pos)) || mvp;
      const roty = playerSeasonList.find((p) => p.isRookie) || playerSeasonList[Math.min(8, playerSeasonList.length - 1)] || null;
      const regCrownTeam = s.teams.find((t) => t.regSeed === 1) || s.orderedTeams[0];
      const pbFactoryOwner = pb.topFranchiseOwnerId;

      // Record all 14 awards for this season (in-progress seasons mark postseason awards TBD)
      const awardsForSeason = [
        {
          awardId: 'champion',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? s.championOwnerId : null,
          statText: s.isComplete ? `Playoff Champion • ${ordinal(1)} Final Finish` : 'TBD — Season In Progress'
        },
        {
          awardId: 'pick_101',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? s.pick101OwnerId : null,
          statText: s.isComplete ? 'Winner of 7th/8th Consolation Final' : 'TBD — Consolation Active'
        },
        {
          awardId: 'loser',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? s.loserOwnerId : null,
          statText: s.isComplete ? `Finished ${ordinal(s.teams.length)} Overall` : 'TBD — Consolation Active'
        },
        {
          awardId: 'mvp',
          season: s.season,
          tbd: !s.isComplete && s.currentWeek < 12,
          ownerId: mvp?.ownerId || null,
          playerId: mvp?.pid || null,
          playerName: mvp?.name || 'TBD',
          statText: mvp ? `${mvp.name} (${mvp.pos}) — ${mvp.pts.toFixed(1)} pts (${mvp.ppg} PPG)` : 'TBD'
        },
        {
          awardId: 'roty',
          season: s.season,
          tbd: !s.isComplete && s.currentWeek < 12,
          ownerId: roty?.ownerId || null,
          playerId: roty?.pid || null,
          playerName: roty?.name || 'TBD',
          statText: roty ? `${roty.name} (${roty.pos}) — ${roty.pts.toFixed(1)} pts` : 'TBD'
        },
        {
          awardId: 'opoy',
          season: s.season,
          tbd: !s.isComplete && s.currentWeek < 12,
          ownerId: opoy?.ownerId || null,
          playerId: opoy?.pid || null,
          playerName: opoy?.name || 'TBD',
          statText: opoy ? `${opoy.name} (${opoy.pos}) — ${opoy.pts.toFixed(1)} pts` : 'TBD'
        },
        {
          awardId: 'reg_season',
          season: s.season,
          tbd: !s.isComplete && !s.inPlayoffs,
          ownerId: (s.isComplete || s.inPlayoffs) ? regCrownTeam?.ownerId : null,
          statText: (s.isComplete || s.inPlayoffs) && regCrownTeam ? `#1 Regular Season Seed (${regCrownTeam.wins}-${regCrownTeam.losses})` : 'TBD — Regular Season Active'
        },
        {
          awardId: 'scoring_title',
          season: s.season,
          tbd: !s.isComplete && !s.inPlayoffs,
          ownerId: (s.isComplete || s.inPlayoffs) ? scoringOwner : null,
          statText: (s.isComplete || s.inPlayoffs) ? `${maxPf.toFixed(1)} Regular Season PF` : 'TBD'
        },
        {
          awardId: 'moty',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? motyOwner : null,
          statText: s.isComplete ? `${bestEff.toFixed(1)}% Optimal Lineup Efficiency` : 'TBD'
        },
        {
          awardId: 'waiver_steal',
          season: s.season,
          tbd: !s.isComplete && s.currentWeek < 10,
          ownerId: waiverSteal?.ownerId || null,
          playerId: waiverSteal?.pid || null,
          playerName: waiverSteal?.name || 'TBD',
          statText: waiverSteal ? `${waiverSteal.name} — ${waiverSteal.pts.toFixed(1)} pts ($${waiverSteal.faab} FAAB)` : 'TBD'
        },
        {
          awardId: 'nuclear_bomb',
          season: s.season,
          tbd: false,
          ownerId: seasonHighWeek.ownerId,
          statText: `${seasonHighWeek.score.toFixed(2)} pts in Week ${seasonHighWeek.week}`
        },
        {
          awardId: 'pro_bowl_factory',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? pbFactoryOwner : null,
          statText: s.isComplete ? `${pb.topFranchiseCount} Dual Pro-Bowl Selections` : 'TBD'
        },
        {
          awardId: 'hof_bust',
          season: s.season,
          tbd: !s.isComplete,
          ownerId: s.isComplete ? (mvp?.ownerId || null) : null,
          playerId: mvp?.pid || null,
          playerName: mvp?.name || 'TBD',
          statText: s.isComplete && mvp ? `Canton Anchor: ${mvp.name} (${mvp.pts.toFixed(1)} pts)` : 'TBD'
        },
        {
          awardId: 'iron_gauntlet',
          season: s.season,
          tbd: !s.isComplete && !s.inPlayoffs,
          ownerId: (s.isComplete || s.inPlayoffs) ? ironOwner : null,
          statText: (s.isComplete || s.inPlayoffs) ? `${maxPa.toFixed(1)} Points Against Faced` : 'TBD'
        }
      ];

      awardsForSeason.forEach((aw) => {
        seasonAwards.push(aw);
        if (!aw.tbd && aw.ownerId && franchiseMap[aw.ownerId]) {
          franchiseMap[aw.ownerId].trophies.push(aw);
        }
      });

      // Count Pro-Bowl appearances per franchise
      if (s.isComplete) {
        Object.entries(pb.countsByOwner).forEach(([oid, cnt]) => {
          if (franchiseMap[oid]) franchiseMap[oid].proBowlCount += cnt;
        });
      }
    });

    // Mark current BMF Belt holder
    if (bmfHolderId && franchiseMap[bmfHolderId]) {
      franchiseMap[bmfHolderId].holdsBmf = true;
    }

    // 3. League-Wide All-Time Roster & Hall of Fame Wing (2+ seasons rule)
    const allSeasonPlayerEntries = [];
    franchises.forEach((f) => {
      Object.values(f.allTimePlayerMap).forEach((entry) => {
        allSeasonPlayerEntries.push({ ...entry, ownerId: f.ownerId });
      });
    });
    const leagueAllTimeRoster = computeBestStartingLineup(allSeasonPlayerEntries);
    const currentAllTimeIds = new Set(leagueAllTimeRoster.map((p) => p.pid));

    // Count how many seasons each player held an All-Time starting spot
    const allTimeSeasonTenure = {};
    Object.values(seasonAllTimeSnapshots).forEach((pidList) => {
      pidList.forEach((pid) => {
        allTimeSeasonTenure[pid] = (allTimeSeasonTenure[pid] || 0) + 1;
      });
    });

    const hallOfFame = Object.values(playerCareerMap)
      .filter((p) => currentAllTimeIds.has(p.playerId) || (allTimeSeasonTenure[p.playerId] || 0) >= 2)
      .map((p) => {
        const primaryOwner = [...p.ownerTimeline].sort((a, b) => b.pts - a.pts)[0]?.ownerId || ownerIds[0];
        const tenure = allTimeSeasonTenure[p.playerId] || (currentAllTimeIds.has(p.playerId) ? 1 : 0);
        const qualification = currentAllTimeIds.has(p.playerId)
          ? `Active League All-Time Roster (${p.bestSeasonYear}: ${p.bestSeasonPts.toFixed(1)} pts)`
          : `Held All-Time Roster Spot for ${tenure} Seasons`;
        if (franchiseMap[primaryOwner]) franchiseMap[primaryOwner].hofCount += 1;
        return {
          ...p,
          primaryOwnerId: primaryOwner,
          seasonsOnAllTime: tenure,
          qualification
        };
      })
      .sort((a, b) => b.totalPts - a.totalPts);

    // 4. Trade Hub, Alliance Watch, Retroactive Trade Grader (exact drafted players), Draft Redraft
    const { gradedTrades, alliances, waiverLog } = analyzeTransactions(seasons, players, playerCareerMap, franchiseMap);
    const draftRedrafts = analyzeDraftClasses(seasons, players, playerCareerMap, franchiseMap);

    // 5. Finalize Franchise Composite Stats, Positional Dominance, Arch-Rivals, Boogeyman, Stacks, Combine & Hot Seat
    const leaguePosAvg = { QB: 0, RB: 0, WR: 0, TE: 0, K: 0, DEF: 0 };
    Object.keys(leaguePosAvg).forEach((pos) => {
      const vals = franchises.map((f) => f.posCounts[pos] ? f.posScoring[pos] / f.posCounts[pos] : 0).filter((v) => v > 0);
      leaguePosAvg[pos] = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 10;
    });

    // Future Draft Pick Capital (Dynasty War Room)
    const futureCapital = computeFutureDraftCapital(latest, franchises);

    franchises.forEach((f) => {
      const totalGames = Math.max(1, f.wins + f.losses + f.ties);
      f.winPct = round2((f.wins + f.ties * 0.5) / totalGames);
      f.avgPpg = round1(f.careerPf / Math.max(1, f.gamesPlayed));
      f.regPpg = round1(f.regPf / Math.max(1, f.regGames));
      f.playoffPpg = f.playoffGames > 0 ? round1(f.playoffPf / f.playoffGames) : f.regPpg;
      f.clutchDelta = round1(f.playoffPpg - f.regPpg);
      f.clutchTag = f.playoffGames < 2
        ? 'Unproven'
        : (f.clutchDelta >= 4 ? 'Playoff Riser' : (f.clutchDelta <= -4 ? 'Regular Season Merchant' : 'Steady Performer'));

      f.allPlayPct = round2(f.allPlayWins / Math.max(1, f.allPlayWins + f.allPlayLosses));
      const expectedWins = f.allPlayPct * (f.wins + f.losses);
      f.luckIndex = round1(f.wins - expectedWins);
      f.efficiencyPct = f.careerMaxPf > 0 ? round1((f.careerPf / f.careerMaxPf) * 100) : 88.5;
      f.volatility = round1(stdDev(f.weeklyScores));
      f.floorScore = f.weeklyScores.length ? round1(Math.min(...f.weeklyScores)) : 0;
      f.ceilingScore = f.weeklyScores.length ? round1(Math.max(...f.weeklyScores)) : 0;
      f.earlySeasonPpg = f.earlyScores.length ? round1(f.earlyScores.reduce((a, b) => a + b, 0) / f.earlyScores.length) : f.avgPpg;
      f.lateSeasonPpg = f.lateScores.length ? round1(f.lateScores.reduce((a, b) => a + b, 0) / f.lateScores.length) : f.avgPpg;
      f.last3Ppg = f.weeklyScores.length
        ? round1(f.weeklyScores.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, f.weeklyScores.length))
        : f.avgPpg;

      // Playoff-first Average Placement
      f.avgPlacement = f.completedPlacements.length
        ? round2(f.completedPlacements.reduce((a, b) => a + b, 0) / f.completedPlacements.length)
        : (f.currentSeasonStats ? f.currentSeasonStats.regSeed : 6);
      f.avgRegSeed = f.regSeeds.length
        ? round2(f.regSeeds.reduce((a, b) => a + b, 0) / f.regSeeds.length)
        : f.avgPlacement;

      // Positional Dominance vs League Average
      Object.keys(leaguePosAvg).forEach((pos) => {
        const myAvg = f.posCounts[pos] ? f.posScoring[pos] / f.posCounts[pos] : 0;
        f.posDom[pos] = round1(myAvg - leaguePosAvg[pos]);
      });

      // All-Time Franchise Team & Franchise Player
      f.allTimeTeam = computeBestStartingLineup(Object.values(f.allTimePlayerMap));
      const allTimeSorted = Object.values(f.allTimePlayerMap).sort((a, b) => b.pts - a.pts);
      f.franchisePlayer = allTimeSorted[0] || null;

      // Personal Boogeyman (Kryptonite Player)
      const boogeySorted = Object.values(f.oppPlayerDamage).sort((a, b) => b.totalPts - a.totalPts);
      f.boogeyman = boogeySorted[0] || null;

      // NFL Team Allegiance, Stacks & Bye-Week Apocalypse
      const nflMeta = analyzeNflRosterProfile(f, players, playerCareerMap);
      f.nflAllegiance = nflMeta.allegiance;
      f.stacks = nflMeta.stacks;
      f.bestStackPoints = nflMeta.stacks[0]?.combinedPts || 0;
      f.byeApocalypse = nflMeta.byeApocalypse;
      f.avgStarterAge = nflMeta.avgStarterAge;
      f.ageCliffPlayers = nflMeta.ageCliffPlayers;
      f.windowForecast = nflMeta.windowForecast;
      f.futurePickScore = futureCapital.byOwner[f.ownerId]?.score || 50;

      // Arch-Rival, Nemesis & Victim
      const rivals = Object.values(f.h2h).map((h) => {
        const m = h.wins + h.losses + h.ties;
        const parity = m > 0 ? (1 - Math.abs(h.wins - h.losses) / m) * 14 : 0;
        const rivalryScore = m * 3 + h.playoffMeetings * 12 + h.closeGames * 5 + parity;
        return { ...h, total: m, rivalryScore: round1(rivalryScore), winPct: m ? h.wins / m : 0.5 };
      });
      rivals.sort((a, b) => b.rivalryScore - a.rivalryScore);
      f.archRival = rivals[0] || null;
      f.archRivalWinPct = f.archRival ? f.archRival.winPct : 0.5;
      const qualified = rivals.filter((r) => r.total >= 2);
      f.nemesis = [...qualified].sort((a, b) => a.winPct - b.winPct)[0] || null;
      f.victim = [...qualified].sort((a, b) => b.winPct - a.winPct)[0] || null;

      // All-Time Power Index (0–100)
      const eloScore = Math.max(0, Math.min(100, (f.peakElo - 1350) / 3.5));
      const titleScore = Math.min(100, f.titles * 38 + f.runnerUpCount * 15);
      const placeScore = Math.max(0, Math.min(100, (13 - f.avgPlacement) * 8.3));
      f.powerIndex = round1(
        f.winPct * 32 +
        eloScore * 0.22 +
        f.allPlayPct * 18 +
        titleScore * 0.16 +
        placeScore * 0.12
      );

      // GM Combine 6-Axis Radar (0–100)
      f.combine = {
        tradeAggression: Math.min(99, Math.max(18, Math.round(25 + f.tradeCount * 11))),
        waiverHustle: Math.min(99, Math.max(20, Math.round(24 + f.waiverMoves * 3.2))),
        lineupIQ: Math.min(99, Math.max(25, Math.round((f.efficiencyPct - 70) * 3.1))),
        draftValue: Math.min(99, Math.max(25, Math.round(52 + f.draftSteals * 12 + f.titles * 8))),
        youthBias: Math.min(99, Math.max(20, Math.round(125 - (f.avgStarterAge || 26) * 2.8))),
        clutchFactor: Math.min(99, Math.max(20, Math.round(55 + f.clutchDelta * 2.8 + f.playoffWins * 5)))
      };

      // GM Hot Seat Pressure (0–100)
      const recentEloDrop = Math.max(0, f.peakElo - f.elo);
      const yearsSinceTitle = f.titles > 0 ? 0 : f.seasonsPlayed;
      const rawSeat = Math.round(
        yearsSinceTitle * 14 +
        recentEloDrop * 0.18 +
        Math.max(0, 90 - f.efficiencyPct) * 1.4 +
        f.loserTitles * 18 -
        f.titles * 24 -
        (f.holdsBmf ? 10 : 0)
      );
      f.hotSeatScore = Math.max(5, Math.min(98, rawSeat));
      f.hotSeatStatus = f.hotSeatScore < 22 ? 'Untouchable'
        : f.hotSeatScore < 42 ? 'Extension Earned'
        : f.hotSeatScore < 62 ? 'Safe'
        : f.hotSeatScore < 80 ? 'Warm Seat'
        : 'Black Monday Watch';

      // Longest Win Streak record check
      if (!leagueRecords.longestWinStreak || f.longestWinStreak > leagueRecords.longestWinStreak.value) {
        leagueRecords.longestWinStreak = {
          value: f.longestWinStreak,
          ownerId: f.ownerId,
          label: `${f.longestWinStreak} Consecutive Wins`
        };
      }
    });

    // 6. Assign Exclusive Titles (1 Unique Main Title + 2 Unique Sub-Titles — Zero Duplicates)
    assignExclusiveTitles(franchises);

    // 7. Schedule Swapper ("What-If Matrix") per Season
    const scheduleSwapperBySeason = {};
    seasons.forEach((s) => {
      scheduleSwapperBySeason[s.season] = computeScheduleSwapper(s);
    });

    // 8. Live Waiver Radar (Free Agents & Panic Watch)
    const rosteredIds = new Set();
    latest.teams.forEach((t) => (t.players || []).forEach((pid) => rosteredIds.add(pid)));
    const waiverRadar = {
      freeAgentTargets: (trending.adds || [])
        .filter((x) => !rosteredIds.has(x.player_id) && players[x.player_id])
        .slice(0, 15)
        .map((x) => ({ ...players[x.player_id], count: x.count })),
      panicDrops: (trending.drops || [])
        .filter((x) => rosteredIds.has(x.player_id) && players[x.player_id])
        .slice(0, 15)
        .map((x) => {
          const ownerTeam = latest.teams.find((t) => (t.players || []).includes(x.player_id));
          return { ...players[x.player_id], count: x.count, ownerId: ownerTeam?.ownerId || null };
        })
    };

    // 9. Dynasty Offseason Compliance Auditor & Free Agency / Depth Watch
    const complianceAudit = computeComplianceAudit(latest, players);
    const nflBuzz = computeOffseasonNflBuzz(latest, players, trending);

    // 10. Current Slate Matchups & Smart Ticker Selection (Last Week if 0-0)
    const currentWeekObj = latest.weeks.find((w) => w.week === latest.currentWeek) || latest.weeks[latest.weeks.length - 1];
    const prevWeekObj = latest.weeks.find((w) => w.week === (currentWeekObj ? currentWeekObj.week - 1 : 1)) || null;
    const tickerWeekObj = (currentWeekObj && currentWeekObj.allZero && prevWeekObj) ? prevWeekObj : currentWeekObj;

    // Annotate current matchups with Rivalry, BMF Bout, Projections & Significance Score
    const enrichedCurrentMatchups = enrichMatchups(
      currentWeekObj ? currentWeekObj.games : [],
      latest,
      franchiseMap,
      players,
      weeklyProjections,
      bmfHolderId
    );

    const standingsCurrentElo = [...franchises].sort((a, b) => b.elo - a.elo);
    const standingsAllTime = [...franchises].sort((a, b) => b.powerIndex - a.powerIndex);

    return {
      source,
      leagueId: latest.leagueId,
      leagueName: latest.leagueName,
      season: latest.season,
      isDynasty,
      formatLabel: latest.formatLabel,
      teamCount: latest.teams.length,
      inPlayoffs: latest.inPlayoffs,
      isOffseason: latest.isOffseason,
      isComplete: latest.isComplete,
      currentWeek: currentWeekObj ? currentWeekObj.week : latest.currentWeek,
      playoffStart: latest.playoffStart,
      playoffTeams: latest.playoffTeams,
      nflState,
      players,
      seasons,
      latestSeason: latest,
      franchises,
      franchiseMap,
      standingsCurrentElo,
      standingsAllTime,
      currentWeekObj,
      prevWeekObj,
      tickerWeekObj,
      tickerShowingPrevWeek: Boolean(currentWeekObj && currentWeekObj.allZero && prevWeekObj),
      currentMatchups: enrichedCurrentMatchups,
      eloTimeline,
      barChartRace,
      bmf: {
        holderId: bmfHolderId,
        lineage: bmfLineage,
        longestReign: [...bmfLineage].sort((a, b) => b.weeksHeld - a.weeksHeld)[0] || null
      },
      seasonAwards,
      seasonProBowls,
      leagueAllTimeRoster,
      hallOfFame,
      playerCareerMap,
      gradedTrades,
      alliances,
      waiverLog,
      draftRedrafts,
      scheduleSwapperBySeason,
      leagueRecords,
      weeklyRecaps,
      waiverRadar,
      futureCapital,
      complianceAudit,
      nflBuzz,
      weeklyProjections,
      // Dynamic helper for Alumni 1.01 switch (updates immediately when user toggles)
      getDraftOrder(seasonYear, alumniActive) {
        const s = seasons.find((x) => x.season === Number(seasonYear)) || latest;
        const base = computeDraftOrder(s, alumniActive);
        // Apply Sleeper traded_picks ownership for upcoming rookie draft
        if (s.season === latest.season && Array.isArray(latest.tradedPicks)) {
          const nextYear = String(latest.season + 1);
          const rosterToOwner = {};
          latest.teams.forEach((t) => { rosterToOwner[t.rosterId] = t.ownerId; });
          latest.tradedPicks.forEach((tp) => {
            if (String(tp.season) === nextYear && Number(tp.round) === 1) {
              const origOwner = rosterToOwner[tp.roster_id];
              const newOwner = rosterToOwner[tp.owner_id];
              const row = base.find((r) => r.originalOwnerId === origOwner);
              if (row && newOwner) row.currentOwnerId = newOwner;
            }
          });
        }
        return base;
      }
    };
  }

  /* ------------------------------------------------------------------------
     OPTIMAL LINEUP, DUAL PRO BOWL, WAIVER STEAL & TRANSACTION ANALYZERS
     ------------------------------------------------------------------------ */
  function computeOptimalLineupPts(byPos, rosterPositions, fallbackActual) {
    const used = new Set();
    const pickTop = (posList) => {
      let best = null;
      posList.forEach((pos) => {
        (byPos[pos] || []).forEach((p) => {
          if (!used.has(p.pid) && (!best || p.pts > best.pts)) best = p;
        });
      });
      if (best) {
        used.add(best.pid);
        return best.pts;
      }
      return 0;
    };

    const slots = (rosterPositions || ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF'])
      .filter((s) => !['BN', 'IR', 'TAXI'].includes(s));

    let total = 0;
    // Fixed positions first
    slots.forEach((s) => {
      if (['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].includes(s)) total += pickTop([s]);
    });
    // Flex slots second
    slots.forEach((s) => {
      if (s === 'FLEX') total += pickTop(['RB', 'WR', 'TE']);
      else if (s === 'SUPER_FLEX') total += pickTop(['QB', 'RB', 'WR', 'TE']);
      else if (s === 'REC_FLEX') total += pickTop(['WR', 'TE']);
    });

    return Math.max(round2(fallbackActual), round2(total));
  }

  function computeBestStartingLineup(entries) {
    const sorted = [...entries].sort((a, b) => b.pts - a.pts);
    const used = new Set();
    const roster = [];
    const pick = (slot, allowed) => {
      const found = sorted.find((p) => allowed.includes(p.pos) && !used.has(`${p.pid}_${p.season || ''}`));
      if (found) {
        used.add(`${found.pid}_${found.season || ''}`);
        roster.push({ ...found, slot });
      }
    };
    ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'TE'].forEach((pos) => pick(pos, [pos]));
    pick('FLEX', ['RB', 'WR', 'TE']);
    pick('K', ['K']);
    pick('DEF', ['DEF']);
    return roster;
  }

  function buildDualProBowls(seasonObj, playerList, teams) {
    const teamA = [];
    const teamB = [];
    const chosen = new Set();
    const countsByOwner = {};
    teams.forEach((t) => { countsByOwner[t.ownerId] = 0; });

    const takeTop = (pos, count) => {
      const pool = playerList.filter((p) => p.pos === pos && !chosen.has(p.pid)).slice(0, count);
      pool.forEach((p, idx) => {
        chosen.add(p.pid);
        countsByOwner[p.ownerId] = (countsByOwner[p.ownerId] || 0) + 1;
        (idx % 2 === 0 ? teamA : teamB).push({ ...p, role: 'Starter' });
      });
    };

    // Top 2 starters per position split across Squad A (East/AFC) and Squad B (West/NFC)
    takeTop('QB', 4);
    takeTop('RB', 6);
    takeTop('WR', 6);
    takeTop('TE', 4);
    takeTop('K', 2);
    takeTop('DEF', 2);

    // Guarantee at least 1 Pro-Bowl representative from every franchise
    teams.forEach((t, idx) => {
      if ((countsByOwner[t.ownerId] || 0) === 0) {
        const bestFromTeam = playerList.find((p) => p.ownerId === t.ownerId && !chosen.has(p.pid));
        if (bestFromTeam) {
          chosen.add(bestFromTeam.pid);
          countsByOwner[t.ownerId] = 1;
          (idx % 2 === 0 ? teamA : teamB).push({ ...bestFromTeam, role: 'Franchise Rep' });
        }
      }
    });

    const sortedOwners = Object.entries(countsByOwner).sort((a, b) => b[1] - a[1]);
    return {
      season: seasonObj.season,
      teamA,
      teamB,
      countsByOwner,
      topFranchiseOwnerId: sortedOwners[0]?.[0] || teams[0]?.ownerId,
      topFranchiseCount: sortedOwners[0]?.[1] || 0
    };
  }

  function findWaiverSteal(seasonObj, seasonPlayerPts, players) {
    const rosterToOwner = {};
    seasonObj.teams.forEach((t) => { rosterToOwner[t.rosterId] = t.ownerId; });
    let best = null;
    (seasonObj.transactions || []).forEach((tx) => {
      if (tx.type !== 'waiver' && tx.type !== 'free_agent') return;
      Object.entries(tx.adds || {}).forEach(([pid, rId]) => {
        const sp = seasonPlayerPts[pid];
        if (!sp) return;
        const oid = rosterToOwner[rId];
        const ownerPts = sp.byOwner[oid] || sp.pts * 0.6;
        if (!best || ownerPts > best.pts) {
          const info = players[pid] || { name: `Player ${pid}`, pos: 'WR' };
          best = { pid, name: info.name, pos: info.pos, ownerId: oid, pts: round1(ownerPts), faab: tx.waiverBid || 0, week: tx.week };
        }
      });
    });
    return best;
  }

  /* ------------------------------------------------------------------------
     RETROACTIVE TRADE GRADER (TRACES EXACT DRAFTED PLAYER FOR TRADED PICKS)
     ------------------------------------------------------------------------ */
  function analyzeTransactions(seasons, players, playerCareerMap, franchiseMap) {
    // Build draft pick lookup: `${season}_${round}_${origOwnerId}` -> drafted player
    const draftPickPlayerMap = {};
    seasons.forEach((s) => {
      const r2o = {};
      s.teams.forEach((t) => { r2o[t.rosterId] = t.ownerId; });
      (s.draftBoards || []).forEach((db) => {
        (db.picks || []).forEach((pk) => {
          const oid = pk.picked_by || r2o[pk.roster_id];
          const key = `${db.season}_${pk.round}_${oid}`;
          const keyBySlot = `${db.season}_${pk.round}_${pk.roster_id}`;
          const pInfo = players[pk.player_id] || { name: pk.metadata ? `${pk.metadata.first_name || ''} ${pk.metadata.last_name || ''}`.trim() : pk.player_id, pos: pk.metadata?.position || 'WR' };
          const rec = { playerId: pk.player_id, name: pInfo.name, pos: pInfo.pos, pickNo: pk.pick_no };
          draftPickPlayerMap[key] = rec;
          draftPickPlayerMap[keyBySlot] = rec;
        });
      });
    });

    const gradedTrades = [];
    const alliancePairs = {};
    const waiverLog = [];

    seasons.forEach((s) => {
      const r2o = {};
      s.teams.forEach((t) => { r2o[t.rosterId] = t.ownerId; });

      (s.transactions || []).forEach((tx) => {
        if (tx.type === 'waiver' || tx.type === 'free_agent') {
          Object.entries(tx.adds || {}).forEach(([pid, rId]) => {
            const oid = r2o[rId];
            if (franchiseMap[oid]) franchiseMap[oid].waiverMoves += 1;
            const info = players[pid] || { name: `Player ${pid}`, pos: 'WR' };
            const career = playerCareerMap[pid];
            waiverLog.push({
              season: s.season,
              week: tx.week,
              ownerId: oid,
              playerId: pid,
              playerName: info.name,
              pos: info.pos,
              faab: tx.waiverBid || 0,
              seasonPts: career && career.bySeason[s.season] ? career.bySeason[s.season] : 0
            });
          });
          return;
        }

        if (tx.type !== 'trade') return;

        const involvedOwners = [...new Set((tx.rosterIds || []).map((rid) => r2o[rid]).filter(Boolean))];
        if (involvedOwners.length < 2) return;

        // Alliance Watch pair tracking
        for (let i = 0; i < involvedOwners.length; i++) {
          for (let j = i + 1; j < involvedOwners.length; j++) {
            const pairKey = [involvedOwners[i], involvedOwners[j]].sort().join('__');
            alliancePairs[pairKey] = (alliancePairs[pairKey] || 0) + 1;
          }
        }

        const sides = {};
        involvedOwners.forEach((oid) => {
          sides[oid] = { ownerId: oid, receivedAssets: [], totalValue: 0, grade: 'B' };
          if (franchiseMap[oid]) franchiseMap[oid].tradeCount += 1;
        });

        // Score players received after trade season
        Object.entries(tx.adds || {}).forEach(([pid, toRosterId]) => {
          const toOwner = r2o[toRosterId];
          if (!sides[toOwner]) return;
          const info = players[pid] || { name: `Player ${pid}`, pos: 'WR' };
          const career = playerCareerMap[pid];
          let postTradePts = 0;
          if (career && career.bySeason) {
            Object.entries(career.bySeason).forEach(([yr, pts]) => {
              if (Number(yr) >= s.season) postTradePts += pts;
            });
          }
          if (postTradePts === 0) postTradePts = 65; // baseline active asset value
          sides[toOwner].receivedAssets.push({
            kind: 'player',
            playerId: pid,
            label: `${info.name} (${info.pos})`,
            pointsProduced: round1(postTradePts)
          });
          sides[toOwner].totalValue = round1(sides[toOwner].totalValue + postTradePts);
        });

        // Score traded draft picks — traces the exact drafted player once picked
        (tx.draftPicks || []).forEach((dp) => {
          const toOwner = r2o[dp.owner_id];
          if (!sides[toOwner]) return;
          const drafted =
            draftPickPlayerMap[`${dp.season}_${dp.round}_${dp.roster_id}`] ||
            draftPickPlayerMap[`${dp.season}_${dp.round}_${r2o[dp.roster_id]}`] ||
            null;

          if (drafted) {
            const career = playerCareerMap[drafted.playerId];
            const pts = career ? career.totalPts : 95;
            sides[toOwner].receivedAssets.push({
              kind: 'drafted_pick',
              playerId: drafted.playerId,
              label: `${dp.season} Rd ${dp.round} -> Drafted ${drafted.name} (${drafted.pos})`,
              pointsProduced: round1(pts)
            });
            sides[toOwner].totalValue = round1(sides[toOwner].totalValue + pts);
          } else {
            const projVal = dp.round === 1 ? 210 : (dp.round === 2 ? 125 : (dp.round === 3 ? 65 : 30));
            sides[toOwner].receivedAssets.push({
              kind: 'future_pick',
              label: `${dp.season} Round ${dp.round} Pick (Future — Proj. Value)`,
              pointsProduced: projVal
            });
            sides[toOwner].totalValue = round1(sides[toOwner].totalValue + projVal);
          }
        });

        // Assign A+ to F grades based on value share
        const sideArr = Object.values(sides);
        const sumVal = Math.max(1, sideArr.reduce((acc, x) => acc + x.totalValue, 0));
        const avgVal = sumVal / sideArr.length;

        sideArr.forEach((sd) => {
          const ratio = sd.totalValue / Math.max(1, avgVal);
          sd.netDelta = round1(sd.totalValue - avgVal);
          sd.grade = ratio >= 1.38 ? 'A+'
            : ratio >= 1.18 ? 'A'
            : ratio >= 1.05 ? 'B+'
            : ratio >= 0.94 ? 'B'
            : ratio >= 0.80 ? 'C'
            : ratio >= 0.65 ? 'D'
            : 'F';
          if (franchiseMap[sd.ownerId]) {
            franchiseMap[sd.ownerId].tradeNetValue = round1(franchiseMap[sd.ownerId].tradeNetValue + sd.netDelta);
          }
        });

        const sortedSides = [...sideArr].sort((a, b) => b.totalValue - a.totalValue);
        const winnerSide = sortedSides[0];
        const fleeceGap = sortedSides.length >= 2 ? round1(sortedSides[0].totalValue - sortedSides[1].totalValue) : 0;

        gradedTrades.push({
          id: tx.id,
          season: s.season,
          week: tx.week,
          sides: sideArr,
          winnerOwnerId: winnerSide?.ownerId,
          fleeceGap
        });
      });
    });

    gradedTrades.sort((a, b) => b.season - a.season || b.week - a.week);
    waiverLog.sort((a, b) => b.seasonPts - a.seasonPts);

    const alliances = Object.entries(alliancePairs)
      .map(([k, count]) => {
        const [a, b] = k.split('__');
        return { ownerA: a, ownerB: b, count };
      })
      .sort((a, b) => b.count - a.count);

    return { gradedTrades, alliances, waiverLog };
  }

  function analyzeDraftClasses(seasons, players, playerCareerMap, franchiseMap) {
    return seasons.map((s) => {
      const board = (s.draftBoards || [])[0];
      if (!board || !board.picks.length) return { season: s.season, picks: [], redraft: [], steal: null, bust: null };
      const r2o = {};
      s.teams.forEach((t) => { r2o[t.rosterId] = t.ownerId; });

      const picks = board.picks.map((pk) => {
        const info = players[pk.player_id] || {
          name: pk.metadata ? `${pk.metadata.first_name || ''} ${pk.metadata.last_name || ''}`.trim() : `Player ${pk.player_id}`,
          pos: pk.metadata?.position || 'WR'
        };
        const career = playerCareerMap[pk.player_id];
        let ptsSinceDraft = 0;
        if (career && career.bySeason) {
          Object.entries(career.bySeason).forEach(([yr, val]) => {
            if (Number(yr) >= s.season) ptsSinceDraft += val;
          });
        }
        const ownerId = pk.picked_by || r2o[pk.roster_id];
        return {
          pickNo: pk.pick_no,
          round: pk.round,
          slot: pk.draft_slot,
          playerId: pk.player_id,
          name: info.name,
          pos: info.pos,
          ownerId,
          ptsSinceDraft: round1(ptsSinceDraft)
        };
      });

      const redraft = [...picks].sort((a, b) => b.ptsSinceDraft - a.ptsSinceDraft).map((p, idx) => ({
        ...p,
        redraftRank: idx + 1,
        valueDiff: p.pickNo - (idx + 1)
      }));

      const steal = [...redraft].sort((a, b) => b.valueDiff - a.valueDiff)[0] || null;
      const bust = [...redraft].filter((p) => p.round <= 2).sort((a, b) => a.valueDiff - b.valueDiff)[0] || null;
      if (steal && franchiseMap[steal.ownerId]) franchiseMap[steal.ownerId].draftSteals += 1;

      return {
        season: s.season,
        draftId: board.draftId,
        status: board.status,
        rounds: board.rounds,
        picks,
        redraft,
        steal,
        bust
      };
    });
  }

  /* ------------------------------------------------------------------------
     NFL ALLEGIANCE, QB-WR STACKS, BYE-WEEK APOCALYPSE & AGE CLIFF OUTLOOK
     ------------------------------------------------------------------------ */
  function analyzeNflRosterProfile(franchise, players, playerCareerMap) {
    const teamCounts = {};
    const byNflTeam = {};
    const byeGroups = {};
    const starterAges = [];
    const ageCliffPlayers = [];

    const rosterIds = franchise.currentRoster || [];
    const starterSet = new Set(franchise.currentStarters || []);

    rosterIds.forEach((pid) => {
      const p = players[pid];
      if (!p) return;
      if (p.team) {
        teamCounts[p.team] = (teamCounts[p.team] || 0) + 1;
        if (!byNflTeam[p.team]) byNflTeam[p.team] = [];
        byNflTeam[p.team].push(p);

        const bye = NFL_BYE_WEEKS[p.team];
        if (bye && starterSet.has(pid)) {
          if (!byeGroups[bye]) byeGroups[bye] = [];
          byeGroups[bye].push(p);
        }
      }
      if (starterSet.has(pid) && p.age) starterAges.push(p.age);

      // Age cliff check (RB 27+, WR 30+, TE 31+, QB 35+)
      const cliff = (p.pos === 'RB' && p.age >= 27) ||
                    (p.pos === 'WR' && p.age >= 30) ||
                    (p.pos === 'TE' && p.age >= 31) ||
                    (p.pos === 'QB' && p.age >= 35);
      if (cliff) {
        ageCliffPlayers.push({ playerId: pid, name: p.name, pos: p.pos, age: p.age, team: p.team });
      }
    });

    const allegiance = Object.entries(teamCounts)
      .map(([nflTeam, count]) => ({ nflTeam, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    // Detect QB-WR / QB-TE stacks
    const stacks = [];
    Object.entries(byNflTeam).forEach(([nflTeam, list]) => {
      const qbs = list.filter((p) => p.pos === 'QB');
      const passCatchers = list.filter((p) => p.pos === 'WR' || p.pos === 'TE');
      if (qbs.length && passCatchers.length) {
        qbs.forEach((qb) => {
          passCatchers.forEach((pc) => {
            const pts = round1((playerCareerMap[qb.id]?.totalPts || 160) + (playerCareerMap[pc.id]?.totalPts || 140));
            stacks.push({ nflTeam, qb: qb.name, target: pc.name, pos: pc.pos, combinedPts: pts });
          });
        });
      }
    });
    stacks.sort((a, b) => b.combinedPts - a.combinedPts);

    // Bye-Week Apocalypse (weeks with 3+ starters out)
    const byeApocalypse = Object.entries(byeGroups)
      .map(([week, list]) => ({ week: Number(week), count: list.length, players: list.map((x) => `${x.name} (${x.pos})`) }))
      .sort((a, b) => b.count - a.count)[0] || null;

    const avgStarterAge = starterAges.length
      ? round1(starterAges.reduce((a, b) => a + b, 0) / starterAges.length)
      : 25.8;

    const windowForecast = avgStarterAge <= 25.2 && franchise.elo >= 1510 ? 'Ascending Powerhouse'
      : avgStarterAge <= 25.4 ? 'Ascending Rebuild'
      : franchise.elo >= 1530 && ageCliffPlayers.length >= 2 ? 'Peak Now (Closing Fast)'
      : franchise.elo >= 1500 ? 'Win-Now Contender'
      : 'Pivot / Re-Tool';

    return { allegiance, stacks, byeApocalypse, avgStarterAge, ageCliffPlayers, windowForecast };
  }

  function computeFutureDraftCapital(latest, franchises) {
    const baseYear = latest.season + 1;
    const years = [baseYear, baseYear + 1, baseYear + 2];
    const r2o = {};
    latest.teams.forEach((t) => { r2o[t.rosterId] = t.ownerId; });

    // Start each owner with their own 1st–4th round picks for next 3 years
    const owned = {};
    franchises.forEach((f) => {
      owned[f.ownerId] = [];
      years.forEach((yr) => {
        [1, 2, 3, 4].forEach((rd) => {
          owned[f.ownerId].push({ season: yr, round: rd, originalOwnerId: f.ownerId, currentOwnerId: f.ownerId });
        });
      });
    });

    // Apply Sleeper traded_picks
    (latest.tradedPicks || []).forEach((tp) => {
      const yr = Number(tp.season);
      const rd = Number(tp.round);
      const origOwner = r2o[tp.roster_id];
      const newOwner = r2o[tp.owner_id];
      if (!origOwner || !newOwner || !years.includes(yr) || rd > 4) return;
      // Remove from whoever currently holds it
      Object.values(owned).forEach((list) => {
        const idx = list.findIndex((p) => p.season === yr && p.round === rd && p.originalOwnerId === origOwner);
        if (idx >= 0) list.splice(idx, 1);
      });
      if (owned[newOwner]) {
        owned[newOwner].push({ season: yr, round: rd, originalOwnerId: origOwner, currentOwnerId: newOwner });
      }
    });

    const weights = { 1: 28, 2: 14, 3: 6, 4: 2 };
    const byOwner = {};
    franchises.forEach((f) => {
      const picks = owned[f.ownerId] || [];
      const rawScore = picks.reduce((s, p) => s + (weights[p.round] || 1), 0);
      const firsts = picks.filter((p) => p.round === 1).length;
      const seconds = picks.filter((p) => p.round === 2).length;
      byOwner[f.ownerId] = {
        ownerId: f.ownerId,
        picks,
        firsts,
        seconds,
        score: Math.min(100, Math.round((rawScore / 180) * 100))
      };
    });

    return { years, byOwner };
  }

  /* ------------------------------------------------------------------------
     DYNASTY OFFSEASON COMPLIANCE AUDITOR & NFL FREE AGENCY BUZZ
     ------------------------------------------------------------------------ */
  function computeComplianceAudit(latest, players) {
    const activeSlots = (latest.rosterPositions || []).filter((p) => p !== 'IR' && p !== 'TAXI').length || 22;
    const taxiMaxYears = latest.taxiYears || 2;

    return latest.teams.map((t) => {
      const issues = [];
      const activeCount = (t.players || []).length - (t.reserve || []).length - (t.taxi || []).length;
      if (activeCount > activeSlots) {
        issues.push(`Over Roster Cap by ${activeCount - activeSlots} player(s) (${activeCount}/${activeSlots})`);
      }
      (t.reserve || []).forEach((pid) => {
        const p = players[pid];
        if (p && !['IR', 'PUP', 'Out', 'SUS'].includes(p.injuryStatus)) {
          issues.push(`Healthy IR Violation: ${p.name} (${p.pos}) is active`);
        }
      });
      (t.taxi || []).forEach((pid) => {
        const p = players[pid];
        if (p && p.yearsExp != null && p.yearsExp >= taxiMaxYears) {
          issues.push(`Taxi Eligibility Expired: ${p.name} (Yr ${p.yearsExp + 1} veteran)`);
        }
      });
      return {
        ownerId: t.ownerId,
        activeCount,
        activeSlots,
        irCount: (t.reserve || []).length,
        taxiCount: (t.taxi || []).length,
        compliant: issues.length === 0,
        issues
      };
    });
  }

  function computeOffseasonNflBuzz(latest, players, trending) {
    const unsignedFreeAgents = [];
    const backupWatch = [];
    const rosteredMap = {};

    latest.teams.forEach((t) => {
      (t.players || []).forEach((pid) => {
        rosteredMap[pid] = t.ownerId;
        const p = players[pid];
        if (!p) return;
        if (!p.team && p.pos !== 'DEF') {
          unsignedFreeAgents.push({ ...p, ownerId: t.ownerId });
        } else if (p.depthOrder && p.depthOrder >= 2 && ['QB', 'RB', 'TE'].includes(p.pos)) {
          backupWatch.push({ ...p, ownerId: t.ownerId });
        }
      });
    });

    const hypeRisers = (trending.adds || [])
      .filter((x) => rosteredMap[x.player_id] && players[x.player_id])
      .slice(0, 10)
      .map((x) => ({ ...players[x.player_id], count: x.count, ownerId: rosteredMap[x.player_id] }));

    return {
      unsignedFreeAgents: unsignedFreeAgents.slice(0, 14),
      backupWatch: backupWatch.slice(0, 14),
      hypeRisers
    };
  }

  /* ------------------------------------------------------------------------
     EXCLUSIVE TITLE ASSIGNMENT (GREEDY UNIQUE MATCHING — ZERO DUPLICATES)
     ------------------------------------------------------------------------ */
  function assignExclusiveTitles(franchises) {
    const usedMain = new Set();
    const usedSub = new Set();

    // Sort by powerIndex so top franchises claim prestige titles first
    const ordered = [...franchises].sort((a, b) => b.powerIndex - a.powerIndex);

    ordered.forEach((f) => {
      const mainPick = [...MAIN_TITLE_RULES]
        .filter((r) => !usedMain.has(r.key))
        .sort((a, b) => b.score(f) - a.score(f))[0];
      if (mainPick) {
        usedMain.add(mainPick.key);
        f.mainTitle = mainPick.label;
      } else {
        f.mainTitle = 'League Competitor';
      }

      const subs = [];
      for (let k = 0; k < 2; k++) {
        const subPick = [...SUB_TITLE_RULES]
          .filter((r) => !usedSub.has(r.key))
          .sort((a, b) => b.score(f) - a.score(f))[0];
        if (subPick) {
          usedSub.add(subPick.key);
          subs.push(subPick.label);
        }
      }
      f.subTitles = subs;
    });
  }

  /* ------------------------------------------------------------------------
     SCHEDULE SWAPPER ("WHAT-IF MATRIX")
     ------------------------------------------------------------------------ */
  function computeScheduleSwapper(seasonObj) {
    const regWeeks = (seasonObj.weeks || []).filter((w) => !w.isPlayoff && !w.allZero);
    const owners = seasonObj.teams.map((t) => t.ownerId);

    // Map week -> ownerId -> { pts, oppOwnerId, oppPts }
    const weekMap = {};
    regWeeks.forEach((wk) => {
      weekMap[wk.week] = {};
      wk.games.forEach((g) => {
        if (g.isBye || !g.homeOwnerId || !g.awayOwnerId) return;
        weekMap[wk.week][g.homeOwnerId] = { pts: g.homePoints, oppId: g.awayOwnerId, oppPts: g.awayPoints };
        weekMap[wk.week][g.awayOwnerId] = { pts: g.awayPoints, oppId: g.homeOwnerId, oppPts: g.homePoints };
      });
    });

    const matrix = {};
    owners.forEach((teamA) => {
      matrix[teamA] = { bySchedule: {}, best: null, worst: null };
      owners.forEach((schedOwner) => {
        let w = 0;
        let l = 0;
        regWeeks.forEach((wk) => {
          const myRow = weekMap[wk.week]?.[teamA];
          const schedRow = weekMap[wk.week]?.[schedOwner];
          if (!myRow || !schedRow) return;
          // If schedOwner played teamA this week, teamA faces schedOwner's score
          const oppScore = schedRow.oppId === teamA ? schedRow.pts : schedRow.oppPts;
          if (myRow.pts > oppScore) w += 1;
          else if (myRow.pts < oppScore) l += 1;
        });
        const rec = { wins: w, losses: l, schedOwner };
        matrix[teamA].bySchedule[schedOwner] = rec;
        if (!matrix[teamA].best || w > matrix[teamA].best.wins) matrix[teamA].best = rec;
        if (!matrix[teamA].worst || w < matrix[teamA].worst.wins) matrix[teamA].worst = rec;
      });
    });

    return { owners, matrix };
  }

  /* ------------------------------------------------------------------------
     ENRICH CURRENT-WEEK MATCHUPS (PROJECTIONS, RIVALRY, BMF & SIGNIFICANCE)
     ------------------------------------------------------------------------ */
  function enrichMatchups(games, latest, franchiseMap, players, weeklyProjections, bmfHolderId) {
    return games.map((g) => {
      const home = franchiseMap[g.homeOwnerId];
      const away = franchiseMap[g.awayOwnerId];
      if (!home || !away) return g;

      const calcStarterProj = (f, starters) => {
        let sum = 0;
        let matched = 0;
        const posTotals = { QB: 0, RB: 0, WR: 0, TE: 0, FLEX: 0 };
        (starters || f.currentStarters || []).forEach((pid, idx) => {
          const p = players[pid] || { pos: 'WR' };
          const proj = weeklyProjections[pid] || (p.pos === 'QB' ? 19.5 : p.pos === 'RB' ? 13.8 : p.pos === 'WR' ? 14.2 : p.pos === 'TE' ? 10.4 : 8.5);
          if (weeklyProjections[pid]) matched += 1;
          sum += proj;
          if (posTotals[p.pos] != null) posTotals[p.pos] = round1(posTotals[p.pos] + proj);
          else posTotals.FLEX = round1(posTotals.FLEX + proj);
        });
        // Blend live projection with last-3-week PPG & season PPG
        const blended = matched >= 4
          ? round1(sum * 0.55 + f.last3Ppg * 0.25 + f.avgPpg * 0.20)
          : round1(f.last3Ppg * 0.48 + f.avgPpg * 0.34 + sum * 0.18);
        return { total: Math.max(82, blended), posTotals };
      };

      const homeProj = calcStarterProj(home, g.homeStarters);
      const awayProj = calcStarterProj(away, g.awayStarters);

      // Check Arch-Rivalry & BMF Title Bout
      const isRivalry =
        (home.archRival && home.archRival.oppOwnerId === away.ownerId) ||
        (away.archRival && away.archRival.oppOwnerId === home.ownerId);
      const isBmfBout = g.homeOwnerId === bmfHolderId || g.awayOwnerId === bmfHolderId;

      // Identify Playoff Bracket Label if in playoffs
      let bracketLabel = g.isPlayoff ? 'POSTSEASON' : `WEEK ${g.week}`;
      if (g.isPlayoff) {
        const inWinners = (latest.winnersBracket || []).some(
          (b) => (b.t1 === g.homeRosterId && b.t2 === g.awayRosterId) || (b.t2 === g.homeRosterId && b.t1 === g.awayRosterId)
        );
        const inLosers = (latest.losersBracket || []).some(
          (b) => (b.t1 === g.homeRosterId && b.t2 === g.awayRosterId) || (b.t2 === g.homeRosterId && b.t1 === g.awayRosterId)
        );
        if (inWinners) bracketLabel = g.week >= latest.playoffStart + 2 ? 'CHAMPIONSHIP FINAL' : 'WINNERS PLAYOFFS';
        else if (inLosers) bracketLabel = 'CONSOLATION / 1.01 BRACKET';
      }

      // Composite Significance Score (for Matchup of the Week & Home Page priority)
      const combinedElo = (home.elo + away.elo) / 2;
      const eloCloseness = Math.max(0, 100 - Math.abs(home.elo - away.elo) * 0.45);
      const significanceScore = round1(
        (combinedElo - 1400) * 0.4 +
        eloCloseness * 0.35 +
        (isRivalry ? 42 : 0) +
        (isBmfBout ? 48 : 0) +
        (bracketLabel.includes('WINNERS') || bracketLabel.includes('CHAMPIONSHIP') ? 55 : 0) +
        (bracketLabel.includes('1.01') ? 28 : 0)
      );

      return {
        ...g,
        homeProj: homeProj.total,
        awayProj: awayProj.total,
        homePosProj: homeProj.posTotals,
        awayPosProj: awayProj.posTotals,
        isRivalry,
        isBmfBout,
        bmfDefenderId: isBmfBout ? bmfHolderId : null,
        bracketLabel,
        significanceScore
      };
    }).sort((a, b) => (b.significanceScore || 0) - (a.significanceScore || 0));
  }

  /* ------------------------------------------------------------------------
     SLEEPER USERNAME LOOKUP HELPER
     ------------------------------------------------------------------------ */
  async function lookupSleeperUserLeagues(username) {
    const user = await fetchJson(`${SLEEPER_BASE}/user/${encodeURIComponent(username.trim())}`, null);
    if (!user || !user.user_id) return { user: null, leagues: [] };

    const state = await fetchJson(`${SLEEPER_BASE}/state/nfl`, { season: '2026' });
    const curYear = Number(state.season) || 2026;
    const [curLeagues, prevLeagues] = await Promise.all([
      fetchJson(`${SLEEPER_BASE}/user/${user.user_id}/leagues/nfl/${curYear}`, []),
      fetchJson(`${SLEEPER_BASE}/user/${user.user_id}/leagues/nfl/${curYear - 1}`, [])
    ]);

    const combined = [...(Array.isArray(curLeagues) ? curLeagues : []), ...(Array.isArray(prevLeagues) ? prevLeagues : [])];
    return { user, leagues: combined };
  }

  /* ------------------------------------------------------------------------
     BUILT-IN MULTI-SEASON DEMO LEAGUE GENERATOR (2023–2026, WEEK 16 LIVE)
     Supports instant Dynasty vs. Redraft switching for previewing every rule.
     ------------------------------------------------------------------------ */
  function buildDemoLeague(asDynasty) {
    const isDynasty = asDynasty !== false;

    // Deterministic PRNG so Demo data stays realistic and repeatable
    let seed = 20261223;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const demoOwners = [
      { id: 'u1', acct: 'dewey_commish', team: 'Spokane Blitz', oldNames: ['Astor Ave Legends', 'Dewey Destroyers'], tier: 1.09 },
      { id: 'u2', acct: 'k_miller', team: 'Cascade Syndicate', oldNames: ['Rain City Kings', 'Puget Sounders FF'], tier: 1.07 },
      { id: 'u3', acct: 'marcus_v', team: 'RedZone Reapers', oldNames: ['Sunday Scaries', '4th & Forever'], tier: 1.05 },
      { id: 'u4', acct: 't_alvarez', team: 'Emerald Dynasty', oldNames: ['Pike Place Sharks', 'West Coast Offense'], tier: 1.03 },
      { id: 'u5', acct: 'j_bennett', team: 'Gridiron Cartel', oldNames: ['No Fly Zone', 'Blitz Package'], tier: 1.01 },
      { id: 'u6', acct: 'd_brooks', team: 'Primetime Phantoms', oldNames: ['Monday Miracles', 'Touchdown Syndicate'], tier: 1.00 },
      { id: 'u7', acct: 's_chen', team: 'Pacific Apex', oldNames: ['Ballard Bruisers', 'Air Raid Elite'], tier: 0.98 },
      { id: 'u8', acct: 'r_patel', team: 'Ironclad Outlaws', oldNames: ['Harbor Hawks', 'Goal Line Stand'], tier: 0.96 },
      { id: 'u9', acct: 'c_foster', team: 'Midnight Express', oldNames: ['Two-Minute Drill', 'Hail Mary Club'], tier: 0.94 },
      { id: 'u10', acct: 'b_harris', team: 'Velvet Hammers', oldNames: ['Waiver Wire Bandits', 'Flex Appeal'], tier: 0.92 },
      { id: 'u11', acct: 'n_coleman', team: 'Capital Rebuilders', oldNames: ['Draft Pick Hoarders', 'Trust The Process'], tier: 0.90 },
      { id: 'u12', acct: 'l_parker', team: 'Basement Bandits', oldNames: ['Tank Commanders', '1.01 Or Bust'], tier: 0.87 }
    ];

    // Rich NFL Player Pool for realistic rosters, MVP/OPOY/ROTY, stacks & Age Cliff
    const starDefs = [
      ['p_allen', 'Josh Allen', 'QB', 'BUF', 30, 8, 22.8],
      ['p_lamar', 'Lamar Jackson', 'QB', 'BAL', 29, 8, 23.2],
      ['p_jayden', 'Jayden Daniels', 'QB', 'WAS', 25, 2, 21.6],
      ['p_hurts', 'Jalen Hurts', 'QB', 'PHI', 28, 6, 21.4],
      ['p_burrow', 'Joe Burrow', 'QB', 'CIN', 29, 6, 20.9],
      ['p_mahomes', 'Patrick Mahomes', 'QB', 'KC', 31, 9, 19.6],
      ['p_stroud', 'C.J. Stroud', 'QB', 'HOU', 25, 3, 19.1],
      ['p_love', 'Jordan Love', 'QB', 'GB', 28, 6, 18.8],
      ['p_herbert', 'Justin Herbert', 'QB', 'LAC', 28, 6, 18.5],
      ['p_caleb', 'Caleb Williams', 'QB', 'CHI', 25, 2, 18.2],
      ['p_maye', 'Drake Maye', 'QB', 'NE', 24, 2, 17.9],
      ['p_nix', 'Bo Nix', 'QB', 'DEN', 26, 2, 17.6],

      ['p_bijan', 'Bijan Robinson', 'RB', 'ATL', 24, 3, 19.6],
      ['p_gibbs', 'Jahmyr Gibbs', 'RB', 'DET', 24, 3, 19.8],
      ['p_saquon', 'Saquon Barkley', 'RB', 'PHI', 29, 8, 20.4],
      ['p_breece', 'Breece Hall', 'RB', 'NYJ', 25, 4, 17.8],
      ['p_achane', 'De\'Von Achane', 'RB', 'MIA', 25, 3, 18.1],
      ['p_kyren', 'Kyren Williams', 'RB', 'LAR', 26, 4, 17.2],
      ['p_henry', 'Derrick Henry', 'RB', 'BAL', 32, 10, 18.4],
      ['p_cmc', 'Christian McCaffrey', 'RB', 'SF', 30, 9, 18.2],
      ['p_jt', 'Jonathan Taylor', 'RB', 'IND', 27, 6, 16.9],
      ['p_kw3', 'Kenneth Walker III', 'RB', 'SEA', 26, 4, 16.2],
      ['p_bucky', 'Bucky Irving', 'RB', 'TB', 24, 2, 15.8],
      ['p_jeanty', 'Ashton Jeanty', 'RB', 'LV', 22, 0, 17.9],
      ['p_cook', 'James Cook', 'RB', 'BUF', 27, 4, 15.6],
      ['p_jacobs', 'Josh Jacobs', 'RB', 'GB', 28, 7, 15.8],
      ['p_brown', 'Chase Brown', 'RB', 'CIN', 26, 3, 15.1],
      ['p_hampton', 'Omarion Hampton', 'RB', 'LAC', 22, 0, 14.9],
      ['p_kamara', 'Alvin Kamara', 'RB', 'NO', 31, 9, 14.4],
      ['p_mixon', 'Joe Mixon', 'RB', 'HOU', 30, 9, 14.2],
      ['p_etn', 'Travis Etienne', 'RB', 'JAX', 27, 5, 13.4],
      ['p_najee', 'Najee Harris', 'RB', 'PIT', 28, 5, 12.8],
      ['p_pollard', 'Tony Pollard', 'RB', 'TEN', 29, 7, 12.6],
      ['p_swift', 'D\'Andre Swift', 'RB', 'CHI', 27, 6, 12.5],
      ['p_chuba', 'Chuba Hubbard', 'RB', 'CAR', 27, 5, 13.6],
      ['p_conner', 'James Conner', 'RB', 'ARI', 31, 9, 13.8],

      ['p_chase', 'Ja\'Marr Chase', 'WR', 'CIN', 26, 5, 22.1],
      ['p_jj', 'Justin Jefferson', 'WR', 'MIN', 27, 6, 21.5],
      ['p_ceedee', 'CeeDee Lamb', 'WR', 'DAL', 27, 6, 20.6],
      ['p_arsb', 'Amon-Ra St. Brown', 'WR', 'DET', 27, 5, 19.9],
      ['p_puka', 'Puka Nacua', 'WR', 'LAR', 25, 3, 19.4],
      ['p_nabers', 'Malik Nabers', 'WR', 'NYG', 23, 2, 18.9],
      ['p_btj', 'Brian Thomas Jr.', 'WR', 'JAX', 24, 2, 18.2],
      ['p_nico', 'Nico Collins', 'WR', 'HOU', 27, 5, 18.4],
      ['p_ajb', 'A.J. Brown', 'WR', 'PHI', 29, 7, 18.1],
      ['p_jsn', 'Jaxon Smith-Njigba', 'WR', 'SEA', 24, 3, 17.8],
      ['p_wilson', 'Garrett Wilson', 'WR', 'NYJ', 26, 4, 17.1],
      ['p_london', 'Drake London', 'WR', 'ATL', 25, 4, 16.9],
      ['p_mhj', 'Marvin Harrison Jr.', 'WR', 'ARI', 24, 2, 16.6],
      ['p_ladd', 'Ladd McConkey', 'WR', 'LAC', 25, 2, 16.4],
      ['p_tet', 'Tetairoa McMillan', 'WR', 'CAR', 22, 0, 16.2],
      ['p_terry', 'Terry McLaurin', 'WR', 'WAS', 31, 7, 15.8],
      ['p_tyreek', 'Tyreek Hill', 'WR', 'MIA', 32, 10, 15.5],
      ['p_evans', 'Mike Evans', 'WR', 'TB', 33, 12, 15.9],
      ['p_adams', 'Davante Adams', 'WR', 'NYJ', 33, 12, 15.1],
      ['p_higgins', 'Tee Higgins', 'WR', 'CIN', 27, 6, 15.7],
      ['p_devonta', 'DeVonta Smith', 'WR', 'PHI', 28, 5, 15.2],
      ['p_flowers', 'Zay Flowers', 'WR', 'BAL', 26, 3, 14.8],
      ['p_odunze', 'Rome Odunze', 'WR', 'CHI', 24, 2, 14.5],
      ['p_worthy', 'Xavier Worthy', 'WR', 'KC', 23, 2, 14.2],
      ['p_rice', 'Rashee Rice', 'WR', 'KC', 26, 3, 16.3],
      ['p_pickens', 'George Pickens', 'WR', 'PIT', 25, 4, 14.4],
      ['p_dk', 'DK Metcalf', 'WR', 'SEA', 29, 7, 14.9],
      ['p_olave', 'Chris Olave', 'WR', 'NO', 26, 4, 14.3],
      ['p_reed', 'Jayden Reed', 'WR', 'GB', 26, 3, 14.1],
      ['p_shakir', 'Khalil Shakir', 'WR', 'BUF', 26, 4, 13.7],
      ['p_downs', 'Josh Downs', 'WR', 'IND', 25, 3, 13.2],
      ['p_hunter', 'Travis Hunter', 'WR', 'CLE', 23, 0, 15.9],
      ['p_fa1', 'Amari Cooper', 'WR', null, 32, 11, 11.4],
      ['p_fa2', 'Keenan Allen', 'WR', null, 34, 13, 11.2],
      ['p_fa3', 'Stefon Diggs', 'WR', null, 33, 11, 11.8],
      ['p_fa4', 'J.K. Dobbins', 'RB', null, 27, 6, 12.1],

      ['p_bowers', 'Brock Bowers', 'TE', 'LV', 23, 2, 16.8],
      ['p_mcbride', 'Trey McBride', 'TE', 'ARI', 27, 4, 16.1],
      ['p_kittle', 'George Kittle', 'TE', 'SF', 33, 9, 15.2],
      ['p_laporta', 'Sam LaPorta', 'TE', 'DET', 25, 3, 13.8],
      ['p_kelce', 'Travis Kelce', 'TE', 'KC', 37, 13, 12.9],
      ['p_warren', 'Tyler Warren', 'TE', 'IND', 23, 0, 13.6],
      ['p_hock', 'T.J. Hockenson', 'TE', 'MIN', 29, 7, 13.1],
      ['p_njoku', 'David Njoku', 'TE', 'CLE', 30, 9, 12.6],
      ['p_kraft', 'Tucker Kraft', 'TE', 'GB', 26, 3, 12.4],
      ['p_kincaid', 'Dalton Kincaid', 'TE', 'BUF', 27, 3, 11.9],
      ['p_pitts', 'Kyle Pitts', 'TE', 'ATL', 26, 5, 11.2],
      ['p_andrews', 'Mark Andrews', 'TE', 'BAL', 31, 8, 12.5],

      ['p_k1', 'Brandon Aubrey', 'K', 'DAL', 31, 3, 10.6],
      ['p_k2', 'Ka\'imi Fairbairn', 'K', 'HOU', 32, 9, 9.8],
      ['p_k3', 'Chris Boswell', 'K', 'PIT', 35, 11, 9.9],
      ['p_k4', 'Jake Bates', 'K', 'DET', 27, 2, 9.5],
      ['p_k5', 'Cameron Dicker', 'K', 'LAC', 26, 4, 9.4],
      ['p_k6', 'Tyler Bass', 'K', 'BUF', 29, 6, 9.0],
      ['p_k7', 'Justin Tucker', 'K', 'BAL', 37, 14, 8.9],
      ['p_k8', 'Harrison Butker', 'K', 'KC', 31, 9, 9.1],
      ['p_k9', 'Evan McPherson', 'K', 'CIN', 27, 5, 8.8],
      ['p_k10', 'Jake Elliott', 'K', 'PHI', 31, 9, 8.7],
      ['p_k11', 'Jason Myers', 'K', 'SEA', 35, 11, 8.6],
      ['p_k12', 'Younghoe Koo', 'K', 'ATL', 32, 8, 8.5],

      ['p_d1', 'Denver Broncos', 'DEF', 'DEN', null, null, 9.6],
      ['p_d2', 'Minnesota Vikings', 'DEF', 'MIN', null, null, 9.4],
      ['p_d3', 'Pittsburgh Steelers', 'DEF', 'PIT', null, null, 9.3],
      ['p_d4', 'Philadelphia Eagles', 'DEF', 'PHI', null, null, 9.1],
      ['p_d5', 'Baltimore Ravens', 'DEF', 'BAL', null, null, 8.9],
      ['p_d6', 'Houston Texans', 'DEF', 'HOU', null, null, 8.8],
      ['p_d7', 'Buffalo Bills', 'DEF', 'BUF', null, null, 8.7],
      ['p_d8', 'Detroit Lions', 'DEF', 'DET', null, null, 8.6],
      ['p_d9', 'Kansas City Chiefs', 'DEF', 'KC', null, null, 8.5],
      ['p_d10', 'Green Bay Packers', 'DEF', 'GB', null, null, 8.4],
      ['p_d11', 'Seattle Seahawks', 'DEF', 'SEA', null, null, 8.2],
      ['p_d12', 'Los Angeles Chargers', 'DEF', 'LAC', null, null, 8.1]
    ];

    const players = {};
    const baseAvg = {};
    starDefs.forEach(([id, name, pos, team, age, yearsExp, ppg]) => {
      players[id] = {
        id,
        name,
        pos,
        team,
        age,
        yearsExp,
        injuryStatus: id === 'p_cmc' ? 'IR' : null,
        depthOrder: id.startsWith('p_fa') ? 2 : 1,
        rookieYear: yearsExp === 0 ? 2026 : (yearsExp === 2 ? 2024 : 2022)
      };
      baseAvg[id] = ppg;
    });

    // Free agent pool for Live Waiver Radar
    const faPool = [
      ['p_waiver1', 'Isaac Guerendo', 'RB', 'SF', 25, 2, 12.4],
      ['p_waiver2', 'Jalen McMillan', 'WR', 'TB', 24, 2, 11.9],
      ['p_waiver3', 'Brenton Strange', 'TE', 'JAX', 25, 3, 10.6],
      ['p_waiver4', 'Parker Washington', 'WR', 'JAX', 24, 3, 10.2],
      ['p_waiver5', 'Ray Davis', 'RB', 'BUF', 26, 2, 10.8],
      ['p_waiver6', 'Quentin Johnston', 'WR', 'LAC', 25, 3, 11.4]
    ];
    faPool.forEach(([id, name, pos, team, age, yearsExp, ppg]) => {
      players[id] = { id, name, pos, team, age, yearsExp, injuryStatus: null, depthOrder: 2, rookieYear: 2024 };
      baseAvg[id] = ppg;
    });

    // Assign 12 realistic rosters (QB, 2 RB, 3 WR, TE, K, DEF + bench)
    const qbs = starDefs.filter((x) => x[2] === 'QB').map((x) => x[0]);
    const rbs = starDefs.filter((x) => x[2] === 'RB').map((x) => x[0]);
    const wrs = starDefs.filter((x) => x[2] === 'WR').map((x) => x[0]);
    const tes = starDefs.filter((x) => x[2] === 'TE').map((x) => x[0]);
    const ks = starDefs.filter((x) => x[2] === 'K').map((x) => x[0]);
    const defs = starDefs.filter((x) => x[2] === 'DEF').map((x) => x[0]);

    const ownerRosters = {};
    demoOwners.forEach((o, i) => {
      const starters = [
        qbs[i],
        rbs[i],
        rbs[i + 12],
        wrs[i],
        wrs[i + 12],
        tes[i],
        wrs[i + 24] || rbs[(i + 6) % 24],
        ks[i],
        defs[i]
      ];
      const bench = [
        wrs[(i + 26) % wrs.length],
        rbs[(i + 18) % rbs.length],
        i < 4 ? faPool[i][0] : wrs[(i + 30) % wrs.length]
      ].filter((id, idx, arr) => !starters.includes(id) && arr.indexOf(id) === idx);

      ownerRosters[o.id] = {
        starters,
        players: [...starters, ...bench],
        reserve: i === 7 ? ['p_cmc'] : (i === 2 ? [bench[0]] : []), // deliberate IR violation for demo Compliance Auditor
        taxi: i === 10 ? ['p_jeanty', 'p_etn'] : (i === 11 ? ['p_hunter'] : [])
      };
    });

    const seasons = [2023, 2024, 2025, 2026].map((year) => {
      const isComplete = year < 2026;
      const isLatest = year === 2026;
      const maxWk = isComplete ? 17 : 16; // 2026 is live in Week 16 Playoffs!

      const teams = demoOwners.map((o, idx) => {
        const nameForYear = year === 2023 ? o.oldNames[0] : (year === 2024 ? o.oldNames[1] : o.team);
        const r = ownerRosters[o.id];
        return {
          rosterId: idx + 1,
          ownerId: o.id,
          accountName: o.acct,
          teamName: nameForYear,
          avatarUrl: '',
          players: r.players,
          starters: r.starters,
          reserve: r.reserve,
          taxi: r.taxi,
          wins: 0,
          losses: 0,
          ties: 0,
          pf: 0,
          pa: 0,
          maxPf: 0,
          waiverBudgetUsed: Math.floor(rand() * 95)
        };
      });

      const scoreRoster = (team, tierBoost) => {
        const playersPts = {};
        let starterSum = 0;
        team.players.forEach((pid) => {
          const avg = (baseAvg[pid] || 11) * tierBoost;
          const pts = round2(Math.max(1.2, avg * (0.62 + rand() * 0.78)));
          playersPts[pid] = pts;
          if (team.starters.includes(pid)) starterSum += pts;
        });
        return { points: round2(starterSum), playersPts };
      };

      const weeks = [];
      for (let w = 1; w <= 14; w++) {
        const games = [];
        for (let pair = 0; pair < 6; pair++) {
          const aIdx = (pair + w) % 12;
          const bIdx = (11 - pair + w) % 12;
          const ta = teams[aIdx];
          const tb = teams[bIdx === aIdx ? (bIdx + 1) % 12 : bIdx];
          const sa = scoreRoster(ta, demoOwners[aIdx].tier);
          const sb = scoreRoster(tb, demoOwners[bIdx].tier);

          ta.pf = round2(ta.pf + sa.points);
          ta.pa = round2(ta.pa + sb.points);
          tb.pf = round2(tb.pf + sb.points);
          tb.pa = round2(tb.pa + sa.points);
          if (sa.points >= sb.points) { ta.wins += 1; tb.losses += 1; }
          else { tb.wins += 1; ta.losses += 1; }

          games.push({
            matchupId: String(pair + 1),
            week: w,
            isPlayoff: false,
            homeRosterId: ta.rosterId,
            awayRosterId: tb.rosterId,
            homeOwnerId: ta.ownerId,
            awayOwnerId: tb.ownerId,
            homePoints: sa.points,
            awayPoints: sb.points,
            homeStarters: ta.starters,
            awayStarters: tb.starters,
            homePlayersPoints: sa.playersPts,
            awayPlayersPoints: sb.playersPts,
            isZeroZero: false
          });
        }
        weeks.push({ week: w, isPlayoff: false, totalPoints: round2(games.reduce((s, g) => s + g.homePoints + g.awayPoints, 0)), allZero: false, games });
      }

      // Seed Playoffs from Regular Season Standings
      const seeded = [...teams].sort((a, b) => b.wins - a.wins || b.pf - a.pf);
      const s1 = seeded[0], s2 = seeded[1], s3 = seeded[2], s4 = seeded[3], s5 = seeded[4], s6 = seeded[5];
      const s7 = seeded[6], s8 = seeded[7], s9 = seeded[8], s10 = seeded[9], s11 = seeded[10], s12 = seeded[11];

      const playGame = (w, mid, a, b, partial) => {
        const mult = partial ? 0.52 : 1;
        const sa = scoreRoster(a, demoOwners[a.rosterId - 1].tier * mult);
        const sb = scoreRoster(b, demoOwners[b.rosterId - 1].tier * mult);
        return {
          matchupId: String(mid),
          week: w,
          isPlayoff: true,
          homeRosterId: a.rosterId,
          awayRosterId: b.rosterId,
          homeOwnerId: a.ownerId,
          awayOwnerId: b.ownerId,
          homePoints: sa.points,
          awayPoints: sb.points,
          homeStarters: a.starters,
          awayStarters: b.starters,
          homePlayersPoints: sa.playersPts,
          awayPlayersPoints: sb.playersPts,
          isZeroZero: false,
          winner: sa.points >= sb.points ? a : b,
          loser: sa.points >= sb.points ? b : a
        };
      };

      // Week 15 Quarterfinals & Consolation Round 1
      const qf1 = playGame(15, 1, s3, s6, false);
      const qf2 = playGame(15, 2, s4, s5, false);
      const c1 = playGame(15, 3, s7, s10, false);
      const c2 = playGame(15, 4, s8, s9, false);
      const c3 = playGame(15, 5, s11, s12, false);
      weeks.push({ week: 15, isPlayoff: true, totalPoints: 1200, allZero: false, games: [qf1, qf2, c1, c2, c3] });

      // Week 16 Semifinals & Consolation Finals (In-Progress for 2026)
      const isLiveWk16 = year === 2026;
      const sf1 = playGame(16, 1, s1, qf2.winner, isLiveWk16);
      const sf2 = playGame(16, 2, s2, qf1.winner, isLiveWk16);
      const fifthGame = playGame(16, 3, qf1.loser, qf2.loser, isLiveWk16);
      const game78 = playGame(16, 4, c1.winner, c2.winner, isLiveWk16); // Winner = 7th (1.01)
      const game910 = playGame(16, 5, c1.loser, c2.loser, isLiveWk16); // Winner = 9th (1.03)
      const game1112 = playGame(16, 6, c3.winner, c3.loser, isLiveWk16); // Winner = 11th (1.05), Loser = 12th (League Loser)
      weeks.push({ week: 16, isPlayoff: true, totalPoints: 1100, allZero: false, games: [sf1, sf2, fifthGame, game78, game910, game1112] });

      const winnersBracket = [
        { r: 1, m: 1, t1: s3.rosterId, t2: s6.rosterId, w: qf1.winner.rosterId, l: qf1.loser.rosterId },
        { r: 1, m: 2, t1: s4.rosterId, t2: s5.rosterId, w: qf2.winner.rosterId, l: qf2.loser.rosterId },
        { r: 2, m: 3, t1: s1.rosterId, t2: qf2.winner.rosterId, w: isComplete ? sf1.winner.rosterId : null, l: isComplete ? sf1.loser.rosterId : null },
        { r: 2, m: 4, t1: s2.rosterId, t2: qf1.winner.rosterId, w: isComplete ? sf2.winner.rosterId : null, l: isComplete ? sf2.loser.rosterId : null },
        { r: 2, m: 5, t1: qf1.loser.rosterId, t2: qf2.loser.rosterId, w: isComplete ? fifthGame.winner.rosterId : null, l: isComplete ? fifthGame.loser.rosterId : null, p: 5 }
      ];

      const losersBracket = [
        { r: 1, m: 1, t1: s7.rosterId, t2: s10.rosterId, w: c1.winner.rosterId, l: c1.loser.rosterId },
        { r: 1, m: 2, t1: s8.rosterId, t2: s9.rosterId, w: c2.winner.rosterId, l: c2.loser.rosterId },
        { r: 2, m: 3, t1: c1.winner.rosterId, t2: c2.winner.rosterId, w: isComplete ? game78.winner.rosterId : null, l: isComplete ? game78.loser.rosterId : null, p: 1 },
        { r: 2, m: 4, t1: c1.loser.rosterId, t2: c2.loser.rosterId, w: isComplete ? game910.winner.rosterId : null, l: isComplete ? game910.loser.rosterId : null, p: 2 },
        { r: 2, m: 5, t1: c3.winner.rosterId, t2: c3.loser.rosterId, w: isComplete ? game1112.winner.rosterId : null, l: isComplete ? game1112.loser.rosterId : null, p: 3 }
      ];

      if (isComplete) {
        const finalGame = playGame(17, 1, sf1.winner, sf2.winner, false);
        const thirdGame = playGame(17, 2, sf1.loser, sf2.loser, false);
        weeks.push({ week: 17, isPlayoff: true, totalPoints: 500, allZero: false, games: [finalGame, thirdGame] });
        winnersBracket.push(
          { r: 3, m: 6, t1: sf1.winner.rosterId, t2: sf2.winner.rosterId, w: finalGame.winner.rosterId, l: finalGame.loser.rosterId, p: 1 },
          { r: 3, m: 7, t1: sf1.loser.rosterId, t2: sf2.loser.rosterId, w: thirdGame.winner.rosterId, l: thirdGame.loser.rosterId, p: 3 }
        );
      }

      // Realistic Trades & Waivers per season
      const transactions = [
        {
          id: `tr_${year}_1`,
          season: year,
          week: 5,
          type: 'trade',
          created: Date.now() - 1000000,
          rosterIds: [1, 11],
          adds: { p_saquon: 1, p_odunze: 11 },
          drops: {},
          draftPicks: [{ season: String(year + 1), round: 1, roster_id: 1, owner_id: 11 }],
          waiverBid: 0
        },
        {
          id: `tr_${year}_2`,
          season: year,
          week: 9,
          type: 'trade',
          created: Date.now() - 500000,
          rosterIds: [2, 6],
          adds: { p_puka: 2, p_jsn: 6 },
          drops: {},
          draftPicks: [{ season: String(year + 1), round: 2, roster_id: 2, owner_id: 6 }],
          waiverBid: 0
        },
        {
          id: `wv_${year}_1`,
          season: year,
          week: 3,
          type: 'waiver',
          created: Date.now() - 800000,
          rosterIds: [4],
          adds: { p_bucky: 4 },
          drops: {},
          draftPicks: [],
          waiverBid: 27
        },
        {
          id: `wv_${year}_2`,
          season: year,
          week: 6,
          type: 'waiver',
          created: Date.now() - 600000,
          rosterIds: [3],
          adds: { p_ladd: 3 },
          drops: {},
          draftPicks: [],
          waiverBid: 18
        }
      ];

      // Historical Draft Board (2 rounds of realistic picks)
      const draftPicks = [];
      const draftPool = [
        'p_jeanty', 'p_hunter', 'p_tet', 'p_hampton', 'p_warren', 'p_nabers',
        'p_bowers', 'p_btj', 'p_jayden', 'p_mhj', 'p_ladd', 'p_bucky',
        'p_caleb', 'p_maye', 'p_nix', 'p_odunze', 'p_worthy', 'p_jsn',
        'p_bijan', 'p_gibbs', 'p_achane', 'p_puka', 'p_laporta', 'p_kraft'
      ];
      draftPool.forEach((pid, idx) => {
        const rd = Math.floor(idx / 12) + 1;
        const slot = (idx % 12) + 1;
        const ownerIdx = (12 - slot) % 12;
        draftPicks.push({
          pick_no: idx + 1,
          round: rd,
          draft_slot: slot,
          player_id: pid,
          roster_id: ownerIdx + 1,
          picked_by: demoOwners[ownerIdx].id
        });
      });

      const tradedPicks = isLatest ? [
        { season: '2027', round: 1, roster_id: 1, owner_id: 11 },
        { season: '2027', round: 1, roster_id: 3, owner_id: 12 },
        { season: '2027', round: 2, roster_id: 2, owner_id: 6 },
        { season: '2028', round: 1, roster_id: 4, owner_id: 11 }
      ] : [];

      return {
        leagueId: isDynasty ? 'demo_ddsn_dynasty_2026' : 'demo_ddsn_redraft_2026',
        leagueName: isDynasty ? 'The Alumni Dynasty League (Demo)' : 'DDSN Redraft Classic (Demo)',
        season: year,
        status: isComplete ? 'complete' : 'in_season',
        isComplete,
        isLatest,
        isOffseason: false,
        inPlayoffs: !isComplete,
        currentWeek: maxWk,
        playoffStart: 15,
        playoffTeams: 6,
        leagueType: isDynasty ? 2 : 0,
        isDynasty,
        formatLabel: isDynasty ? 'Dynasty' : 'Redraft',
        rosterPositions: ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'BN', 'BN', 'BN'],
        scoringSettings: { rec: 1 },
        taxiSlots: 3,
        taxiYears: 2,
        reserveSlots: 2,
        teams,
        weeks,
        winnersBracket,
        losersBracket,
        transactions,
        draftBoards: [{ draftId: `demo_draft_${year}`, season: year, type: 'linear', status: 'complete', rounds: 2, picks: draftPicks }],
        tradedPicks
      };
    });

    const trending = {
      adds: faPool.map((p, i) => ({ player_id: p[0], count: 48000 - i * 6200 })),
      drops: ['p_kamara', 'p_kelce', 'p_najee', 'p_pitts', 'p_adams'].map((id, i) => ({ player_id: id, count: 31000 - i * 4400 }))
    };

    const weeklyProjections = {};
    Object.keys(baseAvg).forEach((id) => {
      weeklyProjections[id] = round1(baseAvg[id] * (0.92 + rand() * 0.16));
    });

    return compileLeagueDataset({
      source: 'demo',
      nflState: { season: '2026', week: 16, season_type: 'regular' },
      players,
      trending,
      weeklyProjections,
      seasons
    });
  }

  /* ------------------------------------------------------------------------
     EXPORT PUBLIC API
     ------------------------------------------------------------------------ */
  global.DDSNEngine = {
    FORMULAS,
    NFL_BYE_WEEKS,
    ordinal,
    round1,
    round2,
    lookupSleeperUserLeagues,
    loadSleeperLeague,
    buildDemoLeague,
    computeDraftOrder
  };
})(window);
