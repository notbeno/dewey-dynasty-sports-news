/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — 60-TEMPLATE EDITORIAL & RECAP ENGINE
   Powers Top 5 Home Stories, Refreshable 10-Article Newsroom, Matchup
   Significance Columns, and the Weekly SportsCenter Tuesday Recap Show.
   ========================================================================== */

(function (global) {
  'use strict';

  const WRITERS = [
    'Marcus Vance • DDSN Senior Insider',
    'Elena Rostova • DDSN Analytics Desk',
    'Devon Mercer • DDSN Primetime Columnist',
    'Kira Sterling • DDSN Dynasty Bureau',
    'Trey Holloway • DDSN Fight & Rivalry Desk',
    'DDSN League Wire • Satire & Rumor Desk'
  ];

  function pickWriter(seedIdx) {
    return WRITERS[Math.abs(seedIdx) % WRITERS.length];
  }

  function tn(f) {
    // Articles & headlines always use current team names per DDSN editorial policy
    return (f && (f.teamName || f.displayName || f.accountName)) || 'Unnamed Franchise';
  }

  function f1(n) {
    return (Number(n) || 0).toFixed(1);
  }

  function f2(n) {
    return (Number(n) || 0).toFixed(2);
  }

  function trophyLabel(alumniActive) {
    return alumniActive ? 'The Alumni Cup' : 'the League Championship';
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function findStrongWeakPos(f) {
    const entries = Object.entries(f.posDom || {}).filter(([p]) => ['QB', 'RB', 'WR', 'TE'].includes(p));
    entries.sort((a, b) => b[1] - a[1]);
    return {
      strong: entries[0] ? entries[0][0] : 'WR',
      strongVal: entries[0] ? entries[0][1] : 0,
      weak: entries[entries.length - 1] ? entries[entries.length - 1][0] : 'RB',
      weakVal: entries[entries.length - 1] ? entries[entries.length - 1][1] : 0
    };
  }

  /* ------------------------------------------------------------------------
     CONTEXT BUILDER (EXTRACTS REAL LEAGUE STORYLINES WITH SAFE FALLBACKS)
     ------------------------------------------------------------------------ */
  function buildStoryContext(data, alumniActive) {
    const F = data.franchises || [];
    const byId = data.franchiseMap || {};
    const eloSorted = data.standingsCurrentElo || F;
    const allTimeSorted = data.standingsAllTime || F;
    const matchups = (data.currentMatchups || []).filter((m) => !m.isBye && byId[m.homeOwnerId] && byId[m.awayOwnerId]);

    const marquee = matchups[0] || null;
    const rivalryMatch = matchups.find((m) => m.isRivalry) || marquee;
    const bmfMatch = matchups.find((m) => m.isBmfBout) || null;
    const bmfHolder = byId[data.bmf?.holderId] || eloSorted[0];
    const bmfChallenger = bmfMatch
      ? byId[bmfMatch.homeOwnerId === bmfHolder?.ownerId ? bmfMatch.awayOwnerId : bmfMatch.homeOwnerId]
      : eloSorted[1];

    const topTeam = eloSorted[0] || F[0];
    const secondTeam = eloSorted[1] || F[1] || topTeam;
    const bottomTeam = eloSorted[eloSorted.length - 1] || F[F.length - 1] || topTeam;
    const hotSeatTeam = [...F].sort((a, b) => b.hotSeatScore - a.hotSeatScore)[0] || bottomTeam;
    const fraudTeam = [...F].sort((a, b) => b.luckIndex - a.luckIndex)[0] || topTeam;
    const sleeperTeam = [...F].sort((a, b) => a.luckIndex - b.luckIndex)[0] || secondTeam;
    const benchBlunderTeam = [...F].sort((a, b) => b.careerBenchLeft - a.careerBenchLeft)[0] || bottomTeam;
    const clutchRiser = [...F].sort((a, b) => b.clutchDelta - a.clutchDelta)[0] || topTeam;
    const regMerchant = [...F].sort((a, b) => a.clutchDelta - b.clutchDelta)[0] || secondTeam;
    const volatileTeam = [...F].sort((a, b) => b.volatility - a.volatility)[0] || topTeam;
    const steadyTeam = [...F].sort((a, b) => a.volatility - b.volatility)[0] || secondTeam;
    const tradeShark = [...F].sort((a, b) => b.tradeCount - a.tradeCount)[0] || topTeam;
    const stingyGm = [...F].sort((a, b) => a.tradeCount - b.tradeCount)[0] || bottomTeam;
    const youthKing = [...F].sort((a, b) => (a.avgStarterAge || 26) - (b.avgStarterAge || 26))[0] || topTeam;
    const oldestTeam = [...F].sort((a, b) => (b.avgStarterAge || 26) - (a.avgStarterAge || 26))[0] || topTeam;
    const pickBaron = [...F].sort((a, b) => b.futurePickScore - a.futurePickScore)[0] || bottomTeam;
    const hotStreakTeam = [...F].sort((a, b) => b.currentStreak - a.currentStreak)[0] || topTeam;
    const coldStreakTeam = [...F].sort((a, b) => a.currentStreak - b.currentStreak)[0] || bottomTeam;
    const draftOrder = data.getDraftOrder ? data.getDraftOrder(data.season, alumniActive) : [];
    const lastRecap = (data.weeklyRecaps || [])[data.weeklyRecaps.length - 1] || null;
    const prevRecap = (data.weeklyRecaps || [])[Math.max(0, (data.weeklyRecaps || []).length - 2)] || lastRecap;
    const latestTrade = (data.gradedTrades || [])[0] || null;
    const topFreeAgent = (data.waiverRadar?.freeAgentTargets || [])[0] || null;
    const topPanicDrop = (data.waiverRadar?.panicDrops || [])[0] || null;

    return {
      data,
      alumniActive,
      cup: trophyLabel(alumniActive),
      F,
      byId,
      eloSorted,
      allTimeSorted,
      matchups,
      marquee,
      rivalryMatch,
      bmfMatch,
      bmfHolder,
      bmfChallenger,
      topTeam,
      secondTeam,
      bottomTeam,
      hotSeatTeam,
      fraudTeam,
      sleeperTeam,
      benchBlunderTeam,
      clutchRiser,
      regMerchant,
      volatileTeam,
      steadyTeam,
      tradeShark,
      stingyGm,
      youthKing,
      oldestTeam,
      pickBaron,
      hotStreakTeam,
      coldStreakTeam,
      draftOrder,
      lastRecap,
      prevRecap,
      latestTrade,
      topFreeAgent,
      topPanicDrop
    };
  }

  function makeArticle(id, cfg) {
    return {
      id,
      templateId: id,
      mode: cfg.mode || 'in_season', // 'in_season' | 'offseason' | 'both'
      category: cfg.category || 'FEATURE',
      badgeClass: cfg.badgeClass || 'badge-red',
      priority: cfg.priority || 50,
      headline: cfg.headline,
      subhead: cfg.subhead,
      writer: cfg.writer || pickWriter(cfg.priority || 1),
      timestamp: cfg.timestamp || 'DDSN Broadcast Desk',
      pullQuote: cfg.pullQuote || '',
      stats: cfg.stats || [],
      paragraphs: cfg.paragraphs || [],
      relatedOwners: cfg.relatedOwners || [],
      matchupId: cfg.matchupId || null,
      isBmf: Boolean(cfg.isBmf),
      isRivalry: Boolean(cfg.isRivalry)
    };
  }

  /* ------------------------------------------------------------------------
     THE 60 ARTICLE TEMPLATES
       - #1  to #20: Core In-Season ESPN Broadcast Templates
       - #21 to #26: BMF Belt & Championship Drama (6)
       - #27 to #34: Matchups, Lineups & Player Spotlights (8)
       - #35 to #42: Analytics, ELO & Playoff Race (8)
       - #43 to #50: Front Office, Trades & Satire Wire (8)
       - #51 to #60: Dynasty Offseason Central Templates (10)
     ------------------------------------------------------------------------ */
  const TEMPLATES = [
    // 1. Marquee Matchup of the Week
    (c) => {
      const m = c.marquee;
      if (!m) return null;
      const h = c.byId[m.homeOwnerId], a = c.byId[m.awayOwnerId];
      const h2h = h.h2h[a.ownerId] || { wins: 0, losses: 0, playoffMeetings: 0 };
      const fav = m.homeProj >= m.awayProj ? h : a;
      const spread = Math.abs(m.homeProj - m.awayProj);
      return makeArticle('marquee_clash', {
        category: m.bracketLabel || 'MATCHUP OF THE WEEK',
        badgeClass: 'badge-solid-red',
        priority: 100,
        isRivalry: m.isRivalry,
        isBmf: m.isBmfBout,
        matchupId: m.matchupId,
        relatedOwners: [h.ownerId, a.ownerId],
        headline: `PRIMETIME SHOWDOWN: ${tn(h)} and ${tn(a)} Collide With ${c.data.inPlayoffs ? 'Season-Defining' : 'Massive'} Week ${m.week} Stakes`,
        subhead: `${m.isBmfBout ? 'The BMF Belt is on the line. ' : ''}${m.isRivalry ? 'Arch-rivals renew hostilities. ' : ''}Projections lean toward ${tn(fav)} by ${f1(spread)} points in the league’s highest-leverage slate.`,
        pullQuote: `"You don’t get style points in Week ${m.week}—whoever survives ${tn(h)} vs. ${tn(a)} controls the narrative for the rest of ${c.data.season}."`,
        stats: [
          { lbl: tn(h), val: `${f1(m.homeProj)} Proj` },
          { lbl: tn(a), val: `${f1(m.awayProj)} Proj` },
          { lbl: 'All-Time Series', val: `${h2h.wins}-${h2h.losses}` },
          { lbl: 'Significance', val: `${Math.round(m.significanceScore)} IDX` }
        ],
        paragraphs: [
          `Circle this one in red ink across ${c.data.leagueName}. When ${tn(h)} (${f1(h.elo)} ELO) squares off against ${tn(a)} (${f1(a.elo)} ELO) in Week ${m.week}, there is nowhere left to hide on the schedule. ${m.bracketLabel} pressure strips away every regular-season excuse, and the DDSN projection model currently gives ${tn(fav)} a razor-thin ${f1(spread)}-point edge.`,
          `Recent form makes this clash even more volatile. ${tn(h)} enters averaging ${f1(h.last3Ppg)} PPG over their last three outings compared to ${f1(a.last3Ppg)} PPG for ${tn(a)}. Historically, ${tn(h)} holds a ${h2h.wins}-${h2h.losses} all-time edge in this head-to-head series${h2h.playoffMeetings ? `, including ${h2h.playoffMeetings} postseason clash(es)` : ''}.`,
          `${m.isBmfBout ? `Adding pure adrenaline to the broadcast, ${tn(c.bmfHolder)} is putting the lineal BMF Belt on the line—meaning the winner doesn’t just walk away with the scoreboard; they walk out wearing league silver.` : `Even without a belt on the table, the ELO swing alone could reshape the top tier of the league table before Tuesday morning waivers clear.`} Expect every flex decision to be second-guessed in group chat by Sunday night.`
        ]
      });
    },

    // 2. Arch-Rivalry Blood Feud
    (c) => {
      const m = c.rivalryMatch;
      if (!m) return null;
      const h = c.byId[m.homeOwnerId], a = c.byId[m.awayOwnerId];
      const h2h = h.h2h[a.ownerId] || { wins: 0, losses: 0, closeGames: 0 };
      return makeArticle('arch_rivalry_feud', {
        category: 'RIVALRY WEEK',
        badgeClass: 'badge-rivalry',
        priority: m.isRivalry ? 96 : 64,
        isRivalry: true,
        matchupId: m.matchupId,
        relatedOwners: [h.ownerId, a.ownerId],
        headline: `BLOOD FEUD RENEWED: Why ${tn(h)} vs. ${tn(a)} Is the Most Personal Game on the Week ${m.week} Card`,
        subhead: `${h2h.wins + h2h.losses} career meetings, ${h2h.closeGames} nail-biters decided by single digits, and zero love lost between two familiar foes.`,
        pullQuote: `"Throw the standings out the window—when ${tn(h)} sees ${tn(a)} on the schedule, it stops being math and starts being personal."`,
        stats: [
          { lbl: 'Career H2H', val: `${h2h.wins}-${h2h.losses}` },
          { lbl: 'Close Games', val: `${h2h.closeGames}` },
          { lbl: `${tn(h)} ELO`, val: `${Math.round(h.elo)}` },
          { lbl: `${tn(a)} ELO`, val: `${Math.round(a.elo)}` }
        ],
        paragraphs: [
          `Every league has one matchup that turns the group chat radioactive by Thursday kickoff, and in ${c.data.leagueName}, ${tn(h)} vs. ${tn(a)} carries that torch. Across ${h2h.wins + h2h.losses} career meetings, these two rosters have turned routine Sundays into war zones, producing ${h2h.closeGames} finishes decided by fewer than 10 points.`,
          `${tn(h)} enters with ${h.titles} career title(s) and a ${f1(h.avgPpg)} career PPG baseline, while ${tn(a)} counters with a ${f1(a.avgPpg)} PPG track record and ${a.upsetWins} career upset victories. Neither manager can afford to hand the other bragging rights that will echo all offseason.`,
          `Keep an eye on lineup discipline: ${tn(h)} posts a ${f1(h.efficiencyPct)}% career lineup efficiency compared to ${f1(a.efficiencyPct)}% for ${tn(a)}. In a rivalry this tight, one bad flex start will live in infamy.`
        ]
      });
    },

    // 3. Playoff Bracket State of the Race
    (c) => {
      const top = c.topTeam, sec = c.secondTeam;
      return makeArticle('playoff_bracket_pulse', {
        category: c.data.inPlayoffs ? 'PLAYOFF CENTRAL' : 'POSTSEASON RACE',
        badgeClass: 'badge-red',
        priority: c.data.inPlayoffs ? 94 : 78,
        relatedOwners: [top.ownerId, sec.ownerId],
        headline: c.data.inPlayoffs
          ? `SURVIVE AND ADVANCE: Inside the Week ${c.data.currentWeek} Bracket Race for ${c.cup}`
          : `THE ROAD TO ${c.cup.toUpperCase()}: Who Actually Has Championship DNA Entering Week ${c.data.currentWeek}?`,
        subhead: `${tn(top)} sets the pace at ${Math.round(top.elo)} ELO, while ${tn(sec)} lurks right behind with the firepower to flip the bracket.`,
        pullQuote: `"Regular-season trophies look nice on a shelf, but ${c.cup} is won by surviving December variance."`,
        stats: [
          { lbl: '#1 Power ELO', val: `${Math.round(top.elo)}` },
          { lbl: '#2 Challenger', val: `${Math.round(sec.elo)}` },
          { lbl: 'Playoff Field', val: `${c.data.playoffTeams} Teams` },
          { lbl: 'Active Week', val: `WK ${c.data.currentWeek}` }
        ],
        paragraphs: [
          `At this stage of the ${c.data.season} campaign, separating genuine title contenders from loud pretenders comes down to two numbers: recent scoring velocity and lineup floor. ${tn(top)} currently sits atop the live DDSN ELO rankings at ${Math.round(top.elo)}, backed by a ${f1(top.last3Ppg)} PPG surge over the last three weeks.`,
          `Do not hand over ${c.cup} yet, though. ${tn(sec)} (${Math.round(sec.elo)} ELO) brings a career ${f1(sec.playoffPpg)} playoff PPG mark into the stretch run and owns the roster ceiling to blow the doors off any opponent on a given Sunday.`,
          `${c.alumniActive ? `Meanwhile, down in the consolation bracket, Alumni 1.01 rules ensure there are zero meaningless games—winning the 7th/8th bracket still awards the coveted 1.01 pick, while losing out risks the League Loser hardware.` : `Every remaining matchup now carries direct seeding and bracket survival consequences, and DDSN’s Monte Carlo futures market is shifting by the hour.`}`
        ]
      });
    },

    // 4. Alumni 1.01 Consolation Watch
    (c) => {
      const topPick = c.draftOrder[0];
      const loserSlot = c.draftOrder.find((d) => d.finalRank === c.data.teamCount) || c.draftOrder[c.draftOrder.length - 1];
      if (!topPick) return null;
      return makeArticle('alumni_101_watch', {
        category: c.alumniActive ? 'ALUMNI 1.01 WATCH' : 'DRAFT ORDER WATCH',
        badgeClass: 'badge-gold',
        priority: c.alumniActive ? 88 : 58,
        relatedOwners: [topPick.originalOwnerId],
        headline: c.alumniActive
          ? `THE BATTLE FOR 1.01: Why Winning the Consolation Bracket Beats Tanking in ${c.data.leagueName}`
          : `LOTTERY TRACKER: ${topPick.teamName} Currently Holds Pole Position for the 1.01 Pick`,
        subhead: `${c.alumniActive ? 'Under Alumni rules, 7th place wins 1.01 while 12th gets stuck with 1.06 and the League Loser trophy.' : `Projected order places ${topPick.teamName} on the clock first in next spring’s draft.`}`,
        pullQuote: `"Tanking to the basement doesn’t save you under Alumni rules—it just hands you the 1.06 and a cracked iron helmet."`,
        stats: [
          { lbl: 'Proj. 1.01', val: topPick.teamName.slice(0, 14) },
          { lbl: 'Rule Mode', val: c.alumniActive ? 'Alumni Linear' : 'Standard' },
          { lbl: '1.01 Path', val: c.alumniActive ? 'Win 7th/8th' : 'Last Place' },
          { lbl: 'Season', val: `${c.data.season}` }
        ],
        paragraphs: [
          `While the top seeds chase ${c.cup}, a brutal secondary war is raging for the franchise-altering 1.01 rookie selection. Right now, ${topPick.teamName} sits in pole position (${topPick.reason}), a spot that could reshape the balance of power for the next half-decade.`,
          `${c.alumniActive ? `Because Alumni 1.01 rules reward consolation winners—granting 1.01/1.02 to the 7th/8th game, 1.03/1.04 to 9th/10th, and 1.05/1.06 to 11th/12th—managers outside the winners bracket still have to set sharp lineups every single week.` : `Without consolation incentives, every late-season upset swings projected draft capital dramatically, forcing rebuilding GMs to weigh pride against long-term pick positioning.`}`,
          `${loserSlot ? `At the very bottom of the table, ${loserSlot.teamName} is staring directly at the League Loser label unless they find a late-season miracle.` : ''}`
        ]
      });
    },

    // 5. Previous Week Fallout & Overreactions
    (c) => {
      const r = c.prevRecap || c.lastRecap;
      if (!r || !r.highScorer) return null;
      const hi = c.byId[r.highScorer.ownerId];
      const lo = c.byId[r.lowScorer?.ownerId] || c.bottomTeam;
      return makeArticle('last_week_fallout', {
        category: 'OVERREACTION MONDAY',
        badgeClass: 'badge-blue',
        priority: 82,
        relatedOwners: [hi?.ownerId, lo?.ownerId].filter(Boolean),
        headline: `WEEK ${r.week} FALLOUT: ${tn(hi)} Drops a ${f1(r.highScorer.pts)}-Point Statement While ${tn(lo)} Searches for Answers`,
        subhead: `Separating real contender breakouts from one-week mirages after Week ${r.week} reshaped the ELO leaderboard.`,
        pullQuote: `"A ${f1(r.highScorer.pts)}-point explosion doesn’t happen by accident—the rest of the league just got put on notice."`,
        stats: [
          { lbl: 'Week High', val: `${f1(r.highScorer.pts)} pts` },
          { lbl: 'Week Low', val: `${f1(r.lowScorer?.pts || 0)} pts` },
          { lbl: 'Week MVP', val: r.weekMvp ? r.weekMvp.name : 'N/A' },
          { lbl: 'MVP Score', val: r.weekMvp ? `${f1(r.weekMvp.pts)} pts` : '—' }
        ],
        paragraphs: [
          `If anyone doubted ${tn(hi)}’s ceiling before Week ${r.week}, they have plenty of crow to eat now. Posting a league-best ${f1(r.highScorer.pts)} points sent shockwaves through the power rankings and proved this roster can break slates open in a hurry.`,
          `On the opposite end of the emotional spectrum, ${tn(lo)} limped to a weekly low of ${f1(r.lowScorer?.pts || 0)} points. One cold Sunday does not automatically bury a season, but when your starters vanish simultaneously, trade phones start ringing.`,
          `${r.weekMvp ? `Individual Week ${r.week} MVP honors belonged to ${r.weekMvp.name} (${r.weekMvp.pos}), who erupted for ${f1(r.weekMvp.pts)} points—the exact kind of single-handed takeover that flips playoff brackets.` : ''}`
        ]
      });
    },

    // 6. Positional-Need Insider Trade Rumor
    (c) => {
      const buyer = c.topTeam;
      const seller = c.bottomTeam.ownerId !== buyer.ownerId ? c.bottomTeam : c.secondTeam;
      const bPos = findStrongWeakPos(buyer);
      const sPos = findStrongWeakPos(seller);
      return makeArticle('insider_trade_rumor', {
        category: 'INSIDER RUMOR',
        badgeClass: 'badge-dark',
        priority: 79,
        relatedOwners: [buyer.ownerId, seller.ownerId],
        headline: `[INSIDER RUMOR] League Sources Link ${tn(buyer)} to ${tn(seller)} in Potential ${bPos.weak} Upgrade Blockbuster`,
        subhead: `Positional analytics scream for a deal: ${tn(buyer)} ranks below league average at ${bPos.weak} (${bPos.weakVal >= 0 ? '+' : ''}${f1(bPos.weakVal)}), while ${tn(seller)} holds surplus value at ${sPos.strong}.`,
        pullQuote: `"Contenders don’t win titles by hoarding their biggest weakness—${tn(buyer)} is one bold phone call away from locking this league down."`,
        stats: [
          { lbl: `${tn(buyer)} Need`, val: bPos.weak },
          { lbl: `${tn(buyer)} Surplus`, val: bPos.strong },
          { lbl: `${tn(seller)} Surplus`, val: sPos.strong },
          { lbl: 'Trade Count', val: `${buyer.tradeCount + seller.tradeCount} Combined` }
        ],
        paragraphs: [
          `Front-office chatter around ${c.data.leagueName} is heating up, and the numbers point squarely toward an obvious match between ${tn(buyer)} and ${tn(seller)}. DDSN’s Positional Dominance data shows ${tn(buyer)} thriving at ${bPos.strong} (${bPos.strongVal >= 0 ? '+' : ''}${f1(bPos.strongVal)} vs. league avg) while bleeding points at ${bPos.weak} (${bPos.weakVal >= 0 ? '+' : ''}${f1(bPos.weakVal)}).`,
          `Meanwhile, ${tn(seller)} sits in the prime position to sell veterans or reshape their build, boasting a ${sPos.strong} group performing at ${sPos.strongVal >= 0 ? '+' : ''}${f1(sPos.strongVal)} relative to the league. Swapping surplus ${bPos.strong} depth or future draft picks for immediate ${bPos.weak} firepower checks every logical box.`,
          `Whether either GM blinks before the deadline—or before next spring’s draft board opens—remains the million-dollar question. But if ${tn(buyer)} stands pat and loses in December because of a 6-point ${bPos.weak} dud, remember where you read this first.`
        ]
      });
    },

    // 7. Vegas & Kalshi Market Movers
    (c) => {
      const m = c.marquee;
      if (!m) return null;
      const h = c.byId[m.homeOwnerId], a = c.byId[m.awayOwnerId];
      return makeArticle('vegas_kalshi_movers', {
        category: 'BETTING & ODDS',
        badgeClass: 'badge-green',
        priority: 74,
        matchupId: m.matchupId,
        relatedOwners: [h.ownerId, a.ownerId],
        headline: `SHARP MONEY REPORT: Where Vegas Spreads and Kalshi Win Shares Are Moving Ahead of Week ${m.week}`,
        subhead: `Live ELO, 3-week scoring trends, and starter projections have tightened the odds across the board—especially in ${tn(h)} vs. ${tn(a)}.`,
        pullQuote: `"Public bettors chase season-long records; sharp money follows last-3-week PPG and positional mismatches."`,
        stats: [
          { lbl: 'Top ELO Team', val: tn(c.topTeam).slice(0, 14) },
          { lbl: 'Marquee Total', val: `${f1(m.homeProj + m.awayProj)} O/U` },
          { lbl: 'Proj. Spread', val: `${f1(Math.abs(m.homeProj - m.awayProj))} pts` },
          { lbl: 'Market Status', val: 'OPEN' }
        ],
        paragraphs: [
          `The DDSN Sportsbook desk has officially posted Week ${m.week} spreads, moneylines, and Kalshi-style implied probability curves—and the market is far less polite than the standings. Several teams with glossy records are opening as narrow underdogs once recent 3-week scoring averages and starter projections are priced in.`,
          `In the headline bout, ${tn(h)} (${f1(m.homeProj)} proj.) and ${tn(a)} (${f1(m.awayProj)} proj.) carry an over/under north of ${f1(m.homeProj + m.awayProj)} combined points. Both offenses have flashed nuclear upside all year, making the Over one of the most popular virtual bankroll plays on the board.`,
          `Over in the Futures pit, ${tn(c.topTeam)} remains the clear betting favorite for ${c.cup}, though any upset this week will send Kalshi shares tumbling faster than a Monday night stat correction.`
        ]
      });
    },

    // 8. ELO Power Rankings Shakeup
    (c) => {
      const t1 = c.eloSorted[0], t2 = c.eloSorted[1], t3 = c.eloSorted[2];
      if (!t1 || !t2) return null;
      return makeArticle('elo_power_shakeup', {
        category: 'POWER RANKINGS',
        badgeClass: 'badge-red',
        priority: 77,
        relatedOwners: [t1.ownerId, t2.ownerId],
        headline: `DDSN POWER RANKINGS: ${tn(t1)} Clings to No. 1 ELO as ${tn(t2)} Closes the Gap`,
        subhead: `Current ELO tells the truth about who is dangerous today—even when it clashes with the all-time dynasty hierarchy.`,
        pullQuote: `"All-time resumes get you into the museum; current ELO tells you who is winning Sunday."`,
        stats: [
          { lbl: '#1 Current ELO', val: `${Math.round(t1.elo)}` },
          { lbl: '#2 Current ELO', val: `${Math.round(t2.elo)}` },
          { lbl: '#3 Current ELO', val: t3 ? `${Math.round(t3.elo)}` : '—' },
          { lbl: 'Weeks at #1', val: `${t1.weeksAtOne}` }
        ],
        paragraphs: [
          `There is no hiding from the DDSN ELO algorithm. Right now, ${tn(t1)} owns the league’s #1 current power rating at ${Math.round(t1.elo)}—having spent ${t1.weeksAtOne} total week(s) atop the hill across league history.`,
          `Right behind them sits ${tn(t2)} at ${Math.round(t2.elo)} ELO, just ${f1(t1.elo - t2.elo)} rating points off the pace. ${t3 ? `Rounding out the podium is ${tn(t3)} (${Math.round(t3.elo)}), giving the top tier three legitimate juggernauts capable of running the table.` : ''}`,
          `Compare that to the All-Time Composite Power Index—led by ${tn(c.allTimeSorted[0])} (${f1(c.allTimeSorted[0]?.powerIndex)})—and you can see the generational tug-of-war happening in real time across ${c.data.leagueName}.`
        ]
      });
    },

    // 9. League MVP Race Spotlight
    (c) => {
      const mvpAward = (c.data.seasonAwards || []).find((a) => a.season === c.data.season && a.awardId === 'mvp');
      const owner = mvpAward ? c.byId[mvpAward.ownerId] : c.topTeam;
      return makeArticle('mvp_race_watch', {
        category: 'AWARDS WATCH',
        badgeClass: 'badge-gold',
        priority: 75,
        relatedOwners: owner ? [owner.ownerId] : [],
        headline: `MVP RACE CHECK-IN: ${mvpAward?.playerName || 'The League’s Top Star'} Is Carrying ${tn(owner)} Toward Hardware`,
        subhead: `${mvpAward?.statText || 'Elite weekly scoring production has turned the MVP debate into a runaway showcase.'}`,
        pullQuote: `"Great rosters win regular-season weeks; true MVPs break fantasy math on demand."`,
        stats: [
          { lbl: 'Frontrunner', val: (mvpAward?.playerName || 'TBD').slice(0, 15) },
          { lbl: 'Franchise', val: tn(owner).slice(0, 14) },
          { lbl: 'Team ELO', val: `${Math.round(owner?.elo || 1500)}` },
          { lbl: 'Season', val: `${c.data.season}` }
        ],
        paragraphs: [
          `Every championship run needs an unfair cheat code, and in ${c.data.season}, ${mvpAward?.playerName || 'the top scorer on the board'} has played that role to perfection for ${tn(owner)}. ${mvpAward?.statText || ''}.`,
          `What separates an MVP campaign from a loud hot streak is weekly reliability. When ${tn(owner)} needed bailout points in tight fourth quarters, their cornerstone superstar kept delivering 20+ point cushions while opposing managers watched helplessly on RedZone.`,
          `With OPOY and Rookie of the Year battles equally tight down the stretch, every remaining snap carries direct Trophy Hall engraving consequences.`
        ]
      });
    },

    // 10. All-Time Dynasty Debate
    (c) => {
      const goat = c.allTimeSorted[0], runner = c.allTimeSorted[1];
      if (!goat || !runner) return null;
      return makeArticle('dynasty_goat_debate', {
        category: 'LEGACY DEBATE',
        badgeClass: 'badge-silver',
        priority: 66,
        relatedOwners: [goat.ownerId, runner.ownerId],
        headline: `THE MOUNT RUSHMORE DEBATE: Is ${tn(goat)} Untouchable as the Greatest Franchise in League History?`,
        subhead: `Power Index says ${tn(goat)} (${f1(goat.powerIndex)}) leads the way, but ${tn(runner)} (${f1(runner.powerIndex)}) is building a serious counter-argument.`,
        pullQuote: `"Titles are the currency of immortality—and right now ${tn(goat)} owns the bank."`,
        stats: [
          { lbl: '#1 All-Time', val: `${f1(goat.powerIndex)} IDX` },
          { lbl: 'Career Record', val: `${goat.wins}-${goat.losses}` },
          { lbl: 'Titles Won', val: `${goat.titles}` },
          { lbl: 'Avg Finish', val: `${f1(goat.avgPlacement)}` }
        ],
        paragraphs: [
          `Step inside the DDSN Trophy Hall and one franchise banner keeps dominating the spotlight: ${tn(goat)}. With a career ${goat.wins}-${goat.losses} record, ${goat.titles} championship(s), a peak ELO of ${Math.round(goat.peakElo)}, and an average postseason finish of ${f1(goat.avgPlacement)}, they sit #1 on the All-Time Power Index.`,
          `Yet dynasties rarely go unchallenged for long. ${tn(runner)} sits right behind at ${f1(runner.powerIndex)} with a ${runner.wins}-${runner.losses} career mark and ${f1(runner.avgPpg)} career PPG. One more deep December run flips this entire historical debate on its head.`,
          `Every Hall of Fame bust, Pro-Bowl selection, and BMF Belt defense adds weight to the resume—making every single season in ${c.data.leagueName} permanent history.`
        ]
      });
    },

    // 11. Hot Streak Heater Watch
    (c) => {
      const f = c.hotStreakTeam;
      return makeArticle('heater_watch', {
        category: 'MOMENTUM',
        badgeClass: 'badge-green',
        priority: 68,
        relatedOwners: [f.ownerId],
        headline: `RED HOT: Nobody Wants to See ${tn(f)} Right Now Amid a ${Math.max(1, f.currentStreak)}-Game Surge`,
        subhead: `Averaging ${f1(f.last3Ppg)} PPG over their last three matchups, ${tn(f)} is peaking at the exact right time.`,
        pullQuote: `"Momentum in fantasy football is fake—until a team drops ${f1(f.last3Ppg)} PPG three weeks in a row and steamrolls the bracket."`,
        stats: [
          { lbl: 'Active Streak', val: `W${Math.max(1, f.currentStreak)}` },
          { lbl: 'Last 3 PPG', val: `${f1(f.last3Ppg)}` },
          { lbl: 'Career Best Run', val: `W${f.longestWinStreak}` },
          { lbl: 'Live ELO', val: `${Math.round(f.elo)}` }
        ],
        paragraphs: [
          `Sometimes a roster simply catches fire and refuses to cool off. ${tn(f)} has rattled off ${Math.max(1, f.currentStreak)} straight victory/victories while averaging a blistering ${f1(f.last3Ppg)} PPG over the last three weeks—well above their ${f1(f.avgPpg)} career baseline.`,
          `Their exclusive league identity as "${f.mainTitle}" has never fit better. Opponents facing ${tn(f)} right now aren't just battling projections; they're stepping in front of a freight train with a ${f1(f.ceilingScore)}-point ceiling.`,
          `The question now is whether they can bottle this heater all the way through championship week—or if mean reversion is waiting around the corner.`
        ]
      });
    },

    // 12. Cold Streak & Tailspin Alert
    (c) => {
      const f = c.coldStreakTeam;
      return makeArticle('tailspin_alert', {
        category: 'CRISIS WATCH',
        badgeClass: 'badge-red',
        priority: 65,
        relatedOwners: [f.ownerId],
        headline: `CODE RED IN THE LOCKER ROOM: Can ${tn(f)} Stop the Bleeding Before the Season Slips Away?`,
        subhead: `A ${Math.abs(Math.min(-1, f.currentStreak))}-game slide and ${f1(f.last3Ppg)} recent PPG have turned optimism into emergency meetings.`,
        pullQuote: `"Every roster hits a cold stretch; great GMs pivot before a two-week slump turns into an offseason post-mortem."`,
        stats: [
          { lbl: 'Recent Slide', val: `L${Math.abs(Math.min(-1, f.currentStreak))}` },
          { lbl: 'Last 3 PPG', val: `${f1(f.last3Ppg)}` },
          { lbl: 'Hot Seat', val: `${f.hotSeatScore}/100` },
          { lbl: 'Live ELO', val: `${Math.round(f.elo)}` }
        ],
        paragraphs: [
          `Alarm bells are ringing loudly for ${tn(f)}. After dropping ${Math.abs(Math.min(-1, f.currentStreak))} consecutive outing(s) and posting just ${f1(f.last3Ppg)} PPG over the last three weeks, their ELO has dipped to ${Math.round(f.elo)}—down ${f1(f.peakElo - f.elo)} points from their career peak.`,
          `To make matters worse, their GM Hot Seat meter has climbed to ${f.hotSeatScore}/100 (${f.hotSeatStatus}). Waiting passively for touchdowns to return rarely rescues a stalled offense.`,
          `It is time for aggressive waiver bids, bold flex gambles, or a frank look at the future draft board. Standing still is the one move ${tn(f)} cannot afford.`
        ]
      });
    },

    // 13. Heartbreak Hall of Pain
    (c) => {
      const f = [...c.F].sort((a, b) => b.heartbreakers - a.heartbreakers)[0] || c.bottomTeam;
      return makeArticle('heartbreak_club', {
        category: 'STAT LAB',
        badgeClass: 'badge-blue',
        priority: 60,
        relatedOwners: [f.ownerId],
        headline: `THE HEARTBREAK CHRONICLES: Why ${tn(f)} Has Suffered More Painful Finishes Than Anyone Else`,
        subhead: `${f.heartbreakers} career losses by fewer than 5 points—a masterclass in Monday Night Football trauma.`,
        pullQuote: `"Stat corrections and 4th-quarter garbage-time catches were invented specifically to torture ${tn(f)}."`,
        stats: [
          { lbl: '<5 Pt Losses', val: `${f.heartbreakers}` },
          { lbl: 'Close Record', val: `${f.closeWins}-${f.closeLosses}` },
          { lbl: 'Luck Index', val: `${f.luckIndex >= 0 ? '+' : ''}${f1(f.luckIndex)}` },
          { lbl: 'Career PA', val: `${Math.round(f.careerPa)}` }
        ],
        paragraphs: [
          `If fantasy football handed out purple hearts for emotional damage, ${tn(f)} would need an extra wing in the Trophy Hall. Across league history, they have endured ${f.heartbreakers} gut-wrenching loss(es) decided by fewer than five points.`,
          `Their overall record in single-digit games stands at ${f.closeWins}-${f.closeLosses}, paired with a career Luck Index of ${f.luckIndex >= 0 ? '+' : ''}${f1(f.luckIndex)}. Flip just two of those razor-thin Sundays and their entire career playoff resume looks radically different.`,
          `Take heart, though—variance cuts both ways over time. Sooner or later, the football gods owe ${tn(f)} a walk-off Monday night miracle.`
        ]
      });
    },

    // 14. Blowout Mercy Rule Report
    (c) => {
      const f = [...c.F].sort((a, b) => b.blowouts - a.blowouts || b.highestWeekScore - a.highestWeekScore)[0] || c.topTeam;
      const rec = c.data.leagueRecords?.biggestBlowout;
      return makeArticle('mercy_rule_report', {
        category: 'DOMINANCE',
        badgeClass: 'badge-dark',
        priority: 59,
        relatedOwners: [f.ownerId],
        headline: `NO MERCY RULE: ${tn(f)} Leads the League in Turning Sundays Into Lopsided Massacres`,
        subhead: `With ${f.blowouts} career 50+ point blowouts and a ${f1(f.highestWeekScore)}-point career high, they don’t just win—they embarrass.`,
        pullQuote: `"When ${tn(f)}’s lineup clicks by the 1:00 PM window, opponents are already checking next week’s waiver wire."`,
        stats: [
          { lbl: '50+ Pt Wins', val: `${f.blowouts}` },
          { lbl: 'Career High', val: `${f1(f.highestWeekScore)} pts` },
          { lbl: 'League Record', val: rec ? rec.label.slice(0, 14) : '—' },
          { lbl: 'Career PPG', val: `${f1(f.avgPpg)}` }
        ],
        paragraphs: [
          `Close games build drama, but ${tn(f)} prefers ruthless efficiency. Logging ${f.blowouts} career blowout victory/victories of 50+ points and a career-best explosion of ${f1(f.highestWeekScore)} points, this franchise thrives on ending matchups before Sunday Night Football kicks off.`,
          `${rec ? `For historical perspective, the all-time ${c.data.leagueName} blowout record stands at ${rec.label} (set in ${rec.season} Week ${rec.week})—a benchmark every powerhouse quietly dreams of shattering.` : ''}`,
          `Whenever ${tn(f)} faces a low-floor opponent, Vegas spreads stretch wide for a reason.`
        ]
      });
    },

    // 15. Trade Alliance Investigation (Satire / Wire)
    (c) => {
      const al = (c.data.alliances || [])[0];
      if (!al) return null;
      const a = c.byId[al.ownerA], b = c.byId[al.ownerB];
      if (!a || !b) return null;
      return makeArticle('alliance_watch_satire', {
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-dark',
        priority: 69,
        relatedOwners: [a.ownerId, b.ownerId],
        headline: `[SATIRE / LEAGUE WIRE] Alliance Watch: Are ${tn(a)} and ${tn(b)} Sharing One Front Office?`,
        subhead: `${al.count} completed trades between the same two GMs has the rest of the league demanding phone records.`,
        pullQuote: `"At ${al.count} deals and counting, ${tn(a)} and ${tn(b)} should just merge rosters and split the league dues."`,
        stats: [
          { lbl: 'Deals Together', val: `${al.count}` },
          { lbl: tn(a), val: `${a.tradeCount} Total` },
          { lbl: tn(b), val: `${b.tradeCount} Total` },
          { lbl: 'Veto Heat', val: 'HIGH' }
        ],
        paragraphs: [
          `Nothing sparks instant group-chat conspiracy theories faster than seeing the exact same two franchises show up in the Sleeper transaction log again. With ${al.count} completed deal(s) together, ${tn(a)} and ${tn(b)} officially hold the DDSN Alliance Watch crown.`,
          `League insiders joke that whenever either manager hits a minor bye-week inconvenience, a pre-approved swap of bench receivers and 2nd-round picks materializes within twenty minutes.`,
          `Of course, active trading is the lifeblood of a great league—and the rest of the owners might have better luck breaking up this trade pipeline if they actually answered their own Sleeper DMs.`
        ]
      });
    },

    // 16. Hall of Fame & Canton Watch
    (c) => {
      const hof = (c.data.hallOfFame || [])[0];
      if (!hof) return null;
      const owner = c.byId[hof.primaryOwnerId];
      return makeArticle('canton_hof_spotlight', {
        category: 'HALL OF FAME',
        badgeClass: 'badge-gold',
        priority: 61,
        relatedOwners: owner ? [owner.ownerId] : [],
        headline: `IMMORTALIZED IN BRONZE: ${hof.name} Headlines the ${c.data.leagueName} Hall of Fame Wing`,
        subhead: `${f1(hof.totalPts)} total league points and ${hof.qualification} cement a legendary fantasy career.`,
        pullQuote: `"Players win weeks, superstars win seasons, and Hall of Famers define entire eras of a league."`,
        stats: [
          { lbl: 'HOF Leader', val: hof.name.slice(0, 15) },
          { lbl: 'Career Pts', val: `${f1(hof.totalPts)}` },
          { lbl: 'Best Season', val: `${f1(hof.bestSeasonPts)} (${hof.bestSeasonYear})` },
          { lbl: 'Total Inductees', val: `${c.data.hallOfFame.length}` }
        ],
        paragraphs: [
          `Entering the DDSN Hall of Fame Wing isn’t handed out for one lucky November—a player must either hold a spot on the League-Wide All-Time Roster right now or have defended a slot across at least two separate seasons. ${hof.name} (${hof.pos}) sits atop that sacred mountain.`,
          `Primarily starring for ${tn(owner)}, ${hof.name} has piled up ${f1(hof.totalPts)} career fantasy points in this league, headlined by a monster ${hof.bestSeasonYear} campaign (${f1(hof.bestSeasonPts)} pts) and a single-week peak of ${f1(hof.bestWeek?.pts || 0)} points.`,
          `There are currently ${c.data.hallOfFame.length} Hall of Fame qualifiers enshrined across ${c.data.leagueName}. Every big Sunday this month could push a new superstar onto the bronze ballot.`
        ]
      });
    },

    // 17. Pro-Bowl Pipeline Report
    (c) => {
      const pb = (c.data.seasonProBowls || [])[c.data.seasonProBowls.length - 1];
      if (!pb) return null;
      const leader = c.byId[pb.topFranchiseOwnerId] || c.topTeam;
      return makeArticle('pro_bowl_pipeline', {
        category: 'PRO BOWL',
        badgeClass: 'badge-blue',
        priority: 57,
        relatedOwners: [leader.ownerId],
        headline: `PRO-BOWL FACTORY: ${tn(leader)} Floods the Annual Dual Pro-Bowl Rosters With ${pb.topFranchiseCount} Selections`,
        subhead: `Star power wins hardware—and ${tn(leader)} is supplying half the league’s all-star showcase.`,
        pullQuote: `"Depth keeps you alive in October; Pro-Bowl star power wins you banners in December."`,
        stats: [
          { lbl: 'Top Pipeline', val: tn(leader).slice(0, 14) },
          { lbl: 'Season Picks', val: `${pb.topFranchiseCount}` },
          { lbl: 'Career PB Total', val: `${leader.proBowlCount}` },
          { lbl: 'Squads', val: '2 Rosters' }
        ],
        paragraphs: [
          `Every season, DDSN drafts two full Dual Pro-Bowl rosters featuring the top performers at every position while guaranteeing at least one representative from all ${c.data.teamCount} franchises. Once again, ${tn(leader)} turned the Pro Bowl into a personal showcase.`,
          `With ${pb.topFranchiseCount} selection(s) in ${pb.season} and ${leader.proBowlCount} career Pro-Bowl nods overall, their roster construction screams high-end ceiling over replacement-level filler.`,
          `Check the Legacy tab to inspect both Squad A and Squad B side-by-side—and see which managers had to settle for their lone mandatory franchise rep.`
        ]
      });
    },

    // 18. Throwback Classic Game
    (c) => {
      const closeRec = c.data.leagueRecords?.closestFinish;
      if (!closeRec) return null;
      const w = c.byId[closeRec.ownerId], l = c.byId[closeRec.oppOwnerId];
      return makeArticle('throwback_classic', {
        category: 'VAULT CLASSIC',
        badgeClass: 'badge-silver',
        priority: 54,
        relatedOwners: [w?.ownerId, l?.ownerId].filter(Boolean),
        headline: `FROM THE DDSN VAULT: Remembering the ${closeRec.season} Week ${closeRec.week} Thriller Between ${tn(w)} and ${tn(l)}`,
        subhead: `Decided by an unbelievable ${f2(closeRec.value)} points—still the closest finish in league history.`,
        pullQuote: `"One kneel-down, one two-yard checkdown, or one Tuesday stat correction—that’s all that separated euphoria from misery."`,
        stats: [
          { lbl: 'Final Margin', val: `${f2(closeRec.value)} pts` },
          { lbl: 'Winner', val: tn(w).slice(0, 14) },
          { lbl: 'Season', val: `${closeRec.season} W${closeRec.week}` },
          { lbl: 'Status', val: 'ALL-TIME RECORD' }
        ],
        paragraphs: [
          `Before this week’s games kick off, take a quick trip into the DDSN archives to revisit the tightest finish ${c.data.leagueName} has ever witnessed: ${closeRec.season} Week ${closeRec.week}, when ${tn(w)} edged out ${tn(l)} by ${closeRec.label}.`,
          `Games like that are why nobody turns off the Sleeper app until the final whistle of Monday Night Football. A single extra reception or one stray quarterback kneel would have rewritten the record book.`,
          `With every matchup now archived permanently inside DDSN’s Matchup Chronicle, classics like this never fade away—especially when ${tn(w)} wants to remind ${tn(l)} about it.`
        ]
      });
    },

    // 19. Tanking / Roster Discipline Satire
    (c) => {
      const f = c.bottomTeam;
      return makeArticle('tanking_police_satire', {
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-dark',
        priority: 56,
        relatedOwners: [f.ownerId],
        headline: `[SATIRE / LEAGUE WIRE] Commissioner’s Hotline: ${tn(f)} Insists This Is a "Strategic Rebuild," Not a Collapse`,
        subhead: `Sitting at ${Math.round(f.elo)} ELO with ${f1(f.careerBenchLeft)} career points left on the bench, the front office is asking fans for patience.`,
        pullQuote: `"We aren’t losing—we’re aggressively evaluating future waiver-wire depth in live game conditions."`,
        stats: [
          { lbl: 'Current ELO', val: `${Math.round(f.elo)}` },
          { lbl: 'Lineup Eff.', val: `${f1(f.efficiencyPct)}%` },
          { lbl: 'Pick Capital', val: `${f.futurePickScore}/100` },
          { lbl: 'Hot Seat', val: f.hotSeatStatus }
        ],
        paragraphs: [
          `In a press conference nobody actually asked for, the ${tn(f)} front office doubled down on its five-year plan this week. Despite hovering near the bottom of the live ELO table at ${Math.round(f.elo)}, management insists the roster is "closer than the scoreboard suggests."`,
          `Skeptical league mates quickly pointed to ${f1(f.careerBenchLeft)} career points stranded on the bench and a ${f1(f.efficiencyPct)}% efficiency rate. ${c.alumniActive ? `Even funnier: under Alumni 1.01 rules, finishing dead last doesn’t even deliver the 1.01 pick—it just earns 1.06 and the League Loser hardware.` : ''}`,
          `Still, every league needs a bold rebuilder—and if their draft capital hits next spring, nobody will be laughing anymore.`
        ]
      });
    },

    // 20. Positional War Room Dominance
    (c) => {
      const wrKing = [...c.F].sort((a, b) => (b.posDom.WR || 0) - (a.posDom.WR || 0))[0] || c.topTeam;
      const rbKing = [...c.F].sort((a, b) => (b.posDom.RB || 0) - (a.posDom.RB || 0))[0] || c.secondTeam;
      return makeArticle('positional_war_room', {
        category: 'ANALYTICS LAB',
        badgeClass: 'badge-blue',
        priority: 55,
        relatedOwners: [wrKing.ownerId, rbKing.ownerId],
        headline: `BUILD PHILOSOPHY CLASH: ${tn(wrKing)}’s WR Factory vs. ${tn(rbKing)}’s Ground-and-Pound Empire`,
        subhead: `DDSN’s Positional Dominance Lab exposes two wildly different blueprints winning games across ${c.data.leagueName}.`,
        pullQuote: `"You can win with elite wideouts or you can bully people with bell-cow backs—just don’t be average at both."`,
        stats: [
          { lbl: 'Top WR Room', val: tn(wrKing).slice(0, 14) },
          { lbl: 'WR Edge', val: `+${f1(wrKing.posDom.WR || 0)} PPG` },
          { lbl: 'Top RB Room', val: tn(rbKing).slice(0, 14) },
          { lbl: 'RB Edge', val: `+${f1(rbKing.posDom.RB || 0)} PPG` }
        ],
        paragraphs: [
          `Open the Positional Dominance Lab and the league’s stylistic divide jumps off the screen. ${tn(wrKing)} has built an absolute aerial juggernaut, outscoring the league’s average wide receiver room by +${f1(wrKing.posDom.WR || 0)} PPG per start.`,
          `Meanwhile, ${tn(rbKing)} refuses to let the running back position die, hammering opponents for +${f1(rbKing.posDom.RB || 0)} PPG above league average out of the backfield.`,
          `In PPR formats—especially in dynasty—wide receiver longevity usually wins the long war, while elite running backs tilt December playoff brackets. Watching these two philosophies collide is pure fantasy theater.`
        ]
      });
    },

    // ==================== 6 NEW BMF BELT & CHAMPIONSHIP DRAMA (#21-#26) ====================

    // 21. BMF Title Bout Fight-Night Preview
    (c) => {
      const holder = c.bmfHolder;
      const chal = c.bmfChallenger;
      if (!holder || !chal) return null;
      return makeArticle('bmf_fight_night_preview', {
        category: 'BMF TITLE BOUT',
        badgeClass: 'badge-bmf',
        priority: c.bmfMatch ? 97 : 76,
        isBmf: true,
        matchupId: c.bmfMatch?.matchupId || null,
        relatedOwners: [holder.ownerId, chal.ownerId],
        headline: `BMF TITLE BOUT: ${tn(holder)} Puts the Lineal Silver on the Line Against ${tn(chal)}`,
        subhead: `Heavy gunmetal, zero mercy. ${tn(holder)} has logged ${holder.bmfDefenses} career title defense(s)—now ${tn(chal)} gets a shot at the strap.`,
        pullQuote: `"Playoff seeds come and go, but walking into Monday Night Football with the BMF Belt on the line hits completely different."`,
        stats: [
          { lbl: 'BMF Champion', val: tn(holder).slice(0, 14) },
          { lbl: 'Challenger', val: tn(chal).slice(0, 14) },
          { lbl: 'Champ Defenses', val: `${holder.bmfDefenses}` },
          { lbl: 'Tie Rule', val: 'Champ Retains' }
        ],
        paragraphs: [
          `Dim the arena lights—it is officially BMF Fight Night in ${c.data.leagueName}. ${tn(holder)} walks into Week ${c.data.currentWeek} draped in brushed silver and black leather, putting the lineal BMF Belt up for grabs against a hungry challenger in ${tn(chal)}.`,
          `Under league law, the BMF Belt never takes a week off: it is defended across the regular season, playoffs, and consolation brackets alike, and the champion only keeps it with a win or an exact tie. ${tn(holder)} enters at ${Math.round(holder.elo)} ELO against ${tn(chal)}’s ${Math.round(chal.elo)} ELO.`,
          `${c.bmfMatch ? `Current DDSN projections peg this bout at ${f1(c.bmfMatch.homeProj)} vs. ${f1(c.bmfMatch.awayProj)}.` : ''} Expect maximum trash talk in group chat the second the final whistle confirms who leaves with the belt.`
        ]
      });
    },

    // 22. New BMF Champion Crowned / Latest Title Change
    (c) => {
      const lineage = c.data.bmf?.lineage || [];
      const latestReign = lineage[lineage.length - 1];
      if (!latestReign) return null;
      const champ = c.byId[latestReign.ownerId];
      return makeArticle('bmf_reign_report', {
        category: 'BMF BELT WIRE',
        badgeClass: 'badge-bmf',
        priority: 75,
        isBmf: true,
        relatedOwners: champ ? [champ.ownerId] : [],
        headline: `AND STILL — OR AND NEW: Inside ${tn(champ)}’s Reign Atop the Lineal BMF Belt Throne`,
        subhead: `Claimed in ${latestReign.startSeason} Week ${latestReign.startWeek} (${latestReign.via}) with ${latestReign.defenses} successful defense(s) so far.`,
        pullQuote: `"Anyone can get hot in September; holding the BMF Belt means surviving everyone’s best punch every single week."`,
        stats: [
          { lbl: 'Current Holder', val: tn(champ).slice(0, 14) },
          { lbl: 'Current Reign', val: `${latestReign.weeksHeld} Wks` },
          { lbl: 'Defenses', val: `${latestReign.defenses}` },
          { lbl: 'Total Reigns', val: `${lineage.length}` }
        ],
        paragraphs: [
          `Since the BMF Belt was first forged for the inaugural season’s Week 1 high scorer, it has changed hands across ${lineage.length} total reign(s)—creating a combat-sports lineage completely independent of normal playoff luck.`,
          `Right now, the strap belongs to ${tn(champ)}, who captured it in ${latestReign.startSeason} Week ${latestReign.startWeek} (${latestReign.via}) and has turned back ${latestReign.defenses} challenger(s) since.`,
          `Every opponent on ${tn(champ)}’s remaining schedule now circles their matchup twice. Beat the champ, take the silver—it really is that simple.`
        ]
      });
    },

    // 23. BMF Title Defense Streak Watch
    (c) => {
      const longest = c.data.bmf?.longestReign;
      if (!longest) return null;
      const legend = c.byId[longest.ownerId];
      return makeArticle('bmf_defense_record', {
        category: 'BMF HISTORY',
        badgeClass: 'badge-bmf',
        priority: 62,
        isBmf: true,
        relatedOwners: legend ? [legend.ownerId] : [],
        headline: `CHASING IMMORTALITY: ${tn(legend)}’s ${longest.weeksHeld}-Week BMF Reign Remains the Gold Standard`,
        subhead: `${longest.defenses} consecutive title defenses starting in ${longest.startSeason} Week ${longest.startWeek}—can anyone ever break it?`,
        pullQuote: `"Defending the BMF Belt week after week in fantasy football is like fighting blindfolded in a phone booth."`,
        stats: [
          { lbl: 'Record Holder', val: tn(legend).slice(0, 14) },
          { lbl: 'Longest Reign', val: `${longest.weeksHeld} Wks` },
          { lbl: 'Defenses', val: `${longest.defenses}` },
          { lbl: 'Current Champ', val: tn(c.bmfHolder).slice(0, 14) }
        ],
        paragraphs: [
          `Winning the BMF Belt takes one great Sunday. Keeping it takes nerves of steel and a bulletproof starting lineup. In ${c.data.leagueName} history, no reign has matched ${tn(legend)}’s legendary ${longest.weeksHeld}-week stranglehold (${longest.defenses} successful title defenses).`,
          `Starting back in ${longest.startSeason} Week ${longest.startWeek}, ${tn(legend)} fended off challenger after challenger before the belt finally changed hands.`,
          `Current holder ${tn(c.bmfHolder)} still has ground to cover to threaten that record—every successful week adds another notch to their case in the BMF Lineage ledger.`
        ]
      });
    },

    // 24. BMF Belt Lineage Throwback
    (c) => {
      const lineage = c.data.bmf?.lineage || [];
      const first = lineage[0];
      if (!first) return null;
      const founder = c.byId[first.ownerId];
      return makeArticle('bmf_lineage_throwback', {
        category: 'BMF ARCHIVE',
        badgeClass: 'badge-bmf',
        priority: 52,
        isBmf: true,
        relatedOwners: founder ? [founder.ownerId] : [],
        headline: `ORIGIN STORY: Tracing the BMF Belt From ${tn(founder)}’s Inaugural Week 1 Explosion to Today`,
        subhead: `${lineage.length} title reigns later, the belt’s winding journey tells the true underground history of ${c.data.leagueName}.`,
        pullQuote: `"Follow the BMF Belt and you follow every major upset, rivalry, and ambush in league history."`,
        stats: [
          { lbl: 'First Champ', val: tn(founder).slice(0, 14) },
          { lbl: 'Origin', val: `${first.startSeason} W1` },
          { lbl: 'Lineage Count', val: `${lineage.length} Reigns` },
          { lbl: 'Current Owner', val: tn(c.bmfHolder).slice(0, 14) }
        ],
        paragraphs: [
          `Every great title belt begins with a single statement performance. Ours began in ${first.startSeason} Week 1, when ${tn(founder)} lit up the scoreboard (${first.via}) to become the original lineal BMF Champion.`,
          `Since that opening Sunday, the belt has traveled across ${lineage.length} separate reigns—surviving playoff gauntlets, consolation ambushes, and wild Sunday Night Football comebacks before landing in the hands of ${tn(c.bmfHolder)}.`,
          `Open the Trophy Hall’s BMF Belt wing to trace every single transfer from Day 1 to right now.`
        ]
      });
    },

    // 25. Double-Title Alert (Alumni Cup + BMF Belt)
    (c) => {
      const holder = c.bmfHolder;
      return makeArticle('double_title_alert', {
        category: 'CHAMPIONSHIP WATCH',
        badgeClass: 'badge-gold',
        priority: c.data.inPlayoffs ? 86 : 58,
        isBmf: true,
        relatedOwners: holder ? [holder.ownerId] : [],
        headline: `UNIFIED CHAMPION WATCH: Could One Franchise Hoist Both ${c.cup} and the BMF Belt?`,
        subhead: `With the BMF Belt live throughout the postseason, unifying league hardware is the rarest feat in ${c.data.leagueName}.`,
        pullQuote: `"Winning ${c.cup} makes you a champion. Winning it while holding the BMF Belt makes you a legend."`,
        stats: [
          { lbl: 'BMF Holder', val: tn(holder).slice(0, 14) },
          { lbl: 'ELO Favorite', val: tn(c.topTeam).slice(0, 14) },
          { lbl: 'Postseason BMF', val: 'ACTIVE' },
          { lbl: 'Grand Prize', val: c.alumniActive ? 'Alumni Cup' : 'Title' }
        ],
        paragraphs: [
          `Because the BMF Belt remains live through the entire postseason and consolation schedule, December always brings the tantalizing possibility of an Undisputed Unified Champion holding both ${c.cup} and the BMF strap simultaneously.`,
          `Right now, ${tn(holder)} possesses the BMF silver while ${tn(c.topTeam)} leads the live ELO chase for ${c.cup}. If the belt enters the Winners Bracket final, whoever wins Week 17 walks out with the ultimate double crown.`,
          `On the flip side, if the belt sneaks into the consolation bracket, a non-playoff team could end the season carrying the BMF title straight into next year’s Week 1 kickoff.`
        ]
      });
    },

    // 26. Longest BMF Drought Tracker
    (c) => {
      const drought = [...c.F].sort((a, b) => a.bmfWeeksHeld - b.bmfWeeksHeld || b.elo - a.elo)[0] || c.secondTeam;
      return makeArticle('bmf_drought_tracker', {
        category: 'BMF WIRE',
        badgeClass: 'badge-bmf',
        priority: 53,
        isBmf: true,
        relatedOwners: [drought.ownerId],
        headline: `STILL CHASING SILVER: Why ${tn(drought)} Has Only Held the BMF Belt for ${drought.bmfWeeksHeld} Career Week(s)`,
        subhead: `Despite a ${Math.round(drought.elo)} ELO rating, the lineal belt has mysteriously dodged ${tn(drought)}’s trophy case.`,
        pullQuote: `"Sometimes you don’t just need a great roster—you need the BMF Champion to actually show up on your schedule."`,
        stats: [
          { lbl: 'Franchise', val: tn(drought).slice(0, 14) },
          { lbl: 'BMF Weeks', val: `${drought.bmfWeeksHeld}` },
          { lbl: 'BMF Defenses', val: `${drought.bmfDefenses}` },
          { lbl: 'Current ELO', val: `${Math.round(drought.elo)}` }
        ],
        paragraphs: [
          `One of the wildest quirks in ${c.data.leagueName} history is how completely the BMF Belt has eluded ${tn(drought)}. Despite owning a ${drought.wins}-${drought.losses} career record and ${f1(drought.avgPpg)} PPG, they have spent just ${drought.bmfWeeksHeld} week(s) wearing the silver.`,
          `Timing is everything in lineal combat—you can drop 165 points in October, but if the belt holder is across the bracket, you walk away empty-handed.`,
          `Whenever ${tn(c.bmfHolder)} finally crosses paths with ${tn(drought)}, expect an all-out war to end the drought.`
        ]
      });
    },

    // ==================== 8 MATCHUPS, LINEUPS & PLAYER SPOTLIGHTS (#27-#34) ====================

    // 27. Start/Sit Decision That Will Decide the Week
    (c) => {
      const m = c.marquee;
      if (!m) return null;
      const h = c.byId[m.homeOwnerId], a = c.byId[m.awayOwnerId];
      return makeArticle('start_sit_decider', {
        category: 'LINEUP DESK',
        badgeClass: 'badge-blue',
        priority: 72,
        matchupId: m.matchupId,
        relatedOwners: [h.ownerId, a.ownerId],
        headline: `THE FLEX DILEMMA: One Start/Sit Call Could Swing ${tn(h)} vs. ${tn(a)} in Week ${m.week}`,
        subhead: `With a projected margin of just ${f1(Math.abs(m.homeProj - m.awayProj))} points, leaving 12 points on the bench is fatal.`,
        pullQuote: `"Championships aren’t lost in Round 1 of the draft—they’re lost at 12:57 PM Sunday when you overthink your FLEX."`,
        stats: [
          { lbl: `${tn(h)} Eff.`, val: `${f1(h.efficiencyPct)}%` },
          { lbl: `${tn(a)} Eff.`, val: `${f1(a.efficiencyPct)}%` },
          { lbl: 'Proj. Spread', val: `${f1(Math.abs(m.homeProj - m.awayProj))} pts` },
          { lbl: 'Week', val: `WK ${m.week}` }
        ],
        paragraphs: [
          `With ${tn(h)} (${f1(m.homeProj)} proj.) and ${tn(a)} (${f1(m.awayProj)} proj.) separated by mere points on the Week ${m.week} board, lineup management becomes the ultimate tiebreaker.`,
          `Historically, ${tn(h)} has managed an optimal lineup efficiency of ${f1(h.efficiencyPct)}% versus ${f1(a.efficiencyPct)}% for ${tn(a)}. That seemingly tiny gap frequently decides single-digit shootouts.`,
          `Both managers have already logged painful bench blunders in their careers—whoever trusts their highest-upside flex play cleanly on Sunday walks away with the win.`
        ]
      });
    },

    // 28. Positional Mismatch of the Week
    (c) => {
      const m = c.marquee;
      if (!m) return null;
      const h = c.byId[m.homeOwnerId], a = c.byId[m.awayOwnerId];
      const positions = ['QB', 'RB', 'WR', 'TE'];
      let bestPos = 'WR', bestGap = 0, edgeTeam = h;
      positions.forEach((p) => {
        const diff = (m.homePosProj?.[p] || 0) - (m.awayPosProj?.[p] || 0);
        if (Math.abs(diff) > Math.abs(bestGap)) {
          bestGap = diff;
          bestPos = p;
          edgeTeam = diff >= 0 ? h : a;
        }
      });
      return makeArticle('positional_mismatch_week', {
        category: 'KEY TO THE GAME',
        badgeClass: 'badge-blue',
        priority: 70,
        matchupId: m.matchupId,
        relatedOwners: [h.ownerId, a.ownerId],
        headline: `KEY TO THE GAME: ${tn(edgeTeam)}’s ${bestPos} Advantage Looks Like a Problem in Week ${m.week}`,
        subhead: `Projections hand ${tn(edgeTeam)} a +${f1(Math.abs(bestGap))}-point positional edge at ${bestPos} in the marquee matchup.`,
        pullQuote: `"If you spot your opponent +${f1(Math.abs(bestGap))} points at ${bestPos}, the rest of your lineup has to play flaw-free football."`,
        stats: [
          { lbl: 'Swing Position', val: bestPos },
          { lbl: 'Proj. Edge', val: `+${f1(Math.abs(bestGap))} pts` },
          { lbl: 'Edge Owner', val: tn(edgeTeam).slice(0, 14) },
          { lbl: 'Matchup', val: `WK ${m.week}` }
        ],
        paragraphs: [
          `Break down ${tn(h)} vs. ${tn(a)} slot-by-slot inside the DDSN Gamecast Hub and one glaring mismatch immediately pops off the chart: the ${bestPos} room. ${tn(edgeTeam)} holds a projected +${f1(Math.abs(bestGap))}-point advantage at the position.`,
          `For the underdog at ${bestPos}, the survival recipe is clear: neutralize the gap with explosive ceiling plays elsewhere and hope for a quiet afternoon from ${tn(edgeTeam)}’s headliners.`,
          `In high-leverage games, matchups are rarely won across all nine starting slots—they’re won by turning one dominant position group into a 15-point sledgehammer.`
        ]
      });
    },

    // 29. QB-WR Stack Watch
    (c) => {
      const teamWithStack = c.F.find((f) => f.stacks && f.stacks.length > 0) || c.topTeam;
      const st = teamWithStack.stacks?.[0];
      return makeArticle('qb_wr_stack_watch', {
        category: 'STACK WATCH',
        badgeClass: 'badge-blue',
        priority: 63,
        relatedOwners: [teamWithStack.ownerId],
        headline: st
          ? `DOUBLE-DIP FIREPOWER: ${tn(teamWithStack)}’s ${st.nflTeam} Stack (${st.qb} + ${st.target}) Can Break Any Slate`
          : `STACKING FOR CEILING: Why Correlated Offenses Still Terrorize ${c.data.leagueName}`,
        subhead: st ? `Combined ${f1(st.combinedPts)} career league points make this ${st.nflTeam} connection a weekly 12-point touchdown bomb.` : `High-variance stacks remain the fastest shortcut to a 160-point week.`,
        pullQuote: `"One 45-yard touchdown pass from ${st ? `${st.qb} to ${st.target}` : 'an elite stack'} can flip a win-probability meter 25% in six seconds."`,
        stats: [
          { lbl: 'Franchise', val: tn(teamWithStack).slice(0, 14) },
          { lbl: 'NFL Stack', val: st ? st.nflTeam : 'Multi' },
          { lbl: 'QB', val: st ? st.qb.split(' ').pop() : 'Starter' },
          { lbl: 'Target', val: st ? st.target.split(' ').pop() : 'WR1' }
        ],
        paragraphs: [
          `Few sights strike fear into a fantasy opponent faster than watching a single NFL touchdown light up two boxes in the same starting lineup. ${st ? `${tn(teamWithStack)} wields one of the deadliest correlated weapons in ${c.data.leagueName}: ${st.qb} hooked up with ${st.target} (${st.nflTeam}).` : `${tn(teamWithStack)} continues to lean on correlated upside to outpace league scoring averages.`}`,
          `Stacking increases week-to-week volatility, sure—but in tournament-style fantasy playoffs, ceiling beats floor nine times out of ten.`,
          `Check each franchise’s NFL Team Allegiance card to see which real-world NFL offenses your league mates are secretly betting their entire seasons on.`
        ]
      });
    },

    // 30. Bye-Week Apocalypse Survival Guide
    (c) => {
      const hit = [...c.F].filter((f) => f.byeApocalypse).sort((a, b) => (b.byeApocalypse?.count || 0) - (a.byeApocalypse?.count || 0))[0] || c.topTeam;
      const bye = hit.byeApocalypse;
      return makeArticle('bye_week_apocalypse', {
        category: 'ROSTER ALERT',
        badgeClass: 'badge-red',
        priority: 58,
        relatedOwners: [hit.ownerId],
        headline: `BYE-WEEK APOCALYPSE AUDIT: ${tn(hit)} Faces the League’s Nastiest Schedule Crunch${bye ? ` in Week ${bye.week}` : ''}`,
        subhead: bye ? `${bye.count} core starters share a Week ${bye.week} NFL bye (${bye.players.slice(0, 3).join(', ')}).` : `Managing bye-week overlap separates prepared contenders from panicked sellers.`,
        pullQuote: `"You can either absorb one punted bye week and stay dominant for 13 others, or scramble on waivers at 3 AM."`,
        stats: [
          { lbl: 'Most Exposed', val: tn(hit).slice(0, 14) },
          { lbl: 'Crunch Week', val: bye ? `WK ${bye.week}` : 'Midseason' },
          { lbl: 'Starters Out', val: bye ? `${bye.count}` : '3+' },
          { lbl: 'Efficiency', val: `${f1(hit.efficiencyPct)}%` }
        ],
        paragraphs: [
          `Schedule planning looks easy in August until half your starting lineup vanishes on the same NFL Sunday. DDSN’s Bye-Week Apocalypse scanner flags ${tn(hit)} as holding the heaviest single-week cluster${bye ? `—with ${bye.count} starter(s) sidelined simultaneously in Week ${bye.week}: ${bye.players.join(', ')}` : ''}.`,
          `Smart GMs actually split into two schools of thought here: either trade early to smooth out the depth chart, or intentionally take one scheduled bye-week hit so the roster operates at 100% strength every other week of the year.`,
          `Either way, opponents drawing ${tn(hit)} during their crunch slate have that date circled in bold.`
        ]
      });
    },

    // 31. Personal Boogeyman Alert (Kryptonite Player)
    (c) => {
      const victim = [...c.F].filter((f) => f.boogeyman).sort((a, b) => (b.boogeyman?.totalPts || 0) - (a.boogeyman?.totalPts || 0))[0] || c.topTeam;
      const bg = victim.boogeyman;
      if (!bg) return null;
      return makeArticle('boogeyman_kryptonite', {
        category: 'KRYPTONITE REPORT',
        badgeClass: 'badge-rivalry',
        priority: 64,
        relatedOwners: [victim.ownerId],
        headline: `THE BOOGEYMAN FILES: ${bg.name} Has Personally Tormented ${tn(victim)} for ${f1(bg.totalPts)} Career Points`,
        subhead: `${bg.lossesCaused} loss(es) handed directly to ${tn(victim)}, topped by a brutal ${f1(bg.worstGame)}-point single-game nightmare.`,
        pullQuote: `"Every manager has one NFL player who turns into prime Jerry Rice the second they line up against them—for ${tn(victim)}, it’s ${bg.name}."`,
        stats: [
          { lbl: 'Kryptonite', val: bg.name.slice(0, 15) },
          { lbl: 'Victim', val: tn(victim).slice(0, 14) },
          { lbl: 'Total Damage', val: `${f1(bg.totalPts)} pts` },
          { lbl: 'Worst Game', val: `${f1(bg.worstGame)} pts` }
        ],
        paragraphs: [
          `There are bad beats, and then there is a personal vendetta. Mining every box score in ${c.data.leagueName} history reveals that ${bg.name} (${bg.pos}) is the ultimate Kryptonite player for ${tn(victim)}, piling up ${f1(bg.totalPts)} total points across ${bg.games} career meeting(s).`,
          `Even worse, ${bg.name} has been in the winning opposing lineup for ${bg.lossesCaused} of ${tn(victim)}’s defeats—including an unforgettable ${f1(bg.worstGame)}-point demolition.`,
          `At this point, ${tn(victim)} might as well overpay in a trade just to get ${bg.name} onto their own roster so he can stop hurting them.`
        ]
      });
    },

    // 32. Breakout Rookie Watch
    (c) => {
      const roty = (c.data.seasonAwards || []).find((a) => a.season === c.data.season && a.awardId === 'roty');
      const owner = roty ? c.byId[roty.ownerId] : c.youthKing;
      return makeArticle('breakout_rookie_watch', {
        category: 'ROOKIE WATCH',
        badgeClass: 'badge-green',
        priority: 67,
        relatedOwners: owner ? [owner.ownerId] : [],
        headline: `NEXT-GEN TAKEOVER: ${roty?.playerName || 'First-Year Phenom'} Is Putting ${tn(owner)} Ahead of Schedule`,
        subhead: `${roty?.statText || 'Rookie production is already delivering league-winning value ahead of the development curve.'}`,
        pullQuote: `"Hitting on a Day 1 rookie turns a three-year rebuild into an overnight contender."`,
        stats: [
          { lbl: 'ROTY Leader', val: (roty?.playerName || 'TBD').slice(0, 15) },
          { lbl: 'Franchise', val: tn(owner).slice(0, 14) },
          { lbl: 'Starter Age', val: `${f1(owner?.avgStarterAge || 25)} yrs` },
          { lbl: 'Window', val: (owner?.windowForecast || 'Ascending').slice(0, 14) }
        ],
        paragraphs: [
          `In dynasty and redraft alike, nothing stretches a roster’s ceiling quite like an immediate rookie smash. ${roty?.playerName || 'This year’s top rookie'} has seized the lead in the DDSN Rookie of the Year chase for ${tn(owner)} (${roty?.statText || ''}).`,
          `For ${tn(owner)}, hitting on young talent while maintaining an average starter age of ${f1(owner?.avgStarterAge || 25)} is pure gold—it keeps their championship window propped wide open while older rivals stare down the age cliff.`,
          `Keep an eye on the Draft Redraft report card to see how many GMs passed on this breakout back in rookie draft season.`
        ]
      });
    },

    // 33. Veteran Bounce-Back / Franchise Icon Watch
    (c) => {
      const f = c.oldestTeam;
      const icon = f.franchisePlayer;
      return makeArticle('franchise_icon_spotlight', {
        category: 'PLAYER SPOTLIGHT',
        badgeClass: 'badge-silver',
        priority: 55,
        relatedOwners: [f.ownerId],
        headline: `CORNERSTONE LEGACY: How ${icon ? icon.name : 'Veteran Leadership'} Still Defines ${tn(f)}’s Identity`,
        subhead: `Win-now firepower meets an average starter age of ${f1(f.avgStarterAge)}—making every remaining run feel urgent.`,
        pullQuote: `"You can’t hang a banner for being the youngest team in the league—veteran hammers win titles."`,
        stats: [
          { lbl: 'Franchise Icon', val: icon ? icon.name.slice(0, 15) : 'N/A' },
          { lbl: 'Best Season', val: icon ? `${f1(icon.pts)} pts` : '—' },
          { lbl: 'Starter Age', val: `${f1(f.avgStarterAge)} yrs` },
          { lbl: 'Outlook', val: f.windowForecast.slice(0, 15) }
        ],
        paragraphs: [
          `While half the league obsesses over 21-year-old upside, ${tn(f)} has leaned into proven production—carrying an average starter age of ${f1(f.avgStarterAge)} and leaning on cornerstone legends like ${icon ? `${icon.name} (${f1(icon.pts)} pts in ${icon.season})` : 'their veteran core'}.`,
          `Yes, the DDSN Age Cliff tracker flags ${f.ageCliffPlayers.length} veteran(s) nearing historical decline thresholds, which means the clock is loudly ticking.`,
          `But flags fly forever. If this veteran squad delivers one more title before the teardown begins, nobody will care how old the starting lineup was.`
        ]
      });
    },

    // 34. Projected High-Scorer of the Week
    (c) => {
      const allProj = [];
      c.matchups.forEach((m) => {
        allProj.push({ ownerId: m.homeOwnerId, proj: m.homeProj, matchupId: m.matchupId });
        allProj.push({ ownerId: m.awayOwnerId, proj: m.awayProj, matchupId: m.matchupId });
      });
      allProj.sort((a, b) => b.proj - a.proj);
      const top = allProj[0];
      if (!top) return null;
      const f = c.byId[top.ownerId];
      return makeArticle('projected_weekly_crown', {
        category: 'WEEKLY CROWN WATCH',
        badgeClass: 'badge-gold',
        priority: 69,
        matchupId: top.matchupId,
        relatedOwners: [f.ownerId],
        headline: `NUCLEAR ALERT: ${tn(f)} Opens as the Projected Week ${c.data.currentWeek} High Scorer at ${f1(top.proj)} Points`,
        subhead: `Blended starter projections and ${f1(f.last3Ppg)} recent PPG put ${tn(f)} on pace to claim this week’s Scoring Crown.`,
        pullQuote: `"When a roster is projected north of ${Math.floor(top.proj)} before kickoff, their opponent needs a prayer and two defensive touchdowns."`,
        stats: [
          { lbl: 'Proj. Leader', val: tn(f).slice(0, 14) },
          { lbl: 'Projection', val: `${f1(top.proj)} pts` },
          { lbl: 'Last 3 PPG', val: `${f1(f.last3Ppg)}` },
          { lbl: 'Career High', val: `${f1(f.highestWeekScore)}` }
        ],
        paragraphs: [
          `Looking for this week’s Single-Week Nuclear Bomb candidate? Start with ${tn(f)}. Combining starter projections, 3-week scoring form (${f1(f.last3Ppg)} PPG), and baseline ELO firepower, DDSN pegs them as the #1 projected offense of Week ${c.data.currentWeek} at ${f1(top.proj)} points.`,
          `They have already proven capable of erupting up to ${f1(f.highestWeekScore)} points in a single week. If their top two pass catchers find the end zone early, the Weekly Crown will be wrapped up before the late afternoon window ends.`,
          `Of course, being the heavy projected favorite also puts a giant bullseye on your back—nothing fuels Tuesday recap shows quite like a #1 projected scorer flopping.`
        ]
      });
    },

    // ==================== 8 ANALYTICS, ELO & PLAYOFF RACE (#35-#42) ====================

    // 35. Playoff Clinching & Elimination Scenarios
    (c) => {
      const bubbleIdx = Math.min(c.eloSorted.length - 1, Math.max(0, c.data.playoffTeams - 1));
      const bubbleIn = c.eloSorted[bubbleIdx] || c.topTeam;
      const bubbleOut = c.eloSorted[Math.min(c.eloSorted.length - 1, bubbleIdx + 1)] || c.bottomTeam;
      return makeArticle('clinch_elimination_scenarios', {
        category: 'PLAYOFF MACHINE',
        badgeClass: 'badge-red',
        priority: 76,
        relatedOwners: [bubbleIn.ownerId, bubbleOut.ownerId],
        headline: `ON THE BUBBLE: ${tn(bubbleIn)} and ${tn(bubbleOut)} Face Razor-Thin Margin for Error`,
        subhead: `Fire up the DDSN Playoff & Draft-Order Machine—one upset flips both postseason seeds and 1.01 lottery odds.`,
        pullQuote: `"At this point in the calendar, tiebreakers aren’t trivia—they’re life support."`,
        stats: [
          { lbl: 'Bubble In', val: tn(bubbleIn).slice(0, 14) },
          { lbl: 'First Out', val: tn(bubbleOut).slice(0, 14) },
          { lbl: 'ELO Gap', val: `${f1(Math.abs(bubbleIn.elo - bubbleOut.elo))}` },
          { lbl: 'Simulator', val: 'LIVE' }
        ],
        paragraphs: [
          `Every league reaches the stress-inducing stretch where managers spend more time calculating tiebreakers than setting their waiver claims. Right now, ${tn(bubbleIn)} (${Math.round(bubbleIn.elo)} ELO) and ${tn(bubbleOut)} (${Math.round(bubbleOut.elo)} ELO) sit dead center on the bracket fault line.`,
          `Head into the DDSN Playoff & Draft-Order Machine inside the Odds & Sim tab to click through every remaining outcome—you can watch playoff probabilities and Alumni 1.01–1.12 slots recalculate live with every pick.`,
          `With total Points For serving as the ruthless tiebreaker, even a meaningless Monday night garbage-time catch could make or break a season.`
        ]
      });
    },

    // 36. Strength of Schedule & Iron Gauntlet
    (c) => {
      const gauntlet = [...c.F].sort((a, b) => b.careerPa - a.careerPa)[0] || c.topTeam;
      return makeArticle('strength_of_schedule_gauntlet', {
        category: 'IRON GAUNTLET',
        badgeClass: 'badge-silver',
        priority: 59,
        relatedOwners: [gauntlet.ownerId],
        headline: `RUNNING THE IRON GAUNTLET: Why Every Opponent Plays Their Best Game Against ${tn(gauntlet)}`,
        subhead: `${Math.round(gauntlet.careerPa)} career Points Against faced—an average of ${f1(gauntlet.careerPa / Math.max(1, gauntlet.gamesPlayed))} PPG dropped on their head.`,
        pullQuote: `"You can’t play defense in fantasy football, which makes ${tn(gauntlet)}’s Points Against total look like a personal curse."`,
        stats: [
          { lbl: 'Gauntlet Leader', val: tn(gauntlet).slice(0, 14) },
          { lbl: 'Career PA', val: `${Math.round(gauntlet.careerPa)}` },
          { lbl: 'PA / Game', val: `${f1(gauntlet.careerPa / Math.max(1, gauntlet.gamesPlayed))}` },
          { lbl: 'All-Play %', val: `${Math.round(gauntlet.allPlayPct * 100)}%` }
        ],
        paragraphs: [
          `Some franchises glide past 95-point opponents all autumn. ${tn(gauntlet)} has had to survive a weekly firing squad, absorbing a league-high ${Math.round(gauntlet.careerPa)} career Points Against (${f1(gauntlet.careerPa / Math.max(1, gauntlet.gamesPlayed))} PPG allowed).`,
          `That brutal draw explains why their All-Play win rate (${Math.round(gauntlet.allPlayPct * 100)}%) is an essential context check whenever anyone critiques their win-loss record.`,
          `Surviving the Iron Gauntlet doesn’t hand out extra playoff byes, but it does earn permanent respect—and a hammered steel gauntlet in the Trophy Hall.`
        ]
      });
    },

    // 37. Fraud Alert (High Record vs. Low All-Play/Luck)
    (c) => {
      const f = c.fraudTeam;
      return makeArticle('fraud_alert_analytics', {
        category: 'FRAUD ALERT',
        badgeClass: 'badge-red',
        priority: 73,
        relatedOwners: [f.ownerId],
        headline: `FRAUD ALERT? Analytics Say ${tn(f)} Is Riding a +${f1(Math.max(0, f.luckIndex))} Schedule Luck Cushion`,
        subhead: `Actual record looks shiny, but a ${Math.round(f.allPlayPct * 100)}% All-Play rate suggests regression could strike at the worst time.`,
        pullQuote: `"The standings tell you who got lucky in October; All-Play record tells you who gets exposed in December."`,
        stats: [
          { lbl: 'Luck Index', val: `${f.luckIndex >= 0 ? '+' : ''}${f1(f.luckIndex)} W` },
          { lbl: 'All-Play %', val: `${Math.round(f.allPlayPct * 100)}%` },
          { lbl: 'Actual Win %', val: `${Math.round(f.winPct * 100)}%` },
          { lbl: 'Avg PPG', val: `${f1(f.avgPpg)}` }
        ],
        paragraphs: [
          `Look closely under the hood of ${tn(f)}’s resume and the DDSN Analytics Desk starts flashing bright yellow warning lights. They have outperformed their expected All-Play win total by ${f.luckIndex >= 0 ? '+' : ''}${f1(f.luckIndex)} game(s)—leading the league in schedule fortune.`,
          `To be fair, winning ugly still counts in the standings, and nobody hands back victories just because their opponent put up 88 points. But against playoff-caliber juggernauts, horseshoes tend to run out fast.`,
          `This week gives ${tn(f)} the perfect chance to silence the spreadsheet nerds and prove the record is 100% legit.`
        ]
      });
    },

    // 38. Sleeping Giant (Low Luck / High Underlying Power)
    (c) => {
      const f = c.sleeperTeam;
      return makeArticle('sleeping_giant_report', {
        category: 'SLEEPER CONTENDER',
        badgeClass: 'badge-green',
        priority: 68,
        relatedOwners: [f.ownerId],
        headline: `SLEEPING GIANT: Why ${tn(f)} Is Way More Dangerous Than Their Record Shows`,
        subhead: `A brutal ${f1(f.luckIndex)} Luck Index has masked a roster averaging ${f1(f.avgPpg)} PPG with ${f1(f.efficiencyPct)}% lineup efficiency.`,
        pullQuote: `"Do not look at ${tn(f)}’s win column and relax—their underlying scoring profile screams bracket-buster."`,
        stats: [
          { lbl: 'Luck Index', val: `${f1(f.luckIndex)} W` },
          { lbl: 'All-Play %', val: `${Math.round(f.allPlayPct * 100)}%` },
          { lbl: 'Career PPG', val: `${f1(f.avgPpg)}` },
          { lbl: 'Ceiling', val: `${f1(f.ceilingScore)} pts` }
        ],
        paragraphs: [
          `If you only glance at win-loss columns, it is easy to overlook ${tn(f)}. Dig into the DDSN All-Play matrix, however, and you find the most unluckily punished juggernaut in ${c.data.leagueName}: a ${f1(f.luckIndex)} Luck Index despite winning ${Math.round(f.allPlayPct * 100)}% of hypothetical matchups against the field.`,
          `With a single-week ceiling of ${f1(f.ceilingScore)} points and strong recent scoring (${f1(f.last3Ppg)} last-3 PPG), this is the exact team top seeds dread drawing in a sudden-death elimination game.`,
          `Once the schedule stops throwing opposing 150-point bombs at them, expect ${tn(f)} to go on a tear.`
        ]
      });
    },

    // 39. Playoff Clutch Gene vs. Regular Season Merchant
    (c) => {
      const riser = c.clutchRiser, merch = c.regMerchant;
      return makeArticle('clutch_gene_check', {
        category: 'CLUTCH INDEX',
        badgeClass: 'badge-gold',
        priority: 71,
        relatedOwners: [riser.ownerId, merch.ownerId],
        headline: `CLUTCH GENE VS. REGULAR SEASON MERCHANTS: ${tn(riser)} Rises in December While ${tn(merch)} Feels the Heat`,
        subhead: `${tn(riser)} boosts scoring by ${riser.clutchDelta >= 0 ? '+' : ''}${f1(riser.clutchDelta)} PPG in the playoffs; ${tn(merch)} dips ${f1(merch.clutchDelta)} PPG.`,
        pullQuote: `"Some rosters shine in Week 4; others wait until the lights turn bright in Weeks 15 through 17."`,
        stats: [
          { lbl: 'Top Riser', val: tn(riser).slice(0, 14) },
          { lbl: 'Riser Delta', val: `${riser.clutchDelta >= 0 ? '+' : ''}${f1(riser.clutchDelta)} PPG` },
          { lbl: 'Merchant Watch', val: tn(merch).slice(0, 14) },
          { lbl: 'Drop-Off', val: `${f1(merch.clutchDelta)} PPG` }
        ],
        paragraphs: [
          `Every fantasy league knows the difference between an October juggernaut and a December assassin. DDSN’s Clutch Gene split compares Regular Season PPG directly against Playoff PPG—and ${tn(riser)} owns the league’s strongest postseason gear (${f1(riser.playoffPpg)} playoff PPG vs. ${f1(riser.regPpg)} regular season).`,
          `On the flip side, ${tn(merch)} has earned the dreaded "Regular Season Merchant" spotlight after seeing their scoring slide by ${f1(merch.clutchDelta)} PPG once elimination games arrive.`,
          `History isn’t destiny, of course—one dominant December erases the merchant label forever. Until then, bettors know who thrives when the pressure cranks up.`
        ]
      });
    },

    // 40. Schedule Swapper "What-If" Shock Report
    (c) => {
      const swap = c.data.scheduleSwapperBySeason?.[c.data.season];
      if (!swap) return null;
      let bestGap = null;
      Object.entries(swap.matrix || {}).forEach(([oid, row]) => {
        if (!row.best || !row.worst) return;
        const diff = row.best.wins - row.worst.wins;
        if (!bestGap || diff > bestGap.diff) {
          bestGap = { ownerId: oid, best: row.best, worst: row.worst, diff };
        }
      });
      if (!bestGap) return null;
      const f = c.byId[bestGap.ownerId];
      return makeArticle('schedule_swapper_shock', {
        category: 'WHAT-IF MATRIX',
        badgeClass: 'badge-blue',
        priority: 62,
        relatedOwners: [f.ownerId],
        headline: `SCHEDULE SWAPPER SHOCK: ${tn(f)}’s ${c.data.season} Record Swings by ${bestGap.diff} Wins Depending on Schedule`,
        subhead: `Best possible schedule yields ${bestGap.best.wins}-${bestGap.best.losses}; worst schedule sinks them to ${bestGap.worst.wins}-${bestGap.worst.losses}.`,
        pullQuote: `"You draft your players, you set your lineup—and then the random schedule generator decides half your destiny."`,
        stats: [
          { lbl: 'Biggest Swing', val: `${bestGap.diff} Wins` },
          { lbl: 'Best Sched', val: `${bestGap.best.wins}-${bestGap.best.losses}` },
          { lbl: 'Worst Sched', val: `${bestGap.worst.wins}-${bestGap.worst.losses}` },
          { lbl: 'Season', val: `${c.data.season}` }
        ],
        paragraphs: [
          `If you want to start an instant argument in league chat, open the DDSN Schedule Swapper ("What-If Matrix"). Running ${tn(f)}’s exact ${c.data.season} weekly scores through every other team’s schedule produces an eye-popping ${bestGap.diff}-win spread.`,
          `With ${tn(c.byId[bestGap.best.schedOwner])}’s schedule, ${tn(f)} would be cruising at ${bestGap.best.wins}-${bestGap.best.losses}. Hand them ${tn(c.byId[bestGap.worst.schedOwner])}’s gauntlet instead, and that exact same roster tumbles to ${bestGap.worst.wins}-${bestGap.worst.losses}.`,
          `Next time someone brags about their "elite roster construction," send them a screenshot of the What-If Matrix.`
        ]
      });
    },

    // 41. Consistency vs. Chaos Showdown
    (c) => {
      const vol = c.volatileTeam, std = c.steadyTeam;
      return makeArticle('consistency_vs_chaos', {
        category: 'VOLATILITY LAB',
        badgeClass: 'badge-silver',
        priority: 56,
        relatedOwners: [vol.ownerId, std.ownerId],
        headline: `METRONOME VS. ROLLERCOASTER: ${tn(std)}’s Safe Floor Against ${tn(vol)}’s Wild Volatility`,
        subhead: `Standard deviation splits the league in two: ${tn(std)} (±${f1(std.volatility)}) rarely blinks, while ${tn(vol)} (±${f1(vol.volatility)}) lives on the edge.`,
        pullQuote: `"${tn(vol)} could score 185 or 72 this week—and honestly, both outcomes feel equally believable."`,
        stats: [
          { lbl: 'Most Volatile', val: `±${f1(vol.volatility)} pts` },
          { lbl: 'Vol Floor/Ceil', val: `${Math.round(vol.floorScore)}–${Math.round(vol.ceilingScore)}` },
          { lbl: 'Most Steady', val: `±${f1(std.volatility)} pts` },
          { lbl: 'Steady Range', val: `${Math.round(std.floorScore)}–${Math.round(std.ceilingScore)}` }
        ],
        paragraphs: [
          `Not all 120-point averages are built the same. ${tn(std)} operates like a Swiss watch, posting a league-low weekly standard deviation of just ±${f1(std.volatility)} points—meaning opponents almost never get an easy freebie.`,
          `Across the hall sits ${tn(vol)}, the league’s undisputed roller-coaster ride at ±${f1(vol.volatility)} volatility (swinging from a ${f1(vol.floorScore)} floor to a ${f1(vol.ceilingScore)} ceiling).`,
          `Safe floors cruise through the 14-week regular season, but boom-or-bust chaos is what pulls off stunning playoff upsets.`
        ]
      });
    },

    // 42. Chasing History: All-Time League Record Watch
    (c) => {
      const hiWk = c.data.leagueRecords?.highestWeekTeam;
      const hiPl = c.data.leagueRecords?.highestSinglePlayer;
      if (!hiWk) return null;
      return makeArticle('chasing_history_records', {
        category: 'RECORD BOOK',
        badgeClass: 'badge-gold',
        priority: 61,
        relatedOwners: [hiWk.ownerId],
        headline: `CHASING HISTORY: Can Anyone Shatter ${tn(c.byId[hiWk.ownerId])}’s All-Time ${f1(hiWk.value)}-Point Record?`,
        subhead: `Inside the Canton-style DDSN Record Book—where single-week nuclear bombs and legendary player explosions live forever.`,
        pullQuote: `"Records were made to be broken—until someone drops ${f1(hiWk.value)} points and locks the vault."`,
        stats: [
          { lbl: 'Team Week Rec', val: `${f1(hiWk.value)} pts` },
          { lbl: 'Set In', val: `${hiWk.season} W${hiWk.week}` },
          { lbl: 'Player Record', val: hiPl ? `${f1(hiPl.value)} pts` : '—' },
          { lbl: 'Win Streak Rec', val: c.data.leagueRecords?.longestWinStreak?.label || '—' }
        ],
        paragraphs: [
          `Every booming Sunday afternoon brings one question straight to the DDSN Record Book: are we witnessing all-time history? The mountain peak remains ${tn(c.byId[hiWk.ownerId])}’s ${f1(hiWk.value)}-point eruption in ${hiWk.season} Week ${hiWk.week}.`,
          `${hiPl ? `On the individual side, ${hiPl.playerName} holds the single-game player crown with a ridiculous ${f1(hiPl.value)}-point explosion for ${tn(c.byId[hiPl.ownerId])} (${hiPl.season} Week ${hiPl.week}).` : ''}`,
          `With offensive ceilings surging across the top ELO contenders, several active rosters are within striking distance of carving their names into the permanent ledger.`
        ]
      });
    },

    // ==================== 8 FRONT OFFICE, TRADES & SATIRE WIRE (#43-#50) ====================

    // 43. GM Hot Seat & Black Monday Watch
    (c) => {
      const f = c.hotSeatTeam;
      const safe = [...c.F].sort((a, b) => a.hotSeatScore - b.hotSeatScore)[0] || c.topTeam;
      return makeArticle('gm_hot_seat_watch', {
        category: 'GM HOT SEAT',
        badgeClass: 'badge-red',
        priority: 74,
        relatedOwners: [f.ownerId, safe.ownerId],
        headline: `BLACK MONDAY WATCH: ${tn(f)} Tops the DDSN Hot Seat Meter at ${f.hotSeatScore}/100 (${f.hotSeatStatus})`,
        subhead: `Ownership patience is wearing thin while ${tn(safe)} sits comfortably untouchable at ${safe.hotSeatScore}/100.`,
        pullQuote: `"In this league, you’re either signing a contract extension or updating your resume by Tuesday morning."`,
        stats: [
          { lbl: 'Hottest Seat', val: tn(f).slice(0, 14) },
          { lbl: 'Heat Score', val: `${f.hotSeatScore}/100` },
          { lbl: 'Status', val: f.hotSeatStatus },
          { lbl: 'Safest GM', val: tn(safe).slice(0, 14) }
        ],
        paragraphs: [
          `The DDSN Studio Hot Seat Meter is glowing bright crimson for ${tn(f)}. Factoring in title droughts, recent ELO slippage from peak (${Math.round(f.peakElo)} down to ${Math.round(f.elo)}), lineup efficiency (${f1(f.efficiencyPct)}%), and postseason results, their front-office pressure sits at a scorching ${f.hotSeatScore}/100.`,
          `Meanwhile, ${tn(safe)} enjoys total job security (${safe.hotSeatScore}/100 — ${safe.hotSeatStatus}) after building a sustainable winner that rarely beats itself.`,
          `A single statement upset—or a blockbuster heist on the trade market—can cool a hot seat overnight. Until then, the Black Monday rumors aren’t going anywhere.`
        ]
      });
    },

    // 44. Retroactive Trade Re-Grade ("One Year Later")
    (c) => {
      const tr = c.latestTrade;
      if (!tr || !tr.sides || tr.sides.length < 2) return null;
      const wSide = [...tr.sides].sort((a, b) => b.totalValue - a.totalValue)[0];
      const lSide = [...tr.sides].sort((a, b) => a.totalValue - b.totalValue)[0];
      const wTeam = c.byId[wSide.ownerId], lTeam = c.byId[lSide.ownerId];
      return makeArticle('retroactive_trade_regrade', {
        category: 'TRADE GRADER',
        badgeClass: 'badge-gold',
        priority: 71,
        relatedOwners: [wSide.ownerId, lSide.ownerId],
        headline: `WHO WON THE TRADE? Retroactive Audit Hands ${tn(wTeam)} an "${wSide.grade}" Over ${tn(lTeam)}`,
        subhead: `Counting actual post-trade points and exact drafted rookie picks puts ${tn(wTeam)} ahead by +${f1(tr.fleeceGap)} value points.`,
        pullQuote: `"Every trade looks fair on the day it’s accepted—the Retroactive Grader brings the receipts a year later."`,
        stats: [
          { lbl: 'Trade Winner', val: tn(wTeam).slice(0, 14) },
          { lbl: 'Winner Grade', val: wSide.grade },
          { lbl: 'Other Grade', val: lSide.grade },
          { lbl: 'Net Gap', val: `+${f1(tr.fleeceGap)} pts` }
        ],
        paragraphs: [
          `Nothing ages more ruthlessly in fantasy football than old trade screenshots. Re-grading the ${tr.season} Week ${tr.week} swap between ${tn(wTeam)} and ${tn(lTeam)} using actual post-trade fantasy points—and tracing the exact players selected with traded picks—delivers a clear verdict.`,
          `${tn(wTeam)} walks away with a ${wSide.grade} grade (${f1(wSide.totalValue)} total value from ${wSide.receivedAssets.map((a) => a.label).join(', ')}), while ${tn(lTeam)} settles for a ${lSide.grade} (${f1(lSide.totalValue)} value from ${lSide.receivedAssets.map((a) => a.label).join(', ')}).`,
          `Inspect the full Trade Hub inside the League Desk tab to browse every graded fleece in ${c.data.leagueName} history—or fire up the Social Media Trade Graphic Studio to announce your next deal.`
        ]
      });
    },

    // 45. Waiver Wire Sleeper Target ([LIVE TRENDING])
    (c) => {
      const fa = c.topFreeAgent;
      return makeArticle('waiver_wire_sleeper', {
        category: 'LIVE TRENDING',
        badgeClass: 'badge-green',
        priority: 69,
        headline: fa
          ? `[LIVE TRENDING] Waiver Radar Alert: ${fa.name} (${fa.pos} • ${fa.team || 'FA'}) Is Sitting Unrostered in Your League`
          : `[LIVE TRENDING] Sleeper Waiver Market Heating Up Ahead of Next Claim Run`,
        subhead: fa ? `Added ${(fa.count || 0).toLocaleString()} times across Sleeper in the last 24 hours—and still available as a Free Agent right now.` : `Check the live Sleeper add/drop radar before FAAB waivers process.`,
        pullQuote: `"Leagues aren’t just won in August drafts; one sharp FAAB claim in mid-season can tilt the entire bracket."`,
        stats: [
          { lbl: 'Top FA Target', val: fa ? fa.name.slice(0, 15) : 'Check Radar' },
          { lbl: 'Position', val: fa ? fa.pos : 'FLEX' },
          { lbl: '24h Sleeper Adds', val: fa ? `${(fa.count || 0).toLocaleString()}` : 'Rising' },
          { lbl: 'League Status', val: 'FREE AGENT' }
        ],
        paragraphs: [
          `DDSN’s Live Waiver Radar just cross-referenced Sleeper’s 24-hour global trending feed against every roster in ${c.data.leagueName}—and found live gold sitting untouched on the wire.`,
          `${fa ? `${fa.name} (${fa.pos}, ${fa.team || 'NFL'}) has surged with ${(fa.count || 0).toLocaleString()} adds across Sleeper over the past day yet remains completely unrostered here.` : `Multiple trending flex stashes are currently unowned in your league and ready for immediate claim.`}`,
          `Open the League Desk → Waiver Radar tab to see all 15 trending Free Agents available right now before your rival beats you to the bid.`
        ]
      });
    },

    // 46. Drop Panic Alert
    (c) => {
      const pd = c.topPanicDrop;
      if (!pd) return null;
      const owner = c.byId[pd.ownerId];
      return makeArticle('drop_panic_alert', {
        category: 'PANIC WATCH',
        badgeClass: 'badge-red',
        priority: 63,
        relatedOwners: owner ? [owner.ownerId] : [],
        headline: `PANIC METER: ${pd.name} Is Getting Mass-Dropped Across Sleeper—Should ${tn(owner)} Cut Bait?`,
        subhead: `${(pd.count || 0).toLocaleString()} drops in 24 hours put ${tn(owner)}’s roster spot under the microscope.`,
        pullQuote: `"Holding onto a declining name brand three weeks too long is the silent killer of fantasy depth."`,
        stats: [
          { lbl: 'Panic Watch', val: pd.name.slice(0, 15) },
          { lbl: '24h Drops', val: `${(pd.count || 0).toLocaleString()}` },
          { lbl: 'Current Owner', val: tn(owner).slice(0, 14) },
          { lbl: 'Pos / Team', val: `${pd.pos} • ${pd.team || 'FA'}` }
        ],
        paragraphs: [
          `The global Sleeper market has rendered a harsh verdict over the past 24 hours: ${pd.name} (${pd.pos}) has been dumped by ${(pd.count || 0).toLocaleString()} managers nationwide, landing squarely atop our Panic Watch ticker.`,
          `In ${c.data.leagueName}, ${tn(owner)} is still holding the bag. Sometimes patience pays off when an anxious market overreacts to one quiet game script—and other times you’re just clogging a valuable bench spot with yesterday’s box scores.`,
          `Either way, rival managers are watching closely to see if ${pd.name} hits waivers this week.`
        ]
      });
    },

    // 47. Draft Class Report Card Check-In
    (c) => {
      const cls = (c.data.draftRedrafts || []).find((d) => d.steal) || c.data.draftRedrafts?.[0];
      if (!cls || !cls.steal) return null;
      const stealOwner = c.byId[cls.steal.ownerId];
      return makeArticle('draft_class_report_card', {
        category: 'DRAFT REDRAFT',
        badgeClass: 'badge-blue',
        priority: 64,
        relatedOwners: stealOwner ? [stealOwner.ownerId] : [],
        headline: `REDRAFTING THE ${cls.season} CLASS: ${tn(stealOwner)} Stole ${cls.steal.name} at Pick #${cls.steal.pickNo}`,
        subhead: `Re-ranking the ${cls.season} draft by actual fantasy points produced elevates ${cls.steal.name} to #${cls.steal.redraftRank} overall (+${cls.steal.valueDiff} value jump).`,
        pullQuote: `"Draft grades on draft night are guesses; redraft boards two seasons later are cold, hard truth."`,
        stats: [
          { lbl: 'Class Steal', val: cls.steal.name.slice(0, 15) },
          { lbl: 'Drafted / Redraft', val: `#${cls.steal.pickNo} -> #${cls.steal.redraftRank}` },
          { lbl: 'Pts Produced', val: `${f1(cls.steal.ptsSinceDraft)}` },
          { lbl: 'Class Bust', val: cls.bust ? cls.bust.name.slice(0, 14) : 'None' }
        ],
        paragraphs: [
          `Hindsight is 20/20—and brutally entertaining. Re-grading the ${cls.season} draft class by actual points scored since draft day crowns ${tn(stealOwner)}’s selection of ${cls.steal.name} (Pick #${cls.steal.pickNo}) as the heist of the board, climbing all the way to #${cls.steal.redraftRank} overall.`,
          `${cls.bust ? `Not every early investment aged as gracefully: ${cls.bust.name} (taken at Pick #${cls.bust.pickNo}) has slid to #${cls.bust.redraftRank} in the redraft rankings, reminding everyone how treacherous Round 1 projections can be.` : ''}`,
          `Explore the full color-coded Draft History & Redraft tab to see which GMs consistently strike gold.`
        ]
      });
    },

    // 48. Bench Blunder Hall of Shame ([SATIRE])
    (c) => {
      const f = c.benchBlunderTeam;
      const worst = f.worstBenchBlunder;
      return makeArticle('bench_blunder_satire', {
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-dark',
        priority: 65,
        relatedOwners: [f.ownerId],
        headline: `[SATIRE / LEAGUE WIRE] The Bench Blunder Hall of Shame: ${tn(f)} Has Left ${Math.round(f.careerBenchLeft)} Points Stranded`,
        subhead: worst ? `Lowlight of the archive: leaving ${f1(worst.benchLeft)} optimal points on the bench in ${worst.season} Week ${worst.week}.` : `The best starting lineup in the league might actually be sitting on ${tn(f)}’s bench.`,
        pullQuote: `"If bench points counted toward playoff tiebreakers, ${tn(f)} would already have a statue outside the stadium."`,
        stats: [
          { lbl: 'Career Bench Left', val: `${Math.round(f.careerBenchLeft)} pts` },
          { lbl: 'Efficiency', val: `${f1(f.efficiencyPct)}%` },
          { lbl: 'Worst Blunder', val: worst ? `${f1(worst.benchLeft)} pts` : '—' },
          { lbl: 'Combine IQ', val: `${f.combine?.lineupIQ || 60}/99` }
        ],
        paragraphs: [
          `Every manager has benched a breakout player once or twice. ${tn(f)} has turned it into performance art—leaving an astonishing ${Math.round(f.careerBenchLeft)} career optimal points rotting on the pine (${f1(f.efficiencyPct)}% career efficiency).`,
          `${worst ? `The crown jewel of misery came in ${worst.season} Week ${worst.week}, when ${f1(worst.benchLeft)} extra points watched helplessly from the bench while the active starters scored ${f1(worst.actual)} instead of an optimal ${f1(worst.optimal)}.` : ''}`,
          `Recommendation from the DDSN Satire Desk: next Sunday morning, just close your eyes and click "Auto-Set Optimal."`
        ]
      });
    },

    // 49. League Trade Freeze / Stingy GM Roast ([SATIRE])
    (c) => {
      const stingy = c.stingyGm, shark = c.tradeShark;
      return makeArticle('stingy_gm_roast', {
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-dark',
        priority: 57,
        relatedOwners: [stingy.ownerId, shark.ownerId],
        headline: `[SATIRE / LEAGUE WIRE] Trade Phone Dusty? ${tn(stingy)} Still Guarding Their Roster Like Fort Knox`,
        subhead: `${stingy.tradeCount} career trade(s) compared to ${shark.tradeCount} deals orchestrated by league wheel-and-dealer ${tn(shark)}.`,
        pullQuote: `"Rumors say ${tn(stingy)} once almost accepted a 3rd-round pick swap in 2024, got dizzy, and hit decline."`,
        stats: [
          { lbl: 'Stingiest GM', val: tn(stingy).slice(0, 14) },
          { lbl: 'Career Trades', val: `${stingy.tradeCount}` },
          { lbl: 'Trade Shark', val: tn(shark).slice(0, 14) },
          { lbl: 'Shark Deals', val: `${shark.tradeCount}` }
        ],
        paragraphs: [
          `There are two types of GMs in ${c.data.leagueName}: those who treat Sleeper trade offers like a Wall Street trading floor (${tn(shark)}, ${shark.tradeCount} career trades), and those who treat every incoming offer like a phishing scam (${tn(stingy)}, ${stingy.tradeCount} career trades).`,
          `According to GM Combine telemetry, ${tn(stingy)} grades out at ${stingy.combine?.tradeAggression || 25}/99 in Trade Aggression—preferring homegrown loyalty over blockbuster fireworks.`,
          `Hey, if you draft well, you don’t have to panic-trade. Still, the group chat would appreciate at least one counter-offer before next season.`
        ]
      });
    },

    // 50. All-Time Rivalry Score Settler (Last 5 Meetings)
    (c) => {
      const f = c.topTeam;
      const riv = f.archRival;
      if (!riv) return null;
      const opp = c.byId[riv.oppOwnerId];
      const last5 = (riv.meetings || []).slice(-5);
      const l5Wins = last5.filter((x) => x.pf > x.pa).length;
      return makeArticle('rivalry_last5_settler', {
        category: 'SERIES BREAKDOWN',
        badgeClass: 'badge-rivalry',
        priority: 60,
        isRivalry: true,
        relatedOwners: [f.ownerId, opp?.ownerId].filter(Boolean),
        headline: `SERIES RECEIPTS: Inside the Last ${last5.length} Meetings Between ${tn(f)} and Arch-Rival ${tn(opp)}`,
        subhead: `All-time series sits at ${riv.wins}-${riv.losses}, with ${tn(f)} taking ${l5Wins} of the last ${last5.length} clashes.`,
        pullQuote: `"Memories fade fast in group chat—the H2H Rivalry Matrix never forgets."`,
        stats: [
          { lbl: 'All-Time H2H', val: `${riv.wins}-${riv.losses}` },
          { lbl: `Last ${last5.length}`, val: `${l5Wins}-${last5.length - l5Wins}` },
          { lbl: 'Playoff Clashes', val: `${riv.playoffMeetings}` },
          { lbl: 'Rivalry Score', val: `${f1(riv.rivalryScore)}` }
        ],
        paragraphs: [
          `Whenever ${tn(f)} and ${tn(opp)} start trading barbs, it helps to bring verified receipts. DDSN’s Arch-Rival engine scores this feud at ${f1(riv.rivalryScore)}—fueled by ${riv.total} career meetings and ${riv.playoffMeetings} postseason collision(s).`,
          `Looking specifically at recent form, ${tn(f)} has taken ${l5Wins} of the last ${last5.length} head-to-head battles, outscoring ${tn(opp)} ${f1(riv.pf)} to ${f1(riv.pa)} across the entire all-time series.`,
          `Want to settle another debate? Open the Analytics Lab → Tale of the Tape to compare any two managers side-by-side.`
        ]
      });
    },

    // ==================== 10 DYNASTY OFFSEASON CENTRAL TEMPLATES (#51-#60) ====================

    // 51. Way-Too-Early Next-Season Power Rankings
    (c) => makeArticle('off_way_too_early_rankings', {
      mode: 'offseason',
      category: 'OFFSEASON CENTRAL',
      badgeClass: 'badge-gold',
      priority: 95,
      relatedOwners: [c.topTeam.ownerId, c.secondTeam.ownerId],
      headline: `WAY-TOO-EARLY ${c.data.season + 1} DYNASTY POWER RANKINGS: ${tn(c.topTeam)} Opens on Top`,
      subhead: `Blending returning core age, live ELO, and draft pick capital puts ${tn(c.topTeam)} ahead of ${tn(c.secondTeam)} entering the offseason.`,
      pullQuote: `"Dynasty leagues never sleep—the ${c.data.season + 1} championship race started the second Week 17 ended."`,
      stats: [
        { lbl: '#1 Early Rank', val: tn(c.topTeam).slice(0, 14) },
        { lbl: 'Starter Age', val: `${f1(c.topTeam.avgStarterAge)} yrs` },
        { lbl: '#2 Challenger', val: tn(c.secondTeam).slice(0, 14) },
        { lbl: 'Pick Capital #1', val: tn(c.pickBaron).slice(0, 14) }
      ],
      paragraphs: [
        `The confetti has barely settled on ${c.data.season}, which means it is officially time to overreact to ${c.data.season + 1}. Combining end-of-season ELO, starter age curves, and future draft pick capital, ${tn(c.topTeam)} opens as DDSN’s #1 early contender for ${c.cup}.`,
        `${tn(c.secondTeam)} sits firmly in the #2 slot with the roster firepower to challenge immediately, while ${tn(c.pickBaron)} leads the league in future draft capital (${c.pickBaron.futurePickScore}/100)—giving them the ammunition to leapfrog the middle tier overnight.`,
        `Expect these rankings to swing wildly once NFL Free Agency, the NFL Draft, and spring dynasty trades shake up every depth chart.`
      ]
    }),

    // 52. Rookie Draft Primer: Keys to 1.01
    (c) => {
      const p1 = c.draftOrder[0];
      if (!p1) return null;
      const owner = c.byId[p1.currentOwnerId] || c.byId[p1.originalOwnerId];
      return makeArticle('off_rookie_draft_primer', {
        mode: 'offseason',
        category: 'ROOKIE DRAFT HQ',
        badgeClass: 'badge-gold',
        priority: 92,
        relatedOwners: owner ? [owner.ownerId] : [],
        headline: `ROOKIE DRAFT PRIMER: ${tn(owner)} Holds the Keys to the ${c.data.season + 1} 1.01 Pick`,
        subhead: `${p1.currentOwnerId !== p1.originalOwnerId ? `Acquired via trade from ${p1.teamName}! ` : ''}${p1.reason} puts ${tn(owner)} squarely on the clock.`,
        pullQuote: `"Every contender in the league is about to blow up ${tn(owner)}’s inbox with terrible 3-for-1 trade offers for 1.01."`,
        stats: [
          { lbl: 'On The Clock', val: tn(owner).slice(0, 14) },
          { lbl: 'Pick Slot', val: '1.01' },
          { lbl: 'Draft Rule', val: c.alumniActive ? 'Alumni Linear' : 'Standard' },
          { lbl: 'Pick Status', val: p1.currentOwnerId !== p1.originalOwnerId ? 'TRADED' : 'ORIGINAL' }
        ],
        paragraphs: [
          `Welcome to the most powerful seat in dynasty fantasy football: holding the 1.01 selection. Heading into the ${c.data.season + 1} Rookie Draft, ${tn(owner)} controls the board (${p1.reason}${p1.currentOwnerId !== p1.originalOwnerId ? `, originally belonging to ${p1.teamName}` : ''}).`,
          `The decision tree is classic dynasty theater: stay put and draft the consensus blue-chip franchise cornerstone, or auction the pick at peak pre-draft hype in April for an established superstar plus extra 1st-rounders.`,
          `Inspect the full Rookie Draft Command Center inside Dynasty HQ to see every traded Round 1 slot and each team’s #1 positional need.`
        ]
      });
    },

    // 53. Rebuilder Report Card: Pick War Chests
    (c) => {
      const baron = c.pickBaron;
      const cap = c.data.futureCapital?.byOwner?.[baron.ownerId];
      return makeArticle('off_rebuilder_war_chest', {
        mode: 'offseason',
        category: 'DRAFT CAPITAL',
        badgeClass: 'badge-blue',
        priority: 86,
        relatedOwners: [baron.ownerId],
        headline: `WAR CHEST RANKINGS: ${tn(baron)} Leads All Franchises With ${cap?.firsts || 3} Future First-Round Picks`,
        subhead: `Draft Capital Index (${baron.futurePickScore}/100) makes ${tn(baron)} the undisputed power broker of the offseason.`,
        pullQuote: `"You don’t have to draft all ${cap?.firsts || 3} first-rounders—just owning them lets you dictate the trade market."`,
        stats: [
          { lbl: 'Capital King', val: tn(baron).slice(0, 14) },
          { lbl: 'Future 1sts', val: `${cap?.firsts || 3}` },
          { lbl: 'Future 2nds', val: `${cap?.seconds || 3}` },
          { lbl: 'Capital Index', val: `${baron.futurePickScore}/100` }
        ],
        paragraphs: [
          `If future rookie picks are dynasty currency, ${tn(baron)} is running the central bank. Across the next three draft classes, they control ${cap?.firsts || 3} 1st-round pick(s) and ${cap?.seconds || 3} 2nd-round pick(s), posting a league-best ${baron.futurePickScore}/100 Draft Capital Index.`,
          `Pairing that war chest with an average starter age of ${f1(baron.avgStarterAge)} puts ${tn(baron)} in the driver’s seat for a rapid turnaround—provided they convert early picks into foundational starters instead of reaching for boom-bust fliers.`,
          `Rival contenders who traded away their future 1sts for win-now runs are about to learn just how expensive it is to negotiate with a pick baron.`
        ]
      });
    },

    // 54. The Age Cliff Alarm
    (c) => {
      const old = c.oldestTeam;
      const cliffNames = (old.ageCliffPlayers || []).slice(0, 3).map((p) => `${p.name} (${p.pos}, ${p.age})`).join(', ');
      return makeArticle('off_age_cliff_alarm', {
        mode: 'offseason',
        category: 'AGE CLIFF ALARM',
        badgeClass: 'badge-red',
        priority: 88,
        relatedOwners: [old.ownerId],
        headline: `THE AGE CLIFF ALARM: Is ${tn(old)}’s Championship Window Closing Faster Than They Think?`,
        subhead: `League-oldest ${f1(old.avgStarterAge)} avg starter age and ${old.ageCliffPlayers.length} core veteran(s) crossing red-zone age thresholds.`,
        pullQuote: `"In dynasty, it’s always better to sell a veteran one year too early than one week too late."`,
        stats: [
          { lbl: 'Oldest Core', val: tn(old).slice(0, 14) },
          { lbl: 'Avg Starter Age', val: `${f1(old.avgStarterAge)}` },
          { lbl: 'Cliff Risks', val: `${old.ageCliffPlayers.length} Players` },
          { lbl: '3-Yr Window', val: old.windowForecast.slice(0, 14) }
        ],
        paragraphs: [
          `Father Time remains undefeated—especially against dynasty running backs hitting age 27 and wide receivers crossing 30. DDSN’s Age Cliff Monitor flashes bright red on ${tn(old)}, who carries the league’s oldest starting lineup (${f1(old.avgStarterAge)} years).`,
          `${cliffNames ? `Key veterans flagged on the cliff watch include ${cliffNames}.` : 'Several cornerstone veterans are entering the historical decline band.'} As long as the touchdowns keep flowing, keeping the band together for one more run at ${c.cup} makes sense.`,
          `Just remember the golden rule of dynasty teardowns: waiting until production actually crashes cuts your trade return in half.`
        ]
      });
    },

    // 55. Contender Offseason Blueprint
    (c) => {
      const top = c.topTeam;
      const pos = findStrongWeakPos(top);
      return makeArticle('off_contender_blueprint', {
        mode: 'offseason',
        category: 'BLUEPRINT',
        badgeClass: 'badge-green',
        priority: 83,
        relatedOwners: [top.ownerId],
        headline: `OFFSEASON BLUEPRINT: The One Move ${tn(top)} Must Make to Lock Down ${c.cup} in ${c.data.season + 1}`,
        subhead: `Patching their ${pos.weak} soft spot while protecting their elite ${pos.strong} core turns a contender into a juggernaut.`,
        pullQuote: `"Standing pat after a good season is how favorites get passed by hungry rebuilders."`,
        stats: [
          { lbl: 'Franchise', val: tn(top).slice(0, 14) },
          { lbl: '#1 Priority', val: `Upgrade ${pos.weak}` },
          { lbl: 'Core Strength', val: pos.strong },
          { lbl: 'Window', val: top.windowForecast.slice(0, 14) }
        ],
        paragraphs: [
          `Every top contender enters the offseason with one glaring flaw that everyone in the league notices. For ${tn(top)}, DDSN’s positional telemetry points straight at ${pos.weak} (${pos.weakVal >= 0 ? '+' : ''}${f1(pos.weakVal)} vs. league avg).`,
          `Because they already boast a powerhouse ${pos.strong} unit (+${f1(Math.max(0, pos.strongVal))}) and an ELO rating of ${Math.round(top.elo)}, they don’t need a full overhaul—just one surgical offseason strike using a surplus bench piece or mid-round pick.`,
          `Check the Offseason Readiness Grade inside each Franchise Profile for every team’s automated Top Trade Chip and First Cut Candidate.`
        ]
      });
    },

    // 56. Offseason Trade Rumor Mill ([INSIDER RUMOR])
    (c) => {
      const cont = c.oldestTeam;
      const reb = c.pickBaron.ownerId !== cont.ownerId ? c.pickBaron : c.youthKing;
      return makeArticle('off_trade_rumor_mill', {
        mode: 'offseason',
        category: 'INSIDER RUMOR',
        badgeClass: 'badge-dark',
        priority: 84,
        relatedOwners: [cont.ownerId, reb.ownerId],
        headline: `[INSIDER RUMOR] Spring Hot Stove: ${tn(cont)} and ${tn(reb)} Are Natural Offseason Trade Partners`,
        subhead: `Classic dynasty match: win-now veterans on one side, a massive stockpile of future draft picks on the other.`,
        pullQuote: `"March and April are when championships are quietly built while half the league isn’t checking Sleeper."`,
        stats: [
          { lbl: 'Win-Now Side', val: tn(cont).slice(0, 14) },
          { lbl: 'Pick-Rich Side', val: tn(reb).slice(0, 14) },
          { lbl: 'Rebuilder Cap', val: `${reb.futurePickScore}/100` },
          { lbl: 'Rumor Heat', val: 'WARM' }
        ],
        paragraphs: [
          `The offseason Hot Stove is officially glowing, and two franchises stand out as textbook dance partners: ${tn(cont)} (Starter Age ${f1(cont.avgStarterAge)}, ${cont.windowForecast}) and ${tn(reb)} (${reb.futurePickScore}/100 Draft Capital Index).`,
          `If ${tn(cont)} wants to extend its window by adding youth or liquidating an aging flex piece, ${tn(reb)} has the exact pick ammunition needed to pull off a win-win blockbuster before rookie draft night.`,
          `Fire up the DDSN Interactive Trade Machine to test a 2-team or 3-team mockup and drop the Breaking Trade Graphic straight into group chat.`
        ]
      });
    },

    // 57. Mock Draft Buzz ([INSIDER RUMOR])
    (c) => {
      const p1 = c.draftOrder[0], p2 = c.draftOrder[1], p3 = c.draftOrder[2];
      if (!p1 || !p2) return null;
      return makeArticle('off_mock_draft_buzz', {
        mode: 'offseason',
        category: 'MOCK DRAFT BUZZ',
        badgeClass: 'badge-blue',
        priority: 81,
        relatedOwners: [p1.currentOwnerId, p2.currentOwnerId],
        headline: `[INSIDER RUMOR] Round 1 Mock Draft Buzz: Expect Trade-Up Fireworks Behind ${p1.teamName} and ${p2.teamName}`,
        subhead: `Positional bottlenecks across the top half of Round 1 have playoff teams eyeing aggressive jumps into the top 3.`,
        pullQuote: `"Nobody ever thinks a pick is going to get traded—until the clock hits 2 minutes left and chaos erupts."`,
        stats: [
          { lbl: 'Pick 1.01', val: tn(c.byId[p1.currentOwnerId]).slice(0, 14) },
          { lbl: 'Pick 1.02', val: tn(c.byId[p2.currentOwnerId]).slice(0, 14) },
          { lbl: 'Pick 1.03', val: p3 ? tn(c.byId[p3.currentOwnerId]).slice(0, 14) : '—' },
          { lbl: 'Format', val: c.alumniActive ? 'Alumni Linear' : 'Standard' }
        ],
        paragraphs: [
          `With the top of the ${c.data.season + 1} Rookie Draft board coming into sharp focus—led by ${tn(c.byId[p1.currentOwnerId])} at 1.01 and ${tn(c.byId[p2.currentOwnerId])} at 1.02—smoke screens are already flying across league chat.`,
          `DDSN’s Team Needs Mock Projector inside Dynasty HQ flags multiple playoff contenders sitting at the back of Round 1 with glaring RB/WR age holes—prime candidates to package late 1sts and veterans to leap into the top tier.`,
          `When draft night goes live, switch on DDSN’s Live Draft Day TV Board for 10-second polling updates and instant A+ to F pick grades.`
        ]
      });
    },

    // 58. IR & Taxi Squad Police Blotter ([SATIRE / LEAGUE WIRE])
    (c) => {
      const violators = (c.data.complianceAudit || []).filter((x) => !x.compliant);
      const culprit = violators[0] ? c.byId[violators[0].ownerId] : c.bottomTeam;
      return makeArticle('off_ir_taxi_police', {
        mode: 'offseason',
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-red',
        priority: violators.length ? 85 : 60,
        relatedOwners: culprit ? [culprit.ownerId] : [],
        headline: violators.length
          ? `[SATIRE / LEAGUE WIRE] Roster Police Blotter: ${violators.length} Team(s) Flagged for Illegal IR or Taxi Stashes`
          : `[SATIRE / LEAGUE WIRE] Roster Compliance Miracle: All ${c.data.teamCount} Teams Currently Pass the IR & Taxi Audit`,
        subhead: violators.length
          ? `${tn(culprit)} tops the commissioner’s citation list: "${violators[0].issues[0]}."`
          : `Zero healthy players hiding on IR and zero aged-out veterans squatting on Taxi Squads—enjoy this rare peace.`,
        pullQuote: `"Hiding a completely healthy wide receiver on IR until August is a time-honored dynasty crime."`,
        stats: [
          { lbl: 'Flagged Teams', val: `${violators.length}` },
          { lbl: 'Top Citation', val: violators.length ? tn(culprit).slice(0, 14) : 'All Clean' },
          { lbl: 'Taxi Cap', val: `Yr ${c.data.latestSeason?.taxiYears || 2} Max` },
          { lbl: 'Audit Status', val: violators.length ? 'ACTION REQ' : 'COMPLIANT' }
        ],
        paragraphs: [
          `Nothing gives a dynasty commissioner gray hair faster than offseason roster compliance. DDSN’s live Roster Cutdown, IR & Taxi Squad Auditor just swept every single squad in ${c.data.leagueName}.`,
          `${violators.length ? `Leading the blotter is ${tn(culprit)}, flagged for: ${violators[0].issues.join('; ')}. Expect Sleeper lineup locks—and sarcastic commissioner reminders—until the roster gets trimmed.` : `Miraculously, every manager is currently compliant with roster caps, IR injury tags, and Taxi eligibility rules.`}`,
          `Check Dynasty HQ → Compliance Auditor anytime to see the exact pre-draft cutdown checklist for all ${c.data.teamCount} franchises.`
        ]
      });
    },

    // 59. Hibernating GM Watch ([SATIRE / LEAGUE WIRE])
    (c) => {
      const sleepy = [...c.F].sort((a, b) => (a.tradeCount + a.waiverMoves) - (b.tradeCount + b.waiverMoves))[0] || c.stingyGm;
      const grinder = [...c.F].sort((a, b) => (b.tradeCount + b.waiverMoves) - (a.tradeCount + a.waiverMoves))[0] || c.tradeShark;
      return makeArticle('off_hibernating_gm', {
        mode: 'offseason',
        category: 'SATIRE / LEAGUE WIRE',
        badgeClass: 'badge-dark',
        priority: 72,
        relatedOwners: [sleepy.ownerId, grinder.ownerId],
        headline: `[SATIRE / LEAGUE WIRE] "Who’s Awake?" Meter: ${tn(grinder)} Grinding Moves While ${tn(sleepy)} Hibernates`,
        subhead: `${grinder.tradeCount + grinder.waiverMoves} career transactions vs. ${sleepy.tradeCount + sleepy.waiverMoves}—some managers delete Sleeper until August.`,
        pullQuote: `"Legend has it ${tn(sleepy)} still has unread trade offers sitting in their inbox from two NFL Drafts ago."`,
        stats: [
          { lbl: 'Most Active', val: tn(grinder).slice(0, 14) },
          { lbl: 'Total Moves', val: `${grinder.tradeCount + grinder.waiverMoves}` },
          { lbl: 'Hibernating', val: tn(sleepy).slice(0, 14) },
          { lbl: 'Sleepy Moves', val: `${sleepy.tradeCount + sleepy.waiverMoves}` }
        ],
        paragraphs: [
          `Every dynasty league splits into two distinct species between January and July. First, there is the 24/7 Hot Stove grinder like ${tn(grinder)} (${grinder.tradeCount} trades, ${grinder.waiverMoves} waiver claims), constantly hunting backup RBs and 3rd-round picks.`,
          `Then there is ${tn(sleepy)} (${sleepy.tradeCount} trades, ${sleepy.waiverMoves} waivers), who calmly puts the app on Do Not Disturb until five minutes before the rookie draft clock starts.`,
          `Visit Dynasty HQ → Hot Stove Ledger to track who is actively reshaping their roster right now.`
        ]
      });
    },

    // 60. Defending Champion Post-Mortem & Repeat Odds
    (c) => {
      const lastComplete = [...c.data.seasons].reverse().find((s) => s.isComplete && s.championOwnerId);
      const champ = lastComplete ? c.byId[lastComplete.championOwnerId] : c.topTeam;
      return makeArticle('off_defending_champ_repeat', {
        mode: 'offseason',
        category: 'REPEAT WATCH',
        badgeClass: 'badge-gold',
        priority: 90,
        relatedOwners: champ ? [champ.ownerId] : [],
        headline: `DEFENDING THE CROWN: Can ${tn(champ)} Go Back-to-Back for ${c.cup} in ${c.data.season + 1}?`,
        subhead: `Reigning banner hangs in the rafters—now comes the hardest trick in dynasty: repeating with every rival gunning for you.`,
        pullQuote: `"Winning your first title makes you a champion; going back-to-back makes you a dynasty."`,
        stats: [
          { lbl: 'Reigning Champ', val: tn(champ).slice(0, 14) },
          { lbl: 'Career Titles', val: `${champ.titles}` },
          { lbl: 'Starter Age', val: `${f1(champ.avgStarterAge)} yrs` },
          { lbl: '3-Yr Window', val: champ.windowForecast.slice(0, 14) }
        ],
        paragraphs: [
          `The banner is stitched, the hardware is gleaming in the Trophy Hall, and ${tn(champ)} officially wears the target on their back heading into ${c.data.season + 1}.`,
          `Evaluating their repeat odds through DDSN’s Offseason Readiness model shows an average starter age of ${f1(champ.avgStarterAge)} and a "${champ.windowForecast}" trajectory—giving them a legitimate shot to stay atop the heap if their core stays healthy.`,
          `Every other GM in ${c.data.leagueName} spent all winter building specifically to dethrone ${tn(champ)}. Let the chase begin.`
        ]
      });
    }
  ];

  /* ------------------------------------------------------------------------
     NON-REPEATING SHUFFLE DECK MANAGER (HOME TOP 5 + NEWS TAB 10)
     ------------------------------------------------------------------------ */
  const _deckState = {
    leagueKey: null,
    queue: [],
    allArticles: []
  };

  function generateAllArticles(data, alumniActive) {
    const ctx = buildStoryContext(data, alumniActive);
    const articles = [];

    TEMPLATES.forEach((fn, idx) => {
      try {
        const art = fn(ctx);
        if (!art) return;
        // Filter dynasty-only offseason templates out of non-dynasty leagues
        if (art.mode === 'offseason' && !data.isDynasty) return;
        // Boost offseason templates when league is actually in offseason; slightly lower during active season
        let effPriority = art.priority;
        if (data.isOffseason && art.mode === 'offseason') effPriority += 30;
        if (!data.isOffseason && art.mode === 'offseason') effPriority -= 28;
        articles.push({ ...art, effPriority, templateIndex: idx + 1 });
      } catch (_) {
        /* skip any template missing edge-case data */
      }
    });

    articles.sort((a, b) => b.effPriority - a.effPriority);
    return articles;
  }

  function getHomeTop5(data, alumniActive) {
    const all = generateAllArticles(data, alumniActive);
    return all.slice(0, 5);
  }

  function getNextNewsroomBatch(data, alumniActive, count, forceReset) {
    const batchSize = count || 10;
    const key = `${data.leagueId}_${data.season}_${data.currentWeek}_${alumniActive ? 1 : 0}_${data.isDynasty ? 1 : 0}`;

    if (forceReset || _deckState.leagueKey !== key || !_deckState.allArticles.length) {
      _deckState.leagueKey = key;
      _deckState.allArticles = generateAllArticles(data, alumniActive);
      // First batch leads with highest priority, followed by shuffled remaining templates
      const topLead = _deckState.allArticles.slice(0, 4);
      const rest = shuffle(_deckState.allArticles.slice(4));
      _deckState.queue = [...topLead, ...rest];
    }

    if (_deckState.queue.length < batchSize) {
      // Refill non-repeating shuffle deck seamlessly
      const existingIds = new Set(_deckState.queue.map((a) => a.id));
      const refill = shuffle(_deckState.allArticles.filter((a) => !existingIds.has(a.id)));
      _deckState.queue = [..._deckState.queue, ...refill];
    }

    const batch = _deckState.queue.splice(0, batchSize);
    return {
      articles: batch,
      totalPoolSize: _deckState.allArticles.length,
      remainingInDeck: _deckState.queue.length
    };
  }

  /* ------------------------------------------------------------------------
     DEDICATED GAMECAST MATCHUP SIGNIFICANCE COLUMN
     ------------------------------------------------------------------------ */
  function generateMatchupColumn(data, matchup, alumniActive) {
    if (!matchup) return null;
    const h = data.franchiseMap[matchup.homeOwnerId];
    const a = data.franchiseMap[matchup.awayOwnerId];
    if (!h || !a) return null;

    const h2h = h.h2h[a.ownerId] || { wins: 0, losses: 0, ties: 0, playoffMeetings: 0, closeGames: 0 };
    const fav = matchup.homeProj >= matchup.awayProj ? h : a;
    const dog = fav.ownerId === h.ownerId ? a : h;
    const margin = Math.abs(matchup.homeProj - matchup.awayProj);

    const stakesTags = [];
    if (matchup.isBmfBout) stakesTags.push(`BMF Belt On The Line (Defender: ${tn(data.franchiseMap[matchup.bmfDefenderId])})`);
    if (matchup.isRivalry) stakesTags.push('Official Arch-Rivalry Clash');
    if (matchup.isPlayoff) stakesTags.push(`${matchup.bracketLabel} Elimination Stakes`);
    if (!stakesTags.length) stakesTags.push(`Regular Season Week ${matchup.week} ELO Battle`);

    return {
      headline: `${tn(h)} vs. ${tn(a)}: ${matchup.isBmfBout ? 'BMF Belt & ' : ''}${matchup.bracketLabel} Breakdown`,
      stakesTags,
      paragraphs: [
        `DDSN’s composite Significance Index rates this Week ${matchup.week} tilt at ${Math.round(matchup.significanceScore || 50)}—driven by ${stakesTags.join(' • ')}. Blending weekly starter projections, recent 3-week scoring form (${f1(h.last3Ppg)} vs. ${f1(a.last3Ppg)} PPG), and live ELO (${Math.round(h.elo)} vs. ${Math.round(a.elo)}), ${tn(fav)} opens as a ${f1(margin)}-point favorite.`,
        `All-time, ${tn(h)} leads the series ${h2h.wins}-${h2h.losses}${h2h.ties ? `-${h2h.ties}` : ''} across ${h2h.wins + h2h.losses + h2h.ties} meeting(s), featuring ${h2h.closeGames} single-digit nail-biter(s) and ${h2h.playoffMeetings} postseason clash(es). ${matchup.isRivalry ? `Because these two franchises are officially logged as Arch-Rivals, expect zero mercy and maximum group-chat fallout.` : ''}`,
        `For ${tn(dog)} to pull the upset, they will need to exploit positional ceiling and avoid the bench blunders that swing tight spreads (${f1(h.efficiencyPct)}% vs. ${f1(a.efficiencyPct)}% career lineup efficiency). ${alumniActive && matchup.bracketLabel.includes('1.01') ? 'Remember: under Alumni 1.01 rules, winning this consolation game moves you directly toward the #1 overall rookie pick.' : ''}`
      ]
    };
  }

  /* ------------------------------------------------------------------------
     WEEKLY SPORTSCENTER TUESDAY MORNING RECAP SHOW BUILDER
     ------------------------------------------------------------------------ */
  function buildSportsCenterRecap(data, seasonYear, weekNum) {
    const recaps = data.weeklyRecaps || [];
    const target =
      recaps.find((r) => r.season === Number(seasonYear) && r.week === Number(weekNum)) ||
      recaps[recaps.length - 1];
    if (!target) return null;

    const byId = data.franchiseMap;
    const seasonObj = data.seasons.find((s) => s.season === target.season) || data.latestSeason;
    const wkObj = seasonObj.weeks.find((w) => w.week === target.week);

    // Find Biggest Dud (lowest scoring non-zero starter from a losing or low team)
    let biggestDud = null;
    if (wkObj) {
      wkObj.games.forEach((g) => {
        [
          { oid: g.homeOwnerId, starters: g.homeStarters, ptsMap: g.homePlayersPoints },
          { oid: g.awayOwnerId, starters: g.awayStarters, ptsMap: g.awayPlayersPoints }
        ].forEach((side) => {
          (side.starters || []).forEach((pid) => {
            const p = data.players[pid];
            if (!p || ['K', 'DEF'].includes(p.pos)) return;
            const pts = Number(side.ptsMap?.[pid] || 0);
            if (!biggestDud || pts < biggestDud.pts) {
              biggestDud = { pid, name: p.name, pos: p.pos, pts, ownerId: side.oid };
            }
          });
        });
      });
    }

    const hiOwner = byId[target.highScorer?.ownerId];
    const bmfOwner = byId[target.bmfHolderId];

    return {
      season: target.season,
      week: target.week,
      isPlayoff: target.isPlayoff,
      headline: `${target.season} Week ${target.week} Tuesday Morning SportsCenter Recap`,
      summaryLead: hiOwner
        ? `${tn(hiOwner)} stole the Week ${target.week} spotlight with a ${f1(target.highScorer.pts)}-point explosion, while ${tn(bmfOwner)} closed the week holding the BMF Belt.`
        : `Complete breakdown of ${target.season} Week ${target.week} action.`,
      highScorer: target.highScorer,
      lowScorer: target.lowScorer,
      weekMvp: target.weekMvp,
      biggestDud,
      painfulBench: target.painfulBench,
      closest: target.closest,
      blowout: target.blowout,
      biggestUpset: target.biggestUpset,
      biggestEloSwing: target.biggestEloSwing,
      bmfHolderId: target.bmfHolderId
    };
  }

  /* ------------------------------------------------------------------------
     EXPORT PUBLIC API
     ------------------------------------------------------------------------ */
  global.DDSNNews = {
    TEMPLATE_COUNT: TEMPLATES.length,
    getHomeTop5,
    getNextNewsroomBatch,
    generateAllArticles,
    generateMatchupColumn,
    buildSportsCenterRecap
  };
})(window);
