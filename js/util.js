/* 12-14 감우(코드 정리 2 · 겹친 것 모으기): 파일마다 따로 두던 작은 도우미 — 요소 찾기 · HTML 글자 피하기 · 소문자 · 파일 내려받기. 모든 모듈보다 먼저 읽는다 */
(function () {
  'use strict';
  function $(id) {
    return document.getElementById(id);
  }
  /* HTML 속성 · 본문에 넣을 글: & < > " 를 피한다 */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function lc(s) {
    return String(s == null ? '' : s)
      .trim()
      .toLowerCase();
  }
  /* blob 을 파일로 내려받기. 이름은 부르는 쪽에서 다듬는다. 주소는 조금 뒤에 거둔다(긴 파일은 더 늦게) */
  function download(blob, fileName, keepMs) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, keepMs || 5000);
  }
  /* 파일 이름에 못 쓰는 글자를 _ 로 */
  function safeName(s) {
    return String(s || '').replace(/[\\/:*?"'<>|\s]+/g, '_');
  }
  window.D4EUtil = { $: $, esc: esc, lc: lc, download: download, safeName: safeName };
})();
