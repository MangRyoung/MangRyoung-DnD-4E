  /* ── 조각 17_passive.js — 패시브 효과 · 홈브류 운명 ── */
  /* ---------- 패시브 효과 ----------
   * 지금 적용 중인 글로 된 효과(재주 · 글로만 된 특성 · 장비 속성 · 홈브류 · 조건부 보정)를 모아 묶음으로 보여 준다.
   * ch.pg = { groups:[{id,n}], at:{key:묶음}, hide:{key:1}, tx:{key:글}, nm:{묶음:이름}, cu:[{id,g,n,text}] } */
  var PAS_DEF = [
      ['feat', '재주'],
      ['feature', '클래스 · 종족 특성'],
      ['item', '장비'],
      ['hb', '홈브류'],
      ['cond', '조건부 보정']
    ],
    pasEdit = false;
  /* 개인 상태(2026-11-29 망령: "개인적인 건 개인 시트에 첨부, GM 아니어도 본인이 수정") — 시트의 st 칸. 구문 `부여 이름` 이 여기서 지속 · 칸 · 맵툴 동작을 읽는다 */
  var pstEditing = '';
  function pstSec(ch, mine) {
    if (!window.D4EStat) return '';
    var L = ch.st || [];
    if (!L.length && !mine) return '';
    return sec(
      'pst',
      '개인 상태 <span class="hint">' + L.length + ' · 이 캐릭터만의 상태(생명선 · 모드 …)</span>',
      D4EStat.pHtml(L, mine, pstEditing)
    );
  }
  function hxOptsHtml(ch, x, mine) {
    var po = hxOpt(x),
      ol = x.opts || [];
    if (!ol.length) return '';
    return (
      '<div class="hxo-g">' +
      ol
        .map(function (o, oi) {
          var on = po === o,
            fxv = (ch.fx || {})['p:h:' + x.id + ':' + o.id] || '';
          return (
            '<div class="hxo' +
            (on ? ' on' : '') +
            (mine ? ' can' : '') +
            '"' +
            (mine
              ? ' data-hxpick="' + esc(x.id) + '|' + esc(o.id) + '" title="' + (on ? '눌러서 고르기를 풀어요' : '눌러서 이 선택지로') + '"'
              : '') +
            '><div class="hxo-t"><i>' +
            (oi + 1) +
            '</i><b>' +
            esc(o.n) +
            '</b>' +
            (on ? '<span class="badge hxo-b">선택</span>' : '') +
            '</div>' +
            (o.flav ? '<p class="hxo-f">' + esc(o.flav) + '</p>' : '') +
            '<div class="hxo-x">' +
            esc(o.text || '').replace(/\n/g, '<br>') +
            '</div>' +
            (fxv ? '<div class="hxo-fx" title="자동화 구문">' + esc(fxv).replace(/\n/g, '<br>') + '</div>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  /* 캐릭터 홈브류 한 덩어리: 고정 능력은 이름 + 글, 선택지 있는 항목(운명)은 그 아래 카드로 바로 고르고, 본문(각주 · 용어 풀이)은 맨 아래 작게.
     edAttr = 고치기 단추 속성(만들기 칸 data-hxedit, 홈브류 탭 data-hxgo), form = 고치는 중인 항목 자리에 넣을 폼 */
  function hxPanel(ch, mine, edAttr, editing, form) {
    var L = ch.hbx || [];
    if (!L.length) return '';
    var fixed = L.filter(function (x) {
        return !(x.opts || []).length;
      }),
      opt = L.filter(function (x) {
        return (x.opts || []).length;
      });
    var edb = function (x) {
      return mine ? '<button class="mini ghost" ' + edAttr + '="' + esc(x.id) + '">고치기</button>' : '';
    };
    var one = function (x) {
      if (mine && editing === x.id && form) return form(x);
      if (!(x.opts || []).length)
        return (
          '<div class="hxp-i"><div class="hxp-n"><b>' +
          (x.step ? '<i class="hbs">' + esc(x.step) + '</i>' : '') +
          esc(x.n) +
          '</b>' +
          edb(x) +
          '</div><div class="hxp-t">' +
          esc(x.text || '').replace(/\n/g, '<br>') +
          '</div></div>'
        );
      var po = hxOpt(x);
      return (
        '<div class="hxp-o"><div class="hxp-n"><b>' +
        esc(x.n) +
        '</b><span class="hint">' +
        x.opts.length +
        '개 중 하나 · ' +
        (po ? '고른 것: <b class="hxp-pk">' + esc(po.n) + '</b>' : '아직 안 골랐어요') +
        (mine ? ' · 카드를 눌러 고르거나 풀어요' : '') +
        '</span>' +
        edb(x) +
        '</div>' +
        hxOptsHtml(ch, x, mine) +
        (x.text ? '<div class="hxp-note"><b>용어</b> ' + esc(x.text).replace(/\n/g, '<br>') + '</div>' : '') +
        '</div>'
      );
    };
    return (
      '<div class="hxp"><div class="hxp-hd"><i>✦</i>' +
      esc(ch.name || '') +
      ' 고유 능력<small>' +
      [fixed.length ? '능력 ' + fixed.length : '', opt.length ? '고르기 ' + opt.length : ''].filter(Boolean).join(' · ') +
      '</small></div><div class="hxp-bd">' +
      fixed.map(one).join('') +
      opt.map(one).join('') +
      '</div></div>'
    );
  }
  /* 선택지에 「무기 이름 [표시 이름]」 줄이 있으면 고를 때 주 무기를 바꿀지 묻는다 */
  function hxGear(x, oid) {
    if (!window.D4EFx || !cur) return;
    var t = (cur.fx || {})['p:h:' + x.id + ':' + oid],
      g = D4EFx.extras([t]).gear[0];
    if (!g) return;
    var e = db.get(g.id, 'Weapon') || db.byId[g.id];
    if (!e) {
      toast('무기 「' + g.id + '」 를 찾지 못했어요', true);
      return;
    }
    cur.eq = cur.eq || {};
    if (cur.eq.main === e.id) return;
    var cn = function (id) {
      var w = db.byId[id];
      return w ? nm(w) : '없음';
    };
    if (
      !confirm('이 선택지는 주 무기를 ' + nm(e) + (g.n ? '(「' + g.n + '」)' : '') + ' 로 바꿔요.\n지금 주 무기: ' + cn(cur.eq.main) + '\n바꿀까요?')
    )
      return;
    cur.eq.main = e.id;
    if (g.n) {
      cur.tr = cur.tr || {};
      cur.tr[e.id] = Object.assign({}, cur.tr[e.id] || {}, { n: g.n });
    }
    syncEquip();
  }
  function hxOpt(x) {
    var o = (x && x.opts) || [];
    for (var i = 0; i < o.length; i++) if (o[i].id === x.pick) return o[i];
    return null;
  }
  /* 카드 요약: 선택지가 있으면 고른 것의 글, 안 골랐으면 선택지 이름들 (본문이 각주뿐일 때 각주가 보이던 것) */
  function hxOptRow(o, fxv) {
    return (
      '<div class="hxo-row" data-oid="' +
      esc(o.id) +
      '"><div class="hx-r"><input type="text" data-ho="n" placeholder="선택지 이름" value="' +
      esc(o.n || '') +
      '"><button type="button" class="mini ghost" data-hxodel="1" title="이 선택지 지우기">×</button></div><input type="text" data-ho="flav" placeholder="분위기 글 (없어도 돼요)" value="' +
      esc(o.flav || '') +
      '"><textarea data-ho="text" placeholder="이 선택지의 효과">' +
      esc(o.text || '') +
      '</textarea><textarea data-ho="fx" class="hxo-fxin" placeholder="자동화 구문 (없어도 돼요) — 예: 상시: 보정 명중+1 전투우위 · 반죽음: 부여 생명선 · 수치 AC+1 방패 · 얻기 파워 id" spellcheck="false">' +
      esc(fxv || '') +
      '</textarea></div>'
    );
  }
  function passiveList(ch, r) {
    var T = ch.tr || {},
      out = [],
      g = function (x) {
        return glossAuto ? gsub(String(x || '')) : String(x || '');
      },
      nmOf = function (e) {
        return (T[e.id] && T[e.id].n) || e.n;
      };
    ownedOf(r, 'Feat').forEach(function (e) {
      var t = T[e.id],
        d = (t && t.f && t.f['Short Description']) || g((e.sp || {})['Short Description'] || (e.sp || {})['Benefit'] || '');
      out.push({ key: 'f:' + e.id, g: 'feat', n: nmOf(e), text: d, el: e.id });
    });
    ['Class Feature', 'Racial Trait'].forEach(function (ty) {
      ownedOf(r, ty).forEach(function (e) {
        var sp = e.sp || {};
        var mkPas = window.D4EMarks && (D4EMarks.of(e.n) || {}).pas;
        /* 표식을 발동 단추로 거는 특성(자연의 분노)은 파워가 딸려 있어도 패시브에 올린다 */ if (
          !e.body ||
          ((sp['Powers'] || sp['_DisplayPowers']) && !mkPas) ||
          /^Choose /.test(e.n)
        )
          return;
        if (
          (e.r || []).some(function (x) {
            return x[0] === 'select';
          }) &&
          String(e.body).length < 90
        )
          return;
        out.push({
          key: 'c:' + e.id,
          g: 'feature',
          n: nmOf(e),
          text: (T[e.id] && (T[e.id].body || T[e.id].t)) || g(sp['Short Description'] || e.body),
          el: e.id
        });
      });
    });
    (r.worn || []).forEach(function (e) {
      if (e.t !== 'Magic Item') return;
      var sp = e.sp || {},
        parts = [];
      ['Property', 'Critical', 'Special'].forEach(function (k) {
        if (sp[k]) parts.push((k === 'Property' ? '' : (F_KO[k] || k) + ' ') + ((T[e.id] && T[e.id].f && T[e.id].f[k]) || g(sp[k])));
      });
      /* 아르마는 글이 없어도 자동화 구문(패시브)이 있으면 한 줄 — 그래야 맵툴 패시브 탭에 단추가 생긴다 */
      if (!parts.length && D4EArma.auto(e, 'pas')) parts.push(D4EArma.auto(e, 'pas'));
      if (parts.length) out.push({ key: 'i:' + e.id, g: 'item', n: nmOf(e), text: parts.join(' · '), el: e.id });
    });
    (ch.hbx || []).forEach(function (x) {
      out.push({ key: 'h:' + x.id, g: 'hb', n: x.n, text: x.text || '' });
      var po = hxOpt(x);
      if (po) out.push({ key: 'h:' + x.id + ':' + po.id, g: 'hb', n: x.n + ' — ' + po.n, text: po.text || '' });
    });
    (ch.hb || []).forEach(function (id) {
      var e = db.byId[id];
      if (!e || (e.t === 'Power' && e.sp && e.sp['Power Usage'])) return;
      var sp = e.sp || {};
      out.push({ key: 'h:' + id, g: 'hb', n: nmOf(e), text: e.body || sp['Benefit'] || sp['Effect'] || sp['Short Description'] || '', el: id });
    });
    Object.keys(r.breakdown).forEach(function (k) {
      r.breakdown[k].forEach(function (x) {
        if (!x.cond || !x.v) return;
        var se = db.byId[x.src];
        out.push({
          key: 'k:' + k + ':' + x.src,
          g: 'cond',
          n: (x.v > 0 ? '+' : '') + x.v + ' ' + (gloss(k) || k),
          text: g(x.cond) + (se ? ' (' + se.n + ')' : ''),
          el: se ? se.id : ''
        });
      });
    });
    return out;
  }
  function passiveGroups(ch, r) {
    var pg = ch.pg || {},
      at = pg.at || {},
      hide = pg.hide || {},
      tx = pg.tx || {},
      nm2 = pg.nm || {},
      groups = PAS_DEF.map(function (d) {
        return { id: d[0], n: nm2[d[0]] || d[1], items: [] };
      }).concat(
        (pg.groups || []).map(function (x) {
          return { id: x.id, n: x.n, items: [], custom: 1 };
        })
      );
    var by = {};
    groups.forEach(function (x) {
      by[x.id] = x;
    });
    var hidden = [];
    passiveList(ch, r).forEach(function (it) {
      if (tx[it.key] != null) {
        it.orig = it.text;
        it.text = tx[it.key];
      }
      if (hide[it.key]) {
        hidden.push(it);
        return;
      }
      (by[at[it.key]] || by[it.g]).items.push(it);
    });
    (pg.cu || []).forEach(function (c) {
      (by[c.g] || groups[0]).items.push({ key: 'u:' + c.id, n: c.n, text: c.text, cu: c.id });
    });
    /* 끌어서 정한 순서(2026-11-24): go = 묶음 순서, io = 효과 순서. 목록에 없는 것은 원래 차례대로 뒤에 */
    var ord = function (arr, list, keyOf) {
      if (!list || !list.length) return arr;
      var ix = {};
      list.forEach(function (k, i) {
        ix[k] = i;
      });
      return arr
        .map(function (x, i) {
          return [x, ix[keyOf(x)] != null ? ix[keyOf(x)] : 1e6 + i];
        })
        .sort(function (p, q) {
          return p[1] - q[1];
        })
        .map(function (p) {
          return p[0];
        });
    };
    groups = ord(groups, pg.go, function (x) {
      return x.id;
    });
    groups.forEach(function (x) {
      x.items = ord(x.items, pg.io, function (it) {
        return it.key;
      });
    });
    return { groups: groups, hidden: hidden };
  }
  /* 12-05 망령 「패시브 편집 ui는 좀 잘 해봐 · 자동화 구문 추천기 · 목록도 있어야」: 묶음 편집의 효과 카드.
   * 위: 이름 · 순서 · 따로 단추 · 묶음 / 가운데: 자동화 구문 칸 + 풀이 + 추천(원문 글에서) + 자주 쓰는 줄 목록 / 아래: 설명 글(접힘) */
  var PAS_TPL = [
    [
      '발동 단추 — 누르면 나에게',
      [
        ['AC · 반사 +1 (다음 턴 끝)', '보정 AC+1,반사+1 자신'],
        ['모든 방어 +2 (다음 턴 끝)', '보정 모든방어+2 자신'],
        ['내 명중 +2 (조우 끝)', '보정 명중+2 자신 조우'],
        ['내 피해 +2 근접 (조우 끝)', '보정 피해+2 근접 자신 조우'],
        ['시프트 1칸', '시프트 1 자신'],
        ['임시 HP 5', '임시HP 5 자신'],
        ['서지 없이 회복 (서지값)', '회복 서지'],
        ['내성 굴림 +2', '내성굴림 +2'],
        ['저항 5 (다음 턴 끝)', '기타 저항 5 자신'],
        ['메모만 남기기', '메모 효과 설명']
      ]
    ],
    [
      '발동 단추 — 누르면 대상에게',
      [
        ['멍함 (다음 턴 끝)', '상태 멍함'],
        ['감속 (다음 턴 끝)', '상태 감속'],
        ['마크 (다음 턴 끝)', '상태 마크'],
        ['넘어뜨리기', '넘어뜨리기'],
        ['밀기 1칸', '밀기 1'],
        ['지속 피해 5', '지속피해 5'],
        ['대상 명중 -2 (다음 턴 끝)', '보정 명중-2 대상']
      ]
    ],
    [
      '늘 켜 두기 — 조건이 맞을 때 굴림에',
      [
        ['전투 우위면 명중 +1', '상시: 보정 명중+1 전투우위'],
        ['대상 반죽음이면 피해 +2', '상시: 보정 피해+2 대상혈흔'],
        ['대상 넘어짐이면 피해 +2', '상시: 보정 피해+2 대상넘어짐'],
        ['근접이면 피해 +1', '상시: 보정 피해+1 근접'],
        ['원거리면 명중 +1', '상시: 보정 명중+1 원거리'],
        ['돌격이면 명중 +1', '상시: 보정 명중+1 돌격'],
        ['기회 공격이면 명중 +2', '상시: 보정 명중+2 기회공격'],
        ['행동점으로 얻은 행동이면 명중 +1', '상시: 보정 명중+1 행동점수'],
        ['내가 반죽음이면 피해 +2', '상시: 보정 피해+2 자신혈흔'],
        ['맹세 대상이면 피해 +2', '상시: 보정 피해+2 맹세대상']
      ]
    ],
    [
      '저절로 걸기',
      [
        ['처음 반죽음이 될 때 상태 걸기', '반죽음: 부여 상태이름'],
        ['우선권 굴릴 때 상태 걸기', '우선권: 부여 상태이름']
      ]
    ],
    [
      '시트에만 (맵툴로 안 감)',
      [
        ['시트 수치: AC +1 (방패)', '수치 AC+1 방패'],
        ['시트 수치: 이동 +1', '수치 이동+1'],
        ['시트 수치: 우선권 +2', '수치 우선권+2'],
        ['요소 얻기 (파워 · 숙련 id)', '얻기 ID_'],
        ['변형 무기 (파이터 · 재주에서 가장 유리한 무기 형태)', '변형무기']
      ]
    ]
  ];
  var PAS_MOD_KO = {
    hit: '명중',
    dmg: '피해',
    AC: 'AC',
    Fort: '인내',
    Reflex: '반사',
    Will: '의지',
    all: '모든 방어',
    ahit: '내 명중',
    admg: '내 피해'
  };
  var PAS_DUR_KO = {
    '내성': '내성 굴림으로 끝',
    '내다음턴끝': '내 다음 턴 끝까지',
    '내다음턴시작': '내 다음 턴 시작까지',
    '대상다음턴끝': '대상의 다음 턴 끝까지',
    '대상다음턴시작': '대상의 다음 턴 시작까지',
    '내턴끝': '이번 내 턴 끝까지',
    '조우': '조우 끝까지',
    '_man': '일어날 때까지'
  };
  function pasOpKo(o) {
    var who = o.to === 's' ? '나' : '대상',
      d = o.d ? ' · ' + (PAS_DUR_KO[o.d] || o.d) : '',
      sg = function (v) {
        return (v > 0 ? '+' : '') + v;
      };
    var mods =
      o.k === 'mod'
        ? o.m
            .map(function (x) {
              return (PAS_MOD_KO[MODK_EN(x[0])] || x[0]) + ' ' + sg(x[1]);
            })
            .join(', ')
        : '';
    if (o.k === 'mod' && o.w === 'p') return (o.c ? D4EFx.condLabel(o.c) + ' → ' : '언제나 → ') + '내 굴림에 ' + mods;
    if (o.k === 'mod') return who + ' ' + mods + d;
    if (o.k === 'give') return who + '에게 「' + o.n + '」' + d;
    if (o.k === 'st') return who + '에게 ' + o.s.join(', ') + d;
    if (o.k === 'etc') return who + ': ' + o.t + d;
    if (o.k === 'sv') return '내성 굴림' + (o.b ? ' ' + sg(o.b) : '');
    if (o.k === 'thp') return who + ' 임시 HP ' + o.v;
    if (o.k === 'heal') return who + ' 회복 ' + (o.sg ? (o.ns ? '' : '원기 1 소모 · ') + '서지값' + (o.v ? ' + ' + o.v : '') : o.v);
    if (o.k === 'mv') return o.m + ' ' + (o.v || '') + '칸 (' + who + ')';
    if (o.k === 'og') return who + ' 지속 피해 ' + o.n + (o.ty ? ' ' + o.ty : '') + d;
    if (o.k === 'note') return '메모: ' + o.t;
    if (o.k === 'stat') return '시트 수치 ' + (o.raw || '').replace(/^수치\s*/, '');
    if (o.k === 'grant') return '시트에 얻기: ' + o.id;
    if (o.k === 'gear') return '고를 때 주 무기를 ' + o.id + ' 로';
    if (o.k === 'morph') return '변형 무기 (' + o.cls + ')';
    if (o.k === 'half') return '빗나가도 절반 피해';
    return o.raw || o.k;
  }
  function MODK_EN(k) {
    return (
      {
        '명중': 'hit',
        '피해': 'dmg',
        'AC': 'AC',
        'ac': 'AC',
        '인내': 'Fort',
        '반사': 'Reflex',
        '의지': 'Will',
        '모든방어': 'all',
        '내명중': 'ahit',
        '내피해': 'admg'
      }[k] || k
    );
  }
  var PAS_WHEN_KO = { e: '발동 단추', p: '늘 켜짐', b: '처음 반죽음이 될 때', i: '우선권 굴릴 때', h: '명중', m: '빗나감', c: '치명타' };
  function pasFxExplain(have) {
    if (!have || !window.D4EFx) return '';
    var pr = D4EFx.parse(have, false);
    var rows = pr.ops.map(function (o) {
      return '<li><span class="pase-w w-' + o.w + '">' + (PAS_WHEN_KO[o.w] || o.w) + '</span>' + esc(pasOpKo(o)) + '</li>';
    });
    pr.errs.forEach(function (x) {
      rows.push('<li class="bad"><span class="pase-w">오류</span>' + x.line + '번째 줄: ' + esc(x.msg) + '</li>');
    });
    return rows.length ? '<ul class="pase-ex">' + rows.join('') + '</ul>' : '';
  }
  /* 한글 설명 글(팀 번역 · 직접 적은 글)에서 읽는 추천 — 표 한 줄 = [정규식, 줄 만들기]. 영어 원문 추천(D4EFx.suggest)과 합친다 */
  var PAS_KO_SUG = [
    [
      /(?:AC|방어)\s*(?:와|과|·|,)?\s*(?:Ref|반사)\s*\+\s*(\d)/i,
      function (m) {
        return '보정 AC+' + m[1] + ',반사+' + m[1] + ' 자신';
      }
    ],
    [
      /모든\s*방어(?:에)?\s*\+\s*(\d)/,
      function (m) {
        return '보정 모든방어+' + m[1] + ' 자신';
      }
    ],
    [
      /시프트\s*(\d)\s*칸/,
      function (m) {
        return '시프트 ' + m[1] + ' 자신';
      }
    ],
    [
      /임시\s*(?:HP|체력)\s*(\d+)/i,
      function (m) {
        return '임시HP ' + m[1] + ' 자신';
      }
    ],
    [
      /저항\s*(\d+)/,
      function (m) {
        return '기타 저항 ' + m[1] + ' 자신';
      }
    ],
    [
      /전투\s*우위[^.]*?(?:명중|공격 굴림)[^.]*?\+\s*(\d)/,
      function (m) {
        return '상시: 보정 명중+' + m[1] + ' 전투우위';
      }
    ],
    [
      /기회\s*공격[^.]*?(?:명중|공격 굴림)[^.]*?\+\s*(\d)/,
      function (m) {
        return '상시: 보정 명중+' + m[1] + ' 기회공격';
      }
    ],
    [
      /돌격[^.]*?(?:명중|공격 굴림)[^.]*?\+\s*(\d)/,
      function (m) {
        return '상시: 보정 명중+' + m[1] + ' 돌격';
      }
    ],
    [
      /(?:혈흔|반죽음)[^.]*?(?:대상|적)[^.]*?피해[^.]*?\+\s*(\d)/,
      function (m) {
        return '상시: 보정 피해+' + m[1] + ' 대상혈흔';
      }
    ],
    [
      /넘어진[^.]*?(?:대상|적)[^.]*?피해[^.]*?\+\s*(\d)/,
      function (m) {
        return '상시: 보정 피해+' + m[1] + ' 대상넘어짐';
      }
    ],
    [
      /(?:적|대상)[^.]*?전투\s*우위/,
      function () {
        return '상태 전투불리';
      }
    ],
    [
      /넘어뜨/,
      function () {
        return '넘어뜨리기';
      }
    ],
    [
      /밀어\s*(\d)\s*칸|(\d)\s*칸\s*밀/,
      function (m) {
        return '밀기 ' + (m[1] || m[2]);
      }
    ],
    [
      /당겨\s*(\d)\s*칸|(\d)\s*칸\s*당기/,
      function (m) {
        return '당기기 ' + (m[1] || m[2]);
      }
    ],
    [
      /(?:옮기|미끄러뜨)[^.]*?(\d)\s*칸|(\d)\s*칸[^.]*?(?:옮기|미끄러뜨)/,
      function (m) {
        return '미끄러뜨리기 ' + (m[1] || m[2]);
      }
    ],
    [
      /내성\s*굴림[^.]*?\+\s*(\d)/,
      function (m) {
        return '내성굴림 +' + m[1];
      }
    ]
  ];
  function pasKoSuggest(text) {
    var out = [];
    PAS_KO_SUG.forEach(function (row) {
      var m = row[0].exec(String(text || ''));
      if (m) {
        var l = row[1](m);
        if (out.indexOf(l) < 0) out.push(l);
      }
    });
    return out;
  }
  function pasSuggest(ch, r, it) {
    if (!window.D4EFx) return [];
    var el = it.el ? db.byId[it.el] : null,
      esp = (el && el.sp) || {},
      mkp = markPlan(ch, r).pas(el && el.n);
    if (mkp) return mkp.split('\n');
    var src =
      it.key.charAt(0) === 'i'
        ? [esp['Property'], esp['Critical'], esp['Special']].filter(Boolean).join(' ')
        : esp['Benefit'] || esp['Short Description'] || (el && el.body) || '';
    var out = src ? D4EFx.suggest({ Effect: src }, false) : [];
    pasKoSuggest(it.text).forEach(function (l) {
      if (out.indexOf(l) < 0) out.push(l);
    });
    return out.filter(function (l) {
      return !D4EFx.parse(l, false).errs.length;
    });
  }
  function pasTplSelect(key) {
    return (
      '<select class="pase-tpl" data-pastpl="' +
      esc(key) +
      '"><option value="">+ 자주 쓰는 줄 넣기…</option>' +
      PAS_TPL.map(function (grp) {
        return (
          '<optgroup label="' +
          esc(grp[0]) +
          '">' +
          grp[1]
            .map(function (x) {
              return '<option value="' + esc(x[1]) + '">' + esc(x[0]) + '  —  ' + esc(x[1]) + '</option>';
            })
            .join('') +
          '</optgroup>'
        );
      }).join('') +
      '</select>'
    );
  }
  function pasEditItem(ch, r, it, g, opts, solo, soloG) {
    var key = it.key,
      have = (ch.fx || {})['p:' + key] || '',
      sug = pasSuggest(ch, r, it).filter(function (l) {
        return have.split('\n').indexOf(l) < 0;
      }),
      kind = { f: '재주', c: '특성', i: '장비', h: '홈브류', k: '조건부 보정', u: '직접 적음' }[key.charAt(0)] || '';
    var head =
      '<div class="pase-h"><span class="pas-grip" draggable="true" data-pasdrag="i:' +
      esc(key) +
      '" title="끌어서 순서 · 묶음 바꾸기">⠿</span>' +
      (it.cu
        ? '<input type="text" class="pase-n" data-pascn="' + esc(it.cu) + '" value="' + esc(it.n) + '" placeholder="이름">'
        : '<b class="pase-n">' + esc(it.n) + '</b>') +
      (kind ? '<span class="pase-kind">' + kind + '</span>' : '') +
      '<span class="pase-tools"><button class="pase-ic" data-pasmv="i:' +
      esc(key) +
      ':-1" title="위로">▲</button><button class="pase-ic" data-pasmv="i:' +
      esc(key) +
      ':1" title="아래로">▼</button>' +
      '<button class="pase-solo' +
      (solo[key] ? ' on' : '') +
      '" data-passolo="' +
      esc(key) +
      '"' +
      (soloG[g.id] ? ' disabled title="묶음 전체가 「모두 따로 단추」 예요"' : ' title="맵툴 토큰에 이 효과만 자기 버튼으로 따로 내보내기"') +
      '>' +
      (solo[key] ? '따로 단추 ✓' : '따로 단추') +
      '</button>' +
      '<select class="pase-g" data-pasat="' +
      esc(key) +
      '" title="묶음 옮기기 · 숨기기">' +
      opts(g.id) +
      '</select>' +
      (it.cu ? '<button class="pase-ic" data-pascdel="' + esc(it.cu) + '" title="지우기">×</button>' : '') +
      '</span></div>';
    var el = it.el ? db.byId[it.el] : null,
      rr = (el && el.r) || [],
      sheetOnly =
        !have &&
        rr.length &&
        rr.some(function (x) {
          return x[0] === 'statadd';
        }) &&
        rr.every(function (x) {
          return /^(statadd|statalias|textstring|grant)$/.test(x[0]) && !(x[1] || {}).condition;
        });
    var fx =
      '<div class="pase-fx' +
      (have ? ' on' : '') +
      '"><div class="pase-fx-h"><b>자동화</b><span class="hint">' +
      (have
        ? ''
        : sheetOnly
          ? '이 효과의 수치는 시트 · 카드 계산에 이미 들어가 있어요 — 보통 구문이 필요 없어요'
          : '비어 있어요 — 추천이나 목록에서 고르면 칸에 들어가요') +
      '</span></div>' +
      (sug.length
        ? '<div class="pase-sug"><span class="pase-lab">추천</span>' +
          sug
            .map(function (l) {
              return (
                '<button class="pase-chip" data-pasfxadd="' +
                esc(key) +
                '" data-line="' +
                esc(l) +
                '" title="원문 글에서 읽은 줄 — 눌러서 넣기">' +
                esc(l) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '<textarea data-pasfx="' +
      esc(key) +
      '" rows="' +
      Math.max(1, have.split('\n').length) +
      '" placeholder="한 줄에 하나 · 예) 보정 AC+1,반사+1 자신  /  상시: 보정 명중+1 전투우위">' +
      esc(have) +
      '</textarea>' +
      pasFxExplain(have) +
      '<div class="pase-row">' +
      pasTplSelect(key) +
      '<button class="pase-link" data-fxtab="1" title="모든 구문 · 설명은 「자동화」 탭">구문 설명 보기</button></div></div>';
    var txt =
      '<details class="pase-txt"><summary><span class="pase-lab">설명 글</span><span class="pase-pre">' +
      esc(
        String(it.text || '')
          .replace(/\n/g, ' ')
          .slice(0, 70)
      ) +
      (String(it.text || '').length > 70 ? '…' : '') +
      '</span></summary><textarea data-pastx="' +
      esc(key) +
      '" rows="3">' +
      esc(it.text) +
      '</textarea>' +
      (it.orig != null && !it.cu ? '<button class="pase-link" data-pasreset="' + esc(key) + '">원래 글로 되돌리기</button>' : '') +
      '</details>';
    return '<div class="pase" data-pasit="' + esc(key) + '">' + head + fx + txt + '</div>';
  }
  function passiveHtml(ch, r) {
    var mine = ch === cur,
      ed = mine && pasEdit,
      P = passiveGroups(ch, r),
      solo0 = (ch.pg || {}).solo || {},
      soloG = (ch.pg || {}).soloG || {},
      solo = {},
      total = 0,
      opts = function (cur0) {
        return (
          P.groups
            .map(function (g) {
              return '<option value="' + esc(g.id) + '"' + (g.id === cur0 ? ' selected' : '') + '>' + esc(g.n) + '</option>';
            })
            .join('') + '<option value="_hide">숨기기</option>'
        );
      };
    var h = P.groups
      .map(function (g) {
        if (!g.items.length && !(ed && g.custom)) return '';
        total += g.items.length;
        g.items.forEach(function (it) {
          solo[it.key] = soloG[g.id] || solo0[it.key];
        });
        return (
          '<div class="pasg"' +
          (ed ? ' data-pasg="' + esc(g.id) + '"' : '') +
          '><div class="pasg-h">' +
          (ed
            ? '<span class="pas-grip" draggable="true" data-pasdrag="g:' +
              esc(g.id) +
              '" title="끌어서 묶음 순서 바꾸기">⠿</span><button class="mini ghost pas-mv" data-pasmv="g:' +
              esc(g.id) +
              ':-1" title="위로">▲</button><button class="mini ghost pas-mv" data-pasmv="g:' +
              esc(g.id) +
              ':1" title="아래로">▼</button><input type="text" data-pasname="' +
              esc(g.id) +
              '" value="' +
              esc(g.n) +
              '"><button class="mini' +
              (soloG[g.id] ? '' : ' ghost') +
              ' pas-solo-b" data-passolog="' +
              esc(g.id) +
              '" title="이 묶음의 효과를 하나하나 자기 버튼으로 따로 내보내기">' +
              (soloG[g.id] ? '모두 따로 단추 ✓' : '모두 따로 단추') +
              '</button>' +
              (g.custom ? '<button class="mini ghost" data-pasgdel="' + esc(g.id) + '" title="이 묶음 없애기">×</button>' : '')
            : '<b>' +
              esc(g.n) +
              '</b> <span class="hint">' +
              g.items.length +
              '</span>' +
              (soloG[g.id] ? ' <small class="pas-solo" title="이 묶음의 효과는 맵툴 토큰에 하나하나 따로 나가요">모두 따로 단추</small>' : '')) +
          '</div>' +
          g.items
            .map(function (it) {
              return ed
                ? pasEditItem(ch, r, it, g, opts, solo, soloG)
                : '<div class="pasl"' +
                    (it.el ? ' data-el="' + esc(it.el) + '"' : '') +
                    '><b>' +
                    esc(it.n) +
                    (mine && !soloG[g.id]
                      ? ' <button class="mini' +
                        (solo0[it.key] ? '' : ' ghost') +
                        ' pas-solo-v" data-passolo="' +
                        esc(it.key) +
                        '" title="맵툴 토큰에 이 효과만 자기 버튼으로 따로 내보내기 (눌러서 켜고 끄기)">' +
                        (solo0[it.key] ? '따로 단추 ✓' : '따로 단추') +
                        '</button>'
                      : solo[it.key]
                        ? ' <small class="pas-solo" title="맵툴 토큰에 자기 버튼으로 따로 나가요">따로 단추</small>'
                        : '') +
                    ((ch.fx || {})['p:' + it.key] ? ' <small class="pas-fxon" title="' + esc((ch.fx || {})['p:' + it.key]) + '">구문</small>' : '') +
                    '</b><span>' +
                    esc(it.text).replace(/\n/g, '<br>') +
                    '</span></div>';
            })
            .join('') +
          (ed ? '<button class="mini ghost" data-pasadd="' + esc(g.id) + '">+ 이 묶음에 직접 적기</button>' : '') +
          '</div>'
        );
      })
      .join('');
    if (ed && P.hidden.length)
      h +=
        '<div class="pasg hid"><div class="pasg-h"><b>숨긴 것</b> <span class="hint">' +
        P.hidden.length +
        '</span></div>' +
        P.hidden
          .map(function (it) {
            return (
              '<div class="pasl ed"><div class="pasl-t"><b>' +
              esc(it.n) +
              '</b><button class="mini ghost" data-passhow="' +
              esc(it.key) +
              '">다시 보이기</button></div></div>'
            );
          })
          .join('') +
        '</div>';
    var bar = mine
      ? '<div class="pas-bar"><button class="mini' +
        (ed ? '' : ' ghost') +
        '" data-pasedit="1">' +
        (ed ? '편집 끝내기' : '묶음 편집') +
        '</button>' +
        (ed ? '<button class="mini ghost" data-pasgadd="1">+ 새 묶음</button>' : '') +
        '<span class="hint">' +
        (ed
          ? '⠿ 를 끌거나 ▲▼ 로 묶음과 효과 순서를 바꾸고, 효과마다 묶음을 옮기거나 글을 고칠 수 있어요. 묶음은 맵툴 토큰에 「패시브」 버튼으로 나가요. 「따로 단추」 를 켠 효과는 묶음에서 빠져 자기 이름의 버튼으로 따로 나가요(「모두 따로 단추」 는 묶음 전체)'
          : '') +
        '</span></div>'
      : '';
    return { html: bar + h, n: total };
  }
  /* GM 이 정하는 권한: gm 문서의 perm = { house, set, team, gloss, hb } — true 면 PL 도 할 수 있다 */
  var PERMS = [
    ['house', '하우스룰 · 자작 요소 만들고 고치기'],
    ['hb', '공용 홈브류 만들고 고치기'],
    ['set', '세팅(메이킹 룰) 고치기'],
    ['gloss', '용어집 고치기'],
    ['team', '팀 만들기 · 이름 바꾸기 · 지우기']
  ];
  var PERM_OF = { '하우스룰': 'house', '세팅': 'set', '용어집': 'gloss', '팀': 'team' };
  function perm(k) {
    var g = D4EHouse.gm();
    return !!(g.perm && g.perm[k]);
  }
  function isGM(k) {
    var g = D4EHouse.gm();
    return !g.hashes.length || !!ME.gm || perm(k || 'hb');
  }
  function renderGm() {
    var box = $('gmPanel');
    if (!box) return;
    var g = D4EHouse.gm(),
      real = !!ME.gm,
      open0 = !g.hashes.length;
    box.innerHTML =
      '<div class="bar"><strong>GM · 권한</strong><span class="hint">' +
      (g.hashes.length ? 'GM: ' + (g.names || []).map(esc).join(', ') : '아직 GM 이 없어요. 지금은 누구나 전부 고칠 수 있어요') +
      '</span><span class="sp"></span>' +
      (ME.hash && !real && open0 ? '<button class="mini" data-gm="add">내 서명을 GM 으로 등록</button>' : '') +
      (!ME.hash ? '<button class="mini ghost" data-gm="sign">서명하기</button>' : '') +
      '</div>' +
      (g.hashes.length
        ? '<div class="gmgrid"><div><b>GM 목록</b>' +
          (g.names || [])
            .map(function (n, i) {
              return (
                '<div class="gmrow"><span>' +
                esc(n) +
                (g.hashes[i] === ME.hash ? ' <span class="hint">(나)</span>' : '') +
                '</span>' +
                (real ? '<button class="mini ghost" data-gm="del" data-i="' + i + '">GM 풀기</button>' : '') +
                '</div>'
              );
            })
            .join('') +
          (real
            ? '<p class="hint">다른 사람을 GM 으로 올리려면 아래에서 골라요. 서명한 채로 사이트를 연 적이 있는 서명이 모두 나와요. 같은 이름이 여럿이면 비밀구가 다른 서명이에요(기기마다 다르게 서명한 경우) — 이름 뒤 네 글자로 가려요.</p><div class="gmrow"><select id="gmPick"><option value="">서명 고르기</option></select><button class="mini ghost" data-gm="promote">GM 으로 올리기</button></div>'
            : '') +
          '</div>' +
          '<div><b>PL 에게 허용할 것</b>' +
          PERMS.map(function (p) {
            return (
              '<label class="gmrow"><span>' +
              p[1] +
              '</span><input type="checkbox" data-perm="' +
              p[0] +
              '"' +
              (perm(p[0]) ? ' checked' : '') +
              (real ? '' : ' disabled') +
              '></label>'
            );
          }).join('') +
          '<p class="hint">' +
          (real ? '끄면 GM 만 할 수 있어요. 자기 시트를 고치고 올리는 것은 언제나 누구나 돼요.' : 'GM 만 바꿀 수 있어요.') +
          '</p></div></div>'
        : '');
    /* GM 으로 올릴 수 있는 서명: 접속 중인 서명 + 시트를 올린 서명 + 요청 · 답글을 적은 서명 (서명 해시가 남아 있는 곳들) */
    var pk = $('gmPick');
    if (pk) {
      var seenH = {},
        addOpt = function (hash, name, where) {
          if (!hash || !name || seenH[hash] || g.hashes.indexOf(hash) >= 0 || !$('gmPick')) return;
          seenH[hash] = 1;
          var o = document.createElement('option');
          o.value = hash + '|' + name;
          o.textContent = name + ' · ' + String(hash).slice(0, 4) + ' (' + where + ')';
          $('gmPick').appendChild(o);
        };
      if (window.D4EPresence && D4EPresence.signed)
        D4EPresence.signed().forEach(function (p) {
          addOpt(p.hash, p.name, '접속 중');
        });
      (REQS || []).forEach(function (d) {
        addOpt(d.byHash, d.by, '요청');
        (d.replies || []).forEach(function (r) {
          addOpt(r.byHash, r.by, '요청');
        });
      });
      if (D4EShare.ready()) {
        D4EShare.list(SIG_KIND)
          .then(function (rows) {
            rows.forEach(function (r) {
              addOpt(r.id, (r.data || {}).name, '서명');
            });
          })
          .catch(function () {});
        D4EShare.list(undefined, '', ['owner', 'ownerHash'])
          .then(function (rows) {
            rows.forEach(function (r) {
              var d = r.data || {};
              addOpt(d.ownerHash, d.owner, '시트');
            });
          })
          .catch(function () {});
      }
    }
    box.onclick = async function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-gm');
      if (!k) return;
      var g2 = D4EHouse.gm();
      try {
        if (k === 'sign') {
          openSign();
          return;
        }
        if (k === 'add') {
          if (g2.hashes.length || !ME.hash || !confirm('「' + ME.name + '」 서명을 GM 으로 등록할까요?')) return;
          await saveGm({ hashes: [ME.hash], names: [ME.name] });
        } else if (k === 'del') {
          if (!ME.gm) return;
          var i = +ev.target.getAttribute('data-i');
          if (
            !confirm(
              '「' + g2.names[i] + '」의 GM 을 풀까요?' + (g2.hashes.length === 1 ? '\nGM 이 아무도 없으면 누구나 전부 고칠 수 있게 돼요.' : '')
            )
          )
            return;
          var h = g2.hashes.slice(),
            nn = g2.names.slice();
          h.splice(i, 1);
          nn.splice(i, 1);
          await saveGm({ hashes: h, names: nn });
        } else if (k === 'promote') {
          if (!ME.gm) return;
          var v = ($('gmPick').value || '').split('|');
          if (!v[0]) return;
          await saveGm({ hashes: g2.hashes.concat([v[0]]), names: g2.names.concat([v.slice(1).join('|')]) });
        }
        renderGm();
      } catch (e) {
        alert('저장하지 못했어요: ' + e.message);
      }
    };
    box.onchange = async function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-perm');
      if (!k || !ME.gm) return;
      var g2 = D4EHouse.gm(),
        pm = Object.assign({}, g2.perm || {});
      pm[k] = ev.target.checked;
      try {
        await saveGm({ hashes: g2.hashes, names: g2.names, perm: pm });
        toast('권한을 바꿨어요');
      } catch (e) {
        alert('저장하지 못했어요: ' + e.message);
      }
      renderGm();
    };
  }
  function canGM(what) {
    var g = D4EHouse.gm();
    if (!g.hashes.length || ME.gm || perm(PERM_OF[what])) return true;
    alert((what || '이것') + '은(는) GM 만 고칠 수 있어요. GM 서명으로 들어와 주세요.');
    return false;
  }
  /* after: 서명이 없어 멈춘 일. 서명을 저장하면 이어서 한다 */
  var afterSign = null;
  function openSign(after) {
    afterSign = typeof after === 'function' ? after : null;
    var g = D4EHouse.gm(),
      o = {};
    try {
      o = JSON.parse(localStorage.getItem('d4e_sign') || '{}') || {};
    } catch (e) {}
    $('sgName').value = o.name || ME.name || '';
    $('sgSecret').value = o.secret || '';
    $('sgState').textContent = ME.hash ? '지금 서명: ' + ME.name + (ME.gm ? ' (GM)' : '') : '아직 서명하지 않았어요.';
    $('sgGm').textContent = g.hashes.length
      ? 'GM: ' + (g.names || []).join(', ')
      : '아직 GM 이 등록되지 않았어요. 서명한 뒤 「GM 으로 등록」을 누르면 이 서명이 GM 이 돼요.';
    $('sgGmAdd').hidden = !(ME.hash && (!g.hashes.length || ME.gm) && !ME.gm);
    $('sgGmDel').hidden = !ME.gm;
    $('signBox').hidden = false;
  }
  async function saveGm(d) {
    var old = D4EHouse.gm();
    if (!d.perm && old.perm) d.perm = old.perm;
    d.at = Date.now();
    await D4EShare.put('gm', d, D4EHouse.CFG);
    D4EHouse.setGm(d);
    refreshSign();
    if (!$('signBox').hidden) openSign();
  }
  function wireSign() {
    /* signBtn2: 세션 노트의 창은 머리(signBtn)를 감추므로 저장 글 옆에 하나 더 둔다 */
    $('signBtn').onclick = $('signBtn2').onclick = function () {
      openSign();
    };
    $('sgClose').onclick = function () {
      afterSign = null;
      $('signBox').hidden = true;
    };
    $('sgSave').onclick = async function () {
      var n = $('sgName').value.trim(),
        sc = $('sgSecret').value;
      if (!n || !sc) {
        alert('이름과 비밀구를 모두 적어 주세요.');
        return;
      }
      localStorage.setItem('d4e_sign', JSON.stringify({ name: n, secret: sc }));
      var next = afterSign;
      await loadSign();
      /* 처음 쓰는 곳이라 GM 을 등록할 수 있을 때만 창을 남긴다 */
      openSign();
      if ($('sgGmAdd').hidden || next) $('signBox').hidden = true;
      toast('「' + ME.name + '」(으)로 서명했어요' + (ME.gm ? ' (GM)' : ''));
      if (!$('tab-team').hidden) renderTeam();
      await syncDown(true);
      if (next && ME.hash) next();
    };
    $('sgClear').onclick = async function () {
      localStorage.removeItem('d4e_sign');
      await loadSign();
      openSign();
    };
    $('sgGmAdd').onclick = async function () {
      var g = D4EHouse.gm();
      if (g.hashes.length && !ME.gm) return;
      if (!confirm('「' + ME.name + '」 서명을 GM 으로 등록할까요?')) return;
      try {
        await saveGm({ hashes: g.hashes.concat([ME.hash]), names: (g.names || []).concat([ME.name]), at: Date.now() });
      } catch (e) {
        alert('등록하지 못했어요: ' + e.message);
      }
    };
    $('sgGmDel').onclick = async function () {
      var g = D4EHouse.gm(),
        i = g.hashes.indexOf(ME.hash);
      if (i < 0 || !confirm('이 서명의 GM 등록을 풀까요?')) return;
      var h = g.hashes.slice(),
        nn = (g.names || []).slice();
      h.splice(i, 1);
      nn.splice(i, 1);
      try {
        await saveGm({ hashes: h, names: nn, at: Date.now() });
      } catch (e) {
        alert(e.message);
      }
    };
  }

