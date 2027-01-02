/* 영역을 만드는 파워 글 → 「영역 …」 구문 한 줄 (12-30 망령 「광역으로 영역전개 하는 파워라던가도」)
 * 「폭발은 …의 다음 턴이 끝날 때까지 남는 영역을 만든다. 영역에 들어오거나 그곳에서 턴을 끝내는 개체는 10 독 피해를 받는다」 꼴.
 * 한글(팀 번역 · 직접 적은 글)과 영어 원문을 같은 순서로 읽고, 낱말만 표(KO · EN)로 바꿔 끼운다. 못 읽는 문장은 버리고 읽은 것만 싣는다.
 *   read(text, name) → 구문 줄 또는 ''     strip(text) → 영역 이야기를 뺀 글(다른 추천기가 「영역 안의 적은 감속」 을 맞은 대상에게 걸지 않게) */
(function (root) {
  'use strict';
  var KO = {
      about: /영역|(?:구름|안개|범위)\s*안에|(?:범위|폭발|분사)[^.]*험(?:한\s*지형|지)[^.]*/,
      make: /영역은[^.]*(?:까지|동안)|영역(?:을|를|이|으로)?[^.]*(?:만든|만듭|만들|생긴|생깁|된다|됩니다|펼|전개|깐|깝|남는|남긴|바뀐)|(?:범위|폭발|분사)[^.]*(?:까지|동안)[^.]*험(?:한\s*지형|지)/,
      terr: /험(?:한\s*지형|지)/,
      follow: /영역은?[^.]*(?:함께|따라)\s*(?:움직|이동)/,
      keep: /유지\s*[(:]?\s*(보조|간략|이동|일반|표준|자유)|(간략|보조|이동|일반|표준|자유)\s*행동으로[^.]*유지/,
      on: [
        ['진입', /들어오|들어서|들어가|진입/],
        ['시작', /(?:턴|차례)[을를]?\s*시작/],
        ['끝', /(?:턴|차례)[을를]?\s*(?:끝내|마치|마칠|종료)/]
      ],
      foe: /(?:^|[\s,])(?:모든\s*|각\s*)?적(?:들)?(?:은|이|에게|의|\s)/,
      ally: /아군/,
      others: /(?:뺀|제외한|제외하고|제외)|아닌\s*(?:모든\s*)?개체|다른\s*개체/,
      inside: /영역\s*안|영역에\s*(?:있는|있을)|안에\s*(?:있는|완전히)/
    },
    EN = {
      about: /\bzone\b|(?:within|in) the (?:cloud|area)\b|\barea\b[^.]*difficult terrain/,
      make: /(?:creates?|becomes?|make)[^.]*\bzone\b|\bzone\b[^.]*\b(?:lasts|until|remains)\b|\barea\b[^.]*difficult terrain until/,
      terr: /difficult terrain/,
      follow: /zone (?:moves|remains centered)/,
      keep: /sustain (minor|move|standard|free)/,
      on: [
        ['진입', /\benters?\b/],
        ['시작', /\bstarts? (?:its|his|her|their) turn/],
        ['끝', /\bends? (?:its|his|her|their) turn/]
      ],
      foe: /\benem(?:y|ies)\b/,
      ally: /\ball(?:y|ies)\b/,
      others: /\bother\b|\bexcept\b/,
      inside: /(?:within|in|inside) (?:the|this) (?:zone|area|cloud)/
    },
    ACT = { '보조': '간략', '표준': '일반', minor: '간략', move: '이동', standard: '일반', free: '자유' },
    TYPE_KO = '불|화염|냉기|산성|번개|천둥|독|사령|광휘|정신|역장',
    TYPES_KO = '(?:' + TYPE_KO + ')(?:\\s*(?:[,·/]|와|과|및)\\s*(?:' + TYPE_KO + '))*',
    STATE_EN = {
      blinded: '실명',
      dazed: '멍함',
      immobilized: '고정',
      slowed: '감속',
      weakened: '약화',
      restrained: '구속',
      stunned: '기절',
      deafened: '실청'
    },
    /* 「영역 안에 있는 동안」 붙는 상태의 한글 낱말. 눈이 먼 것까지 — 몬스터 자료집 번역이 그렇게 적는다 */
    STATE_KO = [
      [/눈이?\s*(?:먼|멀)|실명/, '실명'],
      [/멍해|멍함/, '멍함'],
      [/감속|둔화/, '감속'],
      [/이동\s*불가|고정/, '고정'],
      [/약화/, '약화'],
      [/구속|속박/, '구속'],
      [/전투\s*우위를\s*(?:내준|내어|허용)/, '전투불리']
    ],
    DEF_KO = [
      [/모든\s*방어/, '모든방어'],
      [/AC/, 'AC'],
      [/인내|체질/, '인내'],
      [/반사/, '반사'],
      [/의지/, '의지'],
      [/명중|공격\s*굴림/, '명중'],
      [/피해\s*굴림/, '피해']
    ],
    DEF_EN = [
      [/all defenses/, '모든방어'],
      [/\bac\b/, 'AC'],
      [/fortitude/, '인내'],
      [/reflex/, '반사'],
      [/\bwill\b/, '의지'],
      [/attack rolls/, '명중'],
      [/damage rolls/, '피해']
    ];

  function isKo(t) {
    return /[가-힣]/.test(t);
  }
  /* 문장으로 가르기. 「유지(보조): …」 · 「Sustain Minor: …」 는 앞 문장과 떼어 둔다 */
  function sentences(text) {
    return String(text || '')
      .replace(/\s*\n\s*/g, '. ')
      .split(/(?<=[.;])\s+|(?<=[가-힣]고),\s*(?=영역|그|각|모든)|,\s*and\s+(?=(?:any|each|every|all|creatures|enemies)\b)/)
      .filter(function (s) {
        return s.trim();
      });
  }
  function words(ko) {
    return ko ? KO : EN;
  }
  function durOf(s, ko) {
    if (ko ? /조우/.test(s) : /end of the encounter/.test(s)) return ' 조우';
    if (ko ? /다음 (?:턴|차례)[이가의을]?\s*시작/.test(s) : /start of [^.]*next turn/.test(s)) return ' 내다음턴시작';
    return '';
  }
  /* 「5 + 지혜 수정치」 · 「1d6 + 4」 · 「your Wisdom modifier」 → 구문 식 */
  function exprOf(t, ko) {
    if (!ko) return root.D4EFx.enExpr(t);
    var x = String(t)
      .replace(/\s*수정치/g, '')
      .replace(/\s+/g, '');
    return root.D4EFx.parse('피해 ' + x, false).errs.length ? '' : x;
  }
  /* 한 문장의 피해: 「10 독 피해」 · 「화염 피해 5」 · 「takes 5 + your Wisdom modifier fire damage」. 지속 · 추가 피해는 아니다 */
  function damageOf(s, ko) {
    var one = Object.keys(root.D4EFx.types).join('|'),
      m = ko
        ? new RegExp(
            '((?:\\d+d\\d+|\\d+)(?:\\s*\\+\\s*(?:\\d+|[가-힣]+\\s*수정치))*|[가-힣]{2}\\s*수정치)(?:만큼의)?\\s*(' + TYPES_KO + ')?\\s*피해'
          ).exec(s) || swap(new RegExp('(?:(' + TYPES_KO + ')\\s*)?피해\\s*(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?|\\d+)').exec(s))
        : new RegExp('(?:takes?|deals?) (?!ongoing|extra)(.+?) (?:((?:' + one + ')(?:(?:,| and|, and) (?:' + one + '))*) )?damage').exec(s);
    if (!m || /지속|추가|ongoing|extra/.test(m[0]) || /(?:지속|추가)\s*$/.test(s.slice(0, m.index))) return '';
    var e = exprOf(m[1], ko);
    return e ? '피해 ' + e + (m[2] ? ' ' + typesOf(m[2]) : '') : '';
  }
  /* 「radiant and necrotic」 · 「불」 → 「광휘,사령」 · 「화염」 */
  function typesOf(t) {
    var T = root.D4EFx.types;
    return t
      .split(/,? and |\s*[,·/]\s*|\s*(?:와|과|및)\s*/)
      .map(function (x) {
        return T[x] || (x === '불' ? '화염' : x);
      })
      .join(',');
  }
  function swap(m) {
    return m && Object.assign([m[0], m[2], m[1]], { index: m.index });
  }
  /* 들어올 때 · 시작할 때 걸리는 것: 몬스터 추천기(한글) · 영어 추천기를 그대로 부른다 */
  function burdens(s, ko) {
    var list = ko
      ? root.D4EMonFx
        ? root.D4EMonFx.suggestKo(s.replace(/거나|때마다|마다|(?:할|될) 때/g, ''), '')
        : []
      : root.D4EFx.suggest({ Effect: s.replace(/^.*?\b(is|takes|falls)\b/, 'the target $1') }, false);
    return list.filter(function (l) {
      return /^(상태|지속피해|넘어뜨리기|밀기|당기기|미끄러뜨리기)/.test(l);
    });
  }
  function found(table, s) {
    return table
      .filter(function (r) {
        return r[0].test(s);
      })
      .map(function (r) {
        return r[1];
      });
  }
  /* 안에 있는 동안: 상태 · 보정 · 저항 */
  function insideOf(s, ko) {
    var out = [],
      st = ko
        ? found(STATE_KO, s)
        : Object.keys(STATE_EN)
            .filter(function (k) {
              return new RegExp('\\b' + k + '\\b').test(s);
            })
            .map(function (k) {
              return STATE_EN[k];
            }),
      mod = /([+\-–−]\s?\d+)/.exec(s),
      keys = found(ko ? DEF_KO : DEF_EN, s),
      res = ko
        ? new RegExp('(?:(' + TYPE_KO + ')[^.]*?)?저항\\s*(\\d+)', 'g')
        : new RegExp('resist (\\d+)(?: (' + Object.keys(root.D4EFx.types).join('|') + '))?', 'g');
    /* 「영역 안의 아군에게 하는 공격은 −4」 처럼 다른 쪽 굴림 이야기는 셈할 수 없다 */
    if (ko ? /대한|상대로|향한|밖/.test(s) : /against|outside/.test(s)) mod = null;
    if (st.length) out.push('안: 상태 ' + st.join(','));
    if (mod && keys.length) {
      var n = mod[1].replace(/\s/g, '').replace(/[–−]/, '-');
      out.push(
        '안: 보정 ' +
          keys
            .map(function (k) {
              return k + n;
            })
            .join(',')
      );
    }
    s.replace(res, function (all, a, b) {
      var ty = ko ? a : b;
      out.push('안: 저항 ' + (ko ? b : a) + (ty ? ' ' + typesOf(ty) : ''));
      return all;
    });
    return out;
  }
  /* 영역 이야기인 문장들 — 만드는 문장과, 그 뒤로 이어지는 「들어오거나 그곳에서 …」 문장 */
  function zoneSentences(text) {
    var made = false;
    return sentences(text).filter(function (s) {
      var W = words(isKo(s)),
        t = isKo(s) ? s : s.toLowerCase();
      if (W.make.test(t)) made = true;
      return (made && (W.about.test(t) || W.keep.test(t))) || W.make.test(t);
    });
  }
  /* 문장 하나를 읽어 got 에 보탠다 */
  function readSentence(raw, got) {
    var ko = isKo(raw),
      W = words(ko),
      s = ko ? raw : raw.toLowerCase(),
      on = W.on
        .filter(function (r) {
          return r[1].test(s);
        })
        .map(function (r) {
          return r[0];
        }),
      keep = W.keep.exec(s),
      parts = [];
    if (W.make.test(s) && got.dur == null) got.dur = durOf(s, ko);
    if (W.terr.test(s)) {
      got.terr = true;
      if (/for (?:your )?enemies|enemies treat|적(?:은|에게)/.test(s)) got.who.push('적');
    }
    if (W.follow.test(s)) got.follow = true;
    if (keep) {
      var act = keep[1] || keep[2];
      got.keep = ACT[act] || act;
      return;
    }
    if (on.length)
      parts = [damageOf(s, ko)]
        .concat(burdens(s, ko))
        .filter(Boolean)
        .map(function (l) {
          return on.join('·') + ': ' + l;
        });
    else if (W.inside.test(s)) parts = insideOf(s, ko);
    if (!parts.length) return;
    got.parts = got.parts.concat(parts);
    got.who.push(W.foe.test(s) ? '적' : W.ally.test(s) ? '아군' : W.others.test(s) ? '나빼고' : '');
  }
  function read(text, name) {
    var list = zoneSentences(text),
      got = { dur: null, parts: [], who: [] };
    if (!list.length || !root.D4EFx) return '';
    list.forEach(function (s) {
      readSentence(s, got);
    });
    var who =
        got.who.length &&
        got.who.every(function (x) {
          return x === got.who[0];
        })
          ? got.who[0]
          : '',
      line = [
        '영역 ' +
          (String(name || '')
            .replace(/[|\n]/g, ' ')
            .trim() || '전개한 영역') +
          (got.dur || '')
      ]
        .concat(
          who,
          got.terr && '험지',
          got.keep && '유지 ' + got.keep,
          got.follow && '따라감',
          got.parts.filter(function (p, i, all) {
            return all.indexOf(p) === i;
          })
        )
        .filter(Boolean)
        .join(' | ');
    return root.D4EFx.parse(line, false).errs.length ? '' : line;
  }
  function strip(text) {
    var zone = zoneSentences(text);
    return zone.length
      ? sentences(text)
          .filter(function (s) {
            return zone.indexOf(s) < 0;
          })
          .join(' ')
      : text;
  }
  /* 01-02 망령 「반사뎀 5뎀인지 10뎀인지 헷갈린거애오」: 「나와 인접한 채 차례를 시작하거나 끝내는 적은 N 피해」(영어 원문) → 나를 따라다니는 폭발 1 영역.
   * 「나를 명중시키거나 빗나간 적」 은 맵툴이 때를 모르니 눈에 보이는 메모로 둔다. 행동을 쓰거나 조건이 더 붙은 문장은 읽지 않는다 */
  var AURA = /\b(?:any|each) (enemy|creature) (?:that )?(start|end)s (?:its|his or her|their) turn adjacent to you\b/,
    AURA_NOT = /ongoing|extra|bloodied|only if|able to|you can|moves away|other than/;
  function aura(text, name, before) {
    var out = [];
    String(text || '')
      .split(/(?<=\.)\s+/)
      .forEach(function (raw) {
        var s = raw.toLowerCase().replace(/(takes) ((?:\w+ (?:and \w+ )?)?)damage equal to ([^.,]+?)(?=[.,]| and | if |$)/, '$1 $3 $2damage'),
          m = AURA.exec(s),
          dmg = m && !AURA_NOT.test(s) ? damageOf(s, false) : '';
        if (!dmg) return;
        var dur = /stance|form/.test(s) ? ' 조우' : durOf(s, false),
          zone = [
            '영역 ' +
              (String(name || '')
                .replace(/[|\n]/g, ' ')
                .trim() || '두른 기운') +
              dur,
            '폭발 1',
            m[1] === 'enemy' ? '적' : '나빼고',
            '따라감',
            (m[2] === 'start' ? '시작' : '끝') + ': ' + dmg
          ].join(' | ');
        if (root.D4EFx.parse(zone, false).errs.length) return;
        out.push((before || '') + zone);
        if (/hits (?:or misses )?you/.test(s))
          out.push(
            (before || '') + '기타 나를 공격한 적은 ' + dmg.replace(/^피해 (\S+)(?: (\S+))?$/, '$2 피해 $1').trim() + ' 자신' + (dur || ' 내다음턴끝')
          );
      });
    return out;
  }
  root.D4EFxZone = { read: read, strip: strip, aura: aura };
  if (typeof module !== 'undefined') module.exports = root.D4EFxZone;
})(typeof window !== 'undefined' ? window : globalThis);
