/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — ADDENDUM PATCH (addons.js)
   1. Fixes Sleeper Consolation & Toilet Bowl final placements, 1.01/Loser
      awards, Average Placements, Bracket Labels & Futures eligibility.
   2. Makes EVERY team name clickable -> opens that team's Franchise Page.
   3. Makes EVERY stat clickable -> explains what it is, how it's calculated,
      and offers a 1-click button to jump to that team's Franchise Page.
   ========================================================================== */
(function (global) {
  'use strict';

  let _currentData = null;

  /* ------------------------------------------------------------------------
     0. INJECT SUBTLE INTERACTIVE STYLES (NO SEPARATE CSS FILE NEEDED)
     ------------------------------------------------------------------------ */
  function injectStyles() {
    if (document.getElementById('ddsn-addons-style')) return;
    const style = document.createElement('style');
    style.id = 'ddsn-addons-style';
    style.textContent = `
      [data-inspect-team], .ddsn-team-hit { cursor: pointer; }
      .ddsn-team-hit:hover { color: var(--ddsn-red) !important; text-decoration: underline; }
      .ddsn-stat-hit { cursor: help; transition: background 0.14s ease, border-color 0.14s ease; }
      th.ddsn-stat-hit:hover { background: #e8edf5 !important; color: var(--ddsn-blue) !important; }
      td.ddsn-stat-hit:hover { background: #eef5ff !important; }
      .kpi-box.ddsn-stat-hit:hover { border-color: var(--ddsn-blue) !important; box-shadow: 0 3px 10px rgba(0, 102, 204, 0.12); }
      .vegas-strip > div.ddsn-stat-hit:hover, .article-stat-strip > div.ddsn-stat-hit:hover { background: #e8eef6; border-radius: 4px; }
      .ddsn-stat-modal-formula { padding: 12px 14px; background: #14171e; color: #4ade80; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; border-radius: 6px; margin: 10px 0 12px; line-height: 1.5; word-break: break-word; }
      .ddsn-stat-modal-context { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; background: #f5f7fa; border: 1px solid #d5d9e0; border-radius: 6px; margin-top: 14px; }
    `;
    document.head.appendChild(style);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function ord(n) {
    const num = Number(n) || 0;
    const s = ['th', 'st', 'nd', 'rd'];
    const v = num % 100;
    return num + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function r1(n) { return Math.round((Number(n) || 0) * 10) / 10; }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  /* ------------------------------------------------------------------------
     1. CONSOLATION & TOILET BOWL PLACEMENT FIX
     Corrects odd Sleeper `p` values (1, 3, 5, 7) AND auto-detects Toilet Bowl
     vs. Consolation Bracket via `t1_from.l` / `t2_from.l`.
     ------------------------------------------------------------------------ */
  function fixSeasonPlacements(seasonObj) {
    const teams = seasonObj.teams || [];
    const teamCount = teams.length;
    if (!teamCount) return;

    const playoffTeams = Number(seasonObj.playoffTeams) || (teamCount >= 12 ? 6 : 4);
    const byRoster = {};
    teams.forEach((t) => { byRoster[t.rosterId] = t; });

    // Baseline regular-season seeds
    const regSorted = [...teams].sort((a, b) => (b.wins - a.wins) || (b.pf - a.pf));
    regSorted.forEach((t, idx) => {
      t.regSeed = idx + 1;
      t.finalRank = idx + 1;
    });

    const wb = Array.isArray(seasonObj.winnersBracket) ? seasonObj.winnersBracket : [];
    const lb = Array.isArray(seasonObj.losersBracket) ? seasonObj.losersBracket : [];

    // Identify exact Winners Bracket rosters vs. Consolation rosters
    const wbRosterSet = new Set();
    wb.forEach((m) => {
      if (typeof m.t1 === 'number') wbRosterSet.add(m.t1);
      if (typeof m.t2 === 'number') wbRosterSet.add(m.t2);
      if (typeof m.w === 'number') wbRosterSet.add(m.w);
      if (typeof m.l === 'number') wbRosterSet.add(m.l);
    });
    if (wbRosterSet.size < playoffTeams) {
      regSorted.slice(0, playoffTeams).forEach((t) => wbRosterSet.add(t.rosterId));
    }

    // Apply Winners Bracket placement games (`p: 1` = 1st/2nd, `p: 3` = 3rd/4th, `p: 5` = 5th/6th)
    seasonObj.wbLabels = {};
    wb.forEach((m) => {
      if (!m || !m.p) return;
      const winRank = Number(m.p);
      const loseRank = winRank + 1;
      seasonObj.wbLabels[m.m] = `${ord(winRank)} / ${ord(loseRank)} Place${winRank === 1 ? ' (Championship)' : ''}`;
      if (m.w && byRoster[m.w]) byRoster[m.w].finalRank = winRank;
      if (m.l && byRoster[m.l]) byRoster[m.l].finalRank = loseRank;
    });

    // Detect Sleeper odd `p` (1, 3, 5, 7) vs. sequential `p` (1, 2, 3 in Demo)
    const hasSeqP = lb.some((m) => Number(m.p) === 2);
    const toOddP = (p) => (hasSeqP ? (Number(p) - 1) * 2 + 1 : Number(p));

    // Detect Toilet Bowl (losers advance into `p === 1`) vs. Consolation Bracket (winners advance into `p === 1`)
    const p1Match = lb.find((m) => Number(m.p) === 1);
    const isToiletBowl = Boolean(
      p1Match && (
        (p1Match.t1_from && p1Match.t1_from.l != null) ||
        (p1Match.t2_from && p1Match.t2_from.l != null)
      )
    );
    seasonObj.isToiletBowl = isToiletBowl;

    // Determine starting rank for Consolation Bracket participants
    const lbRosterSet = new Set();
    lb.forEach((m) => {
      if (typeof m.t1 === 'number') lbRosterSet.add(m.t1);
      if (typeof m.t2 === 'number') lbRosterSet.add(m.t2);
      if (typeof m.w === 'number') lbRosterSet.add(m.w);
      if (typeof m.l === 'number') lbRosterSet.add(m.l);
    });
    const wbSize = Math.min(teamCount, Math.max(playoffTeams, wbRosterSet.size));
    let minLbSeed = wbSize + 1;
    if (lbRosterSet.size > 0) {
      const seeds = [...lbRosterSet].map((rid) => byRoster[rid]?.regSeed).filter(Boolean);
      if (seeds.length) minLbSeed = Math.max(wbSize + 1, Math.min(...seeds));
    }

    seasonObj.lbLabels = {};
    lb.forEach((m) => {
      if (!m || !m.p) return;
      const pOdd = toOddP(m.p);
      let winRank, loseRank;

      if (isToiletBowl) {
        // Toilet Bowl: p=1 is last-place game (11th/12th), p=3 is 9th/10th, p=5 is 7th/8th
        loseRank = Math.max(wbSize + 2, Math.min(teamCount, teamCount - (pOdd - 1)));
        winRank = Math.max(wbSize + 1, loseRank - 1);
      } else {
        // Consolation Bracket: p=1 is top consolation (7th/8th), p=3 is 9th/10th, p=5 is 11th/12th
        winRank = Math.max(wbSize + 1, Math.min(teamCount - 1, minLbSeed + (pOdd - 1)));
        loseRank = Math.min(teamCount, winRank + 1);
      }

      const tag = winRank === wbSize + 1
        ? ' • 1.01 Game'
        : (loseRank === teamCount ? (isToiletBowl ? ' • Toilet Bowl Final' : ' • League Loser') : '');
      seasonObj.lbLabels[m.m] = `${ord(winRank)} / ${ord(loseRank)} Place${tag}`;

      if (m.w && byRoster[m.w]) byRoster[m.w].finalRank = winRank;
      if (m.l && byRoster[m.l]) byRoster[m.l].finalRank = loseRank;
    });

    // Partition cleanly so Winners & Consolation brackets never collide
    const winnersGroup = teams.filter((t) => wbRosterSet.has(t.rosterId));
    const consGroup = teams.filter((t) => !wbRosterSet.has(t.rosterId));

    winnersGroup.sort((a, b) => (a.finalRank - b.finalRank) || (a.regSeed - b.regSeed));
    winnersGroup.forEach((t, i) => { t.finalRank = i + 1; });

    consGroup.sort((a, b) => (a.finalRank - b.finalRank) || (a.regSeed - b.regSeed));
    consGroup.forEach((t, i) => { t.finalRank = winnersGroup.length + i + 1; });

    const ordered = [...winnersGroup, ...consGroup];
    seasonObj.orderedTeams = ordered;

    // Re-resolve Champion, Runner-Up, 1.01 Winner (best consolation finish), and League Loser (last place)
    const champMatch = wb.find((m) => Number(m.p) === 1);
    const topConsTeam = consGroup[0] || ordered[wbSize] || null;
    const lastTeam = ordered[ordered.length - 1] || null;

    seasonObj.championOwnerId = champMatch && champMatch.w && byRoster[champMatch.w]
      ? byRoster[champMatch.w].ownerId
      : (seasonObj.isComplete && ordered[0] ? ordered[0].ownerId : null);

    seasonObj.runnerUpOwnerId = champMatch && champMatch.l && byRoster[champMatch.l]
      ? byRoster[champMatch.l].ownerId
      : (seasonObj.isComplete && ordered[1] ? ordered[1].ownerId : null);

    seasonObj.pick101OwnerId = seasonObj.isComplete && topConsTeam ? topConsTeam.ownerId : null;
    seasonObj.loserOwnerId = seasonObj.isComplete && lastTeam ? lastTeam.ownerId : null;
  }

  function applyConsolationFix(data) {
    if (!data || !Array.isArray(data.seasons)) return data;

    // 1. Re-resolve placements for every season
    data.seasons.forEach((s) => fixSeasonPlacements(s));

    // 2. Reset placement-dependent counters on every franchise
    const fMap = data.franchiseMap || {};
    (data.franchises || []).forEach((f) => {
      f.completedPlacements = [];
      f.titles = 0;
      f.runnerUpCount = 0;
      f.pick101Titles = 0;
      f.loserTitles = 0;
      f.trophies = [];
    });

    // 3. Re-sync seasonLogs, franchise counters, and seasonAwards
    data.seasons.forEach((s) => {
      const pCount = Number(s.playoffTeams) || (s.teams.length >= 12 ? 6 : 4);
      s.teams.forEach((t) => {
        const f = fMap[t.ownerId];
        if (!f) return;
        const log = (f.seasonLogs || []).find((l) => l.season === s.season);
        if (log) log.finalRank = s.isComplete ? t.finalRank : null;
        if (s.isComplete) {
          f.completedPlacements.push(t.finalRank);
          if (s.championOwnerId === t.ownerId) f.titles += 1;
          if (s.runnerUpOwnerId === t.ownerId) f.runnerUpCount += 1;
          if (s.pick101OwnerId === t.ownerId) f.pick101Titles += 1;
          if (s.loserOwnerId === t.ownerId) f.loserTitles += 1;
        }
      });

      // Patch champion, 1.01, and league loser awards for this season
      (data.seasonAwards || []).forEach((aw) => {
        if (aw.season !== s.season) return;
        if (aw.awardId === 'champion') {
          aw.ownerId = s.isComplete ? s.championOwnerId : null;
          aw.tbd = !s.isComplete;
        } else if (aw.awardId === 'pick_101') {
          aw.ownerId = s.isComplete ? s.pick101OwnerId : null;
          aw.tbd = !s.isComplete;
          aw.statText = s.isComplete
            ? `Winner of ${ord(pCount + 1)}/${ord(pCount + 2)} Consolation Game (${ord(pCount + 1)} Place)`
            : 'TBD — Consolation Active';
        } else if (aw.awardId === 'loser') {
          aw.ownerId = s.isComplete ? s.loserOwnerId : null;
          aw.tbd = !s.isComplete;
          aw.statText = s.isComplete
            ? `Finished ${ord(s.teams.length)} Overall${s.isToiletBowl ? ' (Toilet Bowl)' : ''}`
            : 'TBD — Consolation Active';
        }
      });
    });

    // 4. Rebuild franchise trophy cases, Avg Placement, Power Index & Hot Seat
    (data.seasonAwards || []).forEach((aw) => {
      if (!aw.tbd && aw.ownerId && fMap[aw.ownerId]) {
        fMap[aw.ownerId].trophies.push(aw);
      }
    });

    (data.franchises || []).forEach((f) => {
      f.avgPlacement = f.completedPlacements.length
        ? r2(f.completedPlacements.reduce((a, b) => a + b, 0) / f.completedPlacements.length)
        : (f.currentSeasonStats ? f.currentSeasonStats.regSeed : 6);

      const eloScore = Math.max(0, Math.min(100, (f.peakElo - 1350) / 3.5));
      const titleScore = Math.min(100, f.titles * 38 + f.runnerUpCount * 15);
      const placeScore = Math.max(0, Math.min(100, (13 - f.avgPlacement) * 8.3));
      f.powerIndex = r1(
        f.winPct * 32 + eloScore * 0.22 + f.allPlayPct * 18 + titleScore * 0.16 + placeScore * 0.12
      );

      const recentEloDrop = Math.max(0, f.peakElo - f.elo);
      const yearsSinceTitle = f.titles > 0 ? 0 : f.seasonsPlayed;
      const rawSeat = Math.round(
        yearsSinceTitle * 14 + recentEloDrop * 0.18 + Math.max(0, 90 - f.efficiencyPct) * 1.4 +
        f.loserTitles * 18 - f.titles * 24 - (f.holdsBmf ? 10 : 0)
      );
      f.hotSeatScore = Math.max(5, Math.min(98, rawSeat));
      f.hotSeatStatus = f.hotSeatScore < 22 ? 'Untouchable'
        : f.hotSeatScore < 42 ? 'Extension Earned'
        : f.hotSeatScore < 62 ? 'Safe'
        : f.hotSeatScore < 80 ? 'Warm Seat'
        : 'Black Monday Watch';
    });

    data.standingsAllTime = [...(data.franchises || [])].sort((a, b) => b.powerIndex - a.powerIndex);
    _currentData = data;
    return data;
  }

  // Wrap DDSNEngine loaders synchronously before DOMContentLoaded fires
  if (global.DDSNEngine) {
    const origLoadSleeper = global.DDSNEngine.loadSleeperLeague;
    global.DDSNEngine.loadSleeperLeague = async function () {
      const data = await origLoadSleeper.apply(this, arguments);
      return applyConsolationFix(data);
    };

    const origBuildDemo = global.DDSNEngine.buildDemoLeague;
    global.DDSNEngine.buildDemoLeague = function () {
      const data = origBuildDemo.apply(this, arguments);
      return applyConsolationFix(data);
    };
  }

  // Wrap DDSNSportsbook.buildFuturesMarkets so Toilet Bowl 1.01 vs Loser eligibility aligns
  if (global.DDSNSportsbook && global.DDSNSportsbook.buildFuturesMarkets) {
    const origBuildFutures = global.DDSNSportsbook.buildFuturesMarkets;
    global.DDSNSportsbook.buildFuturesMarkets = function (data, alumniActive) {
      const latest = data && data.latestSeason;
      if (latest && latest.isToiletBowl && data.inPlayoffs && Array.isArray(latest.losersBracket)) {
        const origLb = latest.losersBracket;
        const maxP = origLb.reduce((mx, b) => Math.max(mx, Number(b.p) || 0), 0);
        if (maxP > 1) {
          latest.losersBracket = origLb.map((b) =>
            b.p ? Object.assign({}, b, { p: maxP - Number(b.p) + 1 }) : b
          );
          try {
            return origBuildFutures.call(this, data, alumniActive);
          } finally {
            latest.losersBracket = origLb;
          }
        }
      }
      return origBuildFutures.call(this, data, alumniActive);
    };
  }

  /* ------------------------------------------------------------------------
     2. UNIVERSAL STAT EXPLAINER DICTIONARY (COVERS EVERY STAT ON DDSN)
     ------------------------------------------------------------------------ */
  const STAT_CATALOG = [
    { match: /live elo|current elo|^elo$/i, title: 'Live ELO Rating', formula: 'ELO_new = ELO_old + K × (Actual − Expected) × MarginMultiplier', desc: 'Measures current team strength head-to-head. Every franchise starts at 1500 with 20% soft offseason mean reversion. K = 32 (40 in playoffs) and blowouts boost the rating swing up to 1.65x.' },
    { match: /peak elo/i, title: 'Career Peak ELO', formula: 'Max(Weekly ELO Rating across all seasons)', desc: 'The highest ELO power rating a franchise has ever achieved at any point in league history—capturing true peak dominance.' },
    { match: /power index|all-time power|idx/i, title: 'All-Time Power Index (0–100)', formula: '0.32×Win% + 0.22×PeakELO + 0.18×AllPlay% + 0.16×Titles + 0.12×AvgFinish', desc: 'Composite legacy score ranking franchises across league history by blending win rate, peak ELO, schedule-neutral All-Play %, championships, and playoff-first average finish.' },
    { match: /avg finish|final finish|^final$/i, title: 'Playoff-First Final Placement', formula: 'Mean(Official Postseason Bracket Finish across completed seasons)', desc: 'Ranks franchises by actual postseason bracket finish (Winners Bracket 1st–6th and Consolation/Toilet Bowl 7th–12th) rather than regular-season seed alone.' },
    { match: /reg seed|regular season/i, title: 'Regular Season Seed', formula: 'Rank by Regular Season Wins, Tiebreaker: Total Points For (PF)', desc: 'Seeding earned at the end of the regular season before playoff and consolation brackets begin.' },
    { match: /career record|w-l|record/i, title: 'Regular Season Record (W-L)', formula: 'Total Regular Season Wins − Losses (− Ties)', desc: 'Head-to-head regular season win-loss record accumulated across all tracked seasons.' },
    { match: /titles|alumni cup/i, title: 'Championships / Alumni Cups', formula: 'Count(Seasons finished 1st in Winners Bracket Final)', desc: 'Total league championships won. Completed seasons only—never awarded early during an active postseason.' },
    { match: /hot seat/i, title: 'GM Hot Seat Pressure (0–100)', formula: 'TitleDrought×14 + (PeakELO−ELO)×0.18 + LowEffPenalty + LoserTitles×18 − Titles×24 − BMFBonus', desc: 'Front-office job security meter: Untouchable (<22), Extension Earned (22–41), Safe (42–61), Warm Seat (62–79), Black Monday Watch (80+).' },
    { match: /all-play/i, title: 'All-Play Win Percentage', formula: 'Total Weekly Hypothetical Wins vs. Every Team ÷ Total Weekly Comparisons', desc: 'Measures true scoring strength independent of schedule luck by comparing your score against every single opponent in the league each week.' },
    { match: /luck/i, title: 'Schedule Luck Index', formula: 'Luck = Actual Wins − (AllPlay% × Total Regular Season Games)', desc: 'Positive numbers mean a favorable schedule (more wins than your scoring normally earns); negative numbers indicate tough opponent draws.' },
    { match: /lineup eff|efficiency/i, title: 'Lineup Efficiency (Max PF %)', formula: '(Actual Starting Lineup Points ÷ Optimal Possible Lineup Points) × 100', desc: 'Grades start/sit decision-making by dividing points actually started by the mathematically highest lineup available on the roster each week.' },
    { match: /bench left|bench star|blunder/i, title: 'Optimal Points Left on Bench', formula: 'Sum(Weekly Optimal Max PF − Actual Starter PF)', desc: 'Total fantasy points stranded on the bench due to start/sit decisions across the franchise’s tracked games.' },
    { match: /clutch/i, title: 'Playoff Clutch Gene Delta', formula: 'Career Playoff PPG − Career Regular Season PPG', desc: 'Positive (+4.0 or higher) earns the Playoff Riser tag; negative (−4.0 or worse) flags Regular Season Merchants whose scoring dips in December.' },
    { match: /floor|ceil|volat|±sd/i, title: 'Floor, Ceiling & Volatility (±SD)', formula: 'Standard Deviation (σ) of Weekly Team Scores; Min = Floor, Max = Ceiling', desc: 'Shows scoring consistency. Lower ±SD marks a steady metronome; higher ±SD marks a high-variance boom-or-bust roster.' },
    { match: /<5pt|50\+pt|heartbreak|blowout/i, title: 'Heartbreakers (<5 pts) & Blowouts (50+ pts)', formula: 'Count(Losses by < 5.0 pts) / Count(Wins by ≥ 50.0 pts)', desc: 'Tracks nail-biting losses decided by under five points alongside lopsided 50+ point mercy-rule demolitions.' },
    { match: /career ppg|avg ppg|ppg/i, title: 'Points Per Game (PPG)', formula: 'Total Points Scored ÷ Total Games Played', desc: 'Average weekly scoring output across all completed regular-season and postseason matchups.' },
    { match: /bmf|defense|reign/i, title: 'Lineal BMF Championship Belt', formula: 'Inaugural Season Week 1 High Scorer → Transfers on Any Head-to-Head Loss', desc: 'UFC-styled lineal belt active across regular season, playoffs, and consolation games. Carries over year-to-year; defending champion retains on an exact tie.' },
    { match: /spread/i, title: 'Vegas Point Spread', formula: '−RoundToHalf(BlendedProjDiff + 0.45×ELOEdge + 0.35×FormEdge + LiveMarginWeight)', desc: 'Projected margin of victory combining starter projections, last-3-week PPG, season PPG, live ELO ratings, and in-game scoring margins.' },
    { match: /moneyline|ml/i, title: 'Vegas Moneyline Odds', formula: 'NormalCDF(ExpectedMargin ÷ CombinedVolatility) converted to American Odds (+4.5% Vig)', desc: 'Implied American betting odds to win the matchup outright. Negative numbers indicate favorites; positive numbers indicate underdogs.' },
    { match: /over.*under|o\/u|total/i, title: 'Over / Under Combined Total', formula: 'RoundToHalf(Home Projected Points + Away Projected Points)', desc: 'Projected combined score of both teams in the matchup, used for Over/Under sportsbook wagers.' },
    { match: /kalshi|win prob/i, title: 'Kalshi Implied Win Probability (¢)', formula: 'Round(WinProbability × 100)¢ YES Share Price', desc: 'Prediction-market contract price (1¢ to 99¢) directly reflecting win percentage—for example, 64¢ equals a 64% chance to win.' },
    { match: /significance/i, title: 'Matchup Significance Index', formula: '(AvgELO−1400)×0.4 + Closeness×0.35 + Rivalry(42) + BMFBout(48) + PlayoffStakes(55)', desc: 'Ranks every matchup on the weekly card by stakes, combined power rating, rivalry history, and BMF Belt title implications to crown Matchup of the Week.' },
    { match: /capital|1sts|2nds|pick/i, title: 'Dynasty Draft Capital Index (0–100)', formula: 'Weighted 3-Year Pick Stash (1st=28, 2nd=14, 3rd=6, 4th=2) normalized to 100', desc: 'Quantifies a dynasty franchise’s future rookie draft ammunition across the next three seasons using Sleeper’s live traded picks ledger.' },
    { match: /starter age|age cliff|window/i, title: 'Average Starter Age & 3-Year Window', formula: 'Mean(Age of Active Starting Lineup); Flags RB ≥ 27, WR ≥ 30, TE ≥ 31, QB ≥ 35', desc: 'Evaluates roster longevity and projects a dynasty team’s 3-year trajectory (Ascending Powerhouse, Win-Now Contender, Closing Fast, or Rebuild).' },
    { match: /active \/ cap|ir|taxi|compliance/i, title: 'Roster Cutdown, IR & Taxi Audit', formula: 'Checks Active Roster ≤ Cap, IR players have valid injury tags, Taxi Exp < Max Years', desc: 'Pre-draft compliance scanner flagging teams over the roster limit, stashing healthy players on IR, or holding veterans aged out of Taxi Squad eligibility.' },
    { match: /value shift|redraft|pts since draft/i, title: 'Draft Value Shift & Class Redraft', formula: 'Value Shift = Original Pick # − Redraft Rank (sorted by Actual Points Since Draft)', desc: 'Grades past drafts with hindsight by re-ranking every pick by actual fantasy points scored since draft day.' },
    { match: /trade|fleece|net value|grade/i, title: 'Retroactive Trade Grade (A+ to F)', formula: 'Post-Trade Player Points + Exact Points of Players Drafted With Traded Picks', desc: 'Evaluates historical trades using real points scored after the deal—tracing the exact players selected with traded picks once drafted.' },
    { match: /24h adds|24h drops|faab/i, title: 'Live Sleeper Waiver Market & FAAB', formula: '24-Hour Global Sleeper Trending Feed Filtered Against Your League Rosters', desc: 'Tracks real-time add/drop momentum across Sleeper and historical Free Agent Acquisition Budget (FAAB) efficiency.' },
    { match: /rivalry|series|h2h/i, title: 'Head-to-Head & Arch-Rival Index', formula: 'Meetings×3 + PlayoffMeetings×12 + CloseGames(<10pts)×5 + ParityBonus', desc: 'Tracks lifetime head-to-head series records and scores rivalry intensity to identify each franchise’s #1 Arch-Rival.' },
    { match: /^(qb|rb|wr|te|k|def)$/i, title: 'Positional Dominance (PPG Delta)', formula: 'Franchise Position Avg PPG per Start − League Average Position PPG', desc: 'Measures how many points per start a team gains (+) or loses (−) at this position relative to the rest of the league.' },
    { match: /proj|pts|points|score|best|worst|high|low/i, title: 'Fantasy Scoring Metric', formula: 'Scored Directly From League Scoring Settings & Weekly Box Scores', desc: 'Points calculated using your Sleeper league’s exact PPR, yardage, and touchdown rules (or blended starter projections for upcoming matchups).' }
  ];

  function lookupStatInfo(labelText) {
    const clean = String(labelText || '').replace(/\?/g, '').trim();
    for (const item of STAT_CATALOG) {
      if (item.match.test(clean)) return item;
    }
    return {
      title: clean || 'DDSN League Stat',
      formula: 'Computed Live From Multi-Season Sleeper League Data',
      desc: 'This metric is calculated directly from your league’s verified matchups, rosters, brackets, and transaction history.'
    };
  }

  /* ------------------------------------------------------------------------
     3. TEAM MATCHER & NATIVE NAVIGATION / MODAL HELPERS
     ------------------------------------------------------------------------ */
  function findOwnerByText(text) {
    if (!_currentData || !text) return null;
    const raw = String(text).trim().toLowerCase();
    if (!raw || raw.length < 2) return null;

    const franchises = _currentData.franchises || [];
    // Exact match first (displayName, teamName, or @accountName)
    for (const f of franchises) {
      const names = [f.displayName, f.teamName, f.accountName, '@' + f.accountName]
        .filter(Boolean).map((n) => n.toLowerCase());
      if (names.includes(raw)) return f;
    }
    // Prefix match for truncated matrix headers (e.g. 7–14 char sliced names)
    if (raw.length >= 5) {
      for (const f of franchises) {
        const dn = (f.displayName || '').toLowerCase();
        const tn = (f.teamName || '').toLowerCase();
        if (dn.startsWith(raw) || tn.startsWith(raw)) return f;
      }
    }
    return null;
  }

  function findRowOwnerId(el) {
    if (!el || !_currentData) return null;
    // 1. Check direct ancestor or sibling inside same table row or card
    const row = el.closest('tr, .kpi-box, .matchup-card, .ddsn-card');
    if (row) {
      const tagged = row.querySelector('[data-inspect-team]');
      if (tagged) return tagged.getAttribute('data-inspect-team');
      if (row.hasAttribute('data-inspect-team')) return row.getAttribute('data-inspect-team');
      // Check first cell in a table row
      if (row.tagName === 'TR') {
        const cells = row.querySelectorAll('td');
        for (let i = 0; i < Math.min(3, cells.length); i++) {
          const match = findOwnerByText(cells[i].textContent.replace(/BMF|TRADED|REP/g, '').trim());
          if (match) return match.ownerId;
        }
      }
    }
    // 2. If currently viewing a Franchise Profile page, grab active dropdown value
    const frPicker = document.getElementById('fr-picker');
    if (frPicker && frPicker.value) return frPicker.value;
    return null;
  }

  function navigateToTeam(ownerId) {
    if (!ownerId) return;
    // Close any open modal or drawer first
    document.getElementById('ddsn-modal-backdrop')?.classList.add('hidden');
    document.getElementById('ddsn-drawer-backdrop')?.classList.add('hidden');
    // Dispatch through ui-views.js native [data-inspect-team] click handler
    const trigger = document.createElement('span');
    trigger.setAttribute('data-inspect-team', ownerId);
    trigger.style.display = 'none';
    document.body.appendChild(trigger);
    trigger.click();
    trigger.remove();
  }

  function openStatInspectorModal(statLabel, statValue, ownerId) {
    const info = lookupStatInfo(statLabel);
    const f = ownerId && _currentData?.franchiseMap?.[ownerId] ? _currentData.franchiseMap[ownerId] : null;

    const modalKicker = document.getElementById('modal-kicker');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('ddsn-modal-body');
    const backdrop = document.getElementById('ddsn-modal-backdrop');
    if (!backdrop || !modalBody) return;

    modalKicker.textContent = 'DDSN STAT INSPECTOR & FORMULA';
    modalTitle.textContent = info.title;
    modalBody.innerHTML = `
      <p style="margin:0 0 8px;font-size:14px;line-height:1.58;color:#1f2937;">${esc(info.desc)}</p>
      <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:var(--text-muted);letter-spacing:0.06em;">How It Is Calculated</div>
      <div class="ddsn-stat-modal-formula">${esc(info.formula)}</div>
      ${(statValue || f) ? `
        <div class="ddsn-stat-modal-context">
          <div>
            ${f ? `<div style="font-size:11px;font-weight:800;color:var(--text-muted);text-transform:uppercase;">${esc(f.displayName)} (@${esc(f.accountName)})</div>` : ''}
            ${statValue ? `<div style="font-family:var(--font-display);font-size:26px;font-weight:800;color:var(--text-main);line-height:1.1;">${esc(statValue)}</div>` : ''}
            ${f ? `<div style="font-size:12px;color:var(--text-secondary);">ELO ${Math.round(f.elo)} • Power Index ${f.powerIndex} • Record ${f.wins}-${f.losses} • Avg Finish #${f.avgPlacement}</div>` : ''}
          </div>
          ${f ? `<button id="btn-stat-goto-team" class="btn-ddsn-red" type="button">Go to ${esc(f.displayName)} Page &rarr;</button>` : ''}
        </div>` : ''}
    `;
    backdrop.classList.remove('hidden');

    const goBtn = document.getElementById('btn-stat-goto-team');
    if (goBtn && f) {
      goBtn.addEventListener('click', () => navigateToTeam(f.ownerId));
    }
  }

  /* ------------------------------------------------------------------------
     4. AUTOMATIC DOM ENHANCER (TAGS TEAM NAMES, STATS & BRACKET LABELS)
     ------------------------------------------------------------------------ */
  let _enhanceQueued = false;

  function scheduleEnhance() {
    if (_enhanceQueued || !_currentData) return;
    _enhanceQueued = true;
    global.requestAnimationFrame(() => {
      _enhanceQueued = false;
      enhanceDOM();
    });
  }

  function enhanceDOM() {
    if (!_currentData) return;
    const root = document.getElementById('ddsn-view-root');
    if (!root) return;

    // A. Upgrade Consolation Bracket placement labels visually on the Brackets tab
    const brSel = document.getElementById('br-season-sel');
    if (brSel) {
      const sObj = _currentData.seasons.find((s) => s.season === Number(brSel.value)) || _currentData.latestSeason;
      if (sObj && (sObj.lbLabels || sObj.wbLabels)) {
        const wb = sObj.winnersBracket || [];
        const lb = sObj.losersBracket || [];
        let wbIdx = 0, lbIdx = 0;
        root.querySelectorAll('.kpi-box .kpi-lbl').forEach((lbl) => {
          const txt = lbl.textContent || '';
          if (txt.startsWith('Winners •') && wb[wbIdx]) {
            const m = wb[wbIdx++];
            if (m.p && sObj.wbLabels[m.m]) lbl.textContent = `Winners • Round ${m.r} • ${sObj.wbLabels[m.m]}`;
          } else if (txt.startsWith('Consolation •') && lb[lbIdx]) {
            const m = lb[lbIdx++];
            if (m.p && sObj.lbLabels[m.m]) {
              lbl.textContent = `${sObj.isToiletBowl ? 'Toilet Bowl' : 'Consolation'} • Round ${m.r} • ${sObj.lbLabels[m.m]}`;
            }
          }
        });
      }
    }

    // B. Tag all table headers (<th>) & numeric/stat cells (<td>) as clickable stat explainers
    root.querySelectorAll('table.ddsn-table').forEach((table) => {
      const headers = [...table.querySelectorAll('thead th')].map((th) => {
        const txt = th.textContent.replace(/\?/g, '').trim();
        if (txt && !/^(#|team|franchise|player|account|slot|pos|nfl|origin|reason|path|season)$/i.test(txt)) {
          th.classList.add('ddsn-stat-hit');
          th.dataset.statLabel = txt;
          if (!th.title) th.title = `Click to see how ${txt} is calculated`;
        }
        return txt;
      });

      table.querySelectorAll('tbody tr').forEach((tr) => {
        const cells = [...tr.querySelectorAll('td')];
        cells.forEach((td, idx) => {
          const colLabel = headers[idx] || '';
          // Skip cells with action buttons or player inspection
          if (td.querySelector('button:not(.formula-badge), select, input') || tr.hasAttribute('data-inspect-player')) return;

          // Check if cell contains a franchise name -> make clickable to team page
          if (!td.querySelector('[data-inspect-team]') && !td.hasAttribute('data-inspect-team')) {
            const strong = td.querySelector('strong') || td;
            const cleanName = strong.textContent.replace(/BMF|TRADED|REP/g, '').trim();
            const matchedTeam = findOwnerByText(cleanName);
            if (matchedTeam && !/^\d/.test(cleanName)) {
              strong.setAttribute('data-inspect-team', matchedTeam.ownerId);
              strong.classList.add('ddsn-team-hit');
              strong.title = `View ${matchedTeam.displayName} Franchise Profile`;
              return;
            }
          }

          // Otherwise, if this column is a stat column, make the stat cell clickable
          if (colLabel && !/^(#|team|franchise|player|account|slot|pos|nfl|season|origin|reason|path|team name|how won)$/i.test(colLabel)) {
            td.classList.add('ddsn-stat-hit');
            td.dataset.statLabel = colLabel;
            if (!td.title) td.title = `Click to inspect ${colLabel} formula`;
          }
        });
      });
    });

    // C. Tag team names inside matchup cards, ticker cards, and standings snippets
    document.querySelectorAll('.matchup-team-line strong, .ticker-team-name').forEach((el) => {
      if (el.hasAttribute('data-inspect-team')) return;
      const m = findOwnerByText(el.textContent.trim());
      if (m) {
        el.setAttribute('data-inspect-team', m.ownerId);
        el.classList.add('ddsn-team-hit');
        el.title = `View ${m.displayName} Franchise Profile`;
      }
    });

    // D. Tag KPI boxes, Vegas strips & Article stat strips as clickable stat explainers
    root.querySelectorAll('.kpi-box').forEach((box) => {
      if (box.querySelector('button, select, input') || box.hasAttribute('data-inspect-player') || box.hasAttribute('data-inspect-team') || box.hasAttribute('data-go')) return;
      const lbl = box.querySelector('.kpi-lbl');
      const val = box.querySelector('.kpi-val');
      if (lbl && val) {
        box.classList.add('ddsn-stat-hit');
        box.dataset.statLabel = lbl.textContent.replace(/\?/g, '').trim();
        box.dataset.statVal = val.textContent.trim();
        if (!box.title) box.title = `Click to see how ${box.dataset.statLabel} is calculated`;
      }
    });

    root.querySelectorAll('.vegas-strip > div, .article-stat-strip > div').forEach((box) => {
      const lbl = box.querySelector('.vegas-lbl, .stat-callout-lbl');
      const val = box.querySelector('.vegas-val, .stat-callout-val');
      if (lbl && val) {
        box.classList.add('ddsn-stat-hit');
        box.dataset.statLabel = lbl.textContent.trim();
        box.dataset.statVal = val.textContent.trim();
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. DELEGATED CLICK HANDLER FOR STATS & ENHANCED TEAM LINKS
     ------------------------------------------------------------------------ */
  function bindAddendumClicks() {
    document.addEventListener('click', (e) => {
      if (!_currentData) return;

      // Never hijack interactive controls, formula buttons, players, trophies, or articles
      if (e.target.closest('button, a, select, input, textarea, [data-formula], [data-inspect-player], [data-inspect-trophy], [data-inspect-team], [data-open-article]')) {
        return;
      }

      const statEl = e.target.closest('.ddsn-stat-hit');
      if (statEl) {
        e.stopPropagation();
        const label = statEl.dataset.statLabel || 'League Stat';
        const val = statEl.dataset.statVal || (statEl.tagName === 'TD' ? statEl.textContent.trim() : '');
        const ownerId = statEl.tagName === 'TH' ? null : findRowOwnerId(statEl);
        openStatInspectorModal(label, val, ownerId);
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. BOOT OBSERVERS ONCE DOM IS READY
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    injectStyles();
    bindAddendumClicks();

    const targets = [
      document.getElementById('ddsn-view-root'),
      document.getElementById('ticker-track')
    ].filter(Boolean);

    const observer = new MutationObserver(() => scheduleEnhance());
    targets.forEach((node) => observer.observe(node, { childList: true, subtree: true }));
    setTimeout(scheduleEnhance, 350);
  });
})(window);
