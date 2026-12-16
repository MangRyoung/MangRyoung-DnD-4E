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
  /* 맵툴 패시브 단추의 줄과 「발동」 효과(PC · 몬스터 같이). rows = [[줄 글, 효과 또는 null]] → {lines, pfx}
   * 12-16: 효과 없는 줄 자리에 null 을 두면 Lib:4E pw_use 가 그 칸을 집어 「json.get … must be an integer」 로 멈춘다(바위 벌레에서 확인).
   * 행동판은 줄 번호 = pfx 번호로 짝을 맞추므로, 발동할 것이 있는 줄을 앞으로 모아 빈칸을 없앤다 */
  function passiveRows(rows) {
    var on = rows.filter(function (r) {
        return r[1];
      }),
      off = rows.filter(function (r) {
        return !r[1];
      });
    var text = function (r) {
      return r[0];
    };
    return {
      lines: on.concat(off).map(text),
      pfx: on.map(function (r) {
        return r[1];
      })
    };
  }
  window.D4EUtil = { $: $, esc: esc, lc: lc, download: download, safeName: safeName, passiveRows: passiveRows };
})();
