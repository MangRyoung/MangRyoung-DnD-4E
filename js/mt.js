/* 맵툴로 내보내기 — 4판 맵툴 캠페인(PC 기본 토큰, Lib:Initiative 의 능력 제작)에 맞춘 토큰 파일과 붙여 넣기용 글.
 * 틀은 js/mt_tpl.js (tools/extract_maptool.py 로 캠페인에서 뽑음). 캠페인이 바뀌면 그 스크립트를 다시 돌린다. */
(function () {
  'use strict';
  var A = function () {
      return window.D4EApp;
    },
    T = function () {
      return window.D4E_MT;
    };
  var xe = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };
  var he = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  };

  /* ----- MD5 (바이트 배열) ----- */
  function md5(bytes) {
    var K = [],
      S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21],
      i;
    for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    var n = bytes.length,
      len = ((n + 8) >> 6) + 1,
      buf = new Uint8Array(len * 64);
    buf.set(bytes);
    buf[n] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(len * 64 - 8, (n * 8) >>> 0, true);
    dv.setUint32(len * 64 - 4, Math.floor(n / 536870912), true);
    var a0 = 0x67452301,
      b0 = 0xefcdab89,
      c0 = 0x98badcfe,
      d0 = 0x10325476;
    for (var o = 0; o < buf.length; o += 64) {
      var a = a0,
        b = b0,
        c = c0,
        d = d0;
      for (i = 0; i < 64; i++) {
        var f,
          g,
          r = i >> 4;
        if (r === 0) {
          f = (b & c) | (~b & d);
          g = i;
        } else if (r === 1) {
          f = (d & b) | (~d & c);
          g = (5 * i + 1) % 16;
        } else if (r === 2) {
          f = b ^ c ^ d;
          g = (3 * i + 5) % 16;
        } else {
          f = c ^ (b | ~d);
          g = (7 * i) % 16;
        }
        var t = d;
        d = c;
        c = b;
        var x = (a + f + K[i] + dv.getUint32(o + g * 4, true)) >>> 0,
          s = S[r * 4 + (i % 4)];
        b = (b + ((x << s) | (x >>> (32 - s)))) >>> 0;
        a = t;
      }
      a0 = (a0 + a) >>> 0;
      b0 = (b0 + b) >>> 0;
      c0 = (c0 + c) >>> 0;
      d0 = (d0 + d) >>> 0;
    }
    return [a0, b0, c0, d0]
      .map(function (v) {
        var h = '';
        for (var j = 0; j < 4; j++) h += ('0' + ((v >>> (j * 8)) & 255).toString(16)).slice(-2);
        return h;
      })
      .join('');
  }
  function guid() {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    var s = '';
    b.forEach(function (x) {
      s += String.fromCharCode(x);
    });
    return btoa(s);
  }
  function uuid() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () {
          return ((Math.random() * 16) | 0).toString(16);
        });
  }

  /* ----- 능력 제작(set_ability)이 하는 일을 그대로 옮김 ----- */
  var ACT = {
    '일반': ['1. 기본 행동', '기본 행동'],
    '이동': ['2. 이동 행동', '이동 행동'],
    '간략': ['3. 간략 행동', '간략 행동'],
    '즉각 반응': ['4. 즉각 행동', '즉시 반응'],
    '즉각 개입': ['4. 즉각 행동', '즉시 개입'],
    '기회 행동': ['4. 즉각 행동', '기회 행동'],
    '자유 행동': ['5. 자유 행동', '자유 행동'],
    '-': ['6. 행동 없음', '행동 없음']
  };
  var USE = { '#407040': ['669966', '상시', '1', 'teal'], '#704040': ['990033', '조우', '2', 'red'], '#404040': ['333333', '일일', '3', 'gray25'] };
  /* 12-05 망령 「아이템/활용 파워로 묶어」: 장비 파워와 활용 파워는 행동 종류 대신 한 묶음으로 */
  function pwGroup(p, act) {
    if (p.group) return p.group;
    if (p.src === 'item' || p.util) return '7. 아이템 · 활용 파워';
    return act[0];
  }
  /* 12-30 확정 명중(굴림 없음): 자료의 방어 자리에 이 낱말이 온다 */
  function isSure(vs) {
    return vs === '확정';
  }
  function powerMacro(p) {
    var a = p.args,
      act = ACT[a.action] || ACT['-'],
      use = USE[a.usage] || USE['#407040'],
      range = a.range || '근접 무기';
    var v = {
      power_table_color: use[0],
      power_usage: use[1],
      action_type: act[1],
      trigger_entry: a.Trigger ? 1 : 0,
      target_entry: a.Target === '-' ? 0 : 1,
      effect_entry: a.Effect ? 1 : 0,
      special_entry: a.Special ? 1 : 0,
      power_name: a.pname,
      power_kind: a.pkind,
      power_keywords: a.keyword,
      attack_type_and_range: range,
      trigger_description: a.Trigger,
      target_description: a.Target === '' ? '한 개체' : a.Target,
      effect_description: a.Effect,
      special_description: a.Special
    };
    var tip = [a.Trigger && '트리거: ' + a.Trigger, '사거리: ' + range];
    if (!p.nonatk) {
      var atk = a.Attack !== '-';
      v.attack_entry = atk && !isSure(a.Attack) ? 1 : 0;
      v.hit_entry = atk ? 1 : 0;
      v.attack_defense = atk && !isSure(a.Attack) ? a.Attack : 'AC';
      v.attack_modifier = a.Amod === '' ? '0' : a.Amod;
      v.no_damage_type = a.Damage ? 0 : 1;
      v.damage_roll_times = a.Damage ? a.Damage.charAt(0) : '1';
      v.damage_roll_dice = a.Damage ? a.Damage.slice(1) : 'W';
      v.damage_modifier = a.ADM === '' ? '0' : a.ADM;
      v.miss_entry = a.Miss ? 1 : 0;
      v.Ahit = /^fixb?$/.test(a.AHit) ? '0' : a.AHit;
      v.Dmod = '0';
      v.hit_description = a.Description;
      v.miss_description = a.Miss;
      tip.push(atk && (isSure(a.Attack) ? '확정 명중 (굴림 없음)' : '공격: vs ' + a.Attack));
    }
    tip.push(v.target_description && '대상: ' + v.target_description);
    if (!p.nonatk) tip.push(a.Damage && '피해 주사위: ' + a.Damage, a.Description && '명중시: ' + a.Description, a.Miss && '빗나감: ' + a.Miss);
    tip.push(a.Effect && '효과: ' + a.Effect, a.Special && '특수: ' + a.Special);
    var cmd = T()[p.nonatk ? 'nonatk' : 'attack'].replace(/"\+(\w+)\+"/g, function (m, k) {
      return v[k] == null ? '' : String(v[k]);
    });
    return {
      label: a.pname,
      group: pwGroup(p, act),
      color: p.group && a.usage === '#407040' ? 'silver' : use[3],
      font: p.group && a.usage === '#407040' ? 'black' : 'white',
      sort: use[2],
      command: cmd,
      tip: tip
        .filter(Boolean)
        .join('\n')
        .replace(/<br>/g, '\n')
        .replace(/&#(\d+);/g, function (m, c) {
          return String.fromCharCode(+c);
        })
    };
  }
  function skillMacro(s) {
    var c = T()
      .skill.replace(/\bDex\b/g, s.abil)
      .replace(/is_skill_trained = \d+/, 'is_skill_trained = ' + s.trained)
      .replace(/trained_bonus = \d+/, 'trained_bonus = ' + (s.trained ? 5 : 0))
      .replace(/is_applicable_armor_check_penalty = \d+/, 'is_applicable_armor_check_penalty = ' + s.acp)
      .replace(/misc_bonus = -?\d+/, 'misc_bonus = ' + s.misc)
      .replace(/&nbsp;[^<(]*\(\w+\)<\/b>/, '&nbsp;' + s.name + ' (' + s.abil + ')</b>');
    return {
      label: s.name + ' (' + (s.total >= 0 ? '+' : '') + s.total + ')',
      group: 'Skills',
      color: s.trained ? 'blue' : 'gray',
      font: 'white',
      sort: String(s.sort),
      command: c,
      tip: ''
    };
  }
  var want = { item: true, pas: true };
  try {
    Object.assign(want, JSON.parse(localStorage.getItem('d4e_mtwant') || '{}'));
  } catch (e) {}
  /* ----- 맞출 캠페인(토큰 꼴). old = 4th-2026-11-17 캠페인(매크로 글이 토큰에 통째로), new = 「Test : 망령 뉴 캠페인」(자료 pw4e + Lib:4E 한 줄 호출) ----- */
  var FMTS = [
    ['old', '4th-2026-11-17 캠페인 (기존)'],
    ['new', 'Test : 망령 뉴 캠페인']
  ];
  /* 12-11 망령 「몹 추출할 때 매크로가 망령 버전으로 안 나온다」: 고른 적이 없으면 새 캠페인 꼴로(예전에는 기존 꼴이 기본이었고, 고르는 칸이 PC 내보내기 창에만 있었다) */
  function fmt() {
    return localStorage.getItem('d4e_mtfmt') === 'old' ? 'old' : 'new';
  }
  function setFmt(v) {
    localStorage.setItem('d4e_mtfmt', v === 'old' ? 'old' : 'new');
  }
  /* 몬스터 · 조우 내보내기 단추 옆에 두는 고르기 칸 */
  function fmtSelect() {
    var opts = FMTS.map(function (f) {
      return '<option value="' + f[0] + '"' + (fmt() === f[0] ? ' selected' : '') + '>' + he(f[1]) + '</option>';
    });
    return (
      '<label class="mtfmt" title="내보내는 토큰의 매크로를 어느 캠페인에 맞출지 골라요. PC 내보내기와 같이 쓰는 설정이에요">맞출 캠페인 <select data-mtfmt>' +
      opts.join('') +
      '</select></label>'
    );
  }
  var USE_N = { '#407040': [0, '1', 'teal'], '#704040': [1, '2', 'red'], '#404040': [2, '3', 'gray25'] };
  function newTip(w) {
    var clean = function (x) {
      return String(x)
        .replace(/<br\s*\/?>/g, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&#(\d+);/g, function (m, c) {
          return String.fromCharCode(+c);
        })
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/[\[{]/g, '(')
        .replace(/[\]}]/g, ')');
    };
    var L = [
      '<b>' +
        clean([['상시', '조우', '일일'][w.u], w.act, w.rng, isSure(w.vs) ? '확정 명중' : w.vs ? 'vs ' + w.vs : ''].filter(Boolean).join(' / ')) +
        '</b>'
    ];
    [
      ['trg', '유발'],
      ['tgt', '대상'],
      ['hit', '명중'],
      ['miss', '빗나감'],
      ['eff', '효과'],
      ['spc', '특수']
    ].forEach(function (k) {
      if (w[k[0]]) L.push('<b>' + k[1] + '</b>: ' + clean(w[k[0]]));
    });
    return "<html><div style='width:340px'>" + L.join('<br>') + '</div></html>';
  }
  function newPower(p, i) {
    var a = p.args,
      u = USE_N[a.usage] || USE_N['#407040'],
      act = ACT[a.action] || ACT['-'],
      tgt = a.Target === '-' ? '' : a.Target || '',
      rng = a.range === '-' ? '' : a.range || '';
    var w = {
      n: a.pname,
      k: a.pkind || '',
      u: u[0],
      kw: a.keyword || '',
      act: act[1],
      rng: rng,
      trg: a.Trigger || '',
      tgt: tgt,
      eff: a.Effect || '',
      spc: a.Special || '',
      hit: a.Description || '',
      miss: a.Miss || '',
      vs: '',
      dm: 0,
      half: 0,
      dty: ''
    };
    if (a.wty) {
      w.wty = a.wty;
      if (a.wth) w.wth = 1;
    }
    if (!p.nonatk && a.Attack && a.Attack !== '-') {
      w.vs = a.Attack;
      w.am = parseInt(a.Amod, 10) || 0;
      w.ah = a.AHit || 'Hit';
      if (!tgt) w.tgt = '한 개체';
      var m = /^(\d+)(.*)$/.exec(a.Damage || '');
      if (m) {
        w.dt = +m[1];
        w.dd = m[2];
      }
      w.dm = parseInt(a.ADM, 10) || 0;
      if (/절반/.test(a.Miss || '')) w.half = 1;
      /* 한 파워로 여러 번 공격(2026-12-05, 트윈 스트라이크 「two attacks」 · 「공격 2회」): 맵툴 대상 창의 「공격 횟수」 기본값 */
      var rn = { two: 2, three: 3, four: 4, '두': 2, '세': 3, '네': 4 },
        rt = [a.Attack, tgt, a.Description, a.Effect].join(' '),
        rm =
          /\b(two|three|four|[2-4]) (?:separate |melee |ranged )?attacks\b/i.exec(rt) ||
          /공격\s*([2-4])\s*(?:회|번)|([2-4])\s*(?:회|번)\s*공격|(두|세|네)\s*번(?:의)?\s*공격/.exec(rt);
      if (rm) {
        var rv = rm[1] || rm[2] || rm[3];
        rv = rn[String(rv).toLowerCase()] || +rv;
        if (rv > 1) w.rep = rv;
      }
    }
    if (a.pfx) w.pfx = a.pfx;
    if (p.ar) w.ar = p.ar;
    if (p.off) w.off = 1;
    if (a.fx && a.fx.length) {
      w.fx = a.fx;
      if (
        a.fx.some(function (x) {
          return x.k === 'half';
        })
      )
        w.half = 1;
      if (
        !w.vs &&
        a.fx.some(function (x) {
          return x.to === 't';
        })
      )
        w.ft = 1;
    }
    var pas = !!p.group && u[0] === 0,
      tip = newTip(w);
    return {
      data: w,
      macro: {
        label: a.pname,
        group: pwGroup(p, act),
        color: pas ? 'silver' : u[2],
        font: pas ? 'black' : 'white',
        sort: u[1],
        command: '[macro("pw_use@Lib:4E"): ' + i + ']',
        tip: tip
      }
    };
  }
  /* 줄마다 파워 자리 · 단추를 적어 넣으므로 사본에 한다 — 같은 시트를 두 번 내보내면(글 복사 뒤 토큰 받기) 파워가 겹쳐 적히던 것(12-22) */
  function armaCopy(arma) {
    if (!arma) return arma;
    var list = arma.list.map(function (it) {
      return Object.assign({}, it);
    });
    return Object.assign({}, arma, { list: list });
  }
  function newPack(d) {
    d = Object.assign({}, d, { arma: armaCopy(d.arma) });
    var pw = [],
      macros = [];
    chosen(d)
      .concat(d.arma ? d.arma.bag.powers : [])
      .forEach(function (p, i) {
        var x = newPower(p, i);
        pw.push(x.data);
        if (!/^패시브/.test(x.macro.label) && !p.off) macros.push(x.macro);
        if (p.ar) armaPw(d.arma, p.ar, i, x.macro);
      });
    var sk = d.skills
      .slice()
      .sort(function (x, y) {
        return x.sort - y.sort;
      })
      .map(function (s) {
        var n = String(s.name).replace(/[",|#]/g, ' ');
        return [n, s.total, n + ' ' + (s.total >= 0 ? '+' : '') + s.total + (s.trained ? ' ●' : '')];
      });
    /* 12-21 망령 「해둬」: HP · 기능 · 상태 · 아르마 단추는 개별 창(sheet 의 「토큰|탭|solo」)을 연다 — 2026-12-21 뒤의 캠페인 파일(Lib:4E)과 짝 */
    [
      ['행동판', 'power', 'black', 'yellow', 'HP · 방어 · 파워를 한 창에서'],
      ['HP', 'hp|solo', 'red', 'white', 'HP · 자원 창 — 피해(속성 · 저항/취약 자동) · 회복 · 되돌리기'],
      ['기능', 'skill|solo', 'blue', 'white', '기능 · 능력 판정 창'],
      ['상태', 'fx|solo', 'maroon', 'white', '상태 · 효과 창 — 내성 · 걸린 효과'],
      ['패시브', 'passive', 'gray25', 'white', '패시브 모음'],
      [D4EArmaKind.name(), 'arma|solo', 'orange', 'black', D4EArmaKind.term('아르마 창 — 끼고 빼기 · 슬롯 · 부위 · 수치 · 단추가 같이 바뀌어요')],
      ['설정', 'cfg', 'gray', 'white', '수치 · 이름 · 연출 고치기']
    ]
      .filter(function (b) {
        return b[1] !== 'arma|solo' || d.arma;
      })
      .forEach(function (b) {
        macros.push({
          label: b[0],
          group: '0. 행동판',
          color: b[2],
          font: b[3],
          sort: '',
          command: '[h, macro("sheet@Lib:4E"): currentToken() + "|' + b[1] + '"]',
          tip: b[4]
        });
      });
    /* 12-22 망령 「PC들 쪽에도 매크로 넣어서 적용하기 쉽게」: 제작기 「시트 글 복사」 글을 이 토큰에 덮어쓰는 단추 (Lib:4E sheet_load) */
    macros.push({
      label: '시트 불러오기',
      group: '0. 행동판',
      color: 'white',
      font: 'black',
      sort: '',
      command: '[h, macro("sheet_load@Lib:4E"): currentToken()]',
      tip: D4EArmaKind.term(
        '제작기 「맵툴로 내보내기 → 시트 글 복사」 로 복사한 글을 붙여 넣으면 수치 · 파워 · 아르마 · 단추가 새 시트대로 바뀌어요 (HP · 쓴 파워는 그대로)'
      )
    });
    macros.push({
      label: '전투 현황판',
      group: '0. 행동판',
      color: 'black',
      font: 'yellow',
      sort: '',
      command: '[h, macro("panel@Lib:4E"): ""]',
      tip: '차례 · HP · 걸린 효과'
    });
    macros.push({
      label: '채팅 열기',
      group: '0. 채팅',
      color: 'yellow',
      font: 'black',
      sort: '',
      command: '[h, macro("input_coco@Lib:Coco"): ""]',
      tip: '코코챗 입력창'
    });
    macros.push({
      label: '컷인',
      group: '0. 채팅',
      color: 'red',
      font: 'white',
      sort: '',
      command: '[h, macro("coco_cutin@Lib:Coco"): currentToken()]',
      tip: '이 토큰의 컷인'
    });
    var props = Object.assign({}, d.props);
    props.pw4e = JSON.stringify(pw);
    props.pw_used = '[]';
    props.sk4e = JSON.stringify(sk);
    if (d.arma) Object.assign(props, armaProps(d.arma, props, pw));
    return { props: props, macros: macros };
  }
  /* 12-19 망령 「맵툴에서도 끼고 빼기」: 아르마 파워의 자리(pw4e 번호)와 단추 모양을 그 아르마 줄에 적어 둔다 — Lib:4E ar_do 가 끼면 단추를 만들고 빼면 지운다.
     패시브(이름이 「패시브」로 시작)는 단추 없이 행동판 패시브 탭에만 */
  function armaPw(arma, id, i, m) {
    var it = arma.list.filter(function (x) {
      return x.id === id;
    })[0];
    if (!it) return;
    (it.pw = it.pw || []).push(i);
    if (!/^패시브/.test(m.label)) (it.mk = it.mk || []).push({ i: i, l: m.label, g: m.group, c: m.color, f: m.font, s: m.sort, tip: m.tip });
  }
  /* 토큰 속성: ar4e(아르마 자료 — 줄마다 그 아르마의 상시 보정 pm · tr 도. pm4e/tr4e 에는 낀 것만, 가방 것은 끼면 ar_do 가 넣는다) · ar_hit/ar_dmg(내보낸 뒤 끼고 뺀 명중 · 피해 차이) · arma4e(오버레이 카드의 아르마 이름) */
  function armaProps(arma, props, pw) {
    var pm = JSON.parse(props.pm4e || '[]').concat(arma.bag.pm),
      tr = JSON.parse(props.tr4e || '[]').concat(arma.bag.tr);
    arma.list.forEach(function (it) {
      var mine = function (x) {
        return x.ar === it.id;
      };
      it.pm = pm.filter(mine);
      it.tr = tr.filter(mine);
      it.h = armaHash(it, pw);
    });
    return {
      ar4e: JSON.stringify({ v: 1, max: arma.max, x: arma.x, kl: arma.kl, list: arma.list }),
      ar_nm: JSON.stringify(D4EArmaKind.forms()),
      ar_hit: 0,
      ar_dmg: 0,
      arma4e: JSON.stringify(
        arma.list
          .filter(function (it) {
            return it.on;
          })
          .map(function (it) {
            return it.n;
          })
      )
    };
  }
  /* 아르마 한 줄의 지문: 끼었는지 · 고른 번호 · 파워 자리 번호를 뺀 내용 — 맵툴이 「바뀐 아르마」를 가려낸다(Lib:4E ar_take) */
  function armaHash(it, pw) {
    var skip = ['h', 'on', 'pi', 'pw', 'mk'],
      own = Object.keys(it)
        .filter(function (k) {
          return skip.indexOf(k) < 0;
        })
        .sort()
        .map(function (k) {
          return [k, it[k]];
        }),
      mine = (it.pw || []).map(function (i) {
        return Object.assign({}, pw[i], { off: 1 });
      });
    return md5(new TextEncoder().encode(JSON.stringify([own, mine]))).slice(0, 12);
  }
  function baseCmd(tok, label, cmd) {
    var re = new RegExp(
      '<command>((?:(?!</command>)[\\s\\S])*?)</command>(\\s*)<label>' + xe(label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</label>'
    );
    return tok.replace(re, function (m, c, sp) {
      return '<command>' + xe(cmd) + '</command>' + sp + '<label>' + xe(label) + '</label>';
    });
  }
  function chosen(d) {
    return d.powers.filter(function (p) {
      return p.src === 'power' || p.src === 'arma' || want[p.src];
    });
  }
  function allMacros(d) {
    return chosen(d).map(powerMacro).concat(d.skills.map(skillMacro));
  }

  /* ----- 토큰 그림: 초상이 있으면 PNG 로, 없으면 이름 첫 글자 동그라미 ----- */
  function tokenImage(d) {
    return new Promise(function (ok) {
      var cv = document.createElement('canvas'),
        done = function () {
          cv.toBlob(function (b) {
            b.arrayBuffer().then(function (ab) {
              ok({ bytes: new Uint8Array(ab), w: cv.width, h: cv.height });
            });
          }, 'image/png');
        };
      var blank = function () {
        cv.width = cv.height = 256;
        var x = cv.getContext('2d');
        x.fillStyle = '#5b7aa8';
        x.beginPath();
        x.arc(128, 128, 124, 0, 7);
        x.fill();
        x.fillStyle = '#fff';
        x.font = 'bold 130px sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText((d.name || '?').charAt(0), 128, 138);
        done();
      };
      var src = d.tok || d.port;
      if (!src) return blank();
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 512 / Math.max(im.width, im.height));
        cv.width = Math.max(1, Math.round(im.width * k));
        cv.height = Math.max(1, Math.round(im.height * k));
        var x = cv.getContext('2d');
        if (d.tok) {
          var side = Math.max(cv.width, cv.height),
            w = cv.width,
            h = cv.height,
            t = document.createElement('canvas');
          t.width = w;
          t.height = h;
          var tx = t.getContext('2d');
          tx.drawImage(im, 0, 0, w, h);
          var opaque = false;
          try {
            opaque = w === h && tx.getImageData(0, 0, 1, 1).data[3] === 255 && tx.getImageData(w - 1, h - 1, 1, 1).data[3] === 255;
          } catch (e) {}
          cv.width = cv.height = side;
          x = cv.getContext('2d');
          if (opaque) {
            x.beginPath();
            x.arc(side / 2, side / 2, side / 2, 0, 7);
            x.clip();
          }
          x.drawImage(t, (side - w) / 2, (side - h) / 2);
        } else x.drawImage(im, 0, 0, cv.width, cv.height);
        done();
      };
      im.onerror = blank;
      im.src = src;
    });
  }
  function loadZip() {
    return window.JSZip
      ? Promise.resolve()
      : new Promise(function (ok, no) {
          var s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
          s.onload = ok;
          s.onerror = function () {
            no(new Error('압축 도구를 불러오지 못했어요'));
          };
          document.head.appendChild(s);
        });
  }

  function tokenXml(d, img, hash, extra) {
    var isNew = fmt() === 'new',
      pack = isNew ? newPack(d) : null;
    if (isNew) d = Object.assign({}, d, { props: pack.props });
    var t = T(),
      props =
        '<propertyMapCI>\n<store>\n' +
        Object.keys(d.props)
          .map(function (k) {
            return (
              '<entry>\n<string>' +
              xe(k.toLowerCase()) +
              '</string>\n<net.rptools.CaseInsensitiveHashMap_-KeyValue>\n<key>' +
              xe(k) +
              '</key>\n<value class="string">' +
              xe(d.props[k]) +
              '</value>\n</net.rptools.CaseInsensitiveHashMap_-KeyValue>\n</entry>'
            );
          })
          .join('\n') +
        '\n</store>\n</propertyMapCI>';
    var idx = t.nextIndex,
      macros = (isNew ? pack.macros : allMacros(d))
        .map(function (m) {
          var i = idx++;
          return t.entry
            .replace(/@@INDEX@@/g, i)
            .replace('@@UUID@@', uuid())
            .replace('@@COLOR@@', m.color)
            .replace('@@FONT@@', m.font)
            .replace('@@SORT@@', xe(m.sort))
            .replace('@@GROUP@@', function () {
              return xe(m.group);
            })
            .replace('@@LABEL@@', function () {
              return xe(m.label);
            })
            .replace('@@TIP@@', function () {
              return xe(m.tip);
            })
            .replace('@@COMMAND@@', function () {
              return xe(m.command);
            });
        })
        .join('\n');
    var base = t.token;
    if (isNew) {
      base = base.replace(
        /<entry>\s*<int>\d+<\/int>\s*<net\.rptools\.maptool\.model\.MacroButtonProperties>[\s\S]*?<\/net\.rptools\.maptool\.model\.MacroButtonProperties>\s*<\/entry>\s*/g,
        function (m) {
          var g = /<group>([^<]*)<\/group>/.exec(m);
          return g && (g[1] === '0. 상태' || g[1] === '0. 자원' || g[1] === 'zzz. PC 제작') ? '' : m;
        }
      );
      base = baseCmd(base, '재기의 바람', '[macro("second_wind@Lib:4E"): ""]');
      base = baseCmd(base, '턴 종료', '[h, macro("turn_end@Lib:4E"): ""]');
      base = baseCmd(base, '행동점 사용', '[h, macro("st_do@Lib:4E"): json.set("{}", "op", "ap")]');
      base = baseCmd(base, '일일 아이템 파워 사용', '[h, macro("st_do@Lib:4E"): json.set("{}", "op", "dip")]');
    }
    return (
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      base
        .replace('@@ID@@', guid())
        .replace('@@EXP@@', guid())
        .replace('@@IMG@@', hash)
        .replace(
          '</imageAssetMap>',
          (extra && extra.cut
            ? '<entry>\n<string>cut</string>\n<net.rptools.lib.MD5Key>\n<id>' + extra.cut + '</id>\n</net.rptools.lib.MD5Key>\n</entry>\n'
            : '') +
            '</imageAssetMap>' +
            (extra && extra.face ? '\n<portraitImage>\n<id>' + extra.face + '</id>\n</portraitImage>' : '') +
            (extra && extra.stand ? '\n<charsheetImage>\n<id>' + extra.stand + '</id>\n</charsheetImage>' : '')
        )
        .replace('@@NAME@@', function () {
          return xe(d.name);
        })
        .replace(
          /<width>\d+<\/width>\s*<height>\d+<\/height>\s*<isoWidth>\d+<\/isoWidth>\s*<isoHeight>\d+<\/isoHeight>/,
          '<width>' + img.w + '</width>\n<height>' + img.h + '</height>\n<isoWidth>' + img.w + '</isoWidth>\n<isoHeight>' + img.h + '</isoHeight>'
        )
        .replace('@@PROPS@@', function () {
          return props;
        })
        .replace('@@MACROS@@', function () {
          return macros + '\n';
        })
    );
  }
  /* 12-14 감우(전체 검토): 맵툴 1.18 은 토큰의 그림 자리가 토큰 · 초상 · 스탠딩(charsheet) 셋뿐이라, 컷신 그림은 rptok 을 끌어넣을 때 읽히지 않고(loadToken 이 그 셋만 읽음) 캠페인 파일에도 안 담긴다(imageAssetMap 의 cut 항목은 버려짐).
   * 그래서 컷신 그림을 든 GM 층 토큰 「컷인 보관 · 이름」 을 따로 만든다 — 조우 맵에는 저절로 넣고, PC 토큰 내보내기에는 단추로 받는다. Lib:4E cut_keep 과 같은 이름 규칙 */
  function keeperName(name) {
    return '컷인 보관 · ' + name;
  }
  /* k = { name: 토큰 이름, hash: 토큰 그림, face · stand: 초상 · 스탠딩 자리에 실을 그림(없어도 됨), note: 메모 } */
  function keeperXml(k, img, o) {
    var t = T(),
      base = t.token.replace(
        /<entry>\s*<int>\d+<\/int>\s*<net\.rptools\.maptool\.model\.MacroButtonProperties>[\s\S]*?<\/net\.rptools\.maptool\.model\.MacroButtonProperties>\s*<\/entry>\s*/g,
        ''
      );
    return (
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      base
        .replace('@@ID@@', guid())
        .replace('@@EXP@@', guid())
        .replace('@@IMG@@', k.hash)
        .replace(
          '</imageAssetMap>',
          '</imageAssetMap>' +
            (k.face ? '\n<portraitImage>\n<id>' + k.face + '</id>\n</portraitImage>' : '') +
            (k.stand ? '\n<charsheetImage>\n<id>' + k.stand + '</id>\n</charsheetImage>' : '')
        )
        .replace('@@NAME@@', function () {
          return xe(k.name);
        })
        .replace(
          /<width>\d+<\/width>\s*<height>\d+<\/height>\s*<isoWidth>\d+<\/isoWidth>\s*<isoHeight>\d+<\/isoHeight>/,
          '<width>' + img.w + '</width>\n<height>' + img.h + '</height>\n<isoWidth>' + img.w + '</isoWidth>\n<isoHeight>' + img.h + '</isoHeight>'
        )
        .replace('<tokenType>PC</tokenType>', '<tokenType>NPC</tokenType>')
        .replace('<layer>TOKEN</layer>', '<layer>GM</layer>')
        .replace('<hasSight>true</hasSight>', '<hasSight>false</hasSight>')
        .replace('<notes></notes>', '<notes>' + xe(k.note) + '</notes>')
        .replace('@@PROPS@@', '<propertyMapCI>\n<store/>\n</propertyMapCI>')
        .replace('@@MACROS@@', '')
        .replace(/<x>-?\d+<\/x>(\s*)<y>-?\d+<\/y>(\s*)<z>-?\d+<\/z>(\s*)<lastX>-?\d+<\/lastX>(\s*)<lastY>-?\d+<\/lastY>/, function (m, a, b, c2, d2) {
          return o
            ? '<x>' +
                o.x +
                '</x>' +
                a +
                '<y>' +
                o.y +
                '</y>' +
                b +
                '<z>' +
                o.z +
                '</z>' +
                c2 +
                '<lastX>' +
                o.x +
                '</lastX>' +
                d2 +
                '<lastY>' +
                o.y +
                '</lastY>'
            : m;
        })
    );
  }
  /* 컷신이 토큰 · 초상 · 스탠딩과 다른 그림일 때만 보관 토큰이 필요하다 */
  function needKeeper(extra, hash) {
    return !!(extra.cut && extra.cut !== hash && extra.cut !== extra.face && extra.cut !== extra.stand);
  }
  function keeperPart(d, extra, bytes, o) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        var w = im.width || 512,
          h = im.height || 512,
          xml = keeperXml(
            {
              name: keeperName(d.name),
              hash: extra.cut,
              note:
                '「' +
                d.name +
                '」 의 컷신 그림을 캠페인 파일에 같이 저장하려고 둔 토큰이에요(제작기가 만듦). 지워도 되지만, 그러면 GM 컴퓨터를 바꿀 때 컷신이 사라질 수 있어요.'
            },
            { w: w, h: h },
            o
          ).replace(/^<\?xml[^>]*\?>\s*/, '');
        ok({
          id: (/<baGUID>([^<]+)<\/baGUID>/.exec(xml) || [])[1],
          name: keeperName(d.name),
          xml: xml,
          assets: [{ hash: extra.cut, bytes: bytes, name: d.name + ' cut' }]
        });
      };
      im.onerror = function () {
        ok(null);
      };
      im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    });
  }
  /* 12-23 망령 「폼 설정을 꼭 맵에 끌어다 놔야 해? 시트에서 넣어두고 첨부 못 시켜?」: 시트의 폼 그림(d.forms)을 토큰에 실어 보낸다.
   * PC 토큰에는 속성 forms4e(이름 · 그림 주소 · 조건)만 적고, 그림은 컷신처럼 보관 토큰 「폼 보관 · 이름」 의 토큰 · 초상 · 스탠딩 세 자리에 싣는다.
   * Lib:4E form_list 가 그 토큰이 맵에 있을 때 그림을 캠페인 표 「코코챗 표정」 으로 옮겨 담는다 */
  function formKeeperName(name) {
    return '폼 보관 · ' + name;
  }
  async function formAssets(d) {
    var out = [];
    for (var i = 0; i < (d.forms || []).length; i++) {
      var by = await pngOf(d.forms[i].img);
      if (by) out.push({ n: d.forms[i].n, w: d.forms[i].w, hash: md5(by), bytes: by, name: d.name + ' ' + d.forms[i].n });
    }
    return out;
  }
  /* 폼이 있으면 d.props 에 forms4e 를 적은 새 d 를, 없으면 d 그대로 */
  function withFormProp(d, tokHash, fa) {
    if (!fa.length) return d;
    var list = [{ n: d.formBase || '기본', img: 'asset://' + tokHash, base: 1 }].concat(
      fa.map(function (f) {
        return { n: f.n, img: 'asset://' + f.hash, w: f.w || '' };
      })
    );
    return Object.assign({}, d, { props: Object.assign({}, d.props, { forms4e: JSON.stringify(list) }) });
  }
  function imageSize(bytes) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        ok({ w: im.width || 512, h: im.height || 512 });
      };
      im.onerror = function () {
        ok({ w: 512, h: 512 });
      };
      im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    });
  }
  async function formKeeperPart(d, fa, o) {
    if (!fa.length) return null;
    var xml = keeperXml(
      {
        name: formKeeperName(d.name),
        hash: fa[0].hash,
        face: fa[1] && fa[1].hash,
        stand: fa[2] && fa[2].hash,
        note:
          '「' +
          d.name +
          '」 의 폼 그림을 맵툴로 나르는 토큰이에요(제작기가 만듦). 맵에서 「폼 바꾸기」 나 「폼 설정」 을 한 번 누르면 그림이 캠페인에 담기고, 그 뒤에는 지워도 돼요.'
      },
      await imageSize(fa[0].bytes),
      o
    ).replace(/^<\?xml[^>]*\?>\s*/, '');
    return { id: (/<baGUID>([^<]+)<\/baGUID>/.exec(xml) || [])[1], name: formKeeperName(d.name), xml: xml, assets: fa };
  }
  /* 12-30 망령 「(소환물) 이미지도 넣을 수 있겠지」: 불러내는 것의 그림(sums = { 이름: 그림 }). 부르는 토큰에는 속성 sum_pics(이름 → 그림 주소)만 적고,
   * 그림은 보관 토큰 「소환 그림 · 이름」 의 토큰 · 초상 · 스탠딩 세 자리에 셋씩 싣는다. 짝은 Lib:4E sum_make. PC · 몬스터가 같이 쓴다 */
  async function sumAssets(sums) {
    var out = [],
      names = Object.keys(sums || {});
    for (var i = 0; i < names.length; i++) {
      var by = await pngOf(sums[names[i]]);
      if (by) out.push({ n: names[i], hash: md5(by), bytes: by, name: names[i] });
    }
    return out;
  }
  function sumPics(sa) {
    var map = {};
    sa.forEach(function (a) {
      map[a.n] = 'asset://' + a.hash;
    });
    return JSON.stringify(map);
  }
  function withSumProp(d, sa) {
    return sa.length ? Object.assign({}, d, { props: Object.assign({}, d.props, { sum_pics: sumPics(sa) }) }) : d;
  }
  async function sumKeeperParts(owner, sa, o) {
    var out = [];
    for (var i = 0; i < sa.length; i += 3) {
      var set = sa.slice(i, i + 3),
        name = '소환 그림 · ' + owner + (i ? ' ' + (i / 3 + 1) : ''),
        k = { name: name, hash: set[0].hash, face: set[1] && set[1].hash, stand: set[2] && set[2].hash };
      k.note =
        '「' +
        owner +
        '」 가 불러내는 것들의 그림을 캠페인에 담아 두는 토큰이에요(제작기가 만듦). 지우면 부를 때 그림이 안 보일 수 있으니 맵에 두세요.';
      var xml = keeperXml(k, await imageSize(set[0].bytes), o && { x: o.x, y: o.y, z: o.z + i }).replace(/^<\?xml[^>]*\?>\s*/, '');
      out.push({ id: (/<baGUID>([^<]+)<\/baGUID>/.exec(xml) || [])[1], name: name, xml: xml, assets: set });
    }
    return out;
  }
  /* 소환 그림 토큰(.rptok) 받기. 그림이 없으면 빈 목록 */
  async function saveSumKeepers(owner, sums) {
    await loadZip();
    var parts = await sumKeeperParts(owner, await sumAssets(sums), null);
    for (var i = 0; i < parts.length; i++) downloadBlob(await keeperZip(parts[i]), parts[i].name + '.rptok');
    return parts.map(function (p) {
      return p.name;
    });
  }
  /* 보관 토큰 하나(그림 셋까지) → 토큰 파일 */
  function keeperZip(part) {
    var zip = new window.JSZip(),
      first = part.assets[0];
    rptokZip(zip, '<?xml version="1.0" encoding="UTF-8"?>\n' + part.xml, first.hash, first.bytes, part.name);
    part.assets.slice(1).forEach(function (f) {
      zip.file('assets/' + f.hash, assetMeta(f.hash, f.name));
      zip.file('assets/' + f.hash + '.png', f.bytes);
    });
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  }
  /* 조우 맵 파일에 넣을 PC 토큰 한 장: { id, name, xml, assets:[{hash,bytes,name}], keeper } */
  async function pcPart(d, o) {
    await loadZip();
    var img = await tokenImage(d),
      hash = md5(img.bytes),
      assets = [{ hash: hash, bytes: img.bytes, name: d.name }],
      extra = {},
      kinds = ['face', 'stand', 'cut'];
    for (var ki = 0; ki < kinds.length; ki++) {
      var by = await pngOf(d[kinds[ki]] || (kinds[ki] === 'stand' ? d.tok : ''));
      if (!by) continue;
      var h2 = md5(by);
      extra[kinds[ki]] = h2;
      assets.push({ hash: h2, bytes: by, name: d.name + ' ' + kinds[ki] });
    }
    if (extra.cut) {
      d.props = Object.assign({}, d.props);
      d.props.cut_img = 'asset://' + extra.cut;
    }
    var fa = await formAssets(d);
    var sa = await sumAssets(d.sums);
    d = withSumProp(withFormProp(d, hash, fa), sa);
    assets = assets.concat(fa);
    var xml = tokenXml(d, img, hash, extra).replace(/^<\?xml[^>]*\?>\s*/, ''),
      id = (/<baGUID>([^<]+)<\/baGUID>/.exec(xml) || [])[1];
    xml = xml.replace(
      /<x>-?\d+<\/x>(\s*)<y>-?\d+<\/y>(\s*)<z>-?\d+<\/z>(\s*)<lastX>-?\d+<\/lastX>(\s*)<lastY>-?\d+<\/lastY>/,
      '<x>' + o.x + '</x>$1<y>' + o.y + '</y>$2<z>' + o.z + '</z>$3<lastX>' + o.x + '</lastX>$4<lastY>' + o.y + '</lastY>'
    );
    var keeper = null;
    if (needKeeper(extra, hash)) {
      var cb = assets.filter(function (a) {
        return a.hash === extra.cut;
      })[0];
      keeper = await keeperPart(d, extra, cb.bytes, { x: o.x, y: o.y, z: o.z + 1000 });
    }
    var formKeeper = await formKeeperPart(d, fa, { x: o.x, y: o.y, z: o.z + 1001 });
    return {
      id: id,
      name: d.name,
      xml: xml,
      assets: assets,
      keeper: keeper,
      formKeeper: formKeeper,
      sumKeepers: await sumKeeperParts(d.name, sa, { x: o.x, y: o.y, z: o.z + 1002 })
    };
  }
  function assetMeta(hash, name) {
    return (
      '<net.rptools.maptool.model.Asset>\n  <id>\n    <id>' +
      hash +
      '</id>\n  </id>\n  <name>' +
      xe(name) +
      '</name>\n  <extension>png</extension>\n  <type>IMAGE</type>\n</net.rptools.maptool.model.Asset>'
    );
  }
  function rptokZip(zip, xml, mainHash, mainBytes, name) {
    zip.file('content.xml', xml);
    zip.file('properties.xml', '<map>\n  <entry>\n    <string>version</string>\n    <string>' + T().version + '</string>\n  </entry>\n</map>');
    zip.file('assets/' + mainHash, assetMeta(mainHash, name));
    zip.file('assets/' + mainHash + '.png', mainBytes);
    zip.file('thumbnail', mainBytes);
    zip.file('thumbnail_large', mainBytes);
  }
  function downloadBlob(blob, fileName) {
    D4EUtil.download(blob, D4EUtil.safeName(fileName));
  }
  /* 컷신 보관 토큰(.rptok) — 컷신이 다른 그림일 때만. 없으면 null */
  async function saveKeeper() {
    var d = A().mtData();
    await loadZip();
    var img = await tokenImage(d),
      hash = md5(img.bytes),
      extra = {},
      kinds = ['face', 'stand', 'cut'],
      cutBytes = null;
    for (var ki = 0; ki < kinds.length; ki++) {
      var by = await pngOf(d[kinds[ki]] || (kinds[ki] === 'stand' ? d.tok : ''));
      if (!by) continue;
      extra[kinds[ki]] = md5(by);
      if (kinds[ki] === 'cut') cutBytes = by;
    }
    if (!needKeeper(extra, hash)) return null;
    var part = await keeperPart(d, extra, cutBytes, null);
    if (!part) return null;
    var zip = new window.JSZip();
    rptokZip(zip, '<?xml version="1.0" encoding="UTF-8"?>\n' + part.xml, extra.cut, cutBytes, part.name);
    downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), part.name + '.rptok');
    return part.name;
  }
  /* 폼 보관 토큰(.rptok) — 시트에 폼 그림이 있을 때만. 없으면 null */
  async function saveFormKeeper() {
    var d = A().mtData();
    await loadZip();
    var fa = await formAssets(d),
      part = await formKeeperPart(d, fa, null);
    if (!part) return null;
    downloadBlob(await keeperZip(part), part.name + '.rptok');
    return part.name;
  }
  async function saveToken() {
    var d = A().mtData();
    await loadZip();
    var img = await tokenImage(d),
      hash = md5(img.bytes),
      zip = new window.JSZip();
    var extra = {},
      kinds = ['face', 'stand', 'cut'];
    for (var ki = 0; ki < kinds.length; ki++) {
      var by = await pngOf(d[kinds[ki]] || (kinds[ki] === 'stand' ? d.tok : ''));
      /* 스탠딩이 비면 토큰 그림(2026-11-24) */ if (!by) continue;
      var h2 = md5(by);
      extra[kinds[ki]] = h2;
      zip.file('assets/' + h2, assetMeta(h2, d.name + ' ' + kinds[ki]));
      zip.file('assets/' + h2 + '.png', by);
    }
    if (extra.cut) {
      d.props = Object.assign({}, d.props);
      d.props.cut_img = 'asset://' + extra.cut;
    }
    d = withSumProp(withFormProp(d, hash, await formAssets(d)), await sumAssets(d.sums));
    zip.file('content.xml', tokenXml(d, img, hash, extra));
    zip.file('properties.xml', '<map>\n  <entry>\n    <string>version</string>\n    <string>' + T().version + '</string>\n  </entry>\n</map>');
    zip.file('assets/' + hash, assetMeta(hash, d.name));
    zip.file('assets/' + hash + '.png', img.bytes);
    zip.file('thumbnail', img.bytes);
    zip.file('thumbnail_large', img.bytes);
    downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), (d.name || 'token') + '.rptok');
    return d;
  }
  /* 12-22 망령 「시트 불러오기를 캠페인 파일에도 · PC 토큰에도」 「UI와 구조 기능을 개선」: 새 캠페인 꼴의 붙여 넣기 글.
     시트마다 토큰 속성과 단추 목록(newPack)을 통째로 담고, 여러 장이면 팀 전원이 한 번에 바뀐다. base64(UTF-8).
     Lib:4E sheet_load 가 풀어 토큰에 덮어쓴다(그림은 안 실림 — 그림을 바꿨으면 토큰 파일로) */
  function newPasteText(ds) {
    var list = ds.map(function (d) {
      var pack = newPack(d);
      return { name: d.name, props: pack.props, macros: pack.macros };
    });
    return packText({ v: 2, list: list });
  }
  function packText(o) {
    var bytes = new TextEncoder().encode(JSON.stringify(o)),
      bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  /* 팀에 올라온 시트 전부의 글. mtDataOf 가 룰 데이터를 시트의 세팅으로 바꿔 가며 읽으므로 한 장씩 차례로 */
  async function teamData(team) {
    var pcs = await A().teamPcs(team),
      ds = [];
    for (var i = 0; i < pcs.length; i++) ds.push(await A().mtDataOf(pcs[i].id));
    return ds;
  }
  function nameOf(d) {
    return d.name;
  }
  async function teamPasteText(team) {
    var ds = await teamData(team);
    return { text: newPasteText(ds), names: ds.map(nameOf) };
  }
  /* 12-22 망령 「그걸 맵툴에 반영하는 것도」: 아르마만 — {v: 3, list: [{name, arma 아르마 줄들, pw 그 파워들, kl 분류의 차례와 색}]}. 줄의 pw · mk 번호는 이 pw 안의 자리라 Lib:4E ar_take 가 토큰의 번호로 다시 매긴다 */
  async function armaPasteText(team) {
    var ds = await teamData(team),
      list = ds.map(armaOnly);
    return {
      text: packText({ v: 3, list: list }),
      names: ds.map(nameOf),
      count: Math.max.apply(
        null,
        [0].concat(
          list.map(function (x) {
            return x.arma.length;
          })
        )
      )
    };
  }
  function armaOnly(d) {
    if (!d.arma) return { name: d.name, arma: [], pw: [] };
    var props = newPack(d).props,
      all = JSON.parse(props.pw4e),
      pw = [],
      arma = JSON.parse(props.ar4e).list.map(function (it) {
        var at = {};
        it.pw = (it.pw || []).map(function (i) {
          at[i] = pw.push(Object.assign({}, all[i], { off: 1 })) - 1;
          return at[i];
        });
        it.mk = (it.mk || []).map(function (m) {
          return Object.assign({}, m, { i: at[m.i] });
        });
        it.on = 0;
        return it;
      });
    return { name: d.name, arma: arma, pw: pw, kl: d.arma.kl, arn: JSON.parse(props.ar_nm) };
  }
  /* 붙여 넣기용 글: 맵툴의 decode() 로 풀 수 있게 주소 인코딩 (예전 꼴) */
  function pasteText() {
    var d = A().mtData();
    if (fmt() === 'new') return newPasteText([d]);
    return encodeURIComponent(
      JSON.stringify({
        v: 1,
        name: d.name,
        props: d.props,
        powers: chosen(d)
          .filter(function (p) {
            return !p.group;
          })
          .map(function (p) {
            return { nonatk: p.nonatk, args: p.args };
          }),
        macros: d.skills.map(skillMacro).concat(
          chosen(d)
            .filter(function (p) {
              return p.group;
            })
            .map(powerMacro)
            .map(function (m) {
              return { label: m.label, group: m.group, color: m.color, font: m.font, sort: m.sort, command: m.command };
            })
        )
      })
    );
  }

  /* 캠페인에 한 번 넣어 두는 매크로 (캠페인 매크로나 GM 매크로로) */
  var LOADER = [
    '[h: assert(listCount(getSelected()) == 1, "토큰을 하나만 고르고 눌러 주세요.", 0)]',
    '[h: switchToken(getSelected())]',
    '[h: ok = input("d4e||제작기에서 복사한 글|TEXT|WIDTH=50")]',
    '[h: abort(ok)]',
    '[h: d = decode(d4e)]',
    '[h: props = json.get(d, "props")]',
    '[h, foreach(k, json.fields(props)): setProperty(k, json.get(props, k))]',
    '[h: made = 0]',
    '[h, foreach(p, json.get(d, "powers")), code: {',
    '  [h: a = json.get(p, "args")]',
    '  [h, foreach(i, getMacroIndexes(json.get(a, "pname"))): removeMacro(i)]',
    '  [h, if(json.get(p, "nonatk") == 1), code: { [h, macro("set_nonatk_ability@Lib:Initiative"): a] }; { [h, macro("set_ability@Lib:Initiative"): a] }]',
    '  [h: made = made + 1]',
    '}]',
    '[h, foreach(m, json.get(d, "macros")), code: {',
    '  [h: lab = json.get(m, "label")]',
    '  [h: cut = indexOf(lab, " (")]',
    '  [h, if(cut < 0): nm = lab; nm = substring(lab, 0, cut)]',
    '  [h, foreach(i, getMacros()), if(i == lab || startsWith(i, nm + " (")): removeMacro(listGet(getMacroIndexes(i), 0))]',
    '  [h: mp = "autoexec=true;"]',
    '  [h: mp = setStrProp(mp, "group", json.get(m, "group"))]',
    '  [h: mp = setStrProp(mp, "color", json.get(m, "color"))]',
    '  [h: mp = setStrProp(mp, "fontColor", json.get(m, "font"))]',
    '  [h: mp = setStrProp(mp, "sortBy", json.get(m, "sort"))]',
    '  [h: createMacro(lab, json.get(m, "command"), mp)]',
    '}]',
    '<b>[r: getName()]</b> — 시트를 불러왔어요. 능력 [r: made]개.'
  ].join('\n');

  function drawImgs() {
    var el = document.getElementById('mtImgs');
    if (!el || !window.D4EImg) return;
    el.innerHTML = [
      ['face', '초상'],
      ['stand', '스탠딩'],
      ['cut', '컷신']
    ]
      .map(function (k) {
        var v = window.D4EImg.get(k[0]);
        return (
          '<span style="display:inline-flex;align-items:center;gap:8px;margin:4px 14px 4px 0">' +
          (v
            ? '<img src="' +
              v +
              '" alt="" style="width:54px;height:54px;object-fit:contain;border:1px solid #8884;border-radius:8px;background:#8882">'
            : '<span style="display:inline-block;width:54px;height:54px;line-height:54px;text-align:center;border:1px dashed #8886;border-radius:8px;font-size:11px;opacity:.7">없음</span>') +
          '<span><b>' +
          k[1] +
          '</b><br><button type="button" data-mtimg="' +
          k[0] +
          '">' +
          (v ? '바꾸기' : '고르기') +
          '</button>' +
          (v ? ' <button type="button" data-mtimgdel="' + k[0] + '">지우기</button>' : '') +
          '</span></span>'
        );
      })
      .join('');
    el.onclick = function (ev) {
      var b = ev.target.closest('[data-mtimg]'),
        x = ev.target.closest('[data-mtimgdel]');
      if (x) {
        window.D4EImg.del(x.getAttribute('data-mtimgdel'), drawImgs);
        return;
      }
      if (b) {
        var f = document.createElement('input');
        f.type = 'file';
        f.accept = 'image/*';
        f.onchange = function () {
          window.D4EImg.set(b.getAttribute('data-mtimg'), f.files[0], drawImgs);
        };
        f.click();
      }
    };
  }
  function pngOf(src) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        c.getContext('2d').drawImage(im, 0, 0);
        c.toBlob(function (b) {
          b.arrayBuffer().then(function (ab) {
            ok(new Uint8Array(ab));
          });
        }, 'image/png');
      };
      im.onerror = function () {
        ok(null);
      };
      im.src = src;
    });
  }
  /* 내보내기 창의 아르마 한 줄: 낀 것 · 가방 수와 맵툴에서 끼고 빼는 곳 */
  function armaNote(d) {
    if (!d.arma) return '';
    var on = d.arma.list.filter(function (it) {
      return it.on;
    }).length;
    return (
      D4EArmaKind.term('<p class="hint">아르마: 낀 것 ') +
      on +
      ' · 가방 ' +
      (d.arma.list.length - on) +
      (fmt() === 'new'
        ? D4EArmaKind.term(' — 토큰에 같이 실려요. 맵툴 행동판의 「아르마」 탭에서 끼고 빼면 수치 · 단추가 같이 바뀌어요.')
        : ' — 예전 꼴에는 낀 것의 단추만 들어가요(맵툴에서 끼고 빼기는 새 캠페인 꼴).') +
      '</p>'
    );
  }
  function open() {
    if (!A() || !A().hasChar()) {
      alert('먼저 데이터를 불러오고 캐릭터를 골라 주세요.');
      return;
    }
    var d = A().mtData(),
      box = document.getElementById('mtBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'mtBox';
      box.className = 'mtbox';
      document.body.appendChild(box);
    }
    var atk = d.powers.filter(function (p) {
        return !p.nonatk;
      }).length,
      cnt = function (k) {
        return d.powers.filter(function (p) {
          return p.src === k;
        }).length;
      },
      nItem = cnt('item'),
      nPas = cnt('pas');
    box.innerHTML =
      '<div class="mtin"><button class="mtx" data-mt="close" title="닫기">×</button><h3>맵툴로 내보내기</h3>' +
      '<p class="hint">' +
      he(d.name) +
      ' · 파워 ' +
      cnt('power') +
      '개(공격 ' +
      atk +
      ') · 기술 ' +
      d.skills.length +
      '개 · ' +
      (fmt() === 'new' ? 'Lib:4E 새 캠페인 꼴' : '맵툴 ' + he(T().version) + ' 기준') +
      '. 글은 내 번역 → 용어 자동 번역 → 원문 순으로 들어가요.</p>' +
      '<div class="mtwant"><b>맞출 캠페인</b><select data-mtfmt>' +
      FMTS.map(function (f) {
        return '<option value="' + f[0] + '"' + (fmt() === f[0] ? ' selected' : '') + '>' + he(f[1]) + '</option>';
      }).join('') +
      '</select><span class="hint">' +
      (fmt() === 'new'
        ? '토큰에는 자료와 한 줄 호출만 들어가요. Lib:4E 가 있는 새 캠페인에서만 돌아요. 몬스터 · 조우 내보내기도 이 선택을 따라요.'
        : '매크로 글이 토큰에 통째로 들어가는 예전 꼴이에요. 몬스터 · 조우 내보내기도 이 선택을 따라요.') +
      '</span></div>' +
      armaNote(d) +
      '<div class="mtwant"><b>버튼으로 더 넣을 것</b>' +
      [
        ['item', '장비 파워', nItem],
        ['pas', '패시브 묶음 (재주 · 특성 · 장비 속성 · 홈브류 …)', nPas]
      ]
        .map(function (w) {
          return (
            '<label><input type="checkbox" data-mtw="' +
            w[0] +
            '"' +
            (want[w[0]] ? ' checked' : '') +
            '> ' +
            w[1] +
            ' <span class="hint">' +
            w[2] +
            '개</span></label>'
          );
        })
        .join('') +
      '<span class="hint">패시브 묶음은 시트의 「패시브 효과」에서 편집해요. 클래스 · 종족 특성이 주는 파워는 파워에 이미 들어 있어요</span></div>' +
      '<p class="hint">초상(토큰 그림) · 스탠딩 · 컷신은 「고르기」 의 「초상 · 스탠딩 · 컷신」 탭에서 넣어요. 넣어 두면 토큰 파일에 같이 들어가요.</p>' +
      '<div class="mtrow"><div><b>가) 토큰 파일</b><p class="hint">.rptok 을 받아 맵 위로 끌어다 놓으면 돼요. ' +
      (fmt() === 'new' ? '파워 자료(pw4e)와 Lib:4E 를 부르는 단추가 들어 있어요.' : '「PC 기본」 토큰의 매크로가 그대로 들어 있어요.') +
      '</p><button data-mt="tok">토큰 파일 받기</button>' +
      ((d.forms || []).length
        ? ' <button data-mt="formkeeper" class="ghost" title="폼 그림은 토큰 파일에 같이 못 실어요. 이 토큰을 PC 토큰과 같은 맵에 놓고 「폼 바꾸기」 를 한 번 누르면 그림이 캠페인에 담겨요">폼 보관 토큰 받기</button>'
        : '') +
      (Object.keys(d.sums || {}).length
        ? ' <button data-mt="sumkeeper" class="ghost" title="소환물 그림은 토큰 파일에 같이 못 실어요. 이 토큰을 소환을 쓸 맵에 놓아두면 부를 때 그 그림으로 나와요">소환 그림 토큰 받기</button>'
        : '') +
      (d.cut
        ? ' <button data-mt="keeper" class="ghost" title="맵툴 1.18 은 컷신 그림을 토큰 파일에서 읽지 않아요. 이 토큰을 GM 층(아무 맵)에 한 번 놓아 두면 캠페인 파일에 같이 저장돼요">컷신 보관 토큰 받기</button>'
        : '') +
      '</div>' +
      '<div><b>나) 있는 토큰에 덮어쓰기</b><p class="hint">' +
      (fmt() === 'new'
        ? '「시트 글 복사」를 누르고, 맵툴에서 토큰 단추나 캠페인 패널의 「시트 불러오기」 창에 붙여 넣어요. 바뀌는 것을 먼저 보여 주고, 적용한 뒤에도 되돌릴 수 있어요. 「팀 전원 글 복사」는 팀에 올라온 시트 모두를 한 번에 바꿔요.'
        : '캠페인에 「시트 불러오기」 매크로를 한 번 넣어 두고, 토큰을 고른 뒤 그 매크로에 글을 붙여 넣어요. 수치와 능력 버튼만 바뀌어요.') +
      '</p><button data-mt="copy">시트 글 복사</button> ' +
      (fmt() === 'new' && d.team ? '<button data-mt="copyteam">팀 전원 글 복사</button> ' : '') +
      (fmt() === 'new' ? '' : '<button data-mt="loader">불러오기 매크로 복사</button>') +
      '</div></div>' +
      '<details><summary>수치 미리 보기</summary><div class="mtprev">' +
      Object.keys(d.props)
        .map(function (k) {
          return '<span><small>' + he(k) + '</small><b>' + he(d.props[k]) + '</b></span>';
        })
        .join('') +
      '</div>' +
      '<table class="mttab"><tr><th>능력</th><th>공격</th><th>피해</th></tr>' +
      d.powers
        .filter(function (p) {
          return p.src === 'power';
        })
        .map(function (p) {
          var a = p.args;
          return (
            '<tr' +
            (p.nonatk ? ' class="non"' : '') +
            '><td>' +
            he(a.pname) +
            '</td><td>' +
            (p.nonatk
              ? '—'
              : isSure(a.Attack)
                ? '확정 명중'
                : '1d20 + ' + (+a.Amod + d.props[a.AHit === 'Hit' ? 'hit' : 'Hit2']) + ' vs ' + he(a.Attack)) +
            '</td><td>' +
            (p.nonatk || !a.Damage ? '—' : he(a.Damage) + ' + ' + he(a.ADM)) +
            '</td></tr>'
          );
        })
        .join('') +
      '</table></details>' +
      '<p class="hint" id="mtMsg"></p></div>';
    drawImgs();
    box.style.display = 'flex';
    var msg = function (t) {
        document.getElementById('mtMsg').textContent = t;
      },
      copy = function (t, okMsg) {
        navigator.clipboard.writeText(t).then(
          function () {
            msg(okMsg);
          },
          function () {
            var ta = document.createElement('textarea');
            ta.value = t;
            box.firstChild.appendChild(ta);
            ta.select();
            msg('자동 복사가 막혀서 글을 아래에 띄웠어요. 직접 복사해 주세요.');
          }
        );
      };
    box.onchange = function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute('data-mtfmt')) {
        setFmt(e.target.value);
        open();
        return;
      }
      var w = e.target.getAttribute && e.target.getAttribute('data-mtw');
      if (w) {
        want[w] = e.target.checked;
        localStorage.setItem('d4e_mtwant', JSON.stringify(want));
      }
    };
    box.onclick = function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-mt');
      if (e.target === box || k === 'close') box.style.display = 'none';
      else if (k === 'tok') {
        msg('만드는 중…');
        saveToken().then(
          function () {
            msg(
              '토큰 파일을 받았어요. 맵툴 맵 위로 끌어다 놓아 보세요.' +
                (d.cut ? ' 컷신이 토큰 · 초상 · 스탠딩과 다른 그림이면 「컷신 보관 토큰」 도 받아 GM 층에 놓아 두세요.' : '')
            );
          },
          function (er) {
            msg('만들지 못했어요: ' + er.message);
          }
        );
      } else if (k === 'formkeeper') {
        msg('만드는 중…');
        saveFormKeeper().then(
          function (nm) {
            msg(
              nm
                ? '「' + nm + '」 토큰을 받았어요. PC 토큰과 같은 맵에 놓고 「폼 바꾸기」 를 한 번 누르면 그림이 캠페인에 담겨요.'
                : '시트에 넣어 둔 폼 그림이 없어요.'
            );
          },
          function (er) {
            msg('만들지 못했어요: ' + er.message);
          }
        );
      } else if (k === 'sumkeeper') {
        msg('만드는 중…');
        saveSumKeepers(A().mtData().name, A().mtData().sums).then(
          function (names) {
            msg(
              names.length
                ? '「' + names.join('」 · 「') + '」 토큰을 받았어요. 소환을 쓸 맵(또는 아무 맵)에 놓아두면 부를 때 그 그림으로 나와요.'
                : '넣어 둔 소환물 그림이 없어요.'
            );
          },
          function (er) {
            msg('만들지 못했어요: ' + er.message);
          }
        );
      } else if (k === 'keeper') {
        msg('만드는 중…');
        saveKeeper().then(
          function (nm) {
            msg(
              nm
                ? '「' + nm + '」 토큰을 받았어요. 맵툴 아무 맵의 GM 층에 놓고 캠페인을 저장하면 컷신 그림이 파일에 남아요.'
                : '컷신이 토큰 · 초상 · 스탠딩 중 하나와 같은 그림이라 보관 토큰이 필요 없어요.'
            );
          },
          function (er) {
            msg('만들지 못했어요: ' + er.message);
          }
        );
      } else if (k === 'copy') copy(pasteText(), '시트 글을 복사했어요. 맵툴에서 토큰을 고르고 「시트 불러오기」에 붙여 넣으세요.');
      else if (k === 'copyteam') {
        msg('팀 시트를 읽는 중…');
        teamPasteText(d.team).then(
          function (r) {
            copy(r.text, r.names.length + '명(' + r.names.join(' · ') + ')의 글을 복사했어요. 토큰이 있는 맵에서 「시트 불러오기」에 붙여 넣으세요.');
          },
          function (er) {
            msg('팀 시트를 읽지 못했어요: ' + er.message);
          }
        );
      } else if (k === 'loader')
        copy(LOADER, '매크로를 복사했어요. 캠페인 매크로 창에서 새 매크로를 만들고 붙여 넣으세요(이름은 「시트 불러오기」).');
    };
  }
  window.D4EMt = {
    pcPart: pcPart,
    open: open,
    fmt: fmt,
    setFmt: setFmt,
    fmtSelect: fmtSelect,
    fmts: FMTS,
    newPack: newPack,
    guid: guid,
    uuid: uuid,
    packText: packText,
    loadZip: loadZip,
    sumAssets: sumAssets,
    sumPics: sumPics,
    sumKeeperParts: sumKeeperParts,
    saveSumKeepers: saveSumKeepers,
    xe: xe,
    md5: md5,
    pngOf: pngOf,
    powerMacro: powerMacro,
    skillMacro: skillMacro,
    tokenXml: tokenXml,
    pasteText: pasteText,
    teamPasteText: teamPasteText,
    armaPasteText: armaPasteText,
    loader: LOADER
  };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('chMt');
    if (b) b.onclick = open;
    var o = document.getElementById('chOne');
    if (o)
      o.onclick = function () {
        window.D4EApp && window.D4EApp.onePage();
      };
  });
})();
