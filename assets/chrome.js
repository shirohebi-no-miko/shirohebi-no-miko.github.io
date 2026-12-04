/* ============================================================
   白蛇の巫女 Ver.5.0 共通クローム（ヘッダー・フッター制御）
   ------------------------------------------------------------
   <main> の外側の共通処理です。PJAX遷移でも読み直されない
   前提のため、イベント委譲で実装しています。
   - モバイルメニューの開閉
   - フッターの年表示
   - 販売フラグ（site-config.js の salesEnabled）が true の
     ときだけ data-sales-only 要素を表示する。
     data-sales-only 要素は <main> 内にもあるため、PJAX遷移で
     差し替わった要素にも効くよう、pjax:load イベントでも
     表示制御を再実行します（アリス査読 2026-11-30 指摘）。
   ============================================================ */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var menuBtn = e.target && e.target.closest ? e.target.closest('#menu') : null;
    if (menuBtn) {
      var links = document.getElementById('links');
      if (links) {
        var open = links.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      }
      return;
    }
    var navLink = e.target && e.target.closest ? e.target.closest('#links a') : null;
    if (navLink) {
      var linksEl = document.getElementById('links');
      var btn = document.getElementById('menu');
      if (linksEl) linksEl.classList.remove('open');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  });

  function applySalesFlag() {
    var cfg = window.SHIROHEBI_SITE_CONFIG || { salesEnabled: false };
    document.querySelectorAll('[data-sales-only]').forEach(function (el) {
      el.hidden = !cfg.salesEnabled;
    });
  }

  function init() {
    var year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
    applySalesFlag();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* PJAX遷移後にも販売フラグの表示制御を再実行する */
  document.addEventListener('pjax:load', applySalesFlag);
})();
