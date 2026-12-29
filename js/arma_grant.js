/* 아르마에 파워 붙이기 (12-29 망령 「파워 첨부도 있어야 되고」)
 * 룰 DB 의 파워(하우스룰 · 홈브류 포함)를 아르마에 붙인다. 붙인 것은 규칙 줄 ["grant", {name: 파워 id, type: 'Power'}] 로 아르마의 r 에 들어가서,
 * 끼면 시트에 그 파워 카드가 생기고(js/engine.js), 맵툴 토큰에서는 아르마를 끼고 뺄 때 같이 켜지고 꺼진다(js/app/06_mtdata.js grantTag).
 *   group(el)          고치기 창의 칸 하나
 *   onEvent(ev, box)   그 칸의 누름 · 글 — 처리했으면 true(붙은 것이 바뀌면 'changed')
 *   read(box, out)     붙은 것을 out.r 에 적는다
 *   idsOf(e) · namesOf(e)  붙은 파워의 id · 보이는 이름들 */
(function () {
  'use strict';
  var esc = D4EUtil.esc,
    lc = D4EUtil.lc;
  var MAX_ROWS = 14;
  function db() {
    return window.D4EApp && D4EApp.db ? D4EApp.db() : null;
  }
  function isGrant(rule) {
    return rule[0] === 'grant' && rule[1].type === 'Power';
  }
  function idsOf(e) {
    return ((e && e.r) || []).filter(isGrant).map(function (x) {
      return x[1].name;
    });
  }
  function nameOf(id) {
    var d = db(),
      p = d && d.byId[id];
    return (window.D4EApp && D4EApp.shName && D4EApp.shName(id)) || (p && p.n) || id;
  }
  function namesOf(e) {
    return idsOf(e).map(nameOf);
  }
  /* 「조우 · 표준 행동 · 근접 무기 · 3레벨」 — 용어집으로 옮긴다(시트의 파워 카드와 같은 말) */
  function infoOf(p) {
    var sp = p.sp || {},
      use = String(sp['Power Usage'] || '').split(/[ (]/)[0];
    return [use, sp['Action Type'], sp['Attack Type'], sp['Level'] && sp['Level'] + '레벨', sp['Display']]
      .filter(Boolean)
      .map(D4EApp.gsub)
      .join(' · ');
  }
  function search(q) {
    var d = db(),
      want = lc(q.trim());
    if (!d || want.length < 2) return [];
    return (d.byType['Power'] || [])
      .map(function (p) {
        var ko = lc(nameOf(p.id)),
          en = lc(p.n),
          at = Math.min.apply(
            null,
            [ko.indexOf(want), en.indexOf(want)].map(function (i) {
              return i < 0 ? 999 : i;
            })
          );
        return { p: p, at: at, len: ko.length };
      })
      .filter(function (x) {
        return x.at < 999;
      })
      .sort(function (a, b) {
        return a.at - b.at || a.len - b.len;
      })
      .slice(0, MAX_ROWS)
      .map(function (x) {
        return x.p;
      });
  }
  function chip(id) {
    var p = db() && db().byId[id];
    return (
      '<span class="ar-gr" data-ar-gr="' +
      esc(id) +
      '"><b>' +
      esc(nameOf(id)) +
      '</b>' +
      (p ? '<small>' + esc(infoOf(p)) + '</small>' : '') +
      '<button type="button" data-ar-grx title="떼기" aria-label="' +
      esc(nameOf(id)) +
      ' 떼기">×</button></span>'
    );
  }
  function rowHtml(p) {
    var sp = p.sp || {},
      body = D4EApp.gsub(String(sp['Hit'] || sp['Effect'] || p.fl || '').replace(/\s+/g, ' '));
    return (
      '<button type="button" class="ar-grr" data-ar-gradd="' +
      esc(p.id) +
      '"><b>' +
      esc(nameOf(p.id)) +
      '</b><em>' +
      esc(infoOf(p)) +
      '</em><span>' +
      esc(body.length > 100 ? body.slice(0, 100) + '…' : body) +
      '</span></button>'
    );
  }
  function listHtml(q) {
    if (!db()) return '<p>룰 데이터를 읽는 중이에요. 잠시 뒤에 다시 적어 주세요.</p>';
    if (q.trim().length < 2) return '';
    return search(q).map(rowHtml).join('') || '<p>맞는 파워가 없어요. 한국어 이름이나 영어 원문 이름으로 찾아요.</p>';
  }
  function group(el) {
    return (
      '<div class="ar-fd ar-grant"><label for="arGrQ">룰 DB 의 파워 붙이기 <span class="hint">끼면 그 파워가 시트와 맵툴 단추에 생기고, 빼면 사라져요</span></label><div class="ar-grs">' +
      idsOf(el).map(chip).join('') +
      '</div><input type="text" id="arGrQ" data-ar-grq placeholder="파워 이름으로 찾기 (두 글자부터)" autocomplete="off"><div class="ar-grl"></div></div>'
    );
  }
  function onEvent(ev, box) {
    var t = ev.target,
      host = box.querySelector('.ar-grs'),
      add = t.closest && t.closest('[data-ar-gradd]');
    if (ev.type === 'input' && t.hasAttribute('data-ar-grq')) box.querySelector('.ar-grl').innerHTML = listHtml(t.value);
    else if (ev.type === 'click' && t.hasAttribute('data-ar-grx')) {
      t.parentNode.remove();
      return 'changed';
    } else if (ev.type === 'click' && add) {
      var id = add.getAttribute('data-ar-gradd');
      if (!host.querySelector('[data-ar-gr="' + id + '"]')) host.insertAdjacentHTML('beforeend', chip(id));
      box.querySelector('[data-ar-grq]').value = '';
      box.querySelector('.ar-grl').innerHTML = '';
      return 'changed';
    } else return false;
    return true;
  }
  function read(box, out) {
    var got = [].map.call(box.querySelectorAll('[data-ar-gr]'), function (c) {
      return ['grant', { name: c.getAttribute('data-ar-gr'), type: 'Power' }];
    });
    out.r = (out.r || [])
      .filter(function (x) {
        return !isGrant(x);
      })
      .concat(got);
  }
  window.D4EArmaGrant = { group: group, onEvent: onEvent, read: read, idsOf: idsOf, namesOf: namesOf };
})();
