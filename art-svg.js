/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — BESPOKE METALLIC SVG ART & CHART ENGINE
   Provides 14 multi-layered metallic trophies, Lombardi Alumni Cup,
   UFC-styled BMF Belt, Arena Rafters banners, Kalshi curves & Combine Radar.
   ========================================================================== */

(function (global) {
  'use strict';

  let _svgUid = 0;
  function uid(prefix) {
    _svgUid += 1;
    return `${prefix}_${_svgUid}`;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     TROPHY METADATA CATALOG (14 AWARDS)
     ------------------------------------------------------------------------ */
  const TROPHY_CATALOG = {
    champion: {
      id: 'champion',
      name: 'League Champion',
      alumniName: 'The Alumni Cup',
      shortLabel: 'CHAMPION',
      alumniShortLabel: 'ALUMNI CUP',
      tier: 'core',
      description: 'Awarded to the playoff bracket champion at the conclusion of the postseason.'
    },
    pick_101: {
      id: 'pick_101',
      name: '1.01 Champion',
      alumniName: '1.01 Champion',
      shortLabel: '1.01 CHAMP',
      alumniShortLabel: '1.01 CHAMP',
      tier: 'core',
      description: 'Awarded to the winner of the 7th/8th place consolation final earning the #1 overall rookie draft pick.'
    },
    loser: {
      id: 'loser',
      name: 'League Loser',
      alumniName: 'League Loser',
      shortLabel: 'LEAGUE LOSER',
      alumniShortLabel: 'LEAGUE LOSER',
      tier: 'core',
      description: 'Awarded to the last-place finisher in the final consolation bracket.'
    },
    mvp: {
      id: 'mvp',
      name: 'League MVP',
      alumniName: 'League MVP',
      shortLabel: 'MVP',
      alumniShortLabel: 'MVP',
      tier: 'core',
      description: 'Highest-scoring individual NFL player started across the fantasy season.'
    },
    roty: {
      id: 'roty',
      name: 'Rookie of the Year',
      alumniName: 'Rookie of the Year',
      shortLabel: 'ROTY',
      alumniShortLabel: 'ROTY',
      tier: 'core',
      description: 'Top-performing first-year NFL rookie across the fantasy season.'
    },
    opoy: {
      id: 'opoy',
      name: 'Offensive Player of the Year',
      alumniName: 'Offensive Player of the Year',
      shortLabel: 'OPOY',
      alumniShortLabel: 'OPOY',
      tier: 'performance',
      description: 'Highest-scoring non-QB offensive skill player (RB/WR/TE) of the season.'
    },
    reg_season: {
      id: 'reg_season',
      name: 'Regular Season Crown',
      alumniName: 'Regular Season Crown',
      shortLabel: 'REG SEASON #1',
      alumniShortLabel: 'REG SEASON #1',
      tier: 'performance',
      description: 'Finished #1 overall in the regular-season standings entering the playoffs.'
    },
    scoring_title: {
      id: 'scoring_title',
      name: 'Scoring Title',
      alumniName: 'Scoring Title',
      shortLabel: 'POINTS LEADER',
      alumniShortLabel: 'POINTS LEADER',
      tier: 'performance',
      description: 'Led the entire league in total regular-season Points For (PF).'
    },
    moty: {
      id: 'moty',
      name: 'Manager of the Year',
      alumniName: 'Manager of the Year',
      shortLabel: 'MOTY',
      alumniShortLabel: 'MOTY',
      tier: 'performance',
      description: 'Highest optimal lineup efficiency (Actual PF divided by Maximum Possible PF).'
    },
    waiver_steal: {
      id: 'waiver_steal',
      name: 'Waiver Wire Steal',
      alumniName: 'Waiver Wire Steal',
      shortLabel: 'WAIVER STEAL',
      alumniShortLabel: 'WAIVER STEAL',
      tier: 'performance',
      description: 'Most valuable mid-season free agent or FAAB acquisition by points scored after pickup.'
    },
    nuclear_bomb: {
      id: 'nuclear_bomb',
      name: 'Single-Week Nuclear Bomb',
      alumniName: 'Single-Week Nuclear Bomb',
      shortLabel: 'NUCLEAR WEEK',
      alumniShortLabel: 'NUCLEAR WEEK',
      tier: 'performance',
      description: 'Highest single-week team score posted in the entire season.'
    },
    pro_bowl_factory: {
      id: 'pro_bowl_factory',
      name: 'Pro-Bowl Factory',
      alumniName: 'Pro-Bowl Factory',
      shortLabel: 'PRO BOWL',
      alumniShortLabel: 'PRO BOWL',
      tier: 'legacy',
      description: 'Franchise producing the highest number of annual Dual Pro-Bowl selections.'
    },
    hof_bust: {
      id: 'hof_bust',
      name: 'Hall of Fame Bust',
      alumniName: 'Hall of Fame Bust',
      shortLabel: 'HALL OF FAME',
      alumniShortLabel: 'HALL OF FAME',
      tier: 'legacy',
      description: 'Franchise housing the season’s highest-impact Hall of Fame qualifier.'
    },
    iron_gauntlet: {
      id: 'iron_gauntlet',
      name: 'Iron Gauntlet',
      alumniName: 'Iron Gauntlet',
      shortLabel: 'IRON GAUNTLET',
      alumniShortLabel: 'IRON GAUNTLET',
      tier: 'legacy',
      description: 'Endured the toughest schedule in the league (most Points Against across the season).'
    }
  };

  /* ------------------------------------------------------------------------
     SHARED METALLIC SVG DEFS BUILDER (UNIQUE IDs PER RENDER)
     ------------------------------------------------------------------------ */
  function metalDefs() {
    const ids = {
      silverV: uid('sv'),
      silverH: uid('sh'),
      silverDark: uid('sd'),
      ballGrad: uid('bg'),
      goldV: uid('gv'),
      goldH: uid('gh'),
      bronze: uid('br'),
      iron: uid('ir'),
      crimson: uid('cr'),
      emerald: uid('em'),
      marble: uid('mb'),
      leather: uid('lt'),
      plinth: uid('pl'),
      glow: uid('gl'),
      shadow: uid('shd')
    };

    const defs = `
      <defs>
        <linearGradient id="${ids.silverV}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#6c7480"/>
          <stop offset="22%" stop-color="#e8edf3"/>
          <stop offset="45%" stop-color="#ffffff"/>
          <stop offset="68%" stop-color="#aeb7c4"/>
          <stop offset="88%" stop-color="#dfe5ec"/>
          <stop offset="100%" stop-color="#565e69"/>
        </linearGradient>
        <linearGradient id="${ids.silverH}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="35%" stop-color="#cfd6df"/>
          <stop offset="72%" stop-color="#87919e"/>
          <stop offset="100%" stop-color="#4e5560"/>
        </linearGradient>
        <linearGradient id="${ids.silverDark}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#474e59"/>
          <stop offset="45%" stop-color="#9aa3b0"/>
          <stop offset="100%" stop-color="#22262d"/>
        </linearGradient>
        <radialGradient id="${ids.ballGrad}" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="28%" stop-color="#dbe2ea"/>
          <stop offset="65%" stop-color="#8d96a4"/>
          <stop offset="100%" stop-color="#3c424c"/>
        </radialGradient>
        <linearGradient id="${ids.goldV}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#7c5b10"/>
          <stop offset="25%" stop-color="#f6df88"/>
          <stop offset="48%" stop-color="#fff4c4"/>
          <stop offset="72%" stop-color="#c99b2e"/>
          <stop offset="100%" stop-color="#6a4b0b"/>
        </linearGradient>
        <linearGradient id="${ids.goldH}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fff3bd"/>
          <stop offset="40%" stop-color="#dfb547"/>
          <stop offset="85%" stop-color="#9a7218"/>
          <stop offset="100%" stop-color="#5c4108"/>
        </linearGradient>
        <linearGradient id="${ids.bronze}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e3a876"/>
          <stop offset="42%" stop-color="#a86534"/>
          <stop offset="80%" stop-color="#6c3c19"/>
          <stop offset="100%" stop-color="#3f210c"/>
        </linearGradient>
        <linearGradient id="${ids.iron}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#6f7680"/>
          <stop offset="45%" stop-color="#3d424a"/>
          <stop offset="85%" stop-color="#26292f"/>
          <stop offset="100%" stop-color="#14161a"/>
        </linearGradient>
        <radialGradient id="${ids.crimson}" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ff6b6b"/>
          <stop offset="45%" stop-color="#cc0000"/>
          <stop offset="100%" stop-color="#5c0000"/>
        </radialGradient>
        <linearGradient id="${ids.emerald}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#a7f3d0"/>
          <stop offset="35%" stop-color="#10b981"/>
          <stop offset="78%" stop-color="#047857"/>
          <stop offset="100%" stop-color="#022c22"/>
        </linearGradient>
        <linearGradient id="${ids.marble}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#2e333d"/>
          <stop offset="50%" stop-color="#1b1e25"/>
          <stop offset="100%" stop-color="#0e1014"/>
        </linearGradient>
        <linearGradient id="${ids.leather}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2c3037"/>
          <stop offset="50%" stop-color="#16181d"/>
          <stop offset="100%" stop-color="#0c0d10"/>
        </linearGradient>
        <linearGradient id="${ids.plinth}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#111318"/>
          <stop offset="35%" stop-color="#2a2f3a"/>
          <stop offset="65%" stop-color="#1c2028"/>
          <stop offset="100%" stop-color="#0c0e12"/>
        </linearGradient>
        <filter id="${ids.shadow}" x="-20%" y="-15%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000000" flood-opacity="0.55"/>
        </filter>
      </defs>`;

    return { ids, defs };
  }

  /* ------------------------------------------------------------------------
     1. LOMBARDI-STYLED ALUMNI CUP (AND STANDARD CHAMPIONSHIP CUP)
     ------------------------------------------------------------------------ */
  function svgAlumniCup(m, isAlumni) {
    const { ids, defs } = m;
    const label1 = isAlumni ? 'THE' : 'LEAGUE';
    const label2 = isAlumni ? 'ALUMNI' : 'CHAMPION';
    const label3 = isAlumni ? 'CUP' : 'TROPHY';

    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="${esc(isAlumni ? 'The Alumni Cup' : 'League Champion Trophy')}">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <!-- Studio Pedestal Disc -->
          <ellipse cx="70" cy="147" rx="44" ry="8" fill="url(#${ids.plinth})" stroke="#414857" stroke-width="1"/>
          <ellipse cx="70" cy="145" rx="38" ry="5.5" fill="#181b22" stroke="#535c6e" stroke-width="0.6"/>

          <!-- Tapered 3-Sided Concave Sterling Silver Lombardi Base -->
          <path d="M56 64 L84 64 L96 141 Q70 147 44 141 Z" fill="url(#${ids.silverV})" stroke="#525a66" stroke-width="0.9"/>
          <!-- Concave Side Bevels -->
          <path d="M56 64 L60 65 L49 141 L44 141 Z" fill="#ffffff" opacity="0.45"/>
          <path d="M84 64 L88 64 L98 140 L92 142 Z" fill="url(#${ids.silverDark})" opacity="0.88"/>
          <path d="M44 141 Q70 135 96 141 Q70 147 44 141 Z" fill="#3a414c" opacity="0.55"/>

          <!-- Frosted Crest Shield on Front Face -->
          <path d="M62 82 L78 82 L78 93 Q70 100 62 93 Z" fill="url(#${ids.silverH})" stroke="#5a6370" stroke-width="0.9"/>
          <polygon points="70,84.5 71.2,87.4 74.2,87.4 71.8,89.1 72.7,92 70,90.3 67.3,92 68.2,89.1 65.8,87.4 68.8,87.4" fill="#444c57"/>

          <!-- Engraved Pedestal Typography -->
          <text x="70" y="110" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7.5" font-weight="800" fill="#2c323b" letter-spacing="0.8">${label1}</text>
          <text x="70" y="120" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="9.5" font-weight="800" fill="#1f242b" letter-spacing="0.6">${label2}</text>
          <text x="70" y="129.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="8.5" font-weight="800" fill="#2c323b" letter-spacing="0.8">${label3}</text>

          <!-- Angled Sterling Silver Football Atop Pedestal -->
          <g transform="translate(71, 41) rotate(-31)">
            <ellipse cx="0" cy="0" rx="34" ry="20.5" fill="url(#${ids.ballGrad})" stroke="#555e6b" stroke-width="1"/>
            <!-- Subtle Dimple Sheen Highlight -->
            <ellipse cx="-6" cy="-7" rx="22" ry="7.5" fill="#ffffff" opacity="0.34"/>
            <!-- Panel Seams -->
            <path d="M-29 -6 Q0 -14 29 -6" fill="none" stroke="#5c6673" stroke-width="0.9" opacity="0.7"/>
            <path d="M-29 6 Q0 14 29 6" fill="none" stroke="#474f5b" stroke-width="0.9" opacity="0.65"/>
            <!-- Central Raised Laces -->
            <line x1="-13" y1="-2" x2="13" y2="-2" stroke="#363c46" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="-10" y1="-6" x2="-10" y2="2" stroke="#eef2f6" stroke-width="1.5" stroke-linecap="round"/>
            <line x1="-5" y1="-6.5" x2="-5" y2="2.2" stroke="#eef2f6" stroke-width="1.5" stroke-linecap="round"/>
            <line x1="0" y1="-6.7" x2="0" y2="2.4" stroke="#eef2f6" stroke-width="1.5" stroke-linecap="round"/>
            <line x1="5" y1="-6.5" x2="5" y2="2.2" stroke="#eef2f6" stroke-width="1.5" stroke-linecap="round"/>
            <line x1="10" y1="-6" x2="10" y2="2" stroke="#eef2f6" stroke-width="1.5" stroke-linecap="round"/>
          </g>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     2. 1.01 CHAMPION — GOLD DRAFT CARD ON STEPPED CHROME PODIUM
     ------------------------------------------------------------------------ */
  function svgPick101(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="1.01 Champion Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <!-- Stepped Chrome & Obsidian Podium -->
          <rect x="26" y="132" width="88" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#4c5464" stroke-width="1"/>
          <rect x="35" y="118" width="70" height="14" rx="2" fill="url(#${ids.silverV})" stroke="#5c6470" stroke-width="0.9"/>
          <rect x="46" y="106" width="48" height="12" rx="1.5" fill="url(#${ids.silverDark})" stroke="#7c8594" stroke-width="0.8"/>

          <!-- Vertical Pillar Support -->
          <rect x="63" y="92" width="14" height="15" fill="url(#${ids.silverV})"/>

          <!-- Gold Draft Card Plaque -->
          <rect x="31" y="22" width="78" height="72" rx="6" fill="url(#${ids.goldV})" stroke="#fff0b3" stroke-width="1.4"/>
          <rect x="36" y="27" width="68" height="62" rx="4" fill="#17191f" stroke="#d9ae3b" stroke-width="1"/>
          <text x="70" y="42" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="9" font-weight="800" fill="#e9c86a" letter-spacing="1.4">FIRST OVERALL</text>
          <text x="70" y="72" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="33" font-weight="800" fill="url(#${ids.goldH})" letter-spacing="0.5">1.01</text>
          <text x="70" y="83" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="8" font-weight="800" fill="#cbd5e1" letter-spacing="1.1">ON THE CLOCK</text>

          <!-- Podium Plate -->
          <rect x="46" y="135" width="48" height="8" rx="1" fill="url(#${ids.goldV})"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="6.8" font-weight="800" fill="#1a1405">1.01 CHAMPION</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     3. LEAGUE LOSER — WEATHERED IRON CRACKED HELMET
     ------------------------------------------------------------------------ */
  function svgLeagueLoser(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="League Loser Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <!-- Heavy Iron Base -->
          <polygon points="30,145 110,145 102,126 38,126" fill="url(#${ids.plinth})" stroke="#454a54" stroke-width="1"/>
          <rect x="48" y="131" width="44" height="10" rx="1" fill="#323741" stroke="#6c7380" stroke-width="0.8"/>
          <text x="70" y="138.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7.5" font-weight="800" fill="#d1d5db" letter-spacing="0.8">LAST PLACE</text>

          <!-- Pedestal Neck -->
          <rect x="61" y="106" width="18" height="20" fill="url(#${ids.iron})"/>

          <!-- Weathered Iron Football Helmet -->
          <path d="M36 74 C36 42 56 26 76 28 C98 30 110 47 109 71 C108 87 100 98 86 102 L72 104 L68 91 L52 94 C41 91 36 84 36 74 Z"
                fill="url(#${ids.iron})" stroke="#7c8491" stroke-width="1.2"/>
          <!-- Helmet Center Stripe -->
          <path d="M58 29 C74 28 90 36 98 52" fill="none" stroke="#8f98a6" stroke-width="3" opacity="0.45"/>
          <!-- Dramatic Crack Across Shell -->
          <polyline points="68,31 64,46 73,54 66,68 75,78" fill="none" stroke="#0b0c0f" stroke-width="2.2" stroke-linejoin="round"/>
          <polyline points="68,31 65,46 74,54 67,68" fill="none" stroke="#b91c1c" stroke-width="0.8" opacity="0.8"/>
          <!-- Bent Iron Facemask -->
          <path d="M84 68 L113 70 L110 88 L85 95" fill="none" stroke="#9ca3af" stroke-width="3" stroke-linejoin="round"/>
          <line x1="87" y1="78" x2="112" y2="79" stroke="#6b7280" stroke-width="2.4"/>
          <line x1="97" y1="69" x2="95" y2="92" stroke="#6b7280" stroke-width="2.2"/>
          <!-- Ear Hole -->
          <circle cx="62" cy="76" r="5" fill="#111317" stroke="#6b7280" stroke-width="1"/>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     4. LEAGUE MVP — PLATINUM & GOLD STAR OBELISK
     ------------------------------------------------------------------------ */
  function svgMvp(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="League MVP Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="32" y="132" width="76" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#6b551c" stroke-width="1"/>
          <polygon points="48,132 92,132 82,42 70,18 58,42" fill="url(#${ids.silverV})" stroke="#606978" stroke-width="1"/>
          <polygon points="70,18 82,42 92,132 70,132" fill="url(#${ids.silverDark})" opacity="0.45"/>
          <!-- Golden Crest Star -->
          <polygon points="70,36 75.5,50 90,50 78.5,58.5 82.8,72.5 70,64 57.2,72.5 61.5,58.5 50,50 64.5,50"
                   fill="url(#${ids.goldV})" stroke="#fff4c4" stroke-width="1"/>
          <rect x="44" y="84" width="52" height="22" rx="3" fill="#17191f" stroke="url(#${ids.goldV})" stroke-width="1.4"/>
          <text x="70" y="100" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="16" font-weight="800" fill="url(#${ids.goldH})" letter-spacing="2">MVP</text>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7.2" font-weight="800" fill="#e7c86b" letter-spacing="1">MOST VALUABLE</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     5. ROOKIE OF THE YEAR — BRONZE & GOLD RISING COMET FOOTBALL
     ------------------------------------------------------------------------ */
  function svgRoty(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Rookie of the Year Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="34" y="132" width="72" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#8c582b" stroke-width="1"/>
          <!-- Rising Swooshes -->
          <path d="M52 132 Q42 88 86 36 L94 42 Q64 88 74 132 Z" fill="url(#${ids.bronze})"/>
          <path d="M68 132 Q62 94 102 48 L108 54 Q82 96 86 132 Z" fill="url(#${ids.goldV})"/>
          <!-- Starburst & Rookie Emblem -->
          <circle cx="82" cy="48" r="22" fill="url(#${ids.goldH})" stroke="#fff3c4" stroke-width="1.2"/>
          <circle cx="82" cy="48" r="16" fill="#1b1e25" stroke="#d9ae3b" stroke-width="1"/>
          <text x="82" y="53" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="800" fill="#f7df8d" letter-spacing="0.8">ROTY</text>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#e5b07e" letter-spacing="0.9">ROOKIE OF THE YEAR</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     6. OPOY — TWIN LIGHTNING GOLD & STEEL SCULPTURE
     ------------------------------------------------------------------------ */
  function svgOpoy(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Offensive Player of the Year Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="32" y="132" width="76" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#5c6472" stroke-width="1"/>
          <polygon points="48,132 58,76 42,76 66,22 74,22 62,64 78,64 56,132" fill="url(#${ids.goldV})" stroke="#fff0b5" stroke-width="0.9"/>
          <polygon points="74,132 86,74 72,74 92,30 100,30 88,64 104,64 82,132" fill="url(#${ids.silverV})" stroke="#6b7280" stroke-width="0.9"/>
          <rect x="44" y="135" width="52" height="8" rx="1" fill="url(#${ids.goldV})"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#181205" letter-spacing="0.8">OFFENSIVE POY</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     7. REGULAR SEASON CROWN — IMPERIAL GOLD CROWN ON SLATE PEDESTAL
     ------------------------------------------------------------------------ */
  function svgRegSeason(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Regular Season Crown">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <polygon points="30,145 110,145 102,118 38,118" fill="url(#${ids.plinth})" stroke="#6c5823" stroke-width="1"/>
          <rect x="42" y="106" width="56" height="12" rx="2" fill="url(#${ids.silverDark})"/>
          <!-- Sculpted 5-Point Crown -->
          <path d="M32 96 L24 46 L50 68 L70 32 L90 68 L116 46 L108 96 Z" fill="url(#${ids.goldV})" stroke="#fff3c4" stroke-width="1.2"/>
          <rect x="32" y="94" width="76" height="12" rx="2" fill="url(#${ids.goldH})" stroke="#7c5b10" stroke-width="1"/>
          <!-- Crown Jewels -->
          <circle cx="70" cy="30" r="4.5" fill="#fff4c4" stroke="#9a7218" stroke-width="1"/>
          <circle cx="24" cy="44" r="3.5" fill="#fff4c4"/>
          <circle cx="116" cy="44" r="3.5" fill="#fff4c4"/>
          <circle cx="70" cy="100" r="3.2" fill="url(#${ids.crimson})"/>
          <circle cx="50" cy="100" r="2.6" fill="#ffffff"/>
          <circle cx="90" cy="100" r="2.6" fill="#ffffff"/>
          <text x="70" y="135" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="8.2" font-weight="800" fill="#e9c86a" letter-spacing="0.9">NO. 1 SEED CROWN</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     8. SCORING TITLE — PLATINUM SCOREBOARD TOWER
     ------------------------------------------------------------------------ */
  function svgScoringTitle(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Scoring Title Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="30" y="132" width="80" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#4d5563" stroke-width="1"/>
          <rect x="46" y="88" width="14" height="44" fill="url(#${ids.silverV})"/>
          <rect x="80" y="88" width="14" height="44" fill="url(#${ids.silverV})"/>
          <!-- Scoreboard Display Frame -->
          <rect x="24" y="34" width="92" height="58" rx="5" fill="url(#${ids.silverV})" stroke="#6b7280" stroke-width="1.2"/>
          <rect x="30" y="40" width="80" height="46" rx="3" fill="#101318" stroke="#39404d" stroke-width="1"/>
          <text x="70" y="53" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="8.5" font-weight="800" fill="#9ca3af" letter-spacing="1.2">SCORING LEADER</text>
          <text x="70" y="77" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="25" font-weight="800" fill="#ff3b3b" letter-spacing="1.5">MAX PF</text>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7.2" font-weight="800" fill="#d6dce6" letter-spacing="0.9">SCORING TITLE</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     9. MANAGER OF THE YEAR — GOLD TACTICAL PLAYBOOK ON PEDESTAL
     ------------------------------------------------------------------------ */
  function svgMoty(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Manager of the Year Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="32" y="132" width="76" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#5e4b1c" stroke-width="1"/>
          <rect x="62" y="106" width="16" height="26" fill="url(#${ids.silverV})"/>
          <!-- Brushed Clipboard -->
          <rect x="34" y="26" width="72" height="84" rx="5" fill="url(#${ids.goldV})" stroke="#fff3c4" stroke-width="1.2"/>
          <rect x="40" y="34" width="60" height="70" rx="2" fill="#141820"/>
          <rect x="54" y="19" width="32" height="12" rx="3" fill="url(#${ids.silverV})" stroke="#525a66" stroke-width="0.9"/>
          <!-- Tactical X's & O's Diagram -->
          <circle cx="54" cy="84" r="5" fill="none" stroke="#e7c86b" stroke-width="1.8"/>
          <circle cx="70" cy="88" r="5" fill="none" stroke="#e7c86b" stroke-width="1.8"/>
          <circle cx="86" cy="84" r="5" fill="none" stroke="#e7c86b" stroke-width="1.8"/>
          <path d="M54 78 L54 54 L66 44" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round"/>
          <path d="M86 78 L86 58 L74 48" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
          <text x="53" y="50" font-family="Inter, sans-serif" font-size="9" font-weight="800" fill="#ef4444">X</text>
          <text x="83" y="50" font-family="Inter, sans-serif" font-size="9" font-weight="800" fill="#ef4444">X</text>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#e9c86a" letter-spacing="0.8">MANAGER OF THE YEAR</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     10. WAIVER WIRE STEAL — EMERALD DIAMOND ON CHROME CLAW MOUNT
     ------------------------------------------------------------------------ */
  function svgWaiverSteal(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Waiver Wire Steal Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="34" y="132" width="72" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#1d6f52" stroke-width="1"/>
          <!-- Chrome Prongs -->
          <path d="M56 132 L46 76 L56 76 L64 132 Z" fill="url(#${ids.silverV})"/>
          <path d="M84 132 L94 76 L84 76 L76 132 Z" fill="url(#${ids.silverV})"/>
          <!-- Faceted Emerald Diamond -->
          <polygon points="70,22 104,56 70,104 36,56" fill="url(#${ids.emerald})" stroke="#d1fae5" stroke-width="1.2"/>
          <polygon points="70,22 86,56 70,104 54,56" fill="#ffffff" opacity="0.22"/>
          <line x1="36" y1="56" x2="104" y2="56" stroke="#a7f3d0" stroke-width="1" opacity="0.8"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#6ee7b7" letter-spacing="0.8">WAIVER WIRE STEAL</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     11. SINGLE-WEEK NUCLEAR BOMB — CRIMSON-CHROME FISSION CORE
     ------------------------------------------------------------------------ */
  function svgNuclearBomb(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Single-Week Nuclear Bomb Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="30" y="132" width="80" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#8c1d1d" stroke-width="1"/>
          <path d="M54 132 L62 98 L78 98 L86 132 Z" fill="url(#${ids.silverV})"/>
          <!-- Orbital Chrome Containment Rings -->
          <ellipse cx="70" cy="62" rx="40" ry="15" transform="rotate(-28 70 62)" fill="none" stroke="url(#${ids.silverV})" stroke-width="3"/>
          <ellipse cx="70" cy="62" rx="40" ry="15" transform="rotate(28 70 62)" fill="none" stroke="url(#${ids.silverV})" stroke-width="3"/>
          <!-- Glowing Crimson Core -->
          <circle cx="70" cy="62" r="22" fill="url(#${ids.crimson})" stroke="#ff9e9e" stroke-width="1.3"/>
          <circle cx="64" cy="55" r="7" fill="#ffffff" opacity="0.35"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#fca5a5" letter-spacing="0.8">NUCLEAR BOMB</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     12. PRO-BOWL FACTORY — TRIPLE-STAR SILVER & CRIMSON/BLUE TOWER
     ------------------------------------------------------------------------ */
  function svgProBowlFactory(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Pro-Bowl Factory Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="32" y="132" width="76" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#3b5998" stroke-width="1"/>
          <!-- Split AFC Red / NFC Blue Vertical Pillars -->
          <polygon points="48,132 68,132 68,46 56,54" fill="url(#${ids.crimson})"/>
          <polygon points="72,132 92,132 84,54 72,46" fill="#0055bb"/>
          <!-- Silver Crest Ring -->
          <circle cx="70" cy="54" r="27" fill="none" stroke="url(#${ids.silverV})" stroke-width="5"/>
          <!-- Three Stars -->
          <polygon points="70,32 73,41 82,41 75,46 77.5,55 70,50 62.5,55 65,46 58,41 67,41" fill="url(#${ids.silverV})"/>
          <polygon points="48,54 50,60 56,60 51,63.5 53,69 48,65.5 43,69 45,63.5 40,60 46,60" fill="#ffffff"/>
          <polygon points="92,54 94,60 100,60 95,63.5 97,69 92,65.5 87,69 89,63.5 84,60 90,60" fill="#ffffff"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7" font-weight="800" fill="#dbeafe" letter-spacing="0.8">PRO-BOWL FACTORY</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     13. HALL OF FAME BUST — SCULPTED BRONZE BUST ON MARBLE PEDESTAL
     ------------------------------------------------------------------------ */
  function svgHofBust(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Hall of Fame Bust">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <!-- Dark Veined Marble Base -->
          <rect x="34" y="108" width="72" height="38" rx="2" fill="url(#${ids.marble})" stroke="#4c5360" stroke-width="1"/>
          <path d="M40 112 L58 142 M82 110 L98 136" stroke="#ffffff" stroke-width="0.7" opacity="0.14"/>
          <rect x="44" y="118" width="52" height="18" rx="1.5" fill="url(#${ids.goldV})"/>
          <text x="70" y="129.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="8.5" font-weight="800" fill="#1e1406" letter-spacing="0.8">HALL OF FAME</text>
          <!-- Bronze Shoulders & Sculpted Head -->
          <path d="M42 108 C44 88 55 82 70 82 C85 82 96 88 98 108 Z" fill="url(#${ids.bronze})" stroke="#f0bc8c" stroke-width="0.8"/>
          <rect x="63" y="68" width="14" height="16" fill="url(#${ids.bronze})"/>
          <ellipse cx="70" cy="51" rx="18" ry="22" fill="url(#${ids.bronze})" stroke="#f0bc8c" stroke-width="0.9"/>
          <!-- Sculpted Brow & Visor Relief -->
          <path d="M55 46 Q70 40 85 46" fill="none" stroke="#47260e" stroke-width="2"/>
          <path d="M58 58 Q70 64 82 58" fill="none" stroke="#47260e" stroke-width="1.4"/>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     14. IRON GAUNTLET — HAMMERED GUNMETAL ARMORED GAUNTLET
     ------------------------------------------------------------------------ */
  function svgIronGauntlet(m) {
    const { ids, defs } = m;
    return `
      <svg viewBox="0 0 140 160" width="100%" height="100%" role="img" aria-label="Iron Gauntlet Trophy">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <rect x="32" y="132" width="76" height="14" rx="2" fill="url(#${ids.plinth})" stroke="#646d7a" stroke-width="1"/>
          <!-- Armored Cuff -->
          <polygon points="48,132 92,132 86,88 54,88" fill="url(#${ids.silverDark})" stroke="#8e98a8" stroke-width="1"/>
          <!-- Clenched Steel Fist & Knuckle Plates -->
          <rect x="44" y="42" width="52" height="48" rx="9" fill="url(#${ids.silverV})" stroke="#4c5461" stroke-width="1.2"/>
          <line x1="57" y1="42" x2="57" y2="70" stroke="#424954" stroke-width="1.8"/>
          <line x1="70" y1="42" x2="70" y2="70" stroke="#424954" stroke-width="1.8"/>
          <line x1="83" y1="42" x2="83" y2="70" stroke="#424954" stroke-width="1.8"/>
          <!-- Knuckle Studs -->
          <circle cx="50.5" cy="54" r="3" fill="#22262e"/>
          <circle cx="63.5" cy="52" r="3" fill="#22262e"/>
          <circle cx="76.5" cy="52" r="3" fill="#22262e"/>
          <circle cx="89.5" cy="54" r="3" fill="#22262e"/>
          <!-- Thumb Plate -->
          <rect x="40" y="66" width="38" height="15" rx="6" fill="url(#${ids.silverH})" stroke="#4c5461" stroke-width="1.1"/>
          <text x="70" y="141.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="7.2" font-weight="800" fill="#d1d5db" letter-spacing="0.9">IRON GAUNTLET</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     PUBLIC: RENDER ANY OF THE 14 TROPHIES BY KEY
     ------------------------------------------------------------------------ */
  function renderTrophySVG(awardKey, opts) {
    const options = opts || {};
    const isAlumni = Boolean(options.isAlumni);
    const m = metalDefs();

    switch (awardKey) {
      case 'champion':
      case 'alumni_cup':
        return svgAlumniCup(m, isAlumni || awardKey === 'alumni_cup');
      case 'pick_101':
        return svgPick101(m);
      case 'loser':
        return svgLeagueLoser(m);
      case 'mvp':
        return svgMvp(m);
      case 'roty':
        return svgRoty(m);
      case 'opoy':
        return svgOpoy(m);
      case 'reg_season':
        return svgRegSeason(m);
      case 'scoring_title':
        return svgScoringTitle(m);
      case 'moty':
        return svgMoty(m);
      case 'waiver_steal':
        return svgWaiverSteal(m);
      case 'nuclear_bomb':
        return svgNuclearBomb(m);
      case 'pro_bowl_factory':
        return svgProBowlFactory(m);
      case 'hof_bust':
        return svgHofBust(m);
      case 'iron_gauntlet':
        return svgIronGauntlet(m);
      default:
        return svgMvp(m);
    }
  }

  /* ------------------------------------------------------------------------
     UFC-STYLED BMF BELT SVG (GUNMETAL & STERLING SILVER OCTAGON ON LEATHER)
     ------------------------------------------------------------------------ */
  function renderBmfBeltSVG(opts) {
    const options = opts || {};
    const holder = options.holderName ? esc(options.holderName.toUpperCase()) : 'LINEAL CHAMPION';
    const m = metalDefs();
    const { ids, defs } = m;

    return `
      <svg viewBox="0 0 360 190" width="100%" height="100%" role="img" aria-label="DDSN BMF Championship Belt">
        ${defs}
        <g filter="url(#${ids.shadow})">
          <!-- Matte Black Curved Leather Strap -->
          <path d="M16 56 Q72 48 118 40 L242 40 Q288 48 344 56 L350 134 Q288 142 242 150 L118 150 Q72 142 10 134 Z"
                fill="url(#${ids.leather})" stroke="#3b414d" stroke-width="1.6"/>
          <!-- Leather Stitch Trim -->
          <path d="M22 62 Q75 55 120 47 L240 47 Q285 55 338 62" fill="none" stroke="#4f5664" stroke-width="1" stroke-dasharray="4 3"/>
          <path d="M18 128 Q75 135 120 143 L240 143 Q285 135 342 128" fill="none" stroke="#4f5664" stroke-width="1" stroke-dasharray="4 3"/>

          <!-- Left & Right Brushed Silver Octagonal Side Plates -->
          <polygon points="44,68 78,64 92,84 92,106 78,126 44,122 30,104 30,86"
                   fill="url(#${ids.silverV})" stroke="#4c5460" stroke-width="1.4"/>
          <polygon points="48,74 74,71 84,86 84,104 74,119 48,116 38,102 38,88"
                   fill="url(#${ids.silverDark})" stroke="#cbd5e1" stroke-width="0.9"/>
          <text x="61" y="99" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="800" fill="#eef2f6" letter-spacing="1">DDSN</text>

          <polygon points="282,64 316,68 330,86 330,104 316,122 282,126 268,106 268,84"
                   fill="url(#${ids.silverV})" stroke="#4c5460" stroke-width="1.4"/>
          <polygon points="286,71 312,74 322,88 322,102 312,116 286,119 276,104 276,86"
                   fill="url(#${ids.silverDark})" stroke="#cbd5e1" stroke-width="0.9"/>
          <text x="299" y="99" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="800" fill="#eef2f6" letter-spacing="1">LINEAL</text>

          <!-- Massive Center Octagonal Gunmetal/Silver Plate -->
          <polygon points="142,20 218,20 264,62 264,128 218,170 142,170 96,128 96,62"
                   fill="url(#${ids.silverV})" stroke="#3f4652" stroke-width="2"/>
          <polygon points="148,30 212,30 252,66 252,124 212,160 148,160 108,124 108,66"
                   fill="#1c2028" stroke="#c8d0dc" stroke-width="1.4"/>
          <polygon points="154,38 206,38 242,70 242,120 206,152 154,152 118,120 118,70"
                   fill="url(#${ids.silverDark})" stroke="#7c8594" stroke-width="1"/>

          <!-- Industrial Rivets Along Inner Bevel -->
          <circle cx="158" cy="45" r="2.2" fill="#ffffff"/>
          <circle cx="180" cy="45" r="2.2" fill="#ffffff"/>
          <circle cx="202" cy="45" r="2.2" fill="#ffffff"/>
          <circle cx="158" cy="145" r="2.2" fill="#ffffff"/>
          <circle cx="180" cy="145" r="2.2" fill="#ffffff"/>
          <circle cx="202" cy="145" r="2.2" fill="#ffffff"/>

          <!-- Center Raised Gunmetal Banner Plate with BMF Block Lettering -->
          <rect x="114" y="69" width="132" height="52" rx="6" fill="url(#${ids.silverDark})" stroke="#e5ebf2" stroke-width="1.8"/>
          <rect x="120" y="75" width="120" height="40" rx="4" fill="#171a20" stroke="#8b95a5" stroke-width="1"/>
          <text x="180" y="109" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="44" font-weight="800" fill="url(#${ids.silverH})" letter-spacing="4">BMF</text>

          <!-- Top Star & Bottom Engraved Holder Tag -->
          <polygon points="180,50 182.2,55.5 188,55.5 183.3,58.8 185,64.2 180,61 175,64.2 176.7,58.8 172,55.5 177.8,55.5" fill="#e5ebf2"/>
          <text x="180" y="137" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="9.5" font-weight="800" fill="#e2e8f0" letter-spacing="1.2">${holder.slice(0, 20)}</text>
        </g>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     ARENA CHAMPIONSHIP RAFTERS BANNER SVG (STITCHED FABRIC HANGING BANNER)
     ------------------------------------------------------------------------ */
  function renderRafterBannerSVG(opts) {
    const o = opts || {};
    const type = o.type === 'pick_101' ? 'pick_101' : 'champion';
    const isAlumni = Boolean(o.isAlumni);
    const season = esc(o.season || '2025');
    const teamName = esc((o.teamName || 'Champion').slice(0, 18));
    const record = esc(o.record || '');
    const titleLine = type === 'pick_101'
      ? '1.01 CHAMPION'
      : (isAlumni ? 'ALUMNI CUP' : 'CHAMPIONS');

    const gBg = uid('rbBg');
    const gTrim = uid('rbTr');
    const bgTop = type === 'pick_101' ? '#1e293b' : '#7f1116';
    const bgBot = type === 'pick_101' ? '#0f172a' : '#3d070a';
    const trimA = type === 'pick_101' ? '#f6df88' : '#e8edf3';
    const trimB = type === 'pick_101' ? '#b3861b' : '#8d97a6';

    return `
      <svg viewBox="0 0 132 186" width="132" height="186" role="img" aria-label="${season} ${titleLine} Banner: ${teamName}">
        <defs>
          <linearGradient id="${gBg}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${bgTop}"/>
            <stop offset="100%" stop-color="${bgBot}"/>
          </linearGradient>
          <linearGradient id="${gTrim}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${trimB}"/>
            <stop offset="50%" stop-color="${trimA}"/>
            <stop offset="100%" stop-color="${trimB}"/>
          </linearGradient>
        </defs>
        <!-- Overhead Rafter Bar & Hanging Rings -->
        <rect x="6" y="4" width="120" height="5" rx="2" fill="#4b5563"/>
        <circle cx="26" cy="11" r="3" fill="none" stroke="#cbd5e1" stroke-width="1.5"/>
        <circle cx="106" cy="11" r="3" fill="none" stroke="#cbd5e1" stroke-width="1.5"/>

        <!-- Pennant Fabric Body -->
        <path d="M14 14 L118 14 L118 148 L66 178 L14 148 Z" fill="url(#${gBg})" stroke="url(#${gTrim})" stroke-width="3"/>
        <!-- Stitched Inner Border -->
        <path d="M20 20 L112 20 L112 144 L66 170 L20 144 Z" fill="none" stroke="${trimA}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.65"/>

        <!-- Banner Header -->
        <text x="66" y="40" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="11" font-weight="800" fill="${trimA}" letter-spacing="1.4">${titleLine}</text>
        <text x="66" y="71" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="30" font-weight="800" fill="#ffffff" letter-spacing="0.8">${season}</text>

        <!-- Center Crest Divider -->
        <line x1="30" y1="82" x2="102" y2="82" stroke="${trimA}" stroke-width="1" opacity="0.5"/>
        <polygon points="66,89 69,96 76,96 70.5,100.5 72.5,107.5 66,103.5 59.5,107.5 61.5,100.5 56,96 63,96" fill="url(#${gTrim})"/>

        <!-- Franchise Name & Record -->
        <text x="66" y="128" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="13.5" font-weight="800" fill="#ffffff">${teamName}</text>
        <text x="66" y="145" text-anchor="middle" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#cbd5e1">${record}</text>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     ANIMATED KALSHI PROBABILITY TREND CURVE SVG
     ------------------------------------------------------------------------ */
  function renderKalshiSparklineSVG(series, opts) {
    const o = opts || {};
    const pts = Array.isArray(series) && series.length >= 2 ? series : [50, 50];
    const w = o.width || 240;
    const h = o.height || 66;
    const padX = 8;
    const padY = 8;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    const coords = pts.map((val, i) => {
      const clamped = Math.max(2, Math.min(98, Number(val) || 50));
      const x = padX + (innerW * i) / (pts.length - 1);
      const y = padY + innerH * (1 - clamped / 100);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), v: Math.round(clamped) };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1].x},${h - padY} L${coords[0].x},${h - padY} Z`;
    const last = coords[coords.length - 1];
    const strokeColor = last.v >= 50 ? '#22c55e' : '#ef4444';
    const areaId = uid('kalArea');

    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Kalshi probability trend">
        <defs>
          <linearGradient id="${areaId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <!-- 50% Midline Reference -->
        <line x1="${padX}" y1="${(h / 2).toFixed(1)}" x2="${w - padX}" y2="${(h / 2).toFixed(1)}" stroke="#374151" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="${areaPath}" fill="url(#${areaId})"/>
        <path d="${linePath}" fill="none" stroke="${strokeColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="svg-draw-line"/>
        <circle cx="${last.x}" cy="${last.y}" r="3.6" fill="${strokeColor}" stroke="#ffffff" stroke-width="1.2"/>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     6-AXIS GM COMBINE SCOUTING RADAR SVG
     ------------------------------------------------------------------------ */
  function renderCombineRadarSVG(metrics) {
    const m = metrics || {};
    const axes = [
      { key: 'tradeAggression', label: 'TRADES' },
      { key: 'waiverHustle', label: 'WAIVERS' },
      { key: 'lineupIQ', label: 'LINEUP IQ' },
      { key: 'draftValue', label: 'DRAFTING' },
      { key: 'youthBias', label: 'YOUTH' },
      { key: 'clutchFactor', label: 'CLUTCH' }
    ];

    const cx = 130;
    const cy = 115;
    const rMax = 76;

    function polar(angleIdx, pct) {
      const ang = -Math.PI / 2 + (angleIdx * 2 * Math.PI) / axes.length;
      const r = (Math.max(10, Math.min(100, pct)) / 100) * rMax;
      return {
        x: Number((cx + Math.cos(ang) * r).toFixed(1)),
        y: Number((cy + Math.sin(ang) * r).toFixed(1))
      };
    }

    const rings = [25, 50, 75, 100].map((lvl) => {
      const pts = axes.map((_, i) => {
        const p = polar(i, lvl);
        return `${p.x},${p.y}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#d5d9e0" stroke-width="1"/>`;
    }).join('');

    const spokes = axes.map((ax, i) => {
      const edge = polar(i, 100);
      const lbl = polar(i, 122);
      const val = Math.round(Number(m[ax.key]) || 50);
      return `
        <line x1="${cx}" y1="${cy}" x2="${edge.x}" y2="${edge.y}" stroke="#d5d9e0" stroke-width="1"/>
        <text x="${lbl.x}" y="${lbl.y}" text-anchor="middle" dominant-baseline="middle"
              font-family="Barlow Condensed, sans-serif" font-size="10.5" font-weight="800" fill="#374151">${ax.label} (${val})</text>
      `;
    }).join('');

    const polyPoints = axes.map((ax, i) => {
      const p = polar(i, Number(m[ax.key]) || 50);
      return `${p.x},${p.y}`;
    }).join(' ');

    return `
      <svg viewBox="0 0 260 230" width="100%" height="230" role="img" aria-label="GM Combine 6-Axis Scouting Radar">
        ${rings}
        ${spokes}
        <polygon points="${polyPoints}" fill="rgba(204, 0, 0, 0.22)" stroke="#cc0000" stroke-width="2.2" class="svg-draw-line"/>
        ${axes.map((ax, i) => {
          const p = polar(i, Number(m[ax.key]) || 50);
          return `<circle cx="${p.x}" cy="${p.y}" r="3.4" fill="#cc0000" stroke="#ffffff" stroke-width="1.2"/>`;
        }).join('')}
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     TEAM AVATAR HTML HELPER (SLEEPER CDN OR CRISP MONOGRAM)
     ------------------------------------------------------------------------ */
  function renderAvatarHTML(team, sizeClass) {
    const cls = sizeClass ? `team-avatar ${sizeClass}` : 'team-avatar';
    const name = (team && (team.displayName || team.teamName || team.accountName)) || 'TM';
    const initials = name
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'TM';

    if (team && team.avatarUrl) {
      return `<img class="${cls}" src="${esc(team.avatarUrl)}" alt="${esc(name)}" loading="lazy" onerror="this.outerHTML='<span class=\\'${cls}\\'>${esc(initials)}</span>'" />`;
    }
    return `<span class="${cls}" aria-hidden="true">${esc(initials)}</span>`;
  }

  /* ------------------------------------------------------------------------
     EXPORT PUBLIC API
     ------------------------------------------------------------------------ */
  global.DDSNArt = {
    TROPHY_CATALOG,
    renderTrophySVG,
    renderBmfBeltSVG,
    renderRafterBannerSVG,
    renderKalshiSparklineSVG,
    renderCombineRadarSVG,
    renderAvatarHTML
  };
})(window);
