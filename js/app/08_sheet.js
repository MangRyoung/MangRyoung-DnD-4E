  /* ── 조각 08_sheet.js — 시트 ── */
  /* ---------- 시트 ---------- */
  /* 고른 칸의 레벨(파워 · 재주가 몇 레벨 칸에서 왔는지). 레벨 칸이 아니면 파워 자체 레벨. */
  function slotLevels(r) {
    var m = {};
    (r.selects || []).forEach(function (x) {
      var se = db.byId[x.from];
      if (!se || se.t !== 'Level') return;
      (x.picked || []).forEach(function (id) {
        if (!(id in m)) m[id] = +se.n || 0;
      });
    });
    return m;
  }
  function pwLevel(p, lv) {
    return lv && lv[p.id] != null ? lv[p.id] : +(p.sp || {})['Level'] || 0;
  }
  function usageOrder(p) {
    var u = lc((p.sp || {})['Power Usage']);
    return u.indexOf('daily') >= 0 ? 2 : u.indexOf('encounter') >= 0 ? 1 : 0;
  }
  /* 12-14 감우(코드 정리): 같은 층에 USE_KO 가 두 번 선언돼 뒤의 배열이 앞의 표를 덮었다 — 파워 카드의 사용 조건이 At-Will · Daily 로 영어 그대로 나오던 원인. 차례 이름표는 USE_NAMES 로 */
  var USE_NAMES = ['무제한', '조우', '일일'],
    USE_CL = ['at', 'enc', 'day'];
  /* 기본으로 누구나 가진 파워(기본 공격 · 밀치기 · 붙잡기 · 기회 공격 · 숨 고르기): 시트에서 골라 숨길 수 있다 */
  var BASIC_PW = {
    'Melee Basic Attack': 1,
    'Ranged Basic Attack': 1,
    'Bull Rush Attack': 1,
    'Grab Attack': 1,
    'Opportunity Attack': 1,
    'Second Wind': 1
  };
  function isBasicPw(p) {
    return !!BASIC_PW[p.n];
  }
  var pwCfgOpen = false;
  function nmP(p) {
    var t = cur && cur.tr && cur.tr[p.id];
    return (t && t.n) || p.n;
  }
  function usageClass(p) {
    var u = lc(p.sp && p.sp['Power Usage']);
    var isU = /utility/i.test((p.sp && p.sp['Display']) || '');
    return isU ? 'util' : u.indexOf('daily') >= 0 ? 'day' : u.indexOf('encounter') >= 0 ? 'enc' : 'at';
  }
  /* 클래스 특성 · 종족 특성 · 숙련. 내 캐릭터에서는 만들기 칸의 고르기 아래에, 팀 시트에서는 시트 안에 나온다. */
  function extraHtml(ch, r) {
    var block = function (type) {
      return ownedOf(r, type)
        .filter(function (e) {
          return e.body || (e.sp && Object.keys(e.sp).length);
        })
        .map(function (e) {
          return (
            '<details class="ft cfd"><summary>' +
            esc(tview(e) && TR(e) && TR(e).n ? TR(e).n : nm(e)) +
            (e.sp && e.sp['하우스룰'] ? ' <span class="badge">하우스룰</span>' : '') +
            (e.sp && e.sp['Short Description']
              ? ' <span class="hint">' + esc(glossAuto ? gsub(e.sp['Short Description']) : e.sp['Short Description']) + '</span>'
              : '') +
            '</summary>' +
            cardHtml(e) +
            '</details>'
          );
        })
        .join('');
    };
    var cf = block('Class Feature'),
      rt = block('Racial Trait'),
      pf = ownedOf(r, 'Proficiency').filter(function (e) {
        return e.n !== 'Choose Nothing';
      });
    /* 홈브류 특성: PC 마다 다르므로 시트에서 바로 적는다(ch.hbx). GM 이 만든 공용 홈브류(ch.hb)도 같은 칸에 섞여 나온다 */
    var mine = ch === cur,
      shared = (ch.hb || [])
        .map(function (id) {
          return db.byId[id];
        })
        .filter(Boolean),
      items = [];
    shared.forEach(function (e) {
      var inf = hbInfo(e);
      items.push({
        id: e.id,
        n: (tview(e) && TR(e) && TR(e).n) || e.n,
        cat: inf.cat,
        step: inf.step,
        short: (e.sp && e.sp['Short Description']) || '',
        html: cardHtml(e),
        shared: 1
      });
    });
    /* 선택지(2026-11-29 망령): 홈브류 하나에 선택지 여럿(x.opts), 고른 것(x.pick). 카드를 눌러 고르고 바꾼다. 고른 선택지는 패시브 줄로 따로 나가서 자동화 구문을 붙일 수 있다 */
    /* 내 홈브류(ch.hbx)는 카드 여럿이 아니라 한 덩어리로(고정 능력 → 운명 선택지 → 용어 풀이) — 2026-11-29 망령 「따로 둘 필요가 있어?」 */
    var cats = {},
      order = [];
    items.forEach(function (it) {
      var c = it.cat || '그 밖';
      if (!cats[c]) {
        cats[c] = [];
        order.push(c);
      }
      cats[c].push(it);
    });
    order.sort(function (a, b) {
      var x = HB_ORDER.indexOf(a),
        y = HB_ORDER.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1);
    });
    var hxForm = function (x) {
      x = x || { id: '', n: '', cat: '', step: '', text: '' };
      return (
        '<div class="hxform" data-hxid="' +
        esc(x.id) +
        '"><div class="hx-r"><input type="text" data-hx="n" placeholder="이름" value="' +
        esc(x.n) +
        '"><input type="text" data-hx="step" placeholder="단계" value="' +
        esc(x.step) +
        '" title="예: 1, 2, 1-2"></div>' +
        '<div class="hx-r kwbox">' +
        HB_ORDER.map(function (c) {
          return '<button type="button" class="opt' + (x.cat === c ? ' on' : '') + '" data-hxcat="' + c + '">' + c + '</button>';
        }).join('') +
        '<input type="text" data-hx="cat" placeholder="분류" value="' +
        esc(x.cat) +
        '"></div>' +
        '<textarea data-hx="text" placeholder="내용 (효과를 그대로 적어요)">' +
        esc(x.text) +
        '</textarea>' +
        '<textarea data-hx="fx" class="hxo-fxin" placeholder="자동화 구문 (없어도 돼요) — 예: 상시: 보정 명중+1 전투우위 · 부여 사슬 연장 모드 자신 조우" spellcheck="false">' +
        esc((x.id && (cur.fx || {})['p:h:' + x.id]) || '') +
        '</textarea>' +
        hxFxTools('main') +
        '<div class="hxo-h">선택지 <span class="hint">여럿 중 하나를 고르는 능력이면 여기에. 선택지마다 자동화 구문을 붙일 수 있어요</span></div><div class="hxo-ed">' +
        (x.opts || [])
          .map(function (o) {
            return hxOptRow(o, (cur.fx || {})['p:h:' + x.id + ':' + o.id] || '');
          })
          .join('') +
        '</div><div class="hx-r"><button type="button" class="mini ghost" data-hxoadd="1">+ 선택지</button></div>' +
        '<div class="hx-r"><button class="mini" data-hxsave="1">저장</button>' +
        (x.id ? '<button class="mini ghost" data-hxdel="' + esc(x.id) + '">지우기</button>' : '') +
        '<button class="mini ghost" data-hxcancel="1">그만두기</button></div></div>'
      );
    };
    var hb = order
      .map(function (c) {
        return (
          (order.length > 1 || c !== '그 밖' ? '<div class="hbcat">' + esc(c) + '</div>' : '') +
          cats[c]
            .sort(function (a, b) {
              return a.step.localeCompare(b.step, 'ko', { numeric: true }) || (a.n < b.n ? -1 : 1);
            })
            .map(function (it) {
              if (mine && it.own && hbEditing === it.id)
                return hxForm(
                  (ch.hbx || []).filter(function (x) {
                    return x.id === it.id;
                  })[0]
                );
              return (
                '<details class="ft cfd hbd"' +
                (it.opt ? ' open' : '') +
                '><summary>' +
                (it.step ? '<i class="hbs">' + esc(it.step) + '</i>' : '') +
                esc(it.n) +
                (it.shared ? ' <span class="badge hbb">공용</span>' : '') +
                (it.short ? ' <span class="hint">' + esc(it.short) + '</span>' : '') +
                (mine
                  ? '<span class="hb-a">' +
                    (it.own
                      ? '<button class="mini ghost" data-hxedit="' + esc(it.id) + '">고치기</button>'
                      : '<button class="mini ghost" data-hbdel="' + esc(it.id) + '" title="이 캐릭터에서 빼기">×</button>') +
                    '</span>'
                  : '') +
                '</summary>' +
                it.html +
                '</details>'
              );
            })
            .join('')
        );
      })
      .join('');
    var own = hxPanel(ch, mine, 'data-hxedit', hbEditing, hxForm);
    hb = own + hb;
    var hbN = items.length + (ch.hbx || []).length;
    var hasShared = mine && D4EHouse.custom(db).length > 0;
    var hbSec =
      hb || mine
        ? sec(
            'hb',
            '홈브류 특성 <span class="hint">' + hbN + '</span>',
            (hb || (mine && hbEditing !== 'new' ? '<p class="hint">이 캐릭터만의 능력을 여기에 적어요.</p>' : '')) +
              (mine
                ? hbEditing === 'new'
                  ? hxForm()
                  : '<div class="hb-bar"><button class="mini" data-hxadd="1">+ 추가</button>' +
                    (hasShared ? '<button class="mini ghost" data-hbadd="1">공용에서 고르기</button>' : '') +
                    '</div>'
                : '')
          )
        : '';
    return (
      (cf ? sec('cf', '클래스 특성 <span class="hint">누르면 내용 · 번역 / 원문 탭</span>', cf) : '') +
      (rt ? sec('rt', '종족 특성', rt) : '') +
      hbSec +
      pstSec(ch, mine) +
      (function () {
        var lg = ownedOf(r, 'Language');
        return lg.length
          ? sec(
              'lang',
              '언어 <span class="hint">' + lg.length + '</span>',
              '<div class="ltags">' +
                lg
                  .map(function (e) {
                    return '<span data-el="' + esc(e.id) + '">' + esc(nm(e)) + '</span>';
                  })
                  .join('') +
                '</div>'
            )
          : '';
      })() +
      (pf.length
        ? sec(
            'prof',
            '숙련 <span class="hint">' + pf.length + '</span>',
            '<div class="tags">' +
              pf
                .map(function (e) {
                  return '<span data-el="' + esc(e.id) + '">' + esc(glossAuto ? gsub(e.n) : e.n) + '</span>';
                })
                .join('') +
              '</div>',
            false
          )
        : '')
    );
  }
  function sheetHtml(ch, r, who) {
    ch.tr = shTr(ch.tr);
    trCtx = { map: ch.tr, edit: ch === cur };
    calcCtx = { r: r, ch: ch };
    var s = r.stats,
      hp = s['hit points'] || 0,
      half = Math.floor(ch.level / 2);
    var race = ownedOf(r, 'Race')[0],
      cls = ownedOf(r, 'Class')[0];
    var st = function (k, label) {
      return '<div data-why="' + esc(k) + '"><small>' + label + '</small><b>' + (s[k] || 0) + '</b></div>';
    };
    var pmine = ch === cur,
      h =
        '<div class="shead">' +
        (ch.port || pmine
          ? '<div class="pslot' +
            (ch.port ? '' : ' empty') +
            '"' +
            (pmine ? ' data-port="1" title="그림을 끌어다 놓거나 눌러서 고르기"' : '') +
            '>' +
            (ch.port
              ? '<img src="' +
                esc(ch.port) +
                '" alt="">' +
                (pmine ? '<button class="px" data-portdel="1" title="포트 빼기">×</button><span class="pchg">바꾸기</span>' : '')
              : '<span class="pnone">포트<small>끌어다 놓기<br>또는 눌러서 고르기</small></span>') +
            (ch.tok || pmine
              ? '<span class="ptok' +
                (ch.tok ? '' : ' empty') +
                '"' +
                (pmine
                  ? ' data-tok="1" title="토큰 그림 — 끌어다 놓거나 눌러서 고르기. 자르지 않고 통째로 보관하고, 맵툴 토큰은 이 그림으로 나가요"'
                  : ' title="토큰 그림"') +
                '>' +
                (ch.tok
                  ? '<img src="' + esc(ch.tok) + '" alt="">' + (pmine ? '<button class="tx" data-tokdel="1" title="토큰 그림 빼기">×</button>' : '')
                  : '<small>토큰</small>') +
                '</span>'
              : '') +
            '</div>'
          : '') +
        '<div class="sh2"><h2>' +
        esc(ch.name || '이름 없음') +
        ' <span class="hint">' +
        esc(race ? nm(race) : '종족 미정') +
        ' ' +
        esc(cls ? nm(cls) : '클래스 미정') +
        ' · ' +
        ch.level +
        '레벨' +
        (who ? ' · ' + esc(who) : '') +
        '</span></h2>';
    var hsv = Math.floor(hp / 4) + (s['healing surge value'] || 0);
    h +=
      '<div class="hpbar" data-why="hit points" title="눌러서 HP 내역 보기"><div class="hpfill"></div><div class="hpmid"></div><span class="hpl"><small>HP</small><b>' +
      hp +
      '</b></span><span class="hpb"><small>반죽음</small><b>' +
      Math.floor(hp / 2) +
      '</b></span></div>';
    h +=
      '<div class="vrow"><div class="surge"><span class="sgt">원기 <small>Healing Surge</small></span><span data-why="healing surge value"><small>회복량</small><b>' +
      hsv +
      '</b></span><span data-why="healing surges"><small>횟수</small><b>' +
      (s['healing surges'] || 0) +
      '<i>회</i></b></span></div>' +
      '<div class="vit mv">' +
      (race ? st('speed', '이동 속도') : '<div title="이동 속도는 종족에서 와요. 종족을 고르면 채워져요"><small>이동 속도</small><b>—</b></div>') +
      st('initiative', '우선권') +
      '</div></div>';
    h +=
      '<div class="vit def">' +
      st('ac', 'AC') +
      st('fortitude defense', 'Fort') +
      st('reflex defense', 'Ref') +
      st('will defense', 'Will') +
      '</div></div></div>';
    if (s['inherent attack'] || s['inherent defense'])
      h +=
        '<p class="inh">내재 보너스 · 공격 굴림과 피해 굴림 +' +
        (s['inherent attack'] || 0) +
        ' · 방어 +' +
        (s['inherent defense'] || 0) +
        ' <span class="hint">강화 보너스라 마법 장비의 강화와는 큰 쪽만 적용돼요. 치명타 주사위는 마법 무기 · 도구의 치명타 속성으로 붙어요</span></p>';
    h += '<div class="why" id="why" hidden></div>';
    var skl = '<div class="skills">';
    (db.byType['Skill'] || [])
      .slice()
      .sort(function (a, b) {
        return a.n < b.n ? -1 : 1;
      })
      .forEach(function (sk) {
        var v = s[lc(sk.n)] || 0,
          tr = (s[lc(sk.n + ' trained')] || 0) > 0;
        var kn = koName('Skill', sk.n);
        skl +=
          '<div class="skl' +
          (tr ? ' tr' : '') +
          '" data-why="' +
          esc(lc(sk.n)) +
          '"><span>' +
          esc(kn || sk.n) +
          (kn ? ' <small>' + esc(sk.n) + '</small>' : '') +
          '</span><b>' +
          (v >= 0 ? '+' : '') +
          v +
          '</b></div>';
      });
    skl += '</div>';
    var strip =
      '<div class="abstrip">' +
      E.ABILITIES.map(function (a) {
        var v = s[lc(a)] || 10,
          m = Math.floor((v - 10) / 2);
        return (
          '<div data-why="' +
          lc(a) +
          '" title="' +
          AB_KO[a] +
          ' · 레벨 절반 더하면 ' +
          (m + half >= 0 ? '+' : '') +
          (m + half) +
          '"><small>' +
          a.slice(0, 3).toUpperCase() +
          '</small><b>' +
          v +
          '</b><i>' +
          (m >= 0 ? '+' : '') +
          m +
          '</i></div>'
        );
      }).join('') +
      '</div>';
    h += strip + sec('skill', '기술 <span class="hint">● 숙련</span>', skl) + bioHtml(ch);
    if (who) h += extraHtml(ch, r);
    var hidePw = ch.hidePw || [],
      basics = ownedOf(r, 'Power').filter(function (p) {
        return p.sp && p.sp['Power Usage'] && isBasicPw(p);
      }),
      slotLv = slotLevels(r);
    var pws = ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !isChildOwned(r, p) && hidePw.indexOf(p.id) < 0;
        })
        .map(function (p) {
          return eff(p, ch);
        })
        .concat(
          itemPowers(ch).map(function (p) {
            return eff(p, ch);
          })
        ),
      pb = '';
    [
      ['at', '무제한'],
      ['enc', '조우'],
      ['day', '일일'],
      ['util', '활용'],
      ['item', '아이템 파워']
    ].forEach(function (g) {
      var list = pws
        .filter(function (p) {
          return g[0] === 'item' ? !!p._item : !p._item && usageClass(p) === g[0];
        })
        .sort(function (a, b) {
          return (
            (g[0] === 'util' || g[0] === 'item' ? usageOrder(a) - usageOrder(b) : 0) ||
            (isBasicPw(a) ? 1 : 0) - (isBasicPw(b) ? 1 : 0) ||
            pwLevel(a, slotLv) - pwLevel(b, slotLv) ||
            (a.n < b.n ? -1 : 1)
          );
        });
      if (!list.length) return;
      pb += sec(
        'pw_' + g[0],
        '<span class="pgh ' + g[0] + '"><i></i>' + g[1] + '</span> <span class="hint">' + list.length + '</span>',
        '<div class="pcards">' +
          list
            .map(function (p) {
              return powerCard(p, false);
            })
            .join('') +
          '</div>'
      );
    });
    h += sec(
      'power',
      '파워 <span class="hint">' +
        pws.length +
        '개 · 이름을 누르면 펼쳐져요</span> <button class="mini ghost" data-pcall="1">모두 펼치기 / 접기</button>' +
        (ch === cur && basics.length
          ? ' <button class="mini ghost" data-pwcfg="1" title="기본 공격 · 밀치기 · 붙잡기처럼 누구나 가진 파워를 골라서 숨겨요">설정' +
            (hidePw.length ? ' · ' + hidePw.length + '개 숨김' : '') +
            '</button>'
          : ''),
      (ch === cur && pwCfgOpen
        ? '<div class="pwcfg"><b>기본 파워 숨기기</b><span class="hint">체크한 것은 시트와 한 장 요약에서 빠져요 (맵툴 내보내기에서도 빠져요)</span><div class="pwcfg-l">' +
          basics
            .map(function (p) {
              return (
                '<label><input type="checkbox" data-pwhide="' +
                esc(p.id) +
                '"' +
                (hidePw.indexOf(p.id) >= 0 ? ' checked' : '') +
                '> ' +
                esc(nmP(p)) +
                '</label>'
              );
            })
            .join('') +
          '</div></div>'
        : '') + (pb || '<p class="hint">아직 없어요.</p>')
    );
    if (ch === cur || (r.worn && r.worn.length) || armaShown(ch))
      h += sec(
        'gear',
        '장비 <span class="hint">' + (r.worn || []).length + (ch === cur ? ' · 줄을 누르면 고르거나 바꿀 수 있어요' : '') + '</span>',
        gearHtml(ch, r)
      );
    var feats = ownedOf(r, 'Feat'),
      mine = ch === cur,
      fsel = {},
      fopen = [];
    (r.selects || []).forEach(function (x) {
      if (x.type !== 'Feat' || x.swap) return;
      (x.picked || []).forEach(function (id) {
        fsel[id] = x;
      });
      if ((x.picked || []).length < x.number && !x.optional) fopen.push(x);
    });
    var fwhere = function (x) {
      var se = db.byId[x.from];
      return !se ? '' : se.t === 'Level' ? se.n + '레벨' : nm(se);
    };
    if (feats.length || (mine && fopen.length))
      h += sec(
        'feat',
        '재주 <span class="hint">' + feats.length + (mine ? ' · 「바꾸기」로 여기서 바로 고쳐요' : '') + '</span>',
        '<div class="ftiles">' +
          feats
            .map(function (e) {
              var t = (ch.tr || {})[e.id],
                d = (e.sp && e.sp['Short Description']) || '',
                x = fsel[e.id];
              return (
                '<div class="ftile' +
                (e.t === 'Feat' ? ' t-' + lc((e.sp || {})['Tier'] || 'heroic') : '') +
                '" data-el="' +
                esc(e.id) +
                '"><b>' +
                esc((t && t.n) || nm(e)) +
                (prereq(e, r, ch.level) === 'no' ? PRE_BADGE.no : '') +
                '</b>' +
                (d
                  ? '<small>' +
                    esc(t && t.f && t.f['Short Description'] && !trOrig[e.id] ? t.f['Short Description'] : glossAuto ? gsub(d) : d) +
                    '</small>'
                  : '') +
                (mine && x
                  ? '<span class="ft-a"><i>' +
                    esc(fwhere(x)) +
                    '</i><button class="mini ghost" data-fsel="' +
                    esc(x.key) +
                    '">바꾸기</button><button class="mini ghost" data-fdel="' +
                    esc(x.key) +
                    '" data-fid="' +
                    esc(e.id) +
                    '" title="빼기">×</button></span>'
                  : '') +
                '</div>'
              );
            })
            .join('') +
          (mine
            ? fopen
                .map(function (x) {
                  return (
                    '<div class="ftile todo" data-fsel="' +
                    esc(x.key) +
                    '"><b>+ 재주 고르기</b><small>' +
                    esc(fwhere(x)) +
                    ' · 비어 있어요</small></div>'
                  );
                })
                .join('')
            : '') +
          '</div>'
      );
    /* 그 밖의 보정: 계산은 됐지만 위에 자리가 없는 값들 + 조건부 보정 */
    var OTH = {
        'saving throws': '내성 굴림',
        'death saving throws': '죽음 내성 굴림',
        'attack rolls': '공격 굴림',
        'damage rolls': '피해 굴림',
        'damage': '피해',
        'inherent attack': '내재 공격 · 피해',
        'action points': '액션 포인트'
      },
      oth = '';
    Object.keys(s)
      .sort()
      .forEach(function (k) {
        if (!s[k]) return;
        var lab = OTH[k],
          m;
        if (!lab && (m = /^resist:(.+)$/.exec(k))) lab = '저항 ' + (gloss(m[1]) || m[1]);
        if (!lab && (m = /^(.+):(attack|damage)$/.exec(k)))
          lab =
            (m[2] === 'attack' ? '공격' : '피해') +
            ' (' +
            m[1]
              .split(',')
              .map(function (x) {
                x = x.trim();
                var e2 = db.byId[x.toUpperCase()];
                return e2 ? e2.n : gloss(x.replace(/ group$/, '')) || x;
              })
              .join(' · ') +
            ')';
        if (lab) oth += '<div data-why="' + esc(k) + '"><small>' + esc(lab) + '</small><b>' + (s[k] > 0 ? '+' : '') + s[k] + '</b></div>';
      });
    var pas = passiveHtml(ch, r);
    if (oth || pas.n || ch === cur)
      h += sec(
        'other',
        '패시브 효과 <span class="hint">' + pas.n + ' · 지금 적용 중인 글로 된 효과</span>',
        pas.html + (oth ? '<div class="pasg"><div class="pasg-h"><b>그 밖의 수치 보정</b></div><div class="vit oth">' + oth + '</div></div>' : '')
      );
    if (r.warnings.length) h += '<p class="hint">확인 필요: ' + esc(r.warnings.slice(0, 5).join(' / ')) + '</p>';
    return h;
  }
