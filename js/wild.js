/* 사냥 자료 (12-29 망령 「보드게임 프라이멀 … 그 골자를 참고하잔거야」 「이 기능들은 Lib:Wild 로 새로 만들어서 관리 · 제작기랑은 서로 연계」)
 * 대형 몬스터의 부위 · 반응 카드 · 분노 눈금. 몬스터 문서의 m.wild 에 두고, 토큰으로 내보낼 때 속성 wild4e 와 「사냥 시작」 단추로 나간다.
 * wild4e 의 꼴은 맵툴 라이브러리 Lib:Wild(프로젝트 파일 4판맵툴/LibWild_… 의 wild_init · wild_save · wild_pw)와 짝이다. 바꾸면 그쪽도 같이 본다.
 * 여기는 자료(표 · 고치기 · 내보내기)만, 화면은 js/wild_ui.js, 아이콘은 js/wild_icon.js.
 *   12-29 망령 「이런 패시브도 적용 있어야지 … 위에 몬스터 기믹도 말한거야」: 부위의 fon(성한 동안) · foff(깨진 뒤), 카드와 분노의 fx 가 자동화 구문(js/fx4e.js) 글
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
    MAX_RAGE = 8;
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

  function blank() {
    return { parts: [], cards: [], rage: { max: '', n: '', t: '' }, mats: '', reach: '', cap: '' };
  }
  function dataOf(m) {
    var w = m.wild || blank();
    w.parts = w.parts || [];
    w.cards = w.cards || [];
    w.rage = w.rage || { max: '', n: '', t: '' };
    w.parts.forEach(function (p) {
      placePart(m, p);
    });
    return w;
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
  /* 12-30 망령 「먼저 고칠 여섯 가지」: 한 라운드에 낼 수 있는 반응 카드 — 단독 2 · 그 밖은 1. Lib:Wild wild_cap 이 읽고, 멍하면 1 · 기절이면 0 으로 줄인다 */
  function cardCap(m) {
    var n = parseInt(dataOf(m).cap, 10);
    return n >= 0 ? Math.min(6, n) : m.tier === 'Solo' ? 2 : 1;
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
  /* 자리 열쇠(p.0 부위 · c.1 카드 · r 분노) → 그 줄 */
  function rowAt(w, place) {
    var path = place.split('.');
    return path[0] === 'r' ? w.rage : (path[0] === 'p' ? w.parts : w.cards)[+path[1]];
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
    rpw: function (m, w, pw) {
      linkOne(m, w.rage, pw);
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
      var list = path[0] === 'p' ? w.parts : w.cards,
        row = list[+path[1]];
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
    w.cards.concat(w.rage).forEach(function (row) {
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
  /* 토큰 속성 wild4e 로 나갈 객체. 부위도 카드도 없으면 null */
  function pack(m) {
    var w = dataOf(m),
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
    var boom = compileFx(m, w.rage.fx, '격노', linksOf(m, 'r'));
    return {
      v: 1,
      parts: parts,
      cards: cards,
      rage: {
        max: parseInt(w.rage.max, 10) || 0,
        n: String(w.rage.n || '').trim(),
        t: String(w.rage.t || '').trim(),
        pw: linkName(m, w.rage.pw),
        fx: boom.run,
        ps: boom.on
      },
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
  function blockLine(head, text) {
    return '<div class="mb-l"><b>' + esc(head) + '</b> ' + esc(text) + '</div>';
  }
  function joinDot(list) {
    return list.filter(Boolean).join(' · ');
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
        (c.w || (c.tr && labelOf(TRIGGERS, c.tr)) || '조건 없음') + ' → ' + (c.t || fxOfCard(c)) + (c.st ? ' (' + c.st + '태세)' : '')
      );
    });
    var rage = d.rage.max ? blockLine('분노 ' + d.rage.max + '칸', joinDot([d.rage.n, d.rage.t || fxText(m, w.rage.fx)])) : '';
    return parts.join('') + cards.join('') + rage;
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
