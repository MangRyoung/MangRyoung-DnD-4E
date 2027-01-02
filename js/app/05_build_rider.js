  /* ── 조각 05_build_rider.js — 고른 클래스 빌드에 딸린 줄(응보의 견책 · 지옥 계약 …)을 파워에 얹기 ── */
  /* 01-02 망령 「저거 아마 고른 클래스 빌드에 따른 자동 보정이 현재 전체적으로 안되고 있는듯」:
   * 파워 자료의 칸 이름이 클래스 기능 이름과 같으면(Censure of Retribution · Infernal Pact …) 그 기능을 가진 캐릭터에게만 드는 줄이다.
   * 가진 줄은 ① 명중 · 피해 굴림 보너스면 계산에, ② 「광휘 피해는 5 + 지능 수정치」 처럼 본문의 수를 바꾸는 줄이면 본문의 수에, ③ 나머지는 글로 얹는다.
   * 카드 · 맵툴 글 · 자동화 추천이 모두 여기(riderPlan) 하나를 읽는다 */
  var RIDER_TYPES = ['Class Feature', 'CountsAsFeature', 'CountsAsPact', 'Trait Package', 'Build'],
    RIDER_RACE = /^aspect of the /,
    /* 이름은 같지만 빌드 줄이 아닌 칸 */
    RIDER_SKIP = /^(channel divinity|radiant|lightning|thunder|cold|fire|animal companion|spellbook|beast|shadow shroud|telepathy|skills?|power)$/,
    /* 가지고 있어도 그 상태일 때만 드는 줄: 저절로 셈하지 않는다 */
    RIDER_STATE = { 'rune of destruction': '이 룬 상태일 때', 'rune of protection': '이 룬 상태일 때', 'berserker fury': '광포 상태일 때' },
    RIDER_TYPO = {
      'ruthless ruffians': 'ruthless ruffian',
      'aegis of ensarement': 'aegis of ensnarement',
      'covenant of perservation': 'covenant of preservation'
    },
    RIDER_FIELDS = ['Hit', 'Effect', 'Miss', 'Secondary Hit', 'Secondary Effect', 'Special', 'Trigger', 'Target'],
    /* 본문의 바뀐 수 자리에 잠깐 넣어 두는 번호. 글을 내보낼 때 진짜 수(또는 식)로 바꾼다 */
    RIDER_MARK = 90001,
    riderNames = null,
    riderNamesOf = 0;
  /* 자료 묶음이 더 들어오면(늦게 받는 책) 다시 센다 */
  function riderLabels() {
    var n0 = (db.byType['Class Feature'] || []).length;
    if (riderNames && riderNamesOf === n0) return riderNames;
    riderNames = {};
    riderNamesOf = n0;
    RIDER_TYPES.forEach(function (t) {
      (db.byType[t] || []).forEach(function (e) {
        var n = lc(e.n);
        if (!RIDER_SKIP.test(n) && !riderNames[n]) riderNames[n] = e;
      });
    });
    (db.byType['Racial Trait'] || []).forEach(function (e) {
      if (RIDER_RACE.test(lc(e.n))) riderNames[lc(e.n)] = e;
    });
    return riderNames;
  }
  /* 칸 이름 → 그 줄이 붙는 기능 이름들(「Infernal Pact or Vestige Pact」 · 「Cunning Sneak (2)」). 빌드 줄이 아니면 빈 목록 */
  function riderKeys(label) {
    var names = riderLabels(),
      base = lc(label)
        .replace(/ \(\d\)$/, '')
        .replace(/^secondary /, '');
    return (names[base] ? [base] : base.split(' or '))
      .map(function (k) {
        return RIDER_TYPO[k] || k;
      })
      .filter(function (k) {
        return names[k];
      });
  }
  function ownedNames(r) {
    if (r._ownedNames) return r._ownedNames;
    var out = {};
    for (var k in r.owned) out[lc(r.owned[k].n)] = 1;
    Object.defineProperty(r, '_ownedNames', { value: out });
    return out;
  }
  /* 식: 「5 + your Intelligence modifier」 · 「twice your …」 · 「one-half your …」 · 「Intelligence modifier + your Charisma modifier」 · 「10」 */
  var RD_MOD = '(?:(?:one-half|half|twice|double) )?(?:your )?' + AB_EN_RE + ' modifier',
    RD_EXPR = '((?:\\d+ (?:\\+|plus) )?' + RD_MOD + '(?: (?:\\+|plus) ' + RD_MOD + ')*|\\d+)',
    RD_MOD_KO = '(?:(?:내|자신의|나의) )?' + AB_KO_RE + ' 수정치(?:의 (?:두 ?배|2배|절반))?',
    RD_EXPR_KO = '(?:\\d+ ?\\+ ?)?' + RD_MOD_KO + '(?: ?\\+ ?' + RD_MOD_KO + ')*';
  /* 식 → { v: 지금 수, ko: 「5 + 지능 수정치」, fx: 「5+지능」(구문 식. 절반은 식이 없어 빈 글) } */
  function riderValue(text, st) {
    var v = 0,
      ko = [],
      fx = [];
    String(text)
      .split(/\s*(?:\+|\bplus\b)\s*/)
      .forEach(function (x) {
        if (/^\d+$/.test(x.trim())) {
          v += +x;
          ko.push(x.trim());
          fx.push(x.trim());
          return;
        }
        var a = abilitiesIn(x)[0],
          m = a ? abilityMod(st, a) : 0,
          half = /half|절반/.test(x),
          two = /twice|double|두 ?배|2배/.test(x);
        v += half ? Math.floor(m / 2) : two ? m * 2 : m;
        ko.push((AB_KO[a] || '') + ' 수정치' + (half ? '의 절반' : two ? '의 두 배' : ''));
        fx.push(half ? '?' : two ? AB_KO[a] + '+' + AB_KO[a] : AB_KO[a]);
      });
    return { v: v, ko: ko.join(' + '), fx: fx.indexOf('?') < 0 ? fx.join('+') : '' };
  }
  /* 글 속의 식마다 지금 수를 앞에 적는다: 「10(5 + 지능 수정치)」 */
  function withValues(text, st) {
    var put = function (m) {
      return riderValue(m, st).v + '(' + m + ')';
    };
    return String(text || '')
      .replace(new RegExp(RD_EXPR_KO, 'g'), put)
      .replace(new RegExp('(?:\\d+ (?:\\+|plus) )?' + RD_MOD + '(?: (?:\\+|plus) ' + RD_MOD + ')*', 'gi'), put);
  }
  /* ---- 본문의 수를 찾는 표: 무엇을 → 영어 본문에서 그 수를 둘러싼 꼴, 한국어 본문의 꼴들 ({N} = 그 수) ---- */
  var RD_TY_KO = {
      fire: '화염',
      cold: '냉기',
      acid: '산성',
      lightning: '(?:전기|번개)',
      thunder: '천둥',
      poison: '(?:독성|독)',
      necrotic: '사령',
      radiant: '광휘',
      psychic: '(?:염동|정신)',
      force: '역장'
    },
    RD_TY = Object.keys(RD_TY_KO).join('|'),
    RD_VERB_KO = {
      push: '(?:밀|민)',
      pull: '(?:당기|당긴|당겨|끌)',
      slide: '(?:옮|미끄러)',
      shift: '순보',
      teleport: '순간이동',
      move: '(?:이동|움직)'
    },
    /* 본문에 적힌 원래 수: 「2 + your Charisma modifier」 처럼 식이면 통째로 */
    RD_OLD = '(' + RD_EXPR.slice(1, -1) + ')',
    /* 피해 주사위에 붙은 수정치(「2d8 + Wisdom modifier damage」)는 바꿀 수가 아니다 */
    RD_NOT_ROLL = '(?<!(?:\\]|d\\d+) \\+ )',
    RD_NOT_AREA = '(?<!within )';
  var RIDER_WHAT = {
    dmg: function (op) {
      var t = op.ty ? op.ty + ' ' : '',
        k = op.ty ? RD_TY_KO[op.ty] + ' ' : '';
      return {
        en: [
          RD_NOT_ROLL + '(?<!ongoing |[d\\d])' + RD_OLD + (op.ty ? '' : '(?: extra)?') + ' ' + t + '(?:extra )?damage',
          t + '(?:extra )?damage equal to ' + RD_OLD
        ],
        ko: [
          k + '피해(?:를|가)? {N}',
          '{N}(?:의)? ' + k + '피해',
          '추가 ' + k + '피해 {N}',
          '{N}(?:의|만큼)? 추가 ' + k + '피해',
          '{N}만큼(?:의)? ' + k + '피해'
        ]
      };
    },
    og: function () {
      return {
        en: ['ongoing ' + RD_OLD, 'ongoing (?:\\w+ )?damage equal to ' + RD_OLD],
        ko: ['지속 {N}', '지속 (?:[가-힣]+ )?피해 {N}', '{N}[와과] 같은 지속']
      };
    },
    sq: function (op) {
      var v = '\\b' + op.verb + '(?:s|es|ed)?\\b[^.;]{0,60}?';
      return {
        en: [v + RD_NOT_AREA + '\\b' + RD_OLD + ' (?:additional |extra )?squares?\\b', v + 'a number of squares equal to ' + RD_OLD],
        ko: ['{N}칸(?! ?(?:안|이내))(?=[^.,]{0,12}?' + RD_VERB_KO[op.verb] + ')', '{N}만큼(?=(?: 칸을)? ' + RD_VERB_KO[op.verb] + ')']
      };
    },
    mod: function (op) {
      var to = op.to ? ' to (?:the |its |his or her |your )?' + op.to : '',
        word = op.sign === 'bonus' ? '보너스' : '(?:페널티|벌점)';
      return {
        en: [
          '[+\\-–−]' + RD_OLD + ' (?:power )?' + op.sign + to,
          '(?:power )?' + op.sign + to + '[^.]*? equal to ' + RD_OLD,
          '[+\\-–−]' + RD_OLD + ' (?:power )?' + op.sign
        ],
        ko: ['[+\\-–−]{N}(?= (?:파워 )?' + word + ')', '{N}만큼(?:의)?(?= (?:파워 )?' + word + ')']
      };
    },
    res: function () {
      return { en: ['\\bresist(?:ance)? ' + RD_OLD, 'resist(?:ance)?[^.]*? equal to ' + RD_OLD], ko: ['저항 {N}'] };
    },
    vul: function () {
      return { en: ['\\bvulnerab(?:le|ility) ' + RD_OLD], ko: ['취약(?:점|성)? {N}'] };
    },
    thp: function () {
      return {
        en: [RD_OLD + ' temporary hit points', 'temporary hit points equal to ' + RD_OLD],
        ko: ['임시 HP(?:를)? {N}', '{N}(?:의|만큼의?)? 임시 HP']
      };
    },
    hp: function () {
      return { en: ['regains? ' + RD_OLD + ' hit points', 'hit points equal to ' + RD_OLD], ko: ['HP(?:를)? {N}', '{N}(?:만큼)? HP'] };
    }
  };
  var RD_SQ = '(push|pull|slide|shift|teleport|move)',
    RD_IS = '(?:equals?|is equal to|are equal to|is instead equal to|increases to|is|can be up to|is up to)(?: up to)?';
  function rule(src, make) {
    return [new RegExp('^' + src.replace(/\{E\}/g, RD_EXPR) + '$', 'i'), make];
  }
  /* 「push the target and slide the allies equals …」 처럼 움직임이 여럿이면 모두 */
  function squares(m, verbAt, exprAt) {
    var said = lc(m[0]).match(new RegExp('\\b' + RD_SQ + '(?=\\b)', 'g')) || [];
    return { what: 'sq', verb: lc(m[verbAt]), verbs: said, e: m[exprAt] };
  }
  /* 한 문장 → 할 일. 표 한 줄 = [꼴, 만들기(m)]. bon = 굴림 보너스(hit · dmg), what = 본문의 수 바꾸기(plus 면 더하기), dice = 피해 주사위, area = 폭발 · 사거리 */
  var RIDER_RULES = [
    rule(
      '(?:you|the attack|this attack|the power|this power) gains? an? (?:power )?bonus to (?:the |each |your |its )?(attack|damage) rolls?( and (?:the |its )?damage rolls?)?(?: (?:for|with) (?:this|the) (?:attack|power))? equal to {E}',
      function (m) {
        return { bon: lc(m[1]) === 'damage' ? 'dmg' : m[2] ? 'both' : 'hit', e: m[3] };
      }
    ),
    rule(
      'you gain a \\+(\\d+) (?:power )?bonus to (?:the |your )?(attack|damage) rolls?(?: (?:for|with) (?:this|the) (?:attack|power))?',
      function (m) {
        return { bon: lc(m[2]) === 'damage' ? 'dmg' : 'hit', e: m[1] };
      }
    ),
    rule('you gain a (?:power )?bonus to the attack roll for the (secondary) attack equal to {E}', function (m) {
      return { bon: 'hit', sec: true, e: m[2] };
    }),
    rule("gain a bonus to each attack's damage roll equal to {E}", function (m) {
      return { bon: 'dmg', sec: 'both', e: m[1] };
    }),
    rule(
      '(?:the|this|each|the (secondary)) attack (?:also )?deals (?:extra (?:\\w+ )?damage equal to|an extra) {E}(?: extra damage| damage)?',
      function (m) {
        return { bon: 'dmg', sec: !!m[1], e: m[2] };
      }
    ),
    rule('(?:the|each) target (?:also )?takes extra (?:\\w+ )?damage equal to {E}', function (m) {
      return { bon: 'dmg', e: m[1] };
    }),
    rule('add {E} to the damage(?: rolls?)?', function (m) {
      return { bon: 'dmg', e: m[1] };
    }),
    rule('(?:the|this) (?:attack deals|target takes) (\\d+)d(\\d+) extra (?:\\w+ )?damage', function (m) {
      return { dice: [+m[1], +m[2]] };
    }),
    rule('(?:either )?the number of squares (?:that )?(?:[^.]*? )?' + RD_SQ + '(?: [^.]*?)? ' + RD_IS + ' {E}', function (m) {
      return squares(m, 1, 2);
    }),
    rule(
      'the (?:distance|number of squares)(?: of the| you(?: can)?(?: and each target)?| the target)? ' +
        RD_SQ +
        '(?: [^.]*?)? ' +
        RD_IS +
        ' {E}(?: squares)?',
      function (m) {
        return squares(m, 1, 2);
      }
    ),
    rule(
      '(?:you|the target|the ally|each ally)(?: can| may)?(?: instead)? ' +
        RD_SQ +
        '(?! also)(?: (?:the|each) (?:target|enemy|ally))?(?: up to)? (?:a number of squares equal to {E}|{E} squares)(?: instead of \\d+)?',
      function (m) {
        return squares(m, 1, m[2] ? 2 : 3);
      }
    ),
    rule('the ongoing (?:\\w+ )?damage ' + RD_IS + ' {E}', function (m) {
      return { what: 'og', e: m[1] };
    }),
    rule('add {E} to the ongoing (?:\\w+ )?damage', function (m) {
      return { what: 'og', plus: true, e: m[1] };
    }),
    rule('the (?:extra )?(?:(' + RD_TY + ') )?(?:extra )?damage(?: [^.]*?)? ' + RD_IS + ' {E}', function (m) {
      return { what: 'dmg', ty: lc(m[1]), e: m[2] };
    }),
    rule('add {E} to the (?:extra )?(?:(' + RD_TY + ') )(?:extra )?damage', function (m) {
      return { what: 'dmg', plus: true, ty: lc(m[2]), e: m[1] };
    }),
    rule(
      'the (?:size of the )?(?:power )?(bonus|penalty)(?: to (?:the |your |its |his or her )?(attack rolls?|damage rolls?|ac|fortitude|reflex|will|speed|saving throws?|all defenses)[^.]*?)?(?: [^.]*?)? ' +
        RD_IS +
        ' [+\\-–−]?{E}',
      function (m) {
        return {
          what: 'mod',
          sign: lc(m[1]),
          to: lc(m[2])
            .replace(/rolls?$/, 'rolls?')
            .replace(/throws?$/, 'throws?'),
          e: m[3]
        };
      }
    ),
    rule('the (?:\\w+ )?(resistance|vulnerability)(?: [^.]*?)? ' + RD_IS + ' {E}', function (m) {
      return { what: /^res/i.test(m[1]) ? 'res' : 'vul', e: m[2] };
    }),
    rule('the (?:number of )?temporary hit points(?: [^.]*?)? (?:equals?|is equal to|are equal to) {E}', function (m) {
      return { what: 'thp', e: m[1] };
    }),
    rule('add {E} to the (?:number of )?(temporary )?hit points(?: [^.]*)?', function (m) {
      return { what: m[2] ? 'thp' : 'hp', plus: true, e: m[1] };
    }),
    rule('the (?:number of )?hit points (?:regained|you regain|the target regains)[^.]*? ' + RD_IS + ' {E}', function (m) {
      return { what: 'hp', e: m[1] };
    }),
    rule(
      '(?:increase the (?:size of the )?(burst|blast) to|the (?:size of the )?(burst|blast) (?:increases to|is|is instead)) (\\d+)(?: instead of \\d+)?',
      function (m) {
        return { area: '(?<=(?:burst|blast) )\\d+', ko: '(?<=(?:폭발|분사) )\\d+', to: +m[3] };
      }
    ),
    rule('the size of the (burst|blast) increases by (\\d+)', function (m) {
      return { area: '(?<=(?:burst|blast) )\\d+', ko: '(?<=(?:폭발|분사) )\\d+', by: +m[2] };
    }),
    rule("(?:the|the power's|this power's|this spell's) range is (\\d+) instead of (\\d+)", function (m) {
      return { area: '\\b' + m[2] + '\\b(?! squares)', ko: '(?<!\\d)' + m[2] + '(?!\\d)', to: +m[1] };
    })
  ];
  /* 「If you make the attack using a light blade or a spear, …」: 든 무기가 맞으면 뒤 문장만 남긴다 */
  var RIDER_ARMS = /^if you (?:make the attack using|are wielding|attack with|'re wielding) (.+?), (?=you\b|the\b|this\b|whenever\b)/i;
  function riderSentences(text, ctx, state) {
    return String(text || '')
      .split(/\n/)[0]
      .split(/(?<=\.)\s+|, and (?=you (?:push|pull|slide|can shift)\b|the target is\b)/)
      .map(function (s) {
        return s.trim().replace(/\.$/, '');
      })
      .filter(Boolean)
      .map(function (s) {
        var arm = RIDER_ARMS.exec(s),
          out = { text: s, ok: !state };
        if (!arm) return out;
        var W = effW(db.byId[(ctx.ch.eq || {}).main], ctx.r);
        out.ok = out.ok && !!W && W.t === 'Weapon' && wieldsOne(arm[1], W, ctx.ch);
        out.text = s.slice(arm[0].length);
        return out;
      });
  }
  function riderDo(s) {
    for (var i = 0; i < RIDER_RULES.length; i++) {
      var m = RIDER_RULES[i][0].exec(s);
      if (m) return RIDER_RULES[i][1](m);
    }
    return null;
  }
  /* 본문(영어)에서 그 수를 찾아 번호로 바꾼다 → 바뀐 글과 원래 수. 못 찾으면 null */
  function swapNumber(text, op, mark) {
    var pats = RIDER_WHAT[op.what](op).en;
    for (var i = 0; i < pats.length; i++) {
      var m = new RegExp(pats[i], 'id').exec(text);
      if (!m) continue;
      for (var g = 1; g < m.length; g++)
        if (m[g] != null) return { text: text.slice(0, m.indices[g][0]) + mark + text.slice(m.indices[g][1]), old: m[g] };
    }
    return null;
  }
  /* 한국어 본문에서도 같은 수를: 그 수가 맞는 자리가 딱 한 곳일 때만 */
  function swapNumberKo(text, op, old, mark) {
    var pats = RIDER_WHAT[op.what](op).ko,
      num = /^\d+$/.test(old) ? old : riderExprKo(old);
    for (var i = 0; i < pats.length; i++) {
      var re = new RegExp(pats[i].replace('{N}', '(?<![\\dd])(?<num>' + num + ')(?!\\d|d\\d)'), 'gd'),
        all = Array.from(text.matchAll(re));
      if (all.length !== 1) continue;
      var at = all[0].indices.groups.num;
      return text.slice(0, at[0]) + mark + text.slice(at[1]);
    }
    return null;
  }
  /* 「your Wisdom modifier」 → 한국어 글에서 찾을 꼴 */
  function riderExprKo(en) {
    return String(en)
      .split(/\s*(?:\+|\bplus\b)\s*/)
      .map(function (x) {
        return /^\d+$/.test(x)
          ? x
          : '(?:내 )?' + AB_KO[abilitiesIn(x)[0]] + ' 수정치' + (/twice|double/i.test(x) ? '의 두 ?배' : /half/i.test(x) ? '의 절반' : '');
      })
      .join(' ?\\+ ?');
  }
  /* 파워 하나에 얹을 것 전부. 빌드 줄이 없거나 캐릭터를 모르면 null */
  function riderPlan(p, ctx) {
    var sp = (p && p.sp) || {},
      keys =
        ctx && ctx.r && ctx.r.owned
          ? Object.keys(sp).filter(function (k) {
              return !PC_SKIP[k] && ROW_ORDER.indexOf(k) < 0 && k.charAt(0) !== '_' && k !== 'Weapon' && riderKeys(k).length;
            })
          : [];
    if (!keys.length) return null;
    var own = ownedNames(ctx.r),
      names = riderLabels(),
      plan = { st: ctx.r.stats, rows: {}, en: {}, ko: {}, vals: [], bon: [], dice: [], add: [] },
      trf = (((ctx.ch || {}).tr || {})[p.id] || TR(p) || {}).f || {};
    keys.forEach(function (k) {
      var ks = riderKeys(k),
        mine = ks.filter(function (x) {
          return own[x];
        }),
        state = RIDER_STATE[ks[0]] || '',
        row = (plan.rows[k] = { k: k, el: names[mine[0] || ks[0]], mine: !!mine.length, state: state });
      if (!row.mine) return;
      riderSentences(pickAbility(sp[k], p, ctx), ctx, state).forEach(function (s) {
        if (s.ok) riderApply(plan, row, riderDo(s.text), s.text, sp, trf, p, ctx);
      });
    });
    return plan;
  }
  /* 「독성 피해에 건강 수정치를 더한다」 인데 그 피해가 주사위로 굴리는 피해면 피해 굴림 보너스다 */
  function addsToRoll(op, sp) {
    return !!(
      op &&
      op.plus &&
      op.what === 'dmg' &&
      new RegExp('^[^.]*(?:\\]|\\dd\\d+)[^.;]*?\\b' + op.ty + '\\b[^.;]*? ?damage', 'i').test(sp['Hit'] || '')
    );
  }
  function riderApply(plan, row, op, text, sp, trf, p, ctx) {
    if (addsToRoll(op, sp)) op = { bon: 'dmg', e: op.e };
    var val = op && op.e ? riderValue(op.e, plan.st) : null,
      name = srcKo(row.el);
    if (op && op.bon) {
      (op.bon === 'both' ? ['hit', 'dmg'] : [op.bon]).forEach(function (b) {
        plan.bon.push({ to: b, sec: op.sec, v: val.v, label: name + ' (' + val.ko + ')' });
      });
      row.done = true;
      return;
    }
    if (op && op.dice) {
      plan.dice.push(op.dice);
      row.done = true;
      return;
    }
    if (op && op.area) {
      var to = function (n) {
        return op.to || +n + op.by;
      };
      if (sp['Attack Type'] && new RegExp(op.area, 'i').test(sp['Attack Type'])) {
        plan.en['Attack Type'] = (plan.en['Attack Type'] || sp['Attack Type']).replace(new RegExp(op.area, 'i'), to);
        if (trf['Attack Type']) plan.ko['Attack Type'] = (plan.ko['Attack Type'] || trf['Attack Type']).replace(new RegExp(op.ko), to);
        row.done = true;
      }
      return;
    }
    if (op && op.what && !/\balso\b|\badditional\b/i.test(text)) {
      var hits = (op.verbs || [op.verb]).filter(function (verb) {
        return riderSwap(plan, Object.assign({}, op, { verb: verb }), val, name, sp, trf, p, ctx);
      });
      if (hits.length) {
        row.done = true;
        return;
      }
    }
    plan.add.push(text);
  }
  /* 본문의 수를 바꾼다. 영어 본문에서 찾은 칸의 한국어 글도 같이 */
  function riderSwap(plan, op, val, name, sp, trf, p, ctx) {
    for (var i = 0; i < RIDER_FIELDS.length; i++) {
      var k = RIDER_FIELDS[i],
        base = plan.en[k] || (sp[k] ? pickAbility(sp[k], p, ctx) : ''),
        mark = RIDER_MARK + plan.vals.length,
        got = base && swapNumber(base, op, mark);
      if (!got) continue;
      var was = riderValue(got.old, plan.st),
        v = op.plus ? { v: was.v + val.v, ko: was.ko + ' + ' + val.ko, fx: was.fx && val.fx ? was.fx + '+' + val.fx : '' } : val;
      plan.vals.push({ n: mark, v: v.v, ko: v.ko, fx: v.fx, by: name });
      plan.en[k] = got.text;
      var koBase = plan.ko[k] || (trf[k] ? pickAbility(trf[k], p, ctx) : ''),
        ko = koBase && swapNumberKo(koBase, op, got.old, mark);
      if (ko) plan.ko[k] = ko;
      return true;
    }
    return false;
  }
  /* 공격 한 번에 얹을 빌드 보너스(1차 · 2차 공격을 가려서). 피해 주사위가 없는 공격에는 피해를 얹지 않는다 */
  function riderBonus(p, ctx) {
    var plan = riderPlan(p, ctx);
    if (!plan) return [];
    return plan.bon
      .filter(function (b) {
        return b.sec === 'both' || !!b.sec === !!p._sec;
      })
      .concat(
        p._sec
          ? []
          : plan.dice.map(function (d) {
              return { dice: d };
            })
      );
  }
  /* 기능의 한국어 이름(없으면 원문) */
  function srcKo(e) {
    return ((glossAuto || TR(e)) && (TR(e) || {}).n) || e.n;
  }
  /* 번호 → 글. 바뀐 수 뒤의 토씨도 새 수에 맞춘다(「5를」 → 「10을」) */
  function riderText(plan, text, show) {
    var plural = String(text).replace(/(9\d{4}) square\b(?!s)/g, function (m, n) {
      var x = plan.vals[n - RIDER_MARK];
      return x && x.v !== 1 ? n + ' squares' : m;
    });
    return plural.replace(/(9\d{4})(를|을|이|가|은|는|와|과)?(?=[\s.,)]|$)|9\d{4}/g, function (m, n, josa) {
      var x = plan.vals[+(n || m) - RIDER_MARK];
      if (!x) return m;
      var hard = /[013678]$/.test(String(x.v)),
        pair = { '를': '을를', '을': '을를', '이': '이가', '가': '이가', '은': '은는', '는': '은는', '와': '과와', '과': '과와' }[josa];
      return show(x) + (pair ? pair.charAt(hard ? 0 : 1) : '');
    });
  }
  function riderNumber(x) {
    return String(x.v);
  }
  /* 파워에 얹을 것을 달아 둔 사본(맵툴로 내보낼 때) */
  function withRider(p, ctx) {
    var plan = riderPlan(p, ctx);
    return plan ? Object.assign({}, p, { _rider: plan }) : p;
  }
  /* 화면 글: 바뀐 수에 색을 입힌다 */
  function riderMark(x) {
    return '<b class="rdn" title="' + esc(x.by + ' · ' + x.ko) + '">' + x.v + '</b>';
  }
  /* 이 칸의 바뀐 글. ko 번역을 쓰는 화면인데 한국어에서 그 자리를 못 찾았으면 null(줄 쪽에 수가 적혀 있다) */
  function riderField(plan, k, useKo) {
    return (plan && (useKo ? plan.ko : plan.en)[k]) || null;
  }
  /* 글자만 쓰는 자리(자동화 탭 · 한 장 요약)의 한 칸: 번역 f 가 있으면 그것, 바뀐 수는 지금 수로 */
  function riderPlain(plan, f, sp, k) {
    var got = riderField(plan, k, !!f[k]),
      raw = f[k] ? got || f[k] : got || sp[k] || '';
    if (!f[k] && glossAuto) raw = gsub(raw);
    return got ? riderText(plan, raw, riderNumber) : raw;
  }
  /* 파워 카드의 한 칸: 빌드 줄이 바꾼 수가 있으면 그 글로. line = 머리줄(줄바꿈 · 굵은 글자 없음) */
  function riderTx(p, k, orig, plan, line) {
    var useKo = tview(p) && !!((TR(p) || {}).f || {})[k],
      got = riderField(plan, k, useKo),
      raw = got || (useKo ? TR(p).f[k] : orig);
    if (!got && !line) return tx(p, k, orig);
    if (!useKo && tview(p) && glossAuto) raw = gsub(raw);
    if (!got) return esc(raw);
    return riderText(plan, line ? esc(raw) : useKo ? '<span class="mine">' + esc(raw).replace(/\n/g, '<br>') + '</span>' : rich(raw), riderMark);
  }
  /* 파워 카드의 빌드 줄: 내 것은 이름표와 지금 수, 다른 빌드 것은 흐리게 */
  function riderRow(p, k, plan) {
    var row = plan.rows[k],
      tv = tview(p),
      ko = tv && ((TR(p) || {}).f || {})[k],
      text = ko || (tv && glossAuto ? gsub(p.sp[k]) : p.sp[k]),
      tag = !row.mine ? '다른 빌드' : row.state || (row.done ? '내 빌드 · 셈에 넣음' : '내 빌드');
    return (
      '<div class="pr rdr' +
      (row.mine ? ' on' : ' no') +
      '"><b>' +
      esc(tv ? srcKo(row.el) : k) +
      '<small>' +
      tag +
      '</small></b><span>' +
      rich(row.mine ? withValues(pickAbility(text, p, calcCtx), plan.st) : text) +
      '</span></div>'
    );
  }
  /* 맵툴 카드에 붙일 내 빌드 줄들: 「응보의 견책: 광휘 피해가 10(5 + 지능 수정치)이 된다」 */
  function riderNotes(plan, textOf) {
    return Object.keys((plan || { rows: {} }).rows)
      .filter(function (k) {
        return plan.rows[k].mine;
      })
      .map(function (k) {
        return srcKo(plan.rows[k].el) + (plan.rows[k].state ? ' (' + plan.rows[k].state + ')' : '') + ': ' + withValues(textOf(k), plan.st);
      });
  }
  /* 자동화 추천이 읽을 본문: 바뀐 수(번호)와, 본문에 자리가 없던 줄을 이어 붙인 글 */
  function riderSp(plan, sp, isAtk) {
    var out = Object.assign({}, sp, plan.en),
      k = isAtk ? 'Hit' : 'Effect';
    if (plan.add.length) out[k] = [String(out[k] || '').replace(/\.?\s*$/, ''), plan.add.join('. ')].filter(Boolean).join('. ') + '.';
    return out;
  }
  /* 자동화 구문 추천: 고른 능력치 · 고른 빌드 · 지금 레벨이 들어간 글에서 */
  function riderSuggest(p, ctx, isAtk, atLevel) {
    var plan = riderPlan(p, ctx),
      sp = pickedSp(p, ctx),
      name = nm(p),
      lv = atLevel || ctx.ch.level || 1;
    if (!plan) return fxSuggest(levelSp(sp, lv), isAtk, name, p);
    return riderLines(plan, fxSuggest(levelSp(riderSp(plan, sp, isAtk), lv), isAtk, name, p));
  }
  /* 추천 줄의 번호를 식(5+지능)으로. 그 자리에 식을 못 쓰는 구문이면 지금 수로 */
  function riderLines(plan, lines) {
    return lines.map(function (l) {
      if (!/9\d{4}/.test(l)) return l;
      var expr = riderText(plan, l, function (x) {
        return x.fx || x.v;
      });
      return /^(?:\S+: )?기타 /.test(l) || D4EFx.parse(expr, true).errs.length ? riderText(plan, l, riderNumber) : expr;
    });
  }
