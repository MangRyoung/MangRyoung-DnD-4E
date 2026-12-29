/* 캠페인 폴더의 「볼 사람」 (12-30 망령 「아마조나 릴리랑 운명의 대투기장 따로 나누고 거기도 권한 따라 안보이게 해」)
 * 맨 위 폴더 하나 = 캠페인 하나. 폴더 문서의 see = [GM 서명 해시 …], '*' 가 들어 있으면 GM 모두. 안의 폴더 · 조우 · 맵 · 몬스터(m.fold)가 모두 따른다.
 * 막는 것은 DB 다(웹툴 저장소 supabase/patch_2026-12-30_4판조우권한.sql — 못 보는 것은 아예 내려오지 않는다). 여기는 고르는 칸과 보여 주는 글만.
 * see 를 안 정한 맨 위 폴더 · 폴더 밖의 조우와 몬스터는 own(만든 사람 · 꺼낸 사람)만 본다. own 은 DB 가 적는다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc,
    ALL = '*';
  function me() {
    return window.D4EApp ? D4EApp.me() : { name: '', hash: '' };
  }
  /* 고를 수 있는 사람: GM 목록 → [[해시, 이름]] */
  function people() {
    var g = D4EHouse.gm();
    return g.hashes.map(function (h, i) {
      return [h, (g.names || [])[i] || '이름 없음'];
    });
  }
  function nameOf(hash) {
    var hit = people().filter(function (p) {
      return p[0] === hash;
    })[0];
    return hit ? hit[1] : 'GM 이 아닌 서명';
  }
  function seeOf(f) {
    return f.see && f.see.length ? f.see : f.own ? [f.own] : [ALL];
  }
  function text(f) {
    var s = seeOf(f);
    return s.indexOf(ALL) >= 0 ? 'GM 모두' : s.map(nameOf).join(', ');
  }
  /* 나 혼자나 고른 사람만 보는 폴더인지 */
  function closed(f) {
    return seeOf(f).indexOf(ALL) < 0;
  }
  function box(value, label, on, fixed) {
    return (
      '<label class="chk"><input type="checkbox" data-fsee="' +
      esc(value) +
      '"' +
      (on ? ' checked' : '') +
      (fixed ? ' disabled' : '') +
      '> ' +
      esc(label) +
      '</label>'
    );
  }
  /* 고르는 칸. 자기 자신은 뺄 수 없다(빼면 그 자리에서 폴더가 사라져 되돌릴 길이 없다) */
  function pickHtml(f) {
    var s = seeOf(f),
      all = !closed(f);
    return (
      '<fieldset class="encsee"><legend>「' +
      esc(f.n) +
      '」 폴더를 볼 사람</legend>' +
      box(ALL, 'GM 모두', all) +
      people()
        .map(function (p) {
          var mine = p[0] === me().hash;
          return box(p[0], p[1] + (mine ? ' (나)' : ''), mine || s.indexOf(p[0]) >= 0, mine);
        })
        .join('') +
      '</fieldset>' +
      setHtml(f)
    );
  }
  /* 12-30 망령 「아르마도 구분해둬」: 폴더의 set = 이 캠페인의 세팅. 그 세팅의 보상 전용 아르마도 같은 사람에게만 보인다(막는 것은 DB 의 d4e_arma_ok) */
  function setHtml(f) {
    var opt = function (id, label) {
      return '<option value="' + esc(id) + '"' + ((f.set || '') === id ? ' selected' : '') + '>' + esc(label) + '</option>';
    };
    return (
      '<label class="encsee-set">보상 전용 아르마도 같은 사람에게만 <select data-fset aria-label="아르마를 같이 가릴 캠페인">' +
      opt('', '잇지 않음') +
      D4EHouse.setIds()
        .map(function (id) {
          return opt(id, D4EHouse.campName(id));
        })
        .join('') +
      '</select></label>'
    );
  }
  /* 고른 것 {see, set} */
  function read(root) {
    var on = Array.prototype.filter
      .call(root.querySelectorAll('[data-fsee]'), function (x) {
        return x.checked;
      })
      .map(function (x) {
        return x.getAttribute('data-fsee');
      });
    return { see: on.indexOf(ALL) >= 0 ? [ALL] : on, set: root.querySelector('[data-fset]').value };
  }
  /* 로그인하지 않으면 DB 가 조우 · 몬스터를 주지 않으므로, 빈 목록 대신 까닭과 로그인 단추를 보여 준다 */
  function askLogin(el) {
    var out = !!window.OM_DC && !OM_DC.token();
    el.hidden = !out;
    if (!out || el.firstChild) return;
    el.innerHTML = '<p class="hint">조우와 만든 몬스터는 로그인해야 보여요. 폴더마다 볼 사람이 정해져 있어요.</p><div></div>';
    OM_DC.strip(el.lastChild, { tab: true });
  }
  window.D4EEncSee = { text: text, closed: closed, pickHtml: pickHtml, read: read, askLogin: askLogin };
})();
