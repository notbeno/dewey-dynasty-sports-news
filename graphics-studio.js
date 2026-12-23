/* ==========================================================================
   DEWEY DYNASTY SPORTS NEWS (DDSN) — HIGH-DPI PNG GRAPHICS & CSV STUDIO
   Exports: Tuesday Morning Front Page (w/ Matchup of the Week), Franchise
   Report Cards, 2/3-Team Social Trade Graphics (1:1 or 16:9), Bet Slips,
   Dynasty Offseason Readiness Cards, and League CSV tables.
   ========================================================================== */

(function (global) {
  'use strict';

  function getCanvas(w, h) {
    const c = document.getElementById('ddsn-export-canvas') || document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { canvas: c, ctx: c.getContext('2d') };
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let curY = y;
    let linesDrawn = 0;

    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        linesDrawn += 1;
        if (maxLines && linesDrawn >= maxLines) return curY + lineHeight;
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  function drawBroadcastHeader(ctx, w, kicker, title, subtitle) {
    // Dark studio backdrop header
    const grad = ctx.createLinearGradient(0, 0, w, 175);
    grad.addColorStop(0, '#101217');
    grad.addColorStop(1, '#202530');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, 172);

    // ESPN-style crimson bottom rule
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(0, 168, w, 6);

    // Slanted DDSN Logo Bug
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 56, 36);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(0, 0, 118, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Barlow Condensed", sans-serif';
    ctx.fillText('DDSN', 22, 34);
    ctx.restore();

    // Kicker & Masthead
    ctx.fillStyle = '#f4d372';
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillText(String(kicker || 'DEWEY DYNASTY SPORTS NEWS').toUpperCase(), 196, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Barlow Condensed", sans-serif';
    ctx.fillText(String(title || '').toUpperCase().slice(0, 42), 48, 126);

    if (subtitle) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 19px Inter, sans-serif';
      ctx.fillText(String(subtitle).slice(0, 74), 48, 154);
    }
  }

  function drawFooter(ctx, w, h, leagueName) {
    ctx.fillStyle = '#12141a';
    ctx.fillRect(0, h - 56, w, 56);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(0, h - 56, w, 3);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '700 16px Inter, sans-serif';
    ctx.fillText(`DEWEY DYNASTY SPORTS NEWS (DDSN)  •  ${leagueName || 'SLEEPER LEAGUE'}`, 44, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4d372';
    ctx.fillText('GENERATED LIVE VIA SLEEPER API', w - 44, h - 22);
    ctx.textAlign = 'left';
  }

  /* ------------------------------------------------------------------------
     1. TUESDAY MORNING FRONT PAGE PNG (INCLUDES MATCHUP OF THE WEEK)
     ------------------------------------------------------------------------ */
  function generateTuesdayFrontPagePNG(data, alumniActive, autoDownload) {
    const W = 1080;
    const H = 1350;
    const { canvas, ctx } = getCanvas(W, H);

    // Canvas background
    ctx.fillStyle = '#edeef0';
    ctx.fillRect(0, 0, W, H);

    const topArticles = global.DDSNNews ? global.DDSNNews.getHomeTop5(data, alumniActive) : [];
    const lead = topArticles[0] || { headline: `${data.leagueName} Week ${data.currentWeek} Edition`, subhead: 'Complete broadcast standings, power rankings, and matchup spotlights.' };
    const recap = global.DDSNNews ? global.DDSNNews.buildSportsCenterRecap(data, data.season, data.currentWeek) : null;
    const marquee = (data.currentMatchups || [])[0] || null;
    const byId = data.franchiseMap || {};
    const bmfHolder = byId[data.bmf?.holderId];

    drawBroadcastHeader(
      ctx,
      W,
      `TUESDAY MORNING FRONT PAGE • SEASON ${data.season} • WEEK ${data.currentWeek}`,
      data.leagueName,
      alumniActive ? 'ALUMNI LEAGUE RULES ACTIVE • THE ALUMNI CUP & BMF BELT' : `${data.formatLabel.toUpperCase()} EDITION • DDSN BROADCAST DESK`
    );

    // Section 1: Lead Headline Card
    drawRoundedRect(ctx, 44, 198, W - 88, 232, 10);
    ctx.fillStyle = '#171a21';
    ctx.fill();
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(44, 198, 10, 232);

    ctx.fillStyle = '#ff5757';
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillText(`LEAD STORY • ${String(lead.category || 'PRIMETIME').toUpperCase()}`, 76, 236);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px "Barlow Condensed", sans-serif';
    const nextY = wrapText(ctx, lead.headline, 76, 282, W - 160, 44, 2);

    ctx.fillStyle = '#d1d5db';
    ctx.font = '500 20px Inter, sans-serif';
    wrapText(ctx, lead.subhead, 76, nextY + 8, W - 160, 28, 2);

    // Section 2: MATCHUP OF THE WEEK (Selected by Significance Score)
    drawRoundedRect(ctx, 44, 452, W - 88, 224, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4d7dc';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#15171c';
    ctx.fillRect(44, 452, W - 88, 46);
    ctx.fillStyle = '#f4d372';
    ctx.font = '800 21px "Barlow Condensed", sans-serif';
    ctx.fillText('MATCHUP OF THE WEEK  •  HIGHEST SIGNIFICANCE INDEX', 68, 482);

    if (marquee && byId[marquee.homeOwnerId] && byId[marquee.awayOwnerId]) {
      const hm = byId[marquee.homeOwnerId];
      const aw = byId[marquee.awayOwnerId];
      const tags = [marquee.bracketLabel];
      if (marquee.isBmfBout) tags.push('BMF BELT ON THE LINE');
      if (marquee.isRivalry) tags.push('ARCH-RIVALRY');

      ctx.fillStyle = '#cc0000';
      ctx.font = '800 17px "Barlow Condensed", sans-serif';
      ctx.fillText(`${tags.join('  •  ')}  (SIGNIFICANCE ${Math.round(marquee.significanceScore || 75)})`, 68, 530);

      // Home vs Away side-by-side
      ctx.fillStyle = '#181a1f';
      ctx.font = '800 36px "Barlow Condensed", sans-serif';
      ctx.fillText(hm.teamName.slice(0, 22), 68, 586);
      ctx.fillStyle = '#6c6e71';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.fillText(`ELO ${Math.round(hm.elo)}  •  Proj ${marquee.homeProj} pts`, 68, 616);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#cc0000';
      ctx.font = '800 30px "Barlow Condensed", sans-serif';
      ctx.fillText('VS', W / 2, 584);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#181a1f';
      ctx.font = '800 36px "Barlow Condensed", sans-serif';
      ctx.fillText(aw.teamName.slice(0, 22), W - 68, 586);
      ctx.fillStyle = '#6c6e71';
      ctx.font = '700 18px Inter, sans-serif';
      ctx.fillText(`ELO ${Math.round(aw.elo)}  •  Proj ${marquee.awayProj} pts`, W - 68, 616);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#374151';
      ctx.font = '600 17px Inter, sans-serif';
      const h2h = hm.h2h[aw.ownerId] || { wins: 0, losses: 0 };
      ctx.fillText(`All-Time Series: ${hm.teamName} ${h2h.wins}–${h2h.losses} ${aw.teamName}`, 68, 656);
    }

    // Section 3: High Scorer & Biggest Upset Boxes
    const boxW = (W - 108) / 2;
    const drawStatCard = (x, y, kickerTxt, mainTxt, subTxt, accent) => {
      drawRoundedRect(ctx, x, y, boxW, 152, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#d4d7dc';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, boxW, 6);

      ctx.fillStyle = accent;
      ctx.font = '800 17px "Barlow Condensed", sans-serif';
      ctx.fillText(kickerTxt, x + 22, y + 38);

      ctx.fillStyle = '#181a1f';
      ctx.font = '800 32px "Barlow Condensed", sans-serif';
      ctx.fillText(String(mainTxt || 'TBD').slice(0, 22), x + 22, y + 84);

      ctx.fillStyle = '#52555a';
      ctx.font = '600 18px Inter, sans-serif';
      wrapText(ctx, subTxt || '', x + 22, y + 114, boxW - 44, 24, 2);
    };

    const hiOwner = recap?.highScorer ? byId[recap.highScorer.ownerId] : data.standingsCurrentElo[0];
    drawStatCard(
      44, 700,
      `WEEK ${recap?.week || data.currentWeek} HIGH SCORER`,
      hiOwner ? hiOwner.teamName : 'TBD',
      recap?.highScorer ? `${recap.highScorer.pts.toFixed(2)} Points Scored` : 'Weekly Crown Leader',
      '#0a7e3e'
    );

    const upset = recap?.biggestUpset;
    const upWin = upset ? byId[upset.winnerId] : null;
    const upLose = upset ? byId[upset.loserId] : null;
    drawStatCard(
      44 + boxW + 20, 700,
      'BIGGEST UPSET / STATEMENT',
      upWin ? upWin.teamName : (recap?.weekMvp?.name || 'No Major Upset'),
      upWin ? `Defeated ${upLose?.teamName || 'Fav'} (${upset.score}, +${upset.eloGap} ELO Gap)` : (recap?.weekMvp ? `Week MVP: ${recap.weekMvp.pts.toFixed(1)} pts` : 'Favorites held serve'),
      '#cc0000'
    );

    // Section 4: Top 5 Current ELO Power Rankings
    drawRoundedRect(ctx, 44, 876, W - 88, 256, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4d7dc';
    ctx.stroke();

    ctx.fillStyle = '#15171c';
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.fillText('TOP 5 LIVE ELO POWER RANKINGS', 68, 914);

    (data.standingsCurrentElo || []).slice(0, 5).forEach((f, idx) => {
      const ry = 954 + idx * 35;
      ctx.fillStyle = idx === 0 ? '#cc0000' : '#4b5563';
      ctx.font = '800 24px "Barlow Condensed", sans-serif';
      ctx.fillText(`#${idx + 1}`, 70, ry);

      ctx.fillStyle = '#181a1f';
      ctx.font = '700 20px Inter, sans-serif';
      ctx.fillText(f.displayName.slice(0, 26), 124, ry);

      ctx.fillStyle = '#6c6e71';
      ctx.font = '600 17px Inter, sans-serif';
      ctx.fillText(f.mainTitle || '', 500, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#111827';
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.fillText(`${Math.round(f.elo)} ELO`, W - 70, ry);
      ctx.textAlign = 'left';
    });

    // Section 5: BMF Belt Holder Spotlight Bar
    drawRoundedRect(ctx, 44, 1152, W - 88, 114, 10);
    const bmfGrad = ctx.createLinearGradient(44, 1152, W - 44, 1266);
    bmfGrad.addColorStop(0, '#14171d');
    bmfGrad.addColorStop(1, '#2b313d');
    ctx.fillStyle = bmfGrad;
    ctx.fill();
    ctx.strokeStyle = '#9aa4b2';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#e5ebf2';
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillText('LINEAL BMF BELT CHAMPION', 72, 1190);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px "Barlow Condensed", sans-serif';
    ctx.fillText(bmfHolder ? bmfHolder.displayName : 'TBD', 72, 1236);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4d372';
    ctx.font = '800 24px "Barlow Condensed", sans-serif';
    ctx.fillText(
      bmfHolder ? `${bmfHolder.bmfDefenses} DEFENSES • ${bmfHolder.bmfWeeksHeld} CAREER WKS` : 'LINEAL TITLE',
      W - 72, 1222
    );
    ctx.textAlign = 'left';

    drawFooter(ctx, W, H, data.leagueName);
    const url = canvas.toDataURL('image/png');
    if (autoDownload !== false) downloadDataUrl(url, `ddsn-frontpage-${data.season}-wk${data.currentWeek}.png`);
    return url;
  }

  /* ------------------------------------------------------------------------
     2. FRANCHISE RESUME REPORT CARD PNG (GROUP CHAT GRAPHIC)
     ------------------------------------------------------------------------ */
  function generateFranchiseReportCardPNG(data, ownerId, alumniActive, autoDownload) {
    const f = data.franchiseMap[ownerId] || data.franchises[0];
    if (!f) return '';
    const W = 1000;
    const H = 1220;
    const { canvas, ctx } = getCanvas(W, H);

    ctx.fillStyle = '#edeef0';
    ctx.fillRect(0, 0, W, H);

    drawBroadcastHeader(
      ctx,
      W,
      `FRANCHISE REPORT CARD  •  ${f.mainTitle || 'DDSN FRANCHISE'}`,
      f.displayName,
      `@${f.accountName}  •  ${(f.subTitles || []).join('  •  ')}`
    );

    // KPI Grid (8 boxes)
    const kpis = [
      ['CAREER RECORD', `${f.wins}-${f.losses}${f.ties ? `-${f.ties}` : ''}`],
      ['CURRENT ELO', `${Math.round(f.elo)}`],
      ['POWER INDEX', `${f.powerIndex}`],
      ['AVG FINISH (PO)', `#${f.avgPlacement}`],
      [alumniActive ? 'ALUMNI CUPS' : 'TITLES WON', `${f.titles}`],
      ['LINEUP EFF.', `${f.efficiencyPct}%`],
      ['CAREER PPG', `${f.avgPpg}`],
      ['BMF WKS HELD', `${f.bmfWeeksHeld}`]
    ];

    const colW = (W - 128) / 4;
    kpis.forEach(([lbl, val], i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 44 + col * (colW + 13.3);
      const y = 200 + row * 126;

      drawRoundedRect(ctx, x, y, colW, 110, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#d5d8de';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#6c6e71';
      ctx.font = '800 15px "Barlow Condensed", sans-serif';
      ctx.fillText(lbl, x + 18, y + 34);

      ctx.fillStyle = '#14161a';
      ctx.font = '800 42px "Barlow Condensed", sans-serif';
      ctx.fillText(val, x + 18, y + 86);
    });

    // Spotlight Block: Franchise Icon, Arch-Rival, Boogeyman, Hot Seat
    drawRoundedRect(ctx, 44, 472, W - 88, 310, 10);
    ctx.fillStyle = '#161920';
    ctx.fill();

    const archOpp = f.archRival ? data.franchiseMap[f.archRival.oppOwnerId] : null;
    const rows = [
      ['FRANCHISE PLAYER', f.franchisePlayer ? `${f.franchisePlayer.name} (${f.franchisePlayer.season}: ${f.franchisePlayer.pts} pts)` : 'N/A'],
      ['#1 ARCH-RIVAL', archOpp ? `${archOpp.displayName} (H2H ${f.archRival.wins}-${f.archRival.losses})` : 'TBD'],
      ['PERSONAL BOOGEYMAN', f.boogeyman ? `${f.boogeyman.name} (${f.boogeyman.totalPts} pts against)` : 'None'],
      ['PLAYOFF CLUTCH GENE', `${f.clutchTag} (${f.clutchDelta >= 0 ? '+' : ''}${f.clutchDelta} Playoff PPG Delta)`],
      ['GM HOT SEAT METER', `${f.hotSeatStatus} (${f.hotSeatScore}/100 Pressure)`]
    ];

    rows.forEach(([lbl, val], idx) => {
      const ry = 518 + idx * 54;
      ctx.fillStyle = '#f4d372';
      ctx.font = '800 16px "Barlow Condensed", sans-serif';
      ctx.fillText(lbl, 74, ry);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px Inter, sans-serif';
      ctx.fillText(String(val).slice(0, 44), 310, ry);
    });

    // Trophy Case Summary Box
    drawRoundedRect(ctx, 44, 806, W - 88, 326, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d5d8de';
    ctx.stroke();

    ctx.fillStyle = '#181a1f';
    ctx.font = '800 24px "Barlow Condensed", sans-serif';
    ctx.fillText(`HARDWARE CASE (${f.trophies.length} AWARDS WON)`, 72, 848);

    const trophies = f.trophies.slice(0, 8);
    if (!trophies.length) {
      ctx.fillStyle = '#6c6e71';
      ctx.font = '600 20px Inter, sans-serif';
      ctx.fillText('No completed season trophies logged yet — hunting first hardware.', 72, 900);
    } else {
      trophies.forEach((t, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const tx = 72 + col * 435;
        const ty = 894 + row * 56;
        const meta = global.DDSNArt?.TROPHY_CATALOG?.[t.awardId];
        const title = meta ? (alumniActive ? meta.alumniName : meta.name) : t.awardId;
        ctx.fillStyle = '#cc0000';
        ctx.font = '800 19px "Barlow Condensed", sans-serif';
        ctx.fillText(`${t.season} ${title.toUpperCase()}`, tx, ty);
        ctx.fillStyle = '#52555a';
        ctx.font = '500 15px Inter, sans-serif';
        ctx.fillText(String(t.statText || '').slice(0, 42), tx, ty + 21);
      });
    }

    drawFooter(ctx, W, H, data.leagueName);
    const url = canvas.toDataURL('image/png');
    if (autoDownload !== false) downloadDataUrl(url, `ddsn-report-${f.accountName}.png`);
    return url;
  }

  /* ------------------------------------------------------------------------
     3. SOCIAL MEDIA TRADE GRAPHIC STUDIO PNG (2-TEAM OR 3-TEAM • 1:1 / 16:9)
     ------------------------------------------------------------------------ */
  function generateTradeGraphicPNG(cfg, autoDownload) {
    const isWide = cfg.aspectRatio === '16:9';
    const W = isWide ? 1600 : 1080;
    const H = isWide ? 900 : 1080;
    const { canvas, ctx } = getCanvas(W, H);

    // Rich dark ESPN broadcast studio gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0f1117');
    bg.addColorStop(0.55, '#191e28');
    bg.addColorStop(1, '#2a0c10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle broadcast grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    // Top Breaking Alert Banner
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(0, 0, W, 94);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Barlow Condensed", sans-serif';
    ctx.fillText(`DDSN  |  ${String(cfg.headlineBadge || 'BREAKING TRADE').toUpperCase()}`, 52, 62);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe5e5';
    ctx.font = '700 22px "Barlow Condensed", sans-serif';
    ctx.fillText(String(cfg.leagueName || 'DEWEY DYNASTY SPORTS NEWS').toUpperCase(), W - 52, 58);
    ctx.textAlign = 'left';

    if (cfg.subtitle) {
      ctx.fillStyle = '#f4d372';
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText(String(cfg.subtitle).slice(0, 88), 52, 140);
    }

    const sides = (cfg.sides || []).filter((s) => s && s.teamName);
    const count = Math.max(2, Math.min(3, sides.length));
    const padX = 52;
    const gap = 28;
    const cardW = (W - padX * 2 - gap * (count - 1)) / count;
    const cardY = 172;
    const cardH = H - 270;

    sides.slice(0, 3).forEach((side, idx) => {
      const cx = padX + idx * (cardW + gap);
      drawRoundedRect(ctx, cx, cardY, cardW, cardH, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
      ctx.fill();

      // Top team stripe
      const stripeColors = ['#cc0000', '#0055bb', '#b8860b'];
      ctx.fillStyle = stripeColors[idx % 3];
      ctx.fillRect(cx, cardY, cardW, 12);

      ctx.fillStyle = '#6c6e71';
      ctx.font = '800 18px "Barlow Condensed", sans-serif';
      ctx.fillText('RECEIVES', cx + 28, cardY + 50);

      ctx.fillStyle = '#111318';
      ctx.font = '800 38px "Barlow Condensed", sans-serif';
      wrapText(ctx, side.teamName, cx + 28, cardY + 94, cardW - 56, 40, 2);

      if (side.grade) {
        drawRoundedRect(ctx, cx + cardW - 84, cardY + 28, 56, 50, 8);
        ctx.fillStyle = '#14171d';
        ctx.fill();
        ctx.fillStyle = '#f4d372';
        ctx.textAlign = 'center';
        ctx.font = '800 30px "Barlow Condensed", sans-serif';
        ctx.fillText(side.grade, cx + cardW - 56, cardY + 63);
        ctx.textAlign = 'left';
      }

      // Divider
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(cx + 28, cardY + 148, cardW - 56, 2);

      // Asset rows
      const assets = Array.isArray(side.receives) ? side.receives : [];
      let ay = cardY + 194;
      assets.slice(0, 7).forEach((item) => {
        drawRoundedRect(ctx, cx + 24, ay - 30, cardW - 48, 54, 6);
        ctx.fillStyle = '#f4f6f9';
        ctx.fill();
        ctx.fillStyle = stripeColors[idx % 3];
        ctx.fillRect(cx + 24, ay - 30, 6, 54);

        ctx.fillStyle = '#181a1f';
        ctx.font = '700 22px Inter, sans-serif';
        ctx.fillText(String(item).slice(0, isWide ? 34 : 28), cx + 44, ay + 4);
        ay += 68;
      });
    });

    drawFooter(ctx, W, H, cfg.leagueName || 'DEWEY DYNASTY SPORTS NEWS');
    const url = canvas.toDataURL('image/png');
    if (autoDownload !== false) downloadDataUrl(url, `ddsn-trade-graphic-${isWide ? '16x9' : '1x1'}.png`);
    return url;
  }

  /* ------------------------------------------------------------------------
     4. VIRTUAL SPORTSBOOK BET SLIP PNG
     ------------------------------------------------------------------------ */
  function generateBetSlipPNG(ticket, leagueName, autoDownload) {
    const W = 860;
    const H = 980;
    const { canvas, ctx } = getCanvas(W, H);

    ctx.fillStyle = '#12151b';
    ctx.fillRect(0, 0, W, H);
    drawBroadcastHeader(
      ctx,
      W,
      `DDSN SPORTSBOOK TICKET  •  ${ticket.id}`,
      `${ticket.type} (${ticket.status})`,
      `Wager $${Number(ticket.stake).toFixed(2)}  •  Odds ${global.DDSNSportsbook.formatAmerican(ticket.americanOdds)}  •  To Win $${Number(ticket.potentialPayout).toFixed(2)}`
    );

    drawRoundedRect(ctx, 44, 204, W - 88, 680, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    let y = 258;
    (ticket.legs || []).slice(0, 6).forEach((leg, i) => {
      ctx.fillStyle = '#cc0000';
      ctx.font = '800 18px "Barlow Condensed", sans-serif';
      ctx.fillText(`LEG ${i + 1}  •  ${String(leg.marketLabel || leg.market || 'PICK').toUpperCase()}`, 76, y);

      ctx.fillStyle = '#111318';
      ctx.font = '800 30px "Barlow Condensed", sans-serif';
      ctx.fillText(String(leg.label || '').slice(0, 44), 76, y + 34);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0a7e3e';
      ctx.font = '800 28px "Barlow Condensed", sans-serif';
      ctx.fillText(global.DDSNSportsbook.formatAmerican(leg.americanOdds), W - 76, y + 32);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(76, y + 52, W - 152, 2);
      y += 94;
    });

    // Payout summary box
    drawRoundedRect(ctx, 76, 760, W - 152, 92, 8);
    ctx.fillStyle = '#14171f';
    ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.font = '700 17px Inter, sans-serif';
    ctx.fillText('POTENTIAL PAYOUT', 104, 796);
    ctx.fillStyle = '#4ade80';
    ctx.font = '800 40px "Barlow Condensed", sans-serif';
    ctx.fillText(`$${Number(ticket.potentialPayout).toFixed(2)}`, 104, 838);

    drawFooter(ctx, W, H, leagueName);
    const url = canvas.toDataURL('image/png');
    if (autoDownload !== false) downloadDataUrl(url, `ddsn-betslip-${ticket.id}.png`);
    return url;
  }

  /* ------------------------------------------------------------------------
     5. DYNASTY OFFSEASON "STATE OF THE FRANCHISE" READINESS PNG
     ------------------------------------------------------------------------ */
  function computeOffseasonGrades(data, ownerId) {
    const f = data.franchiseMap[ownerId];
    if (!f) return null;
    const grade = (score) => score >= 90 ? 'A+' : score >= 82 ? 'A' : score >= 74 ? 'B+' : score >= 66 ? 'B' : score >= 56 ? 'C' : score >= 44 ? 'D' : 'F';

    const coreScore = Math.min(98, Math.max(30, Math.round((f.elo - 1320) / 3.2)));
    const ageScore = Math.min(98, Math.max(30, Math.round(135 - (f.avgStarterAge || 26) * 3.1 - (f.ageCliffPlayers?.length || 0) * 5)));
    const capScore = Math.min(98, Math.max(30, f.futurePickScore || 50));
    const audit = (data.complianceAudit || []).find((a) => a.ownerId === ownerId);
    const flexScore = audit && audit.compliant ? 88 : 54;

    const topTradeChip = (f.ageCliffPlayers && f.ageCliffPlayers[0])
      ? `${f.ageCliffPlayers[0].name} (${f.ageCliffPlayers[0].pos}, Age ${f.ageCliffPlayers[0].age})`
      : (f.franchisePlayer ? `${f.franchisePlayer.name} (Peak Value Sell-High)` : 'Future 2nd-Round Pick');

    const benchIds = (f.currentRoster || []).filter((id) => !(f.currentStarters || []).includes(id));
    const cutCand = benchIds.map((id) => data.players[id]).filter(Boolean).sort((a, b) => (b.age || 25) - (a.age || 25))[0];

    return {
      returningCore: grade(coreScore),
      ageSecurity: grade(ageScore),
      draftCapital: grade(capScore),
      rosterFlex: grade(flexScore),
      topTradeChip,
      firstCut: cutCand ? `${cutCand.name} (${cutCand.pos}, Age ${cutCand.age || '—'})` : 'Deepest Bench Stash'
    };
  }

  function generateOffseasonReadinessPNG(data, ownerId, autoDownload) {
    const f = data.franchiseMap[ownerId];
    const g = computeOffseasonGrades(data, ownerId);
    if (!f || !g) return '';
    const W = 1000;
    const H = 1120;
    const { canvas, ctx } = getCanvas(W, H);

    ctx.fillStyle = '#edeef0';
    ctx.fillRect(0, 0, W, H);
    drawBroadcastHeader(
      ctx,
      W,
      `DYNASTY OFFSEASON READINESS • ${data.season + 1} OUTLOOK`,
      f.displayName,
      `3-Year Window: ${f.windowForecast}  •  Avg Starter Age: ${f.avgStarterAge}`
    );

    const cards = [
      ['RETURNING CORE', g.returningCore, `Live ELO ${Math.round(f.elo)} • ${f.avgPpg} PPG`],
      ['AGE SECURITY', g.ageSecurity, `${f.avgStarterAge} Avg Starter Age • ${f.ageCliffPlayers.length} Cliff Risk(s)`],
      ['DRAFT CAPITAL', g.draftCapital, `Capital Index ${f.futurePickScore}/100`],
      ['ROSTER FLEXIBILITY', g.rosterFlex, 'IR / Taxi & Cutdown Audit']
    ];

    const cw = (W - 108) / 2;
    cards.forEach(([title, gr, sub], idx) => {
      const cx = 44 + (idx % 2) * (cw + 20);
      const cy = 204 + Math.floor(idx / 2) * 184;
      drawRoundedRect(ctx, cx, cy, cw, 162, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#d5d8de';
      ctx.stroke();

      ctx.fillStyle = '#6c6e71';
      ctx.font = '800 18px "Barlow Condensed", sans-serif';
      ctx.fillText(title, cx + 26, cy + 42);

      ctx.fillStyle = gr.startsWith('A') ? '#0a7e3e' : (gr.startsWith('B') ? '#0055bb' : '#cc0000');
      ctx.font = '800 68px "Barlow Condensed", sans-serif';
      ctx.fillText(gr, cx + 26, cy + 114);

      ctx.fillStyle = '#4b5563';
      ctx.font = '600 16px Inter, sans-serif';
      ctx.fillText(sub, cx + 26, cy + 144);
    });

    drawRoundedRect(ctx, 44, 594, W - 88, 420, 10);
    ctx.fillStyle = '#151820';
    ctx.fill();

    ctx.fillStyle = '#f4d372';
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.fillText('AUTOMATED FRONT-OFFICE RECOMMENDATIONS', 76, 646);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '800 17px "Barlow Condensed", sans-serif';
    ctx.fillText('TOP TRADE CHIP', 76, 706);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(g.topTradeChip.slice(0, 46), 76, 742);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '800 17px "Barlow Condensed", sans-serif';
    ctx.fillText('FIRST CUT CANDIDATE', 76, 816);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(g.firstCut.slice(0, 46), 76, 852);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '800 17px "Barlow Condensed", sans-serif';
    ctx.fillText('3-YEAR CHAMPIONSHIP WINDOW', 76, 926);
    ctx.fillStyle = '#4ade80';
    ctx.font = '800 32px "Barlow Condensed", sans-serif';
    ctx.fillText(String(f.windowForecast || '').toUpperCase(), 76, 968);

    drawFooter(ctx, W, H, data.leagueName);
    const url = canvas.toDataURL('image/png');
    if (autoDownload !== false) downloadDataUrl(url, `ddsn-offseason-${f.accountName}.png`);
    return url;
  }

  /* ------------------------------------------------------------------------
     6. CSV TABLE EXPORTER
     ------------------------------------------------------------------------ */
  function exportCSV(filename, headers, rows) {
    const clean = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [headers.map(clean).join(',')];
    (rows || []).forEach((r) => lines.push(r.map(clean).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, filename || 'ddsn-export.csv');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------------
     EXPORT PUBLIC API
     ------------------------------------------------------------------------ */
  global.DDSNGraphics = {
    computeOffseasonGrades,
    generateTuesdayFrontPagePNG,
    generateFranchiseReportCardPNG,
    generateTradeGraphicPNG,
    generateBetSlipPNG,
    generateOffseasonReadinessPNG,
    exportCSV
  };
})(window);
