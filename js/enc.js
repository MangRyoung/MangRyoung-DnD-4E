/* 조우 판 (GM용): 맵 그림을 올리고 격자를 맞춘 뒤 몬스터를 올려 조우를 짠다. XP 합계와 난이도를 보여 주고, 올린 몬스터를 맵툴 토큰 묶음으로 받는다.
 * 조우는 공유 DB(kind = dnd4e_enc)에, 맵 그림은 따로(kind = dnd4e_encmap) 둔다 — 목록을 읽을 때 그림까지 내려받지 않게.
 * 조우에는 몬스터 수치의 사본이 들어간다(자료집이 바뀌거나 없어도 조우는 그대로). */
(function () {
  'use strict';
  var KIND = 'dnd4e_enc',
    MAPKIND = 'dnd4e_encmap';
  var $ = D4EUtil.$,
    esc = D4EUtil.esc,
    FOLD = window.D4EEncFold; /* 폴더(js/enc_fold.js) */
  var M = function () {
    return window.D4EMon;
  };
  var TPLKIND = 'dnd4e_enctpl',
    myTpl = [],
    tplForm = null; /* 내 틀: 팀 공유 DB 에 둔다 */
  var list = [],
    enc = null,
    mapUrl = '',
    mapDirty = false,
    selTok = -1,
    zoom = 1,
    loaded = false,
    view = localStorage.getItem('d4e_monview') || 'list',
    pickQ = '',
    pickLo = '',
    pickHi = '',
    pickRole = '',
    pickAuto = true,
    wide = false,
    monEdit = false,
    dirty = false,
    wantNew = null;
  function blank() {
    return {
      id: '',
      name: '새 조우',
      plv: 10,
      pn: 4,
      cell: 50,
      ox: 0,
      oy: 0,
      w: 1000,
      h: 700,
      mons: [],
      toks: [],
      note: '',
      hasMap: false,
      fold: FOLD.cur()
    };
  }
  /* 맵툴 크기 단계(2026-11-24): T 초소형 · S 소형 은 1칸이지만 맵툴 발자국이 다르다. t.f 에 적는다 */
  var SIZES = [
    ['T', '초소형', 1],
    ['S', '소형', 1],
    ['M', '중형', 1],
    ['L', '대형', 2],
    ['H', '초대형', 3],
    ['G', '거대형', 4]
  ];
  function footOf(m) {
    var t = String((m && m.type) || '');
    return /Tiny|초소형/i.test(t) ? 'T' : /Small|(^|[^초])소형/i.test(t) ? 'S' : '';
  }
  function sizeKey(t) {
    return t.f || { 1: 'M', 2: 'L', 3: 'H', 4: 'G' }[t.s || 1] || 'M';
  }
  function sizeOf(m) {
    var t = String((m && m.type) || '');
    return /Gargantuan|거대형/i.test(t) ? 4 : /Huge|초대형/i.test(t) ? 3 : /Large|대형/i.test(t) ? 2 : 1;
  }
  function xpOf(m) {
    return +String(m.xp || '').replace(/[^\d]/g, '') || 0;
  }
  /* 판 위의 물체(수문 · 우리 · 등불 …): 장애형이고 XP 가 0 인 것. 몬스터 수에 세지 않는다 */
  function isProp(m) {
    return !!m && m.role === 'Obstacle' && !xpOf(m);
  }
  function foeCount(e) {
    return (e.toks || []).filter(function (t) {
      return !isProp(e.mons[t.m]);
    }).length;
  }
  /* 조우 XP 합계 · 조우 레벨(일행 인원으로 나눈 몫이 표준 몬스터 XP 의 어느 레벨에 닿는지) · 난이도 */
  function budget() {
    return budgetOf(enc);
  }
  function budgetOf(enc) {
    var XP = M().XP,
      tot = enc.toks.reduce(function (a, t) {
        return a + xpOf(enc.mons[t.m] || {});
      }, 0),
      n = Math.max(1, +enc.pn || 4),
      per = tot / n,
      lv = 0;
    for (var i = 1; i <= 30; i++) if (XP[i] <= per) lv = i;
    var d = lv - (+enc.plv || 1),
      lab = !tot ? '' : d <= -2 ? '쉬움' : d <= 1 ? '보통' : d <= 3 ? '어려움' : '매우 위험';
    return { tot: tot, lv: lv, diff: d, lab: lab, target: (XP[Math.min(30, Math.max(1, +enc.plv || 1))] || 0) * n };
  }
  /* 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」: 노트가 조우 본문을 받지 않고 카드를 그리는 요약
     {xp, lv 조우 레벨, lab 난이도, n 마리, ms: [{n 이름, c 수, lv, k 역할 열쇠, r 등급 · 역할 이름, prop 판 위의 물체}]} */
  function sumOf(e) {
    var b = budgetOf(e),
      count = {};
    (e.toks || []).forEach(function (t) {
      count[t.m] = (count[t.m] || 0) + 1;
    });
    var ms = (e.mons || [])
      .map(function (m, i) {
        return { n: m.n || '', c: count[i] || 0, lv: +m.lv || 0, k: m.role || '', r: M().tierRole(m).join(''), prop: isProp(m) };
      })
      .filter(function (x) {
        return x.c;
      });
    return { xp: b.tot, lv: b.lv, lab: b.lab, n: foeCount(e), ms: ms };
  }
  function label(i) {
    var t = enc.toks[i],
      m = enc.mons[t.m] || {},
      same = enc.toks.filter(function (x) {
        return x.m === t.m;
      });
    return same.length > 1 ? m.n + ' ' + (same.indexOf(t) + 1) : m.n;
  }
  function pickDefault() {
    var l = +enc.plv || 1;
    pickLo = String(Math.max(1, l - 2));
    pickHi = String(l + 4);
    pickAuto = true;
  }
  function bw() {
    return Math.max(50, Math.round((enc.w || 1000) * (+enc.ms || 1)));
  }
  function bh() {
    return Math.max(50, Math.round((enc.h || 700) * (+enc.ms || 1)));
  }
  function gridN() {
    var c = Math.max(8, +enc.cell || 50);
    return { x: Math.max(1, Math.floor((bw() - (enc.ox || 0)) / c)), y: Math.max(1, Math.floor((bh() - (enc.oy || 0)) / c)) };
  }
  function showN() {
    var g = gridN(),
      a = $('encCols'),
      b = $('encNv'),
      m = $('encMs');
    if (a && document.activeElement !== a) a.value = g.x;
    if (b) b.textContent = '× 세로 ' + g.y + '칸';
    if (m && document.activeElement !== m) m.value = Math.round((+enc.ms || 1) * 100);
  }
  function setMs(v) {
    var old = +enc.ms || 1;
    v = Math.max(0.1, Math.min(4, Math.ceil(v * 10000) / 10000));
    if (Math.abs(v - old) < 0.00005) {
      showN();
      return;
    }
    var k = v / old;
    enc.ms = v;
    enc.ox = Math.round((enc.ox || 0) * k);
    enc.oy = Math.round((enc.oy || 0) * k);
    var g = gridN(),
      occ = {},
      free = function (x, y, z) {
        for (var a = 0; a < z; a++) for (var b = 0; b < z; b++) if (occ[x + a + ',' + (y + b)]) return false;
        return true;
      };
    /* 같은 비율로 옮기되, 겹치면 가장 가까운 빈칸으로 */ enc.toks.forEach(function (t) {
      var z = t.s || 1,
        mx = Math.max(0, g.x - z),
        my = Math.max(0, g.y - z),
        tx = Math.max(0, Math.min(mx, Math.round(t.x * k))),
        ty = Math.max(0, Math.min(my, Math.round(t.y * k))),
        best = null;
      for (var r = 0; r <= 30 && !best; r++)
        for (var dy = -r; dy <= r && !best; dy++)
          for (var dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            var x = tx + dx,
              y = ty + dy;
            if (x < 0 || y < 0 || x > mx || y > my || !free(x, y, z)) continue;
            best = [x, y];
            break;
          }
      if (best) {
        tx = best[0];
        ty = best[1];
      }
      t.x = tx;
      t.y = ty;
      for (var a = 0; a < z; a++) for (var b = 0; b < z; b++) occ[tx + a + ',' + (ty + b)] = 1;
    });
    var a = $('encOx'),
      b = $('encOy');
    if (a) a.value = enc.ox;
    if (b) b.value = enc.oy;
    touch();
    drawBoard();
    showN();
    fit(false);
  }
  /* ---------- 조우 틀 (DMG 4장 「조우 틀」): n = 일행 레벨. 칸 = [마리, 역할들, 레벨 차, 이름] ---------- */
  var FRONT = ['Brute', 'Soldier'],
    REAR = ['Artillery', 'Controller'],
    CMD = ['Controller', 'Soldier'];
  var TPLS = [
    {
      k: 'bc',
      n: '전장 제어',
      d: '제어 하나가 적의 움직임을 묶고, 척후 여럿이 그 틈을 휘젓는다. 지형이 제어를 대신해도 된다.',
      v: [
        [
          '쉬움',
          [
            [1, ['Controller'], -2],
            [6, ['Skirmisher'], -4]
          ]
        ],
        [
          '보통',
          [
            [1, ['Controller'], 1],
            [6, ['Skirmisher'], -2]
          ]
        ],
        [
          '어려움',
          [
            [1, ['Controller'], 5],
            [5, ['Skirmisher'], 1]
          ]
        ]
      ]
    },
    {
      k: 'ct',
      n: '지휘관과 병사',
      d: '지휘관(제어 · 병사, 잠복 · 척후도 가능) 하나가 근접 병사들(맹수 · 병사)을 이끈다. 어려우면 포격이 뒤를 받친다.',
      v: [
        [
          '쉬움',
          [
            [1, CMD, 0, '지휘관'],
            [4, FRONT, -3, '병사']
          ]
        ],
        [
          '보통',
          [
            [1, CMD, 3, '지휘관'],
            [5, FRONT, -2, '병사']
          ]
        ],
        [
          '어려움',
          [
            [1, CMD, 6, '지휘관'],
            [3, FRONT, 1, '병사'],
            [2, ['Artillery'], 1]
          ]
        ]
      ]
    },
    {
      k: 'dd',
      n: '용의 둥지',
      d: '단독 몬스터 하나와 싸운다. 드래곤 · 히드라 같은 큰 적.',
      v: [
        ['쉬움', [[1, ['Solo'], -2]]],
        ['보통', [[1, ['Solo'], 0, '단독 (n 또는 n+1)']]],
        ['어려움 1', [[1, ['Solo'], 3]]],
        [
          '어려움 2',
          [
            [1, ['Solo'], 1],
            [1, ['Elite'], 0]
          ]
        ]
      ]
    },
    {
      k: 'dl',
      n: '이중 전열',
      d: '앞줄(맹수 · 병사)이 뒷줄(포격 · 제어)을 지킨다. 뒷줄 하나를 척후 · 잠복으로 바꿔 뒤로 돌게 해도 된다.',
      v: [
        [
          '쉬움',
          [
            [3, FRONT, -4, '앞줄'],
            [2, REAR, -2, '뒷줄']
          ]
        ],
        [
          '보통 1',
          [
            [3, FRONT, 0, '앞줄'],
            [2, REAR, 0, '뒷줄']
          ]
        ],
        [
          '보통 2',
          [
            [3, FRONT, -2, '앞줄'],
            [2, REAR, 3, '뒷줄']
          ]
        ],
        [
          '어려움 1',
          [
            [3, FRONT, 2, '앞줄'],
            [1, ['Controller'], 4],
            [1, ['Artillery', 'Lurker'], 4]
          ]
        ],
        [
          '어려움 2',
          [
            [3, FRONT, 0, '앞줄'],
            [2, ['Artillery'], 1],
            [1, ['Controller'], 2],
            [1, ['Lurker'], 2]
          ]
        ]
      ]
    },
    {
      k: 'wp',
      n: '늑대 무리',
      d: '같은 종류가 무리 지어 사냥한다. 대개 척후이고, 몇은 병사처럼 앞줄을 맡다가 지치면 물러난다.',
      v: [
        ['쉬움', [[7, ['Skirmisher'], -4]]],
        ['보통 1', [[7, ['Skirmisher'], -2]]],
        ['보통 2', [[5, ['Skirmisher'], 0]]],
        ['어려움 1', [[3, ['Skirmisher'], 7]]],
        ['어려움 2', [[4, ['Skirmisher'], 5]]],
        ['어려움 3', [[6, ['Skirmisher'], 2]]]
      ]
    }
  ];
  var RK = {
    Skirmisher: '척후',
    Brute: '맹수',
    Soldier: '병사',
    Lurker: '잠복',
    Controller: '제어',
    Artillery: '포격',
    Minion: '졸개',
    Elite: '정예',
    Solo: '단독'
  };
  function tplCur() {
    var key = String(enc.tpl || '');
    if (key.indexOf('my:') === 0) {
      var my = myTpl.filter(function (x) {
        return x.id === key.slice(3);
      })[0];
      return my
        ? { t: { k: key, n: my.n, d: my.d || '', v: [['내 틀', my.slots || []]] }, i: 0, my: my }
        : Array.isArray(enc.tsl)
          ? {
              t: {
                k: key,
                n: '지워진 내 틀',
                d: '이 틀은 목록에서 지워졌어요. 이 조우의 칸은 남아 있으니 「새 틀로 저장」으로 다시 살릴 수 있어요.',
                v: [['', enc.tsl]]
              },
              i: 0,
              gone: true
            }
          : null;
    }
    var p = key.split(':'),
      t = TPLS.filter(function (x) {
        return x.k === p[0];
      })[0];
    return t ? { t: t, i: Math.min(t.v.length - 1, +p[1] || 0) } : null;
  }
  /* 조우마다 틀을 사본으로 들고 있어 마리 · 역할 · 레벨을 고칠 수 있다(enc.tsl). 옛 조우는 틀 그대로 */
  function tplSlots() {
    var c = tplCur();
    if (Array.isArray(enc.tsl)) return enc.tsl;
    return c ? c.t.v[c.i][1] : [];
  }
  function tplCopy() {
    var c = tplCur();
    enc.tsl = c ? JSON.parse(JSON.stringify(c.t.v[c.i][1])) : null;
  }
  function tplEdited() {
    var c = tplCur();
    return !!(c && Array.isArray(enc.tsl) && JSON.stringify(enc.tsl) !== JSON.stringify(c.t.v[c.i][1]));
  }
  var ROLEOPT = [
    ['Skirmisher'],
    ['Brute'],
    ['Soldier'],
    ['Lurker'],
    ['Controller'],
    ['Artillery'],
    FRONT,
    REAR,
    CMD,
    ['Artillery', 'Lurker'],
    ['Skirmisher', 'Lurker'],
    ['Elite'],
    ['Solo'],
    ['Minion']
  ];
  function rname(rs) {
    return rs
      .map(function (r) {
        return RK[r] || r;
      })
      .join(' · ');
  }
  function monFits(m, roles) {
    return roles.some(function (r) {
      return r === 'Solo' || r === 'Elite'
        ? m.tier === r
        : r === 'Minion'
          ? m.tier === 'Minion' || m.role === 'Minion'
          : m.role === r && m.tier !== 'Solo' && m.tier !== 'Elite' && m.tier !== 'Minion';
    });
  }
  function drawTpl() {
    var box = $('encTpl');
    if (!box) return;
    var c = tplCur(),
      n = +enc.plv || 1,
      pn = +enc.pn || 5,
      XP = M().XP || {};
    var h =
      '<div class="tplhead"><b>조우 틀</b><select id="encTplSel"><option value="">고르지 않음</option>' +
      TPLS.map(function (t) {
        return (
          '<optgroup label="' +
          t.n +
          '">' +
          t.v
            .map(function (v, i) {
              var key = t.k + ':' + i;
              return '<option value="' + key + '"' + (enc.tpl === key ? ' selected' : '') + '>' + t.n + ' · ' + v[0] + '</option>';
            })
            .join('') +
          '</optgroup>'
        );
      }).join('') +
      (myTpl.length
        ? '<optgroup label="내 틀 (팀 공유)">' +
          myTpl
            .map(function (x) {
              var k = 'my:' + x.id;
              return '<option value="' + esc(k) + '"' + (enc.tpl === k ? ' selected' : '') + '>' + esc(x.n) + '</option>';
            })
            .join('') +
          '</optgroup>'
        : '') +
      (c && c.gone ? '<option selected value="' + esc(enc.tpl) + '">(지워진 내 틀)</option>' : '') +
      '</select><button class="mini ghost" id="encTplNew" title="빈 틀을 새로 만들어요">+ 새 틀</button></div>';
    if (c) {
      var sl = tplSlots(),
        xp = 0,
        low = false,
        ed = tplEdited();
      h +=
        '<p class="hint tpld">' +
        esc(c.t.d) +
        '</p><div class="tplslots">' +
        sl
          .map(function (x, si) {
            var lv = n + (+x[2] || 0),
              cl = Math.max(1, Math.min(35, lv));
            if (lv < 1) low = true;
            var mul = x[1][0] === 'Solo' ? 5 : x[1][0] === 'Elite' ? 2 : x[1][0] === 'Minion' ? 0.25 : 1;
            xp += (XP[Math.min(30, cl)] || 0) * mul * (+x[0] || 0);
            var key = x[1].join('|'),
              opts = ROLEOPT.slice();
            if (
              !opts.some(function (o) {
                return o.join('|') === key;
              })
            )
              opts.push(x[1]);
            var put = enc.toks.filter(function (t) {
              var m = enc.mons[t.m] || {};
              return monFits(m, x[1]) && +m.lv === cl;
            }).length;
            return (
              '<div class="tplslot' +
              (put >= (+x[0] || 0) && x[0] > 0 ? ' full' : '') +
              '" data-tplslot="' +
              si +
              '" title="빈 곳을 누르면 이 칸에 맞는 몬스터(역할 · 레벨)만 아래 목록에 보여요">' +
              '<input type="number" min="0" max="30" value="' +
              (+x[0] || 0) +
              '" data-tsf="' +
              si +
              ':0" title="마리 수">' +
              '<select data-tsf="' +
              si +
              ':1" title="역할">' +
              opts
                .map(function (o) {
                  var k = o.join('|');
                  return '<option value="' + k + '"' + (k === key ? ' selected' : '') + '>' + rname(o) + '</option>';
                })
                .join('') +
              '</select>' +
              '<label title="일행 레벨에서 더하거나 뺄 레벨">n<input type="number" min="-10" max="15" value="' +
              (+x[2] || 0) +
              '" data-tsf="' +
              si +
              ':2"></label>' +
              '<button class="tplgo" data-tplgo="' +
              si +
              '" title="이 칸에 맞는 몬스터(역할 · 레벨)만 아래 목록에 보여요">' +
              cl +
              '레벨 찾기</button><em>' +
              put +
              '/' +
              (+x[0] || 0) +
              '</em><button class="tplx" data-tsdel="' +
              si +
              '" title="이 칸 지우기">×</button></div>'
            );
          })
          .join('') +
        '</div>';
      h +=
        '<div class="tplbtn"><button class="mini ghost" id="encTsAdd">+ 칸</button>' +
        (ed
          ? '<button class="mini ghost" id="encTsReset" title="고친 마리 · 역할 · 레벨을 저장된 틀대로 되돌려요">틀대로 되돌리기</button><span class="tpled">고친 틀</span>'
          : '') +
        '<span class="sp"></span><button class="mini ghost" id="encTplSaveAs" title="지금 칸들을 새 「내 틀」로 저장해요. 다른 조우에서도 고를 수 있어요">새 틀로 저장</button>' +
        (c.my
          ? (ed ? '<button class="mini" id="encTplOver" title="고친 칸들로 이 내 틀을 덮어써요">이 틀에 저장</button>' : '') +
            '<button class="mini ghost" id="encTplRen">이름 · 설명</button><button class="mini ghost" id="encTplDel">틀 지우기</button>'
          : '') +
        '</div>';
      h +=
        '<p class="hint">틀 XP 약 ' +
        Math.round(xp).toLocaleString() +
        ' · 기준 ' +
        ((XP[Math.min(30, n)] || 0) * pn).toLocaleString() +
        ' (' +
        pn +
        '명)' +
        (low ? ' · 1레벨 아래로 내려간 칸은 1레벨로 셌어요' : '') +
        '</p>';
      if (pn <= 4)
        h +=
          '<p class="hint">책의 틀은 5명 기준이에요. 일행이 ' +
          pn +
          '명이면 쉬움 틀을 보통으로, 보통 틀을 어려움으로 쓰면 맞아요. 마리 수를 줄여 맞춰도 돼요.</p>';
      else if (pn >= 6)
        h +=
          '<p class="hint">책의 틀은 5명 기준이에요. 일행이 ' +
          pn +
          '명이면 보통 틀을 쉬움으로, 어려움 틀을 보통으로 쓰면 맞아요. 마리 수를 늘려 맞춰도 돼요.</p>';
    } else
      h +=
        '<p class="hint">고르면 일행 레벨(n = ' +
        n +
        ')에 맞춰 역할 · 마리 · 레벨이 나와요. 마리 · 역할 · 레벨은 이 조우에서만 고칠 수 있고, 「찾기」를 누르면 아래 목록이 그 칸에 맞게 좁혀져요.</p>';
    if (tplForm)
      h +=
        '<div class="tplform"><b>' +
        (tplForm.mode === 'ren' ? '틀 이름 · 설명 고치기' : tplForm.mode === 'new' ? '새 틀 만들기' : '새 틀로 저장') +
        '</b><input type="text" id="encTfN" placeholder="틀 이름 (예: 고블린 매복)" value="' +
        esc(tplForm.n || '') +
        '"><input type="text" id="encTfD" placeholder="설명 (어떻게 싸우는지 한 줄, 비워도 돼요)" value="' +
        esc(tplForm.d || '') +
        '"><div class="tplbtn"><button class="mini" id="encTfOk">저장</button><button class="mini ghost" id="encTfNo">그만두기</button></div></div>';
    box.innerHTML = h;
  }
  async function tplPut(x) {
    var d = JSON.parse(JSON.stringify(x));
    delete d.id;
    await D4EShare.put(x.id, d, TPLKIND);
  }
  async function tplSaveForm() {
    var nm = ($('encTfN') || {}).value || '',
      ds = ($('encTfD') || {}).value || '';
    nm = nm.trim();
    if (!nm) {
      msg('틀 이름을 적어 주세요');
      return;
    }
    var me = (window.D4EApp && D4EApp.me()) || {},
      f = tplForm,
      x;
    if (f.mode === 'ren') {
      x = tplCur().my;
      x.n = nm;
      x.d = ds.trim();
    } else {
      x = {
        id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        n: nm,
        d: ds.trim(),
        by: me.name || '',
        slots: f.mode === 'new' ? [[1, ['Soldier'], 0]] : JSON.parse(JSON.stringify(tplSlots()))
      };
      myTpl.push(x);
    }
    x.at = Date.now();
    try {
      await tplPut(x);
    } catch (e) {
      msg('틀을 저장하지 못했어요: ' + e.message);
      return;
    }
    myTpl.sort(function (a, b) {
      return (a.n || '') < (b.n || '') ? -1 : 1;
    });
    enc.tpl = 'my:' + x.id;
    if (f.mode !== 'ren') tplCopy();
    tplForm = null;
    touch();
    drawTpl();
    msg('「' + x.n + '」 틀을 저장했어요 · 팀 모두가 골라 쓸 수 있어요');
  }
  function tplSet(si, f, val) {
    if (!Array.isArray(enc.tsl)) tplCopy();
    var x = enc.tsl[si];
    if (!x) return;
    if (f === 0) x[0] = Math.max(0, Math.min(30, Math.round(+val) || 0));
    else if (f === 2) x[2] = Math.max(-10, Math.min(15, Math.round(+val) || 0));
    else if (f === 1) {
      x[1] = String(val).split('|');
      x[3] = '';
    }
    touch();
    drawTpl();
  }
  function tplPick(si) {
    var sl = tplSlots()[si];
    if (!sl) return;
    var lv = Math.max(1, Math.min(35, (+enc.plv || 1) + (+sl[2] || 0)));
    pickRole = sl[1].join('|');
    pickLo = pickHi = String(lv);
    pickAuto = false;
    pickQ = '';
    var r = $('encRole');
    if (r) {
      if (
        !Array.prototype.some.call(r.options, function (o) {
          return o.value === pickRole;
        })
      ) {
        var o = document.createElement('option');
        o.value = pickRole;
        o.textContent = rname(sl[1]);
        r.appendChild(o);
      }
      r.value = pickRole;
    }
    if ($('encLo')) $('encLo').value = pickLo;
    if ($('encHi')) $('encHi').value = pickHi;
    if ($('encQ')) $('encQ').value = '';
    drawPick();
  }
  function touch() {
    dirty = true;
    var b = $('encSave');
    if (b) b.classList.add('need');
  }

  /* 기믹 편집 창이 고친 메모 글을 받아 메모 칸을 다시 그린다 */
  function setNote(note) {
    enc.note = note;
    touch();
    document.querySelector('.encmemo').outerHTML = D4EEncMemo.html(enc.note, enc.id || 'new');
  }

  /* ---------- 읽기 · 쓰기 ---------- */
  async function loadTpl() {
    try {
      myTpl = (await D4EShare.list(TPLKIND))
        .map(function (r) {
          var d = r.data || {};
          d.id = r.id;
          return d;
        })
        .sort(function (a, b) {
          return (a.n || '') < (b.n || '') ? -1 : 1;
        });
    } catch (e) {
      myTpl = [];
    }
  }
  async function load() {
    loadTpl().then(function () {
      if (enc) drawTpl();
    });
    try {
      list = (await D4EShare.list(KIND)).map(function (r) {
        var d = r.data || {};
        d.id = r.id;
        return d;
      });
      await FOLD.load();
    } catch (e) {
      list = [];
      msg('조우 목록을 읽지 못했어요: ' + e.message);
    }
    loaded = true;
  }
  function msg(t) {
    var n = $('encMsg');
    if (n) n.textContent = t || '';
  }
  async function open(id) {
    var e = list.filter(function (x) {
      return x.id === id;
    })[0];
    if (!e) return;
    enc = JSON.parse(JSON.stringify(e));
    mapUrl = '';
    mapDirty = false;
    selTok = -1;
    dirty = false;
    pickDefault();
    render();
    if (enc.hasMap) {
      try {
        var r = await D4EShare.get(id, MAPKIND);
        if (r && r.data && r.data.img && enc && enc.id === id) {
          mapUrl = r.data.img;
          drawBoard();
          fit(false);
        }
      } catch (er) {
        msg('맵 그림을 읽지 못했어요: ' + er.message);
      }
    }
  }
  async function save() {
    var me = (window.D4EApp && D4EApp.me()) || {};
    if (!enc.id) enc.id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    enc.hasMap = !!mapUrl;
    enc.by = enc.by || me.name || '';
    enc.at = Date.now();
    try {
      enc.th = await makeThumb();
    } catch (e) {
      delete enc.th;
    }
    enc.sum = sumOf(enc);
    var d = JSON.parse(JSON.stringify(enc));
    await D4EShare.put(enc.id, d, KIND);
    if (mapDirty) {
      if (mapUrl) await D4EShare.put(enc.id, { img: mapUrl, at: Date.now() }, MAPKIND);
      else await D4EShare.del(enc.id, MAPKIND).catch(function () {});
      mapDirty = false;
    }
    var i = list.findIndex(function (x) {
      return x.id === enc.id;
    });
    if (i >= 0) list[i] = d;
    else list.unshift(d);
    dirty = false;
  }
  /* 맵 그림: 긴 변 2000px 까지 줄여 JPEG 로(공유 DB에 넣을 크기) */
  function readMap(file) {
    return new Promise(function (ok, no) {
      var fr = new FileReader();
      fr.onerror = no;
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () {
          no(new Error('그림 파일을 읽지 못했어요.'));
        };
        im.onload = function () {
          var k = Math.min(1, 2000 / Math.max(im.width, im.height)),
            cv = document.createElement('canvas');
          cv.width = Math.round(im.width * k);
          cv.height = Math.round(im.height * k);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          ok({ url: cv.toDataURL('image/jpeg', 0.82), w: cv.width, h: cv.height, k: k });
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- 화면 ---------- */
  /* 12-16 망령 「마을은 퀘스트 -> 스킬 체크나 조우로」: 세션 노트 마을 퀘스트의 「조우 판 열기」 — 주소 ?enc=<조우 id> 로 들어오면 그 조우를 바로 연다(GM 만) */
  var wantOpen = '';
  /* 새 조우: 처음 값(이름 · 폴더 · 일행)을 주면 그대로 채워 연다 */
  function newEnc(init) {
    enc = Object.assign(blank(), init);
    mapUrl = '';
    mapDirty = false;
    selTok = -1;
    dirty = false;
    pickDefault();
    render();
  }
  /* 세션 노트의 액자(js/app/20_from_notes.js): 있는 조우는 id 로, 없으면 init 으로 새로 만들어 연다 */
  /* 12-19 망령 「(NPC · 몬스터에서) 클릭하면 나오는게 조우 관련 창 · 돌아갈 방법도 없고」: 노트가 몬스터를 열 때는 몬스터 목록 쪽으로 돌려 둔다.
     전에는 미리 띄운 창이 방금 연 조우 판(또는 이 브라우저가 기억한 「조우 판」)에 머물러 몬스터 대신 조우가 보였다 */
  function showList() {
    view = 'list';
    sync();
  }
  function openFor(id, init) {
    view = 'enc';
    if (id) wantOpen = id;
    else wantNew = init;
    sync();
  }
  function fromUrl() {
    var id = new URLSearchParams(location.search).get('enc');
    if (!id || new URLSearchParams(location.search).get('embed')) return;
    history.replaceState(null, '', location.pathname);
    var left = 40;
    (function go() {
      if (!M().gm()) {
        if (left-- > 0) setTimeout(go, 250);
        return;
      }
      view = 'enc';
      wantOpen = id;
      document.querySelector('[data-tab="mon"]').click();
    })();
  }
  function sync() {
    var root = $('tab-mon');
    if (!root) return;
    wire();
    var gm = M().gm();
    root.querySelectorAll('[data-mview]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mview') === view);
    });
    $('monListWrap').hidden = view !== 'list';
    $('encWrap').hidden = view !== 'enc' || !gm;
    if (view === 'enc' && gm) {
      if (!loaded) {
        $('encBody').innerHTML = '<p class="hint">읽는 중이에요.</p>';
        Promise.all([load(), M().load()]).then(function () {
          render();
          if (wantOpen) open(wantOpen);
          else if (wantNew) newEnc(wantNew);
          wantOpen = '';
          wantNew = null;
        });
      } else {
        render();
        if (fitLater) fit(false);
      }
    }
  }
  function render() {
    var box = $('encBody');
    if (!box) return;
    if (monEdit) {
      monEdit = false;
      M().editEnd();
      closeModal();
    }
    if (!enc) {
      box.innerHTML =
        '<div class="mbar"><button id="encNew">+ 새 조우</button><button id="encMapIn" class="ghost" title="맵툴 맵 파일(.rpmap)을 읽어 맵 · 격자 · 놓인 몬스터를 새 조우로 만들어요. 여기에 파일을 끌어다 놓아도 돼요">맵툴 맵 불러오기</button><input type="file" id="encMapInFile" accept=".rpmap" hidden><span class="hint" id="encMsg"></span></div>' +
        FOLD.listHtml(list, listCard);
      return;
    }
    var h =
      topBarHtml() +
      '<div id="encXp" class="encxp"></div><p class="hint" id="encMsg"></p>' +
      '<div class="encgrid"><div class="encside"><div class="encmap"><b>맵</b><button class="mini" id="encMapPick">그림 올리기</button>' +
      '<button class="mini ghost" id="encMapDel">빼기</button><input type="file" id="encMapFile" accept="image/*" hidden>' +
      '<label>한 칸 <input type="number" id="encCell" min="8" max="400" value="' +
      esc(enc.cell) +
      '">px</label><label>가로 밀기 <input type="number" id="encOx" value="' +
      esc(enc.ox) +
      '"></label><label>세로 밀기 <input type="number" id="encOy" value="' +
      esc(enc.oy) +
      '"></label>' +
      '<label title="맵 그림만 줄이거나 키워요. 한 칸 크기는 그대로라 칸 수가 바뀌고, 놓은 몬스터도 같은 비율로 따라 움직여요">맵 크기 <input type="number" id="encMs" min="10" max="400" step="5" value="' +
      Math.round((+enc.ms || 1) * 100) +
      '">%</label><label title="가로 칸 수를 적으면 맵 크기를 거기에 맞춰요">가로 <input type="number" id="encCols" min="2" max="300" value="' +
      gridN().x +
      '">칸</label><span class="hint" id="encNv">× 세로 ' +
      gridN().y +
      '칸</span>' +
      '</div>' +
      '<div class="encadd"><div id="encTpl" class="enctpl"></div><b>몬스터 올리기</b> <span class="hint" id="encPickN"></span><input type="text" id="encQ" placeholder="이름 검색 (비워 두면 목록)" value="' +
      esc(pickQ) +
      '">' +
      '<div class="encfil"><label>레벨 <input type="number" id="encLo" min="1" max="35" placeholder="부터" value="' +
      esc(pickLo) +
      '">~<input type="number" id="encHi" min="1" max="35" placeholder="까지" value="' +
      esc(pickHi) +
      '"></label>' +
      '<select id="encRole">' +
      [
        ['', '역할 전체'],
        ['Skirmisher', '척후'],
        ['Brute', '맹수'],
        ['Soldier', '병사'],
        ['Lurker', '잠복'],
        ['Controller', '제어'],
        ['Artillery', '포격'],
        ['Minion', '졸개'],
        ['Elite', '정예'],
        ['Solo', '단독']
      ]
        .concat(
          pickRole.indexOf('|') >= 0
            ? [
                [
                  pickRole,
                  pickRole
                    .split('|')
                    .map(function (x) {
                      return RK[x] || x;
                    })
                    .join(' · ')
                ]
              ]
            : []
        )
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (pickRole === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        })
        .join('') +
      '</select>' +
      '<div id="encSrc" class="monsrc"></div></div><div id="encPick" class="encpick"></div><p class="hint encpickhint">누르면 빈칸에 올라가고, 판 위로 끌어다 놓으면 그 칸에 올라가요.</p></div><div id="encRoster" class="encroster"></div>' +
      '</div>' +
      '<div class="encmain">' +
      zoomBarHtml() +
      '<div class="encboardwrap"><div id="encBoard" class="encboard"></div></div>' +
      D4EEncMemo.html(enc.note, enc.id || 'new') +
      '<div id="encSel"></div></div></div>';
    box.innerHTML = h;
    var gr = box.querySelector('.encgrid');
    if (gr) gr.classList.toggle('wide', wide);
    drawXp();
    drawTpl();
    srcPick.draw($('encSrc'));
    drawPick();
    drawRoster();
    drawBoard();
    drawSel();
  }
  function drawXp() {
    var b = budget(),
      box = $('encXp');
    if (!box) return;
    box.classList.toggle('open', xpOpen);
    box.innerHTML =
      xpSumHtml(b) +
      '<span><small>XP 합계</small><b>' +
      b.tot.toLocaleString() +
      '</b></span><span><small>기준 (일행 레벨 × 인원)</small><b>' +
      b.target.toLocaleString() +
      '</b></span><span><small>조우 레벨</small><b>' +
      (b.lv || '-') +
      '</b></span>' +
      (b.lab
        ? '<span class="d' +
          (b.diff <= -2 ? ' easy' : b.diff <= 1 ? ' std' : b.diff <= 3 ? ' hard' : ' dead') +
          '"><small>난이도</small><b>' +
          b.lab +
          ' (' +
          (b.diff >= 0 ? '+' : '') +
          b.diff +
          ')</b></span>'
        : '') +
      '<span><small>몬스터</small><b>' +
      foeCount(enc) +
      '마리</b></span>' +
      xpExtra(b);
  }
  var srcPick = D4EMonSrc.create(function () {
    return M().all();
  }, drawPick);
  function drawPick() {
    var box = $('encPick');
    if (!box) return;
    var inBooks = srcPick.typed(pickQ),
      q = inBooks ? '' : pickQ.trim().toLowerCase(),
      all = M().all(),
      L = [],
      MAXP = 150;
    for (var i = 0; i < all.length; i++) {
      var m = all[i];
      if (!srcPick.pass(m) || (inBooks && !inBooks(m))) continue;
      if (!q) {
        if (pickLo && +m.lv < +pickLo) continue;
        if (pickHi && +m.lv > +pickHi) continue;
      } /* 이름으로 찾을 때는 레벨 범위를 보지 않는다 */
      if (pickRole) {
        if (pickRole.indexOf('|') >= 0) {
          if (!monFits(m, pickRole.split('|'))) continue;
        } else if (pickRole === 'Elite' || pickRole === 'Solo') {
          if (m.tier !== pickRole) continue;
        } else if (pickRole === 'Minion') {
          if (m.tier !== 'Minion' && m.role !== 'Minion') continue;
        } else if (m.role !== pickRole) continue;
      }
      var s = M().shown(m);
      if (q && (m.n + ' ' + s.n).toLowerCase().indexOf(q) < 0) continue;
      L.push([m, s]);
    }
    L.sort(function (a, b) {
      return +a[0].lv - +b[0].lv || (a[1].n < b[1].n ? -1 : 1);
    });
    var nn = $('encPickN');
    if (nn)
      nn.textContent =
        L.length + '마리' + (L.length > MAXP ? ' · 앞의 ' + MAXP + '마리만' : '') + (q && (pickLo || pickHi) ? ' · 이름 검색은 모든 레벨에서' : '');
    box.innerHTML = L.length
      ? L.slice(0, MAXP)
          .map(function (x) {
            var s = x[1];
            return (
              '<div class="mrow r-' +
              esc(String(s.role || '').toLowerCase()) +
              '" data-addm="' +
              esc(x[0].id) +
              '" title="눌러서 올리기 · 판으로 끌어다 놓기"><i>' +
              (s.lv || 1) +
              '</i>' +
              D4EMonPic.imgTag(x[0], 'mrow-img') +
              '<b>' +
              esc(s.n) +
              '</b><span>' +
              (s.tier && s.tier !== 'Standard' ? M().TIER_KO[s.tier] + ' ' : '') +
              (s.role === 'Minion' ? '' : M().ROLE_KO[s.role] || '') +
              ' · ' +
              xpOf(s).toLocaleString() +
              '</span></div>'
            );
          })
          .join('')
      : '<p class="hint">' +
        (all.length
          ? '조건에 맞는 몬스터가 없어요. 레벨 범위를 넓혀 보세요.'
          : '아직 몬스터가 없어요. 「몬스터 목록」에서 만들거나 자료집을 불러와 주세요.') +
        '</p>';
  }
  function drawRoster() {
    var box = $('encRoster');
    if (!box) return;
    var cnt = {};
    enc.toks.forEach(function (t) {
      cnt[t.m] = (cnt[t.m] || 0) + 1;
    });
    var ks = Object.keys(cnt);
    box.innerHTML = ks.length
      ? '<b>올린 몬스터</b>' +
        ks
          .map(function (k) {
            var m = enc.mons[k];
            var on = enc.toks[selTok] && String(enc.toks[selTok].m) === String(k);
            return (
              '<div class="encr' +
              (on ? ' on' : '') +
              '"><span data-rsel="' +
              k +
              '" title="눌러서 스탯 블록 보기">' +
              esc(m.n) +
              ' <small>' +
              (m.lv || 1) +
              '레벨 · XP ' +
              xpOf(m).toLocaleString() +
              '</small></span><button class="mini ghost" data-less="' +
              k +
              '" title="한 마리 빼기">−</button><i>×' +
              cnt[k] +
              '</i><button class="mini ghost" data-more="' +
              k +
              '" title="한 마리 더">+</button><button class="mini ghost" data-rdel="' +
              k +
              '" title="이 몬스터를 모두 빼기">×</button></div>'
            );
          })
          .join('')
      : '';
  }
  /* 12-14 망령: 오른쪽 오버레이에 띄울지 · 카드 크기(웹툴 포켓몬 카드의 대형 · 거대 꼴). 값 '' = 안 띄움 */
  var OV_LOOK = [
    ['', '안 띄움'],
    ['보통', '보통'],
    ['대형', '대형'],
    ['초대형', '초대형']
  ];
  function ovKey(t) {
    return t.ov ? t.ovsz || '보통' : '';
  }
  function drawSel() {
    var box = $('encSel');
    if (!box || monEdit) return;
    var kinds = selKinds();
    if (!kinds.ks.length) {
      box.innerHTML = '';
      return;
    }
    var cur = enc.toks[selTok],
      curK = cur ? String(cur.m) : kinds.ks[0],
      i = cur
        ? selTok
        : enc.toks.findIndex(function (x) {
            return String(x.m) === curK;
          }),
      t = enc.toks[i];
    box.innerHTML =
      selTabsHtml(kinds, curK) +
      '<div class="encsel' +
      (cur ? ' on' : '') +
      '" data-ti="' +
      i +
      '">' +
      selToolsHtml(i, t) +
      D4EMonPic.panelHtml(enc.mons[t.m], true) +
      M().block(enc.mons[t.m]) +
      '</div>';
  }
  function drawBoard() {
    var bd = $('encBoard');
    if (!bd) return;
    var c = Math.max(8, +enc.cell || 50),
      W = bw(),
      H = bh();
    bd.style.width = W + 'px';
    bd.style.height = H + 'px';
    bd.style.transform = 'scale(' + zoom + ')';
    bd.style.marginRight = W * zoom - W + 'px';
    bd.style.marginBottom = H * zoom - H + 'px';
    bd.parentNode.style.height = Math.min(window.innerHeight * (wide ? 0.86 : 0.78), H * zoom + 4) + 'px';
    var zv = $('encZ1');
    if (zv) zv.textContent = Math.round(zoom * 100) + '%';
    var zr = $('encZoom');
    if (zr && +zr.value !== zoom) zr.value = zoom;
    bd.style.backgroundImage =
      'linear-gradient(to right, rgba(0,0,0,.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,.28) 1px, transparent 1px)' +
      (mapUrl ? ', url(' + mapUrl + ')' : '');
    bd.style.backgroundSize = c + 'px ' + c + 'px, ' + c + 'px ' + c + 'px' + (mapUrl ? ', ' + W + 'px ' + H + 'px' : '');
    bd.style.backgroundPosition =
      (enc.ox || 0) + 'px ' + (enc.oy || 0) + 'px, ' + (enc.ox || 0) + 'px ' + (enc.oy || 0) + 'px' + (mapUrl ? ', 0 0' : '');
    bd.style.backgroundRepeat = 'repeat, repeat' + (mapUrl ? ', no-repeat' : '');
    bd.innerHTML =
      (mapUrl ? '' : '<div class="encdrophint">맵 그림을 여기로 끌어다 놓거나 「그림 올리기」를 눌러 주세요</div>') +
      enc.toks
        .map(function (t, i) {
          var m = enc.mons[t.m] || {},
            s = t.s || 1,
            col = M().ROLE_COL[m.role] || '#555';
          return (
            '<div class="etok' +
            (i === selTok ? ' on' : '') +
            (m.tier === 'Elite' ? ' elite' : m.tier === 'Solo' ? ' solo' : m.tier === 'Minion' || m.role === 'Minion' ? ' minion' : '') +
            (t.ov ? ' ov' : '') +
            (D4EMonPic.srcOf(m) ? ' sh-' + D4EMonPic.shapeOf(m) : m.imgShape === 'square' ? ' sh-square' : '') +
            '" data-ti="' +
            i +
            '" style="left:' +
            ((enc.ox || 0) + t.x * c) +
            'px;top:' +
            ((enc.oy || 0) + t.y * c) +
            'px;width:' +
            s * c +
            'px;height:' +
            s * c +
            'px;background:' +
            D4EMonPic.boardBg(m, col) +
            ';font-size:' +
            Math.max(9, Math.round(c * 0.26)) +
            'px" title="' +
            esc(label(i)) +
            '"><span' +
            (D4EMonPic.srcOf(m) ? ' class="cap"' : '') +
            '>' +
            esc(shortLabel(i)) +
            '</span></div>'
          );
        })
        .join('') +
      nameTagHtml();
    drawPcs();
  }
  function setZoom(z, keep) {
    var w = document.querySelector('.encboardwrap'),
      old = zoom;
    zoom = Math.max(0.1, Math.min(3, Math.round(z * 100) / 100));
    if (zoom === old) return;
    /* 보고 있던 자리(가운데 또는 마우스 아래)가 그대로 있게 스크롤을 맞춘다 */
    var fx = keep ? keep.x : w ? w.clientWidth / 2 : 0,
      fy = keep ? keep.y : w ? w.clientHeight / 2 : 0,
      px = w ? (w.scrollLeft + fx) / old : 0,
      py = w ? (w.scrollTop + fy) / old : 0;
    drawBoard();
    if (w) {
      w.scrollLeft = px * zoom - fx;
      w.scrollTop = py * zoom - fy;
    }
  }
  /* 판이 안 보일 때(다른 탭) 맞추면 너비가 0 이라 10% 가 된다 — 보일 때로 미룬다 */
  var fitLater = false;
  function fit(all) {
    var w = document.querySelector('.encboardwrap');
    if (!w || !enc) return;
    if (!w.clientWidth) {
      fitLater = true;
      return;
    }
    fitLater = false;
    var zw = (w.clientWidth - 4) / bw(),
      zh = (window.innerHeight * (wide ? 0.86 : 0.78) - 4) / bh();
    zoom = 0;
    setZoom(Math.floor((all ? Math.min(zw, zh) : zw) * 100) / 100);
    w.scrollLeft = w.scrollTop = 0;
  }
  /* ---------- 맵툴 맵 파일(.rpmap) ----------
   * 캠페인 파일의 맵(Zone) 한 장과 같은 모양으로 쓴다: 격자(크기 · 밀기), 맵 그림(mapAsset), 토큰(자리 · 크기 포함).
   * 판의 한 칸 = 맵툴 한 칸. 토큰 자리는 판에서 보이는 픽셀 그대로다. */
  /* 맵 크기(%)를 바꿨으면 맵툴에도 그 크기 그대로 가도록 그림을 다시 그려요 */
  function scaledMap(ext) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onerror = function () {
        no(new Error('맵 그림을 다시 그리지 못했어요.'));
      };
      im.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = bw();
        cv.height = bh();
        var g = cv.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, 0, 0, cv.width, cv.height);
        var png = ext === 'png';
        cv.toBlob(
          function (b) {
            if (!b) {
              no(new Error('맵 그림을 다시 그리지 못했어요.'));
              return;
            }
            b.arrayBuffer().then(function (ab) {
              ok({ bytes: new Uint8Array(ab), ext: png ? 'png' : 'jpg' });
            }, no);
          },
          png ? 'image/png' : 'image/jpeg',
          0.92
        );
      };
      im.src = mapUrl;
    });
  }
  var pcFail = [];
  async function mapBlob() {
    pcFail = [];
    var U = window.D4EMt;
    await U.loadZip();
    var xe = U.xe,
      zip = new window.JSZip(),
      c = Math.max(8, Math.round(+enc.cell || 50)),
      ox = Math.round(+enc.ox || 0),
      oy = Math.round(+enc.oy || 0),
      zid = U.guid(),
      assets = {},
      ver = M().tplVersion() || '1.18.3';
    var addAsset = function (hash, bytes, name, ext) {
      if (assets[hash]) return;
      assets[hash] = 1;
      zip.file(
        'assets/' + hash,
        '<net.rptools.maptool.model.Asset>\n  <id>\n    <id>' +
          hash +
          '</id>\n  </id>\n  <name>' +
          xe(name) +
          '</name>\n  <extension>' +
          ext +
          '</extension>\n  <type>IMAGE</type>\n</net.rptools.maptool.model.Asset>'
      );
      zip.file('assets/' + hash + '.' + ext, bytes);
    };
    var mapHash = '';
    if (mapUrl) {
      var mb = new Uint8Array(await (await fetch(mapUrl)).arrayBuffer()),
        ext = /^data:image\/png/.test(mapUrl) ? 'png' : /^data:image\/webp/.test(mapUrl) ? 'webp' : 'jpg';
      if (Math.abs((+enc.ms || 1) - 1) > 0.001) {
        var sc = await scaledMap(ext);
        mb = sc.bytes;
        ext = sc.ext;
      }
      mapHash = U.md5(mb);
      addAsset(mapHash, mb, (enc.name || '조우') + ' 맵', ext);
    }
    var parts = [];
    /* 소환 그림 보관 토큰(PC · 몬스터): 토큰과 그 그림들. 같은 몬스터가 여럿이면 한 번만 */
    function addKeeper(k) {
      if (
        parts.some(function (x) {
          return x.name === k.name;
        })
      )
        return;
      k.assets.forEach(function (a) {
        addAsset(a.hash, a.bytes, a.name, 'png');
      });
      parts.push(k);
    }
    for (var i = 0; i < enc.toks.length; i++) {
      var t = enc.toks[i],
        m = enc.mons[t.m];
      if (!m) continue;
      var p = await M().tokenPart(m, label(i), {
        x: ox + t.x * c,
        y: oy + t.y * c,
        z: i + 1,
        size: t.f || Math.max(1, Math.min(4, t.s || 1)),
        ov: t.ov ? 1 : 0,
        ovsz: t.ovsz || ''
      });
      addAsset(p.hash, p.bytes, p.name, 'png');
      if (p.full) addAsset(p.full.hash, p.full.bytes, p.name + ' 스탠딩', 'png');
      parts.push(p);
      p.sumKeepers.forEach(addKeeper);
    }
    /* 일행: 제작기 시트에서 바로 뽑은 PC 토큰(파워 · 구문 포함)을 놓은 자리에 */
    for (var pi = 0; pi < (enc.pcs || []).length; pi++) {
      var pc = enc.pcs[pi];
      try {
        var pd = await D4EApp.mtDataOf(pc.id),
          pp = await window.D4EMt.pcPart(pd, { x: ox + pc.x * c, y: oy + pc.y * c, z: 500 + pi });
        pp.assets.forEach(function (a) {
          addAsset(a.hash, a.bytes, a.name, 'png');
        });
        parts.push(pp);
        if (pp.keeper) parts.push(pp.keeper);
        if (pp.formKeeper) parts.push(pp.formKeeper);
        pp.sumKeepers.forEach(addKeeper);
      } catch (pe) {
        pcFail.push(pc.n + ': ' + pe.message);
      }
    }
    (await D4EEncGim.parts(enc.note, { x: ox - c, y: oy, cell: c, z: 900, lv: +enc.plv || 1 })).forEach(function (gp) {
      addAsset(gp.hash, gp.bytes, gp.name, 'png');
      parts.push(gp);
    });
    var area = function (tag) {
        return '<' + tag + '>\n<curves/>\n</' + tag + '>';
      },
      mod = function (v) {
        return ((v % c) + c) % c;
      };
    var zone =
      '<zone>\n<creationTime>' +
      Date.now() +
      '</creationTime>\n<id>\n<baGUID>' +
      zid +
      '</baGUID>\n</id>\n<grid class="net.rptools.maptool.model.SquareGrid">\n<offsetX>' +
      mod(ox) +
      '</offsetX>\n<offsetY>' +
      mod(oy) +
      '</offsetY>\n<size>' +
      c +
      '</size>\n</grid>\n<gridColor>-16777216</gridColor>\n<imageScaleX>1.0</imageScaleX>\n<imageScaleY>1.0</imageScaleY>\n<tokenVisionDistance>1000</tokenVisionDistance>\n<unitsPerCell>1.0</unitsPerCell>\n<aStarRounding>NONE</aStarRounding>\n<drawables/>\n<gmDrawables/>\n<objectDrawables/>\n<backgroundDrawables/>\n<labels class="linked-hash-map"/>\n' +
      (parts.length
        ? '<tokenMap>\n' +
          parts
            .map(function (p) {
              return (
                '<entry>\n<net.rptools.maptool.model.GUID>\n<baGUID>' + p.id + '</baGUID>\n</net.rptools.maptool.model.GUID>\n' + p.xml + '\n</entry>'
              );
            })
            .join('\n') +
          '\n</tokenMap>\n'
        : '<tokenMap/>\n') +
      '<exposedAreaMeta/>\n' +
      (parts.length
        ? '<tokenOrderedList class="linked-list">\n' +
          parts
            .map(function (p, i) {
              return (
                '<net.rptools.maptool.model.Token reference="../../tokenMap/entry' +
                (i ? '[' + (i + 1) + ']' : '') +
                '/net.rptools.maptool.model.Token"/>'
              );
            })
            .join('\n') +
          '\n</tokenOrderedList>\n'
        : '<tokenOrderedList class="linked-list"/>\n') +
      '<initiativeList>\n<tokens/>\n<current>-1</current>\n<round>-1</round>\n<zoneId>\n<baGUID>' +
      zid +
      '</baGUID>\n</zoneId>\n<fullUpdate>false</fullUpdate>\n<hideNPC>false</hideNPC>\n</initiativeList>\n' +
      area('exposedArea') +
      '\n<hasFog>false</hasFog>\n<fogPaint class="net.rptools.maptool.model.drawing.DrawableColorPaint">\n<color>-16777216</color>\n</fogPaint>\n' +
      ['topology', 'hillVbl', 'pitVbl', 'coverVbl', 'topologyTerrain'].map(area).join('\n') +
      '\n<walls>\n<vertices/>\n<walls/>\n</walls>\n<backgroundPaint class="net.rptools.maptool.model.drawing.DrawableColorPaint">\n<color>-3355444</color>\n</backgroundPaint>\n' +
      (mapHash ? '<mapAsset>\n<id>' + mapHash + '</id>\n</mapAsset>\n' : '') +
      '<boardPosition>\n<x>0</x>\n<y>0</y>\n</boardPosition>\n<drawBoard>true</drawBoard>\n<boardChanged>false</boardChanged>\n<name>' +
      xe(enc.name || '조우') +
      '</name>\n<isVisible>true</isVisible>\n<visionType>OFF</visionType>\n<lightingStyle>OVERTOP</lightingStyle>\n<tokenSelection>ALL</tokenSelection>\n<height>0</height>\n<width>0</width>\n</zone>';
    var xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n<net.rptools.maptool.util.PersistenceUtil_-PersistedMap>\n' +
      zone +
      '\n<assetMap>\n' +
      Object.keys(assets)
        .map(function (h) {
          return '<entry>\n<net.rptools.lib.MD5Key>\n<id>' + h + '</id>\n</net.rptools.lib.MD5Key>\n<null/>\n</entry>';
        })
        .join('\n') +
      '\n</assetMap>\n<mapToolVersion>' +
      ver +
      '</mapToolVersion>\n</net.rptools.maptool.util.PersistenceUtil_-PersistedMap>';
    zip.file('content.xml', xml);
    zip.file('properties.xml', '<map>\n  <entry>\n    <string>version</string>\n    <string>' + ver + '</string>\n  </entry>\n</map>');
    return { blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), n: parts.length, map: !!mapHash };
  }
  function addMon(mid, like) {
    var mi;
    if (like != null) mi = +like;
    else {
      var m = M()
        .all()
        .filter(function (x) {
          return x.id === mid;
        })[0];
      if (!m) return;
      var snap = M().clean(M().shown(m));
      delete snap.id;
      var key = JSON.stringify([snap.n, snap.lv, snap.hp, snap.xp]);
      mi = enc.mons.findIndex(function (x) {
        return JSON.stringify([x.n, x.lv, x.hp, x.xp]) === key;
      });
      if (mi < 0) {
        enc.mons.push(snap);
        mi = enc.mons.length - 1;
      }
    }
    var s = sizeOf(enc.mons[mi]),
      cols = gridN().x,
      rows = gridN().y,
      occ = {};
    enc.toks.forEach(function (t) {
      for (var a = 0; a < (t.s || 1); a++) for (var b = 0; b < (t.s || 1); b++) occ[t.x + a + ',' + (t.y + b)] = 1;
    });
    var free = function (x, y) {
        for (var a = 0; a < s; a++) for (var b = 0; b < s; b++) if (occ[x + a + ',' + (y + b)]) return false;
        return true;
      },
      px = 1,
      py = 1,
      found = false;
    for (var y = 1; y < rows - s && !found; y++)
      for (var x = 1; x < cols - s && !found; x++)
        if (free(x, y)) {
          px = x;
          py = y;
          found = true;
        }
    var nt = { m: mi, x: px, y: py, s: s },
      ft0 = s === 1 ? footOf(enc.mons[mi]) : '';
    if (ft0) nt.f = ft0;
    enc.toks.push(nt);
    selTok = enc.toks.length - 1;
    touch();
    drawXp();
    drawTpl();
    drawRoster();
    drawBoard();
    drawSel();
  }
  /* 맵툴 파일 불러오기: .rpmap → 조우(맵 · 격자 · 몬스터 · 자리), .rptok → 지금 조우에 몬스터 한 마리. at 은 판 위 떨어뜨린 칸 */
  async function importMt(files, at) {
    var I = window.D4EMonIn,
      L = (files || []).filter(function (f) {
        return f && I && (I.isTok(f) || I.isMap(f));
      });
    if (!L.length) return false;
    if (monEdit) {
      alert('몬스터를 고치는 중에는 불러올 수 없어요.');
      return true;
    }
    for (var i = 0; i < L.length; i++) {
      var f = L[i];
      try {
        if (I.isMap(f)) {
          var r = await I.mapFile(f);
          if (
            enc &&
            (enc.toks.length || mapUrl) &&
            !confirm('지금 조우를 두고 「' + f.name + '」을(를) 새 조우로 열까요? 저장하지 않은 것은 사라져요.')
          )
            continue;
          enc = blank();
          enc.name = r.name || '불러온 조우';
          mapUrl = '';
          mapDirty = false;
          selTok = -1;
          pickDefault();
          var k = 1;
          if (r.mapFile) {
            try {
              var mp = await readMap(r.mapFile);
              mapUrl = mp.url;
              enc.w = mp.w;
              enc.h = mp.h;
              k = mp.k || 1;
              mapDirty = true;
            } catch (e) {
              msg('맵 그림은 읽지 못했어요: ' + e.message);
            }
          }
          enc.cell = Math.max(8, Math.round(r.cell * k));
          enc.ox = Math.round(r.ox * k);
          enc.oy = Math.round(r.oy * k);
          enc.ms = 1;
          r.mons.forEach(function (m) {
            m.src = 'maptool';
            M().fill(m);
            enc.mons.push(m);
          });
          var g = gridN();
          r.toks.forEach(function (t) {
            enc.toks.push({ m: t.m, x: Math.max(0, Math.min(g.x - t.s, t.x)), y: Math.max(0, Math.min(g.y - t.s, t.y)), s: t.s });
          });
          if (!r.mapFile) {
            var mx = 10,
              my = 8;
            enc.toks.forEach(function (t) {
              mx = Math.max(mx, t.x + t.s + 1);
              my = Math.max(my, t.y + t.s + 1);
            });
            enc.w = mx * enc.cell;
            enc.h = my * enc.cell;
          }
          dirty = true;
          render();
          msg(
            '「' +
              f.name +
              '」에서 맵' +
              (r.mapFile ? '' : '(그림 없음)') +
              '과 몬스터 ' +
              r.mons.length +
              '종 ' +
              r.toks.length +
              '마리를 불러왔어요. 저장을 눌러야 남아요.'
          );
        } else {
          if (!enc) {
            enc = blank();
            mapUrl = '';
            mapDirty = false;
            selTok = -1;
            pickDefault();
            render();
          }
          var o = await I.tokenFile(f),
            snap = o.m;
          snap.src = 'maptool';
          M().fill(snap);
          delete snap.id;
          var key = JSON.stringify([snap.n, snap.lv, snap.hp, snap.xp]);
          var mi = enc.mons.findIndex(function (x) {
            return JSON.stringify([x.n, x.lv, x.hp, x.xp]) === key;
          });
          if (mi < 0) {
            enc.mons.push(snap);
            mi = enc.mons.length - 1;
          }
          addMon(null, mi);
          if (at) {
            var tk = enc.toks[enc.toks.length - 1],
              g2 = gridN();
            tk.x = Math.max(0, Math.min(g2.x - tk.s, at.x));
            tk.y = Math.max(0, Math.min(g2.y - tk.s, at.y));
            drawBoard();
          }
          msg('「' + snap.n + '」을(를) 토큰에서 불러와 올렸어요.');
        }
      } catch (e) {
        msg(f.name + ': ' + e.message);
      }
    }
    return true;
  }
  function cellAt(ev) {
    var bd = $('encBoard');
    if (!bd || !enc) return null;
    var r = bd.getBoundingClientRect(),
      c = Math.max(8, +enc.cell || 50);
    return { x: Math.floor(((ev.clientX - r.left) / zoom - (enc.ox || 0)) / c), y: Math.floor(((ev.clientY - r.top) / zoom - (enc.oy || 0)) / c) };
  }
  /* 올린 몬스터 고치기: 화면 가운데 큰 편집 창 */
  function openModal() {
    closeModal();
    var md = document.createElement('div');
    md.id = 'encModal';
    md.className = 'encmodal';
    md.innerHTML = '<div class="encmodal-box"><div id="encEditBox"></div></div>';
    $('tab-mon').appendChild(md);
    document.body.classList.add('noscroll');
  }
  function closeModal() {
    var md = $('encModal');
    if (md) md.remove();
    document.body.classList.remove('noscroll');
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && $('encModal')) {
      var c = document.querySelector('#encEditBox [data-mact="cancel"]');
      if (c) c.click();
    }
  });
  /* 끌어서 옮기기(마우스 · 손가락) */
  var drag = null;
  function wire() {
    var root = $('tab-mon');
    if (!root || root._ew) return;
    root._ew = 1;
    FOLD.wire($('encWrap'), foldHost);
    root.addEventListener('click', async function (ev) {
      var t = ev.target,
        mv = t.closest('[data-mview]');
      if (mv) {
        view = mv.getAttribute('data-mview');
        localStorage.setItem('d4e_monview', view);
        sync();
        return;
      }
      if (!t.closest('#encWrap')) return;
      if (!enc && FOLD.handle(t)) return;
      if (enc && D4EEncGimEd.open(t, enc, setNote)) return;
      if (enc && D4EEncMemo.handle(t, enc)) return;
      var tdel = t.closest('[data-tsdel]');
      if (tdel) {
        if (!Array.isArray(enc.tsl)) tplCopy();
        enc.tsl.splice(+tdel.getAttribute('data-tsdel'), 1);
        touch();
        drawTpl();
        return;
      }
      if (t.id === 'encTsAdd') {
        if (!Array.isArray(enc.tsl)) tplCopy();
        (enc.tsl = enc.tsl || []).push([1, ['Soldier'], 0]);
        touch();
        drawTpl();
        return;
      }
      if (t.id === 'encTsReset') {
        tplCopy();
        touch();
        drawTpl();
        return;
      }
      if (t.id === 'encTplNew') {
        tplForm = { mode: 'new', n: '', d: '' };
        drawTpl();
        var fn = $('encTfN');
        if (fn) fn.focus();
        return;
      }
      if (t.id === 'encTplSaveAs') {
        var cc = tplCur();
        tplForm = {
          mode: 'as',
          n: cc ? (cc.gone ? '' : cc.my ? cc.t.n + ' (고침)' : cc.t.n + ' · ' + cc.t.v[cc.i][0] + ' (고침)') : '',
          d: cc && !cc.gone ? cc.t.d : ''
        };
        drawTpl();
        var fn2 = $('encTfN');
        if (fn2) {
          fn2.focus();
          fn2.select();
        }
        return;
      }
      if (t.id === 'encTplRen') {
        var cr = tplCur();
        if (cr && cr.my) {
          tplForm = { mode: 'ren', n: cr.my.n, d: cr.my.d || '' };
          drawTpl();
        }
        return;
      }
      if (t.id === 'encTfNo') {
        tplForm = null;
        drawTpl();
        return;
      }
      if (t.id === 'encTfOk') {
        tplSaveForm();
        return;
      }
      if (t.id === 'encTplOver') {
        var co = tplCur();
        if (co && co.my) {
          co.my.slots = JSON.parse(JSON.stringify(tplSlots()));
          co.my.at = Date.now();
          tplPut(co.my).then(function () {
            tplCopy();
            drawTpl();
            msg('「' + co.my.n + '」 틀에 저장했어요');
          });
        }
        return;
      }
      if (t.id === 'encTplDel') {
        var cd = tplCur();
        if (cd && cd.my && confirm('「' + cd.my.n + '」 틀을 지울까요? 팀 모두의 목록에서 사라져요. 이 틀로 짠 조우의 칸은 그대로 남아요.')) {
          D4EShare.del(cd.my.id, TPLKIND).catch(function () {});
          myTpl = myTpl.filter(function (x) {
            return x !== cd.my;
          });
          drawTpl();
          msg('틀을 지웠어요');
        }
        return;
      }
      var tg = t.closest('[data-tplgo]');
      if (tg) {
        tplPick(+tg.getAttribute('data-tplgo'));
        return;
      }
      var ts = t.closest('[data-tplslot]');
      if (ts && !t.closest('input,select,label')) {
        tplPick(+ts.getAttribute('data-tplslot'));
        return;
      }
      if (ts) return;
      var row = t.closest('[data-eid]'),
        am = t.closest('[data-addm]'),
        more = t.closest('[data-more]');
      var ed = t.closest('[data-edel]');
      if (ed) {
        if (await delEnc(ed.getAttribute('data-edel'))) render();
        return;
      }
      if (t.closest('#encXpTog')) {
        xpOpen = !xpOpen;
        drawXp();
        return;
      }
      if (t.id === 'encMapIn') {
        $('encMapInFile').click();
        return;
      }
      if (t.id === 'encTokIn') {
        $('encTokInFile').click();
        return;
      }
      if (t.id === 'encNew') {
        newEnc({});
      } else if (row) open(row.getAttribute('data-eid'));
      else if (t.id === 'encBack') {
        if (dirty && !confirm('저장하지 않은 것이 있어요. 목록으로 갈까요?')) return;
        enc = null;
        render();
      } else if (am) addMon(am.getAttribute('data-addm'));
      else if (more) addMon(null, more.getAttribute('data-more'));
      else if (t.closest('[data-rsel]')) {
        var rk = t.closest('[data-rsel]').getAttribute('data-rsel'),
          cur = enc.toks[selTok],
          ix = [];
        enc.toks.forEach(function (x, i) {
          if (String(x.m) === rk) ix.push(i);
        });
        if (!ix.length) return;
        /* 같은 줄을 다시 누르면 그 몬스터의 다음 토큰으로 */
        selTok = cur && String(cur.m) === rk ? ix[(ix.indexOf(selTok) + 1) % ix.length] : ix[0];
        drawBoard();
        drawRoster();
        drawSel();
        var se = $('encSel');
        if (se && se.scrollIntoView) se.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else if (t.closest('[data-less]') || t.closest('[data-rdel]')) {
        if (monEdit) return;
        var all = !!t.closest('[data-rdel]'),
          lk = (t.closest('[data-rdel]') || t.closest('[data-less]')).getAttribute(all ? 'data-rdel' : 'data-less'),
          n = enc.toks.filter(function (x) {
            return String(x.m) === lk;
          }).length;
        if (all && n > 1 && !confirm('「' + enc.mons[lk].n + '」 ' + n + '마리를 모두 뺄까요?')) return;
        for (var i = enc.toks.length - 1; i >= 0; i--)
          if (String(enc.toks[i].m) === lk) {
            enc.toks.splice(i, 1);
            if (!all) break;
          }
        selTok = -1;
        touch();
        drawXp();
        drawTpl();
        drawRoster();
        drawBoard();
        drawSel();
      } else if (t.closest('[data-tshot]')) {
        shotMons([enc.toks[+t.closest('[data-tshot]').getAttribute('data-tshot')].m]);
      } else if (t.id === 'encShotAll') {
        shotMons(selKinds().ks);
      } else if (t.closest('[data-tedit]')) {
        var tk = enc.toks[+t.closest('[data-tedit]').getAttribute('data-tedit')];
        if (!tk) return;
        var mi = tk.m;
        openModal();
        if (
          M().editIn('encEditBox', enc.mons[mi], function (res) {
            monEdit = false;
            closeModal();
            if (res) {
              enc.mons[mi] = res;
              touch();
              drawXp();
              drawTpl();
              drawRoster();
              drawBoard();
              msg('「' + res.n + '」을(를) 고쳤어요. 「저장」을 눌러야 조우에 남아요.');
            }
            drawSel();
          })
        )
          monEdit = true;
        else closeModal();
      } else if (t.closest('[data-tdel]')) {
        var di = +t.closest('[data-tdel]').getAttribute('data-tdel');
        if (enc.toks[di]) {
          var dt = enc.toks[di],
            st = enc.toks[selTok];
          enc.toks.splice(di, 1);
          selTok = st && st !== dt ? enc.toks.indexOf(st) : -1;
          touch();
          drawXp();
          drawTpl();
          drawRoster();
          drawBoard();
          drawSel();
        }
      } else if (t.id === 'encDup') duplicate();
      else if (!monEdit && t.closest('.encsel [data-mpic]')) picClick(ev);
      else if (t.id === 'encMapPick') $('encMapFile').click();
      else if (t.id === 'encZi') setZoom(zoom * 1.2);
      else if (t.id === 'encZo') setZoom(zoom / 1.2);
      else if (t.id === 'encZ1') setZoom(1);
      else if (t.id === 'encFit') fit(false);
      else if (t.id === 'encFitAll') fit(true);
      else if (t.id === 'encWide') {
        wide = !wide;
        render();
        fit(false);
      } else if (t.id === 'encMapDel') {
        mapUrl = '';
        mapDirty = true;
        touch();
        drawBoard();
      } else if (t.id === 'encSave') {
        t.disabled = true;
        try {
          await save();
          render();
          msg('저장했어요.');
        } catch (e) {
          t.disabled = false;
          alert('저장하지 못했어요: ' + e.message + (mapUrl ? '\n맵 그림이 너무 크면 저장이 안 될 수 있어요.' : ''));
        }
      } else if (t.id === 'encDel') {
        if (!(await delEnc(enc.id))) return;
        enc = null;
        render();
      } else if (t.id === 'encMapOut') {
        t.disabled = true;
        msg('맵 파일을 만드는 중…');
        try {
          var out = await mapBlob();
          M().download(out.blob, M().fileName(enc.name || '조우') + '.rpmap');
          msg(
            (pcFail.length ? '일행 중 못 넣은 것: ' + pcFail.join(', ') + ' · ' : '') +
              '맵 파일을 받았어요. 토큰 ' +
              out.n +
              '개' +
              (out.map ? '와 맵 그림' : '(맵 그림 없음)') +
              '이 들어 있어요. 맵툴에서 「맵 → 맵 가져오기」로 연 뒤 GM 콘솔의 「조우 토큰 꼴 맞추기」를 한 번 눌러 주세요(맵툴이 가져온 토큰의 속성 꼴을 Basic 으로 되돌려요).'
          );
        } catch (e) {
          msg('');
          alert('맵 파일을 만들지 못했어요: ' + e.message);
        }
        t.disabled = false;
      } else if (t.id === 'encTok') {
        if (!enc.toks.length) {
          msg('판에 올린 몬스터가 없어요.');
          return;
        }
        t.disabled = true;
        msg('토큰을 만드는 중…');
        try {
          await window.D4EMt.loadZip();
          var zip = new window.JSZip(),
            used = {};
          for (var ti = 0; ti < enc.toks.length; ti++) {
            var tok = enc.toks[ti],
              nm = label(ti),
              fname = M().fileName(nm),
              k = fname,
              c = 2;
            while (used[k]) k = fname + '_' + c++;
            used[k] = 1;
            zip.file(
              k + '.rptok',
              await M().tokenBlob(enc.mons[tok.m], nm, tok.f || Math.max(1, Math.min(4, tok.s || 1)), tok.ov ? 1 : 0, tok.ovsz || '')
            );
          }
          M().download(await zip.generateAsync({ type: 'blob' }), M().fileName(enc.name || 'encounter') + '_tokens.zip');
          msg('토큰 ' + enc.toks.length + '개를 묶어서 받았어요. 압축을 풀어 맵 위로 끌어다 놓으면 돼요.');
        } catch (e) {
          msg('만들지 못했어요: ' + e.message);
        }
        t.disabled = false;
      }
    });
    root.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!enc || !t.closest || !t.closest('#encWrap')) return;
      if (t.hasAttribute && t.hasAttribute('data-tov')) {
        var ot = enc.toks[+t.getAttribute('data-tov')];
        if (!ot) return;
        delete ot.ov;
        delete ot.ovsz;
        if (t.value) {
          ot.ov = 1;
          if (t.value !== '보통') ot.ovsz = t.value;
        }
        touch();
        drawBoard();
        return;
      }
      if (t.hasAttribute && t.hasAttribute('data-tsize')) {
        var zt = enc.toks[+t.getAttribute('data-tsize')],
          zz = SIZES.filter(function (q) {
            return q[0] === t.value;
          })[0];
        if (!zt || !zz) return;
        zt.s = zz[2];
        if (zz[0] === 'T' || zz[0] === 'S') zt.f = zz[0];
        else delete zt.f;
        var zg = gridN();
        zt.x = Math.max(0, Math.min(zg.x - zt.s, zt.x));
        zt.y = Math.max(0, Math.min(zg.y - zt.s, zt.y));
        touch();
        drawBoard();
        drawSel();
        return;
      }
      if (t.id === 'encMs') setMs((+t.value || 100) / 100);
      else if (t.id === 'encCols') {
        var n = Math.max(2, Math.round(+t.value || 0)),
          c = Math.max(8, +enc.cell || 50);
        if (n) setMs((n * c + 1) / Math.max(50, (enc.w || 1000) - (enc.ox || 0) / (+enc.ms || 1)));
      }
    });
    root.addEventListener('input', function (ev) {
      var t = ev.target;
      if (!enc || !t.closest('#encWrap')) return;
      if (t.id === 'encName') {
        enc.name = t.value;
        touch();
      } else if (t.id === 'encPn') {
        enc.pn = +t.value || 4;
        touch();
        drawXp();
        drawTpl();
      } else if (t.id === 'encPlv') {
        enc.plv = +t.value || 1;
        touch();
        drawXp();
        drawTpl();
        if (pickAuto) {
          pickDefault();
          if ($('encLo')) $('encLo').value = pickLo;
          if ($('encHi')) $('encHi').value = pickHi;
          drawPick();
        }
      } else if (t.id === 'encCell') {
        enc.cell = Math.max(8, +t.value || 50);
        touch();
        drawBoard();
        showN();
      } else if (t.id === 'encOx') {
        enc.ox = +t.value || 0;
        touch();
        drawBoard();
        showN();
      } else if (t.id === 'encOy') {
        enc.oy = +t.value || 0;
        touch();
        drawBoard();
        showN();
      } else if (t.id === 'encZoom') {
        setZoom(+t.value || 1);
      } else if (t.id === 'encQ') {
        pickQ = t.value;
        drawPick();
      } else if (t.id === 'encLo') {
        pickLo = t.value;
        pickAuto = false;
        drawPick();
      } else if (t.id === 'encHi') {
        pickHi = t.value;
        pickAuto = false;
        drawPick();
      }
    });
    root.addEventListener('input', function (ev) {
      if (enc && ev.target.id === 'encNote') {
        enc.note = ev.target.value;
        touch();
      }
    });
    var useMap = function (f) {
      if (!f || !enc) return;
      if (!/^image\//.test(f.type || '') && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '')) {
        msg('그림 파일만 올릴 수 있어요.');
        return;
      }
      msg('그림을 읽는 중…');
      readMap(f).then(
        function (r) {
          mapUrl = r.url;
          enc.w = r.w;
          enc.h = r.h;
          enc.ms = 1;
          mapDirty = true;
          touch();
          drawBoard();
          showN();
          fit(false);
          msg(
            '맵을 올렸어요 (' +
              r.w +
              '×' +
              r.h +
              (r.k < 1 ? ', 줄임' : '') +
              '). 「한 칸」 크기와 밀기로 격자를 그림에 맞추고, 칸이 너무 많으면 「맵 크기」나 「가로 칸」으로 줄여 주세요.'
          );
        },
        function (e) {
          msg('그림을 읽지 못했어요: ' + e.message);
        }
      );
    };
    root.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!enc && t.id !== 'encMapInFile') return;
      if (t.id === 'encMapInFile') {
        var mf = t.files && t.files[0];
        t.value = '';
        importMt([mf]);
      } else if (t.id === 'encTokInFile') {
        var fl = Array.prototype.slice.call(t.files || []);
        t.value = '';
        importMt(fl);
      } else if (t.id === 'encMapFile') {
        useMap(t.files && t.files[0]);
        t.value = '';
      } else if (t.id === 'encRole') {
        pickRole = t.value;
        drawPick();
      } else if (t.id === 'encTplSel') {
        enc.tpl = t.value;
        tplCopy();
        touch();
        drawTpl();
      } else if (t.getAttribute && t.getAttribute('data-tsf')) {
        var tf = t.getAttribute('data-tsf').split(':');
        tplSet(+tf[0], +tf[1], t.value);
      }
    });
    /* 맵 그림을 판 위로 끌어다 놓기 */
    var overBoard = function (ev) {
        return enc && ev.target.closest && ev.target.closest('.encboardwrap');
      },
      hasFile = function (ev) {
        var dt = ev.dataTransfer;
        return dt && Array.prototype.indexOf.call(dt.types || [], 'Files') >= 0;
      };
    /* 그림을 토큰 위나 고른 몬스터 칸에 놓으면 그 몬스터 그림, 판의 빈 곳에 놓으면 맵 */
    var monZone = function (ev) {
      if (!enc || monEdit || !ev.target.closest) return -1;
      var tk = ev.target.closest('.etok');
      if (tk) {
        var t = enc.toks[+tk.getAttribute('data-ti')];
        return t ? t.m : -1;
      }
      var sb = ev.target.closest('.encsel');
      if (sb) {
        var st2 = enc.toks[+sb.getAttribute('data-ti')];
        return st2 ? st2.m : -1;
      }
      return -1;
    };
    var mtFiles = function (ev) {
      var dt = ev.dataTransfer,
        I = window.D4EMonIn;
      if (!dt || !I) return [];
      return Array.prototype.slice.call(dt.files || []).filter(function (f) {
        return I.isTok(f) || I.isMap(f);
      });
    };
    root.addEventListener('dragover', function (ev) {
      var w = ev.target.closest && ev.target.closest('#encWrap');
      if (!w || !hasFile(ev) || overBoard(ev) || monZone(ev) >= 0) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
    });
    root.addEventListener(
      'drop',
      function (ev) {
        if (!ev.target.closest || !ev.target.closest('#encWrap')) return;
        var L = mtFiles(ev);
        if (!L.length) return;
        ev.preventDefault();
        ev.stopPropagation();
        root.querySelectorAll('.encboardwrap.drop').forEach(function (x) {
          x.classList.remove('drop');
        });
        importMt(L, overBoard(ev) ? cellAt(ev) : null);
      },
      true
    );
    root.addEventListener(
      'dragover',
      function (ev) {
        if (monZone(ev) < 0 || !M().dragOk(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        ev.dataTransfer.dropEffect = 'copy';
      },
      true
    );
    root.addEventListener(
      'drop',
      function (ev) {
        var mi = monZone(ev),
          slot = ev.target;
        if (mi < 0 || !M().dragOk(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        root.querySelectorAll('.encboardwrap.drop').forEach(function (x) {
          x.classList.remove('drop');
        });
        M()
          .dropFile(ev)
          .then(function (file) {
            return takeImgFor(enc.mons[mi], file, slot);
          })
          .catch(M().imgFail);
      },
      true
    );
    root.addEventListener('dragover', function (ev) {
      var w = overBoard(ev);
      if (!w || !hasFile(ev)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
      w.classList.add('drop');
    });
    root.addEventListener('dragleave', function (ev) {
      var w = ev.target.closest && ev.target.closest('.encboardwrap');
      if (w && !w.contains(ev.relatedTarget)) w.classList.remove('drop');
    });
    root.addEventListener('drop', function (ev) {
      var w = overBoard(ev);
      if (!w || !hasFile(ev)) return;
      ev.preventDefault();
      w.classList.remove('drop');
      useMap(ev.dataTransfer.files && ev.dataTransfer.files[0]);
    });
    root.addEventListener('pointerdown', function (ev) {
      var el = ev.target.closest('.etok');
      if (!el && enc && ev.pointerType !== 'touch' && ev.button === 0) {
        var w = ev.target.closest('.encboardwrap');
        if (w && (w.scrollWidth > w.clientWidth || w.scrollHeight > w.clientHeight)) {
          pan = { w: w, sx: ev.clientX, sy: ev.clientY, l: w.scrollLeft, t: w.scrollTop };
          w.classList.add('panning');
          try {
            w.setPointerCapture(ev.pointerId);
          } catch (e) {}
          ev.preventDefault();
        }
        return;
      }
      if (!el || !enc || monEdit) return;
      var i = +el.getAttribute('data-ti'),
        t = enc.toks[i];
      if (!t) return;
      ev.preventDefault();
      selTok = i;
      drag = { i: i, sx: ev.clientX, sy: ev.clientY, x0: t.x, y0: t.y, el: el, moved: false };
      try {
        el.setPointerCapture(ev.pointerId);
      } catch (e) {}
      root.querySelectorAll('.etok.on').forEach(function (x) {
        x.classList.remove('on');
      });
      el.classList.add('on');
      placeNameTag();
    });
    root.addEventListener('pointermove', function (ev) {
      if (pan) {
        pan.w.scrollLeft = pan.l - (ev.clientX - pan.sx);
        pan.w.scrollTop = pan.t - (ev.clientY - pan.sy);
        return;
      }
      if (!drag) return;
      var c = Math.max(8, +enc.cell || 50),
        dx = (ev.clientX - drag.sx) / zoom,
        dy = (ev.clientY - drag.sy) / zoom,
        t = enc.toks[drag.i];
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      var nx = drag.x0 + Math.round(dx / c),
        ny = drag.y0 + Math.round(dy / c);
      if (nx !== t.x || ny !== t.y) {
        t.x = nx;
        t.y = ny;
        drag.el.style.left = (enc.ox || 0) + nx * c + 'px';
        drag.el.style.top = (enc.oy || 0) + ny * c + 'px';
      }
    });
    root.addEventListener(
      'wheel',
      function (ev) {
        var w = ev.target.closest && ev.target.closest('.encboardwrap');
        if (!w || !enc || ev.shiftKey) return;
        ev.preventDefault();
        if (!ev.deltaY) return;
        var r = w.getBoundingClientRect(),
          k = Math.min(1.25, Math.pow(1.0015, Math.min(160, Math.abs(ev.deltaY) * (ev.deltaMode === 1 ? 33 : 1))));
        setZoom(zoom * (ev.deltaY < 0 ? k : 1 / k), { x: ev.clientX - r.left, y: ev.clientY - r.top });
      },
      { passive: false }
    );
    var pan = null;
    var up = function () {
      if (pan) {
        pan.w.classList.remove('panning');
        pan = null;
        return;
      }
      if (!drag) return;
      if (drag.moved) touch();
      drag = null;
      placeNameTag();
      drawSel();
      drawRoster();
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    wirePickDrag(root);
    wireKeys();
  }
  /* ---------- 일행(PC) 배치 (2026-11-24) ----------
   * enc.pcs = [{ id: 시트 id, n: 이름, x, y }]. 그림은 저장하지 않고 열 때마다 팀 목록에서 읽는다. */
  var pcImg = {},
    pcDrag = null,
    pcWired = false;
  var pcImgAsked = false;
  function drawPcs() {
    var bd = $('encBoard');
    if (!bd || !enc) return;
    if ((enc.pcs || []).length && !pcImgAsked && window.D4EApp && D4EApp.teamPcs) {
      pcImgAsked = true;
      D4EApp.teamPcs().then(
        function (L) {
          L.forEach(function (s) {
            pcImg[s.id] = s.tok;
          });
          drawPcs();
        },
        function () {}
      );
    }
    bd.querySelectorAll('.epc').forEach(function (x) {
      x.remove();
    });
    var c = Math.max(8, +enc.cell || 50);
    (enc.pcs || []).forEach(function (p, i) {
      var d = document.createElement('div');
      d.className = 'etok epc';
      d.setAttribute('data-pi', i);
      d.title = p.n + ' (PC)';
      d.style.cssText =
        'left:' +
        ((enc.ox || 0) + p.x * c) +
        'px;top:' +
        ((enc.oy || 0) + p.y * c) +
        'px;width:' +
        c +
        'px;height:' +
        c +
        'px;background:' +
        (pcImg[p.id] ? 'url(' + pcImg[p.id] + ') center/cover ' : '') +
        '#2f6aa3;font-size:' +
        Math.max(9, Math.round(c * 0.26)) +
        'px';
      d.innerHTML = '<span' + (pcImg[p.id] ? ' class="cap"' : '') + '>' + esc(p.n) + '</span>';
      bd.appendChild(d);
    });
    wirePcs();
  }
  async function addPcs() {
    var L;
    try {
      L = await D4EApp.teamPcs();
    } catch (e) {
      msg('팀 시트를 읽지 못했어요: ' + e.message);
      return;
    }
    if (!L.length) {
      msg('팀에 올라온 시트가 없어요. 「팀 시트」 탭에서 팀을 먼저 골라 주세요.');
      return;
    }
    if (L.length > 8) {
      msg('시트가 ' + L.length + '장이에요. 「팀 시트」 탭에서 팀을 하나 고른 뒤 다시 눌러 주세요.');
      return;
    }
    enc.pcs = enc.pcs || [];
    var g = gridN(),
      k = 0;
    L.forEach(function (s) {
      pcImg[s.id] = s.tok;
      if (
        enc.pcs.some(function (p) {
          return p.id === s.id;
        })
      )
        return;
      enc.pcs.push({ id: s.id, n: s.name, x: Math.min(g.x - 1, 1 + enc.pcs.length), y: Math.max(0, g.y - 2) });
      k++;
    });
    if (k) touch();
    render();
    msg(k ? '일행 ' + k + '명을 판 아래쪽에 올렸어요. 끌어서 시작 자리에 놓아 주세요.' : '일행은 이미 다 올라와 있어요.');
  }
  function wirePcs() {
    if (pcWired) return;
    var root = $('tab-mon');
    if (!root) return;
    pcWired = true;
    root.addEventListener(
      'pointerdown',
      function (ev) {
        var el = ev.target.closest && ev.target.closest('.epc');
        if (!el || !enc) return;
        ev.stopPropagation();
        ev.preventDefault();
        var p = enc.pcs[+el.getAttribute('data-pi')];
        if (!p) return;
        pcDrag = { p: p, el: el, sx: ev.clientX, sy: ev.clientY, x0: p.x, y0: p.y, moved: false };
        try {
          el.setPointerCapture(ev.pointerId);
        } catch (e) {}
      },
      true
    );
    root.addEventListener(
      'pointermove',
      function (ev) {
        if (!pcDrag) return;
        ev.stopPropagation();
        var c = Math.max(8, +enc.cell || 50),
          g = gridN(),
          nx = Math.max(0, Math.min(g.x - 1, pcDrag.x0 + Math.round((ev.clientX - pcDrag.sx) / zoom / c))),
          ny = Math.max(0, Math.min(g.y - 1, pcDrag.y0 + Math.round((ev.clientY - pcDrag.sy) / zoom / c)));
        if (nx !== pcDrag.p.x || ny !== pcDrag.p.y) {
          pcDrag.p.x = nx;
          pcDrag.p.y = ny;
          pcDrag.moved = true;
          pcDrag.el.style.left = (enc.ox || 0) + nx * c + 'px';
          pcDrag.el.style.top = (enc.oy || 0) + ny * c + 'px';
        }
      },
      true
    );
    var pup = function (ev) {
      if (!pcDrag) return;
      ev.stopPropagation();
      if (pcDrag.moved) touch();
      pcDrag = null;
    };
    root.addEventListener('pointerup', pup, true);
    root.addEventListener('pointercancel', pup, true);
    root.addEventListener(
      'click',
      function (ev) {
        var t = ev.target;
        if (!enc || !t || !t.id) return;
        if (t.id === 'encPcAdd') {
          ev.stopPropagation();
          addPcs();
        } else if (t.id === 'encPcClr') {
          ev.stopPropagation();
          enc.pcs = [];
          touch();
          render();
        }
      },
      true
    );
  }

  /* ---------- 12-08 망령 「조우메이커 UI도 기능도 싹 다 검토해서 개선」 ----------
   * 조우 목록 카드(작은 그림) · XP 막대와 역할 구성 · 목록에서 판으로 끌어 올리기 · 자판 · 토큰 그림 · 조우 메모 · 복사 */
  function redrawAll() {
    touch();
    drawXp();
    drawTpl();
    drawRoster();
    drawBoard();
    drawSel();
  }

  /* 조우 목록: 저장할 때 만든 작은 그림(e.th)과 난이도를 카드로 */
  var DIFF_CLASS = { '쉬움': 'easy', '보통': 'std', '어려움': 'hard', '매우 위험': 'dead' };
  function listCard(e) {
    var b = budgetOf(e);
    var meta = '일행 ' + (e.pn || 4) + '명 · ' + (e.plv || 1) + '레벨 · 몬스터 ' + foeCount(e) + '마리';
    var thumb = e.th
      ? '<img src="' + esc(e.th) + '" alt="" draggable="false">'
      : '<span>' + (e.hasMap ? '저장하면 그림이 생겨요' : '맵 없음') + '</span>';
    return (
      '<div class="enccard" draggable="true" data-eid="' +
      esc(e.id) +
      '"><div class="enccard-th">' +
      thumb +
      '</div>' +
      '<div class="enccard-b"><b>' +
      esc(e.name || '이름 없음') +
      '</b><span>' +
      meta +
      '</span>' +
      '<span>' +
      (b.lab ? '<em class="d ' + DIFF_CLASS[b.lab] + '">' + b.lab + ' · XP ' + b.tot.toLocaleString() + '</em>' : '') +
      (e.by ? ' ' + esc(e.by) : '') +
      '</span><span class="enccard-f"><small>' +
      whenText(e.at) +
      '</small>' +
      FOLD.moveHtml(e) +
      '<button class="mini ghost" data-edel="' +
      esc(e.id) +
      '" title="이 조우 지우기">지우기</button></span></div></div>'
    );
  }
  /* 폴더 화면(js/enc_fold.js)이 목록을 읽고 고칠 때 쓰는 것 */
  var foldHost = {
    list: function () {
      return list;
    },
    replace: function (d) {
      list = list.map(function (x) {
        return x.id === d.id ? d : x;
      });
    },
    render: render,
    msg: msg
  };

  /* 토큰 그림을 미리 읽어 둔다: 몬스터 번호 → 그림. 바깥 주소 그림은 캔버스를 못 쓰게 만들어서 빼고 점으로 그린다 */
  function tokenPics() {
    var pics = {};
    return Promise.all(
      enc.mons.map(function (m, i) {
        var src = D4EMonPic.srcOf(m);
        if (!/^data:image\//.test(src)) return null;
        var im = new Image();
        im.src = src;
        return im.decode().then(
          function () {
            pics[i] = im;
          },
          function () {}
        );
      })
    ).then(function () {
      return pics;
    });
  }
  /* 맵과 토큰 자리를 320px 그림으로(목록 카드용). 토큰 그림이 있으면 얼굴을, 없으면 역할 색 점을. 맵이 없으면 격자 바탕 */
  async function makeThumb() {
    var pics = await tokenPics();
    return new Promise(function (done) {
      var W = bw(),
        H = bh(),
        k = 320 / W,
        cell = Math.max(8, +enc.cell || 50);
      var cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      cv.width = 320;
      cv.height = Math.max(120, Math.min(320, Math.round(H * k)));
      var finish = function () {
        var dot = function (cx, cy, size, color, pic, shape) {
          var rad = Math.max(pic ? 9 : 3, (size * cell * k) / 2);
          if (pic && shape === 'standee') return x.drawImage(pic, cx - rad, cy - rad, rad * 2, rad * 2);
          x.beginPath();
          if (shape === 'square') x.rect(cx - rad, cy - rad, rad * 2, rad * 2);
          else x.arc(cx, cy, rad, 0, 7);
          x.fillStyle = color;
          x.fill();
          if (pic) {
            x.save();
            x.clip();
            x.drawImage(pic, cx - rad, cy - rad, rad * 2, rad * 2);
            x.restore();
          }
          x.lineWidth = 1;
          x.strokeStyle = '#fff';
          x.stroke();
        };
        enc.toks.forEach(function (t) {
          var s = t.s || 1,
            m = enc.mons[t.m] || {};
          dot(
            ((enc.ox || 0) + (t.x + s / 2) * cell) * k,
            ((enc.oy || 0) + (t.y + s / 2) * cell) * k,
            s,
            M().ROLE_COL[m.role] || '#555',
            pics[t.m],
            D4EMonPic.shapeOf(m)
          );
        });
        (enc.pcs || []).forEach(function (pc) {
          dot(((enc.ox || 0) + (pc.x + 0.5) * cell) * k, ((enc.oy || 0) + (pc.y + 0.5) * cell) * k, 1, '#2f6aa3');
        });
        done(cv.toDataURL('image/jpeg', 0.72));
      };
      x.fillStyle = '#d9d4c6';
      x.fillRect(0, 0, cv.width, cv.height);
      if (!mapUrl) return finish();
      var im = new Image();
      im.onload = function () {
        x.drawImage(im, 0, 0, 320, H * k);
        finish();
      };
      im.onerror = finish;
      im.src = mapUrl;
    });
  }

  /* XP 막대(기준 대비)와 역할 구성 */
  function xpExtra(b) {
    var pct = b.target ? Math.round((b.tot / b.target) * 100) : 0,
      cnt = {},
      order = [];
    enc.toks.forEach(function (t) {
      var m = enc.mons[t.m] || {};
      var key = isProp(m)
        ? '물체'
        : m.tier === 'Minion' || m.role === 'Minion'
          ? '하수인'
          : (m.tier === 'Elite' ? '정예 ' : m.tier === 'Solo' ? '단독 ' : '') + (M().ROLE_KO[m.role] || m.role || '?');
      if (!cnt[key]) order.push(key);
      cnt[key] = (cnt[key] || 0) + 1;
    });
    var mix = order
      .map(function (k) {
        return k + ' ' + cnt[k];
      })
      .join(' · ');
    return (
      '<span class="encbar" title="XP 합계 ÷ 기준 = ' +
      pct +
      '%"><small>기준 대비 ' +
      pct +
      '%</small><i><u style="width:' +
      Math.min(100, pct / 1.5) +
      '%" class="' +
      (pct < 75 ? 'easy' : pct <= 125 ? 'std' : pct <= 175 ? 'hard' : 'dead') +
      '"></u></i></span>' +
      (mix ? '<span class="encmix"><small>구성</small><b>' + esc(mix) + '</b></span>' : '')
    );
  }

  /* 이 조우를 베껴 새 조우로: 저장 전까지는 목록에 없다 */
  function duplicate() {
    if (dirty && !confirm('저장하지 않은 것이 있어요. 지금 화면 그대로 복사할까요?')) return;
    enc = JSON.parse(JSON.stringify(enc));
    enc.id = '';
    enc.by = '';
    enc.name = (enc.name || '조우') + ' (사본)';
    mapDirty = !!mapUrl;
    dirty = true;
    render();
    msg('사본을 열었어요. 「저장」을 눌러야 목록에 남아요.');
  }

  /* 토큰 그림: 조우에 올린 사본(enc.mons)에만 들어간다 */
  function setMonPic(m, patch) {
    if (!enc || enc.mons.indexOf(m) < 0) return;
    D4EMonPic.apply(m, patch);
    touch();
    drawBoard();
    drawSel();
    msg('「' + m.n + '」의 그림을 바꿨어요. 이 조우의 사본에만 들어가요.');
  }
  function takeImgFor(m, file, slot) {
    return D4EMonPic.take(m, file, slot).then(function (patch) {
      setMonPic(m, patch);
    });
  }
  /* 모든 몬스터를 같은 모양으로. 스탠디는 그림이 따로라 스탠디 그림이 있는 것만 바뀐다 */
  function shapeAll(shape) {
    var can = enc.mons.filter(function (m) {
      return shape !== 'standee' || m.imgSd;
    });
    can.forEach(function (m) {
      m.imgShape = shape;
    });
    touch();
    drawBoard();
    drawSel();
    var left = enc.mons.length - can.length;
    msg('몬스터 ' + can.length + '종의 모양을 바꿨어요.' + (left ? ' 스탠디 그림이 없는 ' + left + '종은 그대로예요.' : ''));
  }
  function picClick(ev) {
    var t = enc.toks[+ev.target.closest('.encsel').getAttribute('data-ti')],
      m = t && enc.mons[t.m];
    if (!m) return;
    D4EMonPic.click(
      ev,
      m,
      function (patch) {
        setMonPic(m, patch);
      },
      shapeAll
    );
  }
  function wantsImg() {
    return view === 'enc' && !!enc && !monEdit;
  }
  /* 붙여 넣은 그림: 판에서 고른 토큰의 몬스터에 */
  async function takeImg(file, slot) {
    var t = enc && enc.toks[selTok];
    if (!t) msg('그림을 넣을 토큰을 판에서 먼저 눌러 주세요.');
    else await takeImgFor(enc.mons[t.m], file, slot);
  }

  /* 목록의 몬스터를 판으로 끌어 올리기(마우스). 그냥 누르면 예전처럼 빈칸에 올라간다 */
  var pickDrag = null;
  function addMonAt(mid, cell) {
    var before = enc.toks.length;
    addMon(mid);
    if (enc.toks.length === before) return;
    var t = enc.toks[enc.toks.length - 1],
      g = gridN();
    t.x = Math.max(0, Math.min(g.x - t.s, cell.x));
    t.y = Math.max(0, Math.min(g.y - t.s, cell.y));
    drawBoard();
  }
  function wirePickDrag(root) {
    root.addEventListener('pointerdown', function (ev) {
      var row = ev.target.closest && ev.target.closest('#encPick [data-addm]');
      if (!row || !enc || ev.pointerType === 'touch' || ev.button !== 0) return;
      pickDrag = {
        id: row.getAttribute('data-addm'),
        name: (row.querySelector('b') || row).textContent,
        sx: ev.clientX,
        sy: ev.clientY,
        ghost: null
      };
    });
    document.addEventListener('pointermove', function (ev) {
      if (!pickDrag) return;
      if (!pickDrag.ghost) {
        if (Math.abs(ev.clientX - pickDrag.sx) + Math.abs(ev.clientY - pickDrag.sy) < 8) return;
        pickDrag.ghost = document.createElement('div');
        pickDrag.ghost.className = 'encghost';
        pickDrag.ghost.textContent = pickDrag.name;
        document.body.appendChild(pickDrag.ghost);
        document.body.classList.add('encdragging');
      }
      pickDrag.ghost.style.left = ev.clientX + 12 + 'px';
      pickDrag.ghost.style.top = ev.clientY + 12 + 'px';
    });
    document.addEventListener('pointerup', function (ev) {
      var d = pickDrag;
      pickDrag = null;
      if (!d || !d.ghost) return;
      d.ghost.remove();
      document.body.classList.remove('encdragging');
      pickDragged = true;
      setTimeout(function () {
        pickDragged = false;
      }, 0);
      var over = document.elementFromPoint(ev.clientX, ev.clientY);
      if (enc && over && over.closest('.encboardwrap')) addMonAt(d.id, cellAt(ev));
    });
    /* 끌고 난 뒤에 따라오는 click 은 「눌러서 올리기」로 치지 않는다 */
    root.addEventListener(
      'click',
      function (ev) {
        if (pickDragged && ev.target.closest('#encPick')) ev.stopPropagation();
      },
      true
    );
  }
  var pickDragged = false;

  /* 자판: 고른 토큰을 옮기고 · 빼고 · 한 마리 더 */
  var KEY_STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function wireKeys() {
    document.addEventListener('keydown', function (ev) {
      var root = $('tab-mon'),
        t = enc && enc.toks[selTok];
      if (!t || !root || root.hidden || view !== 'enc' || monEdit || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '') || document.querySelector('.crop-back')) return;
      var step = KEY_STEP[ev.key];
      if (step) {
        var g = gridN();
        t.x = Math.max(0, Math.min(g.x - (t.s || 1), t.x + step[0]));
        t.y = Math.max(0, Math.min(g.y - (t.s || 1), t.y + step[1]));
        touch();
        drawBoard();
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        enc.toks.splice(selTok, 1);
        selTok = -1;
        redrawAll();
      } else if (ev.key === '+' || ev.key === '=') {
        addMon(null, t.m);
      } else if (ev.key === 'Escape') {
        selTok = -1;
        drawBoard();
        drawRoster();
      } else return;
      ev.preventDefault();
    });
  }
  /* ---------- 12-15 망령 「조우 제작기 UI 개선 — 다 해봐」 ----------
   * 위 단추 줄은 이름 · 일행 · 저장만 두고 맵툴 내보내기 · 불러오기는 「맵툴 ▾」, 복사 · 지우기는 「⋯」 메뉴로.
   * 스탯 블록은 판 아래 넓은 칸에 몬스터 탭으로 한 장씩, 휴대폰 숫자 칸은 한 줄 요약, 토큰 안 글자는 짧게 */
  function topBarHtml() {
    return (
      '<div class="mbar encbar1"><button class="ghost" id="encBack">← 목록</button><input type="text" id="encName" value="' +
      esc(enc.name) +
      '" placeholder="조우 이름"><span class="encparty"><label>일행 <input type="number" id="encPn" min="1" max="10" value="' +
      esc(enc.pn) +
      '">명</label><label><input type="number" id="encPlv" min="1" max="30" value="' +
      esc(enc.plv) +
      '">레벨</label></span>' +
      '<button class="ghost" id="encPcAdd" title="지금 보고 있는 팀의 시트를 PC 토큰으로 판에 올려요. 맵 파일로 받을 때 파워와 구문이 든 진짜 PC 토큰이 그 자리에 들어가요">일행 배치</button>' +
      '<span class="sp"></span><button id="encSave"' +
      (dirty ? ' class="need"' : '') +
      '>저장</button>' +
      mtMenuHtml() +
      moreMenuHtml() +
      '<input type="file" id="encTokInFile" accept=".rptok,.rpmap" multiple hidden></div>'
    );
  }
  function mtMenuHtml() {
    return (
      '<details class="encmenu"><summary class="encmenu-b">맵툴 ▾</summary><div class="encmenu-p">' +
      '<button id="encMapOut" title="맵 그림 · 격자 · 놓은 자리 그대로 맵툴 맵 파일(.rpmap)로 받아요. 맵툴에서 「맵 → 맵 가져오기」로 열어요">맵툴 맵 받기 <small>.rpmap</small></button>' +
      '<button class="ghost" id="encTok" title="올린 몬스터를 맵툴 토큰(.rptok) 묶음으로 받아요">토큰 묶음 받기 <small>.zip</small></button>' +
      '<button class="ghost" id="encTokIn" title="맵툴 토큰(.rptok)을 이 조우에 올려요. 맵 파일(.rpmap)이면 새 조우로 열어요. 판 위에 끌어다 놓아도 돼요">토큰 · 맵 불러오기</button>' +
      (window.D4EMt ? '<div class="encmenu-f">' + D4EMt.fmtSelect() + '</div>' : '') +
      '</div></details>'
    );
  }
  function moreMenuHtml() {
    var items =
      '<button class="ghost" id="encShotAll" title="이 조우에 올린 몬스터의 스탯 카드를 그림 한 장에 모아요">몬스터 스탯 모두 <small>PNG</small></button>' +
      ((enc.pcs || []).length ? '<button class="ghost" id="encPcClr">일행 빼기</button>' : '') +
      (enc.id
        ? '<button class="ghost" id="encDup" title="이 조우를 그대로 베껴 새 조우를 만들어요(맵 · 배치 포함). 저장을 눌러야 남아요">복사해서 새로</button><button class="ghost danger" id="encDel">지우기</button>'
        : '');
    return items
      ? '<details class="encmenu"><summary class="encmenu-b ghost" title="더 보기">⋯</summary><div class="encmenu-p">' + items + '</div></details>'
      : '';
  }
  /* 메뉴 안 단추를 누르거나 메뉴 밖을 누르면 닫는다(고르는 칸은 빼고) */
  function closeMenus(ev) {
    document.querySelectorAll('details.encmenu[open]').forEach(function (d) {
      var inside = ev && d.contains(ev.target);
      if (!inside || (ev.target.closest('button') && d.querySelector('.encmenu-p').contains(ev.target))) d.removeAttribute('open');
    });
  }
  document.addEventListener('click', closeMenus, true);

  function zoomBarHtml() {
    return (
      '<div class="enczoom"><button class="mini ghost" id="encWide" title="맵 설정 · 몬스터 올리기 · 올린 몬스터 칸을 접어 판을 넓게 보거나 다시 펴요">' +
      (wide ? '칸 펴기' : '칸 접기') +
      '</button><span class="sp"></span><button class="mini ghost" id="encZo" title="작게">−</button><input type="range" id="encZoom" min="0.1" max="3" step="0.05" value="' +
      zoom +
      '"><button class="mini ghost" id="encZi" title="크게">+</button><button class="mini ghost" id="encZ1" title="눌러서 원래 크기(100%)로"></button>' +
      '<button class="mini ghost" id="encFit" title="판 너비에 맞추기">너비 맞춤</button><button class="mini ghost" id="encFitAll" title="맵 전체가 한눈에 보이게">전체 보기</button>' +
      '<details class="enckeys"><summary class="mini ghost" title="조작 도움말">?</summary><div class="enckeys-p">' +
      '<p><b>휠</b> 확대 · 축소 <span>Shift + 휠 = 페이지 스크롤</span></p><p><b>빈 곳 끌기</b> 보는 곳 옮기기</p>' +
      '<p><b>토큰 고른 뒤</b> 방향키 = 한 칸 · Delete = 빼기 · + = 한 마리 더 · Esc = 고르기 풀기</p>' +
      '<p><b>Ctrl+V</b> 복사한 그림을 고른 토큰에 넣기</p><p><b>목록 → 판</b> 몬스터 줄을 판으로 끌어다 놓으면 그 칸에</p>' +
      '</div></details></div>'
    );
  }

  /* 토큰 안 글자: 그림이 없으면 이름 앞부분만(NPC 같은 머리말은 뺌) + 같은 몬스터 번호. 전체 이름은 고른 토큰 아래 이름표로 */
  var NAME_HEAD = /^(NPC|npc)\s+/;
  function shortLabel(i) {
    var full = label(i),
      num = (full.match(/ (\d+)$/) || ['', ''])[1],
      base = (num ? full.slice(0, -num.length - 1) : full).replace(NAME_HEAD, ''),
      word = base.split(/\s+/)[0] || base;
    if (word.length > 4) word = word.slice(0, 3);
    return word + (num ? ' ' + num : '');
  }
  function nameTagHtml() {
    var t = enc.toks[selTok];
    if (!t) return '';
    var c = Math.max(8, +enc.cell || 50),
      s = t.s || 1;
    return (
      '<div class="etokname" style="left:' +
      ((enc.ox || 0) + (t.x + s / 2) * c) +
      'px;top:' +
      ((enc.oy || 0) + (t.y + s) * c + 3) +
      'px">' +
      esc(label(selTok)) +
      '</div>'
    );
  }

  /* 판을 다시 그리지 않고 고른 토큰이 바뀔 때(누르기 · 끌기 끝) 이름표만 옮긴다 */
  function placeNameTag() {
    var bd = $('encBoard');
    if (!bd) return;
    bd.querySelectorAll('.etokname').forEach(function (x) {
      x.remove();
    });
    bd.insertAdjacentHTML('beforeend', nameTagHtml());
  }

  /* 스탯 블록 탭: 판에 올린 몬스터 종류마다 탭 하나. 고른 토큰의 종류가 열리고, 고른 게 없으면 첫 종류 */
  function selKinds() {
    var ks = [],
      cnt = {};
    enc.toks.forEach(function (t) {
      var k = String(t.m);
      if (!cnt[k]) ks.push(k);
      cnt[k] = (cnt[k] || 0) + 1;
    });
    return { ks: ks, cnt: cnt };
  }
  function selTabsHtml(kinds, curK) {
    if (kinds.ks.length < 2) return '';
    return (
      '<div class="enctabs">' +
      kinds.ks
        .map(function (k) {
          var m = enc.mons[k] || {};
          return (
            '<button class="enctab' +
            (k === curK ? ' on' : '') +
            '" data-rsel="' +
            k +
            '" style="--rc:' +
            (M().ROLE_COL[m.role] || '#555') +
            '">' +
            esc(m.n || '?') +
            (kinds.cnt[k] > 1 ? ' <small>×' + kinds.cnt[k] + '</small>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  /* 01-01 망령 「몹 스텟시트 png 이미지 한장으로」: 한 마리면 그 카드, 여럿이면 이 조우의 몬스터를 모아 한 장으로 */
  function shotMons(keys) {
    var mons = keys.map(function (k) {
      return enc.mons[k];
    });
    D4EMonShot.open(mons, mons.length === 1 ? mons[0].n : (enc.name || '조우') + ' · 몬스터 스탯');
  }
  function selToolsHtml(i, t) {
    return (
      '<div class="mbar encseltools"><b>' +
      esc(label(i)) +
      '</b><span class="sp"></span><label class="hint" title="맵툴 토큰 크기 단계">크기 <select data-tsize="' +
      i +
      '">' +
      SIZES.map(function (z) {
        return (
          '<option value="' +
          z[0] +
          '"' +
          (sizeKey(t) === z[0] ? ' selected' : '') +
          '>' +
          z[1] +
          (z[2] > 1 ? ' ' + z[2] + '×' + z[2] : '') +
          '</option>'
        );
      }).join('') +
      '</select></label><label class="hint" title="맵툴에서 전투 중 화면 오른쪽 오버레이에 이 적을 띄워요 (보스 등). 대형 · 초대형은 웹툴 포켓몬 카드처럼 그림을 크게">오버레이 <select data-tov="' +
      i +
      '">' +
      OV_LOOK.map(function (o) {
        return '<option value="' + o[0] + '"' + (ovKey(t) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') +
      '</select></label><button class="mini" data-tedit="' +
      i +
      '" title="이 조우에 올린 사본을 고쳐요">고치기</button><button class="mini ghost" data-tshot="' +
      i +
      '" title="이 몬스터의 스탯 카드를 그림 한 장으로 받거나 복사해요">스탯 PNG</button><button class="mini ghost" data-tdel="' +
      i +
      '" title="이 토큰 하나를 판에서 빼요">빼기</button></div>'
    );
  }

  /* 조우 목록 카드에서 바로 지우기 */
  async function delEnc(id) {
    var e = list.filter(function (x) {
      return x.id === id;
    })[0];
    if (!confirm('「' + ((e && e.name) || '이 조우') + '」을(를) 지울까요? 되돌릴 수 없어요.')) return false;
    try {
      await D4EShare.del(id, KIND);
      await D4EShare.del(id, MAPKIND).catch(function () {});
      list = list.filter(function (x) {
        return x.id !== id;
      });
      return true;
    } catch (err) {
      alert('지우지 못했어요: ' + err.message);
      return false;
    }
  }
  function whenText(at) {
    if (!at) return '';
    var d = new Date(+at),
      now = new Date(),
      p2 = function (n) {
        return (n < 10 ? '0' : '') + n;
      };
    var day = d.toDateString() === now.toDateString() ? '오늘' : d.getMonth() + 1 + '-' + p2(d.getDate());
    return day + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' 고침';
  }

  /* 휴대폰: 숫자 칸들을 한 줄 요약으로 접고, 누르면 펼친다 */
  var xpOpen = false;
  function xpSumHtml(b) {
    return (
      '<button class="encxpsum" id="encXpTog" aria-expanded="' +
      xpOpen +
      '">' +
      (b.lab ? '<em class="d ' + (DIFF_CLASS[b.lab] || '') + '">' + b.lab + ' (' + (b.diff >= 0 ? '+' : '') + b.diff + ')</em> · ' : '') +
      'XP ' +
      b.tot.toLocaleString() +
      ' / ' +
      b.target.toLocaleString() +
      ' · ' +
      foeCount(enc) +
      '마리 <i>' +
      (xpOpen ? '▴' : '▾') +
      '</i></button>'
    );
  }
  window.D4EEnc = {
    openFor: openFor,
    showList: showList,
    dirty: function () {
      return !!enc && dirty;
    },
    sync: sync,
    stale: function () {
      loaded = false;
    },
    fromUrl: fromUrl,
    sumOf: sumOf,
    wantsImg: wantsImg,
    takeImg: takeImg
  };
})();
