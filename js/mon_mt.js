/* 몬스터 토큰 — 새 캠페인(「Test : 망령 뉴 캠페인」) 꼴.
 * 12-11 망령 「몹 토큰 기본 단추 · 수정 단추도 개선」: 몹도 PC 처럼 파워를 pw4e 자료로 싣고, 단추는 Lib:4E 한 줄 호출만 둔다.
 * 그래서 행동판 · 상태(피해 · 내성 · 행동점) · 설정 · 턴 종료가 PC 와 같은 창으로 돌고, 파워는 「파워 수정」(pw_edit@Lib:4E)으로 맵툴 안에서 고친다.
 * 예전 꼴(4th-2026-11-17 캠페인)은 mon.js 의 monTokenData 가 그대로 만든다. */
(function () {
  'use strict';

  /* 몬스터 행동(mon.js actOf 의 첫 칸) → [단추 묶음, 행동판에 보이는 이름]. PC 쪽 js/mt.js 의 ACT 와 같은 이름을 쓴다 */
  var ACT = {
    '일반': ['1. 기본 행동', '기본 행동'],
    '이동': ['2. 이동 행동', '이동 행동'],
    '간략': ['3. 간략 행동', '간략 행동'],
    '즉각 개입': ['4. 즉각 행동', '즉시 개입'],
    '즉각 반응': ['4. 즉각 행동', '즉시 반응'],
    '기회 행동': ['4. 즉각 행동', '기회 행동'],
    '자유 행동': ['5. 자유 행동', '자유 행동'],
    '-': ['6. 행동 없음', '행동 없음']
  };

  /* 사용 조건(mon.js useOf) → [pw4e 의 u, 단추 색, 정렬] */
  var USE = { at: [0, 'teal', '1'], enc: [1, 'red', '2'], day: [2, 'gray25', '3'] };

  /* 몹 토큰 위쪽 단추: [이름, 묶음, 색, 글자색, 명령, 풀이] — HP · 상태 · 기능은 개별 창(12-21, mt.js 와 같이) */
  var BASE = [
    ['행동판', '0. 행동판', 'black', 'yellow', '[h, macro("sheet@Lib:4E"): currentToken() + "|power"]', 'HP · 방어 · 파워를 한 창에서'],
    [
      'HP',
      '0. 행동판',
      'red',
      'white',
      '[h, macro("sheet@Lib:4E"): currentToken() + "|hp|solo"]',
      'HP · 자원 창 — 피해(속성 · 저항/취약 자동) · 회복 · 되돌리기'
    ],
    ['상태', '0. 행동판', 'maroon', 'white', '[h, macro("sheet@Lib:4E"): currentToken() + "|fx|solo"]', '상태 · 효과 창 — 내성 · 걸린 효과'],
    ['설정', '0. 행동판', 'gray', 'white', '[h, macro("sheet@Lib:4E"): currentToken() + "|cfg"]', '수치 · 이름 고치기'],
    ['전투 현황판', '0. 행동판', 'black', 'yellow', '[h, macro("panel@Lib:4E"): ""]', '차례 · HP · 걸린 효과'],
    ['우선권', '0. 차례', 'pink', 'black', '[macro("Initiative2@Lib:4th"): ""]', '우선권 굴림'],
    ['턴 종료', '0. 차례', 'blue', 'white', '[h, macro("turn_end@Lib:4E"): ""]', '턴을 마치고 효과 정리 · 내성'],
    ['파워 수정', '9. 수정', 'default', 'default', '[h, macro("pw_edit@Lib:4E"): ""]', '파워를 고치거나 더하거나 지워요(굴림 없는 능력도)']
  ];
  var SKILL_BTN = ['기능', '0. 행동판', 'blue', 'white', '[h, macro("sheet@Lib:4E"): currentToken() + "|skill|solo"]', '기능 판정 창'];
  var RECHARGE_BTN = ['재충전', '0. 차례', 'red', 'white', '[macro("m_recharge@Lib:4E"): ""]', '쓴 재충전 파워마다 1d6 을 굴려 되살려요'];
  var AP_BTN = ['행동점 사용', '0. 차례', 'yellow', 'black', '[h, macro("st_do@Lib:4E"): json.set("{}", "op", "ap")]', '행동점을 하나 써요'];
  var PASSIVE_BTN = [
    '패시브',
    '0. 행동판',
    'gray25',
    'white',
    '[h, macro("sheet@Lib:4E"): currentToken() + "|passive"]',
    '특성 · 오라 모음(자동으로 걸리는 것은 ⚙)'
  ];
  var CHAT_BTN = ['채팅 열기', '0. 채팅', 'yellow', 'black', '[h, macro("input_coco@Lib:Coco"): ""]', '이 몬스터로 말하기(코코챗 입력창)'];

  function button(row) {
    return { label: row[0], group: row[1], color: row[2], font: row[3], sort: '', command: row[4], tip: row[5] };
  }

  /* 재충전 글(「5 6」 · 「⚄ ⚅」 · 「6」)에서 가장 작은 눈. 숫자가 없으면(피투성이일 때 등) 0 = 손으로 */
  var DIE_FACES = '⚀⚁⚂⚃⚄⚅';
  function rechargeMin(text) {
    var faces = String(text || '')
      .split('')
      .map(function (ch) {
        var face = DIE_FACES.indexOf(ch);
        return face >= 0 ? face + 1 : /[1-6]/.test(ch) ? +ch : 0;
      })
      .filter(Boolean);
    return faces.length ? Math.min.apply(null, faces) : 0;
  }

  /* 「2d6+4」 → 주사위 개수 2 · 나머지 「d6+4」. 고정 피해 「5」 는 5d1 로 */
  function splitDice(dice) {
    var m = /^(\d+)(d.*)$/i.exec(String(dice || '').replace(/\s+/g, ''));
    if (m) return { dt: +m[1], dd: m[2].toLowerCase() };
    return /^\d+$/.test(String(dice || '')) ? { dt: +dice, dd: 'd1' } : { dt: 0, dd: '' };
  }

  /* 12-15 자동화(js/mon_fx.js compileAll 의 한 칸): 공격 파워는 w.fx, 공격이 아니면 단추를 누를 때 찍는 w.pfx(PC 패시브 단추와 같은 꼴) */
  function addFx(w, name, fx) {
    if (!fx || !fx.fx.length) return;
    if (fx.atk) {
      w.fx = fx.fx;
      if (
        fx.fx.some(function (x) {
          return x.k === 'half';
        })
      )
        w.half = 1;
      return;
    }
    w.pfx = [
      {
        n: name,
        fx: fx.fx,
        ft: fx.fx.some(function (x) {
          return x.to === 't';
        })
          ? 1
          : 0
      }
    ];
  }
  /* 파워 하나 → pw4e 자료(Lib:4E pw_use 가 읽는 꼴) + 단추 */
  function power(M, p, i, fx) {
    var a = M.parsePw(p),
      miss = (M.pwSplit(p) || {}).miss || '',
      act = ACT[a.act[0]] || ACT['-'],
      use = USE[a.usage] || USE.at;
    var hit = String(a.hit || '');
    if (miss && hit.slice(-('빗나감: ' + miss).length) === '빗나감: ' + miss) hit = hit.slice(0, -('빗나감: ' + miss).length).trim();
    var rng = a.range || (p.k === 'aura' ? p.use || '오라' : '');
    var w = {
      n: a.name,
      k: [a.trait, a.recharge ? '재충전 ' + a.recharge : ''].filter(Boolean).join(' '),
      kw: a.trait,
      u: use[0],
      act: act[1],
      rng: rng,
      trg: a.trigger,
      tgt: a.target || '',
      eff: a.effect || '',
      spc: '',
      hit: hit,
      miss: miss,
      vs: '',
      dm: 0,
      half: /절반/.test(miss) ? 1 : 0,
      dty: '',
      mob: 1
    };
    var rc = rechargeMin(a.recharge);
    if (rc) w.rc = rc;
    addFx(w, a.name, fx);
    if (a.vs) {
      var d = splitDice(a.dice);
      w.vs = a.vs;
      w.am = +a.bonus;
      w.ah = 'mhit';
      w.dt = d.dt;
      w.dd = d.dd;
      w.dty = String(a.dtype || '')
        .replace(/피해\.?$/, '')
        .trim();
      if (!w.tgt) w.tgt = '한 개체';
    }
    var tip = [
      rc ? '재충전 ' + rc + '+' : '',
      w.trg ? '유발: ' + w.trg : '',
      rng ? '사거리: ' + rng : '',
      w.vs ? (w.vs === '확정' ? '확정 명중' : '+' + w.am + ' vs ' + w.vs) + (a.dice ? ' · ' + a.dice : '') : '',
      w.hit || w.eff
    ]
      .filter(Boolean)
      .join('\n');
    return {
      data: w,
      macro: { label: a.name, group: act[0], color: use[1], font: 'white', sort: use[2], command: '[macro("pw_use@Lib:4E"): ' + i + ']', tip: tip }
    };
  }

  /* 기술 글(「은신 +12, 지각 +8」) → 행동판 기능 칸 [이름, 값, 보이는 글] */
  function skills(text) {
    var out = [],
      re = /([^,;+\-\d][^,;+\-]*?)\s*([+\-]\d+)/g,
      m;
    while ((m = re.exec(String(text || '')))) {
      var name = m[1].replace(/[",|#]/g, ' ').trim();
      if (name) out.push([name, +m[2], name + ' ' + m[2]]);
    }
    return out;
  }

  /* 몬스터 하나 → 새 꼴 토큰의 속성 · 단추. props 는 mon.js 가 만든 기본 속성(HP · 방어 · Level …) */
  /* 12-15 망령 「몬스터 매크로를 더 세련되게」: 행동 없는 특성 · 오라는 단추로 늘어놓지 않고 PC 처럼 「패시브」 한 칸(행동판 패시브 탭)에 모은다.
   * 줄마다 [이름 (조건) 글 · ⚙ 자동] 이고, 단추로 걸 효과가 있는 줄만 pfx 에 「발동」 이 붙는다 */
  function isTrait(M, p) {
    if (p.k && p.k !== 'aura') return false;
    var act = M.parsePw(p).act[0];
    return !act || act === '-';
  }
  function esc(t) {
    return String(t == null ? '' : t)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
  /* 번역표에 없는 특성 조건 글(자료집 영어 그대로 남는 것) */
  var TRAIT_USE_KO = [
    [/^while bloodied$/i, '반죽음일 때'],
    [/^when first bloodied/i, '처음 반죽음이 될 때'],
    [/^only while bloodied$/i, '반죽음일 때만']
  ];
  function useKo(u) {
    var row = TRAIT_USE_KO.filter(function (r) {
      return r[0].test(u);
    })[0];
    return row ? String(u).replace(row[0], row[1]) : u;
  }
  function traitLine(p, auto) {
    var cond = p.k === 'aura' ? p.use || '오라' : useKo(p.use || '');
    return (
      '<b>' +
      esc(p.n) +
      '</b>' +
      (cond ? ' (' + esc(cond) + ')' : '') +
      ' ' +
      esc(String(p.t || '').replace(/\s+/g, ' ')) +
      (auto && auto.length ? " <font color='#8fd0ff'>⚙ " + esc(auto.join(' · ')) + '</font>' : '')
    );
  }
  /* rows = [[줄 글, 발동할 효과 또는 null]] */
  function passiveEntry(rows) {
    var P = D4EUtil.passiveRows(rows);
    return {
      n: '패시브 · 특성',
      k: '패시브 효과 ' + rows.length + '개',
      kw: '',
      u: 0,
      act: '행동 없음',
      rng: '',
      trg: '',
      tgt: '',
      eff: P.lines.join('<br>'),
      spc: '',
      hit: '',
      miss: '',
      vs: '',
      dm: 0,
      half: 0,
      dty: '',
      mob: 1,
      pfx: P.pfx
    };
  }
  function baseButtons(pw, sk, ap, hasPassive) {
    var base = BASE.slice(0, 1);
    if (sk.length) base.push(SKILL_BTN);
    base.push(BASE[1]);
    if (hasPassive) base.push(PASSIVE_BTN);
    base = base.concat(BASE.slice(2, 6));
    if (
      pw.some(function (w) {
        return w.rc;
      })
    )
      base.push(RECHARGE_BTN);
    if (+ap > 0) base.push(AP_BTN);
    base.push(CHAT_BTN);
    base.push(BASE[6]);
    return base;
  }
  function pack(m, props) {
    var M = window.D4EMon,
      pw = [],
      pwMacros = [],
      traits = [],
      fx = window.D4EMonFx ? D4EMonFx.compileAll(m) : { pw: [], pm: [], tr: [] };
    (m.pw || []).forEach(function (p, i) {
      var f = fx.pw[i];
      if (isTrait(M, p)) {
        traits.push([
          traitLine(p, f && f.auto),
          f && f.fx.length
            ? {
                n: p.n,
                fx: f.fx,
                ft: f.fx.some(function (x) {
                  return x.to === 't';
                })
                  ? 1
                  : 0
              }
            : null
        ]);
        return;
      }
      var x = power(M, p, pw.length, f);
      pw.push(x.data);
      pwMacros.push(x.macro);
    });
    if (traits.length) pw.push(passiveEntry(traits));
    var sk = skills(m.skills);
    var out = Object.assign({}, props, {
      pw4e: JSON.stringify(pw),
      pw_used: '[]',
      sk4e: JSON.stringify(sk),
      mhit: '0',
      Temp_HP: '0',
      pm4e: JSON.stringify(fx.pm),
      tr4e: JSON.stringify(fx.tr)
    });
    return {
      props: out,
      macros: baseButtons(pw, sk, props.AP, traits.length > 0)
        .map(button)
        .concat(pwMacros),
      attacks: pw.filter(function (w) {
        return w.vs;
      }).length
    };
  }

  /* 몹 기본 토큰 틀에 들어 있는 예전 단추(역할 · 입력 · 몹 공격 …)를 걷는다. 새 꼴은 단추를 전부 pack 이 만든다 */
  function stripTemplateMacros(tokenXml) {
    return tokenXml.replace(
      /<entry>\s*<int>\d+<\/int>\s*<net\.rptools\.maptool\.model\.MacroButtonProperties>[\s\S]*?<\/net\.rptools\.maptool\.model\.MacroButtonProperties>\s*<\/entry>\s*/g,
      ''
    );
  }

  /* 12-23 비단화살 님 「눌렀을 때 자신에게만 보이게 · 제목만 좌측 정렬」: 틀의 「특수 제작」 단추가 Lib:4E 의 기믹 메모 창(gk_make)을 열게 한다.
     만든 메모 단추는 gk_show 가 누른 사람 채팅에만 보여 준다. 캠페인 쪽 짝은 알짜 4판맵툴/기믹공지_2026-12-23/patch16.py */
  function gimmickMakerButton(tokenXml) {
    return tokenXml.replace(/<command>(?:(?!<\/command>)[\s\S])*<\/command>(\s*<label>특수 제작<\/label>)/, function (all, tail) {
      return '<command>[h, macro(&quot;gk_make@Lib:4E&quot;): &quot;&quot;]</command>' + tail;
    });
  }

  window.D4EMonMt = {
    pack: pack,
    isTrait: isTrait,
    stripTemplateMacros: stripTemplateMacros,
    gimmickMakerButton: gimmickMakerButton,
    rechargeMin: rechargeMin,
    splitDice: splitDice
  };
})();
