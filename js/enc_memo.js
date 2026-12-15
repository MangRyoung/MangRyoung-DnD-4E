/* 조우 메모 읽는 화면 (12-15 망령 「조우에 기믹도」 — 기믹 · 라운드 흐름처럼 긴 메모를 세션 중에 읽을 수 있게)
 * 글은 조우의 e.note 하나뿐이고 여기서는 보이는 꼴만 만든다: 줄 머리의 [제목] 이 항목 하나, 그 아래 빈칸으로 시작하는 줄은 딸린 줄.
 * [기믹 …] 은 강조 카드. 메모가 있으면 읽는 화면으로 열고 「고치기」 로 글 칸을 편다. enc.js 가 html() 을 넣고 toggle() 을 부른다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;

  /* 글 → [{h 제목, t 첫 줄, sub [[이름, 글]]}] */
  function parse(note) {
    var out = [];
    String(note || '')
      .split('\n')
      .forEach(function (raw) {
        var line = raw.trim(),
          last = out[out.length - 1],
          head = /^\[([^\]]{1,40})\]\s*(.*)$/.exec(line);
        if (!line) return;
        if (head) out.push({ h: head[1], t: head[2], sub: [] });
        else if (last && /^\s/.test(raw)) {
          var kv = /^([^:.。]{1,24}):\s*(.+)$/.exec(line);
          last.sub.push(kv ? [kv[1], kv[2]] : ['', line]);
        } else out.push({ h: '', t: line, sub: [] });
      });
    return out;
  }
  function itemHtml(x) {
    var cls = !x.h ? 'lead' : /^기믹/.test(x.h) ? 'gim' : '';
    return (
      '<div class="mm ' +
      cls +
      '">' +
      (x.h ? '<b>' + esc(x.h) + '</b>' : '') +
      (x.t ? '<p>' + esc(x.t) + '</p>' : '') +
      (x.sub.length
        ? '<ul>' +
          x.sub
            .map(function (s) {
              return '<li>' + (s[0] ? '<em>' + esc(s[0]) + '</em> ' : '') + esc(s[1]) + '</li>';
            })
            .join('') +
          '</ul>'
        : '') +
      '</div>'
    );
  }
  function viewHtml(note) {
    return parse(note).map(itemHtml).join('');
  }
  function html(note) {
    var has = !!String(note || '').trim();
    return (
      '<div class="encmemo' +
      (has ? ' read' : '') +
      '"><div class="encmemo-h"><b>조우 메모</b><button class="mini ghost" data-memo>' +
      (has ? '고치기' : '읽는 화면') +
      '</button></div><div class="encmemo-v">' +
      viewHtml(note) +
      '</div><textarea id="encNote" rows="3" placeholder="전술 · 지형 효과 · 증원 시점 같은 것 (GM만 봐요). 줄 머리에 [기믹] 처럼 제목을 적으면 읽는 화면에서 카드로 나뉘어요">' +
      esc(note || '') +
      '</textarea></div>'
    );
  }
  /* 「고치기」 ↔ 「읽는 화면」. 글 칸은 글 길이만큼 펴 준다 */
  function toggle(btn) {
    var box = btn.closest('.encmemo'),
      ta = box.querySelector('textarea'),
      read = box.classList.toggle('read');
    btn.textContent = read ? '고치기' : '읽는 화면';
    if (read) box.querySelector('.encmemo-v').innerHTML = viewHtml(ta.value);
    else {
      ta.style.height = Math.min(ta.scrollHeight + 4, 640) + 'px';
      ta.focus({ preventScroll: true });
    }
  }

  window.D4EEncMemo = { html: html, toggle: toggle, parse: parse };
})();
