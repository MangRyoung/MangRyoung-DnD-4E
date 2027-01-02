  /* ── 조각 12_picker.js — 고르기 창 ── */
  /* ---------- 고르기 창 ---------- */
  /* 클래스 · 종족 · 패러곤 경로 등: 수치와 주는 것(특성 · 파워)을 먼저, 설정 글은 접어서 뒤에. */
  var MECH = {
    'Class': [
      'Role',
      'Power Source',
      'Key Abilities',
      'Hit Points at 1st Level',
      'Hit Points per Level Gained',
      'Healing Surges',
      'Bonus to Defense',
      'Armor Proficiencies',
      'Weapon Proficiencies',
      'Implements',
      'Trained Skills',
      'Class Skills',
      'Build Options'
    ],
    'Race': ['Ability Scores', 'Size', 'Speed', 'Vision', 'Languages', 'Skill Bonuses']
  };
  MECH['Hybrid Class'] = MECH['Class'];
  var MECH_KO = {
    'Role': '역할',
    'Power Source': '파워 원천',
    'Key Abilities': '주요 능력치',
    'Hit Points at 1st Level': '1레벨 HP',
    'Hit Points per Level Gained': '레벨당 HP',
    'Healing Surges': '원기 횟수',
    'Bonus to Defense': '방어 보너스',
    'Armor Proficiencies': '갑옷 숙련',
    'Weapon Proficiencies': '무기 숙련',
    'Implements': '도구',
    'Trained Skills': '숙련 기술',
    'Class Skills': '클래스 기술',
    'Build Options': '빌드',
    'Ability Scores': '능력치',
    'Size': '크기',
    'Speed': '이동',
    'Vision': '시야',
    'Languages': '언어',
    'Skill Bonuses': '기술 보너스'
  };
  var RICH_TYPES = /^(Class|Hybrid Class|Race|Paragon Path|Epic Destiny|Theme|Build)$/;
  function gives(e) {
    var out = [],
      seen = {};
    var push = function (el, lv) {
      if (!el || seen[el.id]) return;
      seen[el.id] = 1;
      out.push({ el: el, lv: lv || 0 });
    };
    (function walk(x, depth, lv0) {
      (x.r || []).forEach(function (rule) {
        var a = rule[1];
        if (rule[0] !== 'grant') return;
        var t = db.get(a.name, a.type),
          lv = +a.level || lv0 || 0;
        if (!t) return;
        if (/^(Grants|Internal|Trait Package)$/.test(t.t)) {
          if (depth < 3) walk(t, depth + 1, lv);
        } else if (/^(Power|Class Feature|Racial Trait|Feat)$/.test(t.t)) {
          push(t, lv);
          if (depth < 3 && t.t !== 'Power') walk(t, depth + 1, lv);
        }
      });
    })(e, 0, 0);
    ['Class Features', 'Powers', '_DisplayPowers', 'Racial Traits', '_PARSED_SUB_FEATURES', '_PARSED_CLASS_FEATURE'].forEach(function (k) {
      String((e.sp || {})[k] || '')
        .split(',')
        .forEach(function (tok) {
          tok = tok.trim();
          if (!tok) return;
          var t = db.byId[tok] || (/^ID_/.test(tok) ? null : db.get(tok, 'Class Feature') || db.get(tok, 'Racial Trait') || db.get(tok, 'Power'));
          if (t && t.sp && t.sp['Level']) push(t, +t.sp['Level'] || 0);
          else push(t, 0);
        });
    });
    out.sort(function (a, b) {
      return a.lv - b.lv;
    });
    return out;
  }
  /* 클래스 · 종족의 수치 칸: [{k, label, html}]. 고르기 창의 비교표도 이것을 읽는다 */
  function mechCells(e) {
    var sp = e.sp || {};
    return (MECH[e.t] || [])
      .filter(function (k) {
        return sp[k];
      })
      .map(function (k) {
        var v = (tview(e) && TR(e) && (TR(e).f || {})[k]) || sp[k];
        if (k === 'Role' || k === 'Power Source') v = v.split('.')[0];
        return { k: k, label: MECH_KO[k], html: esc(v) };
      });
  }
  function richDetail(e) {
    var sp = e.sp || {},
      used = {},
      h =
        '<div class="rd"><h3>' +
        tname(e, nm(e)) +
        ' <span class="hint">' +
        esc(typeKo(e.t)) +
        (e.src ? ' · ' + esc(e.src.join(', ')) : '') +
        '</span></h3>';
    if (sp['Short Description']) {
      h += '<p><b>' + tx(e, 'Short Description', sp['Short Description']) + '</b></p>';
      used['Short Description'] = 1;
    }
    var trfl = tview(e) && TR(e) && TR(e).fl;
    if (trfl) h += '<p class="fl"><span class="mine">' + esc(trfl) + '</span></p>';
    if (e.pre || e.pp) h += '<p><b>선행 조건</b> ' + esc(e.pp || e.pre) + '</p>';
    var mech = mechCells(e);
    if (mech.length)
      h +=
        '<div class="mech">' +
        mech
          .map(function (c) {
            used[c.k] = 1;
            return '<div><small>' + c.label + '</small><span>' + c.html + '</span></div>';
          })
          .join('') +
        '</div>';
    var g = gives(e),
      feats = g.filter(function (x) {
        return x.el.t !== 'Power';
      }),
      pws = g.filter(function (x) {
        return x.el.t === 'Power' && x.el.sp && x.el.sp['Power Usage'];
      });
    if (feats.length) {
      h += '<h4>특성</h4>';
      feats.forEach(function (x) {
        var t = x.el;
        var tt = TR(t),
          tvw = tview(t),
          sd = t.sp && t.sp['Short Description'];
        h +=
          '<details class="ft" data-ftid="' +
          esc(t.id) +
          '"><summary>' +
          (tvw && tt && tt.n ? esc(tt.n) + ' <small class="hint">' + esc(t.n) + '</small>' : esc(t.n)) +
          (x.lv > 1 ? ' <span class="badge">' + x.lv + '레벨</span>' : '') +
          (sd
            ? ' <span class="hint">' +
              esc(tvw && tt && tt.f && tt.f['Short Description'] ? tt.f['Short Description'] : glossAuto && tvw ? gsub(sd) : sd) +
              '</span>'
            : '') +
          '</summary>' +
          (RICH_TYPES.test(t.t) ? '<p>' + rich(t.body || '') + '</p>' : cardHtml(t)) +
          '</details>';
      });
    }
    if (pws.length) {
      h +=
        '<h4>주는 파워</h4><div class="pcards one">' +
        pws
          .map(function (x) {
            return powerCard(x.el, false);
          })
          .join('') +
        '</div>';
    }
    if (e.t === 'Class' || e.t === 'Hybrid Class') {
      var mine = (db.byType['Power'] || []).filter(function (p) {
        return (p.cat || []).indexOf(e.id) >= 0 && p.sp && p.sp['Power Usage'] && (p.cat || []).indexOf('1') >= 0;
      });
      [
        ['at', '1레벨 무제한 파워'],
        ['enc', '1레벨 조우 파워'],
        ['day', '1레벨 일일 파워']
      ].forEach(function (u) {
        var list = mine
          .filter(function (p) {
            return usageClass(p) === u[0];
          })
          .sort(function (a, b) {
            return a.n < b.n ? -1 : 1;
          });
        if (list.length)
          h +=
            '<details class="ft pg ' +
            u[0] +
            '"><summary>' +
            u[1] +
            ' <span class="hint">' +
            list.length +
            '개 · 눌러서 보기</span></summary><div class="pcards one">' +
            list
              .map(function (p) {
                return powerCard(p, false);
              })
              .join('') +
            '</div></details>';
      });
    }
    var sels = (e.r || []).filter(function (r) {
      return r[0] === 'select';
    });
    if (sels.length)
      h +=
        '<p class="hint">고르는 것: ' +
        sels
          .map(function (r) {
            return esc(typeKo(r[1].type) + ' ' + (r[1].number || 1) + '개');
          })
          .join(' · ') +
        '</p>';
    var lore = e.fl ? '<p class="fl">' + esc(e.fl) + '</p>' : '';
    Object.keys(sp).forEach(function (k) {
      if (used[k] || k.charAt(0) === '_' || /^(type|Full Text|Class Features|Powers|Power Name|Racial Traits|Trait Package)$/i.test(k)) return;
      lore += '<p><b>' + esc(rowLabel(k)) + '</b> ' + tx(e, k, sp[k]) + '</p>';
    });
    if (e.body) lore += '<p>' + tx(e, '_body', e.body) + '</p>';
    if (lore) h += '<details class="ft lore"><summary>설정 · 소개 글 <span class="hint">눌러서 보기</span></summary>' + lore + '</details>';
    return h + trBar(e) + '</div>';
  }
  var F_KO = {
    'Weight': '무게',
    'Armor Bonus': '방어 보너스',
    'Minimum Enhancement Bonus': '최소 강화',
    'Check': '판정 벌점',
    'Speed': '이동 벌점',
    'Gold': '가격',
    'Silver': '가격(은)',
    'Special': '특수',
    'Armor Type': '갑옷 분류',
    'Item Slot': '부위',
    'Armor Category': '종류',
    'Damage': '피해',
    'Proficiency Bonus': '숙련 보너스',
    'Weapon Category': '무기 분류',
    'Hands Required': '손',
    'Group': '무기군',
    'Properties': '속성',
    'Range': '사거리',
    'Level': '레벨',
    'Rarity': '희귀도',
    'Magic Item Type': '물품 종류',
    'Enhancement': '강화',
    'Critical': '치명타',
    'Property': '특성',
    'Power': '파워',
    'Requirement': '요구 조건',
    'Tier': '티어',
    'Short Description': '요약',
    'Prerequisite': '선행 조건',
    'Weapon': '무기',
    'Armor': '갑옷',
    'Size': '크기',
    'Key Ability': '주 능력치',
    'Benefit': '혜택',
    'Associated Skills': '관련 기술',
    'Associated Languages': '관련 언어',
    'Campaign': '캠페인',
    'Key Skill': '주 기술',
    'Component Cost': '재료비',
    'Market Price': '시세',
    'Time': '시간',
    'Duration': '지속',
    'Category': '분류',
    'Alignment': '성향',
    'Domains': '영역',
    'Granted Powers': '주는 파워',
    'Characteristics': '성격',
    'Physical Qualities': '신체 특징',
    'Immortality': '불멸'
  };
  var TIER_KO = { heroic: '영웅', paragon: '패러곤', epic: '에픽' },
    RAR_KO = { common: '일반', uncommon: '비범', rare: '희귀', mundane: '평범' };
  var readablePre = function (e) {
    if (e.pp) return e.pp;
    return String(e.pre || '')
      .split(/[;,]/)
      .map(function (x) {
        return x.trim();
      })
      .filter(function (x) {
        return x && !/^[~!]/.test(x) && !/unselectable|not selectable/i.test(x);
      })
      .join(', ');
  };
  var idNames = function (t) {
    return String(t).replace(/ID_[A-Z0-9_()\-]+/g, function (id) {
      return db.byId[id] ? db.byId[id].n : id;
    });
  };
  var ITEM_TYPES = /^(Armor|Weapon|Gear|Magic Item|Superior Implement|Item Set|Ritual|Ritual Scroll)$/;
  /* 재주 · 물품 카드의 칸: chip = 짧은 값(위의 네모 칸), 아니면 글 줄. 고르기 창의 비교표도 이것을 읽는다 */
  function cardCells(e) {
    var sp = e.sp || {},
      own = (tview(e) && TR(e) && TR(e).f) || {},
      out = [],
      skip = {
        'Tier': 1,
        'Rarity': 1,
        'Short Description': 1,
        'Level': ITEM_TYPES.test(e.t),
        'Magic Item Type': 1,
        'type': 1,
        'Type': 1,
        'Full Text': 1,
        'Associated Power Info': 1,
        'Associated Powers': 1,
        'Container': 1
      };
    Object.keys(sp).forEach(function (k) {
      var v = String(sp[k]).trim();
      if (!v || v === '-' || skip[k] || k.charAt(0) === '_') return;
      v = idNames(v);
      if (k === 'Gold') v = Number(v).toLocaleString() + ' gp';
      if (k === 'Weight') v = v + ' lb';
      if (k === 'Proficiency Bonus' || k === 'Armor Bonus') v = '+' + v.replace(/^\+/, '');
      var tk = /^(Gold|Weight|Proficiency Bonus|Armor Bonus)$/.test(k) ? '' : own[k];
      if (v.length <= 30 && v.indexOf('\n') < 0)
        out.push({ k: k, chip: true, label: rowLabel(k), html: tk ? '<span class="mine">' + esc(tk) + '</span>' : esc(v) });
      else out.push({ k: k, label: F_KO[k] || gloss(k) || k, html: k === '하우스룰' ? rich(v) : tx(e, k, v) });
    });
    return out;
  }
  function cardHtml(e, preState) {
    var sp = e.sp || {},
      isItem = ITEM_TYPES.test(e.t),
      isFeat = e.t === 'Feat';
    var tier = lc(sp['Tier']),
      rar = lc(sp['Rarity']) || (isItem && e.t !== 'Magic Item' ? 'mundane' : '');
    var cls = isFeat ? 'feat t-' + (tier || 'heroic') : isItem ? 'item r-' + (rar || 'common') : 'misc';
    var right = isFeat
      ? (TIER_KO[tier] || sp['Tier'] || '') + ' 재주'
      : isItem
        ? [typeKo(e.t === 'Magic Item' ? sp['Magic Item Type'] || '마법 물품' : e.t), sp['Level'] ? sp['Level'] + '레벨' : '', RAR_KO[rar] || '']
            .filter(Boolean)
            .join(' · ')
        : typeKo(e.t);
    var tv = tview(e);
    var h =
      '<div class="gc ' + cls + '"><div class="gh"><span class="pn">' + tname(e, nm(e)) + '</span><span class="pd">' + esc(right) + '</span></div>';
    if (sp['Short Description']) h += '<div class="gm">' + tx(e, 'Short Description', sp['Short Description']) + '</div>';
    var chips = '',
      rows = '';
    cardCells(e).forEach(function (c) {
      if (c.chip) chips += '<div><small>' + esc(c.label) + '</small><span>' + c.html + '</span></div>';
      else rows += '<div class="pr' + (c.k === '하우스룰' ? ' hr' : '') + '"><b>' + esc(c.label) + '</b><span>' + c.html + '</span></div>';
    });
    var pre = readablePre(e);
    if (pre)
      rows =
        '<div class="pr pre ' +
        (preState || '') +
        '"><b>선행 조건</b><span>' +
        esc(pre) +
        (preState ? ' ' + PRE_BADGE[preState] : '') +
        '</span></div>' +
        rows;
    if (chips) h += '<div class="gs">' + chips + '</div>';
    h +=
      '<div class="pb">' +
      (e.fl ? '<p class="pfl">' + (tv && TR(e) && TR(e).fl ? esc(TR(e).fl) : esc(e.fl)) + '</p>' : '') +
      rows +
      (e.body ? '<div class="pr"><span>' + tx(e, '_body', e.body) + '</span></div>' : '') +
      (e.src ? '<p class="psrc">' + esc(e.src.join(', ')) + '</p>' : '') +
      '</div>' +
      trBar(e) +
      '</div>';
    return h;
  }
  function fields(e, preState) {
    if (RICH_TYPES.test(e.t)) return richDetail(e);
    if (!(e.t === 'Power' && e.sp && e.sp['Power Usage'])) return cardHtml(e, preState);
    if (e.t === 'Power' && e.sp && e.sp['Power Usage'])
      return '<div class="pcards one">' + powerCard(e, true) + '</div>' + (e.pre ? '<p class="hint">선행 조건: ' + esc(e.pp || e.pre) + '</p>' : '');
    var h = '<h3>' + esc(nm(e)) + ' <span class="hint">' + esc(typeKo(e.t)) + (e.src ? ' · ' + esc(e.src.join(', ')) : '') + '</span></h3>';
    if (e.fl) h += '<p class="fl">' + esc(e.fl) + '</p>';
    if (e.pre || e.pp) h += '<p><b>선행 조건</b> ' + esc(e.pp || e.pre) + '</p>';
    var sp = e.sp || {};
    Object.keys(sp).forEach(function (k) {
      if (k.charAt(0) === '_' || /^(type|Full Text)$/i.test(k)) return;
      h +=
        '<p><b>' +
        esc(k) +
        '</b> ' +
        esc(
          String(sp[k]).replace(/ID_[A-Z0-9_()\-]+/g, function (id) {
            return db.byId[id] ? db.byId[id].n : id;
          })
        ) +
        '</p>';
    });
    if (e.body) h += '<p>' + esc(e.body) + '</p>';
    return h;
  }
  function short(e) {
    var sp = e.sp || {};
    return sp['Display'] || sp['Short Description'] || (sp['Tier'] ? sp['Tier'] : '') || (e.src ? e.src[0] : '');
  }
