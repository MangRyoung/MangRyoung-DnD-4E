/* 상태변화 (2026-11-29 망령)
 * ① 상태변화 DB — 데이터 탭. **룰 기본 상태 이상**(감속 · 기절 …)의 설명을 모아 둔 곳. 고치는 것은 GM 만.
 *    보관: 공유 DB kind 'statdb' / id 'main' { desc: { 이름: 글 }, items: [{ id, n, text, slot, d }](GM 이 덧붙인 룰 상태), at, by }.
 * ② 개인 상태 — 캐릭터 시트에 붙는 그 캐릭터만의 상태(생명선 · 강타 · 모드 …). 시트 주인이 고친다(GM 아니어도). 보관: 시트의 st 칸.
 *    자동화 구문 `부여 이름` 이 개인 상태 → 룰에 덧붙인 상태 순으로 찾아 기본 지속 · 칸 · 엔진 동작을 읽는다. */
(function () {
  'use strict';
  var KIND = 'statdb',
    ID = 'main',
    $ = function (id) {
      return document.getElementById(id);
    };
  /* 룰 기본 상태: [이름, 설명, 맵툴이 지금 자동으로 해 주는 것] */
  var RULES = [
    ['실명', '전투 우위를 내준다. 대상을 볼 수 없어 상대는 완전 은폐를 얻는다. 지각 판정 -10. 측면을 잡을 수 없다.', '전투 우위'],
    [
      '멍함',
      '전투 우위를 내준다. 자기 턴에 기본 · 이동 · 간략 행동 중 하나만 할 수 있다(자유 행동은 가능). 즉시 · 기회 행동을 할 수 없다. 측면을 잡을 수 없다.',
      '전투 우위'
    ],
    ['실청', '들을 수 없다. 지각 판정 -10.', ''],
    ['지배됨', '멍함과 같다. 지배한 쪽이 이 생물의 행동 하나를 고른다(상시 파워만 쓰게 할 수 있다).', '전투 우위'],
    ['붙잡힘', '고정된다. 붙잡은 쪽이 놓거나, 탈출하거나, 붙잡은 쪽과 떨어지면 끝난다.', ''],
    ['고정', '자기 칸에서 걸어 나갈 수 없다. 순간이동과 강제 이동은 된다.', ''],
    ['마크', '마크를 건 생물을 대상에 넣지 않은 공격은 명중 -2. 새 마크가 걸리면 옛 마크는 사라진다.', '건 사람을 뺀 공격에 명중 -2'],
    ['석화', '행동할 수 없다. 모든 피해에 저항 20. 주변을 알아차리지 못한다.', ''],
    [
      '넘어짐',
      '근접 공격에 전투 우위를 내준다. 인접하지 않은 적의 원거리 공격에는 모든 방어 +2. 자신의 공격 굴림 -2. 일어나는 데 이동 행동.',
      '전투 우위 · 공격 -2'
    ],
    ['구속', '전투 우위를 내준다. 고정되며 강제 이동도 되지 않는다. 공격 굴림 -2.', '전투 우위 · 공격 -2'],
    ['감속', '속도가 2가 된다(이미 더 느리면 그대로). 순간이동 · 강제 이동에는 영향이 없다.', ''],
    ['기절', '전투 우위를 내준다. 행동할 수 없다. 측면을 잡을 수 없다.', '전투 우위'],
    ['기습당함', '전투 우위를 내준다. 행동할 수 없다(자유 행동 포함). 측면을 잡을 수 없다.', '전투 우위'],
    ['무의식', '무력하다. 쓰러져 넘어짐 상태가 된다. 모든 방어 -5. 행동할 수 없다. 측면을 잡을 수 없다.', '전투 우위 · 명중 +5'],
    ['약화', '공격으로 주는 피해가 절반이 된다(지속 피해는 그대로).', ''],
    ['전투불리', '전투 우위를 내준다.', '전투 우위'],
    [
      '투명',
      '보통 시야로는 볼 수 없다. 볼 수 없는 적에게 전투 우위를 얻고, 그 적의 기회 공격을 받지 않는다. 볼 수 없는 적의 근접 · 원거리 공격에는 완전 은폐(명중 -5).',
      '아이콘만 (수치는 직접)'
    ]
  ];
  /* 12-19 망령 「상태 변화는 아이콘도 추가」: 대투기장 맵툴 캠페인의 토큰 상태 그림을 64px 로 옮겨 둔 것(img/cond/) — 맵툴에서 보던 그 그림 */
  var ICON = {
    '실명': 'blinded',
    '멍함': 'dazed',
    '실청': 'deafened',
    '지배됨': 'dominated',
    '붙잡힘': 'grabbed',
    '고정': 'immobilized',
    '마크': 'marked',
    '석화': 'petrified',
    '넘어짐': 'prone',
    '구속': 'restrained',
    '감속': 'slowed',
    '기절': 'stunned',
    '기습당함': 'surprised',
    '무의식': 'unconscious',
    '약화': 'weakened',
    '전투불리': 'ca',
    '투명': 'invisible'
  };
  function iconOf(name) {
    return ICON[name]
      ? '<img class="sdi" src="img/cond/' + ICON[name] + '.webp" alt="">'
      : '<span class="sdi none">' + esc(String(name || '?').charAt(0)) + '</span>';
  }
  /* 개인 상태가 고를 수 있는 엔진 동작 */
  var FLAGS = [
    ['', '없음 (이름만 걸림)'],
    ['life', '생명선 — 피해로 HP 가 1 아래로 내려가지 않음'],
    ['smash', '강타 — 내 다음 명중 대상이 기절(내성 · 정예 · 단독은 내 다음 턴 끝까지) + 추가 피해 식, 쓰면 풀림'],
    ['hammer', '망치질 — 건 사람이 이 대상을 근접 공격하면 풀리고 그 턴 명중 +1 · 피해 +5'],
    ['sure', '필중 — 내 「맹세 표적」 에게는 반드시 명중'],
    ['oath', '맹세 표적 — 건 사람의 근접 공격은 두 번 굴려 높은 쪽, 「필중」 도 통함'],
    ['quarry', '사냥감 — 건 사람이 맞히면 라운드에 한 번 추가 피해(아래 식)'],
    ['curse', '저주 — 건 사람이 맞히면 라운드에 한 번 추가 피해(아래 식)']
  ];
  var SLOTS = ['', '자세', '형상', '모드'];
  var desc = {},
    items = [],
    editing = '',
    loaded = false;
  var esc = D4EUtil.esc;
  function gm() {
    try {
      return !!(window.D4EApp && D4EApp.isGM('statdb'));
    } catch (e) {
      return false;
    }
  }
  function durs() {
    return (window.D4EFx && D4EFx.durs) || ['내다음턴끝'];
  }
  function flagName(f) {
    return (FLAGS.filter(function (x) {
      return x[0] === f;
    })[0] || ['', f])[1].split(' — ')[0];
  }
  function apply() {
    if (!window.D4EFx) return;
    var o = {};
    items.forEach(function (x) {
      if (x.n) o[x.n] = { slot: x.slot || '', d: x.d || '내다음턴끝', fl: '' };
    });
    D4EFx.setDefs(o);
  }
  async function load() {
    if (!window.D4EShare || !D4EShare.ready()) {
      loaded = true;
      render();
      return;
    }
    try {
      var r = await D4EShare.get(ID, KIND),
        d = (r && r.data) || {};
      desc = d.desc || {};
      items = d.items || [];
      loaded = true;
      apply();
      render();
    } catch (e) {
      loaded = true;
      render(e.message);
    }
  }
  async function save() {
    var me = (window.D4EApp && D4EApp.me && D4EApp.me()) || {};
    await D4EShare.put(ID, { desc: desc, items: items, at: Date.now(), by: me.name || '' }, KIND);
    apply();
  }

  /* ---------- ① 룰 상태 DB ---------- */
  function ruleForm(x) {
    return (
      '<div class="hxform sdform" data-sid="' +
      esc(x.id) +
      '"><div class="hx-r"><input type="text" data-sd="n" placeholder="상태 이름" value="' +
      esc(x.n || '') +
      '"' +
      (x.rule ? ' readonly title="기본 상태의 이름은 바꿀 수 없어요"' : '') +
      '></div>' +
      (x.rule
        ? ''
        : '<div class="hx-r"><label class="sdl">한 번에 하나 칸<select data-sd="slot">' +
          SLOTS.map(function (s) {
            return '<option value="' + s + '"' + (s === (x.slot || '') ? ' selected' : '') + '>' + (s || '없음') + '</option>';
          }).join('') +
          '</select></label><label class="sdl">기본 지속<select data-sd="d">' +
          durs()
            .map(function (d) {
              return '<option' + (d === (x.d || '내다음턴끝') ? ' selected' : '') + '>' + esc(d) + '</option>';
            })
            .join('') +
          '</select></label></div>') +
      '<textarea data-sd="text" placeholder="설명 (룰에서 이 상태가 하는 일)">' +
      esc(x.text || '') +
      '</textarea>' +
      '<div class="hx-r"><button class="mini" data-sdsave="1">저장</button>' +
      (x.rule
        ? desc[x.n] != null
          ? '<button class="mini ghost" data-sddel="' + esc(x.id) + '">기본 설명으로 되돌리기</button>'
          : ''
        : x.id
          ? '<button class="mini ghost" data-sddel="' + esc(x.id) + '">지우기</button>'
          : '') +
      '<button class="mini ghost" data-sdcancel="1">그만두기</button></div></div>'
    );
  }
  function ruleList() {
    return RULES.map(function (r) {
      return { id: 'r:' + r[0], n: r[0], text: desc[r[0]] != null ? desc[r[0]] : r[1], auto: r[2], rule: 1, over: desc[r[0]] != null };
    });
  }
  function render(err) {
    var box = $('statBody');
    if (!box) return;
    var g = gm(),
      html = '';
    if (err) html += '<p class="hint">상태변화 DB 를 읽지 못했어요 (' + esc(err) + '). 기본 설명만 보여요.</p>';
    html +=
      '<p class="hint">룰의 기본 상태 이상이에요. 자동화 구문에서는 <code>상태 감속 내성</code> 처럼 불러요. 「맵툴」 줄은 맵툴 캠페인이 지금 저절로 해 주는 것이에요.' +
      (g ? ' 카드를 누르면 설명을 고칠 수 있어요.' : ' 고치는 것은 GM 만 할 수 있어요.') +
      ' 캐릭터만의 상태(생명선 · 모드 같은 것)는 각자 시트의 「개인 상태」 칸에 적어요.</p><div class="hbgrid">';
    ruleList().forEach(function (x) {
      if (editing === x.id) {
        html += '<div style="grid-column:1/-1">' + ruleForm(x) + '</div>';
        return;
      }
      html +=
        '<div class="hbt sdt' +
        (g ? '' : ' ro') +
        '" style="border-left-color:#7a6a8a"' +
        (g ? ' data-sdedit="' + esc(x.id) + '"' : '') +
        '><div class="hbt-h">' +
        iconOf(x.n) +
        '<b>' +
        esc(x.n) +
        '</b>' +
        (x.over ? '<span class="badge hbb">고침</span>' : '') +
        '</div><small>' +
        esc(x.text) +
        '</small>' +
        (x.auto ? '<div class="sdm"><span class="sda">맵툴: ' + esc(x.auto) + '</span></div>' : '') +
        '</div>';
    });
    html += '</div>';
    if (items.length || g)
      html +=
        '<div class="hbcat" style="color:#8a5b9f">덧붙인 상태 <span class="hint">팀 룰로 추가한 것 · 구문은 <code>부여 이름</code></span></div>';
    if (editing === 'new') html += ruleForm({ id: '' });
    if (items.length)
      html +=
        '<div class="hbgrid">' +
        items
          .map(function (x) {
            if (editing === x.id) return '<div style="grid-column:1/-1">' + ruleForm(x) + '</div>';
            return (
              '<div class="hbt sdt' +
              (g ? '' : ' ro') +
              '"' +
              (g ? ' data-sdedit="' + esc(x.id) + '"' : '') +
              '><div class="hbt-h">' +
              iconOf(x.n) +
              '<b>' +
              esc(x.n) +
              '</b></div><small>' +
              esc(x.text || '') +
              '</small><div class="sdm"><span>지속 ' +
              esc(x.d || '내다음턴끝') +
              '</span>' +
              (x.slot ? '<span>칸 ' + esc(x.slot) + '</span>' : '') +
              '</div><code class="sdc">부여 ' +
              esc(x.n) +
              '</code></div>'
            );
          })
          .join('') +
        '</div>';
    if (g && editing !== 'new') html += '<div class="hb-bar"><button class="mini" data-sdadd="1">+ 상태 추가</button></div>';
    box.innerHTML = html;
  }
  function wire() {
    var box = $('statBody');
    if (!box) return;
    box.onclick = async function (ev) {
      var t = ev.target.closest('[data-sdadd],[data-sdedit],[data-sdsave],[data-sddel],[data-sdcancel]');
      if (!t || !gm()) return;
      ev.preventDefault();
      if (t.hasAttribute('data-sdadd')) {
        editing = 'new';
        render();
        var ni = box.querySelector('.sdform [data-sd=n]');
        if (ni) ni.focus();
        return;
      }
      if (t.hasAttribute('data-sdedit')) {
        editing = t.getAttribute('data-sdedit');
        render();
        return;
      }
      if (t.hasAttribute('data-sdcancel')) {
        editing = '';
        render();
        return;
      }
      try {
        var f = t.closest('.sdform'),
          sid = f.getAttribute('data-sid'),
          isRule = /^r:/.test(sid);
        if (t.hasAttribute('data-sddel')) {
          if (isRule) delete desc[sid.slice(2)];
          else {
            if (!confirm('이 상태를 지울까요?')) return;
            items = items.filter(function (x) {
              return x.id !== sid;
            });
          }
        } else {
          var q = function (k) {
              var e = f.querySelector('[data-sd=' + k + ']');
              return e ? e.value.trim() : '';
            },
            n = q('n'),
            tx = q('text');
          if (isRule) {
            var def = RULES.filter(function (r) {
              return r[0] === sid.slice(2);
            })[0];
            if (def && tx === def[1]) delete desc[def[0]];
            else desc[sid.slice(2)] = tx;
          } else {
            var bad = nameBad(
              n,
              items.filter(function (x) {
                return x.id !== sid;
              })
            );
            if (bad) {
              alert(bad);
              return;
            }
            var ex = items.filter(function (x) {
              return x.id === sid;
            })[0];
            if (!ex) {
              ex = { id: 's' + Date.now().toString(36) };
              items.push(ex);
            }
            ex.n = n;
            ex.slot = q('slot');
            ex.d = q('d');
            ex.text = tx;
          }
        }
        editing = '';
        await save();
        render();
        if (window.D4EApp && D4EApp.status) D4EApp.status('상태변화 DB 를 저장했어요');
      } catch (e) {
        alert('저장하지 못했어요: ' + e.message);
      }
    };
  }
  function nameBad(n, others) {
    if (!n) return '이름을 적어 주세요';
    if (/\s(자신|대상|나)$/.test(' ' + n) || /^칸[:：]/.test(n) || /[,|]/.test(n))
      return '이름 끝에 「자신 · 대상」 이나 쉼표는 쓸 수 없어요(구문이 헷갈려요)';
    if (durs().indexOf(n.split(/\s+/).pop()) >= 0) return '이름이 지속 낱말(' + n.split(/\s+/).pop() + ')로 끝나면 구문이 헷갈려요';
    if (
      RULES.some(function (r) {
        return r[0] === n;
      })
    )
      return '룰 기본 상태와 같은 이름이에요';
    if (
      (others || []).some(function (x) {
        return x.n === n;
      })
    )
      return '같은 이름이 이미 있어요';
    return '';
  }

  /* ---------- ② 개인 상태 (시트에 붙는 것) — app.js 가 불러 쓴다 ---------- */
  function pForm(x) {
    x = x || { id: '' };
    return (
      '<div class="hxform pstform" data-pid="' +
      esc(x.id || '') +
      '"><div class="hx-r"><input type="text" data-ps="n" placeholder="상태 이름 (예: 생명선)" value="' +
      esc(x.n || '') +
      '"></div>' +
      '<div class="hx-r"><label class="sdl">한 번에 하나 칸<select data-ps="slot">' +
      SLOTS.concat(x.slot && SLOTS.indexOf(x.slot) < 0 ? [x.slot] : [])
        .map(function (s) {
          return '<option value="' + esc(s) + '"' + (s === (x.slot || '') ? ' selected' : '') + '>' + (s || '없음') + '</option>';
        })
        .join('') +
      '</select></label><label class="sdl">기본 지속<select data-ps="d">' +
      durs()
        .map(function (d) {
          return '<option' + (d === (x.d || '내다음턴끝') ? ' selected' : '') + '>' + esc(d) + '</option>';
        })
        .join('') +
      '</select></label></div>' +
      '<div class="hx-r"><label class="sdl" style="flex:1">맵툴에서 하는 일<select data-ps="fl">' +
      FLAGS.map(function (f) {
        return '<option value="' + f[0] + '"' + (f[0] === (x.fl || '') ? ' selected' : '') + '>' + esc(f[1]) + '</option>';
      }).join('') +
      '</select></label></div>' +
      '<div class="hx-r"><label class="sdl" style="flex:1">추가 피해 식 <span class="hint">사냥감 · 저주 · 강타에 쓰여요 · 예: 1d6, W = 무기 주사위(11레벨부터 2[W])</span><input type="text" data-ps="x" spellcheck="false" placeholder="1d6" value="' +
      esc(x.x || '') +
      '"></label></div>' +
      '<textarea data-ps="text" placeholder="설명">' +
      esc(x.text || '') +
      '</textarea>' +
      '<div class="hx-r"><button class="mini" data-pstsave="1">저장</button>' +
      (x.id ? '<button class="mini ghost" data-pstdel="' + esc(x.id) + '">지우기</button>' : '') +
      '<button class="mini ghost" data-pstcancel="1">그만두기</button></div></div>'
    );
  }
  function pHtml(list, mine, ed) {
    list = list || [];
    var h = list.length
      ? '<div class="hbgrid">' +
        list
          .map(function (x) {
            if (mine && ed === x.id) return '<div style="grid-column:1/-1">' + pForm(x) + '</div>';
            return (
              '<div class="hbt sdt pst' +
              (mine ? '' : ' ro') +
              '"' +
              (mine ? ' data-pstedit="' + esc(x.id) + '" title="눌러서 고치기"' : '') +
              '><div class="hbt-h"><b>' +
              esc(x.n) +
              '</b></div><small>' +
              esc(x.text || '') +
              '</small><div class="sdm"><span>지속 ' +
              esc(x.d || '내다음턴끝') +
              '</span>' +
              (x.slot ? '<span>칸 ' + esc(x.slot) + '</span>' : '') +
              (x.fl
                ? '<span class="sdf">' + esc(flagName(x.fl)) + (/^(quarry|curse|smash)$/.test(x.fl) && x.x ? ' +' + esc(x.x) : '') + '</span>'
                : '') +
              '</div><code class="sdc">부여 ' +
              esc(x.n) +
              (/^(oath|quarry|curse|hammer)$/.test(x.fl || '') ? '' : ' 자신') +
              '</code></div>'
            );
          })
          .join('') +
        '</div>'
      : mine && ed !== 'new'
        ? '<p class="hint">이 캐릭터만의 상태를 적어 두면 자동화 구문에서 <code>부여 이름</code> 으로 걸 수 있어요.</p>'
        : '';
    return h + (mine ? (ed === 'new' ? pForm() : '<div class="hb-bar"><button class="mini" data-pstadd="1">+ 개인 상태</button></div>') : '');
  }
  function pRead(f, list) {
    var q = function (k) {
        return f.querySelector('[data-ps=' + k + ']').value.trim();
      },
      id = f.getAttribute('data-pid'),
      n = q('n'),
      bad = nameBad(
        n,
        (list || []).filter(function (x) {
          return x.id !== id;
        })
      );
    if (bad) return { err: bad };
    var xv = q('x');
    if (xv && xv !== 'W' && !/^[0-9dD+*() -]+$/.test(xv))
      return { err: '추가 피해 식은 1d6 · 2d6+1 같은 꼴, 또는 W(무기 주사위 · 11레벨부터 2[W]) 로 적어 주세요' };
    return {
      id: id || 'ps' + Date.now().toString(36),
      n: n,
      slot: q('slot'),
      d: q('d'),
      fl: q('fl'),
      x: xv,
      text: f.querySelector('[data-ps=text]').value.trim()
    };
  }

  function start() {
    wire();
    render();
    load();
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-tab=data]');
      if (b)
        setTimeout(function () {
          render();
          if (!loaded) load();
        }, 50);
    });
  }
  window.D4EStat = {
    reload: load,
    pHtml: pHtml,
    pRead: pRead,
    flags: FLAGS,
    rules: function () {
      return ruleList();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else setTimeout(start, 0);
})();
