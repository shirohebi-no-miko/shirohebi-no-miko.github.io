/* ============================================================
   白蛇の巫女 Ver.5.0 公式楽曲プレイヤー
   ------------------------------------------------------------
   設計意図（重要）:
   このプレイヤーは <main> の外、<body> 直下に生成されます。
   ページ遷移は assets/pjax.js が <main> の中身だけを
   読み替えるため、プレイヤーと <audio> 要素は遷移の
   対象外となり、再生は途切れません。

   仕様:
   - 初期状態は OFF。再生は利用者の操作でのみ開始します
     （ブラウザの自動再生制限のため、設定が ON でも
       再訪時は自動再生せず、ボタンの表示だけ復元します）。
   - ループ再生。初期音量は music-config.js の
     defaultVolume（20%）。
   - ON/OFF と音量は localStorage に保存します。
   - 音源未設定（music-config.js の src が空）の間は
     「楽曲準備中」と表示し、再生しません。
   - 音源の読み込みに失敗した場合は、ラベルに
     「楽曲を読み込めませんでした」と表示して利用者へ
     案内します（アリス査読 2026-11-30 指摘）。
   ============================================================ */
(function () {
  'use strict';
  var cfg = window.SHIROHEBI_MUSIC_CONFIG || { src: '', defaultVolume: 0.2, title: '公式テーマ曲' };
  var KEY_STATE = 'shirohebi-music-state';
  var KEY_VOL = 'shirohebi-music-volume';

  function pageKind() {
    return /story\.html$/.test(location.pathname) ? 'story' : 'main';
  }
  function volKey() { return KEY_VOL + '-' + pageKind(); }
  function savedVolume() {
    try {
      var v = parseFloat(localStorage.getItem(volKey()));
      if (isFinite(v) && v >= 0 && v <= 1) return v;
    } catch (e) { /* 保存不可の環境では既定値 */ }
    if (cfg.pageVolumes && typeof cfg.pageVolumes[pageKind()] === 'number') return cfg.pageVolumes[pageKind()];
    return typeof cfg.defaultVolume === 'number' ? cfg.defaultVolume : 0.2;
  }
  function applyPageVolume() {
    var audio = document.getElementById('music-audio');
    var vol = document.getElementById('music-volume');
    if (!audio || !vol) return;
    var v = savedVolume();
    audio.volume = v;
    vol.value = String(v);
  }
  function savedState() {
    try { return localStorage.getItem(KEY_STATE) === 'on'; } catch (e) { return false; }
  }
  function save(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* 保存できなくても再生は継続 */ } }

  function build() {
    if (document.getElementById('music-player')) return;
    var wrap = document.createElement('div');
    wrap.id = 'music-player';
    wrap.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:60;display:flex;align-items:center;gap:9px;background:#181210e6;border:1px solid #c9a66a;border-radius:999px;padding:7px 12px 7px 8px;box-shadow:0 6px 22px #0009;backdrop-filter:blur(8px)';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'music-toggle';
    btn.setAttribute('aria-label', '公式楽曲の再生・停止');
    btn.style.cssText = 'width:42px;height:42px;border-radius:50%;border:1px solid #d7b16b;background:radial-gradient(circle at 35% 30%,#4a3520,#241a12);color:#e9c979;font-size:19px;line-height:1;cursor:pointer;flex:none';
    btn.textContent = '♪';

    var label = document.createElement('span');
    label.id = 'music-label';
    label.style.cssText = 'font-size:11px;letter-spacing:.08em;color:#e8dcc4;white-space:nowrap';

    var vol = document.createElement('input');
    vol.type = 'range'; vol.min = '0'; vol.max = '1'; vol.step = '0.05';
    vol.id = 'music-volume';
    vol.setAttribute('aria-label', '音量');
    vol.style.cssText = 'width:74px;accent-color:#c9a66a';
    vol.value = String(savedVolume());

    var audio = document.createElement('audio');
    audio.id = 'music-audio';
    audio.loop = true;
    audio.preload = 'none';
    if (cfg.src) audio.src = cfg.src;
    audio.volume = savedVolume();

    wrap.append(btn, label, vol, audio);
    document.body.appendChild(wrap);

    function setLabel() {
      if (!cfg.src) { label.textContent = '楽曲準備中'; return; }
      if (loadFailed) { label.textContent = '楽曲を読み込めませんでした'; return; }
      label.textContent = audio.paused ? (cfg.title || '公式テーマ曲') : '♪ 再生中';
      btn.style.color = audio.paused ? '#e9c979' : '#ffe9a8';
    }
    var loadFailed = false;
    function onLoadError() {
      if (!cfg.src) return; // 未設定時は「楽曲準備中」のまま
      loadFailed = true;
      label.textContent = '楽曲を読み込めませんでした';
      btn.style.color = '#e9c979';
    }
    /* 音源の読み込み失敗（ファイル不存在・ネットワーク障害等） */
    audio.addEventListener('error', onLoadError);
    /* <source> ではなく src 属性で指定しているため通常は上の
       リスナーで足りるが、念のため再生試行時の失敗も拾う */
    audio.addEventListener('stalled', function () {
      if (cfg.src && audio.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) onLoadError();
    });
    if (!cfg.src) {
      btn.setAttribute('aria-disabled', 'true');
      btn.style.opacity = '.65';
    }
    setLabel();
    if (cfg.src && savedState()) label.textContent = (cfg.title || '公式テーマ曲') + '（タップで再生）';

    btn.addEventListener('click', function () {
      if (!cfg.src) { label.textContent = '楽曲準備中'; return; }
      if (loadFailed) { label.textContent = '楽曲を読み込めませんでした'; return; }
      if (audio.paused) {
        audio.play().then(function () { save(KEY_STATE, 'on'); setLabel(); }).catch(function () {
          if (audio.error) onLoadError(); else setLabel();
        });
      } else {
        audio.pause(); save(KEY_STATE, 'off'); setLabel();
      }
    });
    vol.addEventListener('input', function () {
      audio.volume = parseFloat(vol.value);
      save(volKey(), vol.value);
    });
    audio.addEventListener('play', setLabel);
    /* 自動再生: ブラウザに拒否された場合は、最初の操作で再生を開始する */
    var rawState = null;
    try { rawState = localStorage.getItem(KEY_STATE); } catch (e) { /* 保存不可の環境 */ }
    if (cfg.src && cfg.autoplay && rawState !== 'off') {
      var armStart = function () {
        var start = function () {
          ['pointerdown', 'touchstart', 'keydown', 'scroll', 'wheel'].forEach(function (t) { document.removeEventListener(t, start, true); });
          audio.play().then(function () { save(KEY_STATE, 'on'); setLabel(); }).catch(function () { /* 再生できなければ既定表示のまま */ });
        };
        ['pointerdown', 'touchstart', 'keydown', 'scroll', 'wheel'].forEach(function (t) { document.addEventListener(t, start, true); });
        label.textContent = (cfg.title || '公式テーマ曲') + '（タップで再生）';
      };
      var attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(function () { armStart(); });
    }
    audio.addEventListener('pause', setLabel);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  document.addEventListener('pjax:load', applyPageVolume);
})();
