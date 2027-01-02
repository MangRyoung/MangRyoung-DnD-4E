  /* ── 조각 06_mtdata.js — 맵툴로 내보낼 자료 ── */
  /* ---------- 맵툴로 내보낼 자료 ----------
   * 4판 맵툴 캠페인(속성 종류 Basic, Lib:Initiative 의 set_ability)에 맞춘 꼴.
   * 공격은 1d20 + Amod + Hit(또는 Hit2) 로 굴리므로, 제작기가 셈한 합계에서 Hit 을 뺀 값을 Amod 로 준다(합계가 정확히 같아짐). */
  var MT_SKILL = {
    'Acrobatics': ['곡예', 'Dex', 1],
    'Arcana': ['비전학', 'Int', 0],
    'Athletics': ['운동', 'Str', 1],
    'Bluff': ['속임수', 'Cha', 0],
    'Diplomacy': ['교섭', 'Cha', 0],
    'Dungeoneering': ['던전학', 'Wis', 0],
    'Endurance': ['인내', 'Con', 1],
    'Heal': ['치료', 'Wis', 0],
    'History': ['역사학', 'Int', 0],
    'Insight': ['통찰', 'Wis', 0],
    'Intimidate': ['위협', 'Cha', 0],
    'Nature': ['자연학', 'Wis', 0],
    'Perception': ['지각', 'Wis', 0],
    'Religion': ['종교학', 'Int', 0],
    'Stealth': ['은밀', 'Dex', 1],
    'Streetwise': ['길거리 지식', 'Cha', 0],
    'Thievery': ['도둑기술', 'Dex', 1]
  };
  /* 12-21 망령 「장비로 속성이 바뀌는 것도 자동화」: 마법 무기의 「이 무기로 주는 (모든 · 절반) 피해는 ○○ 피해」를 읽어 무기 파워에 실어 보낸다
   * (pw4e 의 wty · 절반이면 wth). 켜고 끄는 파워라서 맵툴 대상 창에 「무기 속성 켬」 칸이 생긴다. 「턴 끝까지」 같은 한때짜리는 뺀다 */
  function weaponDmgType(item) {
    var sp = (item && item.sp) || {},
      m = /\b(all|half)(?: the)?(?: untyped)? damage dealt (?:by|with) this weapon (?:is|becomes|changes to)\s+([a-z ]+)/i.exec(
        [sp['Power'], sp['Property']].join('\n')
      );
    if (!m || /until/i.test(m[2])) return null;
    var ko = (window.D4EFx && window.D4EFx.types) || {},
      tys = m[2]
        .toLowerCase()
        .split(/\s+/)
        .filter(function (w) {
          return ko[w];
        })
        .map(function (w) {
          return ko[w];
        });
    return tys.length ? { ty: tys.join(','), half: /half/i.test(m[1]) ? 1 : 0 } : null;
  }
  var MT_ACT = {
    'standard action': '일반',
    'move action': '이동',
    'minor action': '간략',
    'immediate reaction': '즉각 반응',
    'immediate interrupt': '즉각 개입',
    'opportunity action': '기회 행동',
    'free action': '자유 행동',
    'no action': '-'
  };
  /* 표식 기본값(js/marks.js): 가진 파워 · 특성 이름을 보고, 시트에 구문 · 개인 상태가 비어 있으면 대신 쓸 것을 돌려준다 */
  function markPlan(ch, r) {
    var none = {
      st: [],
      all: '',
      fx: function () {
        return '';
      },
      pas: function () {
        return '';
      }
    };
    if (!window.D4EMarks || !ch || !r) return none;
    try {
      var names = ownedOf(r, 'Power')
        .concat(ownedOf(r, 'Class Feature'))
        .map(function (p) {
          return p.n;
        });
      return D4EMarks.plan(names, ch.level || 1, ch.st || []);
    } catch (e) {
      return none;
    }
  }
  /* 계산한 공격(m = attackInfo().main)을 맵툴 단추의 칸으로: 명중은 토큰 속성(Hit · Hit2) + 나머지(Amod). 고정 명중은 'fix' — Lib:4E 가 토큰 보정을 하나도 안 붙인다. 'fixb' 는 걸린 버프 · 상태만 붙인다 */
  function mtAttack(a, m, P) {
    var set = m.fixed ? [m.fixedBuf ? 'fixb' : 'fix', 0] : m.isW ? ['Hit', P.hit] : ['Hit2', P.Hit2],
      first = m.terms[0],
      rest = m.terms.slice(1),
      dmgStr = '',
      adm = [];
    if (first && first.w && first.w <= 9) dmgStr = first.w + (m.isW ? 'W' : 'W2');
    else if (first && !first.w && first.n <= 9) dmgStr = first.n + 'd' + first.d;
    else if (first) rest = m.terms;
    rest.forEach(function (x) {
      adm.push(x.w ? x.w * +m.die.split('d')[0] + 'd' + m.die.split('d')[1] : x.n + 'd' + x.d);
    });
    /* 주사위 없는 피해(아르마 「피해 5」): 맵툴은 주사위가 있어야 피해를 굴리므로 1d1 + (N-1) 로 */
    if (m.flatOnly) dmgStr = '1d1';
    var bonus = m.dbonus - (m.flatOnly ? 1 : 0);
    if (bonus || !adm.length) adm.push(String(bonus));
    a.AHit = set[0];
    a.Attack = { AC: 'AC', Fortitude: 'Fort', Reflex: 'Ref', Will: 'Will', '확정': '확정' }[m.vs] || 'AC';
    a.Amod = m.sure ? '0' : String(m.atk - set[1]);
    a.Damage = dmgStr;
    a.Dmod = 'None';
    a.ADM = adm.join('+').replace(/\+-/g, '-');
  }
  /* 12-27 망령 「골리아스 그물훈련 자동화」: 패시브 구문의 「명중: · 빗나감: · 치명타:」 줄은 발동 단추가 아니라 모든 무기 공격 파워에 얹혀, 굴림 결과대로 저절로 걸린다.
   * 아르마는 맵툴에서 끼고 뺄 수 있어서 얹지 않는다(전처럼 그 아르마의 단추에). 숨긴 패시브도 빠진다 */
  var PAS_HIT = { h: 1, m: 1, c: 1 };
  function pasOnHit(it) {
    return !(it.key.charAt(0) === 'i' && D4EArma.is(db.byId[it.el]));
  }
  function pasHitOps(ch, r, mk, stats) {
    var out = [];
    if (!window.D4EFx) return out;
    passiveGroups(ch, r).groups.forEach(function (g) {
      g.items.filter(pasOnHit).forEach(function (it) {
        var t = (ch.fx || {})['p:' + it.key] || pasAutoFx(it, mk);
        if (t) out = out.concat(D4EFx.compile(D4EFx.parse(t, false).ops, stats));
      });
    });
    return out.filter(function (q) {
      return PAS_HIT[q.w];
    });
  }
  /* 12-30: 소환수의 공격은 부른 사람의 명중 · 피해로 굴린다 — 「공격 물기 지혜 vs 반사 피해 1d8+지혜」 를 그 파워의 기구 공격으로 셈해 숫자로 */
  function summonHitter(p, ctx) {
    var AB_EN = { '근력': 'Strength', '건강': 'Constitution', '민첩': 'Dexterity', '지능': 'Intelligence', '지혜': 'Wisdom', '매력': 'Charisma' },
      DEF_EN = { 'AC': 'AC', '인내': 'Fortitude', '반사': 'Reflex', '의지': 'Will' };
    return function (a) {
      var hit = a.v.replace(/근력|건강|민첩|지능|지혜|매력/g, function (w) {
          return AB_EN[w] + ' modifier';
        }),
        sp = Object.assign({}, p.sp, { 'Attack': AB_EN[a.b] + ' vs. ' + DEF_EN[a.vs.toUpperCase()], 'Hit': hit.replace(/\+/g, ' + ') + ' damage' }),
        info = attackInfo(Object.assign({}, p, { sp: sp }), ctx),
        m = info && info.main;
      if (!m) return null;
      var dice = m.terms.map(function (x) {
          return x.w ? x.w * +m.die.split('d')[0] + 'd' + m.die.split('d')[1] : x.n + 'd' + x.d;
        }),
        flat = m.dbonus ? (m.dbonus > 0 && dice.length ? '+' : '') + m.dbonus : '';
      return { am: m.atk, v: a.v ? dice.join('+') + flat : '' };
    };
  }
  /* 똑같은 효과(예: 원래 감속을 거는 파워에 또 감속)는 한 번만 */
  function addNewOps(list, more) {
    var seen = list.map(function (q) {
      return JSON.stringify(q);
    });
    return list.concat(
      more.filter(function (q) {
        return seen.indexOf(JSON.stringify(q)) < 0;
      })
    );
  }
  /* inner = 가방 아르마를 세려고 한 번 더 부를 때(armaBagRun) — 아르마 자료를 또 만들지 않는다. {r, ch} = 가방 것을 안 낀 실제 캐릭터(공격은 이것으로 센다) */
  function mtData(ch0, r0, inner) {
    var MK = markPlan(ch0 || cur, r0 || res);
    if (window.D4EFx && D4EFx.usePersonal) D4EFx.usePersonal(((ch0 || cur || {}).st || []).concat(MK.st));
    var ch = ch0 || cur,
      r = r0 || res,
      st = r.stats,
      q = ch.eq || {},
      ctx = { r: r, ch: ch },
      T = ch.tr || {};
    var mod = function (a) {
        return Math.floor(((st[lc(a)] || 10) - 10) / 2);
      },
      half = st['half-level'] || 0,
      hp = st['hit points'] || 0,
      inh = st['inherent attack'] || 0;
    var W = db.byId[q.main],
      Wm = db.byId[q.mainM],
      I = db.byId[q.implM] || implBase(q),
      O = db.byId[q.off],
      Om = db.byId[q.offM];
    var has = function (n) {
      for (var k in r.owned) if (lc(r.owned[k].n) === n) return true;
      return false;
    };
    /* 12-05 망령 「brutal 만들자」: 무기 속성 Brutal N(무기 주사위가 N 이하면 다시 굴림)을 토큰에 싣는다. 수치는 무기 전문(Full Text)의 「Brutal N」 */
    var brutalOf = function (w) {
      var m = /Brutal (\d)/.exec(((w && w.sp) || {})['Full Text'] || '');
      return m ? +m[1] : 0;
    };
    var wset = function (w, m, slot) {
      var wsp = (w && w.sp) || {},
        die = /(\d+)d(\d+)/.exec(wsp['Damage'] || '1d4') || [0, 1, 4],
        enh = Math.max(inh, plusN(m));
      var prof = w && (has(lc(wsp['Weapon Category'])) || has('weapon proficiency (' + lc(w.n) + ')')) ? +(wsp['Proficiency Bonus'] || 0) : 0;
      return {
        hit: half + prof + enh,
        W: die[1] + 'd' + die[2],
        WMax: +die[1] * +die[2],
        Dmg: enh,
        Crit: critRoll(ch, slot, m, w, inh),
        Brutal: brutalOf(w)
      };
    };
    var s1 = wset(W, Wm, 'main'),
      s2 = I
        ? { hit: half + Math.max(inh, plusN(I)), W: '1d4', WMax: 4, Dmg: Math.max(inh, plusN(I)), Crit: critRoll(ch, 'impl', I, null, inh) }
        : O && O.t === 'Weapon'
          ? wset(O, Om, 'off')
          : { hit: half + inh, W: '1d4', WMax: 4, Dmg: inh, Crit: critRoll(ch, '', null, null, inh) };
    /* 캠페인 매크로는 Hit 과 Hit2 를 값으로 견주므로, 둘이 같으면 공격 줄이 두 번 찍힌다. 같을 때는 Hit2 를 1 낮추고 그만큼 능력 쪽 보정에 얹는다 */
    if (s2.hit === s1.hit) s2.hit -= 1;
    var P = {
      Level: ch.level,
      MaxHP: hp,
      HP: hp,
      Temp_HP: 0,
      AC: st['ac'] || 0,
      MaxAC: st['ac'] || 0,
      Fort: st['fortitude defense'] || 0,
      MaxFort: st['fortitude defense'] || 0,
      Reflex: st['reflex defense'] || 0,
      MaxReflex: st['reflex defense'] || 0,
      Will: st['will defense'] || 0,
      MaxWill: st['will defense'] || 0,
      DisplayNAD: (st['fortitude defense'] || 0) + '/' + (st['reflex defense'] || 0) + '/' + (st['will defense'] || 0),
      Mov: st['speed'] || 0,
      IniBonus: st['initiative'] || 0,
      HealingSurgeValue: Math.floor(hp / 4) + (st['healing surge value'] || 0),
      HealingSurge: st['healing surges'] || 0,
      MaxSurge: st['healing surges'] || 0,
      AP: 1,
      Save: st['saving throws'] || 0,
      hit: s1.hit,
      W: s1.W,
      WMax: s1.WMax,
      Dmg: s1.Dmg,
      CritRoll: s1.Crit,
      Brutal: s1.Brutal || 0,
      Hit2: s2.hit,
      W2: s2.W,
      WMax2: s2.WMax,
      Dmg2: s2.Dmg,
      CritRoll2: s2.Crit,
      Brutal2: s2.Brutal || 0,
      PInsight: 10 + (st['insight'] || 0),
      PPerception: 10 + (st['perception'] || 0),
      ArmorCheckPenalty: st['armor penalty'] || 0
    };
    E.ABILITIES.forEach(function (a) {
      P[a.slice(0, 3).toUpperCase()] = st[lc(a)] || 10;
      P[lc(a.slice(0, 3)) + 'mod'] = mod(a);
    });
    /* 글: 내 번역이 있으면 그것, 없으면 용어 자동 번역(켜져 있을 때), 아니면 원문. 매크로에서 [ ] { } 는 식으로 읽히므로 바꿔 둔다 */
    var safe = function (x) {
      return String(x || '')
        .replace(/\[/g, '&#91;')
        .replace(/\]/g, '&#93;')
        .replace(/\{/g, '&#123;')
        .replace(/\}/g, '&#125;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/\r?\n/g, '<br>');
    };
    var txt = function (p) {
      var t = T[p.id],
        f = (t && t.f) || {},
        sp = p.sp || {};
      for (var i = 1; i < arguments.length; i++) {
        var k = arguments[i];
        if (f[k] || sp[k]) return safe(riderPlain(p._rider, f, sp, k));
      }
      return '';
    };
    var skills = (db.byType['Skill'] || [])
      .slice()
      .sort(function (a, b) {
        return a.n < b.n ? -1 : 1;
      })
      .map(function (sk, i) {
        var m = MT_SKILL[sk.n] || [sk.n, 'Dex', 0],
          total = st[lc(sk.n)] || 0,
          tr = (st[lc(sk.n + ' trained')] || 0) > 0;
        return {
          name: m[0],
          abil: m[1],
          acp: m[2],
          trained: tr ? 1 : 0,
          total: total,
          misc:
            total -
            (mod({ Str: 'Strength', Con: 'Constitution', Dex: 'Dexterity', Int: 'Intelligence', Wis: 'Wisdom', Cha: 'Charisma' }[m[1]]) +
              half +
              (tr ? 5 : 0) +
              (m[2] ? P.ArmorCheckPenalty : 0)),
          sort: i + 1
        };
      });
    var powers = [],
      fxC = fxStats(P),
      pasHit = pasHitOps(ch, r, MK, fxC);
    /* 증강 가능한 파워는 증강 버전마다 매크로 하나씩(어미 대신) */
    /* 12-05 망령 「숨김 설정 해둔 파워가 토큰에는 매크로 추출되더라」: 시트에서 숨긴 파워는 맵툴 내보내기에서도 뺀다 */
    var mtHide = ch.hidePw || [],
      mtList = [];
    ownedOf(r, 'Power')
      .filter(function (p) {
        return p.sp && p.sp['Power Usage'] && p.n !== 'Second Wind' && mtHide.indexOf(p.id) < 0;
      })
      .forEach(function (p) {
        var av = augVersions(p);
        if (av.length)
          av.forEach(function (c) {
            mtList.push(c);
          });
        else mtList.push(p);
      });
    mtList.forEach(function (p0) {
      var p = withRider(eff(p0, ch), ctx),
        sp = p.sp,
        u = usageClass(p),
        t = T[p.id] || {},
        ai = attackInfo(p, ctx),
        m = ai && ai.main;
      var usage =
        u === 'day'
          ? '#404040'
          : u === 'enc'
            ? '#704040'
            : lc(sp['Power Usage']).indexOf('daily') >= 0
              ? '#404040'
              : lc(sp['Power Usage']).indexOf('encounter') >= 0
                ? '#704040'
                : '#407040';
      var a = {
        group: '',
        pname: (t.n || p.n).replace(/["';]/g, ''),
        pkind: safe(sp['Display'] || ''),
        usage: usage,
        keyword: safe((t.f && t.f['Keywords']) || (glossAuto ? gsub(sp['Keywords'] || '') : sp['Keywords'] || '')),
        action: MT_ACT[lc(sp['Action Type'])] || '-',
        range: txt(p, 'Attack Type'),
        Trigger: txt(p, 'Trigger'),
        Target: txt(p, 'Target', 'Targets', 'Primary Target') || '-',
        Effect: pickAbility(txt(p, 'Effect'), p, ctx),
        Special: [
          txt(p, 'Special'),
          txt(p, 'Requirement', 'Requirements') ? '요구 조건: ' + txt(p, 'Requirement', 'Requirements') : '',
          sp['하우스룰'] ? '하우스룰: ' + safe(sp['하우스룰']) : ''
        ]
          .concat(
            riderNotes(p._rider, function (k) {
              return pickAbility(txt(p, k), p, ctx);
            })
          )
          .filter(Boolean)
          .join('<br>'),
        A_Memo: '',
        submit: ''
      };
      if (m && m.isW) mtWeaponType(a, ch);
      var fxT = fxAtLevel(p0, (ch.fx || {})[p.id], ctx, !!m) || MK.fx(p.n),
        fxAll = m ? (ch.fx || {})['*'] || MK.all : '',
        fxHit = m && m.isW ? pasHit : [];
      fxT = withSummon(p, fxT);
      if ((fxT || fxAll || fxHit.length) && window.D4EFx) {
        var fxO = D4EFx.compile(D4EFx.parse(fxT || '', !!m).ops, Object.assign({}, fxC, { hit: summonHitter(p, ctx) })).concat(
          fxAll ? D4EFx.compile(D4EFx.parse(fxAll, true).ops, fxC) : []
        );
        fxO = addNewOps(fxO, fxHit);
        if (fxO.length) a.fx = fxO;
      }
      var isUtil = /utility/i.test(sp['Power Type'] || '') ? 1 : 0;
      if (!m) {
        powers.push(grantTag(p, r, { nonatk: 1, util: isUtil, args: a }));
        return;
      }
      mtAttack(a, m, P);
      a.Description = pickAbility(txt(p, 'Hit'), p, ctx);
      a.Miss = pickAbility(txt(p, 'Miss'), p, ctx);
      powers.push(grantTag(p, r, { nonatk: 0, util: isUtil, args: a }));
    });
    /* 장비의 속성 · 파워와 홈브류 특성도 버튼으로: 굴림 없이 내용만 찍는 비공격 틀을 쓴다 */
    var clean = function (x) {
        return String(x || '')
          .replace(/[\"';]/g, '')
          .trim();
      },
      blankArgs = function (name, kind, usage, action, range, eff, special, group) {
        return {
          nonatk: 1,
          group: group,
          args: {
            group: '',
            pname: clean(name),
            pkind: safe(kind),
            usage: usage,
            keyword: '',
            action: action,
            range: range || '-',
            Trigger: '',
            Target: '-',
            Effect: eff,
            Special: special || '',
            A_Memo: '',
            submit: ''
          }
        };
      };
    (r.worn || []).forEach(function (e) {
      if (e.t !== 'Magic Item') return;
      var sp = e.sp || {},
        t = T[e.id] || {},
        nm0 = t.n || e.n;
      if (D4EArma.is(e) && D4EArma.hasAttack(e)) {
        powers = powers.concat(armaAtkPowers(e, nm0, { ctx: inner || ctx, P: P, safe: safe, blank: blankArgs, fx: (ch.fx || {})[e.id] }));
        return;
      }
      Object.keys(sp).forEach(function (k) {
        if (!/^(Power|Utility Power|Attack Power)/.test(k) || !sp[k]) return;
        var raw = String(sp[k]),
          u = /Daily/i.test(raw.slice(0, 40) + k) ? '#404040' : /Encounter/i.test(raw.slice(0, 40) + k) ? '#704040' : '#407040';
        var am = /(Standard|Move|Minor|Free|Immediate Interrupt|Immediate Reaction|Opportunity|No) Action|Immediate (Interrupt|Reaction)/i.exec(raw),
          act = am ? MT_ACT[lc(am[0])] || MT_ACT[lc(am[0]) + ' action'] || MT_ACT[lc(am[0]).replace(' action', '')] || '-' : '-';
        var ipx = blankArgs(
          nm0,
          '장비 파워',
          u,
          act,
          '-',
          txt(e, k),
          sp['Property'] ? '속성: ' + txt(e, 'Property') : '',
          D4EArma.is(e) ? D4EArmaKind.term('7. 아르마') : act === '-' ? '0. 장비' : ''
        );
        if (D4EArma.is(e)) armaTag(e.id, ipx, []);
        var ifx = (ch.fx || {})[e.id] || D4EArma.auto(e, 'pw');
        if (ifx && window.D4EFx) {
          var ifo = D4EFx.compile(D4EFx.parse(ifx, false).ops, {
            str: P.strmod,
            con: P.conmod,
            dex: P.dexmod,
            int: P.intmod,
            wis: P.wismod,
            cha: P.chamod,
            lv: P.Level
          });
          if (ifo.length) ipx.args.fx = ifo;
        }
        powers.push(ipx);
      });
    });
    /* 패시브 묶음마다 버튼 하나: 누르면 그 묶음의 효과가 한꺼번에 찍힌다 */
    var pmAll = [],
      trAll = [];
    /* 「따로 단추」(pg.solo, 2026-12-04): 고른 패시브는 묶음에서 빼서 자기 이름의 버튼으로 따로 나간다 */
    var pasSolo = (ch.pg || {}).solo || {},
      pasSoloG = (ch.pg || {}).soloG || {},
      pasBtn = function (lab, sub, items) {
        var passiveFx = function (it) {
          var t = (ch.fx || {})['p:' + it.key] || pasAutoFx(it, MK),
            hits = pasOnHit(it);
          if (!t || !window.D4EFx) return null;
          var o = D4EFx.compile(D4EFx.parse(t, false).ops, {
            str: P.strmod,
            con: P.conmod,
            dex: P.dexmod,
            int: P.intmod,
            wis: P.wismod,
            cha: P.chamod,
            lv: P.Level
          });
          o.forEach(function (q) {
            if (q.w === 'p') pmAll.push(D4EFx.alwaysRow(q, clean(it.n)));
            else if (q.w === 'b' || q.w === 'i') trAll.push(D4EFx.triggerRow(q, clean(it.n)));
          });
          o = o.filter(function (q) {
            return q.w !== 'p' && q.w !== 'b' && q.w !== 'i' && !(hits && PAS_HIT[q.w]);
          });
          return o.length
            ? {
                n: clean(it.n),
                fx: o,
                ft: o.some(function (q) {
                  return q.to === 't';
                })
                  ? 1
                  : 0
              }
            : null;
        };
        var rows = D4EUtil.passiveRows(
          items.map(function (it) {
            return ['<b>' + safe(it.n) + '</b> ' + safe(it.text), passiveFx(it)];
          })
        );
        var x = blankArgs(lab, sub, '#407040', '-', '-', rows.lines.join('<br>'), '', '0. 패시브');
        x.src = 'pas';
        if (rows.pfx.length) x.args.pfx = rows.pfx;
        powers.push(x);
      };
    var pasG = passiveGroups(ch, r).groups,
      pasAr = armaPasSplit(pasG);
    pasG.forEach(function (g) {
      var one = function (it) {
          return pasSoloG[g.id] || pasSolo[it.key];
        },
        rest = g.items.filter(function (it) {
          return !one(it);
        });
      if (rest.length) pasBtn('패시브 · ' + g.n, '패시브 효과 ' + rest.length + '개', rest);
      g.items.forEach(function (it) {
        if (one(it)) pasBtn(clean(it.n) || '패시브', '패시브 효과 · ' + g.n, [it]);
      });
    });
    Object.keys(pasAr).forEach(function (id) {
      var n0 = pmAll.length,
        t0 = trAll.length;
      pasBtn('패시브 · ' + clean(db.byId[id].n) + D4EArmaKind.term(' (아르마)'), D4EArmaKind.term('아르마 패시브'), pasAr[id]);
      armaTag(id, powers[powers.length - 1], pmAll.slice(n0).concat(trAll.slice(t0)));
    });
    powers.forEach(function (p) {
      if (!p.src) p.src = /^장비/.test(p.args.pkind) ? 'item' : 'power';
    });
    powers = armaLast(powers);
    P.pm4e = JSON.stringify(pmAll);
    P.tr4e = JSON.stringify(trAll);
    return {
      name: ch.name || '이름 없음',
      team: ch.team || '',
      port: ch.port || '',
      tok: ch.tok || '',
      face: ch.face || '',
      stand: ch.stand || '',
      cut: ch.cut || '',
      sums: ch.sumImg || {},
      forms: D4EForms.list(ch),
      formBase: D4EForms.base(ch),
      props: P,
      skills: skills,
      powers: powers,
      arma: inner ? undefined : armaMtOf(ch)
    };
  }
  /* 공격이 붙은 아르마(12-23): 파워마다 단추 하나 — 공격 파워는 굴림 단추로. 자동화 구문은 파워가 여럿이면 「명중: · 빗나감: · 치명타:」 줄만 공격 단추에, 나머지는 공격 아닌 첫 단추에 */
  function armaAtkPowers(e, name, o) {
    var list = itemPowersOf(e),
      plain = list.filter(function (p) {
        return !p.sp['_Atk'];
      })[0],
      hitRe = /^\s*(명중|빗나감|치명타)\s*[:：]/,
      fxLines = String(o.fx || D4EArma.auto(e, 'pw')).split('\n'),
      firstAtk = list.filter(function (p) {
        return p.sp['_Atk'];
      })[0];
    return list.map(function (p, i) {
      var sp = p.sp,
        m = sp['_Atk'] ? attackInfo(p, o.ctx).main : null,
        x = o.blank(
          name + (list.length > 1 ? ' (' + (i + 1) + ')' : ''),
          '장비 파워',
          { Daily: '#404040', Encounter: '#704040' }[sp['Power Usage']] || '#407040',
          MT_ACT[lc(sp['Action Type'])] || '-',
          sp['Attack Type'] || '-',
          o.safe(sp['Effect']),
          (e.sp || {})['Property'] ? '속성: ' + o.safe(e.sp['Property']) : '',
          D4EArmaKind.term('7. 아르마')
        ),
        fx = fxLines.filter(function (l) {
          return !plain ? p === firstAtk : hitRe.test(l) ? p === firstAtk : p === plain;
        });
      if (m) {
        x.nonatk = 0;
        x.args.Target = o.safe(sp['Target']);
        x.args.keyword = D4EArmaAtk.typesKo(sp['_Atk']);
        x.args.Description = o.safe(sp['Hit']);
        x.args.Miss = o.safe(sp['Miss']);
        mtAttack(x.args, m, o.P);
        if (m.isW) mtWeaponType(x.args, o.ctx.ch);
      }
      var ops = window.D4EFx ? D4EFx.compile(D4EFx.parse(fx.join('\n'), !!m).ops, fxStats(o.P)) : [];
      if (ops.length) x.args.fx = ops;
      armaTag(e.id, x, []);
      return x;
    });
  }
  /* 자동화 구문의 식(능력 · 레벨)에 넣는 값 */
  function fxStats(P) {
    return { str: P.strmod, con: P.conmod, dex: P.dexmod, int: P.intmod, wis: P.wismod, cha: P.chamod, lv: P.Level };
  }
  /* 속성을 바꾸는 마법 무기를 들었으면 「무기 속성 켬」 이 나오게 */
  function mtWeaponType(a, ch) {
    var wt = weaponDmgType(db.byId[(ch.eq || {}).mainM]);
    if (!wt) return;
    a.wty = wt.ty;
    a.wth = wt.half;
  }
  /* 아르마 몫 표시: 맵툴 ar_do 가 이 표(ar)를 보고 파워를 켜고 끄고, 상시 보정(pm4e · tr4e)을 넣고 뺀다 */
  function armaTag(id, power, extras) {
    power.src = 'arma';
    power.ar = id;
    extras.forEach(function (x) {
      x.ar = id;
    });
  }
  /* 12-29: 아르마에 붙인 룰 DB 파워(js/arma_grant.js)도 그 아르마 몫 — 끼고 뺄 때 같이 켜지고 꺼진다 */
  function grantTag(p, r, power) {
    var from = (r.via || {})[p.id];
    if (from && D4EArma.is(db.byId[from])) armaTag(from, power, []);
    return power;
  }
  /* 패시브 묶음에서 아르마 몫(속성 · 조건부 보정)을 떼어 아르마마다 모은다 — 맵툴에서 끼고 뺄 때 통째로 켜고 끈다 */
  function armaPasSplit(groups) {
    var by = {};
    groups.forEach(function (g) {
      g.items = g.items.filter(function (it) {
        var e = it.el && db.byId[it.el];
        if (!D4EArma.is(e)) return true;
        (by[e.id] = by[e.id] || []).push(it);
        return false;
      });
    });
    return by;
  }
  /* 아르마 파워는 뒤로 모은다(가방 것이 그 뒤에 붙어 단추 번호가 이어진다) */
  function armaLast(powers) {
    return powers
      .filter(function (p) {
        return !p.ar;
      })
      .concat(
        powers.filter(function (p) {
          return p.ar;
        })
      );
  }

