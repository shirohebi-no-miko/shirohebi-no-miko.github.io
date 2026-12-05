/* 歌詞カラオケ同期（story.html専用）: 再生位置に合わせて歌詞行をハイライトする */
(function(){
  var lines=[], audio=null, current=-1, hooked=false;
  function collect(){
    lines = Array.prototype.slice.call(document.querySelectorAll('.kline'));
    lines.sort(function(a,b){return parseFloat(a.dataset.t)-parseFloat(b.dataset.t);});
    current=-1;
  }
  function update(){
    if(!audio || !lines.length) return;
    var t = audio.currentTime, idx=-1;
    for(var i=0;i<lines.length;i++){ if(parseFloat(lines[i].dataset.t) <= t+0.05) idx=i; else break; }
    if(idx===current) return;
    if(current>=0 && lines[current]) lines[current].classList.remove('now');
    current=idx;
    if(idx>=0){
      var el=lines[idx];
      el.classList.add('now');
      var r=el.getBoundingClientRect();
      if(r.top < window.innerHeight*0.2 || r.bottom > window.innerHeight*0.85){
        el.scrollIntoView({block:'center', behavior:'smooth'});
      }
    }
  }
  function hook(){
    audio=document.getElementById('music-audio');
    if(audio && !hooked){
      hooked=true;
      audio.addEventListener('timeupdate', update);
      audio.addEventListener('seeked', update);
      audio.addEventListener('play', update);
    }
  }
  function init(){ collect(); hook(); if(!audio){ var n=0; var iv=setInterval(function(){ hook(); if(audio||++n>40) clearInterval(iv); },250); } }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('pjax:load', function(){ hooked=false; audio=null; init(); });
})();
