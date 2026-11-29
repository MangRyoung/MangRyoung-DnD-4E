/* 상태변화 DB (2026-11-29 망령: "데이터 쪽에 상태변화 DB를 포켓몬처럼 만들고 그거에 연동", "DB는 GM만")
 * 이름 붙은 걸어 두는 것(마크 류 · 자세 · 형상 · 모드 · 버프)을 한곳에 적어 두고, 자동화 구문 `부여 이름` 이 여기서 기본 지속 · 칸 · 꼬리표를 읽는다.
 * 보관: 공유 DB 의 kind 'statdb' / id 'main' 한 건 { items: [{ id, n, cat, slot, d, fl, text }], at, by }. 고치는 것은 GM 만, 보는 것은 누구나.
 * 코드 안 기본 목록(fx4e.js 의 SDEF)은 같은 이름으로 덮어쓸 수 있고, 지우면 기본값으로 돌아간다. */
(function () {
  'use strict';
  var KIND = 'statdb', ID = 'main', $ = function (id) { return document.getElementById(id); };
  var CATS = [['상태', '', '#7a6a8a'], ['표적', '', '#b0483a'], ['자세', '자세', '#2f6f8f'], ['형상', '형상', '#3f7d4e'], ['모드', '모드', '#8a6d2f'], ['버프', '', '#8a5b9f'], ['기타', '', '#666']];
  var FLAGS = [['', '없음'], ['life', '생명선 — HP 가 1 아래로 내려가지 않음']];
  var items = [], base = {}, editing = '', loaded = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function gm() { try { return !!(window.D4EApp && D4EApp.isGM('statdb')); } catch (e) { return false; } }
  function catOf(n) { return CATS.filter(function (c) { return c[0] === n; })[0] || CATS[CATS.length - 1]; }
  function guessCat(o) { return o.slot === '자세' ? '자세' : o.slot === '형상' ? '형상' : o.slot === '모드' ? '모드' : '상태'; }
  /* 기본 목록 + DB 를 합친 보기용 목록 */
  function all() { var seen = {}, out = items.map(function (x) { seen[x.n] = 1; return Object.assign({ own: 1, over: !!base[x.n] }, x); });
    Object.keys(base).forEach(function (n) { if (!seen[n]) { var b = base[n]; out.push({ id: 'b:' + n, n: n, cat: guessCat(b), slot: b.slot || '', d: b.d || '내다음턴끝', fl: b.fl || '', text: b.desc || '', builtin: 1 }); } });
    return out; }
  function apply() { if (!window.D4EFx) return; var o = {}; Object.keys(base).forEach(function (n) { o[n] = base[n]; });
    items.forEach(function (x) { if (x.n) o[x.n] = { slot: x.slot || '', d: x.d || '내다음턴끝', fl: x.fl || '', desc: x.text || '' }; }); D4EFx.setDefs(o); }
  async function load() { if (!window.D4EShare || !D4EShare.ready()) return; try { var r = await D4EShare.get(ID, KIND); items = (r && r.data && r.data.items) || []; loaded = true; apply(); render(); } catch (e) { loaded = true; render(e.message); } }
  async function save() { var me = (window.D4EApp && D4EApp.me && D4EApp.me()) || {}; await D4EShare.put(ID, { items: items, at: Date.now(), by: me.name || '' }, KIND); apply(); }
  function form(x) { var durs = (window.D4EFx && D4EFx.durs) || ['내다음턴끝'];
    return '<div class="hxform sdform" data-sid="' + esc(x.id || '') + '"><div class="hx-r"><input type="text" data-sd="n" placeholder="이름 (구문에서 부르는 말)" value="' + esc(x.n || '') + '"' + (x.builtin || x.over ? ' readonly title="기본 목록의 이름은 바꿀 수 없어요"' : '') + '></div>' +
      '<div class="hx-r kwbox">' + CATS.map(function (c) { return '<button type="button" class="opt' + ((x.cat || '상태') === c[0] ? ' on' : '') + '" data-sdcat="' + c[0] + '">' + c[0] + '</button>'; }).join('') + '</div>' +
      '<div class="hx-r"><label class="sdl">한 번에 하나 칸<input type="text" data-sd="slot" placeholder="없으면 비워요 (예: 자세)" value="' + esc(x.slot || '') + '"></label><label class="sdl">기본 지속<select data-sd="d">' + durs.map(function (d) { return '<option' + (d === (x.d || '내다음턴끝') ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="hx-r"><label class="sdl" style="flex:1">엔진 꼬리표<select data-sd="fl">' + FLAGS.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === (x.fl || '') ? ' selected' : '') + '>' + esc(f[1]) + '</option>'; }).join('') + '</select></label></div>' +
      '<textarea data-sd="text" placeholder="설명 (무엇을 하는 상태인지)">' + esc(x.text || '') + '</textarea>' +
      '<div class="hx-r"><button class="mini" data-sdsave="1">저장</button>' + (x.own ? '<button class="mini ghost" data-sddel="' + esc(x.id) + '">' + (x.over ? '기본값으로 되돌리기' : '지우기') + '</button>' : '') + '<button class="mini ghost" data-sdcancel="1">그만두기</button></div></div>'; }
  function render(err) { var box = $('statBody'); if (!box) return; var g = gm(), L = all(), html = '';
    if (err) html += '<p class="hint">상태변화 DB 를 읽지 못했어요 (' + esc(err) + '). 기본 목록만 보여요.</p>';
    html += '<p class="hint">자동화 구문에서 <code>부여 이름 자신</code> 처럼 부르면, 여기 적힌 기본 지속 · 칸 · 꼬리표가 따라가요. 같은 「칸」 의 상태는 새것이 옛것을 밀어내요(자세 · 형상 · 모드).' + (g ? '' : ' 고치는 것은 GM 만 할 수 있어요.') + '</p>';
    if (editing === 'new') html += form({ cat: '상태' });
    CATS.forEach(function (c) { var li = L.filter(function (x) { return (x.cat || '상태') === c[0]; }); if (!li.length) return;
      html += '<div class="hbcat" style="color:' + c[2] + '">' + c[0] + ' <span class="hint">' + li.length + '</span></div><div class="hbgrid">' + li.map(function (x) {
        if (editing && editing === x.id) return '<div style="grid-column:1/-1">' + form(x) + '</div>';
        return '<div class="hbt sdt' + (g ? '' : ' ro') + '" style="border-left-color:' + c[2] + '"' + (g ? ' data-sdedit="' + esc(x.id) + '"' : '') + '><div class="hbt-h"><b>' + esc(x.n) + '</b>' + (x.builtin ? '<span class="badge">기본</span>' : x.over ? '<span class="badge hbb">기본 · 고침</span>' : '') + '</div><small>' + esc(x.text || '') + '</small><div class="sdm">' +
          '<span>지속 ' + esc(x.d || '내다음턴끝') + '</span>' + (x.slot ? '<span>칸 ' + esc(x.slot) + '</span>' : '') + (x.fl ? '<span class="sdf">' + esc((FLAGS.filter(function (f) { return f[0] === x.fl; })[0] || ['', x.fl])[1].split(' — ')[0]) + '</span>' : '') + '</div><code class="sdc">부여 ' + esc(x.n) + ' 자신</code></div>'; }).join('') + '</div>'; });
    var sts = (window.D4EFx && D4EFx.states) || []; if (sts.length) html += '<div class="hbcat" style="color:#888">기본 상태 이상 <span class="hint">맵툴 상태 그림이 있는 것 · 구문은 <code>상태 이름</code> · 여기서는 고치지 않아요</span></div><div class="sdst">' + sts.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('') + '</div>';
    if (g && editing !== 'new') html += '<div class="hb-bar"><button class="mini" data-sdadd="1">+ 상태 추가</button></div>';
    box.innerHTML = html; }
  function wire() { var box = $('statBody'); if (!box) return;
    box.onclick = async function (ev) { var t = ev.target.closest('[data-sdadd],[data-sdedit],[data-sdsave],[data-sddel],[data-sdcancel],[data-sdcat]'); if (!t) return; ev.preventDefault();
      if (t.hasAttribute('data-sdcat')) { var fm = t.closest('.sdform'), c = catOf(t.getAttribute('data-sdcat')); fm.querySelectorAll('[data-sdcat]').forEach(function (b) { b.classList.toggle('on', b === t); }); var si = fm.querySelector('[data-sd=slot]'); if (c[1] || CATS.some(function (k) { return k[1] && k[1] === si.value; })) si.value = c[1]; return; }
      if (!gm()) return;
      if (t.hasAttribute('data-sdadd')) { editing = 'new'; render(); var ni = box.querySelector('.sdform [data-sd=n]'); if (ni) ni.focus(); return; }
      if (t.hasAttribute('data-sdedit')) { editing = t.getAttribute('data-sdedit'); render(); return; }
      if (t.hasAttribute('data-sdcancel')) { editing = ''; render(); return; }
      try {
        if (t.hasAttribute('data-sddel')) { var did = t.getAttribute('data-sddel'); if (!confirm('이 상태를 지울까요? (기본 목록에 있던 것은 기본값으로 돌아가요)')) return; items = items.filter(function (x) { return x.id !== did; }); }
        else { var f = t.closest('.sdform'), q = function (k) { return f.querySelector('[data-sd=' + k + ']').value.trim(); }, n = q('n'); if (!n) { alert('이름을 적어 주세요'); return; } if (/\s(자신|대상|나)$|^칸[:：]/.test(' ' + n) || /[,|]/.test(n)) { alert('이름 끝에 「자신 · 대상」 이나 쉼표는 쓸 수 없어요(구문이 헷갈려요)'); return; }
          var sid = f.getAttribute('data-sid'), ex = items.filter(function (x) { return x.id === sid; })[0]; if (!ex && items.some(function (x) { return x.n === n; })) { alert('같은 이름이 이미 있어요'); return; }
          if (!ex) { ex = { id: 's' + Date.now().toString(36) }; items.push(ex); }
          ex.n = n; ex.cat = (f.querySelector('[data-sdcat].on') || { getAttribute: function () { return '상태'; } }).getAttribute('data-sdcat'); ex.slot = q('slot'); ex.d = q('d'); ex.fl = q('fl'); ex.text = f.querySelector('[data-sd=text]').value.trim(); }
        editing = ''; await save(); render(); if (window.D4EApp && D4EApp.status) D4EApp.status('상태변화 DB 를 저장했어요');
      } catch (e) { alert('저장하지 못했어요: ' + e.message); } };
  }
  function start() { if (window.D4EFx) { var d = D4EFx.defs(); Object.keys(d).forEach(function (n) { base[n] = Object.assign({}, d[n]); }); } wire(); render(); load();
    document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-tab=data]'); if (b) setTimeout(function () { render(); if (!loaded) load(); }, 50); }); }
  window.D4EStat = { all: all, reload: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
