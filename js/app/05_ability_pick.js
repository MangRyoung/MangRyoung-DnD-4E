  /* ── 조각 05_ability_pick.js — 능력치를 골라 쓰는 파워(지능 · 지혜 · 매력 중 하나) ── */
  /* 01-02 망령 「퓨어 글로우처럼 데미지 공식이 int or wis or cha같은거면 애가 계산을 못하더라. 그런거 선택할 수 있게 해줘」:
   * 파워 글의 「Intelligence, Wisdom, or Charisma modifier」 묶음을 한 능력치로 바꿔 명중 · 피해 · 맵툴 글이 같이 따른다.
   * 고른 것은 ch.abPick[파워 id], 안 골랐으면 수정치가 가장 높은 것. 글을 읽는 곳은 여기 하나 */
  var AB_EN_RE = '(?:Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma)',
    AB_KO_RE = '(?:근력|건강|민첩|지능|지혜|매력)',
    /* 「A, B, or C modifier」 · 「A modifier or your B modifier」 — 뒤에 damage 가 오거나 modifier 가 든 것만(「Strength or Dexterity check」 는 규칙 글이라 그대로) */
    AB_LIST_EN = new RegExp(
      AB_EN_RE + '(?: modifier)?(?:,? (?:or )?(?:your )?' + AB_EN_RE + '(?: modifier)?)*,? or (?:your )?' + AB_EN_RE + '(?: modifier)?',
      'gi'
    ),
    AB_LIST_KO = new RegExp(
      AB_KO_RE +
        '(?: 수정치)?(?:(?:,? (?:또는|혹은) |이나 |나 | · |, |[와과] )' +
        AB_KO_RE +
        '(?: 수정치)?)+(?: (?:중|가운데) (?:하나|높은 [것쪽])(?:의)?)?(?: 수정치)?(?! 대신)',
      'g'
    ),
    /* 공격 줄: 「A, B, or C + 4 vs. Will」 · 「A +2 vs. Reflex, B +2 vs. Reflex, or C +2 vs. Reflex」. 노리는 방어가 서로 다르면 건드리지 않는다 */
    AB_DEF = ' vs\\.?\\s+((?:AC|Fortitude|Reflex|Will)(?: or (?:AC|Fortitude|Reflex|Will))?)',
    AB_ONE = AB_EN_RE + '(?: modifier)?(\\s*\\+\\s*\\d+)?',
    AB_ATK = new RegExp(AB_ONE + '(?:' + AB_DEF + ')?(?:,? (?:or )?' + AB_ONE + '(?:' + AB_DEF + ')?)*,? or ' + AB_ONE + AB_DEF, 'gi'),
    AB_FIELDS = ['Attack', 'Primary Attack', 'Hit', 'Miss', 'Effect', 'Secondary Attack', 'Secondary Hit'];
  function abilitiesIn(text) {
    var out = [];
    String(text).replace(new RegExp(AB_EN_RE + '|' + AB_KO_RE, 'gi'), function (x) {
      var en = E.ABILITIES.filter(function (a) {
        return a === x || AB_KO[a] === x || lc(a) === lc(x);
      })[0];
      if (en && out.indexOf(en) < 0) out.push(en);
    });
    return out;
  }
  function abilityMod(st, a) {
    return Math.floor(((st[lc(a)] || 10) - 10) / 2);
  }
  /* 묶음 하나에서 쓸 능력치: 고른 것이 들어 있으면 그것, 아니면 가장 높은 것(같으면 먼저 적힌 것) */
  function abilityOfList(list, p, ctx) {
    var own = (ctx.ch.abPick || {})[p.id];
    if (list.indexOf(own) >= 0) return own;
    return list.reduce(function (best, a) {
      return abilityMod(ctx.r.stats, a) > abilityMod(ctx.r.stats, best) ? a : best;
    });
  }
  /* 글 속의 묶음마다 fn(능력치 목록, 원래 글) 이 돌려준 글로 바꾼다 */
  function eachAbilityList(text, fn) {
    return String(text || '')
      .replace(AB_ATK, function (m, p1, d1, p2, d2, plus, vs) {
        var defs = m.match(new RegExp(AB_DEF, 'gi')).map(function (d) {
          return lc(d).replace(/[.\s]+/g, ' ');
        });
        if (
          defs.some(function (d) {
            return d !== defs[0];
          })
        )
          return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : got + (plus || '') + ' vs. ' + vs;
      })
      .replace(AB_LIST_EN, function (m, at, all) {
        var tail = String(all).slice(at + m.length);
        if (!/modifier/i.test(m) && !/^ damage\b/i.test(tail)) return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : got + ' modifier';
      })
      .replace(AB_LIST_KO, function (m) {
        if (!/수정치/.test(m) || (!/또는|혹은|이나 |나 |중 하나|가운데|높은| · /.test(m) && abilitiesIn(m).length < 3)) return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : AB_KO[got] + ' 수정치';
      });
  }
  /* 「highest ability modifier」 는 고르는 것이 아니라 늘 여섯 가운데 가장 높은 것 */
  function pickAbility(text, p, ctx) {
    var best = abilityOfList(E.ABILITIES, { id: '' }, ctx),
      top = String(text || '')
        .replace(/(?:your )?highest ability(?: score)?(?: modifier)?(?=(?:\s*\+\s*\d+)?\s+vs\b)/gi, best)
        .replace(/(?:your )?highest ability(?: score)? modifier(?! from)/gi, best + ' modifier');
    return eachAbilityList(top, function (list) {
      return abilityOfList(list, p, ctx);
    });
  }
  /* 파워 칸 전부를 고른 능력치로 바꾼 사본(자동화 구문 추천이 읽는다) */
  function pickedSp(p, ctx) {
    var sp = Object.assign({}, p.sp);
    AB_FIELDS.forEach(function (k) {
      if (sp[k]) sp[k] = pickAbility(sp[k], p, ctx);
    });
    return sp;
  }
  /* 이 파워에서 고를 수 있는 능력치(없으면 빈 목록) */
  function abilityChoices(p) {
    var out = [];
    AB_FIELDS.forEach(function (k) {
      eachAbilityList((p.sp || {})[k], function (list, m) {
        list.forEach(function (a) {
          if (out.indexOf(a) < 0) out.push(a);
        });
        return m;
      });
    });
    return out;
  }
  /* 파워 카드의 고르기 줄. 내 시트를 볼 때만 */
  function abilityPicker(p) {
    var ctx = calcCtx;
    if (!ctx || ctx.ch !== cur) return '';
    var list = abilityChoices(p);
    if (list.length < 2) return '';
    var own = (cur.abPick || {})[p.id],
      auto = abilityOfList(list, { id: '' }, ctx),
      chip = function (v, label, on) {
        return '<button type="button" data-abpick="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>';
      },
      sign = function (a) {
        var v = abilityMod(ctx.r.stats, a);
        return AB_KO[a] + ' ' + (v >= 0 ? '+' : '') + v;
      };
    return (
      '<div class="pabp" title="이 파워의 명중과 피해에 쓸 능력치"><small>능력치</small>' +
      chip('', '자동 (' + AB_KO[auto] + ')', list.indexOf(own) < 0) +
      list
        .map(function (a) {
          return chip(a, sign(a), a === own);
        })
        .join('') +
      '</div>'
    );
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-abpick]'),
      card = b && b.closest('.pc');
    if (!card || !cur) return;
    var id = card.getAttribute('data-pc'),
      v = b.getAttribute('data-abpick'),
      all = Object.assign({}, cur.abPick);
    if (v) all[id] = v;
    else delete all[id];
    cur.abPick = all;
    rebuild();
    /* 시트를 다시 그려도 보던 카드는 펴 둔다 */
    Array.prototype.forEach.call(document.querySelectorAll('#sheet details.pc'), function (d) {
      if (d.getAttribute('data-pc') === id) d.open = true;
    });
  });
