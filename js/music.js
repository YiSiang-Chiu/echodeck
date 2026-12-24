// 本機附帶曲目播放控制。
(function () {
  const buttons = [...document.querySelectorAll('.music-list button')];
  const status = document.getElementById('musicStatus');
  const A = window.AudioEngine;
  let audio = null, active = null, resumeTrackAfterTake = false;
  let recorder = null, chunks = [];

  function reset() {
    if (audio) { audio.pause(); audio.currentTime = 0; }
    audio = null; active = null;
    buttons.forEach(button => { button.classList.remove('active'); button.textContent = button.dataset.label; });
    status.textContent = '選一首播放';
  }

  buttons.forEach(button => {
    button.dataset.label = button.textContent;
    button.addEventListener('click', async () => {
      if (active === button && audio) {
        if (audio.paused) {
          try { await audio.play(); button.textContent = '❚❚ ' + button.dataset.label; status.textContent = '播放中'; }
          catch (_) { status.textContent = '播放失敗，請再試一次'; }
        } else { audio.pause(); button.textContent = '▶ ' + button.dataset.label; status.textContent = '已暫停'; }
        return;
      }
      reset();
      A.init();
      active = button; button.classList.add('active');
      audio = new Audio(button.dataset.track);
      // 讓音樂同時進入主分析器（中央視覺）和主混音錄音輸出。
      const source = A.ctx.createMediaElementSource(audio);
      source.connect(A.master);
      audio.addEventListener('ended', reset, { once: true });
      audio.addEventListener('error', () => { status.textContent = '音檔載入失敗'; }, { once: true });
      try { await audio.play(); button.textContent = '❚❚ ' + button.dataset.label; status.textContent = '播放中'; }
      catch (_) { status.textContent = '音檔載入失敗'; }
    });
  });

  window.Music = {
    pauseForTake() {
      resumeTrackAfterTake = !!audio && !audio.paused;
      if (resumeTrackAfterTake) audio.pause();
      buttons.forEach(button => { button.disabled = true; });
    },
    resumeAfterTake() {
      buttons.forEach(button => { button.disabled = false; });
      if (resumeTrackAfterTake && audio && active) {
        audio.play().then(() => {
          active.textContent = '❚❚ ' + active.dataset.label; status.textContent = '播放中';
        }).catch(() => { status.textContent = '背景音樂已暫停'; });
      }
      resumeTrackAfterTake = false;
    }
  };

})();
