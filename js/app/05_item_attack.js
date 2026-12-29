  /* ── 조각 05_item_attack.js — 아르마 파워의 공격 계산(고정 명중 · 사용자 명중) ── */
  /* 12-23 망령(비단화살 님 「고정 명중 or 복사해간 사람 명중」): sp._Atk(js/arma_atk.js)를 읽어 attackInfo 와 같은 꼴로 돌려준다 */
  function itemAttackInfo(p, ctx) {
    var a = p.sp['_Atk'],
      d = a.dmg ? D4EArmaAtk.parseDmg(a.dmg) : null;
    return { main: a.mode === 'fix' ? fixedAttack(a, d) : userAttack(p, ctx, a, d) };
  }
  /* 고정 명중: 적은 값 그대로 — 낀 사람의 능력 · 무기 · 보정은 하나도 안 붙는다. fixedBuf(「버프 적용」)면 맵툴에서 걸린 버프 · 상태만 붙는다 */
  function fixedAttack(a, d) {
    var dice = d && d.n ? d.n + 'd' + d.die : '',
      flat = d ? d.flat : 0;
    return asSure({
      fixed: 1,
      fixedBuf: a.buf ? 1 : 0,
      terms: dice ? [{ n: d.n, d: d.die }] : [],
      dbonus: flat,
      flatOnly: !!d && !dice,
      isW: false,
      isI: false,
      die: '1d4',
      atk: a.hit,
      vs: a.vs,
      dmg: dice ? dice + (flat ? (flat > 0 ? '+' : '') + flat : '') : d ? String(flat) : '',
      crit: dice ? String(d.n * d.die + flat) : '',
      tool: (D4EArmaAtk.isSure(a) ? '고정 피해' : '고정 명중') + (a.buf ? ' · 버프 적용' : ''),
      noTool: false,
      A: [{ v: a.hit, label: '고정 명중' }],
      D: flat ? [{ v: flat, label: '고정 피해' }] : [],
      dice: dice,
      condA: [],
      condD: []
    });
  }
  /* 사용자 명중: 낀 캐릭터의 능력 · 무기(도구)로 calcAttack 을 그대로 돌린다. 「알아서」면 무기 · 도구 중 높은 쪽([W] 피해는 무기만) */
  function userAttack(p, ctx, a, d) {
    var q = ctx.ch.eq || {},
      hasW = !!q.main,
      hasI = !!(q.impl || q.implM),
      tools = a.tool ? [a.tool] : d && d.w ? ['무기'] : [hasW && '무기', hasI && '도구'].filter(Boolean),
      best = null;
    (tools.length ? tools : ['능력만']).forEach(function (tool) {
      var m = userAttackWith(p, ctx, a, d, tool);
      if (m && (!best || m.atk > best.atk || (m.atk === best.atk && m.dbonus > best.dbonus))) best = m;
    });
    return best;
  }
  function userAttackWith(p, ctx, a, d, tool) {
    var q = ctx.ch.eq || {},
      ab = abilityOf(a.abil, ctx.r.stats),
      W = tool === '무기' ? db.byId[q.main] || null : null,
      I = tool === '도구' ? db.byId[q.impl] || db.byId[q.implM] || null : null,
      enh = tool === '무기' ? db.byId[q.mainM] : tool === '도구' ? db.byId[q.implM] || I : null,
      dice = d && d.n ? (d.w ? d.n + '[W]' : d.n + 'd' + d.die) : '',
      sp = Object.assign({}, p.sp, {
        'Keywords': [{ '무기': 'Weapon', '도구': 'Implement' }[tool], p.sp['Keywords']].filter(Boolean).join(', '),
        'Attack Type': rangeWord(a.rng),
        '_Flat': d ? d.flat : 0
      }),
      atkText = ab + (a.hit ? (a.hit > 0 ? ' + ' : ' - ') + Math.abs(a.hit) : '') + ' vs. ' + a.vs,
      m = calcAttack(Object.assign({}, p, { sp: sp }), ctx, W, I, enh, atkText, d ? dice + (d.ab ? ' + ' + ab + ' modifier' : '') + ' damage' : '');
    if (m) m.flatOnly = !!d && !dice;
    return m;
  }
  function abilityOf(ko, st) {
    var en = { '근력': 'Strength', '건강': 'Constitution', '민첩': 'Dexterity', '지능': 'Intelligence', '지혜': 'Wisdom', '매력': 'Charisma' },
      pool = ko
        ? ko.split('/').map(function (k) {
            return en[k];
          })
        : E.ABILITIES;
    return pool.reduce(function (best, x) {
      return (st[lc(x)] || 10) > (st[lc(best)] || 10) ? x : best;
    });
  }
  /* 「원거리 10」 → 「Ranged」 — 원거리 공격에만 붙는 보정 같은 꼬리표를 맞춘다 */
  function rangeWord(rng) {
    var m = [
      ['근접', 'Melee'],
      ['원거리', 'Ranged'],
      ['근거리', 'Close'],
      ['범위', 'Area']
    ].filter(function (x) {
      return String(rng || '').indexOf(x[0]) >= 0;
    })[0];
    return m ? m[1] : '';
  }
