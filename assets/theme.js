/* ============================================================
   白蛇の巫女 Ver.5.0 季節テーマ（四季の自動切り替え）
   ------------------------------------------------------------
   日本時間（Asia/Tokyo）の月から季節を判定し、
   <html data-season="spring|summer|autumn|winter"> を設定します。
   色調は各ページのCSS変数（--glow1 / --dawn / --lantern /
   --torii / --cardglow 等）が data-season で切り替わります。
   装飾を調整するときは、
   1) 各ページCSS側の html[data-season="..."] ブロック
   2) 下記 SEASONS の粒子設定
   の2か所を差し替えてください。

   既定・フォールバックは「秋（autumn）」です。
   季節区分: 春 3-5月 / 夏 6-8月 / 秋 9-11月 / 冬 12-2月

   四季の演出（全季節とも軽量なCanvas粒子のみ）:
   - 春: 桜色の花びらが柔らかく舞い、朝日の淡い光（CSS --dawn）
   - 夏: 深緑の木漏れ日の中で、蛍のように淡く明滅する光の粒
   - 秋: 紅葉が夕景に舞う（基本デザイン）
   - 冬: 雪が静かに降り、画面下の隅に灯籠の温かな明かり（CSS --lantern）

   prefers-reduced-motion の端末では全季節とも粒子を開始
   しません。タブが隠れたら停止します。
   ============================================================ */
(function () {
  'use strict';

  function jstMonth() {
    try {
      var s = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'numeric' }).format(new Date());
      var m = parseInt(s, 10);
      if (m >= 1 && m <= 12) return m;
    } catch (e) { /* フォールバックへ */ }
    var now = new Date();
    return new Date(now.getTime() + (9 * 60 + now.getTimezoneOffset()) * 60000).getMonth() + 1;
  }

  function seasonForMonth(m) {
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  var season = seasonForMonth(jstMonth());
  document.documentElement.setAttribute('data-season', season);
  window.SHIROHEBI_SEASON = season;

  /* 背景は四季メインビジュアル（八雲）に統一（2026-12-04 所長決定）。各ページのCSSで読み込むため、ここでの先読みは廃止。 */

  /* --- 季節ごとの粒子設定（差し替えポイント） --- */
  var SEASONS = {
    spring: { kind: 'petal', colors: ['#f2c4d2', '#eeb9c9', '#f7dde6', '#fdf0f3'], count: 22, size: [4, 8],   fall: [0.25, 0.55],  sway: 1.0, alpha: 0.8 },
    summer: { kind: 'mote',  colors: ['#ffe9a8', '#f7ffb0', '#d9e8a9'],          count: 20, size: [1.5, 3],  fall: [-0.10, -0.02], sway: 0.5, alpha: 0.75, pulse: true },
    autumn: { kind: 'leaf',  colors: ['#c1442e', '#d98a3d', '#b8860b', '#a52b38'], count: 24, size: [5, 10],  fall: [0.3, 0.7],    sway: 1.1, alpha: 0.85 },
    winter: { kind: 'snow',  colors: ['#ffffff', '#eef2f7', '#dde6f0'],          count: 30, size: [1.5, 3.5], fall: [0.25, 0.6],   sway: 0.6, alpha: 0.9 }
  };

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return; // 動きを減らす設定では全季節とも演出を行わない

  var cfg = SEASONS[season] || SEASONS.autumn;

  function startParticles() {
    if (document.getElementById('season-canvas')) return;
    var canvas = document.createElement('canvas');
    canvas.id = 'season-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:15;opacity:.6';
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, parts = [], raf = null;
    var mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    var count = mobile ? Math.ceil(cfg.count * 0.6) : cfg.count;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function spawn(p) {
      p.x = Math.random() * W;
      p.y = p.y === undefined ? Math.random() * H : -12;
      p.s = cfg.size[0] + Math.random() * (cfg.size[1] - cfg.size[0]);
      p.vy = cfg.fall[0] + Math.random() * (cfg.fall[1] - cfg.fall[0]);
      p.ph = Math.random() * Math.PI * 2;
      p.ap = Math.random() * Math.PI * 2; // 明滅（夏）の位相
      p.rot = Math.random() * Math.PI * 2;
      p.vr = (Math.random() - 0.5) * 0.02;
      p.c = cfg.colors[Math.floor(Math.random() * cfg.colors.length)];
      return p;
    }
    resize(); // 初期スポーンの前に必ずサイズを確定する（W/H=0のままだと全粒子が左上に集まる）
    for (var i = 0; i < count; i++) parts.push(spawn({}));
    function drawLeaf(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.globalAlpha = cfg.alpha;
      ctx.beginPath();
      ctx.moveTo(0, -p.s);
      ctx.quadraticCurveTo(p.s * 0.8, -p.s * 0.2, 0, p.s);
      ctx.quadraticCurveTo(-p.s * 0.8, -p.s * 0.2, 0, -p.s);
      ctx.fill(); ctx.restore();
    }
    function drawPetal(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.globalAlpha = cfg.alpha;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
    }
    function drawMote(p, a) {
      // 蛍・木漏れ日の光: 淡いハロー付きの点。alphaは明滅で変化する
      ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = a;
      var r = p.s * 4;
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, p.c);
      g.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.min(1, a + 0.25); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(0, 0, p.s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function drawSnow(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = p.c;
      ctx.globalAlpha = cfg.alpha * 0.3;
      ctx.beginPath(); ctx.arc(0, 0, p.s * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = cfg.alpha;
      ctx.beginPath(); ctx.arc(0, 0, p.s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    var t = 0;
    function frame() {
      t += 0.008;
      ctx.clearRect(0, 0, W, H);
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        p.y += p.vy;
        p.x += Math.sin(t * 2 + p.ph) * cfg.sway * 0.4;
        p.rot += p.vr;
        if (p.vy > 0 && p.y > H + 14) spawn(p);
        if (p.vy < 0 && p.y < -14) { p.y = H + 12; p.x = Math.random() * W; }
        if (cfg.kind === 'leaf') drawLeaf(p);
        else if (cfg.kind === 'petal') drawPetal(p);
        else if (cfg.kind === 'snow') drawSnow(p);
        else if (cfg.kind === 'mote') drawMote(p, cfg.alpha * (cfg.pulse ? (0.55 + 0.45 * Math.sin(t * 2.4 + p.ap)) : 1));
        else drawPetal(p);
      }
      raf = requestAnimationFrame(frame);
    }
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
      else if (!raf) raf = requestAnimationFrame(frame);
    });
    raf = requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startParticles);
  else startParticles();
})();
