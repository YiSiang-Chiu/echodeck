// 匯出：心情紀錄（.txt）與完整混音錄音（.wav）
(function () {
  const $ = id => document.getElementById(id), A = window.AudioEngine;
  const title = () => ($('pname').value.trim() || '未命名作品');
  const fileName = () => title().replace(/[\\/:*?"<>|]/g, '_');
  const say = t => $('src').textContent = t;
  let busy = false;

  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function exportNote() {
    const text = ['作品名稱：' + title(), '紀錄時間：' + new Date().toLocaleString('zh-TW'),
      '情緒標籤：' + $('tag').textContent, '音色：' + A.preset, '', '心情紀錄：', $('mood').value.trim() || '（未填寫）'].join('\r\n');
    save(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }), fileName() + '.txt');
    say('已匯出紀錄');
  }

  function toWav(buf) { // AudioBuffer → 16-bit WAV
    const ch = buf.numberOfChannels, n = buf.length, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true);
    v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
    const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
    for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
    return new Blob([v], { type: 'audio/wav' });
  }

  function exportAudio() {
    if (busy) return;
    A.init();
    const ms = window.Loop.restart(); // 從頭播放錄音，回傳錄音長度
    if (!ms) return say('請先按 R 錄下音樂與按鍵，再匯出音檔');
    const name = fileName(), dest = A.ctx.createMediaStreamDestination(), chunks = [];
    const mr = new MediaRecorder(dest.stream);
    A.master.connect(dest);
    mr.ondataavailable = e => chunks.push(e.data);
    mr.onstop = async () => {
      A.master.disconnect(dest); busy = false;
      if (document.hidden) return say('匯出中斷：請停在這個分頁再試一次');
      try {
        const buf = await A.ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
        save(toWav(buf), name + '.wav'); say('已匯出音檔');
      } catch (e) { say('音檔匯出失敗，請再試一次'); }
    };
    busy = true; say('錄製音檔中，約 ' + (ms / 1000).toFixed(1) + ' 秒…');
    mr.start(); setTimeout(() => mr.stop(), ms);
  }

  $('btnNote').onclick = exportNote;
  $('btnWav').onclick = exportAudio;
})();
