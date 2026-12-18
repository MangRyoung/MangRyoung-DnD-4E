/* ── 조각 00_head.js — 도우미 · 상태 · 섹션 틀 ── */
/* 4판 캐릭터 제작기 화면. 룰 데이터 글은 영어 그대로 보여 주고, 화면 글은 한국어. */
(function () {
  'use strict';
  var E = window.D4E,
    $ = D4EUtil.$,
    lc = D4EUtil.lc,
    esc = D4EUtil.esc;
  var db = null,
    chars = {},
    cur = null,
    res = null;
  var vocabCache = {};

  var TYPE_KO = {
    'Race': '종족',
    'Class': '클래스',
    'Feat': '재주',
    'Power': '파워',
    'Skill Training': '기술 숙련',
    'Class Feature': '클래스 특성',
    'Racial Trait': '종족 특성',
    'Homebrew Feature': '홈브류 특성',
    'Race Ability Bonus': '종족 능력치 보너스',
    'Language': '언어',
    'Deity': '신앙',
    'Background': '배경',
    'Background Choice': '배경 혜택',
    'Theme': '테마',
    'Build': '빌드',
    'Gender': '성별',
    'Alignment': '성향',
    'Paragon Path': '패러곤 경로',
    'Epic Destiny': '에픽 운명',
    'Proficiency': '숙련',
    'Hybrid Class': '하이브리드 클래스',
    'Familiar': '패밀리어',
    'Companion': '동료',
    'Domain': '권역',
    'Skill Specialization': '기술 특화',
    'Arma': '아르마'
  };
  var AB_KO = { Strength: '근력', Constitution: '건강', Dexterity: '민첩', Intelligence: '지능', Wisdom: '지혜', Charisma: '매력' };
  var typeKo = function (t) {
    var m = /^(Companion )?Ability Increase \(Level (\d+)\)$/.exec(t);
    if (m) return (m[1] ? '동료 ' : '') + '능력치 올리기 (' + m[2] + '레벨)';
    return TYPE_KO[t] || t;
  };
  var selLabel = function (s) {
    var m = /^Power (Encounter|Daily|Utility|At-Will) (\d+)$/.exec(s.name || '');
    if (m) return { Encounter: '조우', Daily: '일일', Utility: '활용', 'At-Will': '무제한' }[m[1]] + ' 파워 (' + m[2] + '레벨)';
    return typeKo(s.type) + (s.name ? ' · ' + s.name : '');
  };
  var selLabel0 = selLabel;
  selLabel = function (s) {
    return selLabel0(s) + (s.swap ? ' 교체' : '');
  };
  /* 이름 번역: 「한국어 (English)」. 번역표에 없으면 영어 그대로. */
  /* 팀 용어집(영어 → 한국어). 클래스 · 기술 이름과 카드의 칸 이름에 먼저 쓴다. */
  var gloss = function (en) {
    var G = gloss.map;
    if (!G || gloss.src !== D4EHouse.glossary()) {
      G = gloss.map = {};
      gloss.src = D4EHouse.glossary();
      gloss.src.forEach(function (p) {
        G[lc(p[0])] = p[1];
      });
    }
    return G[lc(en)] || '';
  };
  var koName0 = function (type, name) {
    if (/^(Class|Skill|Skill Training)$/.test(type || '')) {
      var g = gloss(name);
      if (g) return g;
    }
    return koName1(type, name);
  };
  var koName = function (type, name) {
    return koName0(type, name);
  };
  var koName1 = function (type, name) {
    var K = window.D4E_KO || {},
      m = /Ability Increase|Race Ability Bonus|Ability Score/.test(type || '') ? K['Race Ability Bonus'] : K[type];
    return m && m[name] ? m[name] : '';
  };

  /* 선행 조건(Prereqs 글)을 풀어 본다. 반환: 'ok' 맞음 · 'no' 안 맞음 · 'unk' 풀지 못함(직접 확인). */
  var AB_SHORT = { str: 'strength', con: 'constitution', dex: 'dexterity', int: 'intelligence', wis: 'wisdom', cha: 'charisma' };
  function prereq(e, r, level) {
    var text = e && e.pre;
    if (!text) return 'ok';
    if (!r._names) {
      r._names = {};
      for (var k in r.owned) {
        var o = r.owned[k];
        r._names[lc(o.n)] = 1;
        r._names[lc(o.n + ' ' + o.t)] = 1;
        r._names[lc(k)] = 1;
      }
    }
    var has = function (n) {
      return !!r._names[lc(n)];
    };
    function one(c) {
      c = lc(c)
        .replace(/^\(|\)$/g, '')
        .trim()
        .replace(/\.$/, '')
        .replace(/^you must (?:be trained in|have training in) /, 'trained in ');
      if (!c || c.charAt(0) === '~') return 'ok'; /* 활용 파워의 "You must be trained in Endurance." */
      if (/unselectable|not selectable/.test(c)) return 'no';
      var neg = false;
      while (c.charAt(0) === '!') {
        neg = !neg;
        c = c.slice(1).trim();
      }
      var res, m;
      if ((m = /^(\d+)(?:st|nd|rd|th)?[- ]level$/.exec(c)) || (m = /^level (\d+)$/.exec(c))) res = level >= +m[1];
      else if ((m = /^(heroic|paragon|epic)(?: tier)?$/.exec(c))) res = level >= { heroic: 1, paragon: 11, epic: 21 }[m[1]];
      else if ((m = /^(str|strength|con|constitution|dex|dexterity|int|intelligence|wis|wisdom|cha|charisma) (\d+)$/.exec(c)))
        res = (r.stats[AB_SHORT[m[1]] || m[1]] || 10) >= +m[2];
      else if ((m = /^(?:trained in|training in) (.+)$/.exec(c))) {
        var sk = m[1].replace(/ skill$/, '');
        if (db.byName[sk]) res = (r.stats[sk + ' trained'] || 0) > 0;
      } else if (/^id_/.test(c)) res = has(c); /* 요소 id 로 적힌 조건(특정 파워 · 클래스 · 하이브리드 클래스): 가졌는지만 보면 된다 */
      else if (c === 'fighter weapon talent class feature' || c === 'fighter weapon talent')
        res = has('one-handed weapon talent') || has('two-handed weapon talent'); /* 데이터에서는 Fighter Talents 아래 두 갈래로 나뉘어 있다 */
      else if ((m = /^must worship (?:the )?(.+)$/.exec(c))) {
        if (has(m[1]) || has('the ' + m[1])) res = true;
        else if (db.byName[m[1]] || db.byName['the ' + m[1]]) res = false;
      } else if ((m = /^proficiency with (.+)$/.exec(c))) {
        var pw = m[1].replace(/s$/, ''),
          pa = pw.replace(/ armor$/, ''),
          psh = pa.replace(/ shield$/, ''),
          pn = ['weapon proficiency (' + pw + ')', 'armor proficiency (' + pa + ')', 'shield proficiency (' + psh + ')'],
          wpn = (db.byName[pw] || []).filter(function (x) {
            return x.t === 'Weapon';
          })[0];
        if (pn.some(has) || (wpn && has(lc((wpn.sp || {})['Weapon Category'])))) res = true;
        else if (
          wpn ||
          pn.some(function (x) {
            return db.byName[x];
          })
        )
          res = false;
      } else if ((m = /^can use (?:the |a |an )?(.+?) implements?$/.exec(c))) {
        var ip = 'implement proficiency (' + m[1].replace(/^ki focuses$/, 'ki focus').replace(/s$/, '') + ')',
          ip2 = 'implement proficiency (' + m[1] + ')';
        if (has(ip) || has(ip2)) res = true;
        else if (db.byName[ip] || db.byName[ip2]) res = false;
      } else {
        var names = [
          c,
          c.replace(/^any /, ''),
          c.replace(
            / (class feature|racial trait|racial power|regional background|countsasclass|class|race|power|feat|feature|theme|background)$/,
            ''
          ),
          c.replace(/^any (.+) class$/, '$1')
        ];
        for (var i = 0; i < names.length && res === undefined; i++) {
          if (has(names[i])) res = true;
        }
        /* 「shifter」처럼 종족 이름의 일부만 적힌 조건 */
        if (res === undefined && /^[a-z-]+$/.test(c)) {
          for (var rk in r.owned) if (r.owned[rk].t === 'Race' && lc(r.owned[rk].n).split(/[ ,]+/).indexOf(c) >= 0) res = true;
        }
        if (res === undefined)
          for (var j = 0; j < names.length && res === undefined; j++) {
            if (db.byName[names[j]]) res = false;
          }
      }
      if (res === undefined) return 'unk';
      return res !== neg ? 'ok' : 'no';
    }
    var out = 'ok',
      parts = String(text).split(/[;,]/);
    for (var p = 0; p < parts.length; p++) {
      var ors = parts[p].split(/ or /i),
        best = 'no';
      for (var q = 0; q < ors.length; q++) {
        var v = one(ors[q]);
        if (v === 'ok') {
          best = 'ok';
          break;
        }
        if (v === 'unk') best = 'unk';
      }
      if (best === 'no') return 'no';
      if (best === 'unk') out = 'unk';
    }
    return out;
  }
  var PRE_BADGE = { no: '<span class="badge bad">조건 미달</span>', unk: '<span class="badge unk">조건 확인</span>', ok: '' };

  /* 접고 펴는 구역. 접은 상태는 이 브라우저에 기억한다. */
  var secState = {};
  try {
    secState = JSON.parse(localStorage.getItem('d4e_sec') || '{}');
  } catch (e) {}
  function sec(key, title, body, defOpen) {
    var open = key in secState ? secState[key] : defOpen !== false;
    return (
      '<details class="sec" data-sec="' +
      key +
      '"' +
      (open ? ' open' : '') +
      '><summary>' +
      title +
      '</summary><div class="secb">' +
      body +
      '</div></details>'
    );
  }
  document.addEventListener(
    'toggle',
    function (ev) {
      var d = ev.target;
      if (d && d.classList && d.classList.contains('sec')) {
        secState[d.getAttribute('data-sec')] = d.open;
        localStorage.setItem('d4e_sec', JSON.stringify(secState));
      }
    },
    true
  );
  document.querySelectorAll('details.bsec').forEach(function (d) {
    var k = d.getAttribute('data-sec');
    if (k in secState) d.open = secState[k];
  });
  var nm = function (e) {
    if (!e) return '';
    var k = koName(e.t, e.n);
    return k ? k + ' (' + e.n + ')' : e.n;
  };
  var status = function (t) {
    $('status').textContent = t || '';
  };
  /* 화면 아래에 잠깐 뜨는 알림 — 머리의 상태 글은 화면을 내리면 안 보여서 */
  var toastT = 0,
    toast = function (t, bad) {
      var b = $('toast');
      if (!b) {
        b = document.createElement('div');
        b.id = 'toast';
        document.body.appendChild(b);
      }
      b.textContent = t;
      b.className = 'toast on' + (bad ? ' bad' : '');
      clearTimeout(toastT);
      toastT = setTimeout(function () {
        b.className = 'toast';
      }, 3500);
    };

