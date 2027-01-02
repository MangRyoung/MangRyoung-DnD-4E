  /* ── 조각 07_power_card.js — 파워 카드 ── */
  /* ---------- 파워 카드 ---------- */
  var USE_KO = { 'at-will': '무제한', 'encounter': '조우', 'daily': '일일' };
  var ACT_KO = {
    'standard action': '표준 행동',
    'move action': '이동 행동',
    'minor action': '보조 행동',
    'free action': '자유 행동',
    'immediate interrupt': '즉시 방해',
    'immediate reaction': '즉시 반응',
    'opportunity action': '기회 행동',
    'no action': '행동 없음'
  };
  /* 겹친 칸 이름표: "Hit (2)" → 명중, "Secondary Hit" → 2차 명중, "Tertiary Hit" → 3차 명중 */
  function rowLabel(k) {
    k = String(k)
      .trim()
      .replace(/ \(\d+\)$/, '');
    var m = /^(Secondary|Tertiary) (.+)$/.exec(k),
      whole = gloss(k) || ROW_KO[k] || F_KO[k];
    if (whole) return whole;
    if (m) {
      var b = gloss(m[2]) || ROW_KO[m[2]] || F_KO[m[2]] || m[2];
      return (m[1] === 'Secondary' ? '2차 ' : '3차 ') + b;
    }
    return k;
  }
  var ROW_KO = {
    'Trigger': '발동 조건',
    'Requirement': '요구 조건',
    'Prerequisite': '선행 조건',
    'Target': '대상',
    'Primary Target': '1차 대상',
    'Secondary Target': '2차 대상',
    'Attack': '공격',
    'Primary Attack': '1차 공격',
    'Secondary Attack': '2차 공격',
    'Hit': '명중',
    'Miss': '빗나감',
    'Effect': '효과',
    'Special': '특수',
    'Sustain': '유지',
    'Sustain Minor': '유지 (보조)',
    'Sustain Standard': '유지 (표준)',
    'Sustain Move': '유지 (이동)',
    'Augment': '증강',
    'Aftereffect': '후속 효과',
    'Level': '레벨'
  };
  var ROW_ORDER = [
    'Trigger',
    'Requirement',
    'Prerequisite',
    'Target',
    'Primary Target',
    'Attack',
    'Primary Attack',
    'Hit',
    'Miss',
    'Effect',
    'Secondary Target',
    'Secondary Targets',
    'Secondary Attack',
    'Secondary Hit',
    'Secondary Miss',
    'Secondary Effect',
    'Tertiary Target',
    'Tertiary Attack',
    'Tertiary Hit',
    'Tertiary Miss',
    'Tertiary Effect',
    'Aftereffect',
    'Sustain',
    'Sustain Minor',
    'Sustain Move',
    'Sustain Standard',
    'Special'
  ];
  var PC_SKIP = {
    'Power Usage': 1,
    'Display': 1,
    'Keywords': 1,
    'Action Type': 1,
    'Attack Type': 1,
    'Power Type': 1,
    'Class': 1,
    'Level': 1,
    'type': 1,
    'Full Text': 1
  };
  /* 주사위 · [W] · 방어 이름을 굵게 */
  var rich = function (t) {
    return esc(t)
      .replace(/(\d+d\d+|\d+\[W\]|\b(?:AC|Fortitude|Reflex|Will)\b)/g, '<b>$1</b>')
      .replace(/\n\s*/g, '<br>');
  };
  function usageKo(p) {
    var u = lc(p.sp && p.sp['Power Usage']);
    for (var k in USE_KO)
      if (u.indexOf(k) >= 0) return USE_KO[k] + (u.replace(k, '').trim() ? ' ' + p.sp['Power Usage'].replace(new RegExp(k, 'i'), '').trim() : '');
    return (p.sp && p.sp['Power Usage']) || '';
  }
  /* 딸린 파워(_ChildPower: Fire Hawk → Fire Hawk Attack 같은 2차 공격 · 연계 파워)는 어미 카드 안에 같이 보여 준다 */
  /* 아이템 파워: 마법 물품의 「Power」 칸 글("Power (Daily): Minor Action. …")을 파워 카드로 만든다. 장비 칸에 낀 것만. */
  var ITEMPW = {};
  function itemPowersOf(e) {
    if (ITEMPW[e.id]) return ITEMPW[e.id];
    var P = String((e.sp || {})['Power'] || '').trim(),
      out = [];
    if (!P) return (ITEMPW[e.id] = out);
    var parts = P.split(/\n(?=(?:(?:Attack|Utility) )?(?:Power\s*\(|Utility \())/).filter(function (x) {
      return /^(?:(?:Attack|Utility) )?(?:Power|Utility)\b/.test(x.trim());
    });
    parts.forEach(function (tx0, i) {
      tx0 = tx0.trim();
      var head = tx0.split('\n')[0];
      var u = /\b(Daily|Encounter|At-Will|Consumable)\b/i.exec(head),
        use = u
          ? u[1].replace(/^./, function (c) {
              return c.toUpperCase();
            })
          : 'Daily';
      var am = /\b((?:Standard|Move|Minor|Free|No|Opportunity) Action|Immediate (?:Interrupt|Reaction))\b/i.exec(tx0),
        act = am
          ? am[1]
              .replace(/\b\w/g, function (c) {
                return c.toUpperCase();
              })
              .replace(/ Action$/, ' Action')
          : '';
      var kw = [];
      var pm = /\(([^)]*)\)/.exec(head);
      if (pm)
        pm[1].split(/[•✦,*]/).forEach(function (k) {
          k = k.trim();
          if (k && !/^(Daily|Encounter|At-Will|Consumable)$/i.test(k) && !/Action$/i.test(k)) kw.push(k);
        });
      /* 본문: 머리(「Power (…): Minor Action.」)를 떼고, Trigger/Effect 같은 이름표가 있으면 칸으로 나눈다 */
      var body = tx0;
      if (am) {
        var ai = tx0.indexOf(am[0]) + am[0].length;
        body = tx0.slice(ai).replace(/^\)?\s*[.:]?\s*/, '');
      } else body = tx0.replace(/^[^:]*:\s*/, '');
      var atk = D4EArma.is(e) ? D4EArmaAtk.split(body) : null;
      if (atk && atk.atk) body = atk.text;
      var sp = { 'Power Usage': use, 'Display': 'Item Power', 'Power Type': 'Item', '_Item': e.id };
      if (act) sp['Action Type'] = act;
      if (kw.length) sp['Keywords'] = kw.join(', ');
      if (atk && atk.atk) Object.assign(sp, D4EArmaAtk.toSp(atk.atk));
      var lab = /(?:^|\n|\.\s+)(Trigger|Requirement|Target|Attack|Hit|Miss|Effect|Special|Sustain \w+):\s*/g,
        lm,
        marks = [];
      while ((lm = lab.exec(body))) marks.push({ k: lm[1], at: lm.index + (/^\./.test(lm[0]) ? 1 : 0), end: lab.lastIndex });
      if (marks.length) {
        var pre = body.slice(0, marks[0].at).trim();
        marks.forEach(function (m, j) {
          var v = body.slice(m.end, j + 1 < marks.length ? marks[j + 1].at : body.length).trim();
          if (v) sp[m.k] = v;
        });
        if (pre) sp['Effect'] = pre + (sp['Effect'] ? '\n' + sp['Effect'] : '');
      } else if (body.trim()) sp['Effect'] = body.trim();
      out.push({
        id: e.id + '~p' + (i + 1),
        n: e.n + (parts.length > 1 ? ' (' + (i + 1) + ')' : ''),
        t: 'Power',
        src: e.src,
        sp: sp,
        cat: [],
        _item: e.id
      });
    });
    return (ITEMPW[e.id] = out);
  }
  function itemPowers(ch) {
    var q = (ch && ch.eq) || {},
      seen = {},
      out = [];
    Object.keys(q).forEach(function (k) {
      [].concat(q[k] || []).forEach(function (id) {
        var e = db.byId[id];
        if (!e || seen[id] || e.t === 'Power') return;
        seen[id] = 1;
        itemPowersOf(e).forEach(function (p) {
          out.push(p);
        });
      });
    });
    return out;
  }
  function childPowers(p) {
    return String((p.sp || {})['_ChildPower'] || '')
      .split(',')
      .map(function (x) {
        return db.byId[x.trim()];
      })
      .filter(function (c) {
        return c && c.t === 'Power' && c.id !== p.id;
      });
  }
  function isChildOwned(r, p) {
    var par = (p.sp || {})['_ParentPower'];
    return !!(
      par &&
      r.owned[par] &&
      childPowers(r.owned[par]).some(function (c) {
        return c.id === p.id;
      })
    );
  }
  /* 사이오닉 증강 버전(_AugmentVersions: 「… (Augment N)」)도 어미 카드 안에 접어서 넣는다 */
  function augVersions(p) {
    return String((p.sp || {})['_AugmentVersions'] || '')
      .split(',')
      .map(function (x) {
        return db.byId[x.trim()];
      })
      .filter(function (c) {
        return c && c.t === 'Power';
      });
  }
  function augLabel(c) {
    var m = /\(Augment (\d+)\)\s*$/.exec(c.n);
    return m ? '증강 ' + m[1] + (m[1] === '0' ? ' · 포인트 안 씀' : ' · 파워 포인트 ' + m[1]) : c.n;
  }
  function powerCard(p, open, nested) {
    var kids = nested ? [] : childPowers(p),
      augs = nested ? [] : augVersions(p);
    p = eff(p, calcCtx && calcCtx.ch);
    var sp = p.sp || {},
      cls = usageClass(p),
      act = sp['Action Type'] || '',
      rows = [],
      seen = {};
    var plan = riderPlan(p, calcCtx);
    var add = function (k) {
      if (sp[k] == null || seen[k] || PC_SKIP[k] || k.charAt(0) === '_') return;
      seen[k] = 1;
      if (plan && plan.rows[k]) {
        rows.push(riderRow(p, k, plan));
        return;
      }
      rows.push(
        '<div class="pr' +
          (k === '하우스룰' ? ' hr' : '') +
          '"><b>' +
          esc(k === '하우스룰' ? k : rowLabel(k)) +
          '</b><span>' +
          (k === '하우스룰' ? rich(sp[k]) : riderTx(p, k, sp[k], plan)) +
          '</span></div>'
      );
    };
    add('하우스룰');
    ROW_ORDER.forEach(add);
    Object.keys(sp).forEach(add);
    if (calcCtx && calcCtx.r.mods)
      calcCtx.r.mods.forEach(function (m) {
        if (
          m.name !== p.n ||
          (m.type && m.type !== 'Power') ||
          m.value == null ||
          !String(m.value).trim() ||
          /^[\d.+-]+$/.test(String(m.value).trim())
        )
          return;
        var se = db.byId[m.src];
        rows.push(
          '<div class="pr md"><b>' +
            esc(se ? se.n : m.field) +
            '</b><span>' +
            (tv && glossAuto ? rich(gsub(m.value)) : rich(m.value)) +
            '</span></div>'
        );
      });
    var tv = tview(p),
      sub = function (x) {
        return tv && glossAuto ? gsub(x) : x;
      };
    var h =
      '<details class="pc ' +
      cls +
      '"' +
      (open ? ' open' : '') +
      ' data-pc="' +
      esc(p.id) +
      '"><summary><span class="pn">' +
      tname(p) +
      '</span>' +
      (function () {
        var a0 = attackInfo(p),
          m0 = a0 && a0.main;
        return m0
          ? '<span class="ps">' + (m0.sure ? '확정' : (m0.atk >= 0 ? '+' : '') + m0.atk) + (m0.dmg ? ' · ' + esc(m0.dmg) : '') + '</span>'
          : '';
      })() +
      (cls.indexOf('util') >= 0 ? '<span class="pu ' + USE_CL[usageOrder(p)] + '">' + USE_NAMES[usageOrder(p)] + '</span>' : '') +
      '<span class="pd">' +
      esc(sp['Display'] || '') +
      '</span></summary>';
    h +=
      '<div class="pm"><span><i class="dot"></i>' +
      esc(usageKo(p)) +
      (sp['Keywords'] ? ' ✦ ' + (tv && TR(p) && (TR(p).f || {})['Keywords'] ? esc(TR(p).f['Keywords']) : esc(sub(sp['Keywords']))) : '') +
      '</span><span>' +
      esc(gloss(act) || ACT_KO[lc(act)] || act) +
      (sp['Attack Type'] ? ' · ' + riderTx(p, 'Attack Type', sp['Attack Type'], plan, true) : '') +
      '</span></div>';
    var aiA = attackInfo(p),
      ai = aiA && aiA.main;
    if (ai)
      h +=
        '<div class="pa" title="누르면 보정 내역"><span>' +
        (ai.sure ? '<b>확정 명중</b>' : '공격 <b>' + (ai.atk >= 0 ? '+' : '') + ai.atk + '</b> vs ' + esc(vsWord(ai.vs))) +
        '</span>' +
        (ai.dmg ? '<span>피해 <b>' + esc(ai.dmg) + '</b></span>' : '') +
        (ai.crit ? '<span class="cr">치명타 ' + esc(ai.crit) + '</span>' : '') +
        (aiA.off ? '<span class="cr">보조 손 ' + (aiA.off.atk >= 0 ? '+' : '') + aiA.off.atk + ' · ' + esc(aiA.off.dmg) + '</span>' : '') +
        (aiA.sec
          ? '<span class="cr">2차 ' +
            (aiA.sec.atk >= 0 ? '+' : '') +
            aiA.sec.atk +
            ' vs ' +
            esc(aiA.sec.vs === 'Fortitude' ? 'Fort' : aiA.sec.vs === 'Reflex' ? 'Ref' : aiA.sec.vs) +
            (aiA.sec.dmg ? ' · ' + esc(aiA.sec.dmg) : '') +
            '</span>'
          : '') +
        (ai.tool ? '<small' + (ai.noTool ? ' class="notool"' : '') + '>' + esc(ai.tool) + ' ▾</small>' : '<small>▾</small>') +
        '</div>';
    h += abilityPicker(p);
    h +=
      '<div class="pb">' +
      (p.fl ? '<p class="pfl">' + (tv && TR(p) && TR(p).fl ? esc(TR(p).fl) : esc(p.fl)) + '</p>' : '') +
      rows.join('') +
      (p.body && !rows.length ? '<div class="pr"><span>' + tx(p, '_body', p.body) + '</span></div>' : '') +
      (kids.length
        ? '<div class="pkids"><small>이 파워에 딸린 파워</small>' +
          kids
            .map(function (c) {
              return powerCard(c, true, true);
            })
            .join('') +
          '</div>'
        : '') +
      (augs.length
        ? '<div class="pkids paug"><small>증강 버전 — 누르면 펼쳐져요</small>' +
          augs
            .map(function (c) {
              return '<div class="paugl">' + esc(augLabel(c)) + '</div>' + powerCard(c, false, true);
            })
            .join('') +
          '</div>'
        : '') +
      (p.src && !nested ? '<p class="psrc">' + esc(p.src.join(', ')) + '</p>' : '') +
      '</div>' +
      trBar(p) +
      '</details>';
    return h;
  }

