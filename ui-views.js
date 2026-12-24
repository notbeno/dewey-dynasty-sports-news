/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — MASTER UI & INTERACTIVE VIEW CONTROLLER
   ========================================================================== */

(function (global) {
  'use strict';

  const STATE = {
    data: null,
    alumniActive: false,
    demoAsDynasty: true,
    tab: 'home',
    subTab: {},
    selectedFranchiseId: null,
    selectedMatchupId: null,
    selectedSeason: null,
    selectedRecapWeek: null,
    rankingMode: 'current', // 'current' | 'alltime'
    trophyFilters: { award: 'all', season: 'all', team: 'all' },
    newsBatch: null,
    playoffOverrides: {},
    filmResult: null,
    tapeA: null,
    tapeB: null,
    wrappedSlide: 0,
    raceTimer: null,
    raceIndex: 0,
    draftPollTimer: null,
    draftPollActive: false,
    tvTimer: null,
    tvProgressTimer: null,
    tvPaused: false,
    tvSlide: 0,
    tradeMachine: {
      teamCount: 2,
      teams: [null, null, null],
      assets: [[], [], []],
      badge: 'BREAKING TRADE',
      ratio: '1:1'
    }
  };

  const SUBNAVS = {
    news: [
      { id: 'feed', label: 'Newsroom (10 Refreshable)' },
      { id: 'sportscenter', label: 'SportsCenter Tuesday Recap' }
    ],
    matchups: [
      { id: 'slate', label: 'Current Slate & Gamecast' },
      { id: 'brackets', label: 'Playoff Brackets & Draft Order' },
      { id: 'chronicle', label: 'Week-by-Week Chronicle' }
    ],
    sportsbook: [
      { id: 'lines', label: 'Vegas & Kalshi Lines + Bankroll' },
      { id: 'futures', label: 'Playoff & Offseason Futures' },
      { id: 'machine', label: 'Playoff & 1.01 Machine' },
      { id: 'filmroom', label: '10k Cross-Era Film Room' }
    ],
    trophies: [
      { id: 'hall', label: 'Trophy Hall (14 Awards)' },
      { id: 'rafters', label: 'Arena Championship Rafters' },
      { id: 'bmf', label: 'BMF Belt Lineage' }
    ],
    legacy: [
      { id: 'alltime', label: 'League All-Time Roster' },
      { id: 'hof', label: 'Hall of Fame Wing' },
      { id: 'probowl', label: 'Dual Pro Bowls' },
      { id: 'records', label: 'League Record Book' },
      { id: 'wrapped', label: 'Season Wrapped Special' }
    ],
    analytics: [
      { id: 'elo', label: 'ELO Timeline & Bar-Chart Race' },
      { id: 'h2h', label: 'H2H Rivalry Matrix & Tape' },
      { id: 'swapper', label: 'Schedule Swapper (What-If)' },
      { id: 'efficiency', label: 'Luck, Efficiency & Clutch' },
      { id: 'positional', label: 'Positional War Room' }
    ],
    transactions: [
      { id: 'trades', label: 'Retroactive Trade Grader & Hub' },
      { id: 'trade_machine', label: 'Trade Machine & Graphic Studio' },
      { id: 'waivers', label: 'Live Waiver Radar & FAAB' },
      { id: 'drafts', label: 'Draft Boards, Redraft & Live TV' }
    ],
    dynasty: [
      { id: 'command', label: 'Rookie Draft HQ & Team Needs' },
      { id: 'capital', label: 'Pick Capital & Age Cliff Quadrant' },
      { id: 'compliance', label: 'IR/Taxi Auditor & NFL Buzz' },
      { id: 'hotstove', label: 'Offseason Hot Stove & Activity' }
    ]
  };

  /* ------------------------------------------------------------------------
     UTILITIES
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function f1(n) { return (Number(n) || 0).toFixed(1); }
  function f2(n) { return (Number(n) || 0).toFixed(2); }

  function qBtn(formulaKey) {
    return `<button class="formula-badge" type="button" data-formula="${esc(formulaKey)}" title="View stat formula">?</button>`;
  }

  function toast(msg, type) {
    const stack = $('ddsn-toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast-item ${type || ''}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function setLoader(visible, pct, text) {
    const bar = $('ddsn-loader');
    if (!bar) return;
    bar.classList.toggle('hidden', !visible);
    if (visible) {
      $('loader-fill').style.width = `${Math.max(5, Math.min(100, pct || 10))}%`;
      $('loader-status-text').textContent = text || 'Loading…';
    }
  }

  function ownerName(ownerId, forArticle) {
    const f = STATE.data?.franchiseMap?.[ownerId];
    if (!f) return 'Unknown Team';
    return forArticle ? f.teamName : f.displayName;
  }

  function getSubTab(tab) {
    const list = SUBNAVS[tab];
    if (!list || !list.length) return null;
    if (!STATE.subTab[tab]) STATE.subTab[tab] = list[0].id;
    return STATE.subTab[tab];
  }

  function stopTimers() {
    if (STATE.raceTimer) { clearInterval(STATE.raceTimer); STATE.raceTimer = null; }
    if (STATE.draftPollTimer) { clearInterval(STATE.draftPollTimer); STATE.draftPollTimer = null; STATE.draftPollActive = false; }
  }

  /* ------------------------------------------------------------------------
     INITIALIZATION & URL PARAMS AUTO-LOAD
     ------------------------------------------------------------------------ */
  async function init() {
    bindGlobalChrome();

    const params = new URLSearchParams(global.location.search);
    if (params.get('alumni') === '1') {
      STATE.alumniActive = true;
      $('toggle-alumni').checked = true;
    }
    if (params.get('tab')) STATE.tab = params.get('tab');

    const urlLeague = params.get('league');
    if (urlLeague && urlLeague !== 'demo') {
      $('sleeper-input').value = urlLeague;
      await handleSleeperLoad(urlLeague);
    } else {
      loadDemo(true);
    }
  }

  function loadDemo(asDynasty) {
    STATE.demoAsDynasty = asDynasty !== false;
    setLoader(true, 60, 'Hydrating DDSN 4-Season Demo League…');
    const data = global.DDSNEngine.buildDemoLeague(STATE.demoAsDynasty);
    applyLoadedData(data);
    setLoader(false);
    toast(`Loaded ${data.leagueName} (${data.formatLabel})`, 'success');
  }

  async function handleSleeperLoad(inputVal) {
    const raw = String(inputVal || $('sleeper-input').value || '').trim();
    if (!raw) {
      toast('Enter a Sleeper username or League ID first.');
      return;
    }

    const isNumericId = /^\d{8,}$/.test(raw);
    try {
      setLoader(true, 10, isNumericId ? 'Connecting to Sleeper League ID…' : `Looking up Sleeper user "${raw}"…`);
      if (isNumericId) {
        $('user-league-picker').classList.add('hidden');
        const data = await global.DDSNEngine.loadSleeperLeague(raw, (p, m) => setLoader(true, p, m));
        applyLoadedData(data);
        setLoader(false);
        toast(`Loaded ${data.leagueName} (${data.seasons.length} season(s))`, 'success');
      } else {
        const res = await global.DDSNEngine.lookupSleeperUserLeagues(raw);
        if (!res.user || !res.leagues.length) {
          setLoader(false);
          toast(`No Sleeper leagues found for "${raw}". Try a League ID.`);
          return;
        }
        const picker = $('user-league-picker');
        picker.innerHTML = res.leagues.map((l) =>
          `<option value="${esc(l.league_id)}">${esc(l.season)} • ${esc(l.name)} (${l.total_rosters || 12}T)</option>`
        ).join('');
        picker.classList.remove('hidden');
        const firstId = res.leagues[0].league_id;
        const data = await global.DDSNEngine.loadSleeperLeague(firstId, (p, m) => setLoader(true, p, m));
        applyLoadedData(data);
        setLoader(false);
        toast(`Loaded ${data.leagueName} for @${res.user.display_name}`, 'success');
      }
    } catch (err) {
      setLoader(false);
      toast(err.message || 'Failed to load Sleeper league.');
    }
  }

  function applyLoadedData(data) {
    stopTimers();
    STATE.data = data;
    STATE.selectedSeason = data.season;
    STATE.selectedRecapWeek = data.currentWeek;
    STATE.selectedFranchiseId = data.standingsCurrentElo[0]?.ownerId || data.franchises[0]?.ownerId;
    STATE.selectedMatchupId = data.currentMatchups[0]?.matchupId || null;
    STATE.tapeA = data.standingsCurrentElo[0]?.ownerId || null;
    STATE.tapeB = data.standingsCurrentElo[1]?.ownerId || STATE.tapeA;
    STATE.playoffOverrides = {};
    STATE.filmResult = null;
    STATE.tradeMachine.teams = [
      data.franchises[0]?.ownerId || null,
      data.franchises[1]?.ownerId || null,
      data.franchises[2]?.ownerId || null
    ];
    STATE.tradeMachine.assets = [[], [], []];

    // Auto-grade pending virtual sportsbook tickets against latest Sleeper scores
    const gradeRes = global.DDSNSportsbook.autoGradeTickets(data);
    if (gradeRes.gradedCount > 0) {
      toast(`Auto-graded ${gradeRes.gradedCount} Sportsbook ticket(s)! Balance: $${gradeRes.state.balance.toFixed(2)}`, 'success');
    }

    // Refresh newsroom shuffle deck
    STATE.newsBatch = global.DDSNNews.getNextNewsroomBatch(data, STATE.alumniActive, 10, true);

    // Update Chrome badges & dynasty tab gating
    $('league-meta-pill').textContent = `${data.formatLabel.toUpperCase()} • ${data.teamCount}-TEAM • ${data.season}${data.inPlayoffs ? ' PLAYOFFS' : (data.isOffseason ? ' OFFSEASON' : ` WK ${data.currentWeek}`)}`;
    $('nav-item-dynasty').classList.toggle('hidden', !data.isDynasty);
    $('btn-demo-format').classList.toggle('hidden', data.source !== 'demo');
    $('btn-demo-format').textContent = `Demo: ${data.isDynasty ? 'Dynasty' : 'Redraft'}`;

    if (!data.isDynasty && STATE.tab === 'dynasty') STATE.tab = 'home';

    syncAlumniBanner();
    renderTicker();
    renderNavState();
    renderView();
  }

  function syncAlumniBanner() {
    const banner = $('alumni-banner');
    banner.classList.toggle('hidden', !STATE.alumniActive);
    if (STATE.alumniActive && STATE.data) {
      const n = STATE.data.teamCount;
      const p = STATE.data.playoffTeams;
      $('alumni-banner-text').innerHTML =
        `Championship Hardware: <strong>The Alumni Cup</strong> &nbsp;|&nbsp; Linear Draft Order (${n}-Team): ` +
        `Consolation <strong>${p + 1}th/${p + 2}th = 1.01/1.02</strong> through last place = <strong>1.${String(n - p).padStart(2, '0')}</strong>, ` +
        `Winners Bracket Reversed = <strong>1.${String(n - p + 1).padStart(2, '0')}–1.${String(n).padStart(2, '0')}</strong>.`;
    }
  }

  /* ------------------------------------------------------------------------
     GLOBAL CHROME EVENT BINDINGS
     ------------------------------------------------------------------------ */
  function bindGlobalChrome() {
    // Primary nav tabs
    document.querySelectorAll('[data-tab]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = el.getAttribute('data-tab');
        if (!tab) return;
        if (tab === 'dynasty' && STATE.data && !STATE.data.isDynasty) {
          toast('Dynasty HQ is available exclusively for Dynasty leagues.');
          return;
        }
        navigate(tab);
        $('primary-nav-links').classList.remove('open');
      });
    });

    $('btn-mobile-menu').addEventListener('click', () => {
      const open = $('primary-nav-links').classList.toggle('open');
      $('btn-mobile-menu').setAttribute('aria-expanded', String(open));
    });

    $('btn-load-sleeper').addEventListener('click', () => handleSleeperLoad());
    $('sleeper-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSleeperLoad();
    });
    $('user-league-picker').addEventListener('change', (e) => {
      if (e.target.value) handleSleeperLoad(e.target.value);
    });
    $('btn-load-demo').addEventListener('click', () => loadDemo(STATE.demoAsDynasty));
    $('btn-demo-format').addEventListener('click', () => loadDemo(!STATE.demoAsDynasty));

    // Independent Alumni 1.01 Switch
    $('toggle-alumni').addEventListener('change', (e) => {
      STATE.alumniActive = e.target.checked;
      syncAlumniBanner();
      if (STATE.data) {
        STATE.newsBatch = global.DDSNNews.getNextNewsroomBatch(STATE.data, STATE.alumniActive, 10, true);
        renderTicker();
        renderView();
      }
      toast(STATE.alumniActive ? 'Alumni League 1.01 Rules & Alumni Cup Enabled' : 'Standard League Rules Enabled');
    });

    // Share Link button
    $('btn-share-link').addEventListener('click', () => {
      const url = new URL(global.location.href);
      url.searchParams.set('league', STATE.data?.source === 'sleeper' ? STATE.data.leagueId : 'demo');
      url.searchParams.set('alumni', STATE.alumniActive ? '1' : '0');
      url.searchParams.set('tab', STATE.tab);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url.toString()).then(() => toast('Direct DDSN league link copied for group chat!', 'success'));
      } else {
        prompt('Copy DDSN share link:', url.toString());
      }
    });

    // Graphics Studio Quick Drawer
    $('btn-graphics-hub').addEventListener('click', openGraphicsStudioDrawer);

    // Studio TV Fullscreen Mode
    $('btn-studio-tv').addEventListener('click', openStudioTV);
    $('btn-tv-exit').addEventListener('click', closeStudioTV);
    $('btn-tv-pause').addEventListener('click', () => {
      STATE.tvPaused = !STATE.tvPaused;
      $('btn-tv-pause').textContent = STATE.tvPaused ? 'Resume' : 'Pause';
    });
    $('btn-tv-next').addEventListener('click', () => {
      STATE.tvSlide = (STATE.tvSlide + 1) % 4;
      renderStudioTVSlide();
    });

    // Modal & Drawer Close
    $('btn-close-modal').addEventListener('click', closeModal);
    $('ddsn-modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('ddsn-modal-backdrop')) closeModal();
    });
    $('btn-close-drawer').addEventListener('click', closeDrawer);
    $('ddsn-drawer-backdrop').addEventListener('click', (e) => {
      if (e.target === $('ddsn-drawer-backdrop')) closeDrawer();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeModal(); closeDrawer(); closeStudioTV(); }
    });

    // Ticker week switcher
    $('ticker-week-select').addEventListener('change', (e) => renderTicker(e.target.value));

    // Global Spotlight Search
    const searchInput = $('global-search-input');
    const searchDrop = $('spotlight-search-dropdown');
    searchInput.addEventListener('input', () => renderSpotlightSearch(searchInput.value));
    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) renderSpotlightSearch(searchInput.value);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-shell')) searchDrop.classList.add('hidden');
    });

    // Delegated click handler for universal click-to-inspect elements (?, player, team, trophy, article)
    document.addEventListener('click', (e) => {
      const fBtn = e.target.closest('[data-formula]');
      if (fBtn) { e.stopPropagation(); openFormulaModal(fBtn.getAttribute('data-formula')); return; }

      const pEl = e.target.closest('[data-inspect-player]');
      if (pEl) { e.stopPropagation(); openPlayerModal(pEl.getAttribute('data-inspect-player')); return; }

      const tEl = e.target.closest('[data-inspect-team]');
      if (tEl) {
        e.stopPropagation();
        STATE.selectedFranchiseId = tEl.getAttribute('data-inspect-team');
        navigate('franchises');
        return;
      }

      const mEl = e.target.closest('[data-open-matchup]');
      if (mEl) {
        e.stopPropagation();
        STATE.selectedMatchupId = mEl.getAttribute('data-open-matchup');
        STATE.subTab.matchups = 'slate';
        navigate('matchups');
        return;
      }

      const trEl = e.target.closest('[data-inspect-trophy]');
      if (trEl) {
        e.stopPropagation();
        const [season, awardId] = trEl.getAttribute('data-inspect-trophy').split('::');
        openTrophyModal(Number(season), awardId);
      }
    });
  }

  function navigate(tab, sub) {
    stopTimers();
    STATE.tab = tab;
    if (sub) STATE.subTab[tab] = sub;
    renderNavState();
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderNavState() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === STATE.tab);
    });
    const subList = SUBNAVS[STATE.tab];
    const bar = $('ddsn-subnav');
    const inner = $('subnav-inner');
    if (!subList || !subList.length) {
      bar.classList.add('hidden');
      return;
    }
    const activeSub = getSubTab(STATE.tab);
    bar.classList.remove('hidden');
    inner.innerHTML = subList.map((s) =>
      `<button class="subnav-btn ${s.id === activeSub ? 'active' : ''}" type="button" data-subnav="${esc(s.id)}">${esc(s.label)}</button>`
    ).join('');
    inner.querySelectorAll('[data-subnav]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimers();
        STATE.subTab[STATE.tab] = b.getAttribute('data-subnav');
        renderNavState();
        renderView();
      });
    });
  }

  /* ------------------------------------------------------------------------
     SMART SCOREBOARD / LAST-WEEK FINAL / OFFSEASON WIRE TICKER
     ------------------------------------------------------------------------ */
  function renderTicker(overrideWeek) {
    const d = STATE.data;
    if (!d) return;
    const sel = $('ticker-week-select');
    const dot = $('ticker-live-dot');
    const lbl = $('ticker-mode-label');
    const track = $('ticker-track');

    // Populate week dropdown once per league load
    const wks = d.latestSeason.weeks || [];
    const curVal = overrideWeek || sel.value || 'current';
    sel.innerHTML = `<option value="current">${d.isOffseason ? 'Offseason Wire' : (d.tickerShowingPrevWeek ? `WK ${d.tickerWeekObj?.week} Final` : `WK ${d.currentWeek} Live`)}</option>` +
      wks.slice().reverse().map((w) => `<option value="${w.week}">Week ${w.week}${w.isPlayoff ? ' (PO)' : ''}</option>`).join('');
    sel.value = curVal === 'current' ? 'current' : String(curVal);

    // Dynasty Offseason Wire Mode
    if (d.isOffseason && curVal === 'current' && d.isDynasty) {
      dot.className = 'live-dot idle';
      lbl.textContent = 'OFFSEASON WIRE';
      const order = d.getDraftOrder(d.season, STATE.alumniActive).slice(0, 4);
      const bmf = d.franchiseMap[d.bmf?.holderId];
      const lastChamp = d.franchiseMap[d.latestSeason.championOwnerId];
      const chips = [
        { k: 'REIGNING CHAMPION', t: `${lastChamp ? lastChamp.displayName : 'TBD'} (${STATE.alumniActive ? 'Alumni Cup' : 'Champion'})` },
        { k: 'BMF BELT HOLDER', t: bmf ? `${bmf.displayName} (${bmf.bmfDefenses} Defenses)` : 'Lineal Title' },
        ...order.map((o) => ({ k: `ROOKIE PICK ${o.pickCode}`, t: `${ownerName(o.currentOwnerId)}${o.currentOwnerId !== o.originalOwnerId ? ` (via ${o.teamName})` : ''}` })),
        { k: 'OFFSEASON COUNTDOWN', t: 'NFL Free Agency (Mar) • NFL Draft (Apr) • Week 1 (Sep)' }
      ];
      track.innerHTML = chips.map((c) => `
        <div class="ticker-wire-chip">
          <span class="ticker-wire-kicker">${esc(c.k)}</span>
          <span class="ticker-wire-text">${esc(c.t)}</span>
        </div>`).join('');
      return;
    }

    // Scoreboard Mode (automatically shows Last Week Final if current week is 0-0)
    let wkObj = d.tickerWeekObj;
    if (curVal !== 'current') {
      wkObj = wks.find((w) => w.week === Number(curVal)) || wkObj;
    }
    const showingPrev = curVal === 'current' && d.tickerShowingPrevWeek;
    dot.className = showingPrev || d.isComplete ? 'live-dot idle' : 'live-dot pulse';
    lbl.textContent = showingPrev ? `WK ${wkObj?.week} FINAL` : (d.inPlayoffs ? `WK ${wkObj?.week} PLAYOFFS` : `WK ${wkObj?.week} LIVE`);

    const games = (wkObj?.games || []).filter((g) => !g.isBye);
    if (!games.length) {
      track.innerHTML = `<div class="ticker-placeholder">No matchups logged for Week ${wkObj?.week || d.currentWeek}.</div>`;
      return;
    }

    track.innerHTML = games.map((g) => {
      const enriched = d.currentMatchups.find((m) => String(m.matchupId) === String(g.matchupId) && m.week === g.week);
      const isRiv = enriched?.isRivalry;
      const isBmf = g.isBmfBout || enriched?.isBmfBout;
      const hWin = g.homePoints > g.awayPoints;
      const aWin = g.awayPoints > g.homePoints;
      const statusTag = showingPrev || g.week < d.currentWeek || d.isComplete ? `WK ${g.week} FINAL` : (g.isPlayoff ? 'PLAYOFF LIVE' : `WK ${g.week}`);
      return `
        <div class="ticker-card ${isBmf ? 'ticker-card-bmf' : (isRiv ? 'ticker-card-rivalry' : '')}" data-open-matchup="${esc(g.matchupId)}">
          <div class="ticker-meta-row">
            <span>${esc(statusTag)}</span>
            ${isBmf ? '<span class="ticker-tag-bmf">BMF BOUT</span>' : (isRiv ? '<span class="ticker-tag-hot">RIVALRY</span>' : '')}
          </div>
          <div class="ticker-team-row ${hWin ? 'winner' : ''}">
            <span class="ticker-team-name">${esc(ownerName(g.homeOwnerId))}</span>
            <span class="ticker-score">${f2(g.homePoints)}</span>
          </div>
          <div class="ticker-team-row ${aWin ? 'winner' : ''}">
            <span class="ticker-team-name">${esc(ownerName(g.awayOwnerId))}</span>
            <span class="ticker-score">${f2(g.awayPoints)}</span>
          </div>
        </div>`;
    }).join('');
  }

  /* ------------------------------------------------------------------------
     GLOBAL SPOTLIGHT SEARCH
     ------------------------------------------------------------------------ */
  function renderSpotlightSearch(query) {
    const drop = $('spotlight-search-dropdown');
    const q = String(query || '').trim().toLowerCase();
    if (!q || !STATE.data) {
      drop.classList.add('hidden');
      return;
    }
    const d = STATE.data;
    const teamHits = d.franchises.filter((f) =>
      f.displayName.toLowerCase().includes(q) ||
      f.teamName.toLowerCase().includes(q) ||
      f.accountName.toLowerCase().includes(q) ||
      (f.mainTitle || '').toLowerCase().includes(q)
    ).slice(0, 5);

    const playerHits = Object.values(d.playerCareerMap || {})
      .filter((p) => p.name.toLowerCase().includes(q) || (p.pos || '').toLowerCase() === q)
      .sort((a, b) => b.totalPts - a.totalPts)
      .slice(0, 6);

    const awardHits = Object.values(global.DDSNArt.TROPHY_CATALOG)
      .filter((a) => a.name.toLowerCase().includes(q) || a.alumniName.toLowerCase().includes(q))
      .slice(0, 4);

    let html = '';
    if (teamHits.length) {
      html += `<div class="search-group-hdr">Franchises</div>` + teamHits.map((f) => `
        <button class="search-result-item" type="button" data-inspect-team="${esc(f.ownerId)}">
          <div><div class="search-result-main">${esc(f.displayName)}</div><div class="search-result-sub">@${esc(f.accountName)} • ${esc(f.mainTitle)}</div></div>
          <span class="badge badge-silver">ELO ${Math.round(f.elo)}</span>
        </button>`).join('');
    }
    if (playerHits.length) {
      html += `<div class="search-group-hdr">Players</div>` + playerHits.map((p) => `
        <button class="search-result-item" type="button" data-inspect-player="${esc(p.playerId)}">
          <div><div class="search-result-main">${esc(p.name)}</div><div class="search-result-sub">${esc(p.pos)} • ${esc(p.team || 'FA')}</div></div>
          <span class="badge badge-blue">${f1(p.totalPts)} pts</span>
        </button>`).join('');
    }
    if (awardHits.length) {
      html += `<div class="search-group-hdr">Trophies &amp; Awards</div>` + awardHits.map((a) => `
        <button class="search-result-item" type="button" data-search-award="${esc(a.id)}">
          <div><div class="search-result-main">${esc(STATE.alumniActive ? a.alumniName : a.name)}</div><div class="search-result-sub">${esc(a.description.slice(0, 56))}…</div></div>
          <span class="badge badge-gold">Trophy</span>
        </button>`).join('');
    }

    drop.innerHTML = html || `<div style="padding:14px;color:var(--text-muted);font-size:12px;">No matches for "${esc(query)}".</div>`;
    drop.classList.remove('hidden');

    drop.querySelectorAll('[data-search-award]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.trophyFilters.award = btn.getAttribute('data-search-award');
        drop.classList.add('hidden');
        navigate('trophies', 'hall');
      });
    });
  }

  /* ------------------------------------------------------------------------
     MAIN VIEW ROUTER
     ------------------------------------------------------------------------ */
  function renderView() {
    if (!STATE.data) return;
    const root = $('ddsn-view-root');
    const tab = STATE.tab;
    const sub = getSubTab(tab);

    switch (tab) {
      case 'home': renderHomeView(root); break;
      case 'news': renderNewsView(root, sub); break;
      case 'matchups': renderMatchupsView(root, sub); break;
      case 'rankings': renderRankingsView(root); break;
      case 'sportsbook': renderSportsbookView(root, sub); break;
      case 'trophies': renderTrophiesView(root, sub); break;
      case 'franchises': renderFranchisesView(root); break;
      case 'legacy': renderLegacyView(root, sub); break;
      case 'analytics': renderAnalyticsView(root, sub); break;
      case 'transactions': renderTransactionsView(root, sub); break;
      case 'dynasty': renderDynastyView(root, sub); break;
      default: renderHomeView(root);
    }
  }

  /* ========================================================================
     1. HOME VIEW — AUTHENTIC ESPN 3-COLUMN FRONT PAGE (TOP 5 PRIORITY STORIES)
     ======================================================================== */
  function renderHomeView(root) {
    const d = STATE.data;
    const top5 = global.DDSNNews.getHomeTop5(d, STATE.alumniActive);
    const lead = top5[0];
    const secondary = top5.slice(1, 5);
    const futures = global.DDSNSportsbook.buildFuturesMarkets(d, STATE.alumniActive);
    const champFut = futures.markets[0];
    const bmfHolder = d.franchiseMap[d.bmf?.holderId];
    const marquee = d.currentMatchups[0];

    root.innerHTML = `
      <div class="espn-home-grid">
        <!-- LEFT RAIL: LIVE SCOREBOARD, FUTURES & BMF BELT -->
        <aside class="home-left-rail">
          <div class="ddsn-card anim-reveal stagger-1">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker">${d.inPlayoffs ? 'PLAYOFF FUTURES' : (d.isOffseason ? 'WAY-TOO-EARLY' : 'TITLE ODDS')}</span>
                <h2 class="card-title">${esc(STATE.alumniActive ? 'Alumni Cup Odds' : 'Title Futures')}</h2>
              </div>
              <button class="btn-small" type="button" data-go="sportsbook:futures">Full Board</button>
            </div>
            <div class="card-body" style="padding:10px 14px;">
              ${(champFut?.entries || []).slice(0, 6).map((e) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border-subtle);cursor:pointer;" data-inspect-team="${esc(e.ownerId)}">
                  <div>
                    <div style="font-weight:700;font-size:12px;">${esc(e.label)}</div>
                    <div style="font-size:10px;color:var(--text-muted);">${e.status === 'ALIVE' ? `${e.kalshiCents}¢ Kalshi` : e.status}</div>
                  </div>
                  <span class="badge ${e.status === 'ALIVE' ? 'badge-green' : 'badge-silver'}">
                    ${e.americanOdds != null ? global.DDSNSportsbook.formatAmerican(e.americanOdds) : 'OUT'}
                  </span>
                </div>`).join('')}
            </div>
          </div>

          <div class="ddsn-card ddsn-card-dark anim-reveal stagger-2" style="cursor:pointer;" data-go="trophies:bmf">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker" style="color:#e7c86b;">LINEAL CHAMPION</span>
                <h2 class="card-title" style="color:#fff;">BMF Belt</h2>
              </div>
              <span class="badge badge-bmf">UFC LINEAL</span>
            </div>
            <div class="card-body" style="text-align:center;">
              <div class="metallic-sheen" style="height:105px;margin-bottom:8px;">
                ${global.DDSNArt.renderBmfBeltSVG({ holderName: bmfHolder ? bmfHolder.displayName : 'TBD' })}
              </div>
              <div style="font-family:var(--font-display);font-size:22px;font-weight:800;">${esc(bmfHolder ? bmfHolder.displayName : 'TBD')}</div>
              <div style="font-size:11px;color:#cbd5e1;">${bmfHolder ? `${bmfHolder.bmfDefenses} Defense(s) • ${bmfHolder.bmfWeeksHeld} Career Wks` : ''}</div>
            </div>
          </div>

          <div class="ddsn-card anim-reveal stagger-3">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker">LIVE POWER</span>
                <h2 class="card-title">Top 5 ELO ${qBtn('current_elo')}</h2>
              </div>
              <button class="btn-small" type="button" data-go="rankings">All ${d.teamCount}</button>
            </div>
            <div class="card-body" style="padding:8px 14px;">
              ${d.standingsCurrentElo.slice(0, 5).map((f, i) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border-subtle);cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="rank-num" style="width:18px;font-size:15px;">${i + 1}</span>
                    <span style="font-weight:700;font-size:12px;">${esc(f.displayName)}</span>
                  </div>
                  <span style="font-family:var(--font-display);font-weight:800;font-size:16px;">${Math.round(f.elo)}</span>
                </div>`).join('')}
            </div>
          </div>
        </aside>

        <!-- CENTER COLUMN: HERO LEAD STORY + 4 PRIORITY ARTICLES (TOP 5) -->
        <section>
          ${lead ? `
            <article class="hero-article anim-reveal" data-open-article="${esc(lead.id)}">
              <div class="hero-article-banner ${lead.isBmf ? 'bmf-hero' : (d.isOffseason ? 'offseason-hero-bg' : '')}">
                <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                  <span class="badge ${esc(lead.badgeClass)}">${esc(lead.category)}</span>
                  ${lead.isBmf ? '<span class="badge badge-bmf">BMF TITLE BOUT</span>' : ''}
                  ${lead.isRivalry ? '<span class="badge badge-rivalry">ARCH-RIVALRY</span>' : ''}
                  <span style="font-size:11px;color:#cbd5e1;font-weight:700;">DDSN TOP STORY • ${esc(d.leagueName)}</span>
                </div>
                <h1 class="hero-headline">${esc(lead.headline)}</h1>
                <p class="hero-subhead">${esc(lead.subhead)}</p>
              </div>
              <div class="hero-body">
                <div class="article-byline">
                  <span>${esc(lead.writer)}</span>
                  <span>•</span>
                  <span>Season ${d.season} • Week ${d.currentWeek}</span>
                </div>
                <div class="article-prose">
                  <p>${esc(lead.paragraphs[0] || '')}</p>
                </div>
                ${lead.pullQuote ? `<blockquote class="article-pullquote">${esc(lead.pullQuote)}</blockquote>` : ''}
                ${lead.stats.length ? `
                  <div class="article-stat-strip">
                    ${lead.stats.map((s) => `<div><div class="stat-callout-val">${esc(s.val)}</div><div class="stat-callout-lbl">${esc(s.lbl)}</div></div>`).join('')}
                  </div>` : ''}
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
                  <span style="font-size:12px;font-weight:700;color:var(--ddsn-blue);">Read Full Column &rarr;</span>
                  ${lead.matchupId ? `<button class="btn-small" type="button" data-open-matchup="${esc(lead.matchupId)}">Open Gamecast</button>` : ''}
                </div>
              </div>
            </article>` : ''}

          <div class="news-grid-2">
            ${secondary.map((art, i) => `
              <article class="news-card anim-reveal stagger-${i + 1}" data-open-article="${esc(art.id)}">
                <div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;">
                    <span class="badge ${esc(art.badgeClass)}">${esc(art.category)}</span>
                    ${art.isBmf ? '<span class="badge badge-bmf">BMF</span>' : ''}
                    ${art.isRivalry ? '<span class="badge badge-rivalry">RIVALRY</span>' : ''}
                  </div>
                  <h3>${esc(art.headline)}</h3>
                  <p>${esc(art.subhead)}</p>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-muted);border-top:1px solid var(--border-subtle);padding-top:8px;">
                  <span>${esc(art.writer.split('•')[0].trim())}</span>
                  <span style="color:var(--ddsn-blue);font-weight:700;">Read &rarr;</span>
                </div>
              </article>`).join('')}
          </div>
        </section>

        <!-- RIGHT RAIL: LEAGUE WIRE, MATCHUP OF THE WEEK & QUICK EXPORTS -->
        <aside>
          <div class="ddsn-card anim-reveal stagger-1">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker">BROADCAST DESK</span>
                <h2 class="card-title">DDSN League Wire</h2>
              </div>
              <button class="btn-ddsn-red" type="button" data-go="news:feed">All 60 Stories</button>
            </div>
            <ul class="wire-list">
              ${(STATE.newsBatch?.articles || top5).slice(0, 6).map((a) => `
                <li class="wire-item" data-open-article="${esc(a.id)}">
                  <span class="badge ${esc(a.badgeClass)}">${esc(a.category)}</span>
                  <div class="wire-item-title">${esc(a.headline)}</div>
                </li>`).join('')}
            </ul>
          </div>

          ${marquee ? `
            <div class="ddsn-card anim-reveal stagger-2" style="cursor:pointer;" data-open-matchup="${esc(marquee.matchupId)}">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-kicker">HIGHEST SIGNIFICANCE</span>
                  <h2 class="card-title">Matchup of the Week</h2>
                </div>
                <span class="badge badge-solid-red">IDX ${Math.round(marquee.significanceScore)}</span>
              </div>
              <div class="card-body">
                <div style="display:flex;justify-content:space-between;font-weight:800;font-size:14px;margin-bottom:4px;">
                  <span>${esc(ownerName(marquee.homeOwnerId, true))}</span>
                  <span>${f1(marquee.homeProj)} Proj</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-weight:800;font-size:14px;margin-bottom:10px;">
                  <span>${esc(ownerName(marquee.awayOwnerId, true))}</span>
                  <span>${f1(marquee.awayProj)} Proj</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">
                  <span class="badge badge-silver">${esc(marquee.bracketLabel)}</span>
                  ${marquee.isBmfBout ? '<span class="badge badge-bmf">BMF BELT</span>' : ''}
                  ${marquee.isRivalry ? '<span class="badge badge-rivalry">ARCH-RIVALRY</span>' : ''}
                </div>
                <button class="btn-outline" type="button" style="width:100%;">Open Full Gamecast Hub</button>
              </div>
            </div>` : ''}

          <div class="ddsn-card anim-reveal stagger-3">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker">GROUP CHAT TOOLS</span>
                <h2 class="card-title">Instant Broadcast Exports</h2>
              </div>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:8px;">
              <button class="btn-ddsn-red" type="button" id="btn-home-frontpage-png">Download Tuesday Front Page PNG</button>
              <button class="btn-dark" type="button" data-go="transactions:trade_machine">Social Media Trade Graphic Studio</button>
              <button class="btn-outline" type="button" data-go="news:sportscenter">SportsCenter Tuesday Recap Show</button>
            </div>
          </div>
        </aside>
      </div>`;

    bindHomeAndArticleEvents(root, [...top5, ...(STATE.newsBatch?.articles || [])]);
    const fpBtn = $('btn-home-frontpage-png');
    if (fpBtn) fpBtn.addEventListener('click', () => {
      global.DDSNGraphics.generateTuesdayFrontPagePNG(d, STATE.alumniActive, true);
      toast('Tuesday Morning Front Page PNG downloaded!', 'success');
    });
  }

  function bindHomeAndArticleEvents(root, articlePool) {
    root.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [t, s] = btn.getAttribute('data-go').split(':');
        navigate(t, s);
      });
    });
    root.querySelectorAll('[data-open-article]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-open-article');
        const art = articlePool.find((a) => a.id === id) || global.DDSNNews.generateAllArticles(STATE.data, STATE.alumniActive).find((a) => a.id === id);
        if (art) openArticleModal(art);
      });
    });
  }

  /* ========================================================================
     2. NEWS TAB (REFRESHABLE 10-ARTICLE NEWSROOM + SPORTSCENTER RECAP SHOW)
     ======================================================================== */
  function renderNewsView(root, sub) {
    const d = STATE.data;
    if (sub === 'sportscenter') {
      const recaps = d.weeklyRecaps || [];
      const curRecap = global.DDSNNews.buildSportsCenterRecap(d, STATE.selectedSeason, STATE.selectedRecapWeek);
      const seasons = [...new Set(recaps.map((r) => r.season))].reverse();
      const weeksInSeason = recaps.filter((r) => r.season === Number(STATE.selectedSeason)).map((r) => r.week).reverse();

      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">TUESDAY MORNING BROADCAST SPECIAL</span>
              <h2 class="card-title">${esc(curRecap ? curRecap.headline : 'SportsCenter Recap')}</h2>
            </div>
            <div class="card-actions">
              <select id="sc-season-sel" class="control-select">
                ${seasons.map((yr) => `<option value="${yr}" ${yr === Number(STATE.selectedSeason) ? 'selected' : ''}>${yr} Season</option>`).join('')}
              </select>
              <select id="sc-week-sel" class="control-select">
                ${weeksInSeason.map((wk) => `<option value="${wk}" ${wk === (curRecap?.week) ? 'selected' : ''}>Week ${wk}</option>`).join('')}
              </select>
              <button id="btn-sc-frontpage" class="btn-ddsn-red" type="button">Download Front Page PNG</button>
            </div>
          </div>
          <div class="card-body">
            ${curRecap ? `
              <p style="font-size:15px;font-weight:600;margin-top:0;">${esc(curRecap.summaryLead)}</p>
              <div class="grid-3">
                <div class="kpi-box" style="border-top:3px solid var(--ddsn-green);cursor:pointer;" data-inspect-team="${esc(curRecap.highScorer?.ownerId || '')}">
                  <div class="kpi-lbl">Weekly High Scorer (Crown)</div>
                  <div class="kpi-val">${esc(ownerName(curRecap.highScorer?.ownerId, true))}</div>
                  <div style="font-weight:700;color:var(--ddsn-green);">${f2(curRecap.highScorer?.pts)} pts</div>
                </div>
                <div class="kpi-box" style="border-top:3px solid var(--ddsn-gold);cursor:pointer;" data-inspect-player="${esc(curRecap.weekMvp?.pid || '')}">
                  <div class="kpi-lbl">Week's Individual MVP</div>
                  <div class="kpi-val">${esc(curRecap.weekMvp?.name || 'N/A')}</div>
                  <div style="font-weight:700;">${f1(curRecap.weekMvp?.pts)} pts (${esc(ownerName(curRecap.weekMvp?.ownerId, true))})</div>
                </div>
                <div class="kpi-box" style="border-top:3px solid var(--ddsn-red);cursor:pointer;" data-inspect-player="${esc(curRecap.biggestDud?.pid || '')}">
                  <div class="kpi-lbl">Biggest Starter Dud</div>
                  <div class="kpi-val">${esc(curRecap.biggestDud?.name || 'N/A')}</div>
                  <div style="font-weight:700;color:var(--ddsn-red);">${f1(curRecap.biggestDud?.pts)} pts (${esc(ownerName(curRecap.biggestDud?.ownerId, true))})</div>
                </div>
                <div class="kpi-box" style="cursor:pointer;" data-inspect-player="${esc(curRecap.painfulBench?.pid || '')}">
                  <div class="kpi-lbl">Most Painful Bench Star</div>
                  <div class="kpi-val">${esc(curRecap.painfulBench?.name || 'N/A')}</div>
                  <div style="font-size:12px;">${f1(curRecap.painfulBench?.pts)} pts stranded by ${esc(ownerName(curRecap.painfulBench?.ownerId, true))}</div>
                </div>
                <div class="kpi-box">
                  <div class="kpi-lbl">Closest Nail-Biter</div>
                  <div class="kpi-val">${curRecap.closest ? `${f2(curRecap.closest.margin)} pts` : 'N/A'}</div>
                  <div style="font-size:12px;">${curRecap.closest ? `${esc(ownerName(curRecap.closest.winnerId, true))} def. ${esc(ownerName(curRecap.closest.loserId, true))} (${esc(curRecap.closest.score)})` : ''}</div>
                </div>
                <div class="kpi-box">
                  <div class="kpi-lbl">Biggest Blowout</div>
                  <div class="kpi-val">${curRecap.blowout ? `+${f1(curRecap.blowout.margin)}` : 'N/A'}</div>
                  <div style="font-size:12px;">${curRecap.blowout ? `${esc(ownerName(curRecap.blowout.winnerId, true))} crushed ${esc(ownerName(curRecap.blowout.loserId, true))} (${esc(curRecap.blowout.score)})` : ''}</div>
                </div>
                <div class="kpi-box">
                  <div class="kpi-lbl">Biggest Upset</div>
                  <div class="kpi-val">${curRecap.biggestUpset ? esc(ownerName(curRecap.biggestUpset.winnerId, true)) : 'Chalk Week'}</div>
                  <div style="font-size:12px;">${curRecap.biggestUpset ? `Beat ${esc(ownerName(curRecap.biggestUpset.loserId, true))} (+${curRecap.biggestUpset.eloGap} ELO gap)` : 'No major ELO upsets'}</div>
                </div>
                <div class="kpi-box">
                  <div class="kpi-lbl">Biggest ELO Swing</div>
                  <div class="kpi-val">${curRecap.biggestEloSwing?.ownerId ? `${curRecap.biggestEloSwing.swing >= 0 ? '+' : ''}${f1(curRecap.biggestEloSwing.swing)}` : '—'}</div>
                  <div style="font-size:12px;">${esc(ownerName(curRecap.biggestEloSwing?.ownerId, true))}</div>
                </div>
                <div class="kpi-box" style="background:#171a21;color:#fff;cursor:pointer;" data-go="trophies:bmf">
                  <div class="kpi-lbl" style="color:#e7c86b;">BMF Belt Exit Holder</div>
                  <div class="kpi-val" style="color:#fff;">${esc(ownerName(curRecap.bmfHolderId, true))}</div>
                  <div style="font-size:12px;color:#cbd5e1;">End of Week ${curRecap.week}</div>
                </div>
              </div>` : '<p>No recap data available yet.</p>'}
          </div>
        </div>`;

      $('sc-season-sel')?.addEventListener('change', (e) => {
        STATE.selectedSeason = Number(e.target.value);
        const w = recaps.filter((r) => r.season === STATE.selectedSeason).map((r) => r.week);
        STATE.selectedRecapWeek = w[w.length - 1] || 1;
        renderView();
      });
      $('sc-week-sel')?.addEventListener('change', (e) => {
        STATE.selectedRecapWeek = Number(e.target.value);
        renderView();
      });
      $('btn-sc-frontpage')?.addEventListener('click', () => {
        global.DDSNGraphics.generateTuesdayFrontPagePNG(d, STATE.alumniActive, true);
        toast('Tuesday Front Page PNG downloaded!', 'success');
      });
      bindHomeAndArticleEvents(root, []);
      return;
    }

    // Dedicated Refreshable 10-Article Newsroom Tab
    if (!STATE.newsBatch) STATE.newsBatch = global.DDSNNews.getNextNewsroomBatch(d, STATE.alumniActive, 10, true);
    const batch = STATE.newsBatch;

    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group">
            <span class="card-kicker">60-TEMPLATE SHUFFLE DECK (${batch.totalPoolSize} ACTIVE STORIES)</span>
            <h2 class="card-title">DDSN Primetime Newsroom (10 Stories)</h2>
          </div>
          <div class="card-actions">
            <span class="badge badge-silver">${batch.remainingInDeck} Fresh In Queue</span>
            <button id="btn-refresh-newsroom" class="btn-ddsn-red" type="button">Refresh Broadcast (Next 10)</button>
          </div>
        </div>
        <div class="card-body">
          <div class="news-grid-2">
            ${batch.articles.map((art, i) => `
              <article class="news-card anim-reveal stagger-${(i % 6) + 1}" data-open-article="${esc(art.id)}">
                <div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">
                    <span class="badge ${esc(art.badgeClass)}">${esc(art.category)}</span>
                    ${art.isBmf ? '<span class="badge badge-bmf">BMF BELT</span>' : ''}
                    ${art.isRivalry ? '<span class="badge badge-rivalry">RIVALRY</span>' : ''}
                  </div>
                  <h3>${esc(art.headline)}</h3>
                  <p>${esc(art.subhead)}</p>
                  <p style="margin-top:8px;font-size:12px;color:#374151;">${esc((art.paragraphs[0] || '').slice(0, 175))}…</p>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-subtle);padding-top:8px;font-size:11px;color:var(--text-muted);">
                  <span>${esc(art.writer)}</span>
                  <span style="color:var(--ddsn-blue);font-weight:700;">Full Article &rarr;</span>
                </div>
              </article>`).join('')}
          </div>
        </div>
      </div>`;

    $('btn-refresh-newsroom').addEventListener('click', () => {
      STATE.newsBatch = global.DDSNNews.getNextNewsroomBatch(d, STATE.alumniActive, 10, false);
      renderView();
      toast('Newsroom refreshed with 10 new stories!', 'success');
    });
    bindHomeAndArticleEvents(root, batch.articles);
  }

  /* ========================================================================
     3. MATCHUPS & GAMECAST HUB, BRACKETS & CHRONICLE
     ======================================================================== */
  function renderMatchupsView(root, sub) {
    const d = STATE.data;

    if (sub === 'brackets') {
      const sObj = d.seasons.find((s) => s.season === Number(STATE.selectedSeason)) || d.latestSeason;
      const draftOrder = d.getDraftOrder(sObj.season, STATE.alumniActive);
      const byRoster = {};
      sObj.teams.forEach((t) => { byRoster[t.rosterId] = t; });

      const renderBracketList = (list, label) => {
        if (!list || !list.length) return `<p style="color:var(--text-muted);">No bracket matchups recorded for ${sObj.season}.</p>`;
        return `<div class="grid-2">` + list.map((b) => {
          const t1 = byRoster[b.t1], t2 = byRoster[b.t2];
          return `
            <div class="kpi-box" style="border-left:4px solid ${b.p === 1 ? 'var(--ddsn-gold)' : 'var(--ddsn-red)'};">
              <div class="kpi-lbl">${esc(label)} • Round ${b.r}${b.p ? ` • Placement #${b.p}` : ''}</div>
              <div style="font-weight:${b.w === b.t1 ? 800 : 600};margin-top:4px;">${t1 ? esc(ownerName(t1.ownerId)) : 'BYE / TBD'} ${b.w === b.t1 ? '<span class="badge badge-green">WIN</span>' : ''}</div>
              <div style="font-weight:${b.w === b.t2 ? 800 : 600};margin-top:3px;">${t2 ? esc(ownerName(t2.ownerId)) : 'BYE / TBD'} ${b.w === b.t2 ? '<span class="badge badge-green">WIN</span>' : ''}</div>
            </div>`;
        }).join('') + `</div>`;
      };

      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">POSTSEASON TREES &amp; LINEAR DRAFT ORDER</span>
              <h2 class="card-title">${sObj.season} Brackets &amp; ${STATE.alumniActive ? 'Alumni 1.01' : 'Standard'} Order ${qBtn('alumni_order')}</h2>
            </div>
            <select id="br-season-sel" class="control-select">
              ${d.seasons.slice().reverse().map((s) => `<option value="${s.season}" ${s.season === sObj.season ? 'selected' : ''}>${s.season} Season${s.isComplete ? '' : ' (In Progress)'}</option>`).join('')}
            </select>
          </div>
          <div class="card-body">
            <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:0 0 10px;">Winners Bracket (${STATE.alumniActive ? 'The Alumni Cup' : 'Championship'})</h3>
            ${renderBracketList(sObj.winnersBracket, 'Winners')}
            <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:18px 0 10px;">Consolation Bracket (${STATE.alumniActive ? '1.01 & League Loser' : 'Consolation'})</h3>
            ${renderBracketList(sObj.losersBracket, 'Consolation')}
            <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:20px 0 10px;">${sObj.season + 1} Resulting Round 1 Draft Order</h3>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Pick</th><th>Current Pick Owner</th><th>Original Franchise</th><th class="num">Reg Seed</th><th class="num">Final Finish</th><th>Bracket Path</th></tr></thead>
                <tbody>
                  ${draftOrder.map((row) => `
                    <tr>
                      <td><span class="badge ${row.slot === 1 ? 'badge-gold' : 'badge-silver'}">${esc(row.pickCode)}</span></td>
                      <td><strong style="cursor:pointer;" data-inspect-team="${esc(row.currentOwnerId)}">${esc(ownerName(row.currentOwnerId))}</strong> ${row.currentOwnerId !== row.originalOwnerId ? '<span class="badge badge-blue">TRADED</span>' : ''}</td>
                      <td>${esc(ownerName(row.originalOwnerId))}</td>
                      <td class="num">#${row.regSeed}</td>
                      <td class="num"><strong>#${row.finalRank}</strong></td>
                      <td>${esc(row.reason)}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;

      $('br-season-sel').addEventListener('change', (e) => {
        STATE.selectedSeason = Number(e.target.value);
        renderView();
      });
      return;
    }

    if (sub === 'chronicle') {
      const sObj = d.seasons.find((s) => s.season === Number(STATE.selectedSeason)) || d.latestSeason;
      const wks = sObj.weeks || [];
      const wkObj = wks.find((w) => w.week === Number(STATE.selectedRecapWeek)) || wks[wks.length - 1];
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">MATCHUP ARCHIVE</span>
              <h2 class="card-title">${sObj.season} Week ${wkObj?.week || 1} Scoreboard Chronicle</h2>
            </div>
            <div class="card-actions">
              <select id="ch-season" class="control-select">
                ${d.seasons.slice().reverse().map((s) => `<option value="${s.season}" ${s.season === sObj.season ? 'selected' : ''}>${s.season}</option>`).join('')}
              </select>
              <select id="ch-week" class="control-select">
                ${wks.slice().reverse().map((w) => `<option value="${w.week}" ${w.week === wkObj?.week ? 'selected' : ''}>Week ${w.week}${w.isPlayoff ? ' (PO)' : ''}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="card-body">
            ${wkObj?.highScorer ? `
              <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
                <span class="badge badge-green">Weekly Crown: ${esc(ownerName(wkObj.highScorer.ownerId))} (${f2(wkObj.highScorer.pts)} pts)</span>
                <span class="badge badge-red">Weekly Low: ${esc(ownerName(wkObj.lowScorer?.ownerId))} (${f2(wkObj.lowScorer?.pts)} pts)</span>
              </div>` : ''}
            <div class="grid-2">
              ${(wkObj?.games || []).filter((g) => !g.isBye).map((g) => `
                <div class="matchup-card ${g.isBmfBout ? 'is-bmf' : ''}">
                  <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">
                    <span>${g.isPlayoff ? 'POSTSEASON' : `WEEK ${g.week}`}</span>
                    ${g.isBmfBout ? `<span class="badge badge-bmf">BMF: ${esc(g.bmfResult || 'TITLE BOUT')}</span>` : ''}
                  </div>
                  <div class="matchup-team-line">
                    <span class="team-cell" data-inspect-team="${esc(g.homeOwnerId)}">${global.DDSNArt.renderAvatarHTML(d.franchiseMap[g.homeOwnerId])}<strong>${esc(ownerName(g.homeOwnerId))}</strong></span>
                    <span class="matchup-big-score" style="color:${g.homePoints >= g.awayPoints ? 'var(--ddsn-green)' : 'var(--text-main)'}">${f2(g.homePoints)}</span>
                  </div>
                  <div class="matchup-team-line">
                    <span class="team-cell" data-inspect-team="${esc(g.awayOwnerId)}">${global.DDSNArt.renderAvatarHTML(d.franchiseMap[g.awayOwnerId])}<strong>${esc(ownerName(g.awayOwnerId))}</strong></span>
                    <span class="matchup-big-score" style="color:${g.awayPoints > g.homePoints ? 'var(--ddsn-green)' : 'var(--text-main)'}">${f2(g.awayPoints)}</span>
                  </div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;

      $('ch-season').addEventListener('change', (e) => { STATE.selectedSeason = Number(e.target.value); STATE.selectedRecapWeek = 1; renderView(); });
      $('ch-week').addEventListener('change', (e) => { STATE.selectedRecapWeek = Number(e.target.value); renderView(); });
      return;
    }

    // Current Slate + Deep-Dive Gamecast Hub
    const markets = global.DDSNSportsbook.buildMatchupMarkets(d);
    const activeMatch = d.currentMatchups.find((m) => String(m.matchupId) === String(STATE.selectedMatchupId)) || d.currentMatchups[0];
    const activeMarket = markets.find((mk) => activeMatch && String(mk.matchupId) === String(activeMatch.matchupId)) || markets[0];
    const col = activeMatch ? global.DDSNNews.generateMatchupColumn(d, activeMatch, STATE.alumniActive) : null;

    root.innerHTML = `
      <div class="grid-3" style="margin-bottom:16px;">
        ${markets.map((mk) => `
          <div class="matchup-card ${mk.isBmfBout ? 'is-bmf' : (mk.isRivalry ? 'is-rivalry rivalry-glow' : '')}" style="${activeMatch && String(mk.matchupId) === String(activeMatch.matchupId) ? 'border:2px solid var(--ddsn-red);' : ''}" data-pick-gamecast="${esc(mk.matchupId)}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span class="badge badge-silver">${esc(mk.bracketLabel)}</span>
              <div>
                ${mk.isBmfBout ? '<span class="badge badge-bmf">BMF</span>' : ''}
                ${mk.isRivalry ? '<span class="badge badge-rivalry">RIVALRY</span>' : ''}
              </div>
            </div>
            <div class="matchup-team-line">
              <div><strong>${esc(ownerName(mk.homeOwnerId))}</strong><div style="font-size:11px;color:var(--text-muted);">Proj ${mk.homeProj} • ${mk.spreadHome > 0 ? `+${mk.spreadHome}` : mk.spreadHome}</div></div>
              <div class="matchup-big-score">${f2(mk.homePoints)}</div>
            </div>
            <div class="matchup-team-line">
              <div><strong>${esc(ownerName(mk.awayOwnerId))}</strong><div style="font-size:11px;color:var(--text-muted);">Proj ${mk.awayProj} • ${mk.spreadAway > 0 ? `+${mk.spreadAway}` : mk.spreadAway}</div></div>
              <div class="matchup-big-score">${f2(mk.awayPoints)}</div>
            </div>
            <div class="tug-of-war-wrap">
              <div class="tug-of-war-labels"><span>${mk.homeCents}%</span><span>WIN PROB</span><span>${mk.awayCents}%</span></div>
              <div class="tug-of-war-bar"><div class="tug-left" style="width:${mk.homeCents}%"></div><div class="tug-right" style="width:${mk.awayCents}%"></div></div>
            </div>
          </div>`).join('')}
      </div>

      ${activeMatch && activeMarket ? renderGamecastDetail(d, activeMatch, activeMarket, col) : ''}`;

    root.querySelectorAll('[data-pick-gamecast]').forEach((card) => {
      card.addEventListener('click', () => {
        STATE.selectedMatchupId = card.getAttribute('data-pick-gamecast');
        renderView();
      });
    });
  }

  function renderGamecastDetail(d, m, mk, col) {
    const h = d.franchiseMap[m.homeOwnerId];
    const a = d.franchiseMap[m.awayOwnerId];
    const h2h = h.h2h[a.ownerId] || { wins: 0, losses: 0, ties: 0, playoffMeetings: 0, meetings: [] };
    const positions = ['QB', 'RB', 'WR', 'TE'];

    const renderStarterRows = (starters, ptsMap) => (starters || []).map((pid) => {
      const p = d.players[pid] || { name: pid, pos: 'FLEX', team: 'NFL' };
      const pts = Number(ptsMap?.[pid] || 0);
      const proj = d.weeklyProjections?.[pid] || 12.0;
      return `
        <tr style="cursor:pointer;" data-inspect-player="${esc(pid)}">
          <td><span class="badge badge-silver">${esc(p.pos)}</span></td>
          <td><strong>${esc(p.name)}</strong> <span style="font-size:11px;color:var(--text-muted);">${esc(p.team || '')}</span></td>
          <td class="num">${f1(proj)}</td>
          <td class="num"><strong>${f2(pts)}</strong></td>
        </tr>`;
    }).join('');

    return `
      <div class="ddsn-card anim-reveal">
        <div class="card-header" style="background:#161920;color:#fff;">
          <div class="card-title-group">
            <span class="card-kicker" style="color:#f4d372;">ESPN GAMECAST HUB • ${esc(m.bracketLabel)} • SIGNIFICANCE ${Math.round(m.significanceScore)}</span>
            <h2 class="card-title" style="color:#fff;">${esc(h.teamName)} vs. ${esc(a.teamName)}</h2>
          </div>
          <div class="card-actions">
            ${m.isBmfBout ? '<span class="badge badge-bmf">BMF BELT ON THE LINE</span>' : ''}
            ${m.isRivalry ? '<span class="badge badge-rivalry">ARCH-RIVALRY SPOTLIGHT</span>' : ''}
          </div>
        </div>
        <div class="card-body">
          <!-- Win Probability Tug-of-War & Unified Vegas/Kalshi -->
          <div class="grid-2" style="margin-bottom:18px;">
            <div>
              <div class="tug-of-war-labels" style="font-size:13px;">
                <span style="color:var(--ddsn-red);">${esc(h.displayName)} (${mk.homeCents}%)</span>
                <span>LIVE WIN PROBABILITY</span>
                <span style="color:var(--ddsn-blue);">${esc(a.displayName)} (${mk.awayCents}%)</span>
              </div>
              <div class="tug-of-war-bar" style="height:14px;">
                <div class="tug-left" style="width:${mk.homeCents}%"></div>
                <div class="tug-right" style="width:${mk.awayCents}%"></div>
              </div>
              <div class="vegas-strip">
                <div><div class="vegas-lbl">Spread</div><div class="vegas-val">${mk.spreadHome > 0 ? `+${mk.spreadHome}` : mk.spreadHome}</div></div>
                <div><div class="vegas-lbl">Moneyline</div><div class="vegas-val">${global.DDSNSportsbook.formatAmerican(mk.homeML)} / ${global.DDSNSportsbook.formatAmerican(mk.awayML)}</div></div>
                <div><div class="vegas-lbl">Over / Under</div><div class="vegas-val">${mk.overUnder}</div></div>
              </div>
              <div class="kalshi-chart-wrap">
                <div class="kalshi-header">
                  <span>KALSHI IMPLIED WIN SHARE (${esc(h.displayName)})</span>
                  <span class="kalshi-cents">${mk.homeCents}¢ YES</span>
                </div>
                ${global.DDSNArt.renderKalshiSparklineSVG(mk.kalshiSeries, { width: 320, height: 64 })}
              </div>
            </div>

            <!-- Key to the Game Positional Edge Graphic -->
            <div>
              <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:0 0 8px;">Key to the Game — Positional Edge</h3>
              ${positions.map((pos) => {
                const hv = m.homePosProj?.[pos] || 12;
                const av = m.awayPosProj?.[pos] || 12;
                const hPct = Math.round((hv / Math.max(1, hv + av)) * 100);
                return `
                  <div style="margin-bottom:9px;">
                    <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;">
                      <span>${f1(hv)}</span><span>${pos} ROOM</span><span>${f1(av)}</span>
                    </div>
                    <div class="tug-of-war-bar" style="height:8px;">
                      <div class="tug-left" style="width:${hPct}%"></div>
                      <div class="tug-right" style="width:${100 - hPct}%"></div>
                    </div>
                  </div>`;
              }).join('')}
              <div style="margin-top:12px;padding:10px;background:var(--bg-subtle);border-radius:4px;font-size:12px;">
                <strong>All-Time H2H Series:</strong> ${esc(h.displayName)} leads <strong>${h2h.wins}–${h2h.losses}${h2h.ties ? `-${h2h.ties}` : ''}</strong> (${h2h.playoffMeetings} playoff clashes).
                ${h2h.meetings.length ? `<div style="margin-top:4px;color:var(--text-muted);">Last ${Math.min(5, h2h.meetings.length)}: ${h2h.meetings.slice(-5).map((x) => `${x.season} W${x.week} (${f1(x.pf)}–${f1(x.pa)})`).join(' • ')}</div>` : ''}
              </div>
            </div>
          </div>

          <!-- Matchup Significance Column -->
          ${col ? `
            <div style="padding:14px 16px;background:#f8f9fb;border-left:4px solid var(--ddsn-red);border-radius:4px;margin-bottom:18px;">
              <div style="font-family:var(--font-display);font-size:20px;font-weight:800;margin-bottom:6px;">${esc(col.headline)}</div>
              <div class="article-prose">${col.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
            </div>` : ''}

          <!-- Starter-by-Starter Box Score Comparison -->
          <div class="grid-2">
            <div class="ddsn-table-wrap">
              <h4 style="margin:0 0 6px;font-family:var(--font-display);font-size:17px;">${esc(h.displayName)} Starters (${f2(m.homePoints)} pts)</h4>
              <table class="ddsn-table">
                <thead><tr><th>Pos</th><th>Player</th><th class="num">Proj</th><th class="num">Pts</th></tr></thead>
                <tbody>${renderStarterRows(m.homeStarters, m.homePlayersPoints)}</tbody>
              </table>
            </div>
            <div class="ddsn-table-wrap">
              <h4 style="margin:0 0 6px;font-family:var(--font-display);font-size:17px;">${esc(a.displayName)} Starters (${f2(m.awayPoints)} pts)</h4>
              <table class="ddsn-table">
                <thead><tr><th>Pos</th><th>Player</th><th class="num">Proj</th><th class="num">Pts</th></tr></thead>
                <tbody>${renderStarterRows(m.awayStarters, m.awayPlayersPoints)}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* ========================================================================
     4. RANKINGS VIEW (CURRENT ELO VS. ALL-TIME POWER + HOT SEAT + TITLES)
     ======================================================================== */
  function renderRankingsView(root) {
    const d = STATE.data;
    const isCur = STATE.rankingMode === 'current';
    const list = isCur ? d.standingsCurrentElo : d.standingsAllTime;

    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group">
            <span class="card-kicker">${d.isDynasty ? 'DYNASTY FRANCHISE TABLE' : 'REDRAFT ACCOUNT-NAME TABLE'}</span>
            <h2 class="card-title">
              ${isCur ? `Current Power Rankings (Live ELO) ${qBtn('current_elo')}` : `All-Time Franchise Power Rankings ${qBtn('power_index')}`}
            </h2>
          </div>
          <div class="card-actions">
            <button class="${isCur ? 'btn-ddsn-red' : 'btn-outline'}" type="button" id="btn-rank-cur">Current (ELO)</button>
            <button class="${!isCur ? 'btn-ddsn-red' : 'btn-outline'}" type="button" id="btn-rank-all">All-Time (Composite)</button>
            <button class="btn-subtle" type="button" id="btn-export-rank-csv">Export CSV</button>
          </div>
        </div>
        <div class="ddsn-table-wrap">
          <table class="ddsn-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${d.isDynasty ? 'Franchise' : 'Account (Manager)'}</th>
                <th>Exclusive Titles (Unique)</th>
                <th class="num">${isCur ? 'Live ELO' : 'Power Index'}</th>
                <th class="num">Peak ELO</th>
                <th class="num">Career W-L</th>
                <th class="num">Avg Finish ${qBtn('avg_placement')}</th>
                <th class="num">Titles</th>
                <th>GM Hot Seat ${qBtn('hot_seat')}</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((f, idx) => {
                const seatColor = f.hotSeatScore >= 75 ? '#dc2626' : (f.hotSeatScore >= 50 ? '#d97706' : '#16a34a');
                return `
                  <tr>
                    <td class="rank-num">${idx + 1}</td>
                    <td>
                      <div class="team-cell" data-inspect-team="${esc(f.ownerId)}">
                        ${global.DDSNArt.renderAvatarHTML(f)}
                        <div>
                          <div class="team-name-primary">${esc(f.displayName)} ${f.holdsBmf ? '<span class="badge badge-bmf">BMF</span>' : ''}</div>
                          <div class="team-name-sub">${d.isDynasty ? `@${esc(f.accountName)}` : esc(f.teamName)}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="title-pill-main">${esc(f.mainTitle)}</span><br/>
                      ${(f.subTitles || []).map((s) => `<span class="title-pill-sub">${esc(s)}</span>`).join('')}
                    </td>
                    <td class="num"><strong>${isCur ? Math.round(f.elo) : f1(f.powerIndex)}</strong></td>
                    <td class="num">${Math.round(f.peakElo)}</td>
                    <td class="num">${f.wins}-${f.losses}${f.ties ? `-${f.ties}` : ''}</td>
                    <td class="num"><strong>#${f.avgPlacement}</strong> <span style="font-size:10px;color:var(--text-muted);">(Reg #${f.avgRegSeed})</span></td>
                    <td class="num">${f.titles}</td>
                    <td>
                      <div style="font-size:11px;font-weight:700;color:${seatColor};">${esc(f.hotSeatStatus)}</div>
                      <div class="hotseat-bar-track"><div class="hotseat-bar-fill" style="width:${f.hotSeatScore}%;background:${seatColor};"></div></div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    $('btn-rank-cur').addEventListener('click', () => { STATE.rankingMode = 'current'; renderView(); });
    $('btn-rank-all').addEventListener('click', () => { STATE.rankingMode = 'alltime'; renderView(); });
    $('btn-export-rank-csv').addEventListener('click', () => {
      global.DDSNGraphics.exportCSV(
        `ddsn-rankings-${d.season}.csv`,
        ['Rank', 'Name', 'Account', 'MainTitle', 'LiveELO', 'PeakELO', 'PowerIndex', 'Wins', 'Losses', 'AvgFinishPO', 'Titles', 'HotSeat'],
        list.map((f, i) => [i + 1, f.displayName, f.accountName, f.mainTitle, f.elo, f.peakElo, f.powerIndex, f.wins, f.losses, f.avgPlacement, f.titles, f.hotSeatStatus])
      );
    });
  }

  /* ========================================================================
     5. SPORTSBOOK, FUTURES, $1,000 BANKROLL, PLAYOFF MACHINE & FILM ROOM
     ======================================================================== */
  function renderSportsbookView(root, sub) {
    const d = STATE.data;
    const bank = global.DDSNSportsbook.loadBankrollState(d.leagueId);

    const bankrollHeader = `
      <div class="bankroll-bar anim-reveal">
        <div>
          <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#f4d372;">VIRTUAL SPORTSBOOK BANKROLL (AUTO-GRADED VIA SLEEPER)</div>
          <div class="bankroll-amount">$${bank.balance.toFixed(2)}</div>
          <div style="font-size:12px;color:#cbd5e1;">Record: ${bank.wins}W – ${bank.losses}L${bank.pushes ? ` – ${bank.pushes}P` : ''} • ${bank.tickets.filter((t) => t.status === 'OPEN').length} Open Ticket(s)</div>
        </div>
        <div class="card-actions">
          <button class="btn-ddsn-red" type="button" id="btn-open-betslip">Bet Slip (${bank.slipLegs.length}) &amp; Tickets</button>
          <button class="btn-outline" style="background:transparent;color:#fff;border-color:#525a6a;" type="button" id="btn-save-code">Copy / Import Save Code</button>
        </div>
      </div>`;

    if (sub === 'futures') {
      const fut = global.DDSNSportsbook.buildFuturesMarkets(d, STATE.alumniActive);
      root.innerHTML = bankrollHeader + `
        <div class="grid-2">
          ${fut.markets.map((mkt) => `
            <div class="ddsn-card anim-reveal">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-kicker">${fut.isOffseasonMode ? 'WAY-TOO-EARLY FUTURES' : (d.inPlayoffs ? 'PLAYOFF-ELIGIBLE MARKET' : 'LIVE SEASON FUTURES')}</span>
                  <h2 class="card-title">${esc(mkt.title)}</h2>
                </div>
              </div>
              <div class="card-body" style="padding:10px 14px;">
                ${mkt.entries.slice(0, 8).map((e) => `
                  <div style="display:grid;grid-template-columns:minmax(0,1fr) 90px 85px;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border-subtle);">
                    <div>
                      <div style="font-weight:700;font-size:13px;">${esc(e.label)}</div>
                      <div style="font-size:11px;color:var(--text-muted);">${esc(e.subLabel)}</div>
                    </div>
                    <div style="height:32px;">${global.DDSNArt.renderKalshiSparklineSVG(e.kalshiSeries, { width: 90, height: 32 })}</div>
                    <div style="text-align:right;">
                      ${e.status === 'ALIVE' && e.americanOdds != null ? `
                        <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({
                          legId: e.id, kind: 'future', market: mkt.key, marketLabel: mkt.title,
                          season: fut.targetSeason, ownerId: e.ownerId, label: `${e.label} (${e.kalshiCents}¢)`, americanOdds: e.americanOdds
                        }))}'>${global.DDSNSportsbook.formatAmerican(e.americanOdds)} • ${e.kalshiCents}¢</button>`
                        : `<span class="badge ${e.status === 'CLINCHED' ? 'badge-green' : 'badge-silver'}">${esc(e.status)}</span>`}
                    </div>
                  </div>`).join('')}
              </div>
            </div>`).join('')}
        </div>`;
      bindSportsbookControls(root);
      return;
    }

    if (sub === 'machine') {
      const sim = global.DDSNSportsbook.runPlayoffMachine(d, STATE.playoffOverrides, STATE.alumniActive);
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">INTERACTIVE SCENARIO SIMULATOR</span>
              <h2 class="card-title">ESPN Playoff &amp; ${STATE.alumniActive ? 'Alumni 1.01' : 'Draft-Order'} Machine</h2>
            </div>
            <button class="btn-outline" type="button" id="btn-reset-machine">Reset Picks</button>
          </div>
          <div class="card-body">
            <p style="margin-top:0;color:var(--text-secondary);">Click any team below to pick them as the Week ${d.currentWeek} winner and watch seeds, bracket paths, and ${STATE.alumniActive ? 'Alumni 1.01–1.12' : 'Draft'} order recalculate live.</p>
            <div class="grid-3" style="margin-bottom:18px;">
              ${sim.matchups.map((m) => {
                const key = `${m.week}_${m.matchupId}`;
                const picked = STATE.playoffOverrides[key] || (m.homeProj >= m.awayProj ? m.homeOwnerId : m.awayOwnerId);
                return `
                  <div class="kpi-box">
                    <div class="kpi-lbl">${esc(m.bracketLabel)}</div>
                    <button class="${picked === m.homeOwnerId ? 'btn-ddsn-red' : 'btn-outline'}" style="width:100%;margin-top:6px;justify-content:space-between;" type="button" data-pm-pick="${esc(key)}::${esc(m.homeOwnerId)}">
                      <span>${esc(ownerName(m.homeOwnerId))}</span><span>${f1(m.homeProj)}</span>
                    </button>
                    <button class="${picked === m.awayOwnerId ? 'btn-ddsn-red' : 'btn-outline'}" style="width:100%;margin-top:5px;justify-content:space-between;" type="button" data-pm-pick="${esc(key)}::${esc(m.awayOwnerId)}">
                      <span>${esc(ownerName(m.awayOwnerId))}</span><span>${f1(m.awayProj)}</span>
                    </button>
                  </div>`;
              }).join('')}
            </div>

            <div class="grid-2">
              <div class="ddsn-table-wrap">
                <h3 style="font-family:var(--font-display);margin:0 0 8px;">PROJECTED STANDINGS &amp; SCENARIOS</h3>
                <table class="ddsn-table">
                  <thead><tr><th>#</th><th>Team</th><th class="num">W-L</th><th>Projected Path</th></tr></thead>
                  <tbody>
                    ${sim.standings.map((t, i) => `
                      <tr>
                        <td class="rank-num">${i + 1}</td>
                        <td><strong>${esc(t.displayName)}</strong></td>
                        <td class="num">${t.wins}-${t.losses}</td>
                        <td><span class="badge ${i < d.playoffTeams ? 'badge-green' : 'badge-silver'}">${esc(t.scenarioNote || `Finish #${t.finalRank}`)}</span></td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>
              <div class="ddsn-table-wrap">
                <h3 style="font-family:var(--font-display);margin:0 0 8px;">PROJECTED ROUND 1 DRAFT ORDER (${STATE.alumniActive ? 'ALUMNI LINEAR' : 'STANDARD'})</h3>
                <table class="ddsn-table">
                  <thead><tr><th>Pick</th><th>Franchise</th><th>Reason</th></tr></thead>
                  <tbody>
                    ${sim.draftOrder.map((row) => `
                      <tr>
                        <td><span class="badge ${row.slot === 1 ? 'badge-gold' : 'badge-silver'}">${esc(row.pickCode)}</span></td>
                        <td><strong>${esc(ownerName(row.originalOwnerId))}</strong></td>
                        <td style="font-size:12px;">${esc(row.reason)}</td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      root.querySelectorAll('[data-pm-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          const [k, oid] = b.getAttribute('data-pm-pick').split('::');
          STATE.playoffOverrides[k] = oid;
          renderView();
        });
      });
      $('btn-reset-machine').addEventListener('click', () => { STATE.playoffOverrides = {}; renderView(); });
      return;
    }

    if (sub === 'filmroom') {
      const fOpts = d.franchises.map((f) => `<option value="${esc(f.ownerId)}">${esc(f.displayName)}</option>`).join('');
      const sOpts = d.seasons.slice().reverse().map((s) => `<option value="${s.season}">${s.season}</option>`).join('');
      const res = STATE.filmResult;

      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">MONTE CARLO TIME MACHINE</span>
              <h2 class="card-title">10,000-Game Cross-Era Film Room Simulator</h2>
            </div>
          </div>
          <div class="card-body">
            <div class="grid-2" style="margin-bottom:14px;">
              <div class="kpi-box">
                <div class="kpi-lbl">Team A (Any Era)</div>
                <div style="display:flex;gap:8px;margin-top:6px;">
                  <select id="fr-team-a" class="control-select" style="flex:1;">${fOpts}</select>
                  <select id="fr-season-a" class="control-select">${sOpts}</select>
                </div>
              </div>
              <div class="kpi-box">
                <div class="kpi-lbl">Team B (Any Era)</div>
                <div style="display:flex;gap:8px;margin-top:6px;">
                  <select id="fr-team-b" class="control-select" style="flex:1;">${fOpts}</select>
                  <select id="fr-season-b" class="control-select">${sOpts}</select>
                </div>
              </div>
            </div>
            <button id="btn-run-filmroom" class="btn-ddsn-red" type="button" style="width:100%;padding:11px;font-size:15px;">Simulate 10,000 Games</button>

            ${res ? `
              <div style="margin-top:18px;padding:18px;background:#151820;color:#fff;border-radius:8px;">
                <div class="tug-of-war-labels" style="font-size:15px;">
                  <span style="color:#ff5c5c;">${esc(res.teamA.label)} (${res.winPctA}%)</span>
                  <span>10,000 SIMULATIONS</span>
                  <span style="color:#60a5fa;">${esc(res.teamB.label)} (${res.winPctB}%)</span>
                </div>
                <div class="tug-of-war-bar" style="height:16px;margin-bottom:14px;">
                  <div class="tug-left" style="width:${res.winPctA}%"></div>
                  <div class="tug-right" style="width:${res.winPctB}%"></div>
                </div>
                <div class="grid-4">
                  <div><div class="kpi-lbl" style="color:#9ca3af;">Simulated Wins</div><div class="kpi-val">${res.winsA.toLocaleString()} – ${res.winsB.toLocaleString()}</div></div>
                  <div><div class="kpi-lbl" style="color:#9ca3af;">Avg Projected Score</div><div class="kpi-val">${res.avgScoreA} – ${res.avgScoreB}</div></div>
                  <div><div class="kpi-lbl" style="color:#9ca3af;">Biggest Sim Blowout</div><div class="kpi-val">+${Math.max(res.maxMarginA, res.maxMarginB)}</div></div>
                  <div><div class="kpi-lbl" style="color:#9ca3af;">Closest Sim Finish</div><div class="kpi-val">${res.closestMargin} pts</div></div>
                </div>
              </div>` : ''}
          </div>
        </div>`;

      if (d.franchises[1]) $('fr-team-b').value = d.franchises[1].ownerId;
      $('btn-run-filmroom').addEventListener('click', () => {
        STATE.filmResult = global.DDSNSportsbook.simulateCrossEra(
          d, $('fr-team-a').value, $('fr-season-a').value, $('fr-team-b').value, $('fr-season-b').value
        );
        renderView();
      });
      return;
    }

    // Default sub-tab: Unified Vegas & Kalshi Matchup Lines
    const markets = global.DDSNSportsbook.buildMatchupMarkets(d);
    root.innerHTML = bankrollHeader + `
      <div class="grid-2">
        ${markets.map((mk) => `
          <div class="ddsn-card anim-reveal">
            <div class="card-header">
              <div class="card-title-group">
                <span class="card-kicker">${esc(mk.bracketLabel)} • WEEK ${mk.week}</span>
                <h2 class="card-title">${esc(ownerName(mk.homeOwnerId))} vs. ${esc(ownerName(mk.awayOwnerId))}</h2>
              </div>
              <div>
                ${mk.isBmfBout ? '<span class="badge badge-bmf">BMF BOUT</span>' : ''}
                ${mk.isRivalry ? '<span class="badge badge-rivalry">RIVALRY</span>' : ''}
              </div>
            </div>
            <div class="card-body">
              <div style="display:grid;grid-template-columns:minmax(0,1fr) repeat(3,auto);gap:6px;align-items:center;margin-bottom:8px;">
                <div><strong>${esc(ownerName(mk.homeOwnerId))}</strong> <span style="font-size:11px;color:var(--text-muted);">(Proj ${mk.homeProj})</span></div>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `sp_h_${mk.matchupId}`, kind: 'matchup', market: 'spread', marketLabel: 'Spread', side: 'home', line: mk.spreadHome, season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `${ownerName(mk.homeOwnerId)} ${mk.spreadHome > 0 ? `+${mk.spreadHome}` : mk.spreadHome}`, americanOdds: -110 }))}'>${mk.spreadHome > 0 ? `+${mk.spreadHome}` : mk.spreadHome}</button>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `ml_h_${mk.matchupId}`, kind: 'matchup', market: 'ml', marketLabel: 'Moneyline', side: 'home', season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `${ownerName(mk.homeOwnerId)} ML`, americanOdds: mk.homeML }))}'>${global.DDSNSportsbook.formatAmerican(mk.homeML)}</button>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `ov_${mk.matchupId}`, kind: 'matchup', market: 'total', marketLabel: 'Total', side: 'over', line: mk.overUnder, season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `Over ${mk.overUnder} (${ownerName(mk.homeOwnerId)}/${ownerName(mk.awayOwnerId)})`, americanOdds: -110 }))}'>O ${mk.overUnder}</button>

                <div><strong>${esc(ownerName(mk.awayOwnerId))}</strong> <span style="font-size:11px;color:var(--text-muted);">(Proj ${mk.awayProj})</span></div>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `sp_a_${mk.matchupId}`, kind: 'matchup', market: 'spread', marketLabel: 'Spread', side: 'away', line: mk.spreadAway, season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `${ownerName(mk.awayOwnerId)} ${mk.spreadAway > 0 ? `+${mk.spreadAway}` : mk.spreadAway}`, americanOdds: -110 }))}'>${mk.spreadAway > 0 ? `+${mk.spreadAway}` : mk.spreadAway}</button>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `ml_a_${mk.matchupId}`, kind: 'matchup', market: 'ml', marketLabel: 'Moneyline', side: 'away', season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `${ownerName(mk.awayOwnerId)} ML`, americanOdds: mk.awayML }))}'>${global.DDSNSportsbook.formatAmerican(mk.awayML)}</button>
                <button class="bet-btn" type="button" data-add-leg='${esc(JSON.stringify({ legId: `un_${mk.matchupId}`, kind: 'matchup', market: 'total', marketLabel: 'Total', side: 'under', line: mk.overUnder, season: mk.season, week: mk.week, matchupId: mk.matchupId, label: `Under ${mk.overUnder} (${ownerName(mk.homeOwnerId)}/${ownerName(mk.awayOwnerId)})`, americanOdds: -110 }))}'>U ${mk.overUnder}</button>
              </div>
              <div class="kalshi-chart-wrap">
                <div class="kalshi-header">
                  <span>KALSHI IMPLIED WIN GRAPH • ${esc(ownerName(mk.homeOwnerId))}</span>
                  <span class="kalshi-cents">${mk.homeCents}¢ vs ${mk.awayCents}¢</span>
                </div>
                ${global.DDSNArt.renderKalshiSparklineSVG(mk.kalshiSeries, { width: 320, height: 58 })}
              </div>
            </div>
          </div>`).join('')}
      </div>`;

    bindSportsbookControls(root);
  }

  function bindSportsbookControls(root) {
    const d = STATE.data;
    $('btn-open-betslip')?.addEventListener('click', openBetSlipDrawer);
    $('btn-save-code')?.addEventListener('click', openSaveCodeModal);
    root.querySelectorAll('[data-add-leg]').forEach((b) => {
      b.addEventListener('click', () => {
        const leg = JSON.parse(b.getAttribute('data-add-leg'));
        const st = global.DDSNSportsbook.addLegToSlip(d.leagueId, leg);
        toast(`Bet Slip updated (${st.slipLegs.length} leg${st.slipLegs.length === 1 ? '' : 's'})`, 'success');
        const slipBtn = $('btn-open-betslip');
        if (slipBtn) slipBtn.textContent = `Bet Slip (${st.slipLegs.length}) & Tickets`;
      });
    });
  }

  /* ========================================================================
     6. TROPHY HALL, ARENA RAFTERS & BMF BELT LINEAGE
     ======================================================================== */
  function renderTrophiesView(root, sub) {
    const d = STATE.data;

    if (sub === 'rafters') {
      const completed = d.seasons.filter((s) => s.isComplete);
      root.innerHTML = `
        <div class="rafters-stage anim-reveal">
          <div class="rafters-truss"></div>
          <div style="text-align:center;margin-bottom:14px;">
            <span class="badge badge-gold">ARENA CHAMPIONSHIP RAFTERS</span>
            <h2 style="font-family:var(--font-display);font-size:28px;color:#fff;margin:6px 0 0;text-transform:uppercase;">
              ${esc(STATE.alumniActive ? 'The Alumni Cup & 1.01 Championship Banners' : 'League Championship Banners')}
            </h2>
          </div>
          <div class="rafters-grid">
            ${completed.map((s) => {
              const champ = d.franchiseMap[s.championOwnerId];
              const p101 = d.franchiseMap[s.pick101OwnerId];
              const cLog = champ?.seasonLogs.find((l) => l.season === s.season);
              return `
                <div class="rafter-banner-slot" data-inspect-trophy="${s.season}::champion">
                  ${global.DDSNArt.renderRafterBannerSVG({
                    type: 'champion', isAlumni: STATE.alumniActive, season: s.season,
                    teamName: champ ? champ.displayName : 'TBD', record: cLog ? `${cLog.wins}-${cLog.losses}` : ''
                  })}
                </div>
                ${STATE.alumniActive && p101 ? `
                  <div class="rafter-banner-slot" data-inspect-trophy="${s.season}::pick_101">
                    ${global.DDSNArt.renderRafterBannerSVG({
                      type: 'pick_101', isAlumni: true, season: s.season,
                      teamName: p101.displayName, record: '7th/8th Winner'
                    })}
                  </div>` : ''}`;
            }).join('') || '<p style="color:#9ca3af;">Completed season banners will hang here once a season finishes.</p>'}
          </div>
        </div>`;
      return;
    }

    if (sub === 'bmf') {
      const bmf = d.bmf;
      const holder = d.franchiseMap[bmf?.holderId];
      const longest = bmf?.longestReign;
      root.innerHTML = `
        <div class="bmf-showcase anim-reveal">
          <div class="metallic-sheen">${global.DDSNArt.renderBmfBeltSVG({ holderName: holder ? holder.displayName : 'TBD' })}</div>
          <div>
            <span class="badge badge-bmf">UFC-STYLED LINEAL CHAMPIONSHIP ${qBtn('bmf_belt')}</span>
            <h2 style="font-family:var(--font-display);font-size:38px;margin:6px 0 4px;">${esc(holder ? holder.displayName : 'TBD')}</h2>
            <p style="color:#cbd5e1;margin:0 0 14px;">Originates with the inaugural season Week 1 high scorer. Defended in regular season, playoff, and consolation games; carries over season-to-season; champion retains on a tie.</p>
            <div class="grid-3">
              <div class="kpi-box" style="background:#1c2028;border-color:#343b4a;color:#fff;">
                <div class="kpi-lbl" style="color:#9ca3af;">Career Defenses</div>
                <div class="kpi-val">${holder ? holder.bmfDefenses : 0}</div>
              </div>
              <div class="kpi-box" style="background:#1c2028;border-color:#343b4a;color:#fff;">
                <div class="kpi-lbl" style="color:#9ca3af;">Total Reigns</div>
                <div class="kpi-val">${(bmf?.lineage || []).length}</div>
              </div>
              <div class="kpi-box" style="background:#1c2028;border-color:#343b4a;color:#fff;">
                <div class="kpi-lbl" style="color:#9ca3af;">Longest Reign</div>
                <div class="kpi-val">${longest ? `${longest.weeksHeld} Wks` : '—'}</div>
                <div style="font-size:11px;color:#e7c86b;">${longest ? esc(ownerName(longest.ownerId)) : ''}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">COMBAT HISTORY</span><h2 class="card-title">Complete BMF Belt Transfer Lineage</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Reign</th><th>Champion</th><th>Claimed</th><th class="num">Weeks Held</th><th class="num">Defenses</th><th>How Won</th></tr></thead>
              <tbody>
                ${(bmf?.lineage || []).slice().reverse().map((r, i, arr) => `
                  <tr>
                    <td>#${arr.length - i}</td>
                    <td><strong style="cursor:pointer;" data-inspect-team="${esc(r.ownerId)}">${esc(ownerName(r.ownerId))}</strong></td>
                    <td>${r.startSeason} W${r.startWeek}</td>
                    <td class="num"><strong>${r.weeksHeld}</strong></td>
                    <td class="num">${r.defenses}</td>
                    <td>${esc(r.via)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    // Filterable Trophy Hall (14 Bespoke Metallic SVG Trophies)
    const f = STATE.trophyFilters;
    const allAwards = d.seasonAwards || [];
    const filtered = allAwards.filter((a) =>
      (f.award === 'all' || a.awardId === f.award) &&
      (f.season === 'all' || String(a.season) === String(f.season)) &&
      (f.team === 'all' || a.ownerId === f.team)
    ).slice().reverse();

    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group">
            <span class="card-kicker">MUSEUM OF HARDWARE — CLICK ANY TROPHY TO INSPECT</span>
            <h2 class="card-title">DDSN Trophy Hall (${filtered.length} Awards)</h2>
          </div>
        </div>
        <div class="card-body">
          <div class="filter-bar">
            <select id="tf-award">
              <option value="all">All 14 Trophy Types</option>
              ${Object.values(global.DDSNArt.TROPHY_CATALOG).map((c) => `<option value="${c.id}" ${f.award === c.id ? 'selected' : ''}>${esc(STATE.alumniActive ? c.alumniName : c.name)}</option>`).join('')}
            </select>
            <select id="tf-season">
              <option value="all">All Seasons</option>
              ${d.seasons.slice().reverse().map((s) => `<option value="${s.season}" ${String(f.season) === String(s.season) ? 'selected' : ''}>${s.season}${s.isComplete ? '' : ' (In Progress)'}</option>`).join('')}
            </select>
            <select id="tf-team">
              <option value="all">All Franchises</option>
              ${d.franchises.map((fr) => `<option value="${fr.ownerId}" ${f.team === fr.ownerId ? 'selected' : ''}>${esc(fr.displayName)}</option>`).join('')}
            </select>
            <button id="tf-reset" class="btn-outline" type="button">Reset Filters</button>
          </div>

          <div class="trophy-shelf">
            <div class="trophy-grid">
              ${filtered.map((aw) => {
                const meta = global.DDSNArt.TROPHY_CATALOG[aw.awardId];
                const title = meta ? (STATE.alumniActive ? meta.alumniName : meta.name) : aw.awardId;
                return `
                  <div class="trophy-pedestal-card" data-inspect-trophy="${aw.season}::${esc(aw.awardId)}">
                    <div class="trophy-svg-wrap metallic-sheen">${global.DDSNArt.renderTrophySVG(aw.awardId, { isAlumni: STATE.alumniActive })}</div>
                    <div class="trophy-card-name">${aw.season} ${esc(title)}</div>
                    <div class="trophy-card-winner">${aw.tbd ? 'TBD (In Progress)' : esc(ownerName(aw.ownerId))}</div>
                    <div class="trophy-card-meta">${esc(aw.statText)}</div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>`;

    $('tf-award').addEventListener('change', (e) => { STATE.trophyFilters.award = e.target.value; renderView(); });
    $('tf-season').addEventListener('change', (e) => { STATE.trophyFilters.season = e.target.value; renderView(); });
    $('tf-team').addEventListener('change', (e) => { STATE.trophyFilters.team = e.target.value; renderView(); });
    $('tf-reset').addEventListener('click', () => { STATE.trophyFilters = { award: 'all', season: 'all', team: 'all' }; renderView(); });
  }

  /* ========================================================================
     7. FRANCHISE PROFILES (ROSTERS, TROPHY CASE, COMBINE RADAR, REPORT CARD)
     ======================================================================== */
  function renderFranchisesView(root) {
    const d = STATE.data;
    const f = d.franchiseMap[STATE.selectedFranchiseId] || d.franchises[0];
    if (!f) return;
    const archOpp = f.archRival ? d.franchiseMap[f.archRival.oppOwnerId] : null;
    const offGrades = d.isDynasty ? global.DDSNGraphics.computeOffseasonGrades(d, f.ownerId) : null;

    const renderRosterTable = (ids, label) => {
      const rows = (ids || []).map((pid) => {
        const p = d.players[pid] || { id: pid, name: pid, pos: 'FLEX', team: 'NFL', age: '—' };
        const career = d.playerCareerMap[pid];
        const seasonPts = career?.bySeason?.[d.season] || 0;
        return `
          <tr style="cursor:pointer;" data-inspect-player="${esc(pid)}">
            <td><span class="badge badge-silver">${esc(p.pos)}</span></td>
            <td><strong>${esc(p.name)}</strong></td>
            <td>${esc(p.team || 'FA')}</td>
            <td class="num">${p.age || '—'}</td>
            <td class="num"><strong>${f1(seasonPts)}</strong></td>
          </tr>`;
      }).join('');
      return `
        <h4 style="font-family:var(--font-display);margin:0 0 6px;font-size:16px;">${label} (${(ids || []).length})</h4>
        <div class="ddsn-table-wrap"><table class="ddsn-table"><thead><tr><th>Pos</th><th>Player</th><th>NFL</th><th class="num">Age</th><th class="num">${d.season} Pts</th></tr></thead><tbody>${rows || '<tr><td colspan="5">None</td></tr>'}</tbody></table></div>`;
    };

    const benchIds = (f.currentRoster || []).filter((id) => !(f.currentStarters || []).includes(id));

    root.innerHTML = `
      <div class="filter-bar">
        <label style="font-weight:800;font-size:12px;">SELECT FRANCHISE:</label>
        <select id="fr-picker" style="min-width:240px;">
          ${d.franchises.map((fr) => `<option value="${fr.ownerId}" ${fr.ownerId === f.ownerId ? 'selected' : ''}>${esc(fr.displayName)} (@${esc(fr.accountName)})</option>`).join('')}
        </select>
        <button id="btn-fr-report-png" class="btn-ddsn-red" type="button">Download Report Card PNG</button>
        ${d.isDynasty ? `<button id="btn-fr-offseason-png" class="btn-dark" type="button">Download Offseason Grade PNG</button>` : ''}
      </div>

      <div class="franchise-hero anim-reveal">
        <div style="display:flex;align-items:center;gap:14px;">
          ${global.DDSNArt.renderAvatarHTML(f, 'team-avatar-lg')}
          <div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
              <span class="badge badge-gold">${esc(f.mainTitle)}</span>
              ${(f.subTitles || []).map((s) => `<span class="badge badge-silver">${esc(s)}</span>`).join('')}
              ${f.holdsBmf ? '<span class="badge badge-bmf">REIGNING BMF CHAMP</span>' : ''}
            </div>
            <h1 style="font-family:var(--font-display);font-size:34px;margin:0;line-height:1;">${esc(f.displayName)}</h1>
            <div style="font-size:12px;color:#cbd5e1;margin-top:3px;">@${esc(f.accountName)} • Current Team Name: ${esc(f.teamName)} • Window: ${esc(f.windowForecast)}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-family:var(--font-display);font-size:34px;font-weight:800;color:#f4d372;line-height:1;">${Math.round(f.elo)} ELO</div>
          <div style="font-size:12px;color:#cbd5e1;">All-Time Power Index: ${f1(f.powerIndex)} • Hot Seat: ${esc(f.hotSeatStatus)}</div>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-val">${f.wins}-${f.losses}</div><div class="kpi-lbl">Career Record</div></div>
        <div class="kpi-box"><div class="kpi-val">#${f.avgPlacement}</div><div class="kpi-lbl">Avg Finish (PO) ${qBtn('avg_placement')}</div></div>
        <div class="kpi-box"><div class="kpi-val">${f.titles}</div><div class="kpi-lbl">${STATE.alumniActive ? 'Alumni Cups' : 'Titles'}</div></div>
        <div class="kpi-box"><div class="kpi-val">${f1(f.avgPpg)}</div><div class="kpi-lbl">Career PPG</div></div>
        <div class="kpi-box"><div class="kpi-val">${f1(f.efficiencyPct)}%</div><div class="kpi-lbl">Lineup Eff. ${qBtn('efficiency')}</div></div>
        <div class="kpi-box"><div class="kpi-val">${f.clutchDelta >= 0 ? '+' : ''}${f1(f.clutchDelta)}</div><div class="kpi-lbl">Clutch Delta ${qBtn('clutch_gene')}</div></div>
        <div class="kpi-box"><div class="kpi-val">${f.bmfWeeksHeld}</div><div class="kpi-lbl">BMF Wks Held</div></div>
      </div>

      <!-- Backlit Trophy Case -->
      <div class="ddsn-card ddsn-card-dark anim-reveal">
        <div class="card-header">
          <div class="card-title-group"><span class="card-kicker" style="color:#f4d372;">FRANCHISE HARDWARE</span><h2 class="card-title" style="color:#fff;">Interactive Trophy Case (${f.trophies.length})</h2></div>
        </div>
        <div class="card-body">
          ${f.trophies.length ? `
            <div class="trophy-grid">
              ${f.trophies.map((aw) => {
                const meta = global.DDSNArt.TROPHY_CATALOG[aw.awardId];
                const title = meta ? (STATE.alumniActive ? meta.alumniName : meta.name) : aw.awardId;
                return `
                  <div class="trophy-pedestal-card" data-inspect-trophy="${aw.season}::${esc(aw.awardId)}">
                    <div class="trophy-svg-wrap metallic-sheen" style="height:98px;">${global.DDSNArt.renderTrophySVG(aw.awardId, { isAlumni: STATE.alumniActive })}</div>
                    <div class="trophy-card-name" style="font-size:14px;">${aw.season} ${esc(title)}</div>
                    <div class="trophy-card-meta">${esc(aw.statText)}</div>
                  </div>`;
              }).join('')}
            </div>` : '<p style="color:#9ca3af;margin:0;">No completed-season hardware yet.</p>'}
        </div>
      </div>

      <!-- GM Combine Radar, Rivalries, Boogeyman & NFL Allegiance -->
      <div class="grid-2">
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">6-AXIS TELEMETRY</span><h2 class="card-title">GM Combine Scouting Report</h2></div></div>
          <div class="card-body">
            ${global.DDSNArt.renderCombineRadarSVG(f.combine)}
            <div style="font-size:12px;margin-top:8px;padding:10px;background:var(--bg-subtle);border-radius:4px;">
              <strong>Scouting Verdict:</strong> ${esc(f.clutchTag)} • Hot Seat ${f.hotSeatScore}/100 (${esc(f.hotSeatStatus)}) •
              ${f.franchisePlayer ? `Franchise Icon: <strong style="cursor:pointer;color:var(--ddsn-blue);" data-inspect-player="${esc(f.franchisePlayer.pid)}">${esc(f.franchisePlayer.name)}</strong> (${f1(f.franchisePlayer.pts)} pts in ${f.franchisePlayer.season})` : ''}
            </div>
          </div>
        </div>

        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">IDENTITY &amp; NEMESIS</span><h2 class="card-title">Rivals, Boogeyman &amp; NFL Stacks</h2></div></div>
          <div class="card-body">
            <p style="margin:0 0 8px;"><strong>#1 Arch-Rival ${qBtn('rivalry_index')}:</strong> ${archOpp ? `<span style="cursor:pointer;color:var(--ddsn-red);font-weight:700;" data-inspect-team="${esc(archOpp.ownerId)}">${esc(archOpp.displayName)}</span> (${f.archRival.wins}–${f.archRival.losses}, Rivalry Score ${f.archRival.rivalryScore})` : 'TBD'}</p>
            <p style="margin:0 0 8px;"><strong>Personal Boogeyman (Kryptonite):</strong> ${f.boogeyman ? `<span style="cursor:pointer;color:var(--ddsn-blue);font-weight:700;" data-inspect-player="${esc(f.boogeyman.pid)}">${esc(f.boogeyman.name)} (${f.boogeyman.pos})</span> — ${f1(f.boogeyman.totalPts)} pts against, ${f.boogeyman.lossesCaused} losses caused` : 'None yet'}</p>
            <p style="margin:0 0 8px;"><strong>NFL Team Allegiance:</strong> ${(f.nflAllegiance || []).map((x) => `<span class="badge badge-silver">${esc(x.nflTeam)} (${x.count})</span>`).join(' ') || 'Balanced'}</p>
            <p style="margin:0 0 8px;"><strong>Active QB-WR/TE Stacks:</strong> ${(f.stacks || []).slice(0, 2).map((s) => `<span class="badge badge-blue">${esc(s.nflTeam)}: ${esc(s.qb)} + ${esc(s.target)}</span>`).join(' ') || 'None'}</p>
            <p style="margin:0 0 12px;"><strong>Bye-Week Apocalypse:</strong> ${f.byeApocalypse ? `<span class="badge badge-red">Week ${f.byeApocalypse.week}: ${f.byeApocalypse.count} Starters Out (${esc(f.byeApocalypse.players.join(', '))})</span>` : 'Clean Bye Distribution'}</p>
            <h4 style="font-family:var(--font-display);margin:10px 0 6px;">PREVIOUS TEAM NAMES &amp; SEASON LOGS</h4>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Season</th><th>Team Name</th><th class="num">W-L</th><th class="num">Reg Seed</th><th class="num">Final</th></tr></thead>
                <tbody>
                  ${f.seasonLogs.slice().reverse().map((l) => `
                    <tr>
                      <td><strong>${l.season}</strong></td>
                      <td>${esc(l.teamName)}</td>
                      <td class="num">${l.wins}-${l.losses}</td>
                      <td class="num">#${l.regSeed}</td>
                      <td class="num"><strong>${l.finalRank ? `#${l.finalRank}` : 'Live'}</strong></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- Dynasty Offseason Readiness Card (Dynasty Only) -->
      ${offGrades ? `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">DYNASTY STATE OF THE FRANCHISE</span><h2 class="card-title">Offseason Readiness Grades</h2></div></div>
          <div class="card-body">
            <div class="grid-4" style="margin-bottom:12px;">
              <div class="kpi-box"><div class="kpi-lbl">Returning Core</div><div class="kpi-val">${offGrades.returningCore}</div></div>
              <div class="kpi-box"><div class="kpi-lbl">Age Security</div><div class="kpi-val">${offGrades.ageSecurity}</div></div>
              <div class="kpi-box"><div class="kpi-lbl">Draft Capital</div><div class="kpi-val">${offGrades.draftCapital}</div></div>
              <div class="kpi-box"><div class="kpi-lbl">Roster Flex</div><div class="kpi-val">${offGrades.rosterFlex}</div></div>
            </div>
            <div style="font-size:13px;"><strong>Top Trade Chip:</strong> ${esc(offGrades.topTradeChip)} &nbsp;|&nbsp; <strong>First Cut Candidate:</strong> ${esc(offGrades.firstCut)}</div>
          </div>
        </div>` : ''}

      <!-- Live Roster & All-Time Franchise Team -->
      <div class="grid-2">
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">${d.season} ACTIVE ROSTER</span><h2 class="card-title">Starters &amp; Bench</h2></div></div>
          <div class="card-body">
            ${renderRosterTable(f.currentStarters, 'Starting Lineup')}
            <div style="margin-top:14px;">${renderRosterTable(benchIds, 'Bench / IR / Taxi')}</div>
          </div>
        </div>
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">SINGLE-SEASON LEGENDS</span><h2 class="card-title">All-Time Franchise Team</h2></div></div>
          <div class="card-body">
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Slot</th><th>Player</th><th class="num">Season</th><th class="num">Points</th></tr></thead>
                <tbody>
                  ${(f.allTimeTeam || []).map((p) => `
                    <tr style="cursor:pointer;" data-inspect-player="${esc(p.pid)}">
                      <td><span class="badge badge-gold">${esc(p.slot)}</span></td>
                      <td><strong>${esc(p.name)}</strong></td>
                      <td class="num">${p.season}</td>
                      <td class="num"><strong>${f1(p.pts)}</strong></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    $('fr-picker').addEventListener('change', (e) => { STATE.selectedFranchiseId = e.target.value; renderView(); });
    $('btn-fr-report-png').addEventListener('click', () => {
      global.DDSNGraphics.generateFranchiseReportCardPNG(d, f.ownerId, STATE.alumniActive, true);
      toast('Franchise Report Card PNG downloaded!', 'success');
    });
    $('btn-fr-offseason-png')?.addEventListener('click', () => {
      global.DDSNGraphics.generateOffseasonReadinessPNG(d, f.ownerId, true);
      toast('Offseason Readiness PNG downloaded!', 'success');
    });
  }

  /* ========================================================================
     8. LEGACY TAB (ALL-TIME ROSTER, HOF WING, DUAL PRO BOWLS, RECORDS, WRAPPED)
     ======================================================================== */
  function renderLegacyView(root, sub) {
    const d = STATE.data;

    if (sub === 'hof') {
      const hofByFranchise = [...d.franchises].sort((a, b) => b.hofCount - a.hofCount);
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">2-SEASON ALL-TIME ROSTER RULE</span><h2 class="card-title">Hall of Fame Wing (${d.hallOfFame.length} Enshrined)</h2></div></div>
          <div class="card-body">
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
              ${hofByFranchise.slice(0, 6).map((f) => `<span class="badge badge-gold" style="cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">${esc(f.displayName)}: ${f.hofCount} HOF</span>`).join('')}
            </div>
            <div class="grid-3">
              ${d.hallOfFame.map((p) => `
                <div class="kpi-box" style="border-top:3px solid var(--ddsn-gold);cursor:pointer;" data-inspect-player="${esc(p.playerId)}">
                  <div class="kpi-lbl">${esc(p.pos)} • ${esc(ownerName(p.primaryOwnerId))}</div>
                  <div style="font-family:var(--font-display);font-size:22px;font-weight:800;">${esc(p.name)}</div>
                  <div style="font-size:12px;font-weight:700;color:var(--ddsn-green);">${f1(p.totalPts)} Career League Pts</div>
                  <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${esc(p.qualification)}</div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      return;
    }

    if (sub === 'probowl') {
      const pb = d.seasonProBowls.find((x) => x.season === Number(STATE.selectedSeason)) || d.seasonProBowls[d.seasonProBowls.length - 1];
      const renderSquad = (squad, title, color) => `
        <div class="ddsn-card">
          <div class="card-header" style="border-top:4px solid ${color};"><div class="card-title-group"><span class="card-kicker">${pb?.season} ALL-STAR ROSTER</span><h2 class="card-title">${title}</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Pos</th><th>Player</th><th>Franchise</th><th class="num">Pts</th></tr></thead>
              <tbody>
                ${(squad || []).map((p) => `
                  <tr style="cursor:pointer;" data-inspect-player="${esc(p.pid)}">
                    <td><span class="badge badge-silver">${esc(p.pos)}</span></td>
                    <td><strong>${esc(p.name)}</strong> ${p.role === 'Franchise Rep' ? '<span class="badge badge-blue">REP</span>' : ''}</td>
                    <td>${esc(ownerName(p.ownerId))}</td>
                    <td class="num"><strong>${f1(p.pts)}</strong></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      root.innerHTML = `
        <div class="filter-bar">
          <label style="font-weight:800;font-size:12px;">PRO BOWL SEASON:</label>
          <select id="pb-season-sel">${d.seasonProBowls.slice().reverse().map((x) => `<option value="${x.season}" ${x.season === pb?.season ? 'selected' : ''}>${x.season}</option>`).join('')}</select>
          <span class="badge badge-gold">Pro-Bowl Factory: ${esc(ownerName(pb?.topFranchiseOwnerId))} (${pb?.topFranchiseCount || 0})</span>
        </div>
        <div class="grid-2">${renderSquad(pb?.teamA, 'Pro-Bowl Squad A (Crimson)', '#cc0000')}${renderSquad(pb?.teamB, 'Pro-Bowl Squad B (Blue)', '#0055bb')}</div>`;

      $('pb-season-sel').addEventListener('change', (e) => { STATE.selectedSeason = Number(e.target.value); renderView(); });
      return;
    }

    if (sub === 'records') {
      const rec = d.leagueRecords || {};
      const items = [
        ['Highest Single-Week Team Score', rec.highestWeekTeam, true],
        ['Lowest Winning Team Score', rec.lowestWinTeam, true],
        ['Biggest Single-Game Blowout', rec.biggestBlowout, true],
        ['Closest Finish in League History', rec.closestFinish, true],
        ['Highest Single-Game Player Explosion', rec.highestSinglePlayer, false],
        ['Longest Winning Streak', rec.longestWinStreak, true]
      ];
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">CANTON ARCHIVES</span><h2 class="card-title">All-Time League Record Book</h2></div></div>
          <div class="card-body">
            <div class="grid-2">
              ${items.map(([lbl, r]) => `
                <div class="kpi-box" style="border-left:4px solid var(--ddsn-gold);">
                  <div class="kpi-lbl">${lbl}</div>
                  <div class="kpi-val" style="font-size:22px;margin:4px 0;">${r ? esc(r.label) : 'TBD'}</div>
                  <div style="font-size:12px;color:var(--text-secondary);">${r ? `${esc(ownerName(r.ownerId))}${r.season ? ` • ${r.season} Week ${r.week}` : ''}` : ''}</div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      return;
    }

    if (sub === 'wrapped') {
      const completed = d.seasons.filter((s) => s.isComplete);
      const sObj = completed.find((s) => s.season === Number(STATE.selectedSeason)) || completed[completed.length - 1] || d.latestSeason;
      const aw = (id) => d.seasonAwards.find((a) => a.season === sObj.season && a.awardId === id);
      const slides = [
        { k: `${sObj.season} SEASON IN REVIEW`, t: STATE.alumniActive ? 'The Alumni Cup Champion' : 'League Champion', v: ownerName(aw('champion')?.ownerId), d: aw('champion')?.statText || 'Season In Progress' },
        { k: `${sObj.season} SUPERSTAR`, t: 'League MVP & OPOY', v: aw('mvp')?.playerName || 'TBD', d: `${aw('mvp')?.statText || ''} | OPOY: ${aw('opoy')?.playerName || 'TBD'}` },
        { k: `${sObj.season} EXPLOSION & HUSTLE`, t: 'Nuclear Bomb & Waiver Steal', v: ownerName(aw('nuclear_bomb')?.ownerId), d: `${aw('nuclear_bomb')?.statText || ''} | Steal: ${aw('waiver_steal')?.statText || ''}` },
        { k: `${sObj.season} CONSOLATION & HARDWARE`, t: '1.01 Champion & League Loser', v: `1.01: ${ownerName(aw('pick_101')?.ownerId)}`, d: `League Loser: ${ownerName(aw('loser')?.ownerId)} • Iron Gauntlet: ${ownerName(aw('iron_gauntlet')?.ownerId)}` }
      ];
      const cur = slides[STATE.wrappedSlide % slides.length];

      root.innerHTML = `
        <div class="ddsn-card ddsn-card-dark anim-reveal" style="text-align:center;padding:34px 20px;">
          <div style="margin-bottom:16px;">
            <select id="wr-season-sel" class="control-select">
              ${d.seasons.slice().reverse().map((s) => `<option value="${s.season}" ${s.season === sObj.season ? 'selected' : ''}>${s.season} Season Wrapped</option>`).join('')}
            </select>
          </div>
          <span class="badge badge-gold">${esc(cur.k)} • SLIDE ${(STATE.wrappedSlide % slides.length) + 1} / ${slides.length}</span>
          <h2 style="font-family:var(--font-display);font-size:24px;color:#cbd5e1;margin:14px 0 6px;text-transform:uppercase;">${esc(cur.t)}</h2>
          <div style="font-family:var(--font-display);font-size:52px;font-weight:800;color:#fff;line-height:1.05;margin-bottom:12px;">${esc(cur.v)}</div>
          <p style="font-size:15px;color:#e7c86b;max-width:560px;margin:0 auto 24px;">${esc(cur.d)}</p>
          <div style="display:flex;justify-content:center;gap:10px;">
            <button id="wr-prev" class="btn-outline" style="background:transparent;color:#fff;" type="button">&larr; Previous</button>
            <button id="wr-next" class="btn-ddsn-red" type="button">Next Slide &rarr;</button>
          </div>
        </div>`;

      $('wr-season-sel').addEventListener('change', (e) => { STATE.selectedSeason = Number(e.target.value); STATE.wrappedSlide = 0; renderView(); });
      $('wr-prev').addEventListener('click', () => { STATE.wrappedSlide = (STATE.wrappedSlide + slides.length - 1) % slides.length; renderView(); });
      $('wr-next').addEventListener('click', () => { STATE.wrappedSlide = (STATE.wrappedSlide + 1) % slides.length; renderView(); });
      return;
    }

    // Default sub-tab: League-Wide All-Time Roster
    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header"><div class="card-title-group"><span class="card-kicker">SINGLE-SEASON PEAK PERFORMANCES</span><h2 class="card-title">League-Wide All-Time Roster</h2></div></div>
        <div class="ddsn-table-wrap">
          <table class="ddsn-table">
            <thead><tr><th>Slot</th><th>Player</th><th>Franchise</th><th class="num">Season</th><th class="num">Games</th><th class="num">Total Pts</th></tr></thead>
            <tbody>
              ${(d.leagueAllTimeRoster || []).map((p) => `
                <tr style="cursor:pointer;" data-inspect-player="${esc(p.pid)}">
                  <td><span class="badge badge-gold">${esc(p.slot)}</span></td>
                  <td><strong>${esc(p.name)}</strong> (${esc(p.pos)})</td>
                  <td>${esc(ownerName(p.ownerId))}</td>
                  <td class="num">${p.season}</td>
                  <td class="num">${p.games}</td>
                  <td class="num"><strong>${f1(p.pts)}</strong></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  /* ========================================================================
     9. ANALYTICS LAB (ELO TIMELINE + RACE, H2H + TAPE, SWAPPER, LUCK/EFF, POS)
     ======================================================================== */
  function renderAnalyticsView(root, sub) {
    const d = STATE.data;

    if (sub === 'h2h') {
      const fA = d.franchiseMap[STATE.tapeA] || d.franchises[0];
      const fB = d.franchiseMap[STATE.tapeB] || d.franchises[1] || fA;
      const h2hAB = fA.h2h[fB.ownerId] || { wins: 0, losses: 0, pf: 0, pa: 0 };

      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">HEAD-TO-HEAD COMPARISON</span><h2 class="card-title">Tale of the Tape</h2></div></div>
          <div class="card-body">
            <div class="filter-bar">
              <select id="tape-a">${d.franchises.map((f) => `<option value="${f.ownerId}" ${f.ownerId === fA.ownerId ? 'selected' : ''}>${esc(f.displayName)}</option>`).join('')}</select>
              <strong>VS</strong>
              <select id="tape-b">${d.franchises.map((f) => `<option value="${f.ownerId}" ${f.ownerId === fB.ownerId ? 'selected' : ''}>${esc(f.displayName)}</option>`).join('')}</select>
              <span class="badge badge-rivalry">Direct Series: ${h2hAB.wins}–${h2hAB.losses}</span>
            </div>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th class="num">${esc(fA.displayName)}</th><th style="text-align:center;">Metric</th><th>${esc(fB.displayName)}</th></tr></thead>
                <tbody>
                  ${[
                    ['Career Record', `${fA.wins}-${fA.losses}`, `${fB.wins}-${fB.losses}`],
                    ['Current / Peak ELO', `${Math.round(fA.elo)} / ${Math.round(fA.peakElo)}`, `${Math.round(fB.elo)} / ${Math.round(fB.peakElo)}`],
                    ['All-Time Power Index', f1(fA.powerIndex), f1(fB.powerIndex)],
                    ['Titles / Avg Finish', `${fA.titles} (#${fA.avgPlacement})`, `${fB.titles} (#${fB.avgPlacement})`],
                    ['Career PPG / Eff.', `${f1(fA.avgPpg)} / ${f1(fA.efficiencyPct)}%`, `${f1(fB.avgPpg)} / ${f1(fB.efficiencyPct)}%`],
                    ['BMF Weeks / Defenses', `${fA.bmfWeeksHeld} / ${fA.bmfDefenses}`, `${fB.bmfWeeksHeld} / ${fB.bmfDefenses}`]
                  ].map(([lbl, a, b]) => `<tr><td class="num"><strong>${esc(a)}</strong></td><td style="text-align:center;color:var(--text-muted);font-weight:700;">${lbl}</td><td><strong>${esc(b)}</strong></td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">ALL-TIME SERIES GRID</span><h2 class="card-title">Head-to-Head Rivalry Matrix</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table matrix-table">
              <thead><tr><th>Team</th>${d.franchises.map((o) => `<th>${esc(o.displayName.slice(0, 7))}</th>`).join('')}<th>Arch-Rival</th></tr></thead>
              <tbody>
                ${d.franchises.map((row) => `
                  <tr>
                    <td style="text-align:left;font-weight:700;cursor:pointer;" data-inspect-team="${esc(row.ownerId)}">${esc(row.displayName.slice(0, 14))}</td>
                    ${d.franchises.map((col) => {
                      if (row.ownerId === col.ownerId) return `<td class="matrix-cell-self">—</td>`;
                      const rec = row.h2h[col.ownerId] || { wins: 0, losses: 0 };
                      const cls = rec.wins > rec.losses ? 'matrix-cell-win' : (rec.losses > rec.wins ? 'matrix-cell-loss' : 'matrix-cell-even');
                      return `<td class="${cls}">${rec.wins}-${rec.losses}</td>`;
                    }).join('')}
                    <td><span class="badge badge-rivalry">${row.archRival ? esc(ownerName(row.archRival.oppOwnerId).slice(0, 12)) : '—'}</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      $('tape-a').addEventListener('change', (e) => { STATE.tapeA = e.target.value; renderView(); });
      $('tape-b').addEventListener('change', (e) => { STATE.tapeB = e.target.value; renderView(); });
      return;
    }

    if (sub === 'swapper') {
      const swap = d.scheduleSwapperBySeason[STATE.selectedSeason] || Object.values(d.scheduleSwapperBySeason)[0];
      const owners = swap?.owners || [];
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group"><span class="card-kicker">WHAT-IF MATRIX</span><h2 class="card-title">Schedule Swapper (${STATE.selectedSeason})</h2></div>
            <select id="sw-season" class="control-select">${d.seasons.slice().reverse().map((s) => `<option value="${s.season}" ${s.season === Number(STATE.selectedSeason) ? 'selected' : ''}>${s.season}</option>`).join('')}</select>
          </div>
          <div class="card-body">
            <p style="margin-top:0;font-size:12px;color:var(--text-secondary);">Rows = Team's actual weekly scores; Columns = Opponent's schedule played.</p>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table matrix-table">
                <thead><tr><th>Team \ Schedule</th>${owners.map((o) => `<th>${esc(ownerName(o).slice(0, 7))}</th>`).join('')}<th>Best</th><th>Worst</th></tr></thead>
                <tbody>
                  ${owners.map((rId) => {
                    const row = swap.matrix[rId];
                    return `
                      <tr>
                        <td style="text-align:left;font-weight:700;">${esc(ownerName(rId).slice(0, 13))}</td>
                        ${owners.map((cId) => {
                          const cell = row.bySchedule[cId];
                          if (!cell) return `<td>—</td>`;
                          const cls = rId === cId ? 'matrix-cell-even' : (cell.wins === row.best?.wins ? 'matrix-cell-win' : (cell.wins === row.worst?.wins ? 'matrix-cell-loss' : ''));
                          return `<td class="${cls}">${cell.wins}-${cell.losses}</td>`;
                        }).join('')}
                        <td class="matrix-cell-win">${row.best ? `${row.best.wins}-${row.best.losses}` : '—'}</td>
                        <td class="matrix-cell-loss">${row.worst ? `${row.worst.wins}-${row.worst.losses}` : '—'}</td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;
      $('sw-season').addEventListener('change', (e) => { STATE.selectedSeason = Number(e.target.value); renderView(); });
      return;
    }

    if (sub === 'efficiency') {
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">DEEP TELEMETRY</span><h2 class="card-title">All-Play Luck, Efficiency, Volatility &amp; Playoff Clutch Gene</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead>
                <tr>
                  <th>Franchise</th>
                  <th class="num">All-Play %</th>
                  <th class="num">Luck ${qBtn('all_play')}</th>
                  <th class="num">Lineup Eff. ${qBtn('efficiency')}</th>
                  <th class="num">Bench Left</th>
                  <th class="num">&lt;5pt / 50+pt</th>
                  <th class="num">Floor – Ceil (±SD)</th>
                  <th>Clutch Gene ${qBtn('clutch_gene')}</th>
                </tr>
              </thead>
              <tbody>
                ${d.standingsAllTime.map((f) => `
                  <tr>
                    <td><strong style="cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">${esc(f.displayName)}</strong></td>
                    <td class="num">${Math.round(f.allPlayPct * 100)}%</td>
                    <td class="num" style="font-weight:700;color:${f.luckIndex >= 0 ? 'var(--ddsn-green)' : 'var(--ddsn-red)'};">${f.luckIndex >= 0 ? '+' : ''}${f1(f.luckIndex)}</td>
                    <td class="num"><strong>${f1(f.efficiencyPct)}%</strong></td>
                    <td class="num">${Math.round(f.careerBenchLeft)}</td>
                    <td class="num">${f.heartbreakers} / ${f.blowouts}</td>
                    <td class="num">${Math.round(f.floorScore)} – ${Math.round(f.ceilingScore)} (±${f1(f.volatility)})</td>
                    <td><span class="badge ${f.clutchDelta >= 4 ? 'badge-green' : (f.clutchDelta <= -4 ? 'badge-red' : 'badge-silver')}">${esc(f.clutchTag)} (${f.clutchDelta >= 0 ? '+' : ''}${f1(f.clutchDelta)})</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    if (sub === 'positional') {
      const posKeys = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">THE WAR ROOM</span><h2 class="card-title">Positional Dominance vs. League Average (PPG Delta)</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Franchise</th>${posKeys.map((p) => `<th class="num">${p}</th>`).join('')}</tr></thead>
              <tbody>
                ${d.franchises.map((f) => `
                  <tr>
                    <td><strong style="cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">${esc(f.displayName)}</strong></td>
                    ${posKeys.map((p) => {
                      const v = f.posDom[p] || 0;
                      return `<td class="num" style="font-weight:700;color:${v >= 0 ? 'var(--ddsn-green)' : 'var(--ddsn-red)'};">${v >= 0 ? '+' : ''}${f1(v)}</td>`;
                    }).join('')}
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    // Default sub-tab: Multi-Season ELO SVG Chart + Animated Bar-Chart Race
    const timeline = d.eloTimeline || [];
    const race = d.barChartRace || [];
    const colors = ['#cc0000', '#0066cc', '#0a7e3e', '#d97706', '#7c3aed', '#0891b2', '#be185d', '#4f46e5', '#059669', '#ea580c', '#475569', '#111827'];
    const W = 860, H = 290, pad = 34;
    const allVals = timeline.flatMap((t) => Object.values(t.values));
    const minE = Math.min(1380, ...(allVals.length ? allVals : [1400]));
    const maxE = Math.max(1620, ...(allVals.length ? allVals : [1600]));

    const linesSvg = d.franchises.map((f, idx) => {
      const pts = timeline.map((snap, i) => {
        const x = pad + ((W - pad * 2) * i) / Math.max(1, timeline.length - 1);
        const v = snap.values[f.ownerId] || 1500;
        const y = pad + (H - pad * 2) * (1 - (v - minE) / Math.max(1, maxE - minE));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      return `<polyline points="${pts}" fill="none" stroke="${colors[idx % colors.length]}" stroke-width="2" opacity="0.88"><title>${esc(f.displayName)}</title></polyline>`;
    }).join('');

    STATE.raceIndex = Math.min(STATE.raceIndex, Math.max(0, race.length - 1));
    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header"><div class="card-title-group"><span class="card-kicker">MULTI-SEASON TRAJECTORY</span><h2 class="card-title">ELO Power Timeline (${timeline.length} Weeks) ${qBtn('current_elo')}</h2></div></div>
        <div class="card-body">
          <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="background:#fafbfc;border:1px solid var(--border-subtle);border-radius:4px;">
            <line x1="${pad}" y1="${H / 2}" x2="${W - pad}" y2="${H / 2}" stroke="#cbd5e1" stroke-dasharray="4 4"/>
            ${linesSvg}
          </svg>
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;font-size:11px;">
            ${d.franchises.map((f, i) => `<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:${colors[i % colors.length]};display:inline-block;"></span>${esc(f.displayName)} (Peak ${Math.round(f.peakElo)})</span>`).join('')}
          </div>
        </div>
      </div>

      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group"><span class="card-kicker">BROADCAST REPLAY</span><h2 class="card-title">Animated ELO Bar-Chart Race — <span id="race-label">${esc(race[STATE.raceIndex]?.label || '')}</span></h2></div>
          <div class="card-actions">
            <button id="btn-race-play" class="btn-ddsn-red" type="button">Play Race</button>
            <button id="btn-race-reset" class="btn-outline" type="button">Restart</button>
          </div>
        </div>
        <div class="card-body" id="race-stage"></div>
      </div>`;

    const drawRaceFrame = () => {
      const frame = race[STATE.raceIndex];
      const stage = $('race-stage');
      if (!frame || !stage) return;
      $('race-label').textContent = frame.label;
      stage.innerHTML = frame.entries.map((e, i) => {
        const pct = Math.max(12, Math.min(100, ((e.elo - 1300) / 420) * 100));
        return `
          <div style="display:grid;grid-template-columns:150px minmax(0,1fr) 56px;align-items:center;gap:10px;margin-bottom:6px;font-size:12px;">
            <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${i + 1}. ${esc(ownerName(e.ownerId))}</div>
            <div style="background:#edf0f4;height:16px;border-radius:4px;overflow:hidden;">
              <div class="race-bar-fill" style="width:${pct.toFixed(1)}%;height:100%;background:${i === 0 ? 'var(--ddsn-red)' : '#1e293b'};"></div>
            </div>
            <div class="num" style="font-weight:800;">${Math.round(e.elo)}</div>
          </div>`;
      }).join('');
    };
    drawRaceFrame();

    $('btn-race-play').addEventListener('click', () => {
      if (STATE.raceTimer) {
        clearInterval(STATE.raceTimer);
        STATE.raceTimer = null;
        $('btn-race-play').textContent = 'Play Race';
      } else {
        $('btn-race-play').textContent = 'Pause';
        STATE.raceTimer = setInterval(() => {
          STATE.raceIndex = (STATE.raceIndex + 1) % Math.max(1, race.length);
          drawRaceFrame();
        }, 420);
      }
    });
    $('btn-race-reset').addEventListener('click', () => { STATE.raceIndex = 0; drawRaceFrame(); });
  }

  /* ========================================================================
     10. LEAGUE DESK (TRADES, TRADE MACHINE + GRAPHIC, WAIVER RADAR, DRAFTS)
     ======================================================================== */
  function renderTransactionsView(root, sub) {
    const d = STATE.data;

    if (sub === 'trade_machine') {
      const tm = STATE.tradeMachine;
      const sideCount = tm.teamCount;

      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">INTERACTIVE DYNASTY ANALYZER &amp; SOCIAL MEDIA STUDIO</span>
              <h2 class="card-title">Trade Machine &amp; Social Trade Graphic Generator</h2>
            </div>
            <div class="card-actions">
              <select id="tm-count" class="control-select">
                <option value="2" ${sideCount === 2 ? 'selected' : ''}>2-Team Trade</option>
                <option value="3" ${sideCount === 3 ? 'selected' : ''}>3-Team Trade</option>
              </select>
              <select id="tm-badge" class="control-select">
                ${['BREAKING TRADE', 'BLOCKBUSTER', 'OFFICIAL DEAL', 'TRADE PROPOSAL'].map((b) => `<option value="${b}" ${tm.badge === b ? 'selected' : ''}>${b}</option>`).join('')}
              </select>
              <select id="tm-ratio" class="control-select">
                <option value="1:1" ${tm.ratio === '1:1' ? 'selected' : ''}>1:1 Square (IG / Discord)</option>
                <option value="16:9" ${tm.ratio === '16:9' ? 'selected' : ''}>16:9 Wide (X / Broadcast)</option>
              </select>
            </div>
          </div>
          <div class="card-body">
            <div class="grid-${sideCount}" style="margin-bottom:16px;">
              ${Array.from({ length: sideCount }).map((_, idx) => {
                const selOwner = tm.teams[idx] || d.franchises[idx]?.ownerId;
                tm.teams[idx] = selOwner;
                const fr = d.franchiseMap[selOwner];
                const rosterOpts = (fr?.currentRoster || []).map((pid) => {
                  const p = d.players[pid];
                  return p ? `<option value="${esc(p.name)} (${esc(p.pos)})">${esc(p.name)} (${esc(p.pos)})</option>` : '';
                }).join('');
                return `
                  <div class="kpi-box">
                    <div class="kpi-lbl">Side ${idx + 1} Receives</div>
                    <select class="control-select" style="width:100%;margin:6px 0;" data-tm-team="${idx}">
                      ${d.franchises.map((f) => `<option value="${f.ownerId}" ${f.ownerId === selOwner ? 'selected' : ''}>${esc(f.teamName)}</option>`).join('')}
                    </select>
                    <div style="display:flex;gap:4px;margin-bottom:6px;">
                      <select class="control-select" style="flex:1;" id="tm-pick-player-${idx}">
                        <option value="">+ Add Player or Pick…</option>
                        <option value="${d.season + 1} 1st Round Pick">${d.season + 1} 1st Round Pick</option>
                        <option value="${d.season + 1} 2nd Round Pick">${d.season + 1} 2nd Round Pick</option>
                        <option value="${d.season + 2} 1st Round Pick">${d.season + 2} 1st Round Pick</option>
                        ${rosterOpts}
                      </select>
                      <button class="btn-small" type="button" data-tm-add="${idx}">Add</button>
                    </div>
                    <div style="display:flex;gap:4px;margin-bottom:8px;">
                      <input type="text" id="tm-custom-${idx}" placeholder="Or type custom player/pick…" style="flex:1;padding:4px 7px;border:1px solid #ccc;border-radius:4px;font-size:12px;" />
                      <button class="btn-small" type="button" data-tm-add-custom="${idx}">+</button>
                    </div>
                    <div>
                      ${(tm.assets[idx] || []).map((a, aIdx) => `
                        <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px;background:var(--bg-subtle);border-radius:3px;margin-bottom:4px;font-size:12px;font-weight:600;">
                          <span>${esc(a)}</span>
                          <button type="button" style="border:none;background:none;color:var(--ddsn-red);cursor:pointer;font-weight:800;" data-tm-del="${idx}::${aIdx}">&times;</button>
                        </div>`).join('') || '<div style="font-size:11px;color:var(--text-muted);">No assets added yet.</div>'}
                    </div>
                  </div>`;
              }).join('')}
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
              <button id="btn-tm-generate" class="btn-ddsn-red" type="button">Generate &amp; Download Trade Graphic PNG</button>
              <button id="btn-tm-preview" class="btn-dark" type="button">Preview Graphic Below</button>
            </div>
            <div id="tm-preview-box" style="margin-top:16px;text-align:center;"></div>
          </div>
        </div>`;

      const buildCfg = () => ({
        headlineBadge: tm.badge,
        aspectRatio: tm.ratio,
        leagueName: d.leagueName,
        subtitle: `Season ${d.season} • Official DDSN Trade Wire`,
        sides: Array.from({ length: tm.teamCount }).map((_, i) => ({
          teamName: d.franchiseMap[tm.teams[i]]?.teamName || `Team ${i + 1}`,
          receives: tm.assets[i].length ? tm.assets[i] : ['Select assets above']
        }))
      });

      $('tm-count').addEventListener('change', (e) => { tm.teamCount = Number(e.target.value); renderView(); });
      $('tm-badge').addEventListener('change', (e) => { tm.badge = e.target.value; });
      $('tm-ratio').addEventListener('change', (e) => { tm.ratio = e.target.value; });
      root.querySelectorAll('[data-tm-team]').forEach((s) => s.addEventListener('change', (e) => { tm.teams[Number(s.getAttribute('data-tm-team'))] = e.target.value; renderView(); }));
      root.querySelectorAll('[data-tm-add]').forEach((b) => b.addEventListener('click', () => {
        const idx = Number(b.getAttribute('data-tm-add'));
        const val = $(`tm-pick-player-${idx}`).value;
        if (val) { tm.assets[idx].push(val); renderView(); }
      }));
      root.querySelectorAll('[data-tm-add-custom]').forEach((b) => b.addEventListener('click', () => {
        const idx = Number(b.getAttribute('data-tm-add-custom'));
        const val = $(`tm-custom-${idx}`).value.trim();
        if (val) { tm.assets[idx].push(val); renderView(); }
      }));
      root.querySelectorAll('[data-tm-del]').forEach((b) => b.addEventListener('click', () => {
        const [i, ai] = b.getAttribute('data-tm-del').split('::').map(Number);
        tm.assets[i].splice(ai, 1);
        renderView();
      }));
      $('btn-tm-generate').addEventListener('click', () => {
        global.DDSNGraphics.generateTradeGraphicPNG(buildCfg(), true);
        toast('Social Media Trade Graphic PNG downloaded!', 'success');
      });
      $('btn-tm-preview').addEventListener('click', () => {
        const url = global.DDSNGraphics.generateTradeGraphicPNG(buildCfg(), false);
        $('tm-preview-box').innerHTML = `<img src="${url}" alt="Trade Graphic Preview" style="max-width:100%;max-height:520px;border-radius:8px;box-shadow:var(--shadow-lg);"/>`;
      });
      return;
    }

    if (sub === 'waivers') {
      const wr = d.waiverRadar || { freeAgentTargets: [], panicDrops: [] };
      root.innerHTML = `
        <div class="grid-2">
          <div class="ddsn-card anim-reveal">
            <div class="card-header"><div class="card-title-group"><span class="card-kicker">SLEEPER 24H TRENDING • UNROSTERED IN YOUR LEAGUE</span><h2 class="card-title">Live Free Agent Radar</h2></div></div>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Player</th><th>NFL</th><th class="num">24h Adds</th></tr></thead>
                <tbody>
                  ${wr.freeAgentTargets.map((p) => `
                    <tr><td><strong>${esc(p.name)}</strong> <span class="badge badge-green">${esc(p.pos)}</span></td><td>${esc(p.team || 'FA')}</td><td class="num"><strong>+${(p.count || 0).toLocaleString()}</strong></td></tr>`).join('') || '<tr><td colspan="3">All top trending players are already rostered!</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="ddsn-card anim-reveal">
            <div class="card-header"><div class="card-title-group"><span class="card-kicker">ROSTERED PLAYERS GETTING MASS-DROPPED</span><h2 class="card-title">Panic Watch Ticker</h2></div></div>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Player</th><th>Owned By</th><th class="num">24h Drops</th></tr></thead>
                <tbody>
                  ${wr.panicDrops.map((p) => `
                    <tr><td><strong>${esc(p.name)}</strong> <span class="badge badge-red">${esc(p.pos)}</span></td><td>${esc(ownerName(p.ownerId))}</td><td class="num" style="color:var(--ddsn-red);font-weight:700;">-${(p.count || 0).toLocaleString()}</td></tr>`).join('') || '<tr><td colspan="3">No rostered panic drops detected.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">HISTORICAL WAIVER &amp; FAAB LOG</span><h2 class="card-title">Biggest Waiver Wire Steals</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Season/Wk</th><th>Player</th><th>Signed By</th><th class="num">FAAB</th><th class="num">Season Pts</th></tr></thead>
              <tbody>
                ${(d.waiverLog || []).slice(0, 15).map((w) => `
                  <tr style="cursor:pointer;" data-inspect-player="${esc(w.playerId)}">
                    <td>${w.season} W${w.week}</td>
                    <td><strong>${esc(w.playerName)}</strong> (${esc(w.pos)})</td>
                    <td>${esc(ownerName(w.ownerId))}</td>
                    <td class="num">$${w.faab}</td>
                    <td class="num"><strong>${f1(w.seasonPts)}</strong></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    if (sub === 'drafts') {
      const cls = d.draftRedrafts.find((x) => x.season === Number(STATE.selectedSeason)) || d.draftRedrafts[d.draftRedrafts.length - 1];
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header">
            <div class="card-title-group">
              <span class="card-kicker">COLOR-CODED DRAFT BOARD, REDRAFT &amp; LIVE TV MODE</span>
              <h2 class="card-title">${cls?.season || d.season} Draft Board &amp; Class Report Card</h2>
            </div>
            <div class="card-actions">
              <select id="dr-season" class="control-select">${d.draftRedrafts.slice().reverse().map((x) => `<option value="${x.season}" ${x.season === cls?.season ? 'selected' : ''}>${x.season} Draft</option>`).join('')}</select>
              <button id="btn-live-draft-poll" class="${STATE.draftPollActive ? 'btn-ddsn-red' : 'btn-outline'}" type="button">${STATE.draftPollActive ? 'Live 10s Poll: ON' : 'Start 10s Live Draft TV Poll'}</button>
            </div>
          </div>
          <div class="card-body">
            ${cls?.steal ? `
              <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
                <span class="badge badge-green">Class Steal: ${esc(cls.steal.name)} (Drafted #${cls.steal.pickNo} &rarr; Redraft #${cls.steal.redraftRank}, ${f1(cls.steal.ptsSinceDraft)} pts)</span>
                ${cls.bust ? `<span class="badge badge-red">Class Bust: ${esc(cls.bust.name)} (Drafted #${cls.bust.pickNo} &rarr; Redraft #${cls.bust.redraftRank})</span>` : ''}
              </div>` : ''}
            <div class="draft-board-grid" style="grid-template-columns:repeat(auto-fill, minmax(175px, 1fr));margin-bottom:18px;">
              ${(cls?.picks || []).map((p) => `
                <div class="draft-cell pos-${esc(p.pos)}" data-inspect-player="${esc(p.playerId)}">
                  <div style="display:flex;justify-content:space-between;font-weight:800;font-size:10px;color:#4b5563;">
                    <span>${p.round}.${String(p.slot).padStart(2, '0')} (#${p.pickNo})</span><span>${esc(p.pos)}</span>
                  </div>
                  <div style="font-weight:800;font-size:13px;margin:2px 0;">${esc(p.name)}</div>
                  <div style="font-size:11px;color:#374151;">${esc(ownerName(p.ownerId))} • ${f1(p.ptsSinceDraft)} pts</div>
                </div>`).join('')}
            </div>

            <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:0 0 8px;">Retroactive Class Redraft (Ranked by Actual Points Produced)</h3>
            <div class="ddsn-table-wrap">
              <table class="ddsn-table">
                <thead><tr><th>Redraft #</th><th>Player</th><th>Drafted By</th><th class="num">Orig Pick</th><th class="num">Value Shift</th><th class="num">Pts Since Draft</th></tr></thead>
                <tbody>
                  ${(cls?.redraft || []).slice(0, 16).map((p) => `
                    <tr style="cursor:pointer;" data-inspect-player="${esc(p.playerId)}">
                      <td class="rank-num">${p.redraftRank}</td>
                      <td><strong>${esc(p.name)}</strong> (${esc(p.pos)})</td>
                      <td>${esc(ownerName(p.ownerId))}</td>
                      <td class="num">#${p.pickNo}</td>
                      <td class="num" style="font-weight:700;color:${p.valueDiff >= 0 ? 'var(--ddsn-green)' : 'var(--ddsn-red)'};">${p.valueDiff >= 0 ? `+${p.valueDiff}` : p.valueDiff}</td>
                      <td class="num"><strong>${f1(p.ptsSinceDraft)}</strong></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;

      $('dr-season').addEventListener('change', (e) => { STATE.selectedSeason = Number(e.target.value); renderView(); });
      $('btn-live-draft-poll').addEventListener('click', () => {
        if (STATE.draftPollActive) {
          clearInterval(STATE.draftPollTimer);
          STATE.draftPollTimer = null;
          STATE.draftPollActive = false;
          toast('Live Draft 10s polling stopped.');
          renderView();
        } else {
          STATE.draftPollActive = true;
          toast('Live Draft Day TV 10-second polling active!', 'success');
          STATE.draftPollTimer = setInterval(async () => {
            if (d.source === 'sleeper') {
              const fresh = await global.DDSNEngine.loadSleeperLeague(d.leagueId);
              STATE.data = fresh;
            }
            if (STATE.tab === 'transactions' && getSubTab('transactions') === 'drafts') renderView();
          }, 10000);
          renderView();
        }
      });
      return;
    }

    // Default sub-tab: Retroactive Trade Grader & Alliance Watch
    root.innerHTML = `
      ${(d.alliances || []).length ? `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">COLLUSION / PIPELINE TRACKER</span><h2 class="card-title">Alliance Watch (Most Frequent Trade Partners)</h2></div></div>
          <div class="card-body" style="display:flex;flex-wrap:wrap;gap:10px;">
            ${d.alliances.slice(0, 5).map((al) => `
              <span class="badge badge-dark">${esc(ownerName(al.ownerA))} &harr; ${esc(ownerName(al.ownerB))}: ${al.count} Deal(s)</span>`).join('')}
          </div>
        </div>` : ''}

      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group"><span class="card-kicker">TRACES ACTUAL POINTS &amp; EXACT DRAFTED PLAYERS FOR TRADED PICKS</span><h2 class="card-title">Retroactive Trade Grader (${d.gradedTrades.length} Trades)</h2></div>
          <button class="btn-ddsn-red" type="button" data-go="transactions:trade_machine">Open Trade Graphic Studio</button>
        </div>
        <div class="card-body">
          ${d.gradedTrades.map((tr, tIdx) => `
            <div class="kpi-box" style="margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span class="badge badge-silver">${tr.season} WEEK ${tr.week} • NET VALUE GAP +${f1(tr.fleeceGap)}</span>
                <button class="btn-small" type="button" data-export-logged-trade="${tIdx}">Download Trade PNG</button>
              </div>
              <div class="grid-${Math.min(3, tr.sides.length)}">
                ${tr.sides.map((sd) => {
                  const gCls = sd.grade.startsWith('A') ? 'grade-A' : (sd.grade.startsWith('B') ? 'grade-B' : (sd.grade === 'C' ? 'grade-C' : 'grade-DF'));
                  return `
                    <div style="padding:10px;background:var(--bg-subtle);border-radius:6px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                        <strong style="cursor:pointer;" data-inspect-team="${esc(sd.ownerId)}">${esc(ownerName(sd.ownerId))}</strong>
                        <span class="grade-badge ${gCls}">${esc(sd.grade)}</span>
                      </div>
                      ${sd.receivedAssets.map((a) => `<div style="font-size:12px;margin-bottom:3px;">• ${esc(a.label)} <strong>(${f1(a.pointsProduced)} pts)</strong></div>`).join('')}
                    </div>`;
                }).join('')}
              </div>
            </div>`).join('') || '<p>No completed trades recorded in this league yet.</p>'}
        </div>
      </div>`;

    bindHomeAndArticleEvents(root, []);
    root.querySelectorAll('[data-export-logged-trade]').forEach((b) => {
      b.addEventListener('click', () => {
        const tr = d.gradedTrades[Number(b.getAttribute('data-export-logged-trade'))];
        if (!tr) return;
        global.DDSNGraphics.generateTradeGraphicPNG({
          headlineBadge: 'OFFICIAL TRADE',
          aspectRatio: '1:1',
          leagueName: d.leagueName,
          subtitle: `${tr.season} Week ${tr.week} • Retroactive DDSN Trade Grade`,
          sides: tr.sides.map((sd) => ({
            teamName: d.franchiseMap[sd.ownerId]?.teamName || ownerName(sd.ownerId),
            grade: sd.grade,
            receives: sd.receivedAssets.map((a) => a.label)
          }))
        }, true);
        toast('Trade Graphic PNG downloaded!', 'success');
      });
    });
  }

  /* ========================================================================
     11. DYNASTY HQ & OFFSEASON CENTRAL (DYNASTY-ONLY, YEAR-ROUND ACCESS)
     ======================================================================== */
  function renderDynastyView(root, sub) {
    const d = STATE.data;
    if (!d.isDynasty) {
      root.innerHTML = `<div class="ddsn-card"><div class="card-body"><h2>Dynasty HQ</h2><p>This league is detected as ${esc(d.formatLabel)}. Dynasty War Room &amp; Offseason Central modules are strictly gated for Dynasty leagues.</p></div></div>`;
      return;
    }

    if (sub === 'capital') {
      const cap = d.futureCapital;
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">ROSTER AGE VS. POWER QUADRANT &amp; AGE CLIFF</span><h2 class="card-title">3-Year Championship Window &amp; Age Cliff Monitor</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Franchise</th><th class="num">Avg Starter Age</th><th class="num">Live ELO</th><th>3-Year Window</th><th>Age Cliff Risk Players (RB 27+, WR 30+)</th></tr></thead>
              <tbody>
                ${d.franchises.map((f) => `
                  <tr>
                    <td><strong style="cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">${esc(f.displayName)}</strong></td>
                    <td class="num"><strong>${f1(f.avgStarterAge)}</strong></td>
                    <td class="num">${Math.round(f.elo)}</td>
                    <td><span class="badge ${f.windowForecast.includes('Ascending') ? 'badge-green' : (f.windowForecast.includes('Closing') ? 'badge-red' : 'badge-blue')}">${esc(f.windowForecast)}</span></td>
                    <td style="font-size:12px;">${(f.ageCliffPlayers || []).slice(0, 4).map((p) => `${esc(p.name)} (${p.pos} ${p.age})`).join(', ') || '<span style="color:var(--ddsn-green);">None</span>'}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">MULTI-YEAR SLEEPER TRADED PICKS</span><h2 class="card-title">Future Draft Pick Capital (${cap.years.join(' – ')})</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Franchise</th><th class="num">Capital Index</th><th class="num">1sts</th><th class="num">2nds</th><th>Owned 1st &amp; 2nd Round Stash</th></tr></thead>
              <tbody>
                ${d.franchises.slice().sort((a, b) => b.futurePickScore - a.futurePickScore).map((f) => {
                  const row = cap.byOwner[f.ownerId];
                  const topPicks = (row?.picks || []).filter((p) => p.round <= 2);
                  return `
                    <tr>
                      <td><strong>${esc(f.displayName)}</strong></td>
                      <td class="num"><strong>${f.futurePickScore}/100</strong></td>
                      <td class="num">${row?.firsts || 0}</td>
                      <td class="num">${row?.seconds || 0}</td>
                      <td style="font-size:11px;">${topPicks.map((p) => `<span class="badge ${p.round === 1 ? 'badge-gold' : 'badge-silver'}" style="margin:2px;">${p.season} R${p.round}${p.originalOwnerId !== f.ownerId ? ` (${esc(ownerName(p.originalOwnerId).slice(0, 7))})` : ''}</span>`).join('')}</td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    if (sub === 'compliance') {
      const audit = d.complianceAudit || [];
      const buzz = d.nflBuzz || { unsignedFreeAgents: [], backupWatch: [], hypeRisers: [] };
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">COMMISSIONER PRE-DRAFT CHECKLIST</span><h2 class="card-title">Roster Cutdown, IR &amp; Taxi Squad Compliance Auditor</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Franchise</th><th class="num">Active / Cap</th><th class="num">IR</th><th class="num">Taxi</th><th>Compliance Status</th></tr></thead>
              <tbody>
                ${audit.map((a) => `
                  <tr>
                    <td><strong>${esc(ownerName(a.ownerId))}</strong></td>
                    <td class="num">${a.activeCount} / ${a.activeSlots}</td>
                    <td class="num">${a.irCount}</td>
                    <td class="num">${a.taxiCount}</td>
                    <td>${a.compliant ? '<span class="badge badge-green">COMPLIANT</span>' : a.issues.map((i) => `<span class="badge badge-red" style="margin:2px;">${esc(i)}</span>`).join('')}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="ddsn-card anim-reveal">
            <div class="card-header"><div class="card-title-group"><span class="card-kicker">NFL FREE AGENCY WATCH</span><h2 class="card-title">Rostered Unsigned Free Agents</h2></div></div>
            <div class="card-body">
              ${buzz.unsignedFreeAgents.map((p) => `<div style="padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:13px;"><strong>${esc(p.name)}</strong> (${esc(p.pos)}, Age ${p.age || '—'}) — Owned by ${esc(ownerName(p.ownerId))}</div>`).join('') || '<p>No rostered unsigned NFL free agents detected.</p>'}
            </div>
          </div>
          <div class="ddsn-card anim-reveal">
            <div class="card-header"><div class="card-title-group"><span class="card-kicker">SLEEPER MARKET HYPE</span><h2 class="card-title">Rostered Offseason Risers</h2></div></div>
            <div class="card-body">
              ${buzz.hypeRisers.map((p) => `<div style="padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:13px;"><strong>${esc(p.name)}</strong> (${esc(p.pos)} • ${esc(p.team || 'FA')}) — +${(p.count || 0).toLocaleString()} adds (${esc(ownerName(p.ownerId))})</div>`).join('') || '<p>No trending rostered risers right now.</p>'}
            </div>
          </div>
        </div>`;
      return;
    }

    if (sub === 'hotstove') {
      const sortedAct = [...d.franchises].sort((a, b) => (b.tradeCount + b.waiverMoves) - (a.tradeCount + a.waiverMoves));
      root.innerHTML = `
        <div class="ddsn-card anim-reveal">
          <div class="card-header"><div class="card-title-group"><span class="card-kicker">OFFSEASON ACTIVITY TRACKER</span><h2 class="card-title">"Who's Awake?" GM Activity Meter</h2></div></div>
          <div class="ddsn-table-wrap">
            <table class="ddsn-table">
              <thead><tr><th>Franchise</th><th class="num">Trades</th><th class="num">Waivers</th><th class="num">Total Moves</th><th>Status</th></tr></thead>
              <tbody>
                ${sortedAct.map((f, i) => `
                  <tr>
                    <td><strong style="cursor:pointer;" data-inspect-team="${esc(f.ownerId)}">${esc(f.displayName)}</strong></td>
                    <td class="num">${f.tradeCount}</td>
                    <td class="num">${f.waiverMoves}</td>
                    <td class="num"><strong>${f.tradeCount + f.waiverMoves}</strong></td>
                    <td><span class="badge ${i < 3 ? 'badge-green' : (i >= sortedAct.length - 3 ? 'badge-red' : 'badge-silver')}">${i < 3 ? '24/7 Grinder' : (i >= sortedAct.length - 3 ? 'Hibernating' : 'Active')}</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    // Default sub-tab: Rookie Draft Command Center & Team Needs Mock Projector
    const order = d.getDraftOrder(d.season, STATE.alumniActive);
    root.innerHTML = `
      <div class="ddsn-card anim-reveal">
        <div class="card-header">
          <div class="card-title-group">
            <span class="card-kicker">DYNASTY ROOKIE DRAFT COMMAND CENTER</span>
            <h2 class="card-title">${d.season + 1} Round 1 Draft Order &amp; ESPN Team Needs Mock Projector</h2>
          </div>
          <span class="badge ${STATE.alumniActive ? 'badge-gold' : 'badge-silver'}">${STATE.alumniActive ? 'ALUMNI LINEAR ACTIVE' : 'STANDARD ORDER'}</span>
        </div>
        <div class="ddsn-table-wrap">
          <table class="ddsn-table">
            <thead><tr><th>Pick</th><th>On The Clock</th><th>#1 Positional Need</th><th>Draft Strategy Tag</th><th>Origin / Path</th></tr></thead>
            <tbody>
              ${order.map((row) => {
                const holder = d.franchiseMap[row.currentOwnerId];
                const posEntries = Object.entries(holder?.posDom || {}).filter(([p]) => ['QB', 'RB', 'WR', 'TE'].includes(p)).sort((a, b) => a[1] - b[1]);
                const needPos = posEntries[0]?.[0] || 'RB';
                const strat = row.slot <= 3 ? (holder?.futurePickScore >= 70 ? 'Stay Put (BPA)' : 'Prime Trade-Down')
                  : (holder?.elo >= 1530 ? 'Prime Trade-Up' : 'Stay Put');
                return `
                  <tr>
                    <td><span class="badge ${row.slot === 1 ? 'badge-gold' : 'badge-silver'}">${esc(row.pickCode)}</span></td>
                    <td>
                      <strong style="cursor:pointer;" data-inspect-team="${esc(row.currentOwnerId)}">${esc(ownerName(row.currentOwnerId))}</strong>
                      ${row.currentOwnerId !== row.originalOwnerId ? `<div style="font-size:11px;color:var(--ddsn-blue);">via ${esc(ownerName(row.originalOwnerId))}</div>` : ''}
                    </td>
                    <td><span class="badge badge-red">Need: ${needPos}</span></td>
                    <td><span class="badge badge-blue">${strat}</span></td>
                    <td style="font-size:12px;">${esc(row.reason)}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  /* ========================================================================
     MODALS & SLIDE-OVER DRAWERS (PLAYER, TROPHY, ARTICLE, FORMULA, BET SLIP, GRAPHICS)
     ======================================================================== */
  function openModal(kicker, title, html) {
    $('modal-kicker').textContent = kicker;
    $('modal-title').textContent = title;
    $('ddsn-modal-body').innerHTML = html;
    $('ddsn-modal-backdrop').classList.remove('hidden');
  }

  function closeModal() { $('ddsn-modal-backdrop').classList.add('hidden'); }

  function openDrawer(kicker, title, html) {
    $('drawer-kicker').textContent = kicker;
    $('drawer-title').textContent = title;
    $('ddsn-drawer-body').innerHTML = html;
    $('ddsn-drawer-backdrop').classList.remove('hidden');
  }

  function closeDrawer() { $('ddsn-drawer-backdrop').classList.add('hidden'); }

  function openFormulaModal(key) {
    const f = global.DDSNEngine.FORMULAS[key];
    if (!f) return;
    openModal('DDSN STAT FORMULA', f.title, `
      <div style="padding:12px;background:#151820;color:#4ade80;font-family:monospace;border-radius:6px;margin-bottom:12px;font-size:13px;">${esc(f.formula)}</div>
      <p style="margin:0;font-size:14px;line-height:1.6;">${esc(f.detail)}</p>`);
  }

  function openPlayerModal(pid) {
    const d = STATE.data;
    const pc = d?.playerCareerMap?.[pid];
    const p = d?.players?.[pid];
    if (!pc && !p) return;

    const name = pc?.name || p?.name || pid;
    const pos = pc?.pos || p?.pos || 'FLEX';
    const timeline = pc?.ownerTimeline || [];
    openModal(`PLAYER SPOTLIGHT • ${pos} • ${p?.team || 'FA'}`, name, `
      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-val">${f1(pc?.totalPts || 0)}</div><div class="kpi-lbl">Career League Pts</div></div>
        <div class="kpi-box"><div class="kpi-val">${pc?.games || 0}</div><div class="kpi-lbl">Starts Logged</div></div>
        <div class="kpi-box"><div class="kpi-val">${f1(pc?.bestSeasonPts || 0)}</div><div class="kpi-lbl">Best Season (${pc?.bestSeasonYear || '—'})</div></div>
        <div class="kpi-box"><div class="kpi-val">${f1(pc?.bestWeek?.pts || 0)}</div><div class="kpi-lbl">Best Single Week</div></div>
      </div>
      <h3 style="font-family:var(--font-display);text-transform:uppercase;margin:10px 0 6px;">Jersey Swap Ownership Timeline</h3>
      <div class="jersey-swap-track">
        ${timeline.map((seg, i) => `
          ${i > 0 ? '<span style="font-weight:800;color:var(--ddsn-red);">&rarr;</span>' : ''}
          <div class="jersey-node">
            <div style="font-size:10px;font-weight:800;color:var(--text-muted);">${seg.startSeason}${seg.endSeason !== seg.startSeason ? `–${seg.endSeason}` : ''}</div>
            <div style="font-weight:700;font-size:13px;">${esc(ownerName(seg.ownerId))}</div>
            <div style="font-size:11px;color:var(--ddsn-green);font-weight:700;">${f1(seg.pts)} pts (${f1(seg.pts / Math.max(1, seg.games))} PPG)</div>
          </div>`).join('') || '<p>No started games recorded yet.</p>'}
      </div>`);
  }

  function openTrophyModal(season, awardId) {
    const d = STATE.data;
    const aw = d.seasonAwards.find((a) => a.season === Number(season) && a.awardId === awardId);
    const meta = global.DDSNArt.TROPHY_CATALOG[awardId];
    if (!aw || !meta) return;
    const title = STATE.alumniActive ? meta.alumniName : meta.name;

    openModal(`${aw.season} DDSN HARDWARE`, title, `
      <div style="display:grid;grid-template-columns:190px minmax(0,1fr);gap:18px;align-items:center;">
        <div class="trophy-shelf metallic-sheen" style="height:210px;display:flex;align-items:center;justify-content:center;">
          ${global.DDSNArt.renderTrophySVG(awardId, { isAlumni: STATE.alumniActive })}
        </div>
        <div>
          <span class="badge badge-gold">${aw.season} SEASON</span>
          <h3 style="font-family:var(--font-display);font-size:28px;margin:8px 0 4px;">${aw.tbd ? 'TBD — Season Active' : esc(ownerName(aw.ownerId))}</h3>
          ${aw.playerName ? `<div style="font-weight:700;color:var(--ddsn-blue);margin-bottom:6px;">Honoree Player: ${esc(aw.playerName)}</div>` : ''}
          <p style="font-weight:700;margin:0 0 8px;">${esc(aw.statText)}</p>
          <p style="font-size:13px;color:var(--text-secondary);margin:0;">${esc(meta.description)}</p>
        </div>
      </div>`);
  }

  function openArticleModal(art) {
    openModal(`${art.category} • DDSN BROADCAST DESK`, art.headline, `
      <div class="article-byline"><span>${esc(art.writer)}</span><span>•</span><span>${esc(art.timestamp)}</span></div>
      <p style="font-weight:700;font-size:15px;color:#111827;">${esc(art.subhead)}</p>
      ${art.stats?.length ? `<div class="article-stat-strip">${art.stats.map((s) => `<div><div class="stat-callout-val">${esc(s.val)}</div><div class="stat-callout-lbl">${esc(s.lbl)}</div></div>`).join('')}</div>` : ''}
      ${art.pullQuote ? `<blockquote class="article-pullquote">${esc(art.pullQuote)}</blockquote>` : ''}
      <div class="article-prose">${(art.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}</div>`);
  }

  function openBetSlipDrawer() {
    const d = STATE.data;
    const st = global.DDSNSportsbook.loadBankrollState(d.leagueId);
    const parlayOdds = global.DDSNSportsbook.computeParlayOdds(st.slipLegs);

    openDrawer(`BANKROLL: $${st.balance.toFixed(2)}`, `DDSN Bet Slip (${st.slipLegs.length})`, `
      <div style="margin-bottom:18px;">
        ${st.slipLegs.length ? `
          ${st.slipLegs.map((l) => `
            <div class="kpi-box" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
              <div><div class="kpi-lbl">${esc(l.marketLabel || l.market)}</div><strong>${esc(l.label)}</strong></div>
              <span class="badge badge-green">${global.DDSNSportsbook.formatAmerican(l.americanOdds)}</span>
            </div>`).join('')}
          <div style="display:flex;gap:8px;align-items:center;margin-top:10px;">
            <input id="slip-stake" type="number" min="1" max="${st.balance}" value="50" style="width:110px;padding:7px;border:1px solid #ccc;border-radius:4px;font-weight:700;" />
            <button id="btn-place-ticket" class="btn-ddsn-red" type="button" style="flex:1;">Place ${st.slipLegs.length > 1 ? 'Parlay' : 'Bet'} (${global.DDSNSportsbook.formatAmerican(parlayOdds)})</button>
            <button id="btn-clear-slip" class="btn-outline" type="button">Clear</button>
          </div>` : '<p style="color:var(--text-muted);">Click any Vegas Spread, Moneyline, Total, or Future button to add picks to your slip.</p>'}
      </div>

      <h3 style="font-family:var(--font-display);text-transform:uppercase;border-top:1px solid var(--border-card);padding-top:14px;">Recent Tickets (${st.tickets.length})</h3>
      ${st.tickets.slice(0, 12).map((tk, idx) => `
        <div class="kpi-box" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${esc(tk.type)} • ${esc(tk.id)}</strong>
            <span class="badge ${tk.status === 'WON' ? 'badge-green' : (tk.status === 'LOST' ? 'badge-red' : 'badge-gold')}">${esc(tk.status)}</span>
          </div>
          <div style="font-size:12px;margin:5px 0;">${tk.legs.map((l) => `• ${esc(l.label)} (${global.DDSNSportsbook.formatAmerican(l.americanOdds)})`).join('<br/>')}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
            <span>Wager $${tk.stake} &rarr; <strong>Payout $${tk.potentialPayout}</strong></span>
            <button class="btn-small" type="button" data-dl-ticket="${idx}">Export PNG</button>
          </div>
        </div>`).join('') || '<p style="font-size:12px;color:var(--text-muted);">No tickets placed yet.</p>'}`);

    $('btn-place-ticket')?.addEventListener('click', () => {
      const res = global.DDSNSportsbook.placeBetTicket(d.leagueId, $('slip-stake').value);
      if (!res.ok) { toast(res.error); return; }
      toast(`Ticket ${res.ticket.id} locked in!`, 'success');
      openBetSlipDrawer();
      if (STATE.tab === 'sportsbook') renderView();
    });
    $('btn-clear-slip')?.addEventListener('click', () => {
      global.DDSNSportsbook.clearSlip(d.leagueId);
      openBetSlipDrawer();
      if (STATE.tab === 'sportsbook') renderView();
    });
    $('ddsn-drawer-body').querySelectorAll('[data-dl-ticket]').forEach((b) => {
      b.addEventListener('click', () => {
        const tk = st.tickets[Number(b.getAttribute('data-dl-ticket'))];
        if (tk) { global.DDSNGraphics.generateBetSlipPNG(tk, d.leagueName, true); toast('Bet Slip PNG downloaded!', 'success'); }
      });
    });
  }

  function openSaveCodeModal() {
    const d = STATE.data;
    const code = global.DDSNSportsbook.exportSaveCode(d.leagueId);
    openModal('BANKROLL BACKUP & SYNC', 'Copy or Restore DDSN Save Code', `
      <p style="margin-top:0;font-size:13px;">Because DDSN runs free on static GitHub Pages, your bankroll lives in this browser's localStorage. Copy this Save Code to back up your balance or move it between phone and laptop:</p>
      <textarea id="sc-out" readonly style="width:100%;height:74px;font-family:monospace;font-size:11px;padding:8px;">${esc(code)}</textarea>
      <div style="display:flex;gap:8px;margin:8px 0 16px;">
        <button id="btn-copy-sc" class="btn-ddsn-red" type="button">Copy Save Code</button>
        <button id="btn-reset-bank" class="btn-outline" type="button">Reset Bankroll to $1,000</button>
      </div>
      <label style="font-weight:700;font-size:12px;">Restore From Save Code:</label>
      <textarea id="sc-in" placeholder="Paste Save Code here…" style="width:100%;height:66px;font-family:monospace;font-size:11px;padding:8px;margin:6px 0;"></textarea>
      <button id="btn-import-sc" class="btn-dark" type="button">Import &amp; Restore Bankroll</button>`);

    $('btn-copy-sc').addEventListener('click', () => {
      navigator.clipboard?.writeText(code);
      toast('Save Code copied to clipboard!', 'success');
    });
    $('btn-reset-bank').addEventListener('click', () => {
      global.DDSNSportsbook.resetBankroll(d.leagueId);
      toast('Bankroll reset to $1,000.00');
      closeModal();
      if (STATE.tab === 'sportsbook') renderView();
    });
    $('btn-import-sc').addEventListener('click', () => {
      const res = global.DDSNSportsbook.importSaveCode(d.leagueId, $('sc-in').value);
      if (!res.ok) { toast(res.error); return; }
      toast(`Bankroll restored ($${res.state.balance.toFixed(2)})!`, 'success');
      closeModal();
      if (STATE.tab === 'sportsbook') renderView();
    });
  }

  function openGraphicsStudioDrawer() {
    const d = STATE.data;
    if (!d) return;
    openDrawer('HIGH-DPI GROUP CHAT EXPORTS', 'DDSN Graphics Studio', `
      <div class="kpi-box" style="margin-bottom:12px;">
        <div class="kpi-lbl">Weekly League Newspaper</div>
        <h3 style="margin:4px 0 6px;font-family:var(--font-display);font-size:20px;">Tuesday Morning Front Page PNG</h3>
        <p style="font-size:12px;color:var(--text-secondary);margin:0 0 10px;">Includes Top Story, Matchup of the Week (Significance Index), High Scorer, Biggest Upset, Top 5 ELO, and BMF Belt Holder.</p>
        <button id="gs-frontpage" class="btn-ddsn-red" type="button">Download Front Page PNG</button>
      </div>

      <div class="kpi-box" style="margin-bottom:12px;">
        <div class="kpi-lbl">Franchise Resume &amp; Offseason Cards</div>
        <select id="gs-team" class="control-select" style="width:100%;margin:8px 0;">
          ${d.franchises.map((f) => `<option value="${f.ownerId}">${esc(f.displayName)}</option>`).join('')}
        </select>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button id="gs-report" class="btn-dark" type="button">Download Report Card PNG</button>
          ${d.isDynasty ? '<button id="gs-offseason" class="btn-outline" type="button">Download Offseason Grade PNG</button>' : ''}
        </div>
      </div>

      <div class="kpi-box">
        <div class="kpi-lbl">Social Media Trade Graphic Studio</div>
        <p style="font-size:12px;color:var(--text-secondary);margin:4px 0 10px;">Build custom 2-team or 3-team breaking trade graphics in 1:1 Square or 16:9 Wide format.</p>
        <button id="gs-open-trade" class="btn-ddsn-red" type="button">Launch Trade Graphic Studio</button>
      </div>`);

    $('gs-frontpage').addEventListener('click', () => { global.DDSNGraphics.generateTuesdayFrontPagePNG(d, STATE.alumniActive, true); toast('Front Page PNG downloaded!', 'success'); });
    $('gs-report').addEventListener('click', () => { global.DDSNGraphics.generateFranchiseReportCardPNG(d, $('gs-team').value, STATE.alumniActive, true); toast('Report Card PNG downloaded!', 'success'); });
    $('gs-offseason')?.addEventListener('click', () => { global.DDSNGraphics.generateOffseasonReadinessPNG(d, $('gs-team').value, true); toast('Offseason Readiness PNG downloaded!', 'success'); });
    $('gs-open-trade').addEventListener('click', () => { closeDrawer(); navigate('transactions', 'trade_machine'); });
  }

  /* ========================================================================
     FULLSCREEN SUNDAY STUDIO TV MODE (20-SECOND AUTO-CYCLING SECOND SCREEN)
     ======================================================================== */
  function openStudioTV() {
    if (!STATE.data) return;
    $('ddsn-studio-tv').classList.remove('hidden');
    $('tv-league-name').textContent = STATE.data.leagueName.toUpperCase();
    STATE.tvPaused = false;
    STATE.tvSlide = 0;
    $('btn-tv-pause').textContent = 'Pause';

    const headlines = global.DDSNNews.getHomeTop5(STATE.data, STATE.alumniActive).map((a) => `DDSN WIRE: ${a.headline}`).join('   •   ');
    $('studio-tv-crawl').innerHTML = `<div class="tv-crawl-inner">${esc(headlines)}</div>`;

    renderStudioTVSlide();
    let elapsed = 0;
    if (STATE.tvTimer) clearInterval(STATE.tvTimer);
    STATE.tvTimer = setInterval(() => {
      if (STATE.tvPaused) return;
      elapsed += 200;
      $('tv-progress-fill').style.width = `${(elapsed / 20000) * 100}%`;
      if (elapsed >= 20000) {
        elapsed = 0;
        STATE.tvSlide = (STATE.tvSlide + 1) % 4;
        renderStudioTVSlide();
      }
    }, 200);
  }

  function closeStudioTV() {
    $('ddsn-studio-tv').classList.add('hidden');
    if (STATE.tvTimer) { clearInterval(STATE.tvTimer); STATE.tvTimer = null; }
  }

  function renderStudioTVSlide() {
    const d = STATE.data;
    const stage = $('studio-tv-stage');
    $('tv-slide-indicator').textContent = `SLIDE ${STATE.tvSlide + 1} / 4`;
    $('tv-progress-fill').style.width = '0%';

    if (STATE.tvSlide === 0) {
      const markets = global.DDSNSportsbook.buildMatchupMarkets(d);
      stage.innerHTML = `
        <div class="tv-slide-enter">
          <h2 style="font-family:var(--font-display);font-size:36px;margin:0 0 18px;color:#f4d372;">WEEK ${d.currentWeek} LIVE SCOREBOARD &amp; WIN PROBABILITY</h2>
          <div class="grid-3">
            ${markets.slice(0, 6).map((mk) => `
              <div style="background:#171b24;border:1px solid #2e3545;border-radius:8px;padding:16px;">
                <div style="font-size:12px;font-weight:800;color:#f4d372;margin-bottom:8px;">${esc(mk.bracketLabel)} ${mk.isBmfBout ? '• BMF BOUT' : ''} ${mk.isRivalry ? '• RIVALRY' : ''}</div>
                <div style="display:flex;justify-content:space-between;font-size:20px;font-weight:800;"><span>${esc(ownerName(mk.homeOwnerId))}</span><span>${f2(mk.homePoints)}</span></div>
                <div style="display:flex;justify-content:space-between;font-size:20px;font-weight:800;margin-bottom:10px;"><span>${esc(ownerName(mk.awayOwnerId))}</span><span>${f2(mk.awayPoints)}</span></div>
                <div class="tug-of-war-bar"><div class="tug-left" style="width:${mk.homeCents}%"></div><div class="tug-right" style="width:${mk.awayCents}%"></div></div>
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#9ca3af;margin-top:5px;"><span>${mk.homeCents}% (${global.DDSNSportsbook.formatAmerican(mk.homeML)})</span><span>${mk.awayCents}%</span></div>
              </div>`).join('')}
          </div>
        </div>`;
    } else if (STATE.tvSlide === 1) {
      const holder = d.franchiseMap[d.bmf?.holderId];
      stage.innerHTML = `
        <div class="tv-slide-enter" style="text-align:center;max-width:760px;margin:0 auto;">
          <span class="badge badge-bmf" style="font-size:14px;">LINEAL BMF CHAMPIONSHIP BELT</span>
          <div class="metallic-sheen" style="max-width:460px;margin:18px auto;">${global.DDSNArt.renderBmfBeltSVG({ holderName: holder ? holder.displayName : 'TBD' })}</div>
          <div style="font-family:var(--font-display);font-size:56px;font-weight:800;">${esc(holder ? holder.displayName : 'TBD')}</div>
          <div style="font-size:20px;color:#e7c86b;">${holder ? `${holder.bmfDefenses} Successful Defense(s) • ${holder.bmfWeeksHeld} Career Weeks Held` : ''}</div>
        </div>`;
    } else if (STATE.tvSlide === 2) {
      const fut = global.DDSNSportsbook.buildFuturesMarkets(d, STATE.alumniActive).markets[0];
      stage.innerHTML = `
        <div class="tv-slide-enter">
          <h2 style="font-family:var(--font-display);font-size:36px;margin:0 0 18px;color:#f4d372;">${esc(fut.title.toUpperCase())} &amp; TOP ELO</h2>
          <div class="grid-2">
            ${fut.entries.slice(0, 6).map((e, i) => `
              <div style="background:#171b24;border:1px solid #2e3545;border-radius:8px;padding:16px;display:flex;justify-content:space-between;align-items:center;">
                <div><div style="font-size:13px;color:#9ca3af;">#${i + 1} CONTENDER</div><div style="font-family:var(--font-display);font-size:28px;font-weight:800;">${esc(e.label)}</div></div>
                <div style="text-align:right;"><div style="font-family:var(--font-display);font-size:32px;font-weight:800;color:#4ade80;">${e.kalshiCents}¢</div><div style="font-size:13px;color:#cbd5e1;">${e.americanOdds != null ? global.DDSNSportsbook.formatAmerican(e.americanOdds) : e.status}</div></div>
              </div>`).join('')}
          </div>
        </div>`;
    } else {
      const lead = global.DDSNNews.getHomeTop5(d, STATE.alumniActive)[0];
      stage.innerHTML = `
        <div class="tv-slide-enter" style="max-width:920px;margin:0 auto;">
          <span class="badge badge-solid-red" style="font-size:14px;">DDSN HEADLINE DESK</span>
          <h2 style="font-family:var(--font-display);font-size:50px;line-height:1.05;margin:14px 0;">${esc(lead?.headline || d.leagueName)}</h2>
          <p style="font-size:22px;color:#cbd5e1;">${esc(lead?.subhead || '')}</p>
          ${lead?.pullQuote ? `<div style="border-left:5px solid var(--ddsn-red);padding:14px 20px;background:#171b24;font-family:var(--font-display);font-size:28px;font-style:italic;margin-top:20px;">${esc(lead.pullQuote)}</div>` : ''}
        </div>`;
    }
  }

  /* ------------------------------------------------------------------------
     BOOT APPLICATION
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', init);
})(window);
