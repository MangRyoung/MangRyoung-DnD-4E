/* 몬스터 파워 · 특성의 자동화 구문 (12-15 망령 「몬스터 파워나 패시브 쪽에도 자동화 추천기랑 자동화 넣기 · 기본적으로 넣을 수 있는 건 넣어 뒀으면」)
 * 구문은 PC 와 같은 js/fx4e.js 꼴. 파워의 p.fx 가 없으면(undefined) 추천을 그대로 쓰고, 적어 두면 그 글을, 빈 글('')이면 자동화 없음.
 * PC 는 「추천 넣기」를 눌러야 들어가지만 몬스터는 망령 결정으로 추천이 기본으로 들어간다.
 * 추천은 영어 원문(자료집 t)은 D4EFx.suggest 에 맡기고, 한글 글(팀 번역 tk · 직접 만든 몬스터)과 특성(상시 보정)은 아래 표 둘로 읽는다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var F = function () {
    return window.D4EFx;
  };

  /* 한글 명중 글 → 구문 줄. 표 한 줄 = [정규식, 줄 만들기(m, 기간)]. 기간은 한 덩어리(쉼표 · 마침표로 가른 것) 안의 괄호에서 읽는다 */
  var KO_DUR = [
    [/내성|save ends/i, '내성'],
    [/탈출할 때까지/, '조우'],
    [/다음 턴 시작/, '내다음턴시작'],
    [/다음 턴 (끝|종료)/, ''],
    [/조우가 끝날 때까지|조우 끝/, '조우']
  ];
  var KO_ST = [
    [/둔화|감속/, '감속'],
    [/멍해짐|멍함|멍한/, '멍함'],
    [/이동\s*불가|고정/, '고정'],
    [/속박|구속/, '구속'],
    [/약화/, '약화'],
    [/기절/, '기절'],
    [/실명/, '실명'],
    [/붙잡/, '붙잡힘'],
    [/(?:표식|마크)(?:된다|됩니다|을 받는다|을 받습니다| 상태)/, '마크']
  ];
  var KO_TY = ['화염', '냉기', '산성', '번개', '천둥', '독', '사령', '광휘', '정신', '역장'];
  /* 01-01: 「화염, 광휘 피해」 의 쉼표는 문장을 가르는 쉼표가 아니다 */
  var KO_TY_LIST = new RegExp('(' + KO_TY.join('|') + ')\\s*,\\s*(?=' + KO_TY.join('|') + ')', 'g');
  var KO_HIT = [
    [
      /지속\s*(?:[가-힣]+\s*[,·/]\s*)*(?:[가-힣]+\s*)?(?:피해\s*)?(\d+)/,
      function (m, c, dur) {
        /* 「공격에 지속 피해 5 를 추가」는 다음 공격에 얹는 것 — 눌러서 바로 거는 효과가 아니다 */
        if (/공격에[^.]*추가/.test(c)) return '';
        var ty = KO_TY.filter(function (t) {
          return c.indexOf(t) >= 0;
        }).join(',');
        return '지속피해 ' + m[1] + (ty ? ' ' + ty : '') + (dur && dur !== '내성' ? ' ' + dur : '');
      }
    ],
    [
      /전투\s*우위/,
      function (m, c, dur) {
        var line = F().advantageKo(c);
        return line && line + (dur && !/이공격$/.test(line) ? ' ' + dur : '');
      }
    ],
    [
      /넘어(?:진다|뜨|짐)/,
      function () {
        return '넘어뜨리기';
      }
    ],
    [
      /(\d+)\s*칸\s*(?:밀|밀친)|밀(?:친다|어낸다|어)\s*(\d+)/,
      function (m) {
        return '밀기 ' + (m[1] || m[2]);
      }
    ],
    [
      /(\d+)\s*칸\s*(?:끌어당|당긴)/,
      function (m) {
        return '당기기 ' + m[1];
      }
    ],
    [
      /(\d+)\s*칸\s*(?:옮긴|미끄러)/,
      function (m) {
        return '미끄러뜨리기 ' + m[1];
      }
    ]
  ];
  function koDur(c) {
    var paren = (/\(([^)]*)\)/.exec(c) || ['', ''])[1] + ' ' + c;
    for (var i = 0; i < KO_DUR.length; i++) if (KO_DUR[i][0].test(paren)) return KO_DUR[i][1];
    return '';
  }
  function suggestKo(hit, miss) {
    var out = [],
      push = function (l, pre) {
        l = (pre || '') + l;
        if (l && out.indexOf(l) < 0) out.push(l);
      };
    var one = function (text, pre) {
      String(text || '')
        .replace(KO_TY_LIST, '$1·')
        .split(/[,.;]\s*|,?\s*그리고\s+/)
        .forEach(function (c) {
          if (!c.trim() || /때|경우|면\s|면$|중 하나|대신/.test(c.replace(/\([^)]*\)/g, ''))) return;
          var dur = koDur(c),
            st = KO_ST.filter(function (r) {
              return r[0].test(c);
            }).map(function (r) {
              return r[1];
            });
          if (st.length && /상태|된다|붙잡힌다|받는다/.test(c))
            push('상태 ' + st.join(',') + (dur ? ' ' + dur : st.indexOf('붙잡힘') >= 0 ? ' 조우' : ''), pre);
          KO_HIT.forEach(function (r) {
            var m = r[0].exec(c);
            if (m) push(r[1](m, c, dur), pre);
          });
        });
    };
    one(hit, '');
    if (/절반/.test(miss || '')) push('빗나감: 반감');
    return out;
  }

  /* 특성(상시 보정): 「피해 굴림에 +2」 · 「gains a +2 bonus to damage rolls」 + 조건 낱말. 표 한 줄 = [정규식, 조건]
   * 조건을 못 읽은 「~할 때 · when …」 문장은 추천하지 않는다 */
  var TRAIT_CND = [
    [
      /\bwhile (?:it is |you are |the [\w ]+ is )?bloodied|(?<!(?:상대|대상|적|공격자)[가이] )(?:반죽음 상태인 동안|반죽음 상태일 때|반죽음일 때)|자신이 반죽음|피투성이인 동안/i,
      '자신혈흔'
    ],
    [/HP가\s*가득\s*찬 (?:대상|적)|HP가 최대인 (?:대상|적)|at full hit points|that (?:is|are) at maximum hit points/i, '대상만피'],
    [
      /(?:against|to|attacking|attacks? (?:made )?by) (?:a |any )?bloodied|bloodied (?:targets?|enem(?:y|ies)|creatures?)|(?:혈흔|반죽음|부상|블러디드)(?: 상태)?(?:인|의)? (?:상대|대상|적|크리처)|반죽은 (?:상대|대상|적|크리처)|(?:상대|대상|적|공격자)[가이] (?:혈흔|반죽음|부상|블러디드)/i,
      '대상혈흔'
    ],
    [/combat advantage|전투\s*우위/i, '전투우위'],
    [/(?:against|to) (?:a |any )?prone|prone (?:targets?|enemies)|넘어진 (?:상대|대상|적)/i, '대상넘어짐'],
    [/\bcharg|돌격/i, '돌격'],
    [/opportunity attack|기회\s*공격/i, '기회공격']
  ];
  var TRAIT_MOD = [
    [/\+(\d+) (?:\w+ )?bonus to (?:melee |ranged |weapon )?attack rolls|(?:명중|공격 굴림)[^.]*?\+\s*(\d+)/i, '명중'],
    [
      /\+(\d+) (?:\w+ )?bonus to (?:melee |ranged |weapon )?damage rolls|deals? (\d+) extra damage|피해(?: 굴림)?[^.]*?\+\s*(\d+)|추가 피해\s*(\d+)/i,
      '피해'
    ]
  ];
  /* 01-02 망령 「상대가 블러디드일 때 날 칠 때 … 모든 디펜스」: 조건 붙은 방어 보정. 조건 없는 것은 시트 수치가 맡고, 맵툴이 치는 쪽에서 볼 수 없는 조건(전투 우위 · 돌격)은 추천하지 않는다 */
  var TRAIT_DEF = [
      [/\+(\d+) (?:\w+ )?bonus to all defenses|모든 (?:방어|디펜스)[^.]*?\+\s*(\d+)/i, '모든방어'],
      [/\+(\d+) (?:\w+ )?bonus to AC\b|\bAC[^.]*?\+\s*(\d+)/i, 'AC'],
      [/\+(\d+) (?:\w+ )?bonus to Fortitude|(?:인내|Fort)[^.]*?\+\s*(\d+)/i, '인내'],
      [/\+(\d+) (?:\w+ )?bonus to Reflex|(?:반사|Ref)[^.]*?\+\s*(\d+)/i, '반사'],
      [/\+(\d+) (?:\w+ )?bonus to Will|(?:의지|Will)[^.]*?\+\s*(\d+)/i, '의지']
    ],
    DEF_CND = /^(?:대상혈흔|대상넘어짐|대상만피|기회공격|자신혈흔)$/;
  function traitDefense(sen, conds) {
    if (!conds.length || !conds.every(c => DEF_CND.test(c))) return '';
    var mods = TRAIT_DEF.map(function (r) {
      var m = r[0].exec(sen);
      return m ? r[1] + '+' + (m[1] || m[2]) : '';
    }).filter(Boolean);
    if (/^모든방어/.test(mods[0] || '')) mods = mods.slice(0, 1);
    return mods.length ? '상시: 보정 ' + mods.join(',') + ' ' + conds.join('+') : '';
  }
  function traitConds(sen, useBl) {
    var cs = [];
    TRAIT_CND.forEach(function (c) {
      if (c[0].test(sen) && cs.indexOf(c[1]) < 0) cs.push(c[1]);
    });
    if (useBl && cs.indexOf('자신혈흔') < 0) cs.push('자신혈흔');
    return cs;
  }
  /* 아군 · 오라 안의 다른 크리처에게 주는 것(자기 굴림이 아님), 쓰면 켜지는 특성(조우 · 일일 · 재충전), 못 읽는 조건(「드로우 아군 5칸 안에서」)은 손으로 */
  var TRAIT_OTHERS =
      /\ball(?:y|ies)\b|\brider\b|\bmount\b|탑승자|until the end of|다음 턴 끝까지|종료\s*시?까지|끝날 때까지|\bin the aura\b|\bwithin the aura\b|아군|오라 안/i,
    TRAIT_QUAL = /\b(when|whenever|if|against|while|until|that|who|which|adjacent|within|as part of|after)\b|때|경우|동안|인접/i,
    USE_ACTIVE = /encounter|daily|recharge|조우|일일|재충전/i,
    USE_BL = /bloodied|반죽음|혈흔/i;
  function suggestTrait(p) {
    var text = String(p.t_en || p.t || '') + ' ' + String(p.tk || ''),
      u = String(p.use || ''),
      useBl = USE_BL.test(u),
      out = [];
    if (USE_ACTIVE.test(u) && !/first bloodied|처음 반죽음/i.test(u)) return [];
    if (!useBl && TRAIT_QUAL.test(u)) return [];
    String(p.t_en || p.t || p.tk || '')
      .split(/(?<=[.;])\s+/)
      .forEach(function (sen) {
        if (TRAIT_OTHERS.test(sen)) return;
        var guard = traitDefense(sen, traitConds(sen, useBl));
        if (guard && out.indexOf(guard) < 0) out.push(guard);
        TRAIT_MOD.forEach(function (r) {
          var m = r[0].exec(sen);
          if (!m) return;
          var n = m[1] || m[2] || m[3] || m[4],
            cs = traitConds(sen, useBl);
          var rest = sen.replace(/\([^)]*\)/g, '');
          if (!cs.length && TRAIT_QUAL.test(rest)) return;
          if (/\bmelee\b|근접/i.test(sen) && !/돌격|charg/i.test(sen)) cs.unshift('근접');
          else if (/\branged\b|원거리/i.test(sen)) cs.unshift('원거리');
          var l = '상시: 보정 ' + r[1] + '+' + n + (cs.length ? ' ' + cs.join('+') : '');
          if (out.indexOf(l) < 0) out.push(l);
        });
      });
    return text ? out : [];
  }

  /* 영어 원문: 몬스터 이름(「the gnoll scavenger」)을 you 로 바꿔 PC 추천기가 자신 효과를 읽게 하고, 「Miss: · Effect:」 를 줄로 가른다 */
  function enSp(m, en) {
    var M = window.D4EMon,
      name = String(m.n_en || m.n || '')
        .toLowerCase()
        .replace(/[^a-z' -]/g, '')
        .trim(),
      t = String(en || '')
        .replace(/\s*\b(Miss|Effect|Aftereffect|Trigger)\s*:/g, '\n$1:')
        .replace(/\nAftereffect:[^\n]*/g, '')
        .replace(/\b(?:Secondary|Tertiary) Attack[\s\S]*$/i, '');
    if (name) t = t.replace(new RegExp('\\bthe ' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi'), 'you');
    t = t.replace(/\byou (gain|take|make|shift|push|pull|slide|spend|regain|deal)s\b/gi, 'you $1').replace(/\byou is\b/gi, 'you are');
    var x = M.pwSplit({ t: t });
    return { sp: { Hit: x.hit, Miss: x.miss, Effect: x.effect }, atk: !x.noatk };
  }
  function isEn(t) {
    return /[a-z]{3}/i.test(t || '') && !/[가-힣]/.test(t || '');
  }
  function isAtk(p) {
    return !!p.k && p.k !== 'aura' && !(window.D4EMon.pwSplit(p) || {}).noatk;
  }
  /* 12-30 망령 「광역으로 영역전개 하는 파워라던가도」 · 「미니언 같은 적을 전투에 부르기」: 글이 영역을 만들면 「영역 …」(js/fx_zone.js), 무언가를 부르면 「소환 …」(js/fx_sum.js) */
  function zoneOf(p, text) {
    var line = window.D4EFxZone.read(text, p.nk || p.n);
    var sum = window.D4EFxSum.fromText(text);
    return [line, sum].filter(Boolean);
  }
  /* 추천: 줄 배열 */
  function suggest(m, p) {
    if (!F()) return [];
    if (!p.k || p.k === 'aura') return suggestTrait(p);
    var en = p.t_en || p.t;
    if (isEn(en)) {
      var e = enSp(m, en);
      /* 「조우가 끝날 때 대상이 내성 굴림」(질병 · 저주) 같은 것을 바로 굴리지 않게: 몬스터 공격의 대상 내성굴림 줄은 뺀다 */
      return F()
        .suggest(e.sp, e.atk)
        .filter(function (l) {
          return !/내성굴림.*대상$/.test(l);
        })
        .concat(zoneOf(p, en));
    }
    var ko = String(p.tk || p.t || '').replace(/(?:2차|3차) 공격[\s\S]*$/, ''),
      x = window.D4EMon.pwSplit({ t: window.D4EFxZone.strip(ko) });
    return suggestKo(x.hit, x.miss).concat(
      x.effect
        ? suggestKo(x.effect, '').map(function (l) {
            return '효과: ' + l;
          })
        : [],
      zoneOf(p, ko)
    );
  }
  /* 붙잡힘은 「탈출할 때까지」 — 기본 지속(내 다음 턴 끝)으로 풀리지 않게 조우로(탈출하면 손으로 지움) */
  function fixGrab(l) {
    return /^(효과: )?상태 붙잡힘$/.test(l) ? l + ' 조우' : l;
  }
  function sugText(m, p) {
    return suggest(m, p).map(fixGrab).join('\n');
  }
  /* 실제로 쓰는 구문: 적어 둔 것이 있으면 그것, 아니면 추천 */
  function textOf(m, p) {
    return typeof p.fx === 'string' ? p.fx : sugText(m, p);
  }

  /* 내보내기: 몬스터 하나의 파워마다 [fx(공격 · 효과), pfx(특성 버튼에서 찍는 것)] 와 토큰 속성 pm4e · tr4e */
  function modOf(v) {
    return Math.floor(((+v || 10) - 10) / 2);
  }
  /* 구문의 식(능력 · 레벨)에 넣는 값 */
  function ctxOf(m) {
    return { str: modOf(m.str), con: modOf(m.con), dex: modOf(m.dex), int: modOf(m.int), wis: modOf(m.wis), cha: modOf(m.cha), lv: +m.lv || 1 };
  }
  function compileAll(m) {
    var out = { pw: [], pm: [], tr: [] };
    if (!F()) return out;
    var ctx = ctxOf(m);
    (m.pw || []).forEach(function (p) {
      var atk = isAtk(p),
        tx = textOf(m, p),
        ops = tx ? F().compile(F().parse(tx, atk).ops, ctx) : [],
        nm = String(p.nk || p.n || ''),
        auto = [];
      var keep = ops.filter(function (q) {
        if (q.w === 'p') {
          out.pm.push(F().alwaysRow(q, nm));
          auto.push(q.lab);
          return false;
        }
        if (q.w !== 'b' && q.w !== 'i') return true;
        var tr = F().triggerRow(q, nm);
        out.tr.push(tr);
        auto.push((q.w === 'b' ? '반죽음이 되면 ' : '우선권 때 ') + (tr.fx.lab || '효과'));
        return false;
      });
      out.pw.push({ atk: atk, fx: keep, auto: auto });
    });
    return out;
  }

  /* 편집 창의 파워 카드 아래 칸. data-sug = 보여 준 추천(그대로 두면 계속 추천을 따름)
   * 12-23 망령 「제작기 몬스터 파워 패시브도 다 구문 자동화 추천버튼 제대로 달고」: 칸 아래 「단추로 조합」(js/fx_build.js) — 공격 파워는 파워용, 특성 · 굴림 없는 파워는 패시브용 낱말 */
  function rowHtml(m, p) {
    if (!F()) return '';
    var sug = sugText(m, p),
      have = typeof p.fx === 'string',
      cur = have ? p.fx : sug,
      pr = F().parse(cur, isAtk(p)),
      state = !have ? (sug ? '추천을 그대로 써요' : '읽어 낸 것이 없어요 — 직접 적을 수 있어요') : p.fx === '' ? '자동화 안 함' : '직접 적은 구문';
    return (
      '<div class="mfx' +
      (pr.errs.length ? ' bad' : cur ? ' on' : '') +
      '"><div class="mfx-h"><b>자동화</b><span class="hint">' +
      esc(state) +
      '</span><span class="sp"></span>' +
      (have && sug !== p.fx ? '<button class="mini ghost" data-mfxsug title="추천으로 되돌려요">추천으로</button>' : '') +
      (cur ? '<button class="mini ghost" data-mfxoff title="이 파워는 맵툴에서 자동으로 걸지 않아요">끄기</button>' : '') +
      '</div><textarea data-mf="pw.fx" data-sug="' +
      esc(sug) +
      '" rows="' +
      Math.max(1, cur.split('\n').length) +
      '" placeholder="예) 상태 멍함 내성 · 지속피해 5 화염 · 상시: 보정 피해+2 자신혈흔">' +
      esc(cur) +
      '</textarea>' +
      (window.D4EFxBuild ? D4EFxBuild.opener('mfx', isAtk(p) ? 'pw' : 'pas') : '') +
      (pr.errs.length
        ? '<div class="mfx-err">' +
          pr.errs
            .map(function (e) {
              return esc(e.err);
            })
            .join(' · ') +
          '</div>'
        : '') +
      '</div>'
    );
  }
  /* 칸 글 → p.fx. 보여 준 추천과 같으면 지워서 계속 추천을 따르게 */
  function readInput(p, el) {
    var v = el.value.replace(/\s+$/, '');
    if (v === (el.getAttribute('data-sug') || '')) delete p.fx;
    else p.fx = v;
  }
  /* 스탯 블록 안 파워 밑의 작은 줄 */
  function blockLine(m, p) {
    var tx = textOf(m, p);
    return tx ? '<div class="mb-fx" title="맵툴로 내보낼 때 들어가는 자동화">⚙ ' + esc(tx.split('\n').join(' · ')) + '</div>' : '';
  }

  window.D4EMonFx = {
    suggest: suggest,
    suggestKo: suggestKo,
    suggestTrait: suggestTrait,
    textOf: textOf,
    compileAll: compileAll,
    ctxOf: ctxOf,
    rowHtml: rowHtml,
    readInput: readInput,
    blockLine: blockLine
  };
})();
