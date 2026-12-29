/* 사냥 자료 (12-29 망령 「보드게임 프라이멀 … 그 골자를 참고하잔거야」 「이 기능들은 Lib:Wild 로 새로 만들어서 관리 · 제작기랑은 서로 연계」)
 * 대형 몬스터의 부위 · 반응 카드 · 분노 눈금. 몬스터 문서의 m.wild 에 두고, 토큰으로 내보낼 때 속성 wild4e 와 「사냥 시작」 단추로 나간다.
 * wild4e 의 꼴은 맵툴 라이브러리 Lib:Wild(프로젝트 파일 4판맵툴/LibWild_… 의 wild_init · wild_save · wild_pw)와 짝이다. 바꾸면 그쪽도 같이 본다.
 * 여기는 자료(표 · 고치기 · 내보내기)만, 화면은 js/wild_ui.js, 아이콘은 js/wild_icon.js.
 *   12-29 망령 「이런 패시브도 적용 있어야지 … 위에 몬스터 기믹도 말한거야」: 부위의 fon(성한 동안) · foff(깨진 뒤), 카드와 분노의 fx 가 자동화 구문(js/fx4e.js) 글
 *   12-30 망령 「1~2칸 이동으론 쉽게 무력화 당하지 않아야함 · 특정 구간 대미지컷 · 페이즈 전환으로 인한 연출과 기믹 추가 or 강화 · 분노가 다차면 분출」:
 *     hold 버티기(밀림 −N칸) · ph 태세 줄(2태세부터 한 줄씩, 8태세까지: at HP% · cut 대미지컷 · n 이름 · t 알림 · fx · pw · who · ck · act) · 분노의 who · ck · act. 짝은 Lib:Wild wild_ph · wild_gate · wild_shift · wild_burst
 *   act(m, what)         화면 단추가 하는 일 하나(아래 ACTS 의 열쇠와 점으로 나눈 인자)
 *   read(m, key, v)      글 칸 하나를 m.wild 에 적는다(mon.js readForm 이 부른다)
 *   rename(m, was, now)  파워 이름이 바뀌면 이어 둔 것도 따라 바꾼다
 *   pack(m)              wild4e 로 나갈 객체, 낼 것이 없으면 null
 *   macro()              토큰 단추 「사냥 시작」
 *   blockHtml(m)         스탯 블록 끝에 붙는 부위 · 반응 · 분노 줄 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var MAX_PARTS = 3,
    MAX_CARDS = 6,
    MAX_RAGE = 8,
    MAX_STANCES = 8;
  /* 부위가 맞는 구역 — 몬스터 정면 기준 90도 부채꼴. 열쇠는 Lib:Wild wild_zone 이 돌려주는 글자(f · s · r)의 묶음 */
  var ZONES = [
    ['f', '머리 구역'],
    ['s', '측면 구역'],
    ['r', '후면 구역'],
    ['fs', '머리 · 측면'],
    ['sr', '측면 · 후면'],
    ['fr', '머리 · 후면'],
    ['fsr', '어디서나']
  ];
  /* 바로 깨기 글에 들어가는 구역 이름 — Lib:Wild wild_save 의 ws_zn 과 같다 */
  var ZONE_AT = { f: '머리 구역', s: '측면 구역', r: '후면 구역', fs: '머리나 측면', sr: '측면이나 후면', fr: '머리나 후면', fsr: '어디서든' };
  /* 바로 깨기(내구가 남아도 바로 깨지는 조건) — Lib:Wild wild_hit 이 저절로 판정하는 것만 */
  var CUTS = [
    ['crit', '치명타'],
    ['big', '큰 피해 한 방'],
    ['prone', '넘어진 틈'],
    ['', '글로 적기']
  ];
  /* 반응 조건 — Lib:Wild 속성 tr_ko 와 같은 열쇠. 맵툴이 저절로 알아채는 것들. 셋째는 아이콘 밑에 적는 짧은 말.
   * 12-30 망령(룰 고치기): ts_* 는 「턴을 시작함」 에서 「턴을 마침」 으로 — 어그로를 가진 사람이 피할 길을 준다. 시작한 자리에서 한 칸 이내면 그대로 있던 것으로 친다(시프트로는 못 벗어남) */
  var TRIGGERS = [
    ['ts_f', '머리 구역에서 턴을 마침', '머리에서 턴 마침'],
    ['ts_s', '측면 구역에서 턴을 마침', '측면에서 턴 마침'],
    ['ts_r', '후면 구역에서 턴을 마침', '후면에서 턴 마침'],
    ['hit_m', '근접 공격으로 맞힘', '근접에 맞음'],
    ['hit_r', '원거리 · 범위 공격으로 맞힘', '원거리 · 범위에 맞음'],
    ['twice', '같은 사람이 두 번 연속 맞힘', '두 번 연속 맞음'],
    ['brk', '부위가 깨짐', '부위가 깨짐'],
    ['aggro', '어그로가 바뀜', '어그로가 바뀜'],
    ['leave', '인접한 자리에서 떠남', '곁에서 떠남'],
    ['heal', '누가 치유를 받음', '누가 치유받음'],
    ['round', '몬스터의 턴이 시작됨', '몬스터 턴 시작'],
    ['', '', '글로 적기']
  ];
  /* 부위가 깨졌을 때 이어 둔 파워가 어떻게 되는지 — Lib:Wild wild_pw 가 읽어 Lib:4E 의 공격에 실제로 반영한다 */
  var EFFECTS = [
    ['no', '못 씀'],
    ['hit', '명중 −2'],
    ['half', '피해 절반'],
    ['', '글로만']
  ];
  /* 12-29 검토: 글로만 적던 「성한 동안 · 깨진 뒤」 가운데 둘은 수로 적어 맵툴이 셈한다 — rd 성한 동안 몬스터가 받는 피해 −N(Lib:Wild wild_guard), mv 깨지면 이동력 −N(wild_mov) */
  function guardText(p) {
    return parseInt(p.rd, 10) > 0 ? '받는 피해 −' + parseInt(p.rd, 10) : '';
  }
  function slowText(p) {
    return parseInt(p.mv, 10) > 0 ? '이동력 −' + parseInt(p.mv, 10) : '';
  }
  /* 파워 이름에서 부위를 알아보는 표. 넷째부터: 그림에서의 자리(%) — 앞의 둘은 몬스터 그림, 뒤의 둘은 그림이 없을 때의 윤곽 */
  var PART_WORDS = [
    [
      '머리',
      'f',
      'crit',
      /물기|물어|깨물|머리|뿔|들이받|박치기|포효|울부|브레스|숨결|삼키|부리|엄니|시선|bite|gore|breath|roar/i,
      [46, 20],
      [13, 36]
    ],
    ['꼬리', 'r', 'big', /꼬리|휩쓸|tail/i, [78, 68], [88, 37]],
    ['다리', 's', 'prone', /다리|앞발|뒷발|발톱|할퀴|발굽|짓밟|돌진|claw|stomp|trample|charge/i, [32, 78], [34, 74]],
    ['날개', 's', 'prone', /날개|비행|날아|wing|fly/i, [74, 26], [54, 30]]
  ];

  /* 대미지컷: 태세 문턱에서 한 번에 내려가지 못하게. 12-30 망령 「제안 좋네」: 문턱을 넘긴 만큼은 버리지 않고 절반만 들어간다(Lib:Wild wild_gate) */
  var DAMAGE_CUTS = [
    ['half', '한 라운드 절반', '문턱을 넘긴 피해는 절반만 들어가고, 다음 몬스터 턴까지 본체가 받는 피해도 절반이에요(부위 내구는 온전히 깎임)'],
    ['stop', '넘긴 만큼만 절반', '한 방이 문턱을 넘으면 넘긴 만큼은 절반만 들어가요'],
    ['', '없음', '피해가 그대로 들어가요']
  ];
  /* 분출이 닿는 사람 — Lib:Wild wild_tgs */
  var BURST_WHO = [
    ['', '어그로를 가진 사람'],
    ['in', '발밑 고리 안 모두'],
    ['near', '붙어 선 모두'],
    ['f', '머리 구역 모두'],
    ['s', '측면 구역 모두'],
    ['r', '후면 구역 모두'],
    ['all', '맵의 PC 모두']
  ];

  function blank() {
    return { parts: [], cards: [], rage: { max: '', n: '', t: '' }, ph: [{}, {}], mats: '', reach: '', cap: '', hold: '' };
  }
  function dataOf(m) {
    var w = m.wild || blank();
    w.parts = w.parts || [];
    w.cards = w.cards || [];
    w.rage = w.rage || { max: '', n: '', t: '' };
    w.ph = w.ph || [{}, {}];
    w.parts.forEach(function (p) {
      placePart(m, p);
    });
    return w;
  }
  /* 태세의 문턱(HP%)들. 비운 줄은 앞뒤 문턱 사이를 고르게 나눈다(둘 다 비우면 67 · 33 — Lib:Wild wild_ph 와 같다), 0 은 안 쓰는 태세 */
  function stanceAts(ph) {
    var typed = ph.map(function (p) {
        return String(p.at == null ? '' : p.at).trim() === '' ? null : Math.max(0, Math.min(99, parseInt(p.at, 10) || 0));
      }),
      above = 100;
    return typed.map(function (v, i) {
      if (v == null) {
        var j = i + 1;
        while (j < typed.length && !typed[j]) j++;
        v = above - (above - (typed[j] || 0)) / (j - i + 1);
      }
      if (v) above = v;
      return Math.round(v);
    });
  }
  /* 태세 번호가 밀릴 때 카드의 「나오는 태세」를 따라 옮긴다. to(옛 번호) → 새 번호, 없어진 태세는 0(언제나) */
  function renumber(w, to) {
    w.cards.forEach(function (c) {
      var st = parseInt(c.st, 10) || 0,
        n = Math.abs(st);
      if (n > 1) c.st = String((st < 0 ? -1 : 1) * to(n) || 0);
    });
  }
  /* 비워 둔 문턱까지 지금 보이는 값으로 못 박는다 — 줄이 움직여도 다른 문턱이 안 흔들리게 */
  function fixAts(w) {
    var at = stanceAts(w.ph);
    w.ph.forEach(function (p, i) {
      p.at = String(at[i]);
    });
    return at;
  }
  /* 태세 하나를 i 번째 줄 앞에 끼운다 — 그 구간의 한가운데가 새 문턱 */
  function splitStance(w, i) {
    var at = fixAts(w),
      hi = at.slice(0, i).filter(Boolean).pop() || 100,
      lo = at.slice(i).filter(Boolean)[0] || 0;
    w.ph.splice(i, 0, { at: String(Math.round((hi + lo) / 2)) });
    renumber(w, function (n) {
      return n >= i + 2 ? n + 1 : n;
    });
  }
  /* 문턱이 높은 것부터 오게 줄을 세운다(안 쓰는 줄은 맨 뒤) */
  function sortStances(w) {
    var at = fixAts(w),
      order = at
        .map(function (v, i) {
          return i;
        })
        .sort(function (a, b) {
          return at[b] - at[a] || a - b;
        });
    w.ph = order.map(function (i) {
      return w.ph[i];
    });
    renumber(w, function (n) {
      return order.indexOf(n - 2) + 2;
    });
  }
  function stancesMixed(m) {
    var at = stanceAts(dataOf(m).ph).filter(Boolean);
    return at.some(function (v, i) {
      return i && v > at[i - 1];
    });
  }
  /* 그림에서의 자리가 없는 부위(12-29 오전 판에서 만든 것)는 이름을 보고 자리를 잡아 준다 */
  function placePart(m, p) {
    if (p.x != null) return;
    var row =
        PART_WORDS.filter(function (r) {
          return String(p.n || '').indexOf(r[0]) >= 0;
        })[0] ||
        PART_WORDS.filter(function (r) {
          return r[1] === (p.z || 'f').charAt(0);
        })[0],
      at = m.img ? row[4] : row[5];
    p.x = at[0];
    p.y = at[1];
  }
  function labelOf(table, key) {
    var hit = table.filter(function (row) {
      return row[0] === key;
    })[0];
    return hit ? hit[1] : '';
  }
  /* 부위 내구의 기준: 본체 최대 HP 의 8분의 1 (설계안 3절) */
  function partHp(m) {
    return Math.max(10, Math.round((parseInt(m.hp, 10) || 240) / 8));
  }
  /* 12-30 망령 「1번 효과 발동한 다음엔 보스턴이 오기전까진 분노+1」: 한 라운드에 낼 수 있는 반응 카드는 누구나 1(앞서는 단독 2). 다 쓴 뒤 조건이 또 맞으면 분노 +1. Lib:Wild wild_cap 이 읽고, 기절이면 0 */
  function cardCap(m) {
    var n = parseInt(dataOf(m).cap, 10);
    return n >= 0 ? Math.min(6, n) : 1;
  }
  /* 밀기 · 당기기 · 미끄러뜨리기를 몇 칸 줄이나 — 비우면 단독 2 · 그 밖 1 */
  function holdOf(m) {
    var n = parseInt(dataOf(m).hold, 10);
    return n >= 0 ? Math.min(10, n) : m.tier === 'Solo' ? 2 : 1;
  }
  function damageCut(m, p) {
    return p.cut == null ? (m.tier === 'Solo' ? 'half' : 'stop') : p.cut;
  }
  /* 「운동 20 / 곡예 22」 → [['운동', 20], ['곡예', 22]] */
  function checksOf(text) {
    return String(text || '')
      .split(/[\/,]/)
      .map(function (t) {
        var c = /^\s*([가-힣]+)\s*(?:DC\s*)?(\d+)\s*$/i.exec(t);
        return c && [c[1], +c[2]];
      })
      .filter(Boolean);
  }
  /* 이어 붙일 수 있는 이 몬스터의 파워: [{ i, n, t, use(단추로 쓸 수 있는지), atk(공격 굴림이 있는지) }] */
  function powers(m) {
    return (m.pw || [])
      .map(function (p, i) {
        var a = D4EMon.parsePw(p);
        return {
          i: i,
          n: String(p.n || '').trim(),
          t: String(p.t || ''),
          use: !D4EMonMt.isTrait(D4EMon, p),
          atk: !!(a.vs || /\bvs\b/i.test(p.t || ''))
        };
      })
      .filter(function (p) {
        return p.n;
      });
  }
  function has(m, name) {
    return powers(m).some(function (p) {
      return p.n === name;
    });
  }
  /* 새 부위 하나 */
  function partFrom(m, row, links) {
    var p = { n: row[0], z: row[1], ck: row[2], cn: row[2] === 'big' ? '20' : '', pw: links || [] };
    placePart(m, p);
    return p;
  }
  /* 「파워 보고 채우기」: 파워 이름에서 부위를 알아보고 잇는다. 모자라면 머리 · 꼬리 · 다리로 채운다 */
  function guessParts(m) {
    var list = powers(m).filter(function (p) {
        return p.use;
      }),
      found = PART_WORDS.map(function (row) {
        var links = list
          .filter(function (p) {
            return row[3].test(p.n);
          })
          .map(function (p) {
            return { n: p.n, e: p.atk ? 'half' : 'no' };
          });
        return { row: row, links: links };
      });
    return found
      .sort(function (a, b) {
        return (b.links.length ? 1 : 0) - (a.links.length ? 1 : 0);
      })
      .slice(0, MAX_PARTS)
      .map(function (f) {
        return partFrom(m, f.row, f.links);
      });
  }
  /* 자리 열쇠(p.0 부위 · c.1 카드 · h.0 2태세 · r 분노) → 그 줄 */
  function rowAt(w, place) {
    var path = place.split('.');
    return path[0] === 'r' ? w.rage : { p: w.parts, c: w.cards, h: w.ph }[path[0]][+path[1]];
  }
  /* 방금 넣은 파워(맨 뒤)를 그 자리에 잇는다 */
  function linkLast(m, place) {
    var w = (m.wild = dataOf(m)),
      row = rowAt(w, place),
      i = (m.pw || []).length - 1;
    if (!row) return;
    if (place.charAt(0) === 'p') toggleLink(m, row, i);
    else {
      row.pw = '';
      linkOne(m, row, i);
    }
  }
  /* 그 자리에 이어 둔 파워 이름들 */
  function linksOf(m, place) {
    var row = rowAt(dataOf(m), place);
    return (
      place.charAt(0) === 'p'
        ? (row.pw || []).map(function (l) {
            return l.n;
          })
        : [row.pw]
    ).filter(function (n) {
      return linkName(m, n);
    });
  }
  /* 자동화 구문 글 → { on: 늘 켜진 줄(맵툴 pm4e 와 같은 꼴), run: 그 순간 한 번 도는 줄 }. 「이어 둔 파워」 강화는 여기서 이름으로 바꿔 둔다 */
  function compileFx(m, text, name, links) {
    var F = window.D4EFx,
      out = { on: [], run: [] };
    if (!F || !String(text || '').trim()) return out;
    F.compile(F.parse(text, false).ops, D4EMonFx.ctxOf(m)).forEach(function (q) {
      if (q.s && q.s.me) q.s = { ns: links };
      if (q.w === 'p') out.on.push(F.alwaysRow(q, name));
      else out.run.push(q);
    });
    return out;
  }
  /* 「성한 동안」 칸은 늘 켜진 줄만 뜻이 있다 — 상시: 를 빼먹은 보정 · 강화 줄에 붙여 준다 */
  function alwaysText(text) {
    return String(text || '').replace(/^\s*(?=(?:보정|강화)(?:\s|\|))/gm, '상시: ');
  }
  /* 구문 글의 뜻을 사람이 읽는 말로 */
  function fxText(m, text) {
    var got = compileFx(m, text, '', []);
    return joinDot(
      got.on.concat(got.run).map(function (q) {
        return (
          (q.ps === 'pe' ? (q.sl ? '「' + q.sl + '」 ' : '이어 둔 파워 ') : '') +
          (q.lab ||
            q.t ||
            (q.k === 'thp' ? '임시 HP ' + q.v : q.k === 'heal' ? '회복 ' + q.v : q.k === 'dmg' ? '피해 ' + q.v : q.k === 'sv' ? '내성 굴림' : ''))
        );
      })
    );
  }
  function shortText(t) {
    var one = String(t || '')
      .replace(/\s+/g, ' ')
      .trim();
    return one.length > 70 ? one.slice(0, 68) + '…' : one;
  }
  /* 카드 · 분노에 파워를 잇는다(다시 누르면 푼다). 비어 있는 이름과 글은 그 파워로 채운다 */
  function linkOne(m, row, i) {
    var p = powers(m).filter(function (x) {
        return x.i === +i;
      })[0],
      old = powers(m).filter(function (x) {
        return x.n === row.pw;
      })[0];
    if (!p) return;
    if (row.pw === p.n) {
      row.pw = '';
      return;
    }
    if (!row.n || (old && row.n === old.n)) row.n = p.n;
    if (!row.t || (old && row.t === shortText(old.t))) row.t = shortText(p.t);
    row.pw = p.n;
  }
  function toggleLink(m, part, i) {
    var p = powers(m).filter(function (x) {
        return x.i === +i;
      })[0],
      list = part.pw || [];
    if (!p) return;
    var rest = list.filter(function (l) {
      return l.n !== p.n;
    });
    if (rest.length === list.length) rest.push({ n: p.n, e: !p.use ? '' : p.atk ? 'half' : 'no' });
    part.pw = rest;
  }
  /* 구역 하나를 켜고 끈다. 마지막 하나는 끌 수 없다 */
  function toggleZone(part, z) {
    var now = part.z || 'f',
      next = ['f', 's', 'r']
        .filter(function (c) {
          return now.indexOf(c) >= 0 !== (c === z);
        })
        .join('');
    if (next) part.z = next;
  }
  /* 화면 단추가 하는 일. 인자는 점으로 나눈다: 「z.0.f」 = 부위 0 의 머리 구역 켜고 끄기 */
  var ACTS = {
    guess: function (m, w) {
      w.parts = guessParts(m);
    },
    part: function (m, w, x, y) {
      if (w.parts.length >= MAX_PARTS) return;
      var used = w.parts.map(function (p) {
          return p.n;
        }),
        row = PART_WORDS.filter(function (r) {
          return used.indexOf(r[0]) < 0;
        })[0],
        p = partFrom(m, row);
      if (x != null) {
        p.x = +x;
        p.y = +y;
      }
      w.parts.push(p);
    },
    xpart: function (m, w, i) {
      w.parts.splice(+i, 1);
    },
    at: function (m, w, i, x, y) {
      w.parts[i].x = +x;
      w.parts[i].y = +y;
    },
    z: function (m, w, i, z) {
      toggleZone(w.parts[i], z);
    },
    ck: function (m, w, i, key) {
      w.parts[i].ck = key;
      if (key === 'big' && !w.parts[i].cn) w.parts[i].cn = '20';
    },
    link: function (m, w, i, pw) {
      toggleLink(m, w.parts[i], pw);
    },
    eff: function (m, w, i, k, key) {
      w.parts[i].pw[k].e = key;
    },
    card: function (m, w) {
      if (w.cards.length < MAX_CARDS) w.cards.push({ tr: ['hit_m', 'ts_r', 'ts_f', 'hit_r', 'twice', 'brk'][w.cards.length], st: '0' });
    },
    xcard: function (m, w, i) {
      w.cards.splice(+i, 1);
    },
    tr: function (m, w, i, key) {
      w.cards[i].tr = key;
    },
    st: function (m, w, i, n) {
      w.cards[i].st = n;
    },
    cpw: function (m, w, i, pw) {
      linkOne(m, w.cards[i], pw);
    },
    rage: function (m, w, n) {
      w.rage.max = String(Math.min(MAX_RAGE, +n));
    },
    /* 분출(분노 r · 태세 h.0): 파워 잇기 · 누구에게 · 추가 행동 */
    bpw: function (m, w, place, pw) {
      linkOne(m, rowAt(w, place.replace('-', '.')), pw);
    },
    bact: function (m, w, place) {
      var row = rowAt(w, place.replace('-', '.'));
      row.act = row.act ? '' : 1;
    },
    /* 태세가 바뀔 때 나쁜 상태 하나 떨치기 켬/끔 */
    shed: function (m, w, i) {
      w.ph[+i].sh = w.ph[+i].sh === 0 ? 1 : 0;
    },
    dcut: function (m, w, i, key) {
      w.ph[i].cut = key;
    },
    /* 12-30 망령 「태세 갯수는 자유롭게 쪼갤 수 있겠지?」: 수를 고르거나(hn) · 막대를 눌러 나누거나(hsplit) · 빼거나(xh) · 금을 끌어 옮긴다(hat) */
    hn: function (m, w, n) {
      while (w.ph.length < Math.min(MAX_STANCES, +n) - 1) w.ph.push({});
      w.ph.length = +n - 1;
      renumber(w, function (k) {
        return k <= +n ? k : 0;
      });
    },
    hsplit: function (m, w, i) {
      if (w.ph.length < MAX_STANCES - 1) splitStance(w, +i);
    },
    xh: function (m, w, i) {
      w.ph.splice(+i, 1);
      renumber(w, function (n) {
        return n === +i + 2 ? 0 : n > +i + 2 ? n - 1 : n;
      });
    },
    hat: function (m, w, i, v) {
      w.ph[+i].at = v;
    },
    hsort: function (m, w) {
      sortStances(w);
    }
  };
  /* 단추 하나를 한다. 다 빼면 m.wild 도 없앤다 */
  function act(m, what) {
    var w = (m.wild = dataOf(m)),
      args = what.split('.'),
      run = ACTS[args[0]];
    if (run) run.apply(null, [m, w].concat(args.slice(1)));
    if (!w.parts.length && !w.cards.length) delete m.wild;
  }
  /* 칸 하나(key = p.0.n · c.2.t · r.n · mats · reach · cap)를 m.wild 에 적는다 */
  function read(m, key, value) {
    var w = (m.wild = dataOf(m)),
      path = key.split('.');
    if (path.length === 1) w[key] = value;
    else if (path[0] === 'r') w.rage[path[1]] = value;
    else {
      var row = rowAt(w, key);
      if (row) row[path[2]] = value;
    }
  }
  function rename(m, was, now) {
    if (!m.wild || !was || was === now) return;
    var w = dataOf(m);
    w.parts.forEach(function (p) {
      (p.pw || []).forEach(function (l) {
        if (l.n === was) l.n = now;
      });
    });
    w.cards.concat(w.rage, w.ph).forEach(function (row) {
      if (row.pw === was) row.pw = now;
    });
  }
  function cutText(p) {
    var zone = ZONE_AT[p.z];
    if (p.ck === 'crit') return zone + '에서 치명타';
    if (p.ck === 'big') return zone + '에서 한 번에 ' + (parseInt(p.cn, 10) || 0) + ' 이상';
    if (p.ck === 'prone') return '넘어져 있을 때 ' + zone + '에서 명중';
    return '';
  }
  /* 이어 둔 파워 이름. 그 파워가 지워졌으면 빈 글 */
  function linkName(m, name) {
    var n = String(name || '').trim();
    return n && has(m, n) ? n : '';
  }
  /* 이어 둔 파워 한 줄: 「꼬리 휩쓸기 못 씀」 */
  function linkText(l) {
    return l.n + (l.e ? ' ' + labelOf(EFFECTS, l.e) : '');
  }
  /* 분출 하나(분노 · 태세) → 맵툴 자료 { n, t, pw, who, ck, act, fx, ps } 가운데 적은 것만 */
  function packBurst(m, row, place, name) {
    var fx = compileFx(m, row.fx, name, linksOf(m, place)),
      out = { n: String(row.n || '').trim(), t: String(row.t || '').trim(), pw: linkName(m, row.pw), fx: fx.run, ps: fx.on },
      ck = checksOf(row.ck);
    if (row.who) out.who = row.who;
    if (ck.length) out.ck = ck;
    if (row.act) out.act = 1;
    return out;
  }
  /* sh 0 = 태세가 바뀔 때 나쁜 상태를 떨치지 않음(안 적으면 하나 떨침 — 12-30 망령 「제안 좋네」, Lib:Wild wild_shed) */
  function packStance(m, p, i, at) {
    var out = packBurst(m, p, 'h.' + i, i + 2 + '태세');
    out.cut = damageCut(m, p);
    if (p.sh === 0) out.sh = 0;
    out.at = at;
    return out;
  }
  /* 토큰 속성 wild4e 로 나갈 객체. 부위도 카드도 없으면 null */
  function pack(m) {
    var w = dataOf(m),
      ats = stanceAts(w.ph),
      parts = w.parts
        .map(function (p, i) {
          var name = String(p.n || '').trim();
          if (!name) return null;
          var z = p.z || 'f',
            broken = compileFx(m, p.foff, name + ' 파괴', linksOf(m, 'p.' + i));
          return {
            k: 'p' + i,
            n: name,
            z: z,
            max: Math.max(1, parseInt(p.max, 10) || partHp(m)),
            ck: p.ck || '',
            cn: parseInt(p.cn, 10) || 0,
            cut: p.ck ? cutText({ z: z, ck: p.ck, cn: p.cn }) : String(p.cut || '').trim(),
            mat: String(p.mat || '').trim(),
            on: String(p.on || '').trim(),
            off: String(p.off || '').trim(),
            rd: Math.max(0, parseInt(p.rd, 10) || 0),
            mv: Math.max(0, parseInt(p.mv, 10) || 0),
            pw: (p.pw || []).filter(function (l) {
              return has(m, String(l.n).trim());
            }),
            ps: compileFx(m, alwaysText(p.fon), name, linksOf(m, 'p.' + i)).on,
            bps: broken.on,
            bfx: broken.run
          };
        })
        .filter(Boolean),
      cards = w.cards
        .map(function (c, i) {
          var name = String(c.n || '').trim(),
            fx = compileFx(m, c.fx, name, linksOf(m, 'c.' + i));
          return name
            ? {
                n: name,
                tr: c.tr || '',
                w: c.tr ? '' : String(c.w || '').trim(),
                t: String(c.t || '').trim(),
                st: parseInt(c.st, 10) || 0,
                pw: linkName(m, c.pw),
                fx: fx.run
              }
            : null;
        })
        .filter(Boolean);
    if (!parts.length && !cards.length) return null;
    return {
      v: 1,
      parts: parts,
      cards: cards,
      rage: Object.assign({ max: parseInt(w.rage.max, 10) || 0 }, packBurst(m, w.rage, 'r', '격노')),
      ph: w.ph.map(function (p, i) {
        return packStance(m, p, i, ats[i]);
      }),
      hold: holdOf(m),
      mats: String(w.mats || '')
        .split(',')
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean),
      reach: String(w.reach || '').trim() === '' ? 2 : Math.max(0, Math.min(10, parseInt(w.reach, 10) || 0)),
      cap: cardCap(m)
    };
  }
  /* 토큰 단추 「사냥 시작」 — Lib:Wild 의 wild_init 을 이 토큰으로 부른다 */
  function macro() {
    return {
      label: '사냥 시작',
      group: '0. 사냥',
      color: 'green',
      font: 'white',
      sort: '',
      tip: '부위 · 반응 카드 · 분노를 처음 상태로 펴고 사냥 판을 띄워요 (Lib:Wild)',
      command: '[h, macro("wild_init@Lib:Wild"): currentToken()]'
    };
  }
  /* 카드가 나오는 태세: 2 = 2태세에서만, -2 = 2태세부터(Lib:Wild wild_deal) */
  function stanceName(st) {
    return +st < 0 ? -st + '태세부터' : st + '태세';
  }
  function blockLine(head, text) {
    return '<div class="mb-l"><b>' + esc(head) + '</b> ' + esc(text) + '</div>';
  }
  function joinDot(list) {
    return list.filter(Boolean).join(' · ');
  }
  /* 분출이 하는 일: 「발밑 고리 안 모두 · 운동 DC 20 · 피해 10」 */
  function burstText(m, row) {
    var ck = checksOf(row.ck);
    return joinDot([
      row.t,
      linkName(m, row.pw) && '「' + row.pw + '」',
      row.act && '추가 행동',
      row.who && labelOf(BURST_WHO, row.who),
      ck.length &&
        '판정 ' +
          ck
            .map(function (c) {
              return c[0] + ' DC ' + c[1];
            })
            .join(' / '),
      fxText(m, row.fx)
    ]);
  }
  function stanceLine(m, p, d, i) {
    if (!d.at) return '';
    var body = joinDot([d.cut && '대미지컷(' + labelOf(DAMAGE_CUTS, d.cut) + ')', p.sh === 0 ? '' : '나쁜 상태 하나 떨침', p.n, burstText(m, p)]);
    return blockLine(i + 2 + '태세 · HP ' + d.at + '%', body || '반응 카드를 새로 폄');
  }
  /* 스탯 블록 끝에 붙는 줄 */
  function blockHtml(m) {
    var d = pack(m);
    if (!d) return '';
    var w = dataOf(m);
    var parts = d.parts.map(function (p) {
      var raw = w.parts[+p.k.slice(1)],
        on = joinDot([guardText(p), p.on || fxText(m, alwaysText(raw.fon))]),
        off = joinDot([p.pw.map(linkText).join(', '), slowText(p), p.off || fxText(m, raw.foff)]);
      var more = joinDot([p.cut && '바로 깨기: ' + p.cut, on && '성한 동안: ' + on, off && '깨진 뒤: ' + off, p.mat && '재료: ' + p.mat]);
      return blockLine('부위 · ' + p.n, labelOf(ZONES, p.z) + ' · 내구 ' + p.max + (more ? ' — ' + more : ''));
    });
    var fxOfCard = function (c) {
      var raw = w.cards.filter(function (x) {
        return String(x.n || '').trim() === c.n && (x.tr || '') === c.tr;
      })[0];
      return raw ? fxText(m, raw.fx) : '';
    };
    var cards = d.cards.map(function (c) {
      return blockLine(
        '반응 · ' + c.n,
        (c.w || (c.tr && labelOf(TRIGGERS, c.tr)) || '조건 없음') + ' → ' + (c.t || fxOfCard(c)) + (c.st ? ' (' + stanceName(c.st) + ')' : '')
      );
    });
    var rage = d.rage.max ? blockLine('분노 ' + d.rage.max + '칸', joinDot([d.rage.n, burstText(m, w.rage)])) : '',
      stances = w.ph.map(function (p, i) {
        return stanceLine(m, p, d.ph[i], i);
      });
    return parts.join('') + cards.join('') + rage + blockLine('버티기', '밀기 · 당기기 · 미끄러뜨리기 −' + d.hold + '칸') + stances.join('');
  }

  window.D4EWild = {
    act: act,
    read: read,
    rename: rename,
    linkLast: linkLast,
    linksOf: linksOf,
    fxText: fxText,
    alwaysText: alwaysText,
    pack: pack,
    macro: macro,
    blockHtml: blockHtml,
    dataOf: dataOf,
    partHp: partHp,
    cardCap: cardCap,
    holdOf: holdOf,
    damageCut: damageCut,
    checksOf: checksOf,
    stanceName: stanceName,
    MAX_STANCES: MAX_STANCES,
    stanceAts: stanceAts,
    stancesMixed: stancesMixed,
    stanceName: stanceName,
    DAMAGE_CUTS: DAMAGE_CUTS,
    BURST_WHO: BURST_WHO,
    powers: powers,
    cutText: cutText,
    guardText: guardText,
    slowText: slowText,
    labelOf: labelOf,
    ZONES: ZONES,
    CUTS: CUTS,
    TRIGGERS: TRIGGERS,
    EFFECTS: EFFECTS,
    MAX_PARTS: MAX_PARTS,
    MAX_CARDS: MAX_CARDS,
    MAX_RAGE: MAX_RAGE
  };
})();
