  /* ── 조각 17_hxform.js — 내 홈브류(운명) 고치기 칸 ── */
  /* 12-23 망령 「그 운명 편집도 자동화 추천, 단추 … 추가/편집이 되게 하기 쉬워야 한다」 · 「전체적으로 개선해라 그거」:
     칸마다 이름표를 달고, 구문 칸 아래에 풀이(무슨 일이 일어나는지 · 오류)를 바로 보여 주고, 「추천 넣기」 · 「자주 쓰는 줄」 · 「단추로 조합」 을 그 자리에 둔다.
     선택지는 접히는 카드(순서 바꾸기 · 복사). 저장은 10_build 의 featBox 누름 처리가 [data-hx] · .hxo-row [data-ho] 를 읽으므로 그 이름들은 바꾸지 않는다.
     구문 칸 id = 'main'(항목 자체) | 선택지 id */
  function hxFxField(id, attr, value) {
    return (
      '<div class="hxf-f hxf-fx"><span class="hxf-lab">맵툴 자동화 구문 <span class="hint">비워 둬도 돼요 · 한 줄에 하나</span></span>' +
      '<textarea ' +
      attr +
      ' class="hxo-fxin" rows="' +
      Math.max(2, String(value || '').split('\n').length) +
      '" placeholder="예) 상시: 보정 명중+1 전투우위  /  반죽음: 부여 생명선  /  수치 AC+1 방패" spellcheck="false">' +
      esc(value || '') +
      '</textarea><div data-hxex>' +
      pasFxExplain(value || '') +
      '</div><div class="hx-r hx-fxt"><button type="button" class="mini ghost" data-hxsug="' +
      esc(id) +
      '" title="위에 적은 글에서 자동화 구문을 읽어 칸에 넣어요">추천 넣기</button>' +
      D4EFxKo.tplSelect('data-hxtpl="' + esc(id) + '"') +
      D4EFxBuild.opener('hx:' + id, 'pas') +
      '<span class="hint" data-hxsugmsg></span></div></div>'
    );
  }
  function hxOptRow(o, fxv) {
    return (
      '<details class="hxo-row" data-oid="' +
      esc(o.id) +
      '"' +
      (o.n ? '' : ' open') +
      '><summary><b data-hxosum>' +
      esc(o.n || '새 선택지') +
      '</b><span class="hxo-act"><button type="button" class="mini ghost" data-hxomove="-1" title="위로">↑</button>' +
      '<button type="button" class="mini ghost" data-hxomove="1" title="아래로">↓</button>' +
      '<button type="button" class="mini ghost" data-hxodup="1" title="이 선택지를 복사해 아래에 하나 더">복사</button>' +
      '<button type="button" class="mini ghost" data-hxodel="1" title="이 선택지 지우기">×</button></span></summary>' +
      '<label class="hxf-f"><span class="hxf-lab">선택지 이름</span><input type="text" data-ho="n" value="' +
      esc(o.n || '') +
      '"></label><label class="hxf-f"><span class="hxf-lab">분위기 글 <span class="hint">없어도 돼요</span></span><input type="text" data-ho="flav" value="' +
      esc(o.flav || '') +
      '"></label><label class="hxf-f"><span class="hxf-lab">효과</span><textarea data-ho="text" placeholder="이 선택지를 골랐을 때의 효과를 그대로 적어요">' +
      esc(o.text || '') +
      '</textarea></label>' +
      hxFxField(o.id, 'data-ho="fx"', fxv) +
      '</details>'
    );
  }
  function hxFormHtml(x) {
    var isNew = !x;
    x = x || { id: '', n: '', cat: '', step: '', text: '' };
    return (
      '<div class="hxform" data-hxid="' +
      esc(x.id) +
      '"><div class="hxf-h">' +
      (isNew ? '새 고유 능력' : '「' + esc(x.n) + '」 고치기') +
      '</div><div class="hx-r"><label class="hxf-f hxf-grow"><span class="hxf-lab">이름</span><input type="text" data-hx="n" value="' +
      esc(x.n) +
      '"></label><label class="hxf-f hxf-step"><span class="hxf-lab">단계 <span class="hint">예: 1, 1-2</span></span><input type="text" data-hx="step" value="' +
      esc(x.step) +
      '"></label></div><div class="hxf-f"><span class="hxf-lab">분류 <span class="hint">눌러서 고르거나 직접 적어요</span></span><div class="hx-r kwbox">' +
      HB_ORDER.map(function (c) {
        return '<button type="button" class="opt' + (x.cat === c ? ' on' : '') + '" data-hxcat="' + c + '">' + c + '</button>';
      }).join('') +
      '<input type="text" data-hx="cat" placeholder="직접 적기" value="' +
      esc(x.cat) +
      '"></div></div><label class="hxf-f"><span class="hxf-lab">내용 <span class="hint">효과를 그대로 적어요. 선택지가 있는 능력이면 여기 글은 용어 풀이로 아래에 작게 나와요</span></span><textarea data-hx="text">' +
      esc(x.text) +
      '</textarea></label>' +
      hxFxField('main', 'data-hx="fx"', (x.id && (cur.fx || {})['p:h:' + x.id]) || '') +
      '<div class="hxo-h">선택지 <span class="hint">여럿 중 하나를 고르는 능력(운명)이면 여기에 하나씩. 시트에서 카드를 눌러 골라요</span></div><div class="hxo-ed">' +
      (x.opts || [])
        .map(function (o) {
          return hxOptRow(o, (cur.fx || {})['p:h:' + x.id + ':' + o.id] || '');
        })
        .join('') +
      '</div><div class="hx-r"><button type="button" class="mini ghost" data-hxoadd="1">+ 선택지</button></div>' +
      '<div class="hx-r hxf-bar"><button class="mini" data-hxsave="1">저장</button><button class="mini ghost" data-hxcancel="1">그만두기</button>' +
      (x.id ? '<button class="mini ghost hxf-del" data-hxdel="' + esc(x.id) + '">이 능력 지우기</button>' : '') +
      '</div></div>'
    );
  }
  function hxFxBox(form, id) {
    if (id === 'main') return form;
    return [].filter.call(form.querySelectorAll('.hxo-row'), function (rw) {
      return rw.getAttribute('data-oid') === id;
    })[0];
  }
  function hxFxInput(form, id) {
    var box = hxFxBox(form, id);
    return box && box.querySelector(id === 'main' ? '[data-hx=fx]' : '[data-ho=fx]');
  }
  function hxFxAppend(inp, lines) {
    inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + lines.join('\n');
    inp.rows = Math.max(2, inp.value.split('\n').length);
  }
  /* 글에서 읽은 구문 가운데 칸에 아직 없는 줄만 붙인다. 붙인 줄 수 */
  function hxSuggest(form, id) {
    var inp = hxFxInput(form, id),
      text = hxFxBox(form, id).querySelector(id === 'main' ? '[data-hx=text]' : '[data-ho=text]').value,
      have = inp.value.split('\n'),
      add = D4EFxKo.passive(text, { loose: true }).filter(function (l) {
        return !D4EFx.parse(l, false).errs.length && have.indexOf(l) < 0;
      });
    if (add.length) hxFxAppend(inp, add);
    return add.length;
  }
  /* 구문 칸 아래 풀이를 지금 적힌 글대로 다시 그린다 */
  function hxExplain(form) {
    form.querySelectorAll('[data-hxex]').forEach(function (ex) {
      ex.innerHTML = pasFxExplain(ex.previousElementSibling.value);
    });
  }
  function hxOptMove(row, dir) {
    var other = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (other) row.parentNode.insertBefore(dir < 0 ? row : other, dir < 0 ? other : row);
  }
  function hxOptCopy(row) {
    var q = function (k) {
      return row.querySelector('[data-ho=' + k + ']').value;
    };
    row.insertAdjacentHTML('afterend', hxOptRow({ id: 'o' + Date.now().toString(36), n: '', flav: q('flav'), text: q('text') }, q('fx')));
    row.nextElementSibling.querySelector('[data-ho=n]').focus();
  }
  function hxFormClick(ev, form) {
    var t = ev.target,
      sg = t.closest('[data-hxsug]'),
      mv = t.closest('[data-hxomove]'),
      dup = t.closest('[data-hxodup]');
    if (!sg && !mv && !dup) return false;
    ev.preventDefault();
    if (mv) hxOptMove(mv.closest('.hxo-row'), +mv.getAttribute('data-hxomove'));
    if (dup) hxOptCopy(dup.closest('.hxo-row'));
    if (sg) {
      var n = hxSuggest(form, sg.getAttribute('data-hxsug'));
      sg.parentNode.querySelector('[data-hxsugmsg]').textContent = n
        ? n + '줄 넣었어요'
        : '글에서 읽어 낸 구문이 없어요. 「자주 쓰는 줄」 이나 「단추로 조합」 으로 넣어 보세요';
      hxExplain(form);
    }
    return true;
  }
  function hxFormTyped(ev, form) {
    var t = ev.target;
    if (t.hasAttribute('data-hxtpl') && t.value) {
      hxFxAppend(hxFxInput(form, t.getAttribute('data-hxtpl')), [t.value]);
      t.value = '';
    }
    if (t.getAttribute('data-ho') === 'n') t.closest('.hxo-row').querySelector('[data-hxosum]').textContent = t.value || '새 선택지';
    hxExplain(form);
  }
  /* 홈브류 고치기 칸의 누름 · 입력: 이 조각이 처리했으면 true(누름은 featBox 의 다른 처리로 넘기지 않는다) */
  function hxFormEvent(ev) {
    var form = ev.target.closest && ev.target.closest('.hxform');
    if (!form) return false;
    var built = D4EFxBuild.onEvent(ev, function (bid) {
      return hxFxInput(form, bid.slice(3));
    });
    if (built) {
      hxExplain(form);
      return true;
    }
    if (ev.type === 'click') return hxFormClick(ev, form);
    hxFormTyped(ev, form);
    return true;
  }
  function hxSaveFx(key, v) {
    cur.fx = cur.fx || {};
    if (v) cur.fx[key] = v;
    else delete cur.fx[key];
  }
