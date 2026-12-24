// 中央錄音台：錄下主混音（背景音樂＋按鍵），並可直接重播。
(function () {
  const $ = id => document.getElementById(id), A = window.AudioEngine;
  let recorder = null, destination = null, chunks = [], take = null, takeUrl = null;
  let player = null, playerSource = null, startedAt = 0, duration = 0, recording = false, playing = false, finalizing = false, discardTake = false;

  function stopPlayback() {
    if (player) { player.pause(); player.currentTime = 0; }
    if (playerSource) playerSource.disconnect();
    player = null; playerSource = null; playing = false;
    if (window.Music) window.Music.resumeAfterTake();
  }

  function startPlayback() {
    if (!takeUrl || recording) return;
    if (playing) stopPlayback();
    if (window.Music) window.Music.pauseForTake();
    A.init();
    player = new Audio(takeUrl);
    playerSource = A.ctx.createMediaElementSource(player);
    playerSource.connect(A.master);
    player.addEventListener('ended', stopPlayback, { once: true });
    player.addEventListener('error', () => { stopPlayback(); $('lInfo').textContent = '錄音播放失敗'; }, { once: true });
    playing = true;
    player.play().catch(() => { stopPlayback(); $('lInfo').textContent = '錄音播放失敗'; });
  }

  function finishRecording() {
    if (!recording || !recorder) return;
    recording = false; finalizing = true;
    if (recorder.state !== 'inactive') recorder.stop();
  }

  function startRecording() {
    if (finalizing) return;
    if (!window.MediaRecorder) { $('lInfo').textContent = '此瀏覽器不支援錄音'; return; }
    if (playing) stopPlayback();
    A.init();
    const dest = destination = A.ctx.createMediaStreamDestination();
    A.master.connect(dest);
    chunks = []; const currentChunks = chunks, rec = recorder = new MediaRecorder(dest.stream), thisStarted = startedAt = performance.now();
    rec.addEventListener('dataavailable', e => { if (e.data.size) currentChunks.push(e.data); });
    rec.addEventListener('stop', () => {
      A.master.disconnect(dest); if (destination === dest) destination = null;
      finalizing = false; recorder = null;
      if (discardTake) { discardTake = false; take = null; duration = 0; if (takeUrl) URL.revokeObjectURL(takeUrl); takeUrl = null; return; }
      take = new Blob(currentChunks, { type: rec.mimeType || 'audio/webm' });
      duration = performance.now() - thisStarted;
      if (takeUrl) URL.revokeObjectURL(takeUrl);
      takeUrl = URL.createObjectURL(take);
    }, { once: true });
    recorder.start(); recording = true; startedAt = performance.now();
  }

  function toggleRec() { recording ? finishRecording() : startRecording(); }
  function toggle() { if (playing) stopPlayback(); else startPlayback(); }
  function clear() {
    if (recording) { discardTake = true; finishRecording(); }
    else if (finalizing) discardTake = true;
    if (playing) stopPlayback();
    take = null; duration = 0;
    if (takeUrl) URL.revokeObjectURL(takeUrl);
    takeUrl = null; chunks = [];
  }

  const actions = { lRec: toggleRec, lPlay: toggle, lUndo: clear };
  Object.keys(actions).forEach(id => $(id).addEventListener('pointerdown', e => { e.preventDefault(); actions[id](); }));
  // 舊快捷鍵保留：Backspace 清掉這次錄音，Shift+Backspace 同樣清除。
  document.addEventListener('visibilitychange', () => { if (document.hidden && recording) finishRecording(); });

  (function draw() {
    $('loop').classList.toggle('rec', recording);
    $('loop').classList.toggle('playing', playing);
    $('lRec').textContent = recording ? '完成 R' : finalizing ? '整理中…' : '錄音 R';
    $('lPlay').textContent = playing ? '停止 P' : '播放 P';
    $('lUndo').textContent = '清除';
    $('lInfo').textContent = recording ? '錄音中｜背景音樂＋按鍵｜' + ((performance.now() - startedAt) / 1000).toFixed(1) + ' 秒'
      : finalizing ? '正在整理錄音…'
      : playing ? '正在播放完整錄音' : take ? '已錄下完整混音｜' + (duration / 1000).toFixed(1) + ' 秒' : '尚無錄音';
    $('lPlay').disabled = !takeUrl || recording;
    $('lRec').disabled = finalizing;
    $('lUndo').disabled = !take && !recording;
    requestAnimationFrame(draw);
  })();

  function capture() {} // main.js 仍呼叫此函式；完整混音已由 MediaRecorder 收音。
  const restart = () => { if (recording || finalizing) return 0; startPlayback(); return duration; };
  window.Loop = { restart, capture, toggleRec, toggle, undo: clear, clear };
})();
