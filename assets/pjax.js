/* ============================================================
   白蛇の巫女 Ver.5.0 部分遷移（PJAX方式）
   ------------------------------------------------------------
   目的: ページ遷移で公式楽曲の再生を途切れさせないこと。

   仕組み:
   - サイト内ページ（index.html / animals.html / species.html）へのリンクを
     捕捉し、fetch で次のページを取得する。
   - 差し替えるのは <main id="main"> の中身と <title>、
     それに <head> 内のページ固有CSS（<style> と
     <link rel="stylesheet">）です。各ページのCSSは
     <head> にあるため、<main> だけ差し替えると移動先の
     スタイルが適用されません（アリス査読 2026-11-30 指摘）。
   - ヘッダー・フッターも移動先のものに差し替える。
     音楽プレイヤー（<body> 直下）は対象外のため、
     <audio> の再生は継続する。
   - 季節（data-season）は取得したHTMLの固定値では
     上書きせず、実行中の設定（theme.js の判定結果）を
     維持します。
   - 差し替え後、新しい <main> 内の <script> を取り出して
     順に実行し直す（ページ固有の初期化のため）。
   - 取得や解析に失敗した場合は通常のページ遷移に
     フォールバックする。
   - 対象外にしたいリンクには data-no-pjax を付ける。
   ============================================================ */
(function () {
  'use strict';
  if (!window.fetch || !window.DOMParser || !window.history || !history.pushState) return;

  function isPjaxLink(a) {
    if (!a || a.hasAttribute('data-no-pjax') || a.target) return false;
    var url;
    try { url = new URL(a.getAttribute('href'), location.href); } catch (e) { return false; }
    if (url.origin !== location.origin) return false;
    if (!/(^|\/)(index|animals|species)\.html$/.test(url.pathname) && !url.pathname.endsWith('/')) return false;
    if (url.pathname === location.pathname && url.hash) return false; // 同一ページ内アンカーは通常動作
    return url;
  }

  function runScripts(scope) {
    var scripts = Array.prototype.slice.call(scope.querySelectorAll('script'));
    scripts.forEach(function (old) {
      var code = old.textContent || '';
      old.remove();
      if (!code.trim()) return;
      var s = document.createElement('script');
      s.textContent = '(function(){\n' + code + '\n})();';
      document.body.appendChild(s);
      s.remove();
    });
  }

  function navigate(url, push) {
    return fetch(url.href, { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('fetch'); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var newMain = doc.querySelector('main#main');
        var curMain = document.querySelector('main#main');
        if (!newMain || !curMain) throw new Error('no-main');
        var scripts = Array.prototype.slice.call(newMain.querySelectorAll('script'));
        scripts.forEach(function (s) { s.remove(); });
        curMain.replaceWith(newMain);
        /* ヘッダーも移動先のものに差し替える。各ページでヘッダーの
           構造が異なり（トップ=ナビ付きバー／下層=最小ヘッダー）、
           CSSだけ差し替えると移動元のヘッダーが無様式で残るため。 */
        var newHeader = doc.querySelector('body > header');
        var curHeader = document.querySelector('body > header');
        if (newHeader && curHeader) curHeader.replaceWith(document.importNode(newHeader, true));
        /* フッターも同様に差し替える。トップのフッターにはロゴ画像が
           あり、その大きさ指定はトップ固有CSSにしかないため、
           差し替えないと下層ページでロゴが原寸表示され、
           ページ幅を押し広げてレイアウトが崩れる。 */
        var newFooter = doc.querySelector('body > footer');
        var curFooter = document.querySelector('body > footer');
        if (newFooter && curFooter) curFooter.replaceWith(document.importNode(newFooter, true));
        var yearEl = document.getElementById('year');
        if (yearEl) yearEl.textContent = new Date().getFullYear();
        if (doc.title) document.title = doc.title;
        /* ページ固有CSSの差し替え: 移動先ドキュメントの <head> 内
           <style> / <link rel="stylesheet"> を現在の <head> と入れ替える。
           これをしないと移動先ページのスタイルが適用されない。 */
        var styleSel = 'style, link[rel="stylesheet"]';
        var newStyles = Array.prototype.slice.call(doc.head.querySelectorAll(styleSel));
        var curStyles = Array.prototype.slice.call(document.head.querySelectorAll(styleSel));
        curStyles.forEach(function (el) { el.remove(); });
        newStyles.forEach(function (el) { document.head.appendChild(document.importNode(el, true)); });
        /* 季節は実行中の設定を維持する。取得したHTMLには
           data-season="autumn" が固定記載されているため、それで
           上書きすると春・夏・冬でも遷移後に秋へ戻ってしまう。 */
        var currentSeason = window.SHIROHEBI_SEASON || document.documentElement.getAttribute('data-season');
        if (currentSeason) document.documentElement.setAttribute('data-season', currentSeason);
        if (push) history.pushState({ pjax: true }, '', url.href);
        scripts.forEach(function (old) {
          var code = old.textContent || '';
          if (!code.trim()) return;
          var s = document.createElement('script');
          s.textContent = '(function(){\n' + code + '\n})();';
          document.body.appendChild(s);
          s.remove();
        });
        if (url.hash) {
          var target = document.querySelector(url.hash);
          if (target) target.scrollIntoView();
          else window.scrollTo(0, 0);
        } else {
          window.scrollTo(0, 0);
        }
        document.dispatchEvent(new CustomEvent('pjax:load'));
      })
      .catch(function () { location.href = url.href; });
  }

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    var url = a && isPjaxLink(a);
    if (!url) return;
    e.preventDefault();
    navigate(url, true);
  });

  window.addEventListener('popstate', function () {
    navigate(new URL(location.href), false);
  });

  // 初期表示時、<main> 内スクリプトはブラウザが通常実行するため
  // ここでは何もしない（runScripts は遷移時専用）。
  void runScripts;
})();
