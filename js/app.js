/* ⚠ 만들어지는 파일 — js/app/ 의 조각을 고치고 `node tools/parts.js` 로 다시 만든다. 이 파일을 직접 고치면 다음에 만들 때 사라진다. */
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

  /* ── 조각 01_store_sync.js — 보관 · 내 시트 자동 저장 · 기기 사이 맞추기 ── */
  /* ---------- 보관 ---------- */
  /* ---------- 내 시트 자동 저장 · 기기 사이 맞추기 ----------
   * 서명한 사람의 시트는 고칠 때마다 공유 DB 에 저절로 올라가고(잠깐 뒤에 한 번), 다른 기기에서 같은 서명으로 들어오면 내려받는다.
   * ch.mt = 내용이 마지막으로 바뀐 때, ch.sy = 마지막으로 DB 와 맞춘 때, ch.pub = 팀 시트에 보이게 올렸는지, ch.foreign = 남의 시트를 가져온 것(저절로 올리지 않음).
   * DB 문서의 priv:true 는 「내 보관용」 — 팀 시트 탭에는 안 보인다. */
  var SNAP = {},
    REMOTE = {},
    upTimer = 0,
    syncing = false;
  var sig = function (ch) {
    var o = Object.assign({}, ch);
    ['mt', 'sy', 'fat', 'fmt', 'fimg', 'fv', 'old'].forEach(function (k) {
      delete o[k];
    });
    return JSON.stringify(o);
  };
  /* 시트 보관 (2026-11-30 망령 님 「4판 제작기는 저장 공간을 분리하는 게 낫지 않아?」): localStorage 는 mangryoung.github.io 의 모든 도구가 5MB 를 나눠 쓰므로,
   * 캐릭터는 IndexedDB(d4e / kv / 'chars') 에 둔다 — 같은 주소라도 localStorage 와 칸이 따로이고 훨씬 크다. 처음 한 번 localStorage 의 d4e_chars 를 옮기고 지운다.
   * IndexedDB 를 못 쓰는 브라우저(일부 사생활 보호 창)는 예전처럼 localStorage. */
  var KV = (function () {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (ok, no) {
        try {
          var r = indexedDB.open('d4e', 1);
          r.onupgradeneeded = function () {
            r.result.createObjectStore('kv');
          };
          r.onsuccess = function () {
            ok(r.result);
          };
          r.onerror = function () {
            no(r.error);
          };
          r.onblocked = function () {
            no(new Error('blocked'));
          };
        } catch (e) {
          no(e);
        }
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (d) {
        return new Promise(function (ok, no) {
          var t = d.transaction('kv', mode),
            st = t.objectStore('kv'),
            out;
          var rq = fn(st);
          if (rq)
            rq.onsuccess = function () {
              out = rq.result;
            };
          t.oncomplete = function () {
            ok(out);
          };
          t.onerror = function () {
            no(t.error);
          };
          t.onabort = function () {
            no(t.error || new Error('abort'));
          };
        });
      });
    }
    return {
      get: function (k) {
        return tx('readonly', function (st) {
          return st.get(k);
        });
      },
      set: function (k, v) {
        return tx('readwrite', function (st) {
          return st.put(v, k);
        });
      }
    };
  })();
  var useIdb = false;
  async function loadChars() {
    var got = null;
    try {
      got = await KV.get('chars');
      useIdb = true;
    } catch (e) {
      useIdb = false;
    }
    if (got && typeof got === 'object') {
      chars = got;
      if (localStorage.getItem('d4e_chars') != null) localStorage.removeItem('d4e_chars');
    } else {
      try {
        chars = JSON.parse(localStorage.getItem('d4e_chars') || '{}');
      } catch (e) {
        chars = {};
      }
      if (useIdb) {
        try {
          await KV.set('chars', JSON.parse(JSON.stringify(chars)));
          localStorage.removeItem('d4e_chars');
        } catch (e) {
          useIdb = false;
        }
      }
    }
    Object.keys(chars).forEach(function (k) {
      SNAP[k] = sig(chars[k]);
    });
  }
  /* 저장 공간 (2026-11-30): 브라우저 저장 공간은 mangryoung.github.io 의 모든 도구(제작기 · 웹툴 · 세션 노트 · 4판)가 함께 쓴다(크롬 약 5MB).
   * 가득 차면 ① 공유 DB 에 이미 있는 그림(남의 시트, 다 맞춘 내 시트의 포트 · 토큰 · 스탠딩 · 컷신)을 빼고 저장 → 다음에 열 때 DB 에서 다시 채움(_img)
   * ② 그래도 안 되면 무엇이 얼마나 쓰는지 보여 주고, 다시 받으면 되는 캐시만 비울 수 있게 한다. */
  var IMGK = ['port', 'tok', 'face', 'stand', 'cut'].concat(D4EForms.KEYS);
  function trySet(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  }
  function hasImg(c) {
    return IMGK.some(function (f) {
      return c[f];
    });
  }
  function restoreImg(loc, d) {
    if (!loc || !loc._img || !d) return false;
    IMGK.forEach(function (f) {
      if (!loc[f] && d[f]) loc[f] = d[f];
    });
    delete loc._img;
    delete loc.fimg;
    SNAP[loc.id] = sig(loc);
    return true;
  }
  /* 가져온 남의 시트(foreign)의 그림: 내가 바꾸지 않았으면 팀 그림을 따라간다 (2026-12-16 — GM 브라우저에 남은 옛 사본이 흐린 옛 그림으로 내보내지던 것).
   * loc.fimg = 가져왔을 때의 그림 표. */
  function imgMark(c) {
    return IMGK.map(function (f) {
      var v = c[f] || '';
      return v.length + ':' + v.substr(v.length >> 1, 12);
    }).join('|');
  }
  function followImg(loc, d) {
    if (loc.fimg && loc.fimg !== imgMark(loc)) return 0;
    var before = imgMark(loc);
    IMGK.forEach(function (f) {
      loc[f] = d[f] || '';
    });
    loc.fimg = imgMark(loc);
    return before === loc.fimg ? 0 : 1;
  }
  /* 남의 시트를 팀 판과 맞춘 때를 적는다. 이 뒤로 고친 것만 「고쳤다」로 친다 */
  function markForeign(loc, at) {
    loc.fat = at;
    loc.fmt = loc.mt || 0;
    loc.fimg = imgMark(loc);
    loc.fv = 2;
  }
  /* 12-16 전에 가져온 사본(fv 없음)은 「고쳤다」 표를 믿을 수 없다. 한 번만 팀 판으로 맞추고, 내용이 달랐으면 전 것을 loc.old 에 남긴다(「버전」 단추로 되돌림) */
  function alignOld(loc, d, at) {
    var was = JSON.parse(JSON.stringify(loc)),
      team = applyDoc({}, d),
      rest = ['name', 'team', 'tr', 'bio'],
      same =
        sameSnap(snapOf(loc), snapOf(team)) &&
        rest.every(function (k) {
          return sameSnap([loc[k]], [team[k]]);
        });
    delete was.old;
    applyDoc(loc, d);
    markForeign(loc, at);
    if (same) return 0;
    loc.old = { at: Date.now(), ch: was };
    return 1;
  }
  var fullWarned = 0;
  var idbQ = Promise.resolve();
  function saveRaw() {
    if (cur) trySet('d4e_cur', cur.id);
    if (useIdb) {
      var snap;
      try {
        snap = JSON.parse(JSON.stringify(chars));
      } catch (e) {
        snap = null;
      }
      if (snap) {
        idbQ = idbQ
          .then(function () {
            return KV.set('chars', snap);
          })
          .catch(function (e) {
            useIdb = false;
            toast('시트를 이 브라우저(IndexedDB)에 저장하지 못해 예전 방식으로 저장해요: ' + ((e && e.message) || e), true);
            saveRaw();
          });
        return;
      }
    }
    if (!trySet('d4e_chars', JSON.stringify(chars))) {
      var slim = {};
      Object.keys(chars).forEach(function (k) {
        var c = chars[k];
        if (c && (c.foreign || (c.sy && (c.mt || 0) <= c.sy)) && hasImg(c)) {
          var o = Object.assign({}, c);
          IMGK.forEach(function (f) {
            o[f] = '';
          });
          o._img = 1;
          slim[k] = o;
        } else slim[k] = c;
      });
      if (!trySet('d4e_chars', JSON.stringify(slim))) {
        if (Date.now() - fullWarned > 60000) {
          fullWarned = Date.now();
          storageFull();
        }
      }
    }
    if (cur) trySet('d4e_cur', cur.id);
  }
  function storageFull() {
    var tool = function (k) {
      return /^claude|^ganyu/.test(k)
        ? 'Claude 작업 백업'
        : /^d4e/.test(k)
          ? '4판 제작기'
          : /^om_|^mk_/.test(k)
            ? '웹툴'
            : /^nt_/.test(k)
              ? '세션 노트'
              : /^mkm|^mkdg/.test(k)
                ? '망켓몬 제작기'
                : /^mtl/.test(k)
                  ? '로그 정리기'
                  : '그 밖';
    };
    var isCache = function (k) {
        return /cache/i.test(k);
      },
      isBk = function (k) {
        return /^claude|^ganyu/.test(k);
      };
    var by = {},
      tot = 0,
      cache = 0,
      bk = 0,
      keys = [];
    for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    keys.forEach(function (k) {
      var n = (k.length + (localStorage.getItem(k) || '').length) * 2;
      tot += n;
      by[tool(k)] = (by[tool(k)] || 0) + n;
      if (isCache(k)) cache += n;
      if (isBk(k)) bk += n;
    });
    var mb = function (n) {
      return (n / 1048576).toFixed(2) + 'MB';
    };
    var old = document.getElementById('d4eFull');
    if (old) old.remove();
    var w = document.createElement('div');
    w.id = 'd4eFull';
    w.className = 'd4e-full';
    w.innerHTML =
      '<div class="d4e-full-box"><h3>브라우저 저장 공간이 가득 찼어요</h3><p class="hint">mangryoung.github.io 의 도구들이 저장 공간 하나(크롬 약 5MB)를 같이 써요. 서명한 4판 시트는 공유 DB 에도 저장되지만, 지금은 이 브라우저에 저장이 안 되고 있어요. 서명하지 않은 시트는 여기에만 있으니 꼭 비워 주세요.</p>' +
      '<table>' +
      Object.keys(by)
        .sort(function (x, y) {
          return by[y] - by[x];
        })
        .map(function (t) {
          return '<tr><td>' + t + '<i style="width:' + Math.max(1, Math.round((100 * by[t]) / tot)) + '%"></i></td><td>' + mb(by[t]) + '</td></tr>';
        })
        .join('') +
      '<tr><td><b>합계</b></td><td><b>' +
      mb(tot) +
      '</b></td></tr></table>' +
      '<div class="d4e-full-bt">' +
      (cache ? '<button class="mini" data-fz="cache">캐시 비우기 (' + mb(cache) + ') — 다시 받으면 되는 것만</button>' : '') +
      (bk ? '<button class="mini ghost" data-fz="bk">Claude 작업 백업 지우기 (' + mb(bk) + ')</button>' : '') +
      '<button class="mini ghost" data-fz="x">닫기</button></div></div>';
    w.onclick = function (ev) {
      var b = ev.target.closest('[data-fz]');
      if (!b && ev.target !== w) return;
      var m = b ? b.getAttribute('data-fz') : 'x';
      if (m === 'cache' || m === 'bk') {
        if (m === 'bk' && !confirm('예전에 Claude 가 작업하며 이 브라우저에 남긴 되돌리기용 백업이에요. 지울까요?')) return;
        keys.forEach(function (k) {
          if (m === 'cache' ? isCache(k) : isBk(k)) localStorage.removeItem(k);
        });
        w.remove();
        fullWarned = 0;
        saveRaw();
        toast(m === 'cache' ? '캐시를 비웠어요. 각 도구가 다음에 열릴 때 다시 받아요' : 'Claude 작업 백업을 지웠어요');
        return;
      }
      w.remove();
    };
    document.body.appendChild(w);
  }
  function saveChars() {
    if (cur && chars[cur.id] === cur) {
      var g = sig(cur);
      if (SNAP[cur.id] !== g) {
        SNAP[cur.id] = g;
        cur.mt = Date.now();
        queueUp();
      }
    }
    saveRaw();
  }
  function syncNote(t, bad) {
    var el = document.getElementById('syncState');
    if (el) {
      el.textContent = t || '';
      el.className = 'hint syncst' + (bad ? ' bad' : '');
    }
  }
  function canAuto(ch) {
    if (!ME.hash || !ch || ch.foreign) return false;
    if (!REMOTE[ch.id] && ch.name === '새 캐릭터' && !Object.keys(ch.choices || {}).length) return false;
    /* 아직 손대지 않은 빈 시트는 올리지 않는다 */ var rm = REMOTE[ch.id];
    return !(rm && rm.ownerHash && rm.ownerHash !== ME.hash);
  }
  function queueUp() {
    clearTimeout(upTimer);
    if (!canAuto(cur)) {
      syncNote(
        ME.hash
          ? cur && cur.foreign
            ? '남의 시트예요 · 「팀에 올리기」를 눌러야 반영돼요'
            : ''
          : '서명하면 저절로 저장돼서 다른 기기에서도 이어 할 수 있어요'
      );
      return;
    }
    syncNote('저장 대기 중…');
    upTimer = setTimeout(pushCur, 2500);
  }
  function docOf(ch, r) {
    return D4EForms.copy(
      {
        name: ch.name,
        owner: ME.name,
        ownerHash: ME.hash,
        team: ch.team || '',
        set: ch.set || '',
        port: ch.port || '',
        tok: ch.tok || '',
        face: ch.face || '',
        stand: ch.stand || '',
        cut: ch.cut || '',
        hidePw: ch.hidePw || [],
        abPick: ch.abPick || {},
        fx: ch.fx || {},
        sumImg: ch.sumImg || {},
        level: ch.level,
        abilities: ch.abilities,
        choices: ch.choices,
        eq: ch.eq || {},
        equip: ch.equip || [],
        grants: ch.grants || [],
        tr: ch.tr || {},
        ed: ch.ed || {},
        hb: ch.hb || [],
        hbx: ch.hbx || [],
        st: ch.st || [],
        pg: ch.pg || {},
        bio: ch.bio || {},
        vers: ch.vers || [],
        abMode: ch.abMode || '',
        setInit: ch.setInit || '',
        sum: summary(ch, r),
        priv: !ch.pub,
        at: Date.now()
      },
      ch
    );
  }
  function applyDoc(n, d) {
    n.name = d.name || '';
    n.level = d.level || 1;
    n.port = d.port || '';
    n.tok = d.tok || '';
    n.face = d.face || '';
    n.stand = d.stand || '';
    n.cut = d.cut || '';
    D4EForms.copy(n, d);
    n.hidePw = (d.hidePw || []).slice();
    n.abPick = Object.assign({}, d.abPick);
    n.abilities = Object.assign({}, d.abilities || {});
    n.choices = JSON.parse(JSON.stringify(d.choices || {}));
    n.eq = JSON.parse(JSON.stringify(d.eq || {}));
    n.equip = (d.equip || []).slice();
    n.grants = (d.grants || []).slice();
    n.set = d.set || '';
    n.setInit = d.setInit || n.set;
    if (d.abMode) n.abMode = d.abMode;
    n.team = d.team || '';
    n.tr = JSON.parse(JSON.stringify(d.tr || {}));
    n.ed = JSON.parse(JSON.stringify(d.ed || {}));
    n.hb = (d.hb || []).slice();
    n.hbx = JSON.parse(JSON.stringify(d.hbx || []));
    n.st = JSON.parse(JSON.stringify(d.st || []));
    n.pg = JSON.parse(JSON.stringify(d.pg || {}));
    n.fx = JSON.parse(JSON.stringify(d.fx || {}));
    n.sumImg = Object.assign({}, d.sumImg);
    n.bio = JSON.parse(JSON.stringify(d.bio || {}));
    n.vers = JSON.parse(JSON.stringify(d.vers || []));
    n.owner = d.owner || '';
    return n;
  }
  /* 덮어쓰기 막기 (2026-11-29): 시트를 통째로 올리기 때문에, 내가 창을 열어 둔 사이 GM 이 넣은 홈브류 · 자동화 구문이 내 저장에 지워지던 것.
   * 올리기 직전에 DB 판을 읽어, 내 마지막 맞춤(sy)보다 새것이면 거기에만 있는 구문(fx 열쇠)과 홈브류 항목(hbx id)을 내 것에 합친다. 같은 열쇠는 내 것이 이긴다. */
  function mergeRemote(ch, rd) {
    if (!ch || !rd || (rd.at || 0) <= (ch.sy || 0)) return 0;
    var n = 0;
    ch.fx = ch.fx || {};
    ch.hbx = ch.hbx || [];
    Object.keys(rd.fx || {}).forEach(function (k) {
      if (!(k in ch.fx) && rd.fx[k]) {
        ch.fx[k] = rd.fx[k];
        n++;
      }
    });
    (rd.hbx || []).forEach(function (x) {
      if (
        x &&
        x.id &&
        !ch.hbx.some(function (y) {
          return y.id === x.id;
        })
      ) {
        ch.hbx.push(JSON.parse(JSON.stringify(x)));
        n++;
      }
    });
    ch.st = ch.st || [];
    (rd.st || []).forEach(function (x) {
      if (
        x &&
        x.id &&
        !ch.st.some(function (y) {
          return y.id === x.id || y.n === x.n;
        })
      ) {
        ch.st.push(JSON.parse(JSON.stringify(x)));
        n++;
      }
    });
    return n;
  }
  /* 12-22 망령 「목표는 무료로 운용하기 · 기능적 하자가 심각해지면 안 돼」(Supabase 전송량): 저절로 저장할 때마다 합칠 것을 보려고 DB 의 시트를 그림째(한 장 80 ~ 290KB) 다시 받고 있었다.
     합치기(mergeRemote)가 읽는 칸만 받는다(6 ~ 9KB). 그림을 되받아야 하는 시트(_img)만 통째로 */
  var PUSH_LITE = ['at', 'fx', 'hbx'];
  async function pushCur() {
    if (!db || !res || !cur || syncing || !canAuto(cur) || !D4EShare.ready()) return;
    var ch = cur,
      doc,
      mg = 0;
    try {
      syncNote('저장 중…');
      try {
        var rr = await D4EShare.get(ch.id, undefined, ch._img ? undefined : PUSH_LITE);
        restoreImg(ch, rr && rr.data);
        mg = mergeRemote(ch, rr && rr.data);
      } catch (e0) {}
      if (ch._img) {
        syncNote('그림을 DB 에서 다시 받는 중이라 잠깐 뒤에 저장해요', true);
        return;
      }
      doc = docOf(ch, res);
      await D4EShare.put(ch.id, doc);
      if (mg) {
        toast('다른 사람(GM)이 넣어 둔 홈브류 · 자동화 구문 ' + mg + '개를 합쳤어요');
        if (ch === cur)
          setTimeout(function () {
            try {
              rebuild();
            } catch (e1) {}
          }, 0);
      }
      ch.sy = doc.at;
      if ((ch.mt || 0) > doc.at) ch.mt = doc.at;
      ch.owner = ME.name;
      REMOTE[ch.id] = { ownerHash: ME.hash, at: doc.at };
      SNAP[ch.id] = sig(ch);
      saveRaw();
      syncNote('저장됨 ' + new Date(doc.at).toLocaleTimeString().replace(/:\d\d$/, '') + (ch.pub ? ' · 팀에 보임' : ' · 내 보관용'));
    } catch (e) {
      syncNote('저장하지 못했어요 (' + e.message + ')', true);
    }
  }
  /* 12-19 망령 「supa 용량 문제도 검토」: 맞추기는 먼저 모든 시트의 고친 때(at) · 주인만 받아 보고, 받아야 할 시트만 한 번에 통째로(그림째) 받는다.
     예전처럼 DB 에 두 번만 묻는다(내 시트 · 가져온 사본을 따로 물으면 첫 화면 그리기와 순서가 엇갈린다) */
  var SYNC_LITE = ['at', 'ownerHash', 'priv'];
  function needsFull(row) {
    var d = row.data || {},
      loc = chars[row.id],
      at = d.at || 0;
    if (d.ownerHash === ME.hash) return !loc || !!loc._img || (at > (loc.mt || 0) && at > (loc.sy || 0));
    return !!loc && (!!loc._img || (!!loc.foreign && !(loc.fv && at <= (loc.fat || 0))));
  }
  function rowIds(rows) {
    return rows.map(function (row) {
      return row.id;
    });
  }
  /* 서명한 뒤 · 시작할 때 · 창으로 돌아올 때: 내 시트를 DB 와 맞춘다. 더 새로운 쪽이 이긴다 */
  var lastSync = 0;
  async function syncDown(force) {
    if (!ME.hash || !D4EShare.ready() || syncing || (!force && Date.now() - lastSync < 20000)) return;
    syncing = true;
    lastSync = Date.now();
    try {
      var lite = (await D4EShare.list(undefined, '', SYNC_LITE)).filter(function (row) {
          return (row.data || {}).ownerHash === ME.hash || chars[row.id];
        }),
        full = await D4EShare.getMany(rowIds(lite.filter(needsFull))),
        aligned = 0,
        fresh = false,
        got = 0;
      lite.forEach(function (row) {
        var d = row.data || {},
          loc = chars[row.id];
        if (d.ownerHash !== ME.hash) return;
        REMOTE[row.id] = { ownerHash: d.ownerHash, at: d.at || 0 };
        if (loc && loc.pub == null) loc.pub = !d.priv;
      });
      full.forEach(function (row) {
        if ((row.data || {}).ownerHash !== ME.hash) return;
        var d = row.data || {},
          at = d.at || 0,
          loc = chars[row.id];
        REMOTE[row.id] = { ownerHash: d.ownerHash, at: at };
        restoreImg(loc, d);
        if (!loc) {
          loc = chars[row.id] = applyDoc({ id: row.id }, d);
          loc.mt = loc.sy = at;
          loc.pub = !d.priv;
          SNAP[row.id] = sig(loc);
          got++;
        } else if (at > (loc.mt || 0) && at > (loc.sy || 0)) {
          applyDoc(loc, d);
          loc.mt = loc.sy = at;
          loc.pub = !d.priv;
          delete loc.foreign;
          SNAP[row.id] = sig(loc);
          got++;
        } else if (loc.pub == null) loc.pub = !d.priv;
      });
      /* 남의 시트를 가져와 둔 것(foreign): 팀 판이 새로우면 따라간다. 내가 고치지 않았으면 통째로, 고쳤으면 팀에만 있는 홈브류 · 구문 · 개인 상태만 합친다 (2026-11-29) */
      var fl = Object.keys(chars).filter(function (k) {
        return chars[k] && (chars[k].foreign || chars[k]._img);
      });
      if (fl.length) {
        full.forEach(function (row) {
          var loc = chars[row.id],
            d = row.data || {},
            at = d.at || 0;
          restoreImg(loc, d);
          if (!loc || !loc.foreign || (loc.fv && at <= (loc.fat || 0))) return;
          if (!loc.fv) {
            aligned += alignOld(loc, d, at);
            fresh = fresh || loc === cur;
            SNAP[row.id] = sig(loc);
            got++;
            return;
          }
          var edited = loc.fat ? (loc.mt || 0) !== (loc.fmt || 0) : true;
          if (!edited) {
            applyDoc(loc, d);
            markForeign(loc, at);
            fresh = fresh || loc === cur;
            SNAP[row.id] = sig(loc);
            got++;
          } else {
            var sy0 = loc.sy;
            loc.sy = 0;
            var mg = mergeRemote(loc, d) + followImg(loc, d);
            loc.sy = sy0;
            loc.fat = at;
            SNAP[row.id] = sig(loc);
            if (mg) {
              got++;
            }
          }
        });
      }
      saveRaw();
      if (got) {
        if (db && !$('tab-edit').hidden) renderEdit();
        /* 다시 그리며 빠진 칸을 채운 것은 고친 것으로 치지 않는다 */
        if (fresh) {
          markForeign(cur, cur.fat);
          saveRaw();
        }
        toast(
          aligned
            ? '예전에 가져온 남의 시트 ' + aligned + '개를 팀 판으로 맞췄어요. 전 내용은 그 시트의 「버전」 단추에서 되돌릴 수 있어요'
            : '다른 기기에서 저장한 시트 ' + got + '개를 가져왔어요'
        );
      }
      syncing = false;
      if (cur && canAuto(cur) && (cur.mt || 0) > (cur.sy || 0)) queueUp();
      else if (cur && canAuto(cur) && cur.sy) syncNote('저장됨 · ' + (cur.pub ? '팀에 보임' : '내 보관용'));
      else queueUp();
    } catch (e) {
      syncing = false;
      syncNote('내 시트를 맞추지 못했어요 (' + e.message + ')', true);
    }
  }
  /* ── 조각 02_versions.js — 버전(같은 캐릭터의 여러 판) ── */
  /* ---------- 버전: 같은 캐릭터의 여러 판(10레벨 · 12레벨 …)을 시트 안에 보관 ----------
   * 보관하는 것은 레벨 · 능력치 · 고르기 · 장비 · 고친 파워 · 홈브류 · 패시브 · 세팅. 이름 · 포트 · 설정 · 번역 · 팀은 모든 버전이 같이 쓴다. */
  var VKEYS = ['level', 'abilities', 'abMode', 'choices', 'eq', 'abPick', 'equip', 'grants', 'ed', 'hb', 'hbx', 'st', 'pg', 'fx', 'set', 'setInit'];
  function snapOf(ch) {
    var o = {};
    VKEYS.forEach(function (k) {
      if (ch[k] != null) o[k] = JSON.parse(JSON.stringify(ch[k]));
    });
    return o;
  }
  /* 같은지 비교: 열쇠 순서(공유 DB 를 거치면 바뀜) · 빈 값 차이는 무시한다 */
  function stab(o) {
    if (Array.isArray(o)) return o.map(stab);
    if (o && typeof o === 'object') {
      var r = {};
      Object.keys(o)
        .sort()
        .forEach(function (k) {
          var v = stab(o[k]);
          if (v == null || v === '' || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length))
            return;
          r[k] = v;
        });
      return r;
    }
    return o;
  }
  function sameSnap(a, b) {
    return JSON.stringify(stab(a || {})) === JSON.stringify(stab(b || {}));
  }
  var AUTOV = /^불러오기 전 /;
  function isAuto(v) {
    return v.auto || AUTOV.test(v.label);
  }
  /* 자동 보관본 정리: 이름 붙인 버전과 같은 것은 지우고, 자동 보관본은 가장 새 것 하나만 남긴다 */
  function tidyVers() {
    var vs = cur.vers || [],
      named = vs.filter(function (v) {
        return !isAuto(v);
      }),
      autos = vs.filter(isAuto).sort(function (a, b) {
        return b.at - a.at;
      }),
      keep = [];
    autos.forEach(function (a) {
      if (keep.length) return;
      if (
        named.some(function (v) {
          return sameSnap(v.snap, a.snap);
        })
      )
        return;
      keep.push(a);
    });
    var before = vs.length;
    cur.vers = named.concat(keep);
    return before - cur.vers.length;
  }
  function verKeep(label, replace) {
    var vs = (cur.vers = cur.vers || []),
      sm = res ? summary(cur, res) : {},
      v = { label: label, at: Date.now(), level: cur.level, cls: sm.cls || '', race: sm.race || '', snap: snapOf(cur) };
    var i = vs.findIndex(function (x) {
      return x.label === label;
    });
    if (i >= 0) vs[i] = v;
    else vs.push(v);
    return v;
  }
  function verWhen(t) {
    var d = new Date(t);
    return d.getMonth() + 1 + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function renderVers() {
    var vs = (cur.vers || []).slice().sort(function (a, b) {
        return a.level - b.level || a.at - b.at;
      }),
      now = snapOf(cur);
    $('verTitle').textContent = '「' + (cur.name || '이름 없음') + '」 버전 ' + vs.length + '개';
    $('chVer').textContent = vs.length ? '버전 ' + vs.length : '버전';
    $('verName').value = cur.level + '레벨';
    $('verList').innerHTML = vs.length
      ? vs
          .map(function (v) {
            var same = sameSnap(v.snap, now);
            return (
              '<div class="vrow' +
              (same ? ' on' : '') +
              '"><div class="vinfo"><b>' +
              esc(v.label) +
              '</b>' +
              (same ? ' <span class="vnow">지금 시트</span>' : '') +
              '<small>' +
              v.level +
              '레벨' +
              (v.race || v.cls
                ? ' · ' +
                  esc(
                    [v.race, v.cls]
                      .filter(Boolean)
                      .map(function (x) {
                        return gloss(x) || x;
                      })
                      .join(' ')
                  )
                : '') +
              ' · ' +
              verWhen(v.at) +
              '</small></div>' +
              '<button data-vload="' +
              esc(v.label) +
              '"' +
              (same ? ' disabled' : '') +
              '>불러오기</button><button class="ghost" data-vover="' +
              esc(v.label) +
              '"' +
              (same ? ' disabled' : '') +
              ' title="지금 시트로 이 버전을 덮어써요">덮어쓰기</button><button class="ghost" data-vdel="' +
              esc(v.label) +
              '">지우기</button></div>'
            );
          })
          .join('')
      : '<p class="hint">아직 보관한 버전이 없어요. 위에서 이름을 붙여 저장해 보세요.</p>';
  }
  /* 팀 판으로 맞추기 전 사본(alignOld)과 지금 시트를 서로 바꾼다 */
  function swapOld() {
    var ask = '보관해 둔 사본(' + verWhen(cur.old.at) + ')으로 바꿀까요?\n지금 내용은 대신 보관되니 다시 바꿀 수 있어요.';
    if (!confirm(ask)) return;
    var was = JSON.parse(JSON.stringify(cur)),
      back = cur.old.ch;
    delete was.old;
    applyDoc(cur, back);
    cur.old = { at: Date.now(), ch: was };
    saveChars();
    renderEdit();
    toast('보관해 둔 사본으로 바꿨어요. 「팀에 올리기」를 눌러야 팀에 반영돼요');
  }
  function openVers() {
    if (cur.foreign && cur.old) return swapOld();
    if (cur.foreign) {
      toast('남의 시트는 버전을 만들 수 없어요', true);
      return;
    }
    var gone = tidyVers();
    if (gone) {
      saveChars();
      toast('겹친 자동 보관본 ' + gone + '개를 정리했어요');
    }
    renderVers();
    $('verBox').hidden = false;
  }
  function wireVers() {
    $('chVer').onclick = openVers;
    $('verClose').onclick = function () {
      $('verBox').hidden = true;
    };
    $('verBox').onclick = function (ev) {
      if (ev.target === $('verBox')) $('verBox').hidden = true;
    };
    $('verSave').onclick = function () {
      var l = $('verName').value.trim();
      if (!l) {
        toast('버전 이름을 적어 주세요', true);
        return;
      }
      if (
        (cur.vers || []).some(function (x) {
          return x.label === l;
        }) &&
        !confirm('「' + l + '」 버전이 이미 있어요. 지금 시트로 덮어쓸까요?')
      )
        return;
      verKeep(l);
      saveChars();
      renderVers();
      toast('「' + l + '」 버전으로 보관했어요');
    };
    $('verList').onclick = function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      var vs = cur.vers || [];
      var l = b.getAttribute('data-vload') || b.getAttribute('data-vover') || b.getAttribute('data-vdel'),
        v = vs.find(function (x) {
          return x.label === l;
        });
      if (!v) return;
      if (b.hasAttribute('data-vdel')) {
        if (!confirm('「' + l + '」 버전을 지울까요?')) return;
        cur.vers = vs.filter(function (x) {
          return x !== v;
        });
        saveChars();
        renderVers();
        return;
      }
      if (b.hasAttribute('data-vover')) {
        if (!confirm('「' + l + '」 버전을 지금 시트로 덮어쓸까요?')) return;
        verKeep(l);
        saveChars();
        renderVers();
        toast('「' + l + '」 버전을 덮어썼어요');
        return;
      }
      var now = snapOf(cur),
        kept = vs.some(function (x) {
          return sameSnap(x.snap, now);
        }),
        auto = '';
      if (!kept) {
        auto = '불러오기 전 ' + verWhen(Date.now());
        cur.vers = vs.filter(function (x) {
          return !isAuto(x);
        });
        verKeep(auto).auto = true;
      }
      VKEYS.forEach(function (k) {
        delete cur[k];
      });
      Object.assign(cur, JSON.parse(JSON.stringify(v.snap)));
      saveChars();
      renderEdit();
      renderVers();
      toast('「' + l + '」 버전을 불러왔어요' + (auto ? ' · 하던 시트는 「' + auto + '」로 보관했어요' : ''));
    };
  }
  function newChar() {
    var id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var ch = {
      id: id,
      name: '새 캐릭터',
      level: 1,
      choices: {},
      abilities: { Strength: 10, Constitution: 10, Dexterity: 10, Intelligence: 10, Wisdom: 10, Charisma: 8 }
    };
    chars[id] = ch;
    return ch;
  }

  /* ── 조각 03_summary.js — 요약(공유 문서 · 목록용) ── */
  /* ---------- 요약 (공유 문서 · 목록용) ---------- */
  function ownedOf(r, type) {
    var o = [];
    for (var k in r.owned) if (r.owned[k].t === type) o.push(r.owned[k]);
    return o;
  }
  function pwCount(list) {
    var c = { at: 0, enc: 0, day: 0, util: 0 };
    list.forEach(function (p) {
      if (p && p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && p.n !== 'Second Wind') c[usageClass(p)]++;
    });
    return c;
  }
  /* 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」: 룰 데이터가 없는 세션 노트가 그대로 보여 줄 한국어 이름표
     pw = [{n 이름, u 'at'|'enc'|'day'|'util', w 다시 차는 때(활용도 at|enc|day), l 레벨}] · ab = 능력치 여섯 · sk = [{k 영어 이름, n 이름, v 보너스, t 숙련}] */
  function summaryKo(ch, r) {
    var tr = shTr(ch.tr);
    var name = function (e) {
      var t = e && tr[e.id];
      return e ? (t && t.n) || koName(e.t, e.n) || e.n : '';
    };
    var one = function (type) {
      return name(ownedOf(r, type)[0]);
    };
    var cls = ownedOf(r, 'Class')[0],
      role = String((cls && cls.sp && cls.sp['Role']) || '')
        .split(/[.:]/)[0]
        .trim();
    return {
      race: one('Race'),
      cls: one('Class'),
      path: one('Paragon Path'),
      epic: one('Epic Destiny'),
      role: role ? koName('Role', role) || role : '',
      feats: ownedOf(r, 'Feat').map(name),
      pw: ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
        .map(function (p) {
          return { n: name(p), u: usageClass(p), w: USE_CL[usageOrder(p)], l: parseInt(p.sp['Level'], 10) || 0 };
        }),
      ab: E.ABILITIES.map(function (a) {
        return r.stats[lc(a)] || 10;
      }),
      sk: (db.byType['Skill'] || []).map(function (sk) {
        return { k: sk.n, n: koName('Skill', sk.n) || sk.n, v: r.stats[lc(sk.n)] || 0, t: (r.stats[lc(sk.n + ' trained')] || 0) > 0 ? 1 : 0 };
      })
    };
  }
  function summary(ch, r) {
    var one = function (t) {
      var a = ownedOf(r, t);
      return a.length ? a[0].n : '';
    };
    var s = r.stats;
    return {
      race: one('Race'),
      cls: one('Class'),
      level: ch.level,
      hp: s['hit points'] || 0,
      surges: s['healing surges'] || 0,
      ac: s['ac'] || 0,
      fort: s['fortitude defense'] || 0,
      ref: s['reflex defense'] || 0,
      will: s['will defense'] || 0,
      speed: s['speed'] || 0,
      init: s['initiative'] || 0,
      powers: ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
        .map(function (p) {
          return p.n;
        }),
      feats: ownedOf(r, 'Feat').map(function (f) {
        return f.n;
      }),
      pw: pwCount(
        ownedOf(r, 'Power').filter(function (p) {
          return !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
      ),
      hsv: Math.floor((s['hit points'] || 0) / 4) + (s['healing surge value'] || 0),
      role: ((ownedOf(r, 'Class')[0] || {}).sp || {})['Role'] || '',
      path: one('Paragon Path'),
      epic: one('Epic Destiny'),
      arma: armaSum(ch),
      ko: summaryKo(ch, r)
    };
  }

  /* ── 조각 04_translate.js — 번역 · 용어집 · 번역 칸 ── */
  /* ---------- 번역 ----------
   * (1) 용어 자동 번역: 카드의 글에서 팀 용어집의 영어 용어를 한국어로 바꿔 보여 준다. 화면에서만 바꾸고 저장하지 않는다.
   * (2) 내 번역: 캐릭터마다 자기 시트의 파워 · 물품에 칸별로 번역을 적는다. ch.tr[id] = {n 이름, fl 플레이버, body 설명, f:{칸: 글}}.
   * 카드마다 「번역 | 원문」 탭으로 바꿔 본다. */
  /* 공용 번역: 요소 id 기준으로 공유 DB(kind = dnd4e_tr)에 둔다. 서명한 팀원이면 누구나 도감에서 쓴다.
   * 시트의 번역 묶음(ch.tr)은 이 묶음을 「밑바탕」으로 삼는다(프로토타입) — 시트에 자기 번역이 있으면 그것, 없으면 공용 번역이 보인다. 저장(JSON)에는 자기 것만 들어간다. */
  var SHTR = {},
    SHTR_KIND = 'dnd4e_tr',
    shLoaded = false;
  /* 기본 번역 묶음(data/tr-pack.json, 감우가 옮긴 히로익 파워 · 클래스 특성 · 마법 물품): 공용 번역의 밑바탕.
   * 보이는 순서는 시트의 자기 번역 → 공용 번역 → 기본 번역 → 용어 자동 번역. 공용 번역 DB(dnd4e_tr)에는 넣지 않는다. */
  var TRPACK = {};
  Object.setPrototypeOf(SHTR, TRPACK);
  async function loadTrPack() {
    try {
      var r = await fetch('data/tr-pack.json?v=' + ((document.querySelector('meta[name=d4e-version]') || {}).content || ''), { cache: 'no-cache' });
      if (!r.ok) return 0;
      var j = await r.json(),
        m = j && (j.tr || j);
      if (m && typeof m === 'object')
        Object.keys(m).forEach(function (k) {
          TRPACK[k] = m[k];
        });
      return Object.keys(TRPACK).length;
    } catch (e) {
      return 0;
    }
  }
  function packTr(id) {
    return !ownTr(SHTR, id) && Object.prototype.hasOwnProperty.call(TRPACK, id);
  }
  function shTr(o) {
    o = o || {};
    if (o !== SHTR && Object.getPrototypeOf(o) !== SHTR) Object.setPrototypeOf(o, SHTR);
    return o;
  }
  function ownTr(map, id) {
    return !!map && Object.prototype.hasOwnProperty.call(map, id);
  }
  async function loadShTr() {
    if (!D4EShare.ready()) return;
    try {
      var rows = await D4EShare.list(SHTR_KIND);
      Object.keys(SHTR).forEach(function (k) {
        delete SHTR[k];
      });
      rows.forEach(function (r) {
        if (r.data) SHTR[r.id] = r.data;
      });
      shLoaded = true;
    } catch (e) {}
  }
  var trCtx = { map: shTr({}), edit: false },
    teamCtx = null,
    trOrig = {},
    glossAuto = localStorage.getItem('d4e_gauto') !== '0';
  function gsub(t) {
    if (!t) return '';
    var G = D4EHouse.glossary();
    if (gsub.src !== G) {
      gsub.src = G;
      gsub.map = {};
      var terms = G.map(function (p) {
        gsub.map[lc(p[0])] = p[1];
        return p[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).sort(function (a, b) {
        return b.length - a.length;
      });
      gsub.re = terms.length ? new RegExp('(^|[^A-Za-z])(' + terms.join('|') + ')(?![A-Za-z])', 'gi') : null;
    }
    return gsub.re
      ? String(t).replace(gsub.re, function (m, pre, term) {
          return pre + (gsub.map[lc(term)] || term);
        })
      : String(t);
  }
  /* 아이템 파워 카드(물품id~p1)는 따로 쓴 번역이 없으면 물품에 넣어 둔 번역(이름 · Power 칸)을 빌려 쓴다 */
  function itemTr(map, e) {
    var it = e && e._item && map && map[e._item];
    if (!it) return null;
    var pw = it.f && it.f['Power'];
    if (!it.n && !pw) return null;
    var f = {};
    if (pw) {
      var k = ['Effect', 'Hit', 'Trigger'].filter(function (x) {
        return (e.sp || {})[x];
      })[0];
      if (k) f[k] = String(pw).replace(/^파워\s*\([^)]*\)\s*[:：]\s*/, '');
    }
    return { n: it.n, f: f, _lent: 1 };
  }
  function TR(e) {
    var t = trCtx.map[e.id];
    if (t && t.t && !t.body) t.body = t.t;
    return t || itemTr(trCtx.map, e) || null;
  }
  /* 카드의 id → 요소. 아이템 파워처럼 DB에 없는 것도 찾는다 */
  function EL(id) {
    var e = db.byId[id];
    if (e || !id) return e;
    var i = String(id).indexOf('~p');
    if (i < 0) return e;
    var it = db.byId[String(id).slice(0, i)];
    return it
      ? itemPowersOf(it).filter(function (p) {
          return p.id === id;
        })[0]
      : undefined;
  }
  function tview(e) {
    return !trOrig[e.id] && (glossAuto || !!TR(e));
  }
  /* 한 칸의 HTML: 내 번역이 있으면 그것, 없으면 용어 자동 번역, 원문 탭이면 원문 */
  function tx(e, k, orig) {
    if (tview(e)) {
      var t = TR(e),
        v = t && (k === '_fl' ? t.fl : k === '_body' ? t.body : (t.f || {})[k]);
      if (v) return '<span class="mine">' + esc(v).replace(/\n/g, '<br>') + '</span>';
      if (glossAuto) return rich(gsub(orig));
    }
    return rich(orig);
  }
  function tname(e, base) {
    var t = TR(e);
    return tview(e) && t && t.n ? esc(t.n) + ' <small class="on">' + esc(e.n) + '</small>' : esc(base || e.n);
  }
  /* 시트별 파워 성능 고침: ch.ed[id] = { f: { 칸: 글 } }. 빈 글은 그 칸을 뺀다는 뜻. 번역(tr)과 달리 계산에도 쓰인다 */
  var PED_FIELDS = [
    'Power Usage',
    'Keywords',
    'Action Type',
    'Attack Type',
    'Trigger',
    'Requirement',
    'Target',
    'Attack',
    'Hit',
    'Miss',
    'Effect',
    'Sustain Minor',
    'Special',
    '하우스룰'
  ];
  var PED_KO = {
    'Power Usage': '사용 (At-Will / Encounter / Daily)',
    'Keywords': '키워드',
    'Action Type': '행동',
    'Attack Type': '공격 형태 · 사거리',
    '하우스룰': '하우스룰 메모'
  };
  /* 파워에 얹히는 것 두 가지: ① 재주 등이 요소 id 로 칸을 바꿔 쓰는 modify (Melee Training → 근접 기본 공격의 Attack · Hit) ② 시트에서 손으로 고친 성능(ed). 손으로 고친 것이 맨 나중. */
  function eff(p, ch) {
    if (!p || p._ed) return p;
    var r0 = calcCtx && calcCtx.ch === ch ? calcCtx.r : ch && ch === cur ? res : null,
      ms =
        r0 && r0.mods
          ? r0.mods.filter(function (m) {
              return m.name === p.id && m.field && m.value != null && String(m.value).trim() && (p.sp || {})[m.field] != null;
            })
          : [];
    var ed = ch && ch.ed && ch.ed[p.id];
    if (!ms.length && (!ed || !ed.f)) return p;
    var sp = Object.assign({}, p.sp || {});
    ms.forEach(function (m) {
      sp[m.field] = m.value;
    });
    if (ed && ed.f)
      Object.keys(ed.f).forEach(function (k) {
        if (ed.f[k] === '') delete sp[k];
        else sp[k] = ed.f[k];
      });
    var c = Object.assign({}, p);
    c.sp = sp;
    c._ed = 1;
    return c;
  }
  function pedKeys(e) {
    var sp = e.sp || {},
      keys = [],
      seen = {},
      add = function (k) {
        if (!seen[k]) {
          seen[k] = 1;
          keys.push(k);
        }
      };
    PED_FIELDS.forEach(function (k) {
      if (k === 'Target' && sp['Targets'] != null && sp['Target'] == null) k = 'Targets';
      add(k);
    });
    Object.keys(sp).forEach(function (k) {
      if (k.charAt(0) !== '_' && !/^(Display|Class|Level|Power Type|type|Full Text)$/.test(k)) add(k);
    });
    return keys;
  }
  /* 성능 고치기 창: 자주 쓰는 값은 단추 · 목록으로 고르고, 글 칸은 그 결과를 담는다(직접 고쳐도 됨) */
  var PED_ACT = [
    'Standard Action',
    'Move Action',
    'Minor Action',
    'Free Action',
    'Immediate Interrupt',
    'Immediate Reaction',
    'Opportunity Action',
    'No Action'
  ];
  var PED_RANGE = [
    ['Melee weapon', '근접 무기', 0],
    ['Melee touch', '근접 접촉', 0],
    ['Melee', '근접 N', 1],
    ['Ranged weapon', '원거리 무기', 0],
    ['Ranged', '원거리 N', 1],
    ['Close burst', '근거리 폭발 N', 1],
    ['Close blast', '근거리 분사 N', 1],
    ['Area burst', '범위 폭발 N (M칸 안)', 2],
    ['Area wall', '범위 벽 N (M칸 안)', 2],
    ['Personal', '자신', 0]
  ];
  var vocabOf = function (k, n) {
    return window.D4EApp ? window.D4EApp.vocab(k, n) : [];
  };
  function pedForm(e) {
    var ed = ((cur.ed || {})[e.id] || {}).f || {},
      sp = e.sp || {},
      AB = E.ABILITIES,
      opt = function (v, l, on) {
        return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>';
      };
    var h =
      '<div class="gc misc trform pedform" data-id="' +
      esc(e.id) +
      '"><div class="gh"><span class="pn">' +
      esc(e.n) +
      ' · 성능 고치기</span><span class="pd">이 시트에서만 바뀌어요. 공격 · 피해 계산과 맵툴 내보내기에도 반영돼요</span></div><div class="tfs">';
    var chips = function (k, list, cur0, multi) {
      return (
        '<div class="kwbox">' +
        list
          .map(function (w) {
            var on = multi
                ? cur0
                    .split(',')
                    .map(function (x) {
                      return lc(x.trim());
                    })
                    .indexOf(lc(w)) >= 0
                : lc(cur0) === lc(w),
              g = gsub(w);
            return (
              '<button type="button" class="opt' +
              (on ? ' on' : '') +
              '" data-' +
              (multi ? 'ptog' : 'pset') +
              '="' +
              esc(k) +
              '" data-v="' +
              esc(w) +
              '" title="' +
              esc(w) +
              '">' +
              esc(g !== w ? g : ACT_KO[lc(w)] || w) +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    };
    pedKeys(e).forEach(function (k, n) {
      var o = sp[k] == null ? '' : String(sp[k]),
        v = ed[k] != null ? ed[k] : o,
        help = '',
        one = true,
        dl = '';
      if (k === 'Power Usage')
        help = chips(k, ['At-Will', 'Encounter', 'Daily'], /daily/i.test(v) ? 'Daily' : /encounter/i.test(v) ? 'Encounter' : 'At-Will');
      else if (k === 'Keywords') help = chips(k, vocabOf('Keywords', 48), v, true);
      else if (k === 'Action Type') help = chips(k, PED_ACT, v);
      else if (k === 'Attack Type') {
        var rm =
          /^(Melee weapon|Melee touch|Ranged weapon|Personal|Melee|Ranged|Close burst|Close blast|Area burst|Area wall)\s*(\d+)?(?:\s+within\s+(\d+))?/i.exec(
            v
          ) || [];
        help =
          '<div class="pbld" data-pbuild="range"><select data-r="k">' +
          opt('', '직접 적기', !rm[1]) +
          PED_RANGE.map(function (r) {
            return opt(r[0], r[1], lc(rm[1] || '') === lc(r[0]));
          }).join('') +
          '</select><label>N <input type="number" min="1" max="30" data-r="n" value="' +
          esc(rm[2] || '') +
          '"></label><label>M칸 안 <input type="number" min="1" max="30" data-r="m" value="' +
          esc(rm[3] || '') +
          '"></label></div>';
      } else if (k === 'Attack') {
        var am = /(Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma)(\s*[+-]\s*\d+)?\s+vs\.?\s+(AC|Fortitude|Reflex|Will)/i.exec(v) || [];
        var sure = isSureText(v);
        help =
          '<div class="pbld" data-pbuild="atk"' +
          (sure ? ' data-sure' : '') +
          '><select data-a="ab">' +
          opt('', '공격 굴림 없음', !am[1] && !sure) +
          opt(SURE, '확정 명중 (굴림 없음)', sure) +
          AB.map(function (a) {
            return opt(a, a.slice(0, 3).toUpperCase() + ' ' + AB_KO[a], lc(am[1] || '') === lc(a));
          }).join('') +
          '</select><label class="hitonly">보정 <input type="number" min="-10" max="10" data-a="mod" value="' +
          esc((am[2] || '').replace(/\s/g, '')) +
          '"></label><span class="hitonly">vs</span><select class="hitonly" data-a="def">' +
          ['AC', 'Fortitude', 'Reflex', 'Will']
            .map(function (d) {
              return opt(d, d === 'AC' ? 'AC' : d.slice(0, 4).replace('Refl', 'Ref').replace('Will', 'Will'), lc(am[3] || 'AC') === lc(d));
            })
            .join('') +
          '</select></div>';
      } else if (k === 'Hit') {
        one = false;
        var hm =
          /^(\d+)\s*(\[W\]|d\d+)(?:\s*\+\s*(Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma) modifier)?\s*(\w+(?: and \w+)?)?\s*damage/i.exec(
            v
          ) || [];
        help =
          '<div class="pbld" data-pbuild="hit"><label>피해 <input type="number" min="1" max="12" data-h="n" value="' +
          esc(hm[1] || '1') +
          '"></label><select data-h="die">' +
          ['[W]', 'd4', 'd6', 'd8', 'd10', 'd12']
            .map(function (d) {
              return opt(d, d === '[W]' ? '[W] 무기 주사위' : d, lc(hm[2] || '[W]') === lc(d));
            })
            .join('') +
          '</select><span>+</span><select data-h="ab">' +
          opt('', '능력치 없음', !hm[3]) +
          AB.map(function (a) {
            return opt(a, a.slice(0, 3).toUpperCase() + ' ' + AB_KO[a], lc(hm[3] || '') === lc(a));
          }).join('') +
          '</select>' +
          '<input type="text" data-h="type" list="pedDT" placeholder="피해 종류 (없어도 됨)" value="' +
          esc(hm[4] && !/^modifier$/i.test(hm[4]) ? hm[4] : '') +
          '"><datalist id="pedDT">' +
          ['fire', 'cold', 'lightning', 'thunder', 'radiant', 'necrotic', 'psychic', 'force', 'poison', 'acid']
            .map(function (d) {
              return '<option value="' + d + '" label="' + esc(gsub(d)) + '">';
            })
            .join('') +
          '</datalist><button type="button" class="mini ghost" data-h="go">피해 줄에 넣기</button></div>';
      } else if (k === 'Target' || k === 'Targets')
        help = chips(
          k,
          vocabOf(sp['Targets'] != null ? 'Targets' : 'Target', 10)
            .concat(vocabOf('Target', 10))
            .filter(function (x, i2, a) {
              return a.indexOf(x) === i2;
            })
            .slice(0, 10),
          v
        );
      else if (k === 'Miss') {
        one = false;
        help = chips(k, vocabOf('Miss', 6), v);
      } else if (k === 'Trigger' || k === 'Requirement') {
        one = false;
        dl = 'pedL' + n;
        help =
          '<datalist id="' +
          dl +
          '">' +
          vocabOf(k, 40)
            .map(function (w) {
              return '<option value="' + esc(w) + '">';
            })
            .join('') +
          '</datalist>';
        one = true;
      } else one = false;
      h +=
        '<div class="tf' +
        (ed[k] != null ? ' chg' : '') +
        '"><b>' +
        esc(PED_KO[k] || gloss(k) || ROW_KO[k] || k) +
        '</b>' +
        (o && o !== v ? '<div class="to">원래: ' + esc(o) + '</div>' : '') +
        help +
        (one
          ? '<input type="text" data-pk="' +
            esc(k) +
            '" value="' +
            esc(v) +
            '"' +
            (dl ? ' list="' + dl + '" placeholder="적거나 목록에서 골라요"' : '') +
            '>'
          : '<textarea data-pk="' + esc(k) + '">' + esc(v) + '</textarea>') +
        '</div>';
    });
    return (
      h +
      '</div><p class="hint" style="margin:4px 10px">단추와 목록으로 고르면 아래 글 칸이 채워져요. 글 칸을 직접 고쳐도 되고, 비우면 그 줄이 빠져요. 공격과 명중의 피해 줄은 이 꼴이어야 수치가 다시 계산돼요.</p>' +
      '<div class="trb" data-id="' +
      esc(e.id) +
      '"><button class="mini" data-tr="pedsave">저장</button>' +
      ((cur.ed || {})[e.id] ? '<button class="mini ghost" data-tr="peddel">원래대로</button>' : '') +
      '<button class="mini ghost" data-tr="cancel">그만두기</button></div></div>'
    );
  }
  /* 성능 고치기 창의 단추 · 목록 → 글 칸 */
  (function () {
    var fld = function (form, k) {
      return form.querySelector('[data-pk="' + k + '"]');
    };
    var build = function (bx) {
      var form = bx.closest('.pedform'),
        kind = bx.getAttribute('data-pbuild'),
        g = function (a, k) {
          var x = bx.querySelector('[data-' + a + '="' + k + '"]');
          return x ? x.value : '';
        };
      if (kind === 'atk') {
        var ab = g('a', 'ab'),
          md = +g('a', 'mod') || 0;
        bx.toggleAttribute('data-sure', ab === SURE);
        fld(form, 'Attack').value =
          ab === SURE ? '확정 명중' : ab ? ab + (md ? ' ' + (md > 0 ? '+ ' : '- ') + Math.abs(md) : '') + ' vs. ' + g('a', 'def') : '';
      }
      if (kind === 'range') {
        var rk = g('r', 'k'),
          def = PED_RANGE.filter(function (r) {
            return r[0] === rk;
          })[0];
        if (!def) return;
        var n = g('r', 'n') || '1',
          m = g('r', 'm') || '10';
        fld(form, 'Attack Type').value = def[2] === 0 ? rk : def[2] === 1 ? rk + ' ' + n : rk + ' ' + n + ' within ' + m + ' squares';
      }
    };
    document.addEventListener('change', function (ev) {
      var bx = ev.target.closest && ev.target.closest('.pedform [data-pbuild]');
      if (bx && bx.getAttribute('data-pbuild') !== 'hit') build(bx);
    });
    document.addEventListener('input', function (ev) {
      var bx = ev.target.closest && ev.target.closest('.pedform [data-pbuild]');
      if (bx && bx.getAttribute('data-pbuild') !== 'hit' && ev.target.type === 'number') build(bx);
    });
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t.closest || !t.closest('.pedform')) return;
      var form = t.closest('.pedform');
      if (t.hasAttribute('data-pset')) {
        ev.preventDefault();
        var k = t.getAttribute('data-pset'),
          f = fld(form, k),
          was = t.classList.contains('on');
        t.parentNode.querySelectorAll('.opt').forEach(function (x) {
          x.classList.remove('on');
        });
        if (was && k !== 'Power Usage' && k !== 'Action Type') f.value = '';
        else {
          f.value = t.getAttribute('data-v');
          t.classList.add('on');
        }
        return;
      }
      if (t.hasAttribute('data-ptog')) {
        ev.preventDefault();
        var f2 = fld(form, t.getAttribute('data-ptog')),
          v = t.getAttribute('data-v'),
          list = f2.value
            .split(',')
            .map(function (x) {
              return x.trim();
            })
            .filter(Boolean),
          i = list.map(lc).indexOf(lc(v));
        if (i >= 0) list.splice(i, 1);
        else list.push(v);
        f2.value = list.join(', ');
        t.classList.toggle('on', i < 0);
        return;
      }
      if (t.getAttribute('data-h') === 'go') {
        ev.preventDefault();
        var bx = t.closest('[data-pbuild]'),
          g = function (k) {
            return bx.querySelector('[data-h="' + k + '"]').value;
          },
          die = g('die'),
          ab = g('ab'),
          ty = g('type').trim();
        var line = g('n') + die + (ab ? ' + ' + ab + ' modifier' : '') + (ty ? ' ' + ty : '') + ' damage',
          f3 = fld(form, 'Hit'),
          old = f3.value,
          re = /^\d+\s*(\[W\]|d\d+)[^.,\n]*?damage/i;
        f3.value = re.test(old) ? old.replace(re, line) : line + (old ? (/^[,.]/.test(old) ? '' : '. ') + old : '.');
      }
    });
  })();
  function trBar(e) {
    var has = glossAuto || !!TR(e),
      isP = e.t === 'Power' && e.sp && e.sp['Power Usage'],
      edd = isP && calcCtx && calcCtx.ch && calcCtx.ch.ed && calcCtx.ch.ed[e.id];
    if (!has && !trCtx.edit && !edd) return '';
    return (
      '<div class="trb" data-id="' +
      esc(e.id) +
      '">' +
      (has
        ? '<span class="trtab"><button data-tr="vtr" class="' +
          (trOrig[e.id] ? '' : 'on') +
          '">번역</button><button data-tr="vor" class="' +
          (trOrig[e.id] ? 'on' : '') +
          '">원문</button></span>'
        : '') +
      (!trCtx.shared && ownTr(SHTR, e.id) && !ownTr(trCtx.map, e.id) && !trOrig[e.id]
        ? '<span class="shtag" title="도감에서 팀이 같이 쓰는 번역이에요' + (SHTR[e.id].by ? ' · ' + esc(SHTR[e.id].by) : '') + '">공용 번역</span>'
        : '') +
      (packTr(e.id) && !(trCtx.map !== SHTR && ownTr(trCtx.map, e.id)) && !trOrig[e.id]
        ? '<span class="shtag pk" title="미리 옮겨 둔 기본 번역이에요. 공용 번역이나 내 번역을 쓰면 그쪽이 먼저 보여요">기본 번역</span>'
        : '') +
      (trCtx.shared && !trCtx.edit ? '<span class="hint">서명하면 공용 번역을 쓸 수 있어요</span>' : '') +
      (trCtx.edit
        ? '<button class="mini ghost" data-tr="edit">' +
          (trCtx.shared
            ? ownTr(SHTR, e.id)
              ? '공용 번역 고치기'
              : '공용 번역 쓰기'
            : ownTr(trCtx.map, e.id)
              ? '내 번역 고치기'
              : SHTR[e.id]
                ? '내 번역으로 따로 쓰기'
                : '내 번역 쓰기') +
          '</button>' +
          (isP && !trCtx.shared ? '<button class="mini ghost" data-tr="ped">성능 고치기</button>' : '')
        : '') +
      (edd ? '<span class="pedb" title="이 시트에서 성능을 고친 파워예요">고침</span>' : '') +
      '</div>'
    );
  }
  function trFields(e) {
    var sp = e.sp || {},
      out = [{ k: '_n', label: '이름', orig: e.n, one: true }],
      seen = {};
    if (e.fl) out.push({ k: '_fl', label: '플레이버', orig: e.fl });
    var add = function (k) {
      if (
        sp[k] == null ||
        seen[k] ||
        k.charAt(0) === '_' ||
        k === '하우스룰' ||
        /^(type|Type|Full Text|Tier|Rarity|Level|Class|Power Type|Display|Power Usage|Action Type|Magic Item Type|Gold|Weight)$/.test(k)
      )
        return;
      seen[k] = 1;
      out.push({ k: k, label: { 'Keywords': '키워드', 'Attack Type': '공격 유형' }[k] || rowLabel(k), orig: String(sp[k]) });
    };
    if (e.t === 'Power') ROW_ORDER.forEach(add);
    Object.keys(sp).forEach(function (k) {
      if (e.t === 'Power' || String(sp[k]).length > 30 || k === 'Short Description' || k === 'Keywords') add(k);
    });
    if (e.body) out.push({ k: '_body', label: '설명', orig: e.body });
    return out;
  }
  function trForm(e) {
    var t = (trCtx.shared ? SHTR[e.id] : (cur.tr || {})[e.id]) || {},
      h =
        '<div class="gc misc trform" data-id="' +
        esc(e.id) +
        '"><div class="gh"><span class="pn">' +
        esc(e.n) +
        (trCtx.shared ? ' · 공용 번역' : ' · 내 번역') +
        '</span><span class="pd">칸마다 적어요. 비운 칸은 용어 자동 번역으로 보여요</span></div><div class="tfs">';
    trFields(e).forEach(function (f) {
      var v = f.k === '_n' ? t.n : f.k === '_fl' ? t.fl : f.k === '_body' ? t.body || t.t : (t.f || {})[f.k],
        g = gsub(f.orig);
      h +=
        '<div class="tf"><b>' +
        esc(f.label) +
        '</b><div class="to">' +
        esc(f.orig) +
        '</div>' +
        (g !== f.orig ? '<div class="tg">' + esc(g) + '</div>' : '') +
        (f.one
          ? '<input type="text" data-k="' + esc(f.k) + '" value="' + esc(v || '') + '" placeholder="번역">'
          : '<textarea data-k="' + esc(f.k) + '" placeholder="번역">' + esc(v || '') + '</textarea>') +
        '</div>';
    });
    return (
      h +
      '</div><div class="trb" data-id="' +
      esc(e.id) +
      '"><button class="mini" data-tr="save">저장</button><button class="mini ghost" data-tr="sub" title="내가 적은 글 속의 영어 용어를 용어집의 한국어로 바꿔요">적은 글의 용어 치환</button>' +
      (Object.keys(t).length && (trCtx.shared || ownTr(cur.tr, e.id))
        ? '<button class="mini ghost" data-tr="del">' + (trCtx.shared ? '공용 번역 지우기' : '내 번역 지우기') + '</button>'
        : '') +
      '<button class="mini ghost" data-tr="cancel">그만두기</button></div></div>'
    );
  }
  function ctxFor(node) {
    if (node.closest('#dexView')) trCtx = { map: SHTR, edit: !!ME.hash, shared: true };
    else if (node.closest('#teamSheet') && teamCtx) trCtx = teamCtx;
    else if (!node.closest('#mDetail')) trCtx = { map: cur.tr || {}, edit: true };
  }
  function redrawCard(card, e) {
    if (card.closest('#dexView') && window.D4EDex) {
      D4EDex.redraw();
      return;
    }
    if (RICH_TYPES.test(e.t)) {
      var tr0 = document.createElement('div');
      tr0.innerHTML = richDetail(e);
      card.replaceWith(tr0.firstChild);
      return;
    }
    ctxFor(card);
    var open = card.tagName !== 'DETAILS' || card.open || card.classList.contains('trform'),
      tmp = document.createElement('div');
    tmp.innerHTML = e.t === 'Power' && e.sp && e.sp['Power Usage'] ? powerCard(e, open) : cardHtml(e);
    card.replaceWith(tmp.firstChild);
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-tr]');
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    var bar = b.closest('.trb'),
      id = bar.getAttribute('data-id'),
      card = bar.closest('.pc,.gc,.rd'),
      act = b.getAttribute('data-tr'),
      e = EL(id);
    if (!e) return;
    if (card) ctxFor(card);
    if (act === 'vtr' || act === 'vor') {
      if (act === 'vor') trOrig[id] = 1;
      else delete trOrig[id];
      redrawCard(card, e);
      return;
    }
    if (act === 'edit') {
      var tmp = document.createElement('div');
      tmp.innerHTML = trForm(e);
      card.replaceWith(tmp.firstChild);
      return;
    }
    if (act === 'ped') {
      var tp = document.createElement('div');
      tp.innerHTML = pedForm(e);
      card.replaceWith(tp.firstChild);
      return;
    }
    if (act === 'pedsave') {
      var f = {},
        sp0 = e.sp || {};
      card.querySelectorAll('[data-pk]').forEach(function (x) {
        var k = x.getAttribute('data-pk'),
          v = x.value.trim(),
          o = sp0[k] == null ? '' : String(sp0[k]).trim();
        if (v !== o) f[k] = v;
      });
      cur.ed = cur.ed || {};
      if (Object.keys(f).length) cur.ed[id] = { f: f };
      else delete cur.ed[id];
      saveChars();
      rebuild();
      toast(Object.keys(f).length ? '「' + e.n + '」 성능을 고쳤어요' : '바뀐 칸이 없어요');
      return;
    }
    if (act === 'peddel') {
      if (cur.ed) delete cur.ed[id];
      saveChars();
      rebuild();
      toast('「' + e.n + '」 을(를) 원래대로 돌렸어요');
      return;
    }
    if (act === 'sub') {
      card.querySelectorAll('[data-k]').forEach(function (x) {
        x.value = gsub(x.value);
      });
      return;
    }
    if (act === 'save') {
      var o = { f: {} };
      card.querySelectorAll('[data-k]').forEach(function (x) {
        var k = x.getAttribute('data-k'),
          v = x.value.trim();
        if (!v) return;
        if (k === '_n') o.n = v;
        else if (k === '_fl') o.fl = v;
        else if (k === '_body') o.body = v;
        else o.f[k] = v;
      });
      var some = !!(o.n || o.fl || o.body || Object.keys(o.f).length);
      if (card.closest('#dexView')) {
        if (!ME.hash) {
          alert('공용 번역은 서명한 뒤에 쓸 수 있어요.');
          return;
        }
        if (some) {
          o.by = ME.name || '';
          o.at = Date.now();
          SHTR[id] = o;
          D4EShare.put(id, o, SHTR_KIND).then(
            function () {
              toast('「' + e.n + '」 공용 번역을 저장했어요');
            },
            function (er) {
              alert('공용 번역을 저장하지 못했어요: ' + er.message);
            }
          );
        } else {
          delete SHTR[id];
          D4EShare.del(id, SHTR_KIND).catch(function () {});
        }
        delete trOrig[id];
      } else {
        cur.tr = shTr(cur.tr);
        if (some) cur.tr[id] = o;
        else delete cur.tr[id];
        saveChars();
        delete trOrig[id];
      }
    }
    if (act === 'del') {
      if (card.closest('#dexView')) {
        if (!ME.hash) {
          alert('공용 번역은 서명한 뒤에 지울 수 있어요.');
          return;
        }
        if (!confirm('이 공용 번역을 지울까요? 팀 모두에게서 사라져요.')) return;
        delete SHTR[id];
        D4EShare.del(id, SHTR_KIND).catch(function (er) {
          alert('지우지 못했어요: ' + er.message);
        });
      } else {
        if (cur.tr) delete cur.tr[id];
        saveChars();
      }
    }
    var inModal = !!card.closest('#mDetail');
    card.classList.add('trform');
    redrawCard(card, e);
    /* 상세 창에서 번역을 쓰거나 지웠으면 시트의 장비 줄 · 재주 타일 이름도 바로 바뀌게 */
    if ((act === 'save' || act === 'del') && db && cur && inModal && trCtx.edit) {
      var keep = trCtx;
      rebuild();
      trCtx = keep;
    }
  });

  /* ── 조각 05_ability_pick.js — 능력치를 골라 쓰는 파워(지능 · 지혜 · 매력 중 하나) ── */
  /* 01-02 망령 「퓨어 글로우처럼 데미지 공식이 int or wis or cha같은거면 애가 계산을 못하더라. 그런거 선택할 수 있게 해줘」:
   * 파워 글의 「Intelligence, Wisdom, or Charisma modifier」 묶음을 한 능력치로 바꿔 명중 · 피해 · 맵툴 글이 같이 따른다.
   * 고른 것은 ch.abPick[파워 id], 안 골랐으면 수정치가 가장 높은 것. 글을 읽는 곳은 여기 하나 */
  var AB_EN_RE = '(?:Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma)',
    AB_KO_RE = '(?:근력|건강|민첩|지능|지혜|매력)',
    /* 「A, B, or C modifier」 · 「A modifier or your B modifier」 — 뒤에 damage 가 오거나 modifier 가 든 것만(「Strength or Dexterity check」 는 규칙 글이라 그대로) */
    AB_LIST_EN = new RegExp(
      AB_EN_RE + '(?: modifier)?(?:,? (?:or )?(?:your )?' + AB_EN_RE + '(?: modifier)?)*,? or (?:your )?' + AB_EN_RE + '(?: modifier)?',
      'gi'
    ),
    AB_LIST_KO = new RegExp(
      AB_KO_RE +
        '(?: 수정치)?(?:(?:,? (?:또는|혹은) |이나 |나 | · |, |[와과] )' +
        AB_KO_RE +
        '(?: 수정치)?)+(?: (?:중|가운데) (?:하나|높은 [것쪽])(?:의)?)?(?: 수정치)?(?! 대신)',
      'g'
    ),
    /* 공격 줄: 「A, B, or C + 4 vs. Will」 · 「A +2 vs. Reflex, B +2 vs. Reflex, or C +2 vs. Reflex」. 노리는 방어가 서로 다르면 건드리지 않는다 */
    AB_DEF = ' vs\\.?\\s+((?:AC|Fortitude|Reflex|Will)(?: or (?:AC|Fortitude|Reflex|Will))?)',
    AB_ONE = AB_EN_RE + '(?: modifier)?(\\s*\\+\\s*\\d+)?',
    AB_ATK = new RegExp(AB_ONE + '(?:' + AB_DEF + ')?(?:,? (?:or )?' + AB_ONE + '(?:' + AB_DEF + ')?)*,? or ' + AB_ONE + AB_DEF, 'gi'),
    AB_FIELDS = ['Attack', 'Primary Attack', 'Hit', 'Miss', 'Effect', 'Secondary Attack', 'Secondary Hit'];
  function abilitiesIn(text) {
    var out = [];
    String(text).replace(new RegExp(AB_EN_RE + '|' + AB_KO_RE, 'gi'), function (x) {
      var en = E.ABILITIES.filter(function (a) {
        return a === x || AB_KO[a] === x || lc(a) === lc(x);
      })[0];
      if (en && out.indexOf(en) < 0) out.push(en);
    });
    return out;
  }
  function abilityMod(st, a) {
    return Math.floor(((st[lc(a)] || 10) - 10) / 2);
  }
  /* 묶음 하나에서 쓸 능력치: 고른 것이 들어 있으면 그것, 아니면 가장 높은 것(같으면 먼저 적힌 것) */
  function abilityOfList(list, p, ctx) {
    var own = (ctx.ch.abPick || {})[p.id];
    if (list.indexOf(own) >= 0) return own;
    return list.reduce(function (best, a) {
      return abilityMod(ctx.r.stats, a) > abilityMod(ctx.r.stats, best) ? a : best;
    });
  }
  /* 글 속의 묶음마다 fn(능력치 목록, 원래 글) 이 돌려준 글로 바꾼다 */
  function eachAbilityList(text, fn) {
    return String(text || '')
      .replace(AB_ATK, function (m, p1, d1, p2, d2, plus, vs) {
        var defs = m.match(new RegExp(AB_DEF, 'gi')).map(function (d) {
          return lc(d).replace(/[.\s]+/g, ' ');
        });
        if (
          defs.some(function (d) {
            return d !== defs[0];
          })
        )
          return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : got + (plus || '') + ' vs. ' + vs;
      })
      .replace(AB_LIST_EN, function (m, at, all) {
        var tail = String(all).slice(at + m.length);
        if (!/modifier/i.test(m) && !/^ damage\b/i.test(tail)) return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : got + ' modifier';
      })
      .replace(AB_LIST_KO, function (m) {
        if (!/수정치/.test(m) || (!/또는|혹은|이나 |나 |중 하나|가운데|높은| · /.test(m) && abilitiesIn(m).length < 3)) return m;
        var got = fn(abilitiesIn(m), m);
        return got === m ? m : AB_KO[got] + ' 수정치';
      });
  }
  /* 「highest ability modifier」 는 고르는 것이 아니라 늘 여섯 가운데 가장 높은 것 */
  function pickAbility(text, p, ctx) {
    var best = abilityOfList(E.ABILITIES, { id: '' }, ctx),
      top = String(text || '')
        .replace(/(?:your )?highest ability(?: score)?(?: modifier)?(?=(?:\s*\+\s*\d+)?\s+vs\b)/gi, best)
        .replace(/(?:your )?highest ability(?: score)? modifier(?! from)/gi, best + ' modifier');
    return eachAbilityList(top, function (list) {
      return abilityOfList(list, p, ctx);
    });
  }
  /* 파워 칸 전부를 고른 능력치로 바꾼 사본(자동화 구문 추천이 읽는다) */
  function pickedSp(p, ctx) {
    var sp = Object.assign({}, p.sp);
    AB_FIELDS.forEach(function (k) {
      if (sp[k]) sp[k] = pickAbility(sp[k], p, ctx);
    });
    return sp;
  }
  /* 이 파워에서 고를 수 있는 능력치(없으면 빈 목록) */
  function abilityChoices(p) {
    var out = [];
    AB_FIELDS.forEach(function (k) {
      eachAbilityList((p.sp || {})[k], function (list, m) {
        list.forEach(function (a) {
          if (out.indexOf(a) < 0) out.push(a);
        });
        return m;
      });
    });
    return out;
  }
  /* 파워 카드의 고르기 줄. 내 시트를 볼 때만 */
  function abilityPicker(p) {
    var ctx = calcCtx;
    if (!ctx || ctx.ch !== cur) return '';
    var list = abilityChoices(p);
    if (list.length < 2) return '';
    var own = (cur.abPick || {})[p.id],
      auto = abilityOfList(list, { id: '' }, ctx),
      chip = function (v, label, on) {
        return '<button type="button" data-abpick="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>';
      },
      sign = function (a) {
        var v = abilityMod(ctx.r.stats, a);
        return AB_KO[a] + ' ' + (v >= 0 ? '+' : '') + v;
      };
    return (
      '<div class="pabp" title="이 파워의 명중과 피해에 쓸 능력치"><small>능력치</small>' +
      chip('', '자동 (' + AB_KO[auto] + ')', list.indexOf(own) < 0) +
      list
        .map(function (a) {
          return chip(a, sign(a), a === own);
        })
        .join('') +
      '</div>'
    );
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-abpick]'),
      card = b && b.closest('.pc');
    if (!card || !cur) return;
    var id = card.getAttribute('data-pc'),
      v = b.getAttribute('data-abpick'),
      all = Object.assign({}, cur.abPick);
    if (v) all[id] = v;
    else delete all[id];
    cur.abPick = all;
    rebuild();
    /* 시트를 다시 그려도 보던 카드는 펴 둔다 */
    Array.prototype.forEach.call(document.querySelectorAll('#sheet details.pc'), function (d) {
      if (d.getAttribute('data-pc') === id) d.open = true;
    });
  });
  /* ── 조각 05_attack_calc.js — 공격 · 피해 계산 ── */
  /* ---------- 공격 · 피해 계산 ----------
   * 공격 = 레벨 절반 + 능력 수정치 + 숙련(무기 파워, 숙련된 무기) + 강화(마법 무기 · 도구의 +N 과 내재 보너스 중 큰 쪽) + 범위가 맞는 보정.
   * 데이터의 보정은 "weapon,heavy blade group:attack" 처럼 꼬리표가 붙은 수치라, 파워 · 무기의 꼬리표가 다 맞을 때만 더한다.
   * 조건부 보정은 넣지 않는다. 서로 다른 수치에서 온 같은 종류 보너스가 겹치는 드문 경우는 가리지 못한다. */
  var calcCtx = null,
    teamCalc = null;
  function plusN(e) {
    var m = e && /\+(\d+)\s*$/.exec(e.n);
    return m ? +m[1] : 0;
  }
  var srcName = function (id) {
    var e = db.byId[id];
    return !e ? String(id || '') : e.t === 'Level' ? e.n + '레벨 기본 규칙' : e.n;
  };
  /* 한 번의 공격 계산. W = 무기(없으면 null), I = 도구, enhItem = 강화를 주는 마법 물품 */
  /* 재주 등이 무기 자체를 바꾸는 modify (예: Spiked Chain Training — 피해 2d4, 그룹에 Light Blade 추가) 를 든 무기에 입힌다 */
  function effW(W, r) {
    if (!W || W.t !== 'Weapon' || !r || !r.mods) return W;
    var ms = r.mods.filter(function (m) {
      return m.type === 'Weapon' && m.field && (m.name === W.id || lc(m.name) === lc(W.n));
    });
    if (!ms.length) return W;
    var sp = Object.assign({}, W.sp || {});
    ms.forEach(function (m) {
      if (m.add) {
        var cur0 = String(sp[m.field] || '')
          .split(',')
          .map(function (x) {
            return x.trim();
          })
          .filter(Boolean);
        String(m.add)
          .split(',')
          .forEach(function (x) {
            x = x.trim();
            if (x && cur0.map(lc).indexOf(lc(x)) < 0) cur0.push(x);
          });
        sp[m.field] = cur0.join(', ');
      } else if (m.value != null) sp[m.field] = m.value;
    });
    var c = Object.assign({}, W);
    c.sp = sp;
    return c;
  }
  var weaponGroupsCache = null;
  /* 변형 무기가 「가장 유리한 형태」로 칠 때 무기 이름에 붙는 보정(예: Goliath Greatweapon Prowess 의 Greatsword:damage)도 맞도록, 모든 무기 이름 */
  var weaponNamesCache = null;
  function allWeaponNames() {
    if (weaponNamesCache) return weaponNamesCache;
    weaponNamesCache = (db.byType['Weapon'] || [])
      .map(function (w) {
        return lc(w.n);
      })
      .filter(Boolean);
    return weaponNamesCache;
  }
  /* 재주가 내부 요소(Internal, _SupportsID = 재주)를 거쳐 주는 보정도 재주로 친다 */
  function isFeatSrc(id) {
    var e = db.byId[id] || {};
    if (e.t === 'Feat') return true;
    var sup = (e.sp || {})['_SupportsID'];
    return !!sup && (db.byId[sup] || {}).t === 'Feat';
  }
  function allWeaponGroups() {
    if (weaponGroupsCache) return weaponGroupsCache;
    var seen = {};
    (db.byType['Weapon'] || []).forEach(function (w) {
      String((w.sp || {})['Group'] || '')
        .split(',')
        .forEach(function (g) {
          g = lc(g);
          if (g) seen[g] = 1;
        });
    });
    weaponGroupsCache = Object.keys(seen);
    return weaponGroupsCache;
  }
  function isClassPower(p, cls) {
    var c = lc(cls || 'Fighter'),
      sp = p.sp || {};
    if (lc(sp['Class']) === c || new RegExp('^' + c + ' ').test(lc(sp['Display']))) return true;
    return (p.cat || []).some(function (x) {
      var e = db.byId[x];
      return e && e.t === 'Class' && lc(e.n) === c;
    });
  }
  /* 「an axe, a heavy blade, or a two-handed weapon」 가운데 든 무기가 있는가 */
  function wieldsOne(list, W, ch) {
    var wsp = W.sp || {},
      wgrp = lc(wsp['Group'] || ''),
      wcat = lc(wsp['Weapon Category'] || ''),
      twoH = /two/i.test(wsp['Hands Required'] || '') || (/versatile/i.test(wsp['Properties'] || '') && !(ch.eq || {}).off);
    return lc(list)
      .split(/,\s*(?:or\s+)?|\s+or\s+/)
      .some(function (t) {
        t = t.replace(/^(an?|your)\s+/, '').trim();
        if (!t) return false;
        if (/with both hands|two-handed weapon/.test(t)) return twoH;
        if (/^simple /.test(t)) return /^simple/.test(wcat);
        if (/^military /.test(t)) return /^military/.test(wcat);
        var t1 = t.replace(/s$/, '');
        return (
          wgrp.split(',').some(function (g) {
            g = g.trim();
            return g === t || g === t1;
          }) ||
          lc(W.n) === t ||
          lc(W.n) === t1
        );
      });
  }
  function calcAttack(p, ctx, W, I, enhItem, atkText, hitText) {
    W = effW(W, ctx.r);
    atkText = pickAbility(atkText, p, ctx);
    hitText = pickAbility(hitText, p, ctx);
    var r = ctx.r,
      ch = ctx.ch,
      sp = p.sp || {},
      st = r.stats,
      wsp = (W && W.sp) || {};
    /* "Strength + 2 vs. AC" 처럼 파워 자체에 붙은 명중 보정 */
    /* 명중 쪽이 레벨로 커지는 줄: "Level 11: Constitution + 4 vs. AC", "Level 21: +9.", "Increase to +4 bonus at 11th level …" 가운데 지금 레벨에 맞는 것 */
    var lvA = st['level'] || ch.level || 1,
      aLines = String(atkText || '').split('\n'),
      aBase = aLines[0],
      flatOv = null;
    aLines.slice(1).forEach(function (l) {
      var m = /Level (\d+):\s*(.*)/.exec(l),
        n;
      if (m) {
        if (+m[1] <= lvA) {
          if (/\bvs\b/.test(m[2])) {
            aBase = m[2];
            flatOv = null;
          } else if ((n = /\+\s*(\d+)/.exec(m[2]))) flatOv = +n[1];
        }
        return;
      }
      if ((n = /gain a \+(\d+) bonus to the attack roll/i.exec(l))) flatOv = +n[1];
      var re = /\+(\d+)(?: bonus)?(?: (?:on|to) (?:the )?attack rolls?)? at (\d+)(?:st|nd|rd|th) level/g,
        x,
        best = 0;
      while ((x = re.exec(l)))
        if (+x[2] <= lvA && +x[2] > best) {
          best = +x[2];
          flatOv = +x[1];
        }
    });
    /* 명중 칸에 같이 적힌 꼴: "Increase to +4 bonus and 2d6 + Constitution modifier damage at 11th level, and to +6 bonus and 3d6 … at 21st level" (용의 숨결 등) */
    var hbRe = /to \+(\d+) bonus and ([^,.]*?) at (\d+)(?:st|nd|rd|th) level/gi,
      hb,
      hbBest = 0,
      hbDice = '';
    while ((hb = hbRe.exec(String(hitText || ''))))
      if (+hb[3] <= lvA && +hb[3] > hbBest) {
        hbBest = +hb[3];
        flatOv = +hb[1];
        hbDice = hb[2];
      }
    var flat = 0,
      flat1 = false;
    atkText = aBase.replace(/\s*([+\-–])\s*(\d+)(?=\s+vs\.?\s)/g, function (_, sg, n) {
      if (!flat1) {
        flat = (sg === '+' ? 1 : -1) * +n;
        flat1 = true;
      }
      return '';
    });
    if (flatOv != null) flat = flatOv;
    /* 근접 무기로는 원거리 기본 공격을 못 한다(사거리 없는 무기는 빼고 계산) */
    if (W && /^ranged basic attack$/i.test(p.n) && !wsp['Range'] && !/thrown/i.test(wsp['Properties'] || '')) {
      W = null;
      wsp = {};
    }
    var am = /(Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma)\s+vs\.?\s+(AC|Fortitude|Reflex|Will|확정)/i.exec(atkText || '');
    if (!am) return null;
    var kws = String(sp['Keywords'] || '')
        .split(',')
        .map(lc)
        .filter(Boolean),
      isW = kws.indexOf('weapon') >= 0,
      isI = kws.indexOf('implement') >= 0;
    var tags = {};
    kws.forEach(function (k) {
      tags[k] = 1;
    });
    var at = lc(sp['Attack Type']).split(' ')[0];
    if (at) tags[at] = 1;
    tags[lc(p.id)] = 1;
    (p.cat || []).forEach(function (c) {
      tags[lc(c)] = 1;
    });
    if (W) {
      tags[lc(W.id)] = 1;
      tags[lc(W.n)] = 1;
      String(wsp['Group'] || '')
        .split(',')
        .forEach(function (g) {
          g = lc(g);
          if (g) {
            tags[g + ' group'] = 1;
            tags[g] = 1;
          }
        });
      String(wsp['Properties'] || '')
        .split(',')
        .forEach(function (g) {
          if (lc(g)) tags[lc(g)] = 1;
        });
      if (wsp['Hands Required']) {
        tags[lc(wsp['Hands Required'])] = 1;
        tags[/two/i.test(wsp['Hands Required']) ? 'two-hands' : 'one-hand'] = 1;
      }
      if (isI)
        String(wsp['Group'] || '')
          .split(',')
          .forEach(function (g) {
            g = lc(g);
            if (g) tags[g + ' implement group'] = 1;
          });
    }
    var addI = function (x) {
      if (!x) return;
      tags[lc(x.id)] = 1;
      var it = lc(implGroup(x) || (x.sp || {})['Magic Item Type'] || x.n);
      tags[it] = 1;
      tags[it + ' implement'] = 1;
      tags[lc(x.n)] = 1;
      if (/ki focus/.test(it)) {
        tags['ki focus'] = 1;
        tags['ki focuses implement'] = 1;
      }
    };
    addI(I);
    if (isI && enhItem && enhItem !== I) addI(enhItem);
    /* 변형 무기(홈브류 구문 「변형무기」, 2026-12-05 골리아스 플라마지우스): 주 무기를 쌍수를 뺀 가장 유리한 형태로 — 모든 무기 그룹 · 한손 · 두손 꼬리표.
     * 파이터 공격 파워에서는 모든 보정 · 든 무기 조건에, 다른 파워에서는 재주가 주는 보정에만 */
    var morph = r.morph && W && isW && W.id === (ch.eq || {}).main ? r.morph : null,
      fighterPw = !!morph && isClassPower(p, morph.cls),
      tagsM = null;
    if (morph) {
      tagsM = Object.assign({}, tags, { 'two-hands': 1, 'one-hand': 1 });
      allWeaponGroups().forEach(function (g) {
        tagsM[g + ' group'] = 1;
        tagsM[g] = 1;
      });
      allWeaponNames().forEach(function (n) {
        tagsM[n] = 1;
      });
    }
    /* 노리는 방어 · 기본 공격도 꼬리표로 (예: reflex:attack, melee basic:attack) */
    tags[lc(am[2])] = 1;
    if (am[2] === 'AC') tags['ac'] = 1;
    if (/^melee basic attack$/i.test(p.n)) tags['melee basic'] = 1;
    if (/^ranged basic attack$/i.test(p.n)) tags['ranged basic'] = 1;
    /* 꼬리표가 맞는 수치의 낱줄을 모아, 종류가 같은 보너스는 수치 이름이 달라도 가장 큰 것만 남긴다 */
    var gather = function (suffix, plain) {
      var rows = [],
        cond = [];
      Object.keys(r.breakdown).forEach(function (k) {
        var i = k.lastIndexOf(':'),
          ok = plain.indexOf(k) >= 0;
        var suf = i > 0 ? k.slice(i + 1) : '',
          pm = /^(\w+)\((.+)\)$/.exec(suf); /* "implement:attack(Accurate staff)" 처럼 괄호 안 물품을 쓰고 있을 때만 붙는 보정 */
        if (!ok && i > 0 && (pm ? pm[1] === suffix && tags[lc(pm[2])] : suf === suffix))
          ok = k
            .slice(0, i)
            .split(',')
            .every(function (x) {
              return tags[lc(x.trim())];
            });
        var okM =
          !ok &&
          tagsM &&
          i > 0 &&
          !pm &&
          suf === suffix &&
          k
            .slice(0, i)
            .split(',')
            .every(function (x) {
              return tagsM[lc(x.trim())];
            });
        if (!ok && !okM) return;
        r.breakdown[k].forEach(function (x) {
          if (!x.v) return;
          if (okM && !fighterPw && !isFeatSrc(x.src)) return;
          if (
            okM &&
            rows.concat(cond).some(function (q) {
              return q.sid === x.src && q.v === x.v;
            })
          )
            return;
          /* 변형 무기로 여러 무기 이름에 같이 맞은 같은 재주 줄은 한 번만 */ var o = {
            v: x.v,
            type: x.type || '',
            label: srcName(x.src) + (okM ? ' · 변형 무기' : ''),
            scope: i > 0 ? k.slice(0, i) : '',
            sid: x.src
          };
          if (x.cond) {
            o.cond = x.cond;
            cond.push(o);
          } else if (!x.off) rows.push(o);
        });
      });
      var best = {};
      rows.forEach(function (o) {
        var t = lc(o.type);
        if (t && o.v > 0) {
          if (!best[t] || o.v > best[t].v) {
            if (best[t]) best[t].off = true;
            best[t] = o;
          } else o.off = true;
        }
      });
      return {
        rows: rows,
        cond: cond,
        sum: rows.reduce(function (a, o) {
          return a + (o.off ? 0 : o.v);
        }, 0)
      };
    };
    var mod = function (a) {
        return Math.floor(((st[lc(a)] || 10) - 10) / 2);
      },
      half = st['half-level'] || 0;
    var has = function (n) {
      for (var k in r.owned) if (lc(r.owned[k].n) === n) return true;
      return false;
    };
    var pend = W && db.byId[wsp['_Primary End']],
      profOk =
        W &&
        (has(lc(wsp['Weapon Category'])) ||
          has('weapon proficiency (' + lc(W.n) + ')') ||
          !!(pend && has('weapon proficiency (' + lc(pend.n) + ')'))),
      prof = isW && profOk ? +(wsp['Proficiency Bonus'] || 0) : 0;
    var inh = st['inherent attack'] || 0,
      itemEnh = isW || isI ? plusN(enhItem) : 0,
      enh = Math.max(inh, itemEnh);
    var ga = gather('attack', ['attack rolls']),
      gd = gather('damage', ['damage rolls', 'damage']);
    var A = [
      { v: half, label: '레벨 절반' },
      { v: mod(am[1]), label: am[1].slice(0, 3).toUpperCase() + ' 수정치' }
    ];
    if (isW && W && !profOk) A.push({ v: 0, label: '숙련 없음 (' + W.n + ')', off: true });
    else if (prof) A.push({ v: prof, label: '숙련 (' + W.n + ')' });
    if (enh) A.push({ v: enh, label: '강화 · ' + (itemEnh >= inh && itemEnh ? enhItem.n : '내재 보너스'), type: 'Enhancement' });
    A = A.concat(ga.rows);
    var atk = half + mod(am[1]) + prof + enh + ga.sum + flat;
    if (flat) A.push({ v: flat, label: '파워 자체 보정 · ' + p.n });
    var hit = hitText || '',
      dice = '',
      mmh = /\+\s*(half |one-half )?(?:your )?(Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma) modifier/i.exec(hit),
      mm = mmh && [mmh[0], mmh[2]],
      mmHalf = !!(mmh && mmh[1]),
      Dp = [];
    var die = /(\d+)d(\d+)/.exec(wsp['Damage'] || '1d4') || [0, 1, 4];
    var cut = hit.search(/damage/i),
      head = cut >= 0 ? hit.slice(0, cut) : hit,
      terms = [],
      maxDice = 0,
      tk,
      tre = /(\d+)\[W\]|(\d+)d(\d+)/g;
    var rawTerms = [];
    /* 레벨에 따라 커지는 피해: "Level 5: 4d10 + …", "Increase damage to 2[W] + … at 21st level" 가운데 지금 레벨에 맞는 가장 높은 줄 */
    var lvNow = st['level'] || ch.level || 1,
      lvBest = 0,
      lvTxt = '',
      lm,
      lre1 = /Level (\d+):\s*([^\n]*)/g,
      lre2 = /Increase (?:the )?damage to ([^\n]*?) at (\d+)(?:st|nd|rd|th) level/gi;
    while ((lm = lre1.exec(hit)))
      if (+lm[1] <= lvNow && +lm[1] > lvBest && /\d+\[W\]|\d+d\d+/.test(lm[2])) {
        lvBest = +lm[1];
        lvTxt = lm[2];
      }
    while ((lm = lre2.exec(hit)))
      if (+lm[2] <= lvNow && +lm[2] > lvBest && /\d+\[W\]|\d+d\d+/.test(lm[1])) {
        lvBest = +lm[2];
        lvTxt = lm[1];
      }
    if (hbBest > lvBest && /\d+\[W\]|\d+d\d+/.test(hbDice)) {
      lvBest = hbBest;
      lvTxt = hbDice;
    }
    if (lvBest) {
      var lc2 = lvTxt.search(/damage/i);
      head = lc2 >= 0 ? lvTxt.slice(0, lc2) : lvTxt;
    }
    while ((tk = tre.exec(head))) {
      var cnt = tk[1] ? +tk[1] * +die[1] : +tk[2],
        size = tk[1] ? +die[2] : +tk[3];
      terms.push(cnt + 'd' + size);
      maxDice += cnt * size;
      rawTerms.push(tk[1] ? { w: +tk[1] } : { n: +tk[2], d: +tk[3] });
    }
    /* 파워의 「Weapon」 칸: "If you're wielding an axe, a heavy blade …, you gain a bonus to the attack roll equal to one-half your Strength modifier" 같은 든 무기에 따른 보정 */
    var wtx = isW && W ? String(sp['Weapon'] || '') : '',
      wm =
        /^If you(?:'re| are) wielding (.+?), (?:you gain a bonus to the (attack|damage) rolls? equal to (one-half |half )?your (Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma) modifier|the (?:primary )?attacks? deals? (?:extra )?damage equal to (one-half |half )?your (Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma) modifier|you gain a \+(\d+) bonus to the (attack|damage) rolls?|the (?:primary )?attacks? deals? (\d+)d(\d+) extra damage)/i.exec(
          wtx
        );
    if (wm) {
      var wok = fighterPw || wieldsOne(wm[1], W, ch);
      if (wok) {
        var wlab = '든 무기 (' + W.n + (fighterPw ? ' · 변형 무기' : '') + ') · ' + p.n;
        if (wm[2]) {
          var wv = wm[3] ? Math.floor(mod(wm[4]) / 2) : mod(wm[4]);
          if (wm[2].toLowerCase() === 'attack') {
            A.push({ v: wv, label: wlab });
            atk += wv;
          } else Dp.push({ v: wv, label: wlab });
        } else if (wm[6]) Dp.push({ v: wm[5] ? Math.floor(mod(wm[6]) / 2) : mod(wm[6]), label: wlab });
        else if (wm[7]) {
          if (wm[8].toLowerCase() === 'attack') {
            A.push({ v: +wm[7], label: wlab });
            atk += +wm[7];
          } else Dp.push({ v: +wm[7], label: wlab });
        } else if (wm[9]) {
          terms.push(wm[9] + 'd' + wm[10]);
          maxDice += +wm[9] * +wm[10];
        }
      }
    }
    /* 고른 클래스 빌드의 줄이 주는 굴림 보너스(05_build_rider.js) */
    riderBonus(p, ctx).forEach(function (o) {
      if (o.dice) {
        terms.push(o.dice[0] + 'd' + o.dice[1]);
        maxDice += o.dice[0] * o.dice[1];
        rawTerms.push({ n: o.dice[0], d: o.dice[1] });
        return;
      }
      (o.to === 'hit' ? A : Dp).push(o);
      if (o.to === 'hit') atk += o.v;
    });
    dice = terms.join('+');
    if (mm)
      Dp.push({
        v: mmHalf ? Math.floor(mod(mm[1]) / 2) : mod(mm[1]),
        label: mm[1].slice(0, 3).toUpperCase() + ' 수정치' + (mmHalf ? '의 절반' : '')
      });
    /* "1[W] + Strength modifier + Wisdom modifier damage" 처럼 수정치가 둘 이상 붙는 피해: 첫 「damage」 앞까지에서 둘째부터 더 넣는다 */
    if (mm && cut >= 0) {
      var mre = /\+\s*(half |one-half )?(?:your )?(Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma) modifier/gi,
        m2,
        mi = 0,
        hd0 = hit.slice(0, cut);
      while ((m2 = mre.exec(hd0))) {
        if (mi++ === 0) continue;
        Dp.push({
          v: m2[1] ? Math.floor(mod(m2[2]) / 2) : mod(m2[2]),
          label: m2[2].slice(0, 3).toUpperCase() + ' 수정치' + (m2[1] ? '의 절반' : '')
        });
      }
    }
    if (enh) Dp.push({ v: enh, label: '강화 · ' + (itemEnh >= inh && itemEnh ? enhItem.n : '내재 보너스'), type: 'Enhancement' });
    var two = isW && W && /versatile/i.test(wsp['Properties'] || '') && !(ch.eq || {}).off;
    if (two) Dp.push({ v: 1, label: '양손으로 쥠 (Versatile, 보조 손이 비어 있음)' });
    Dp = Dp.concat(gd.rows, sp['_Flat'] ? { v: sp['_Flat'], label: '파워 자체 피해' } : []);
    var dbonus = Dp.reduce(function (a, o) {
        return a + (o.off ? 0 : o.v);
      }, 0),
      isDmg = /damage/i.test(hit);
    var dmg = dice ? dice + (dbonus ? (dbonus > 0 ? '+' : '') + dbonus : '') : isDmg && dbonus ? (dbonus > 0 ? '+' : '') + dbonus : '';
    /* 치명타: 주사위 최댓값 + 보정, 그리고 추가 주사위, High Crit 무기는 [W] 추가 */
    var crit = '';
    if (dice) {
      var mx = maxDice + dbonus,
        ex = [];
      /* 마법 무기 · 도구의 치명타 속성과 내재 보너스(+1마다 1d6) 가운데 큰 쪽 — 01-02 망령 님 결정(js/app/05_crit_dice.js) */
      var critSlot = isI ? 'impl' : W && W === db.byId[(ch.eq || {}).off] && W !== db.byId[(ch.eq || {}).main] ? 'off' : 'main',
        critAdd = isW || isI ? critLabel(ch, critSlot, enhItem, inh) : critLabel(ch, '', null, inh);
      if (critAdd) ex.push(critAdd);
      /* Wicked Blade 재주: 중검으로 하는 근접 기본 공격은 High Crit 으로 침 */
      var wicked = isW && W && has('wicked blade') && /heavy blade/i.test(wsp['Group'] || '') && /^melee basic attack$/i.test(p.n);
      if (isW && W && (wicked || /high crit/i.test(wsp['Properties'] || ''))) {
        var n = (r.stats['level'] || 1) >= 21 ? 3 : (r.stats['level'] || 1) >= 11 ? 2 : 1;
        ex.push('+' + n * +die[1] + 'd' + die[2] + ' (High Crit)');
      }
      crit = mx + (ex.length ? ' ' + ex.join(' ') : '');
    }
    return asSure({
      terms: rawTerms,
      dbonus: dbonus,
      isW: isW,
      isI: isI,
      enh: enh,
      half: half,
      prof: prof,
      die: die[1] + 'd' + die[2],
      dieMax: +die[1] * +die[2],
      atk: atk,
      vs: am[2],
      dmg: dmg,
      crit: crit,
      tool: W ? W.n : I ? I.n : isW ? '무기 없음' : isI ? '도구 없음' : '',
      noTool: !W && !I && (isW || isI),
      A: A,
      D: Dp,
      dice: dice,
      condA: ga.cond,
      condD: gd.cond
    });
  }
  function attackInfo(p, ctx) {
    p = eff(p, (ctx || calcCtx || {}).ch);
    ctx = ctx || calcCtx;
    if (!ctx) return null;
    if ((p.sp || {})['_Atk']) return itemAttackInfo(p, ctx);
    var sp = p.sp || {},
      q = ctx.ch.eq || {},
      kws = lc(sp['Keywords']);
    var isW = /(^|,)\s*weapon/.test(kws),
      isI = /(^|,)\s*implement/.test(kws),
      W = isW ? db.byId[q.main] : null,
      I = isI ? implBase(q) : null,
      Im = isI ? db.byId[q.implM] || I : null;
    if (isSureText(sp['Attack'])) return sureAttackInfo(p, ctx, W, I, isW ? db.byId[q.mainM] : Im);
    var main = calcAttack(p, ctx, W, I, isW ? db.byId[q.mainM] : Im, sp['Attack'] || sp['Primary Attack'], sp['Hit']);
    if (!main) return null;
    var out = { main: main },
      off = db.byId[q.off];
    if (isW && off && off.t === 'Weapon')
      out.off = calcAttack(p, ctx, off, null, db.byId[q.offM] || null, sp['Attack'] || sp['Primary Attack'], sp['Hit']);
    if (sp['Secondary Attack'])
      out.sec = calcAttack(
        Object.assign({}, p, { _sec: 1 }),
        ctx,
        W,
        I,
        isW ? db.byId[q.mainM] : Im,
        sp['Secondary Attack'],
        sp['Secondary Hit'] || ''
      );
    return out;
  }
  function attackDetail(p, ctx) {
    var ai = attackInfo(p, ctx);
    if (!ai) return '';
    var block = function (x, title) {
      var h = '<div class="padc"><strong>' + title + (x.sure ? ' · ' : ' · 공격 ') + esc(atkWords(x)) + '</strong>' + x.A.map(bonusLine).join('');
      if (x.dmg)
        h +=
          '<strong>피해 ' +
          esc(x.dmg) +
          '</strong>' +
          (x.dice ? '<div class="bl"><b>' + esc(x.dice) + '</b><span>주사위</span></div>' : '') +
          x.D.map(bonusLine).join('') +
          (x.crit ? '<div class="bl"><b class="cr">치명타</b><span>' + esc(x.crit) + '</span></div>' : '');
      if (x.condA.length || x.condD.length)
        h +=
          '<strong class="cnh">조건부 (위 숫자에 넣지 않음)</strong>' +
          x.condA
            .map(function (o) {
              o = Object.assign({}, o, { label: '공격 · ' + o.label });
              return bonusLine(o);
            })
            .join('') +
          x.condD
            .map(function (o) {
              o = Object.assign({}, o, { label: '피해 · ' + o.label });
              return bonusLine(o);
            })
            .join('');
      return h + '</div>';
    };
    return (
      (ai.main.noTool
        ? '<p class="hint notool" style="margin:0 0 4px">' +
          (ai.main.isI
            ? '도구 파워예요. 장비의 도구 칸에 성표 · 지팡이 같은 도구를 끼워야 강화와 도구에 붙는 보정(익스퍼타이즈 등)이 들어가요.'
            : '무기 파워예요. 장비의 주 무기 칸에 무기를 끼워야 숙련 · 강화 · 무기에 붙는 보정이 들어가요.') +
          '</p>'
        : '') +
      block(ai.main, ai.main.tool || '공격') +
      (ai.off ? block(ai.off, '보조 손 · ' + ai.off.tool) : '') +
      (ai.sec ? block(ai.sec, '2차 공격') : '') +
      '<p class="hint" style="margin:4px 0 0">줄 그어진 것은 같은 종류의 더 큰 보너스에 밀려 빠진 것이에요.</p>'
    );
  }
  document.addEventListener('click', function (ev) {
    var pa = ev.target.closest('.pa');
    if (!pa) return;
    var card = pa.closest('.pc'),
      e = card && EL(card.getAttribute('data-pc'));
    if (!e) return;
    var nx = pa.nextElementSibling;
    if (nx && nx.classList.contains('pad')) {
      nx.remove();
      return;
    }
    var ctx = pa.closest('#teamSheet') && teamCalc ? teamCalc : res ? { r: res, ch: cur } : calcCtx,
      d = document.createElement('div');
    d.className = 'pad';
    d.innerHTML = attackDetail(e, ctx);
    pa.after(d);
  });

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
  /* ── 조각 05_crit_dice.js — 치명타 추가 주사위(마법 무기 · 도구의 글, 손으로 적은 값, High Crit) ── */
  /* 01-01 망령 「제작기에서 무기 크리티컬 추가 다이스 설정하는 방법 없음?」: 무기 · 도구 칸에 적은 값(eq.crit[main · off · impl])이 있으면 마법 물품의 글 대신 그것.
   * 「+1d6 damage per plus」 는 강화 수만큼 곱한다. 맵툴에는 High Crit 까지 더해 나간다(속성 CritRoll) */
  var CRIT_SLOTS = ['main', 'off', 'impl'];
  /* 「+2d8」 · 「2d8 + 5」 → 「2d8+5」. 안 쓰면 「0」, 못 읽으면 null */
  function critText(t) {
    var x = String(t || '')
      .replace(/\s+/g, '')
      .replace(/^\+/, '')
      .toLowerCase();
    if (x === '없음') return '0';
    return /^(?:\d+d\d+|\d+)(?:\+(?:\d+d\d+|\d+))*$/.test(x) ? x : null;
  }
  /* 마법 물품의 치명타 글에서 주사위만 */
  function critOfItem(item) {
    var t = ((item && item.sp) || {})['Critical'] || '',
      m = /(\d+)d(\d+)/.exec(t);
    if (!m) return '0';
    return m[1] * (/per plus/i.test(t) ? plusN(item) || 1 : 1) + 'd' + m[2];
  }
  function inherentPlus(r) {
    return ((r && r.stats) || {})['inherent attack'] || 0;
  }
  /* 01-02 망령 「비단 하우스룰에서 이거 치명타 보너스 적용 되있음?」 → 「넣고, 마법 무기와는 큰 쪽만」(11-16 「내재 보너스는 치명타 주사위를 주지 않는다」 를 바꿈) ·
   * 「큰쪽의 기준은 ND6 기준으로 n이 높은 것」: 내재 보너스 +N 이면 Nd6. 마법 무기 · 도구의 치명타 주사위와는 개수가 많은 쪽 하나, 같으면 물품 것 */
  function inherentCrit(item, inh) {
    return inh > parseInt(critOfItem(item), 10) ? inh + 'd6' : '';
  }
  function autoCrit(item, inh) {
    return inherentCrit(item, inh) || critOfItem(item);
  }
  function critSet(ch, slot) {
    return ((ch.eq || {}).crit || {})[slot] || '';
  }
  /* High Crit 무기: 영웅 1[W] · 패러곤 2[W] · 에픽 3[W] */
  function highCrit(w, level) {
    var sp = (w && w.sp) || {},
      die = /(\d+)d(\d+)/.exec(sp['Damage'] || '');
    if (!die || !/high crit/i.test(sp['Properties'] || '')) return '';
    return (level >= 21 ? 3 : level >= 11 ? 2 : 1) * die[1] + 'd' + die[2];
  }
  /* 맵툴 CritRoll 한 줄 */
  function critRoll(ch, slot, item, w, inh) {
    return (
      [critSet(ch, slot) || autoCrit(item, inh), highCrit(w, ch.level || 1)]
        .filter(function (x) {
          return x && x !== '0';
        })
        .join('+') || '0'
    );
  }
  /* 파워 카드의 치명타 글: 적은 값 > 내재 보너스와 마법 물품 가운데 큰 쪽. slot 이 없으면(맨손 · 도구 없는 파워) 내재 보너스만 */
  function critLabel(ch, slot, item, inh) {
    var own = critSet(ch, slot);
    if (own) return own === '0' ? '' : '+' + own;
    if (inherentCrit(item, inh)) return '+' + inherentCrit(item, inh) + ' (내재 보너스)';
    var t = ((item && item.sp) || {})['Critical'] || '';
    return /per plus/i.test(t) ? t.replace(/\d+d\d+/, critOfItem(item)).replace(/\s*per plus/i, '') : t;
  }
  /* 시트 장비 칸의 입력 */
  function critField(ch, slot, item, inh) {
    var own = critSet(ch, slot),
      auto = autoCrit(item, inh);
    return (
      '<label class="gt-crit" title="치명타 때 더 굴릴 주사위. 비우면 마법 무기 · 도구의 치명타 글과 내재 보너스(+1마다 1d6) 가운데 큰 쪽이에요. 안 굴리려면 0"><small>치명타 추가</small><input type="text" data-crit="' +
      slot +
      '" value="' +
      esc(own) +
      '" placeholder="' +
      (auto === '0' ? '예: 2d6' : auto + ' (자동)') +
      '"></label>'
    );
  }
  document.addEventListener('change', function (ev) {
    var slot = ev.target.getAttribute && ev.target.getAttribute('data-crit');
    if (!cur || CRIT_SLOTS.indexOf(slot) < 0) return;
    var raw = ev.target.value.trim(),
      v = raw ? critText(raw) : '';
    if (v === null) {
      toast('주사위는 2d6 · 1d8+3 처럼 적어 주세요');
      ev.target.value = critSet(cur, slot);
      return;
    }
    var q = (cur.eq = cur.eq || {}),
      all = Object.assign({}, q.crit);
    if (v) all[slot] = v;
    else delete all[slot];
    if (Object.keys(all).length) q.crit = all;
    else delete q.crit;
    rebuild();
  });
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
      hasI = !!implBase(q),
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
      I = tool === '도구' ? implBase(q) : null,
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
  /* ── 조각 05_level_step.js — 레벨로 오르는 줄(「Level 6: 2d6 additional hit points.」)을 본문의 수에 넣기 ── */
  /* 01-02 망령 「치유의 말」 에서 찾음(노트 923): 추천 구문이 늘 1레벨 주사위(회복 서지+1d6)라 6레벨부터 오르지 않던 것.
   * 지금 레벨의 줄과 같은 꼴의 말을 본문에서 찾아 그 수로 바꾼 글을 자동화 추천이 읽는다.
   * 카드와 맵툴 글은 원문 그대로(레벨 줄이 다 보인다), 명중 · 피해 굴림의 레벨 줄은 05_attack_calc 가 센다 */
  var STEP_LINE = /^\s*(?:Level (\d+)|(\d+)(?:st|nd|rd|th) Level|(\d+) ?레벨)\s*[:：]\s*(.+)$/i,
    STEP_NUM = '(?:\\d+d\\d+|\\d+)',
    STEP_FIELDS = ['Hit', 'Miss', 'Effect'],
    /* 레벨 줄 한 마디 → [본문에서 찾을 말(숫자는 아무 수나), 넣을 말]. 위에서부터 해 보고 본문에 있는 첫 꼴을 쓴다 */
    STEP_FORMS = [
      function (s) {
        return [s, s];
      },
      /* 「1d6 + Charisma modifier additional hit points」 ↔ 본문 「additional hit points equal to your Charisma modifier」 */
      function (s) {
        var m = /^(?:.+? \+ )?((?:your )?\w+ modifier) ((?:[a-z]+ )?(?:hit points|damage))$/i.exec(s);
        return m && [m[2] + ' equal to ' + m[1], m[2] + ' equal to ' + s.slice(0, -m[2].length - 1)];
      },
      /* 「Healing surge value + your Wisdom modifier + 2」 ↔ 본문에는 「+ 2」 가 없다 */
      function (s) {
        var m = /^(.+) \+ \d+$/.exec(s);
        return m && [m[1], s];
      },
      /* 「The target regains 1d6 additional hit points」 ↔ 본문 「The target can spend a healing surge」(복원의 룬) */
      function (s) {
        var m = /^the target regains (.+ additional hit points)$/i.exec(s);
        return m && ['spend a healing surge', 'spend a healing surge and regain ' + m[1]];
      }
    ];
  /* 글 → 본문(base)과 레벨 줄들(steps) */
  function stepsOf(text) {
    var out = { base: [], steps: [] };
    String(text || '')
      .split('\n')
      .forEach(function (l) {
        var m = STEP_LINE.exec(l);
        if (m) out.steps.push({ lv: +(m[1] || m[2] || m[3]), text: m[4].trim() });
        else out.base.push(l);
      });
    return out;
  }
  /* 말 → 숫자 자리에 아무 수나 들어가는 정규식 */
  function stepShape(words) {
    var src = words
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\d+d\d+|\d+/g, STEP_NUM)
      .replace(/\b(?:your )?(?=\w+ modifier)/gi, '(?:your )?')
      .replace(/squares?\b/g, 'squares?')
      .replace(/ +/g, '\\s+');
    return new RegExp('(?<![\\w+])' + src + '(?!\\w)', 'i');
  }
  /* 꼴이 하나도 안 맞을 때: 본문에도 레벨 줄에도 주사위가 하나뿐이면 그 주사위만(한국어로 적은 파워는 거의 이쪽) */
  function stepDice(base, step) {
    var re = /\d+d\d+/g,
      a = base.match(re) || [],
      b = step.match(re) || [];
    return a.length === 1 && b.length === 1 ? base.replace(a[0], b[0]) : base;
  }
  function stepInto(base, sentence) {
    sentence = sentence.trim();
    for (var i = 0; i < STEP_FORMS.length; i++) {
      var f = STEP_FORMS[i](sentence),
        m = f && stepShape(f[0]).exec(base);
      /* 빌드 줄이 이미 바꾼 수(RIDER_MARK)는 건드리지 않는다 */
      if (m && !/9\d{4}/.test(m[0])) return base.slice(0, m.index) + f[1] + base.slice(m.index + m[0].length);
    }
    return stepDice(base, sentence);
  }
  /* 지금 레벨에 드는 가장 높은 줄을 본문에 넣은 글 */
  function levelText(text, lv) {
    var got = stepsOf(text),
      now = got.steps.reduce(
        function (a, b) {
          return b.lv <= lv && b.lv > a.lv ? b : a;
        },
        { lv: 0, text: '' }
      );
    return now.text
      .split(/\.\s+|\.$/)
      .filter(Boolean)
      .reduce(stepInto, got.base.join('\n'));
  }
  function levelSp(sp, lv) {
    var out = Object.assign({}, sp);
    STEP_FIELDS.forEach(function (k) {
      if (out[k]) out[k] = levelText(out[k], lv);
    });
    return out;
  }
  /* 이 파워의 수가 바뀌는 레벨들(1 포함). 오르는 줄이 없으면 빈 목록 */
  function stepLevels(p) {
    var out = [];
    STEP_FIELDS.forEach(function (k) {
      stepsOf((p.sp || {})[k]).steps.forEach(function (x) {
        if (out.indexOf(x.lv) < 0) out.push(x.lv);
      });
    });
    return out.length ? out.concat(1) : out;
  }
  /* 시트에 넣어 둔 구문: 다른 레벨의 추천과 똑같은 줄이면 지금 레벨의 추천으로 읽는다(레벨이 올라도 다시 넣지 않아도 되게). 손으로 고친 줄은 그대로 */
  function fxAtLevel(p, text, ctx, isAtk) {
    var levels = text ? stepLevels(p) : [];
    if (!levels.length) return text;
    var now = riderSuggest(p, ctx, isAtk),
      lines = String(text).split('\n');
    levels.forEach(function (lv) {
      var old = riderSuggest(p, ctx, isAtk, lv);
      if (old.length !== now.length) return;
      lines = lines.map(function (l) {
        var i = old.indexOf(l.trim());
        return i >= 0 && now.indexOf(l.trim()) < 0 ? now[i] : l;
      });
    });
    return lines.join('\n');
  }
  /* ── 조각 05_sure_attack.js — 확정 명중(굴림 없는 공격)의 계산과 보이는 글 ── */
  /* 12-30 망령 「원거리 광역기로 표시는 뜨는데 명중굴림을 안하는 기능도 있으면 좋을것 같거든요 · 확정명중류들」:
   * 파워의 Attack 칸이 「확정 명중」 이면 거리 · 범위 · 피해는 공격 그대로이고 굴림 · 치명타만 없다. 시트 「성능 고치기」 · 홈브류 · 아르마 공격 칸이 같은 낱말(vs 확정)을 쓴다 */
  var SURE = D4EArmaAtk.SURE;
  function isSureText(t) {
    return /(?:확정|자동)\s*명중/.test(String(t || ''));
  }
  /* calcAttack 이 센 것 → 확정 명중이면 명중 쪽을 비운다 */
  function asSure(m) {
    if (m.vs !== SURE) return m;
    var flat = !m.dice && !!m.dmg;
    return Object.assign(m, { sure: 1, atk: 0, A: [], condA: [], crit: '', flatOnly: flat, dmg: flat ? m.dmg.replace(/^\+/, '') : m.dmg });
  }
  /* 「2 + Intelligence modifier force damage. Level 11: 3 + …」(Magic Missile)의 주사위 없는 수 — 지금 레벨에 맞는 줄에서 */
  function sureFlat(text, lv) {
    var line = String(text || '').split(/\n|\.\s+(?=Level \d)/)[0];
    String(text || '').replace(/Level (\d+):\s*([^\n]*)/g, function (all, n, t) {
      if (+n <= lv) line = t;
      return all;
    });
    var m = /(?:^|\s)(\d+)\s*(?=\+|[a-z]*\s*damage)/i.exec(line.split(/damage/i)[0] + ' damage');
    return m ? +m[1] : 0;
  }
  /* Attack 칸이 확정 명중인 파워: 피해 글은 Hit, 없으면 Effect */
  function sureAttackInfo(p, ctx, W, I, enhItem) {
    var sp = p.sp,
      text = sp['Hit'] || sp['Effect'] || '',
      p2 = Object.assign({}, p, { sp: Object.assign({}, sp, { '_Flat': sureFlat(text, ctx.r.stats['level'] || 1) }) }),
      m = calcAttack(p2, ctx, W, I, enhItem, 'Strength vs. ' + SURE, text);
    return m && { main: m };
  }
  function vsWord(vs) {
    return gloss(vs === 'AC' ? 'Armor Class' : vs) || vs;
  }
  /* 「+12 vs AC」 또는 「확정 명중」 — 파워 카드 · 보정 내역 · 한 장 요약이 같이 쓴다 */
  function atkWords(m, vs) {
    return m.sure ? '확정 명중' : (m.atk >= 0 ? '+' : '') + m.atk + ' vs ' + (vs || vsWord(m.vs));
  }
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
            else if (D4EFx.isTrigger(q.w)) trAll.push(D4EFx.triggerRow(q, clean(it.n)));
          });
          o = o.filter(function (q) {
            return q.w !== 'p' && !D4EFx.isTrigger(q.w) && !(hits && PAS_HIT[q.w]);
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

  /* ── 조각 07_look.js — 수치 · 칸의 그림글자와 색, 보정 한 줄, 수치 내역 ── */
  /* 01-02 망령 「저런식으로 되있는 것들 전체적으로 다 꾸며줘 너무 무미건조하잖아 가시성도 별로고」:
   * 회색 줄만 늘어놓던 표(고르기 비교 · 수치 내역 · 종족/클래스 칸 · 맵툴 미리 보기)가 여기 그림글자와 색을 같이 쓴다. */
  var LOOK_ICON = {
    heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
    plus: 'M12 5v14M5 12h14',
    shield: 'M12 3l7.5 2.8v5.7c0 4.6-3.2 7.7-7.5 9.5-4.3-1.8-7.5-4.9-7.5-9.5V5.8z',
    tower: 'M6 21V9.5M18 21V9.5M4.5 9.5V4h3.2v2.2h2.7V4h3.2v2.2h2.7V4h3.2v5.5zM10 21v-4.5a2 2 0 0 1 4 0V21M4 21h16',
    wind: 'M3 9h11.5a2.7 2.7 0 1 0-2.6-3.5M3 13h16a2.7 2.7 0 1 1-2.6 3.5M3 17h8',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.3a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z',
    speed: 'M5 6l6 6-6 6M12.5 6l6 6-6 6',
    bolt: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
    sword: 'M20 4l-9.5 9.5M20 4h-4.5L8 11.5M20 4v4.5L12.5 16M6.5 12l5.5 5.5M8.7 15.3L4 20',
    wand: 'M4 20L14.5 9.5M17 3v4M15 5h4M19.5 10.5v3M18 12h3M9 4v2.5M7.7 5.2h2.6',
    book: 'M12 6.5C10 5 7 4.5 4 5v13.5c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V20',
    gem: 'M7 4.5h10l4 5.5-9 10L3 10zM3 10h18M9.5 10L12 20l2.5-10',
    star: 'M12 3.5l2.6 5.4 5.9.800-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    talk: 'M4 5h16v11h-8.5L7 20v-4H4z',
    coin: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v8M9.5 10.5h5M9.5 13.5h5',
    weight: 'M6.5 9h11l2 11h-15zM12 9a2.7 2.7 0 1 1 0-5.4A2.7 2.7 0 0 1 12 9z',
    tag: 'M4 4h8l8.5 8.5-8 8L4 12zM8.2 8.2h.01',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    target: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2v4M12 18v4M2 12h4M18 12h4',
    size: 'M4 20L20 4M4 14v6h6M14 4h6v6',
    link: 'M9.5 14.5l5-5M8 11l-2.5 2.5a3.5 3.5 0 0 0 5 5L13 16M16 13l2.5-2.5a3.5 3.5 0 0 0-5-5L11 8',
    swap: 'M4 8.5h14M14.5 5L18 8.5 14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19'
  };
  function lookIcon(name) {
    return '<svg class="lki" viewBox="0 0 24 24" aria-hidden="true"><path d="' + LOOK_ICON[name] + '"/></svg>';
  }
  /* 수치 열쇠 → [이름, 그림글자, 색 이름(css 의 .tn-…)] */
  var STAT_LOOK = {
    'hit points': ['HP', 'heart', 'hp'],
    'healing surges': ['원기 횟수', 'plus', 'sg'],
    'healing surge value': ['원기 회복량', 'plus', 'sg'],
    'ac': ['AC', 'shield', 'ac'],
    'fortitude defense': ['Fort', 'tower', 'fo'],
    'reflex defense': ['Ref', 'wind', 're'],
    'will defense': ['Will', 'eye', 'wi'],
    'speed': ['이동 속도', 'speed', 'mv'],
    'initiative': ['우선권', 'bolt', 'in'],
    'saving throws': ['내성 굴림', 'shield', 'sg'],
    'death saving throws': ['죽음 내성 굴림', 'heart', 'hp'],
    'attack rolls': ['공격 굴림', 'target', 'hp'],
    'damage rolls': ['피해 굴림', 'sword', 'hp'],
    'damage': ['피해', 'sword', 'hp'],
    'inherent attack': ['내재 공격 · 피해', 'sword', 'in'],
    'inherent defense': ['내재 방어', 'shield', 'in'],
    'action points': ['액션 포인트', 'star', 'in']
  };
  /* 「저항 화염」 · 「공격 (근접)」처럼 꼬리표가 붙은 수치 */
  function scopedLook(k) {
    var m = /^resist:(.+)$/.exec(k);
    if (m) return ['저항 ' + (gloss(m[1]) || m[1]), 'shield', 'sg'];
    m = /^(.+):(attack|damage)$/.exec(k);
    if (!m) return null;
    var scope = m[1]
      .split(',')
      .map(function (x) {
        x = x.trim();
        var e = db.byId[x.toUpperCase()];
        return e ? e.n : gloss(x.replace(/ group$/, '')) || x;
      })
      .join(' · ');
    return [(m[2] === 'attack' ? '공격' : '피해') + ' (' + scope + ')', m[2] === 'attack' ? 'target' : 'sword', 'hp'];
  }
  function sheetLook(k) {
    return STAT_LOOK[k] || scopedLook(k);
  }
  /* 능력치 · 기술까지. 모르는 수치는 열쇠 글자 그대로 */
  function statLook(k) {
    var ab = E.ABILITIES.filter(function (a) {
      return lc(a) === k;
    })[0];
    if (ab) return [AB_KO[ab], 'gem', 'ab'];
    var sk = (db.byType['Skill'] || []).filter(function (x) {
      return lc(x.n) === k;
    })[0];
    if (sk) return [koName('Skill', sk.n) || sk.n, 'star', 'sk'];
    return sheetLook(k) || [gloss(k) || k, 'star', 'sk'];
  }
  /* 칸 이름(무게 · 방어구 보너스 · 능력치 …) → 그림글자 · 색. 위에서부터 먼저 맞는 것 */
  var CELL_LOOK = [
    [/HP/, 'heart', 'hp'],
    [/^원기/, 'plus', 'sg'],
    [/선행|요구|발동/, 'lock', 'wi'],
    [/무게/, 'weight', 'sk'],
    [/가격/, 'coin', 'in'],
    [/방어|갑옷|저항/, 'shield', 'ac'],
    [/이동|속도/, 'speed', 'mv'],
    [/판정 벌점/, 'wind', 're'],
    [/피해|무기|치명타|공격|명중/, 'sword', 'hp'],
    [/도구|파워 원천|키워드/, 'wand', 'wi'],
    [/기술/, 'book', 'sg'],
    [/능력치|빌드|희귀도/, 'gem', 'ab'],
    [/시야/, 'eye', 'wi'],
    [/언어/, 'talk', 'mv'],
    [/크기|거리|사거리|손|부위/, 'size', 'fo'],
    [/대상|역할/, 'target', 'hp'],
    [/딸린/, 'link', 'ab'],
    [/레벨|티어|사용|숙련/, 'star', 'in']
  ];
  function cellLook(label) {
    return (
      CELL_LOOK.filter(function (x) {
        return x[0].test(label);
      })[0] || [0, 'tag', 'sk']
    );
  }
  function signed(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  /* 보정 한 줄(파워 카드의 명중 · 피해 내역과 시트의 수치 내역이 같이 쓴다). o = { v, label, type, scope, cond, off } */
  function bonusLine(o) {
    return (
      '<div class="bl' +
      (o.off ? ' off' : '') +
      '"><b class="' +
      (o.v < 0 ? 'dn' : 'up') +
      '">' +
      signed(o.v) +
      '</b><span>' +
      esc(o.label) +
      (o.type ? ' <i>' + esc(gloss(o.type + ' Bonus') || o.type) + '</i>' : '') +
      (o.scope ? ' <small>' + esc(o.scope) + '</small>' : '') +
      (o.cond ? ' <small>' + esc(glossAuto ? gsub(o.cond) : o.cond) + '</small>' : '') +
      '</span></div>'
    );
  }
  function bonusSource(id) {
    var e = db.byId[id];
    if (!e) return String(id || '');
    if (e.t === 'Level') return e.n + '레벨 기본 규칙';
    return /Rules$/.test(e.t) || /Rules$/.test(e.n) ? '기본 규칙' : koOr(e) + ' (' + typeKo(e.t) + ')';
  }
  /* 번역이 있으면 그 이름만 */
  function koOr(e) {
    return (tview(e) && TR(e) && TR(e).n) || nm(e);
  }
  /* 특성 이름 옆의 짧은 설명 한 줄: 번역 → 용어 자동 번역 → 원문 */
  function shortHint(e) {
    var orig = (e.sp || {})['Short Description'];
    if (!orig) return '';
    var ko = tview(e) && ((TR(e) || {}).f || {})['Short Description'];
    return ' <span class="hint">' + esc(ko || (glossAuto && tview(e) ? gsub(orig) : orig)) + '</span>';
  }
  /* 시트에서 수치를 눌렀을 때: 큰 합계 · 몫 막대 · 보정 줄. 0 인 줄은 뺀다 */
  function whyHtml(r, k) {
    var look = statLook(k),
      rows = (r.breakdown[k] || []).filter(function (x) {
        return x.v;
      }),
      counted = rows.filter(function (x) {
        return !x.off && !x.cond && x.v > 0;
      });
    return (
      '<button class="mini ghost wx" data-whyx="1">닫기</button><div class="wh tn-' +
      look[2] +
      '">' +
      lookIcon(look[1]) +
      '<b>' +
      esc(look[0]) +
      '</b><strong>' +
      (r.stats[k] || 0) +
      '</strong></div>' +
      (counted.length > 1
        ? '<div class="wbar tn-' +
          look[2] +
          '">' +
          counted
            .map(function (x) {
              return '<span style="flex:' + x.v + '" title="' + esc(bonusSource(x.src)) + '">' + x.v + '</span>';
            })
            .join('') +
          '</div>'
        : '') +
      rows
        .map(function (x) {
          return bonusLine({ v: x.v, label: bonusSource(x.src), type: x.type, cond: x.cond, off: x.off });
        })
        .join('') +
      (rows.some(function (x) {
        return x.off || x.cond;
      })
        ? '<p class="hint">줄 그어진 것은 겹치지 않아 빠졌거나 조건부 보너스예요.</p>'
        : '')
    );
  }
  /* ── 조각 07_power_card.js — 파워 카드 ── */
  /* ---------- 파워 카드 ---------- */
  var USE_KO = { 'at-will': '무제한', 'encounter': '조우', 'daily': '일일' };
  var ACT_KO = {
    'standard action': '표준 행동',
    'move action': '이동 행동',
    'minor action': '보조 행동',
    'free action': '자유 행동',
    'immediate interrupt': '즉시 방해',
    'immediate reaction': '즉시 반응',
    'opportunity action': '기회 행동',
    'no action': '행동 없음'
  };
  /* 겹친 칸 이름표: "Hit (2)" → 명중, "Secondary Hit" → 2차 명중, "Tertiary Hit" → 3차 명중 */
  function rowLabel(k) {
    k = String(k)
      .trim()
      .replace(/ \(\d+\)$/, '');
    var m = /^(Secondary|Tertiary) (.+)$/.exec(k),
      whole = gloss(k) || ROW_KO[k] || F_KO[k];
    if (whole) return whole;
    if (m) {
      var b = gloss(m[2]) || ROW_KO[m[2]] || F_KO[m[2]] || m[2];
      return (m[1] === 'Secondary' ? '2차 ' : '3차 ') + b;
    }
    return k;
  }
  var ROW_KO = {
    'Trigger': '발동 조건',
    'Requirement': '요구 조건',
    'Prerequisite': '선행 조건',
    'Target': '대상',
    'Primary Target': '1차 대상',
    'Secondary Target': '2차 대상',
    'Attack': '공격',
    'Primary Attack': '1차 공격',
    'Secondary Attack': '2차 공격',
    'Hit': '명중',
    'Miss': '빗나감',
    'Effect': '효과',
    'Special': '특수',
    'Sustain': '유지',
    'Sustain Minor': '유지 (보조)',
    'Sustain Standard': '유지 (표준)',
    'Sustain Move': '유지 (이동)',
    'Augment': '증강',
    'Aftereffect': '후속 효과',
    'Level': '레벨'
  };
  var ROW_ORDER = [
    'Trigger',
    'Requirement',
    'Prerequisite',
    'Target',
    'Primary Target',
    'Attack',
    'Primary Attack',
    'Hit',
    'Miss',
    'Effect',
    'Secondary Target',
    'Secondary Targets',
    'Secondary Attack',
    'Secondary Hit',
    'Secondary Miss',
    'Secondary Effect',
    'Tertiary Target',
    'Tertiary Attack',
    'Tertiary Hit',
    'Tertiary Miss',
    'Tertiary Effect',
    'Aftereffect',
    'Sustain',
    'Sustain Minor',
    'Sustain Move',
    'Sustain Standard',
    'Special'
  ];
  var PC_SKIP = {
    'Power Usage': 1,
    'Display': 1,
    'Keywords': 1,
    'Action Type': 1,
    'Attack Type': 1,
    'Power Type': 1,
    'Class': 1,
    'Level': 1,
    'type': 1,
    'Full Text': 1
  };
  /* 주사위 · [W] · 방어 이름을 굵게 */
  var rich = function (t) {
    return esc(t)
      .replace(/(\d+d\d+|\d+\[W\]|\b(?:AC|Fortitude|Reflex|Will)\b)/g, '<b>$1</b>')
      .replace(/\n\s*/g, '<br>');
  };
  function usageKo(p) {
    var u = lc(p.sp && p.sp['Power Usage']);
    for (var k in USE_KO)
      if (u.indexOf(k) >= 0) return USE_KO[k] + (u.replace(k, '').trim() ? ' ' + p.sp['Power Usage'].replace(new RegExp(k, 'i'), '').trim() : '');
    return (p.sp && p.sp['Power Usage']) || '';
  }
  /* 딸린 파워(_ChildPower: Fire Hawk → Fire Hawk Attack 같은 2차 공격 · 연계 파워)는 어미 카드 안에 같이 보여 준다 */
  /* 아이템 파워: 마법 물품의 「Power」 칸 글("Power (Daily): Minor Action. …")을 파워 카드로 만든다. 장비 칸에 낀 것만. */
  var ITEMPW = {};
  function itemPowersOf(e) {
    if (ITEMPW[e.id]) return ITEMPW[e.id];
    var P = String((e.sp || {})['Power'] || '').trim(),
      out = [];
    if (!P) return (ITEMPW[e.id] = out);
    var parts = P.split(/\n(?=(?:(?:Attack|Utility) )?(?:Power\s*\(|Utility \())/).filter(function (x) {
      return /^(?:(?:Attack|Utility) )?(?:Power|Utility)\b/.test(x.trim());
    });
    parts.forEach(function (tx0, i) {
      tx0 = tx0.trim();
      var head = tx0.split('\n')[0];
      var u = /\b(Daily|Encounter|At-Will|Consumable)\b/i.exec(head),
        use = u
          ? u[1].replace(/^./, function (c) {
              return c.toUpperCase();
            })
          : 'Daily';
      var am = /\b((?:Standard|Move|Minor|Free|No|Opportunity) Action|Immediate (?:Interrupt|Reaction))\b/i.exec(tx0),
        act = am
          ? am[1]
              .replace(/\b\w/g, function (c) {
                return c.toUpperCase();
              })
              .replace(/ Action$/, ' Action')
          : '';
      var kw = [];
      var pm = /\(([^)]*)\)/.exec(head);
      if (pm)
        pm[1].split(/[•✦,*]/).forEach(function (k) {
          k = k.trim();
          if (k && !/^(Daily|Encounter|At-Will|Consumable)$/i.test(k) && !/Action$/i.test(k)) kw.push(k);
        });
      /* 본문: 머리(「Power (…): Minor Action.」)를 떼고, Trigger/Effect 같은 이름표가 있으면 칸으로 나눈다 */
      var body = tx0;
      if (am) {
        var ai = tx0.indexOf(am[0]) + am[0].length;
        body = tx0.slice(ai).replace(/^\)?\s*[.:]?\s*/, '');
      } else body = tx0.replace(/^[^:]*:\s*/, '');
      var atk = D4EArma.is(e) ? D4EArmaAtk.split(body) : null;
      if (atk && atk.atk) body = atk.text;
      var sp = { 'Power Usage': use, 'Display': 'Item Power', 'Power Type': 'Item', '_Item': e.id };
      if (act) sp['Action Type'] = act;
      if (kw.length) sp['Keywords'] = kw.join(', ');
      if (atk && atk.atk) Object.assign(sp, D4EArmaAtk.toSp(atk.atk));
      var lab = /(?:^|\n|\.\s+)(Trigger|Requirement|Target|Attack|Hit|Miss|Effect|Special|Sustain \w+):\s*/g,
        lm,
        marks = [];
      while ((lm = lab.exec(body))) marks.push({ k: lm[1], at: lm.index + (/^\./.test(lm[0]) ? 1 : 0), end: lab.lastIndex });
      if (marks.length) {
        var pre = body.slice(0, marks[0].at).trim();
        marks.forEach(function (m, j) {
          var v = body.slice(m.end, j + 1 < marks.length ? marks[j + 1].at : body.length).trim();
          if (v) sp[m.k] = v;
        });
        if (pre) sp['Effect'] = pre + (sp['Effect'] ? '\n' + sp['Effect'] : '');
      } else if (body.trim()) sp['Effect'] = body.trim();
      out.push({
        id: e.id + '~p' + (i + 1),
        n: e.n + (parts.length > 1 ? ' (' + (i + 1) + ')' : ''),
        t: 'Power',
        src: e.src,
        sp: sp,
        cat: [],
        _item: e.id
      });
    });
    return (ITEMPW[e.id] = out);
  }
  function itemPowers(ch) {
    var q = (ch && ch.eq) || {},
      seen = {},
      out = [];
    Object.keys(q).forEach(function (k) {
      [].concat(q[k] || []).forEach(function (id) {
        var e = db.byId[id];
        if (!e || seen[id] || e.t === 'Power') return;
        seen[id] = 1;
        itemPowersOf(e).forEach(function (p) {
          out.push(p);
        });
      });
    });
    return out;
  }
  function childPowers(p) {
    return String((p.sp || {})['_ChildPower'] || '')
      .split(',')
      .map(function (x) {
        return db.byId[x.trim()];
      })
      .filter(function (c) {
        return c && c.t === 'Power' && c.id !== p.id;
      });
  }
  function isChildOwned(r, p) {
    var par = (p.sp || {})['_ParentPower'];
    return !!(
      par &&
      r.owned[par] &&
      childPowers(r.owned[par]).some(function (c) {
        return c.id === p.id;
      })
    );
  }
  /* 사이오닉 증강 버전(_AugmentVersions: 「… (Augment N)」)도 어미 카드 안에 접어서 넣는다 */
  function augVersions(p) {
    return String((p.sp || {})['_AugmentVersions'] || '')
      .split(',')
      .map(function (x) {
        return db.byId[x.trim()];
      })
      .filter(function (c) {
        return c && c.t === 'Power';
      });
  }
  function augLabel(c) {
    var m = /\(Augment (\d+)\)\s*$/.exec(c.n);
    return m ? '증강 ' + m[1] + (m[1] === '0' ? ' · 포인트 안 씀' : ' · 파워 포인트 ' + m[1]) : c.n;
  }
  function powerCard(p, open, nested) {
    var kids = nested ? [] : childPowers(p),
      augs = nested ? [] : augVersions(p);
    p = eff(p, calcCtx && calcCtx.ch);
    var sp = p.sp || {},
      cls = usageClass(p),
      act = sp['Action Type'] || '',
      rows = [],
      seen = {};
    var plan = riderPlan(p, calcCtx);
    var add = function (k) {
      if (sp[k] == null || seen[k] || PC_SKIP[k] || k.charAt(0) === '_') return;
      seen[k] = 1;
      if (plan && plan.rows[k]) {
        rows.push(riderRow(p, k, plan));
        return;
      }
      rows.push(
        '<div class="pr' +
          (k === '하우스룰' ? ' hr' : '') +
          '"><b>' +
          esc(k === '하우스룰' ? k : rowLabel(k)) +
          '</b><span>' +
          (k === '하우스룰' ? rich(sp[k]) : riderTx(p, k, sp[k], plan)) +
          '</span></div>'
      );
    };
    add('하우스룰');
    ROW_ORDER.forEach(add);
    Object.keys(sp).forEach(add);
    if (calcCtx && calcCtx.r.mods)
      calcCtx.r.mods.forEach(function (m) {
        if (
          m.name !== p.n ||
          (m.type && m.type !== 'Power') ||
          m.value == null ||
          !String(m.value).trim() ||
          /^[\d.+-]+$/.test(String(m.value).trim())
        )
          return;
        var se = db.byId[m.src];
        rows.push(
          '<div class="pr md"><b>' +
            esc(se ? se.n : m.field) +
            '</b><span>' +
            (tv && glossAuto ? rich(gsub(m.value)) : rich(m.value)) +
            '</span></div>'
        );
      });
    var tv = tview(p),
      sub = function (x) {
        return tv && glossAuto ? gsub(x) : x;
      };
    var h =
      '<details class="pc ' +
      cls +
      '"' +
      (open ? ' open' : '') +
      ' data-pc="' +
      esc(p.id) +
      '"><summary><span class="pn">' +
      tname(p) +
      '</span>' +
      (function () {
        var a0 = attackInfo(p),
          m0 = a0 && a0.main;
        return m0
          ? '<span class="ps">' + (m0.sure ? '확정' : (m0.atk >= 0 ? '+' : '') + m0.atk) + (m0.dmg ? ' · ' + esc(m0.dmg) : '') + '</span>'
          : '';
      })() +
      (cls.indexOf('util') >= 0 ? '<span class="pu ' + USE_CL[usageOrder(p)] + '">' + USE_NAMES[usageOrder(p)] + '</span>' : '') +
      '<span class="pd">' +
      esc(sp['Display'] || '') +
      '</span></summary>';
    h +=
      '<div class="pm"><span><i class="dot"></i>' +
      esc(usageKo(p)) +
      (sp['Keywords'] ? ' ✦ ' + (tv && TR(p) && (TR(p).f || {})['Keywords'] ? esc(TR(p).f['Keywords']) : esc(sub(sp['Keywords']))) : '') +
      '</span><span>' +
      esc(gloss(act) || ACT_KO[lc(act)] || act) +
      (sp['Attack Type'] ? ' · ' + riderTx(p, 'Attack Type', sp['Attack Type'], plan, true) : '') +
      '</span></div>';
    var aiA = attackInfo(p),
      ai = aiA && aiA.main;
    if (ai)
      h +=
        '<div class="pa" title="누르면 보정 내역"><span>' +
        (ai.sure ? '<b>확정 명중</b>' : '공격 <b>' + (ai.atk >= 0 ? '+' : '') + ai.atk + '</b> vs ' + esc(vsWord(ai.vs))) +
        '</span>' +
        (ai.dmg ? '<span>피해 <b>' + esc(ai.dmg) + '</b></span>' : '') +
        (ai.crit ? '<span class="cr">치명타 ' + esc(ai.crit) + '</span>' : '') +
        (aiA.off ? '<span class="cr">보조 손 ' + (aiA.off.atk >= 0 ? '+' : '') + aiA.off.atk + ' · ' + esc(aiA.off.dmg) + '</span>' : '') +
        (aiA.sec
          ? '<span class="cr">2차 ' +
            (aiA.sec.atk >= 0 ? '+' : '') +
            aiA.sec.atk +
            ' vs ' +
            esc(aiA.sec.vs === 'Fortitude' ? 'Fort' : aiA.sec.vs === 'Reflex' ? 'Ref' : aiA.sec.vs) +
            (aiA.sec.dmg ? ' · ' + esc(aiA.sec.dmg) : '') +
            '</span>'
          : '') +
        (ai.tool ? '<small' + (ai.noTool ? ' class="notool"' : '') + '>' + esc(ai.tool) + ' ▾</small>' : '<small>▾</small>') +
        '</div>';
    h += abilityPicker(p);
    h +=
      '<div class="pb">' +
      (p.fl ? '<p class="pfl">' + (tv && TR(p) && TR(p).fl ? esc(TR(p).fl) : esc(p.fl)) + '</p>' : '') +
      rows.join('') +
      (p.body && !rows.length ? '<div class="pr"><span>' + tx(p, '_body', p.body) + '</span></div>' : '') +
      (kids.length
        ? '<div class="pkids"><small>이 파워에 딸린 파워</small>' +
          kids
            .map(function (c) {
              return powerCard(c, true, true);
            })
            .join('') +
          '</div>'
        : '') +
      (augs.length
        ? '<div class="pkids paug"><small>증강 버전 — 누르면 펼쳐져요</small>' +
          augs
            .map(function (c) {
              return '<div class="paugl">' + esc(augLabel(c)) + '</div>' + powerCard(c, false, true);
            })
            .join('') +
          '</div>'
        : '') +
      (p.src && !nested ? '<p class="psrc">' + esc(p.src.join(', ')) + '</p>' : '') +
      '</div>' +
      trBar(p) +
      '</details>';
    return h;
  }

  /* ── 조각 08_sheet.js — 시트 ── */
  /* ---------- 시트 ---------- */
  /* 01-03 망령 「터프니스를 뺐는데 안 빠지는 버그」: 고른 것이 아니라 클래스 기능 등에 딸려 온 재주(쌍검 전투 방식 → 강인함)는 어디서 왔는지 적는다 */
  function featGiver(r, featId) {
    for (var k in r.owned) {
      var gives = (r.owned[k].r || []).some(function (rule) {
        return rule[0] === 'grant' && rule[1].name === featId;
      });
      if (gives && !/^(Level|Grants|Internal|Trait Package)$/.test(r.owned[k].t)) return r.owned[k];
    }
    return null;
  }
  function featGiverHtml(r, featId) {
    var giver = featGiver(r, featId);
    return giver
      ? '<span class="ft-a" title="고른 재주가 아니라 딸려 온 것이라 따로 뺄 수 없어요"><i>「' + esc(nm(giver)) + '」에 딸려 옴</i></span>'
      : '';
  }
  /* 고른 칸의 레벨(파워 · 재주가 몇 레벨 칸에서 왔는지). 레벨 칸이 아니면 파워 자체 레벨. */
  function slotLevels(r) {
    var m = {};
    (r.selects || []).forEach(function (x) {
      var se = db.byId[x.from];
      if (!se || se.t !== 'Level') return;
      (x.picked || []).forEach(function (id) {
        if (!(id in m)) m[id] = +se.n || 0;
      });
    });
    return m;
  }
  function pwLevel(p, lv) {
    return lv && lv[p.id] != null ? lv[p.id] : +(p.sp || {})['Level'] || 0;
  }
  function usageOrder(p) {
    var u = lc((p.sp || {})['Power Usage']);
    return u.indexOf('daily') >= 0 ? 2 : u.indexOf('encounter') >= 0 ? 1 : 0;
  }
  /* 12-14 감우(코드 정리): 같은 층에 USE_KO 가 두 번 선언돼 뒤의 배열이 앞의 표를 덮었다 — 파워 카드의 사용 조건이 At-Will · Daily 로 영어 그대로 나오던 원인. 차례 이름표는 USE_NAMES 로 */
  var USE_NAMES = ['무제한', '조우', '일일'],
    USE_CL = ['at', 'enc', 'day'];
  /* 기본으로 누구나 가진 파워(기본 공격 · 밀치기 · 붙잡기 · 기회 공격 · 숨 고르기): 시트에서 골라 숨길 수 있다 */
  var BASIC_PW = {
    'Melee Basic Attack': 1,
    'Ranged Basic Attack': 1,
    'Bull Rush Attack': 1,
    'Grab Attack': 1,
    'Opportunity Attack': 1,
    'Second Wind': 1
  };
  function isBasicPw(p) {
    return !!BASIC_PW[p.n];
  }
  var pwCfgOpen = false;
  function nmP(p) {
    var t = cur && cur.tr && cur.tr[p.id];
    return (t && t.n) || p.n;
  }
  function usageClass(p) {
    var u = lc(p.sp && p.sp['Power Usage']);
    var isU = /utility/i.test((p.sp && p.sp['Display']) || '');
    return isU ? 'util' : u.indexOf('daily') >= 0 ? 'day' : u.indexOf('encounter') >= 0 ? 'enc' : 'at';
  }
  /* 클래스 특성 · 종족 특성 · 숙련. 내 캐릭터에서는 만들기 칸의 고르기 아래에, 팀 시트에서는 시트 안에 나온다. */
  function extraHtml(ch, r) {
    var block = function (type) {
      return ownedOf(r, type)
        .filter(function (e) {
          return e.body || (e.sp && Object.keys(e.sp).length);
        })
        .map(function (e) {
          return (
            '<details class="ft cfd"><summary>' +
            esc(koOr(e)) +
            (e.sp && e.sp['하우스룰'] ? ' <span class="badge">하우스룰</span>' : '') +
            shortHint(e) +
            '</summary>' +
            cardHtml(e) +
            '</details>'
          );
        })
        .join('');
    };
    var cf = block('Class Feature'),
      rt = block('Racial Trait'),
      pf = ownedOf(r, 'Proficiency').filter(function (e) {
        return e.n !== 'Choose Nothing';
      });
    /* 홈브류 특성: PC 마다 다르므로 시트에서 바로 적는다(ch.hbx). GM 이 만든 공용 홈브류(ch.hb)도 같은 칸에 섞여 나온다 */
    var mine = ch === cur,
      shared = (ch.hb || [])
        .map(function (id) {
          return db.byId[id];
        })
        .filter(Boolean),
      items = [];
    shared.forEach(function (e) {
      var inf = hbInfo(e);
      items.push({
        id: e.id,
        n: (tview(e) && TR(e) && TR(e).n) || e.n,
        cat: inf.cat,
        step: inf.step,
        short: (e.sp && e.sp['Short Description']) || '',
        html: cardHtml(e),
        shared: 1
      });
    });
    /* 선택지(2026-11-29 망령): 홈브류 하나에 선택지 여럿(x.opts), 고른 것(x.pick). 카드를 눌러 고르고 바꾼다. 고른 선택지는 패시브 줄로 따로 나가서 자동화 구문을 붙일 수 있다 */
    /* 내 홈브류(ch.hbx)는 카드 여럿이 아니라 한 덩어리로(고정 능력 → 운명 선택지 → 용어 풀이) — 2026-11-29 망령 「따로 둘 필요가 있어?」 */
    var cats = {},
      order = [];
    items.forEach(function (it) {
      var c = it.cat || '그 밖';
      if (!cats[c]) {
        cats[c] = [];
        order.push(c);
      }
      cats[c].push(it);
    });
    order.sort(function (a, b) {
      var x = HB_ORDER.indexOf(a),
        y = HB_ORDER.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1);
    });
    var hb = order
      .map(function (c) {
        return (
          (order.length > 1 || c !== '그 밖' ? '<div class="hbcat">' + esc(c) + '</div>' : '') +
          cats[c]
            .sort(function (a, b) {
              return a.step.localeCompare(b.step, 'ko', { numeric: true }) || (a.n < b.n ? -1 : 1);
            })
            .map(function (it) {
              if (mine && it.own && hbEditing === it.id)
                return hxFormHtml(
                  (ch.hbx || []).filter(function (x) {
                    return x.id === it.id;
                  })[0]
                );
              return (
                '<details class="ft cfd hbd"' +
                (it.opt ? ' open' : '') +
                '><summary>' +
                (it.step ? '<i class="hbs">' + esc(it.step) + '</i>' : '') +
                esc(it.n) +
                (it.shared ? ' <span class="badge hbb">공용</span>' : '') +
                (it.short ? ' <span class="hint">' + esc(it.short) + '</span>' : '') +
                (mine
                  ? '<span class="hb-a">' +
                    (it.own
                      ? '<button class="mini ghost" data-hxedit="' + esc(it.id) + '">고치기</button>'
                      : '<button class="mini ghost" data-hbdel="' + esc(it.id) + '" title="이 캐릭터에서 빼기">×</button>') +
                    '</span>'
                  : '') +
                '</summary>' +
                it.html +
                '</details>'
              );
            })
            .join('')
        );
      })
      .join('');
    var own = hxPanel(ch, mine, 'data-hxedit', hbEditing, hxFormHtml);
    hb = own + hb;
    var hbN = items.length + (ch.hbx || []).length;
    var hasShared = mine && D4EHouse.custom(db).length > 0;
    var hbSec =
      hb || mine
        ? sec(
            'hb',
            '홈브류 특성 <span class="hint">' + hbN + '</span>',
            (hb || (mine && hbEditing !== 'new' ? '<p class="hint">이 캐릭터만의 능력을 여기에 적어요.</p>' : '')) +
              (mine
                ? hbEditing === 'new'
                  ? hxFormHtml()
                  : '<div class="hb-bar"><button class="mini" data-hxadd="1">+ 추가</button>' +
                    (hasShared ? '<button class="mini ghost" data-hbadd="1">공용에서 고르기</button>' : '') +
                    '</div>'
                : '')
          )
        : '';
    return (
      (cf ? sec('cf', '클래스 특성 <span class="hint">누르면 내용 · 번역 / 원문 탭</span>', cf) : '') +
      (rt ? sec('rt', '종족 특성', rt) : '') +
      hbSec +
      pstSec(ch, mine) +
      (function () {
        var lg = ownedOf(r, 'Language');
        return lg.length
          ? sec(
              'lang',
              '언어 <span class="hint">' + lg.length + '</span>',
              '<div class="ltags">' +
                lg
                  .map(function (e) {
                    return '<span data-el="' + esc(e.id) + '">' + esc(nm(e)) + '</span>';
                  })
                  .join('') +
                '</div>'
            )
          : '';
      })() +
      (pf.length
        ? sec(
            'prof',
            '숙련 <span class="hint">' + pf.length + '</span>',
            '<div class="tags">' +
              pf
                .map(function (e) {
                  return '<span data-el="' + esc(e.id) + '">' + esc(glossAuto ? gsub(e.n) : e.n) + '</span>';
                })
                .join('') +
              '</div>',
            false
          )
        : '')
    );
  }
  /* 시트 머리에 이미 자리가 있는 수치 */
  var SHOWN_STATS = /^(hit points|healing surges|healing surge value|ac|(fortitude|reflex|will) defense|speed|initiative|inherent defense)$/;
  function statBox(k, v) {
    var look = sheetLook(k);
    return '<div class="tn-' + look[2] + '" data-why="' + esc(k) + '"><small>' + lookIcon(look[1]) + esc(look[0]) + '</small><b>' + v + '</b></div>';
  }
  function sheetHtml(ch, r, who) {
    ch.tr = shTr(ch.tr);
    trCtx = { map: ch.tr, edit: ch === cur };
    calcCtx = { r: r, ch: ch };
    var s = r.stats,
      hp = s['hit points'] || 0,
      half = Math.floor(ch.level / 2);
    var race = ownedOf(r, 'Race')[0],
      cls = ownedOf(r, 'Class')[0];
    var pmine = ch === cur,
      h =
        '<div class="shead">' +
        (ch.port || pmine
          ? '<div class="pslot' +
            (ch.port ? '' : ' empty') +
            '"' +
            (pmine ? ' data-port="1" title="그림을 끌어다 놓거나, 눌러서 자르기 · 받은 그림 · 파일 고르기"' : '') +
            '>' +
            (ch.port
              ? '<img src="' +
                esc(ch.port) +
                '" alt="">' +
                (pmine ? '<button class="px" data-portdel="1" title="포트 빼기">×</button><span class="pchg">바꾸기</span>' : '')
              : '<span class="pnone">포트<small>끌어다 놓기<br>또는 눌러서 넣기</small></span>') +
            (ch.tok || pmine
              ? '<span class="ptok' +
                (ch.tok ? '' : ' empty') +
                '"' +
                (pmine
                  ? ' data-tok="1" title="토큰 그림 — 끌어다 놓거나, 눌러서 자르기 · 받은 그림 · 파일 고르기. 자르지 않고 통째로 보관하고, 맵툴 토큰은 이 그림으로 나가요"'
                  : ' title="토큰 그림"') +
                '>' +
                (ch.tok
                  ? '<img src="' + esc(ch.tok) + '" alt="">' + (pmine ? '<button class="tx" data-tokdel="1" title="토큰 그림 빼기">×</button>' : '')
                  : '<small>토큰</small>') +
                '</span>'
              : '') +
            '</div>'
          : '') +
        '<div class="sh2"><h2>' +
        esc(ch.name || '이름 없음') +
        ' <span class="hint">' +
        esc(race ? nm(race) : '종족 미정') +
        ' ' +
        esc(cls ? nm(cls) : '클래스 미정') +
        ' · ' +
        ch.level +
        '레벨' +
        (who ? ' · ' + esc(who) : '') +
        '</span></h2>';
    var hsv = Math.floor(hp / 4) + (s['healing surge value'] || 0);
    h +=
      '<div class="hpbar" data-why="hit points" title="눌러서 HP 내역 보기"><div class="hpfill"></div><div class="hpmid"></div><span class="hpl"><small>HP</small><b>' +
      hp +
      '</b></span><span class="hpb"><small>반죽음</small><b>' +
      Math.floor(hp / 2) +
      '</b></span></div>';
    h +=
      '<div class="vrow"><div class="surge"><span class="sgt">원기 <small>Healing Surge</small></span><span data-why="healing surge value"><small>회복량</small><b>' +
      hsv +
      '</b></span><span data-why="healing surges"><small>횟수</small><b>' +
      (s['healing surges'] || 0) +
      '<i>회</i></b></span></div>' +
      '<div class="vit mv">' +
      (race
        ? statBox('speed', s['speed'] || 0)
        : '<div title="이동 속도는 종족에서 와요. 종족을 고르면 채워져요"><small>이동 속도</small><b>—</b></div>') +
      statBox('initiative', s['initiative'] || 0) +
      '</div></div>';
    h +=
      '<div class="vit def">' +
      statBox('ac', s['ac'] || 0) +
      statBox('fortitude defense', s['fortitude defense'] || 0) +
      statBox('reflex defense', s['reflex defense'] || 0) +
      statBox('will defense', s['will defense'] || 0) +
      '</div></div></div>';
    if (s['inherent attack'] || s['inherent defense'])
      h +=
        '<p class="inh">내재 보너스 · 공격 굴림과 피해 굴림 +' +
        (s['inherent attack'] || 0) +
        ' · 방어 +' +
        (s['inherent defense'] || 0) +
        ' <span class="hint">강화 보너스라 마법 장비의 강화와는 큰 쪽만 적용돼요. 치명타에는 +1마다 1d6을 더 굴려요. 마법 무기 · 도구의 치명타 주사위와는 개수가 많은 쪽만이에요</span></p>';
    h += '<div class="why" id="why" hidden></div>';
    var skl = '<div class="skills">';
    (db.byType['Skill'] || [])
      .slice()
      .sort(function (a, b) {
        return a.n < b.n ? -1 : 1;
      })
      .forEach(function (sk) {
        var v = s[lc(sk.n)] || 0,
          tr = (s[lc(sk.n + ' trained')] || 0) > 0;
        var kn = koName('Skill', sk.n);
        skl +=
          '<div class="skl' +
          (tr ? ' tr' : '') +
          '" data-why="' +
          esc(lc(sk.n)) +
          '"><span>' +
          esc(kn || sk.n) +
          (kn ? ' <small>' + esc(sk.n) + '</small>' : '') +
          '</span><b>' +
          signed(v) +
          '</b></div>';
      });
    skl += '</div>';
    var strip =
      '<div class="abstrip">' +
      E.ABILITIES.map(function (a) {
        var v = s[lc(a)] || 10,
          m = Math.floor((v - 10) / 2);
        return (
          '<div data-why="' +
          lc(a) +
          '" title="' +
          AB_KO[a] +
          ' · 레벨 절반 더하면 ' +
          (m + half >= 0 ? '+' : '') +
          (m + half) +
          '"><small>' +
          a.slice(0, 3).toUpperCase() +
          '</small><b>' +
          v +
          '</b><i>' +
          (m >= 0 ? '+' : '') +
          m +
          '</i></div>'
        );
      }).join('') +
      '</div>';
    h += strip + sec('skill', '기술 <span class="hint">● 숙련</span>', skl) + bioHtml(ch);
    if (who) h += extraHtml(ch, r);
    var hidePw = ch.hidePw || [],
      basics = ownedOf(r, 'Power').filter(function (p) {
        return p.sp && p.sp['Power Usage'] && isBasicPw(p);
      }),
      slotLv = slotLevels(r);
    var pws = ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !isChildOwned(r, p) && hidePw.indexOf(p.id) < 0;
        })
        .map(function (p) {
          return eff(p, ch);
        })
        .concat(
          itemPowers(ch).map(function (p) {
            return eff(p, ch);
          })
        ),
      pb = '';
    [
      ['at', '무제한'],
      ['enc', '조우'],
      ['day', '일일'],
      ['util', '활용'],
      ['item', '아이템 파워']
    ].forEach(function (g) {
      var list = pws
        .filter(function (p) {
          return g[0] === 'item' ? !!p._item : !p._item && usageClass(p) === g[0];
        })
        .sort(function (a, b) {
          return (
            (g[0] === 'util' || g[0] === 'item' ? usageOrder(a) - usageOrder(b) : 0) ||
            (isBasicPw(a) ? 1 : 0) - (isBasicPw(b) ? 1 : 0) ||
            pwLevel(a, slotLv) - pwLevel(b, slotLv) ||
            (a.n < b.n ? -1 : 1)
          );
        });
      if (!list.length) return;
      pb += sec(
        'pw_' + g[0],
        '<span class="pgh ' + g[0] + '"><i></i>' + g[1] + '</span> <span class="hint">' + list.length + '</span>',
        '<div class="pcards">' +
          list
            .map(function (p) {
              return powerCard(p, false);
            })
            .join('') +
          '</div>'
      );
    });
    h += sec(
      'power',
      '파워 <span class="hint">' +
        pws.length +
        '개 · 이름을 누르면 펼쳐져요</span> <button class="mini ghost" data-pcall="1">모두 펼치기 / 접기</button>' +
        (ch === cur && basics.length
          ? ' <button class="mini ghost" data-pwcfg="1" title="기본 공격 · 밀치기 · 붙잡기처럼 누구나 가진 파워를 골라서 숨겨요">설정' +
            (hidePw.length ? ' · ' + hidePw.length + '개 숨김' : '') +
            '</button>'
          : ''),
      (ch === cur && pwCfgOpen
        ? '<div class="pwcfg"><b>기본 파워 숨기기</b><span class="hint">체크한 것은 시트와 한 장 요약에서 빠져요 (맵툴 내보내기에서도 빠져요)</span><div class="pwcfg-l">' +
          basics
            .map(function (p) {
              return (
                '<label><input type="checkbox" data-pwhide="' +
                esc(p.id) +
                '"' +
                (hidePw.indexOf(p.id) >= 0 ? ' checked' : '') +
                '> ' +
                esc(nmP(p)) +
                '</label>'
              );
            })
            .join('') +
          '</div></div>'
        : '') + (pb || '<p class="hint">아직 없어요.</p>')
    );
    if (ch === cur || (r.worn && r.worn.length) || armaShown(ch))
      h += sec(
        'gear',
        '장비 <span class="hint">' + (r.worn || []).length + (ch === cur ? ' · 줄을 누르면 고르거나 바꿀 수 있어요' : '') + '</span>',
        gearHtml(ch, r)
      );
    var feats = ownedOf(r, 'Feat'),
      mine = ch === cur,
      fsel = {},
      fopen = [];
    (r.selects || []).forEach(function (x) {
      if (x.type !== 'Feat' || x.swap) return;
      (x.picked || []).forEach(function (id) {
        fsel[id] = x;
      });
      if ((x.picked || []).length < x.number && !x.optional) fopen.push(x);
    });
    var fwhere = function (x) {
      var se = db.byId[x.from];
      return !se ? '' : se.t === 'Level' ? se.n + '레벨' : nm(se);
    };
    if (feats.length || (mine && fopen.length))
      h += sec(
        'feat',
        '재주 <span class="hint">' + feats.length + (mine ? ' · 「바꾸기」로 여기서 바로 고쳐요' : '') + '</span>',
        '<div class="ftiles">' +
          feats
            .map(function (e) {
              var t = (ch.tr || {})[e.id],
                d = (e.sp && e.sp['Short Description']) || '',
                x = fsel[e.id];
              return (
                '<div class="ftile' +
                (e.t === 'Feat' ? ' t-' + lc((e.sp || {})['Tier'] || 'heroic') : '') +
                '" data-el="' +
                esc(e.id) +
                '"><b>' +
                esc((t && t.n) || nm(e)) +
                (prereq(e, r, ch.level) === 'no' ? PRE_BADGE.no : '') +
                '</b>' +
                (d
                  ? '<small>' +
                    esc(t && t.f && t.f['Short Description'] && !trOrig[e.id] ? t.f['Short Description'] : glossAuto ? gsub(d) : d) +
                    '</small>'
                  : '') +
                (mine && x
                  ? '<span class="ft-a"><i>' +
                    esc(fwhere(x)) +
                    '</i><button class="mini ghost" data-fsel="' +
                    esc(x.key) +
                    '">바꾸기</button><button class="mini ghost" data-fdel="' +
                    esc(x.key) +
                    '" data-fid="' +
                    esc(e.id) +
                    '" title="빼기">×</button></span>'
                  : x
                    ? ''
                    : featGiverHtml(r, e.id)) +
                '</div>'
              );
            })
            .join('') +
          (mine
            ? fopen
                .map(function (x) {
                  return (
                    '<div class="ftile todo" data-fsel="' +
                    esc(x.key) +
                    '"><b>+ 재주 고르기</b><small>' +
                    esc(fwhere(x)) +
                    ' · 비어 있어요</small></div>'
                  );
                })
                .join('')
            : '') +
          '</div>'
      );
    /* 그 밖의 보정: 계산은 됐지만 위에 자리가 없는 값들 + 조건부 보정 */
    var oth = Object.keys(s)
      .sort()
      .filter(function (k) {
        return s[k] && !SHOWN_STATS.test(k) && sheetLook(k);
      })
      .map(function (k) {
        return statBox(k, signed(s[k]));
      })
      .join('');
    var pas = passiveHtml(ch, r);
    if (oth || pas.n || ch === cur)
      h += sec(
        'other',
        '패시브 효과 <span class="hint">' + pas.n + (ch === cur ? ' · 끌어서 옮기고 눌러서 고쳐요' : ' · 지금 적용 중인 글로 된 효과') + '</span>',
        pas.html + (oth ? '<div class="pasg"><div class="pasg-h"><b>그 밖의 수치 보정</b></div><div class="vit oth">' + oth + '</div></div>' : '')
      );
    if (r.warnings.length) h += '<p class="hint">확인 필요: ' + esc(r.warnings.slice(0, 5).join(' / ')) + '</p>';
    return h;
  }
  /* ── 조각 09_fx_tab.js — 자동화 구문 탭 ── */
  /* ---------- 자동화 구문 탭 (2026-11-24) ----------
   * ch.fx = { 파워 id: 구문 글 }. 추천은 영어 원문을 읽어 보여 주기만 하고, 「추천 넣기」 를 눌러야 시트에 들어간다. 내보낼 때는 시트 구문만 나간다. */
  /* 12-21 망령 「구문 추천기 … 개선하고 추가」: 추천 줄 — 영어 원문은 D4EFx.suggest, 한글로 적은 글(홈브류 · 직접 만든 파워)은 D4EFxKo 가 읽는다 */
  function fxSuggest(sp, isAtk, name, el) {
    var zone = D4EFxZone.read(
        [
          sp['Hit'],
          sp['Effect'],
          sp['Special'],
          sp['Sustain Minor'] && 'Sustain Minor: ' + sp['Sustain Minor'],
          sp['Sustain Standard'] && 'Sustain Standard: zone'
        ]
          .filter(Boolean)
          .join('. '),
        name
      ),
      sum = summonLine(el || { sp: sp, n: name }),
      aura = D4EFxZone.aura(sp['Hit'], name, '명중: ').concat(D4EFxZone.aura(sp['Effect'], name, isAtk ? '효과: ' : '')),
      en = D4EFx.suggest(sp, isAtk).concat(zone || [], aura, sum || []);
    if (en.length > (zone ? 1 : 0) + (sum ? 1 : 0) || !D4EFxKo.hasKo(sp)) return en;
    return D4EFxKo.power(sp, isAtk, name);
  }
  /* 12-30 망령 「드루이드 같은 소환물은 관리가 현재 안되는가 보더라」: 소환 파워의 글에서 읽은 소환수 한 줄(js/fx_sum.js). 이름의 「소환」 은 뗀다 */
  function summonLine(p) {
    var t = TR(p) || {},
      ko = t.f || {},
      sp = Object.assign({}, p.sp);
    if (!/\bsummoning\b/i.test(sp['Keywords'] || '')) return '';
    ['Instinctive Effect', 'Intrinsic Nature'].forEach(function (k) {
      if (ko[k]) sp[k] = ko[k];
    });
    return D4EFxSum.read(
      sp,
      String(t.n || p.n || '')
        .replace(/^Summon\s+|\s*소환$|^소환\s+/i, '')
        .trim()
    );
  }
  /* 맵툴로 내보낼 구문: 소환 파워인데 불러내는 줄이 없으면 글에서 읽은 줄을 저절로 붙인다(다른 줄만 적어 둔 시트도 소환수가 나오게) */
  function withSummon(p, text) {
    var line = D4ESumUi.namesIn(text).length ? '' : summonLine(p);
    return [text, line].filter(Boolean).join('\n');
  }
  D4ESumUi.addStore({
    has: function (input) {
      return !!cur && input.hasAttribute('data-fx');
    },
    get: function () {
      return cur.sumImg;
    },
    set: function (pics) {
      cur.sumImg = pics;
      saveChars();
    }
  });
  function fxPowers() {
    var out = [];
    ownedOf(res, 'Power')
      .filter(function (p) {
        return p.sp && p.sp['Power Usage'] && p.n !== 'Second Wind';
      })
      .forEach(function (p) {
        var av = augVersions(p);
        if (av.length)
          av.forEach(function (c) {
            out.push(c);
          });
        else out.push(p);
      });
    return out;
  }
  /* 12-23 망령 「구문 자동화 추천버튼 제대로 달고」: 자동화 탭의 구문 칸(파워 · 홈브류 파워 · 장비 파워 · 패시브)마다 「단추로 조합」(js/fx_build.js).
     펴 둔 칸(fxOpen)은 줄을 넣어 탭을 다시 그려도 펴진 채로 둔다 */
  var fxOpen = '';
  function fxOpener(id, kind) {
    if (!window.D4EFxBuild) return '';
    return fxOpen === id ? D4EFxBuild.html(id, kind) : D4EFxBuild.opener(id, kind);
  }
  /* 조합기 것이면 처리하고 true */
  function fxBuildEvent(ev, bx) {
    var t = ev.target;
    if (!window.D4EFxBuild) return false;
    if (ev.type === 'click' && t.hasAttribute && t.hasAttribute('data-fxb-open')) fxOpen = t.getAttribute('data-fxb-open');
    return D4EFxBuild.onEvent(ev, function (id) {
      return [].filter.call(bx.querySelectorAll('[data-fx]'), function (x) {
        return x.getAttribute('data-fx') === id;
      })[0];
    });
  }
  function fxTab() {
    var F = window.D4EFx,
      bx = document.createElement('div');
    bx.className = 'hbpick';
    if (!F) {
      bx.textContent = '구문 도구를 읽지 못했어요.';
      return bx;
    }
    cur.fx = cur.fx || {};
    var MK = markPlan(cur, res),
      list = fxPowers(),
      T = cur.tr || {},
      nSug = 0,
      nErr = 0,
      actx = { r: res, ch: cur },
      txt = function (p, k) {
        var t = T[p.id],
          f = (t && t.f) || {};
        return String(riderPlain(riderPlan(p, actx), f, p.sp || {}, k));
      };
    var SUG = {},
      cards = list
        .map(function (p0) {
          var p = eff(p0, cur),
            isAtk = !!attackInfo(p, actx),
            have = fxAtLevel(p0, cur.fx[p.id], actx, isAtk) || '',
            mk = MK.fx(p0.n),
            sug = (SUG[p.id] = mk ? mk.split('\n') : riderSuggest(p0, actx, isAtk)),
            pr = F.parse(have, isAtk),
            u = usageClass(p),
            same = have && sug.join('\n') === F.str(pr.ops, isAtk);
          if (sug.length && !have) nSug++;
          if (pr.errs.length) nErr++;
          var rows = [
            ['명중', 'Hit'],
            ['빗나감', 'Miss'],
            ['효과', 'Effect']
          ]
            .map(function (k) {
              var t = txt(p, k[1]);
              return t ? '<div class="fx-src"><b>' + k[0] + '</b> ' + esc(t) + '</div>' : '';
            })
            .join('');
          return (
            '<div class="fx-card' +
            (pr.errs.length ? ' bad' : have ? ' on' : '') +
            '"><div class="fx-h"><b>' +
            esc((T[p.id] && T[p.id].n) || p.n) +
            '</b> <span class="hint">' +
            (u === 'day' ? '일일' : u === 'enc' ? '조우' : '상시') +
            (isAtk ? ' · 공격' : '') +
            '</span></div>' +
            rows +
            '<textarea data-fx="' +
            esc(p.id) +
            '" rows="' +
            Math.max(2, have.split('\n').length) +
            '" placeholder="' +
            (isAtk ? '예) 상태 멍함 내성' : '예) 효과: 임시HP 건강') +
            '">' +
            esc(have) +
            '</textarea>' +
            fxOpener(p.id, 'pw') +
            (pr.errs.length
              ? '<div class="fx-err">' +
                pr.errs
                  .map(function (e) {
                    return e.line + '번째 줄: ' + esc(e.msg);
                  })
                  .join('<br>') +
                '</div>'
              : '') +
            (sug.length && !same
              ? '<div class="fx-sug">' +
                (mk ? '<span class="hint">표식 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>' : '<span class="hint">추천</span>') +
                ' <code>' +
                sug.map(esc).join('</code> <code>') +
                '</code> <button class="mini" data-fxuse="' +
                esc(p.id) +
                '">' +
                (mk ? '칸에 넣기' : '추천 넣기') +
                '</button></div>'
              : sug.length
                ? '<div class="fx-sug"><span class="hint">추천과 같아요</span></div>'
                : '') +
            '</div>'
          );
        })
        .join('');
    /* 장비 파워: 입고 있는 마법 물품 가운데 파워가 있는 것. 구문은 그 물품의 파워 단추에 실린다 */
    var items = (res.worn || []).filter(function (e) {
      return (
        e.t === 'Magic Item' &&
        Object.keys(e.sp || {}).some(function (k) {
          return /^(Power|Utility Power|Attack Power)/.test(k) && e.sp[k];
        })
      );
    });
    cards += items
      .map(function (e) {
        var sp = e.sp || {},
          have = cur.fx[e.id] || '',
          pk = Object.keys(sp).filter(function (k) {
            return /^(Power|Utility Power|Attack Power)/.test(k) && sp[k];
          }),
          mkw = D4EArma.auto(e, 'pw'),
          sug = (SUG[e.id] = mkw ? mkw.split('\n') : []),
          pr = F.parse(have, false);
        pk.forEach(function (k) {
          if (mkw) return;
          F.suggest({ Power: sp[k] }, false).forEach(function (l) {
            if (sug.indexOf(l) < 0) sug.push(l);
          });
        });
        var same = have && sug.join('\n') === F.str(pr.ops, false);
        if (sug.length && !have) nSug++;
        if (pr.errs.length) nErr++;
        return (
          '<div class="fx-card' +
          (pr.errs.length ? ' bad' : have ? ' on' : '') +
          '"><div class="fx-h"><b>' +
          esc((T[e.id] && T[e.id].n) || e.n) +
          '</b> <span class="hint">장비 파워</span></div>' +
          pk
            .map(function (k) {
              return '<div class="fx-src"><b>파워</b> ' + esc(txt(e, k)) + '</div>';
            })
            .join('') +
          (sp['Property'] ? '<div class="fx-src"><b>속성</b> ' + esc(txt(e, 'Property')) + '</div>' : '') +
          '<textarea data-fx="' +
          esc(e.id) +
          '" rows="' +
          Math.max(2, have.split('\n').length) +
          '" placeholder="예) 보정 피해+2 자신 조우">' +
          esc(have) +
          '</textarea>' +
          fxOpener(e.id, 'pw') +
          (pr.errs.length
            ? '<div class="fx-err">' +
              pr.errs
                .map(function (x) {
                  return x.line + '번째 줄: ' + esc(x.msg);
                })
                .join('<br>') +
              '</div>'
            : '') +
          (sug.length && !same
            ? '<div class="fx-sug">' +
              (mkw
                ? D4EArmaKind.term('<span class="hint">아르마 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>')
                : '<span class="hint">추천</span>') +
              ' <code>' +
              sug.map(esc).join('</code> <code>') +
              '</code> <button class="mini" data-fxuse="' +
              esc(e.id) +
              '">' +
              (mkw ? '칸에 넣기' : '추천 넣기') +
              '</button></div>'
            : sug.length
              ? '<div class="fx-sug"><span class="hint">추천과 같아요</span></div>'
              : '') +
          '</div>'
        );
      })
      .join('');
    /* 패시브(재주 · 특성 · 장비 속성 · 홈브류 · 직접 적은 것): 구문을 적으면 맵툴 행동판 패시브 탭의 그 줄에 「발동」 단추가 생긴다. 저장 칸 = 'p:' + 패시브 열쇠 */
    var pasCards = '';
    passiveGroups(cur, res).groups.forEach(function (g) {
      g.items.forEach(function (it) {
        var id = 'p:' + it.key,
          have = cur.fx[id] || '',
          el = it.el ? db.byId[it.el] : null,
          esp = (el && el.sp) || {},
          src =
            it.key.charAt(0) === 'i'
              ? [esp['Property'], esp['Critical'], esp['Special']].filter(Boolean).join(' ')
              : esp['Benefit'] || esp['Short Description'] || (el && el.body) || '',
          mkp = pasAutoFx(it, MK),
          sug = (SUG[id] = mkp ? mkp.split('\n') : src ? fxSuggest({ Effect: src }, false) : []),
          pr = F.parse(have, false),
          same = have && sug.join('\n') === F.str(pr.ops, false);
        if (sug.length && !have) nSug++;
        if (pr.errs.length) nErr++;
        pasCards +=
          '<div class="fx-card' +
          (pr.errs.length ? ' bad' : have ? ' on' : '') +
          '"><div class="fx-h"><b>' +
          esc(it.n) +
          '</b> <span class="hint">패시브 · ' +
          esc(g.n) +
          '</span></div><div class="fx-src">' +
          esc(it.text) +
          '</div>' +
          '<textarea data-fx="' +
          esc(id) +
          '" rows="' +
          Math.max(1, have.split('\n').length) +
          '" placeholder="발동 단추용: 보정 AC+1,반사+1 자신 · 늘 켜 두기: 상시: 보정 명중+1 전투우위">' +
          esc(have) +
          '</textarea>' +
          fxOpener(id, 'pas') +
          (pr.errs.length
            ? '<div class="fx-err">' +
              pr.errs
                .map(function (x) {
                  return x.line + '번째 줄: ' + esc(x.msg);
                })
                .join('<br>') +
              '</div>'
            : '') +
          (sug.length && !same
            ? '<div class="fx-sug">' +
              (mkp
                ? D4EArmaKind.term('<span class="hint">기본값(표식 · 아르마) · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>')
                : '<span class="hint">추천</span>') +
              ' <code>' +
              sug.map(esc).join('</code> <code>') +
              '</code> <button class="mini" data-fxuse="' +
              esc(id) +
              '">' +
              (mkp ? '칸에 넣기' : '추천 넣기') +
              '</button></div>'
            : '') +
          '</div>';
      });
    });
    if (pasCards)
      cards +=
        '<h4 style="margin:14px 0 4px">패시브 <span class="hint">그냥 적으면 행동판 패시브 탭에 「발동」 단추가 생기고, <code>상시:</code> 로 시작하면 늘 켜져 있다가 조건(근접 · 원거리 · 전투우위 · 대상혈흔 · 대상넘어짐 · 돌격 · 기회공격 · 행동점수 · 자신혈흔 · 지난라운드처치 · 맹세대상 · <code>걸림:상태 이름</code>, <code>+</code> 로 묶으면 모두 맞을 때)이 맞을 때 굴림에 더해져요. 홈브류에는 시트용 줄 <code>수치 AC+1,반사+1 방패</code> · <code>얻기 파워 id</code> · <code>무기 Mordenkrad 이름</code> 도 써요. <code>반죽음:</code> 은 조우에서 처음 반죽음이 될 때, <code>우선권:</code> 은 우선권을 굴릴 때 저절로 걸려요(예: <code>반죽음: 부여 생명선</code>). 시트 수치에 이미 든 보정은 적지 마세요</span></h4>' +
        pasCards;
    var allHave = cur.fx['*'] || '',
      allPr = F.parse(allHave, true),
      allCard =
        '<div class="fx-card' +
        (allPr.errs.length ? ' bad' : allHave ? ' on' : '') +
        '"><div class="fx-h"><b>모든 공격 파워</b> <span class="hint">공격할 때마다 같이 붙는 줄 · 예) 파이터의 표식 <code>효과: 상태 마크</code></span></div><textarea data-fx="*" rows="' +
        Math.max(1, allHave.split('\n').length) +
        '" placeholder="예) 효과: 상태 마크">' +
        esc(allHave) +
        '</textarea>' +
        fxOpener('*', 'pw') +
        (allPr.errs.length
          ? '<div class="fx-err">' +
            allPr.errs
              .map(function (e) {
                return e.line + '번째 줄: ' + esc(e.msg);
              })
              .join('<br>') +
            '</div>'
          : '') +
        (MK.all && !allHave
          ? '<div class="fx-sug">' +
            '<span class="hint">표식 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>' +
            ' <code>' +
            esc(MK.all) +
            '</code></div>'
          : '') +
        (MK.st.length
          ? '<div class="fx-sug"><span class="hint">표식 기본 상태(개인 상태에 같은 이름을 만들면 그쪽을 써요)</span> ' +
            MK.st
              .map(function (x) {
                return '<code>' + esc(x.n) + (x.x ? ' +' + esc(x.x) : '') + '</code>';
              })
              .join(' ') +
            '</div>'
          : '') +
        '</div>';
    cards = allCard + cards;
    bx.innerHTML =
      '<p class="hint">파워마다 한 줄에 효과 하나씩 적으면 맵툴 토큰에 실려 자동으로 걸려요. <code>상태 멍함 내성</code> · <code>지속피해 5 화염</code> · <code>빗나감: 반감</code> · <code>효과: 임시HP 건강</code> · <code>밀기 2</code> · <code>넘어뜨리기</code> · <code>회복 서지</code>(원기 1 소모) · <code>회복 서지값</code>(원기 소모 없이 서지 값만) · <code>기타 저항 5 자신</code>(걸어 두는 글 효과) · <code>내성굴림 +5</code>(성공하면 내성으로 끝나는 효과 하나가 풀림) · <code>아군사용 간략 5칸</code>(나 · 아군을 골라 씀) · <code>보정 명중+2,피해+4 자신 조우</code>(굴림에 실제로 더해짐 · AC 인내 반사 의지 모든방어 · 내명중 내피해 = 이 대상에게 내가 칠 때) · <code>메모 글</code>. 지속: 내성 · 내다음턴끝(기본) · 내다음턴시작 · 대상다음턴끝 · 조우. 조건이 붙은 효과는 적지 말고 손으로 처리해 주세요. 이름 붙은 상태는 <code>부여 생명선 자신</code> · <code>부여 싸움꾼 자세 칸:자세 자신 조우</code>(같은 칸은 새것이 옛것을 밀어내요). 상시 보정의 조건: 근접 · 원거리 · 전투우위 · 대상혈흔 · 대상넘어짐 · 돌격 · 기회공격 · 행동점수(뒤 셋은 맵툴 대상 창에서 체크).</p>' +
      '<div class="pas-bar"><button class="mini" data-fxall="1">빈 칸을 추천으로 채우기 (' +
      nSug +
      ')</button><span class="hint">적은 칸 ' +
      Object.keys(cur.fx).filter(function (k) {
        return k !== '*';
      }).length +
      ' · 파워 ' +
      list.length +
      (nErr ? ' · 오류 ' + nErr : '') +
      '</span></div>' +
      (cards || '<p class="hint">파워가 아직 없어요.</p>');
    if (window.D4EFxBuild) D4EFxBuild.init(bx);
    var setFx = function (id, v) {
      v = String(v || '')
        .replace(/\r/g, '')
        .replace(/\n{2,}/g, '\n')
        .trim();
      if (v) cur.fx[id] = v;
      else delete cur.fx[id];
    };
    bx.oninput = function (ev) {
      fxBuildEvent(ev, bx);
    };
    bx.onchange = function (ev) {
      var t = ev.target;
      if (fxBuildEvent(ev, bx)) return;
      if (!t.hasAttribute || !t.hasAttribute('data-fx')) return;
      setFx(t.getAttribute('data-fx'), t.value);
      saveChars();
      rebuild();
    };
    bx.onclick = function (ev) {
      if (fxBuildEvent(ev, bx)) return;
      var u = ev.target.closest('[data-fxuse]'),
        al = ev.target.closest('[data-fxall]');
      if (!u && !al) return;
      Object.keys(SUG).forEach(function (id) {
        if (u ? id !== u.getAttribute('data-fxuse') : !!cur.fx[id] || id.indexOf('p:') === 0) return;
        /* 한꺼번에 채우기는 패시브를 건너뛴다(조건 글이 많아서) */ if (SUG[id].length) setFx(id, SUG[id].join('\n'));
      });
      saveChars();
      rebuild();
    };
    return bx;
  }
  /* 패시브 순서 옮기기. kind = 'g' 묶음 | 'i' 효과. to = {g:묶음, i:효과키, after:bool} 로 놓거나 step(±1) 으로 한 칸 */
  function pasMove(kind, id, to, step) {
    if (!cur || !res) return;
    var pg = (cur.pg = cur.pg || {}),
      P = passiveGroups(cur, res),
      gids = P.groups.map(function (g) {
        return g.id;
      });
    if (kind === 'g') {
      var shown = P.groups
          .filter(function (g) {
            return g.items.length || g.custom;
          })
          .map(function (g) {
            return g.id;
          }),
        from = gids.indexOf(id);
      if (from < 0) return;
      var tgt;
      if (to) {
        if (!to.g || to.g === id) return;
        tgt = to.g;
        gids.splice(from, 1);
        gids.splice(gids.indexOf(tgt) + (to.after ? 1 : 0), 0, id);
      } else {
        var si = shown.indexOf(id),
          ti = si + step;
        if (si < 0 || ti < 0 || ti >= shown.length) return;
        tgt = shown[ti];
        gids.splice(from, 1);
        gids.splice(gids.indexOf(tgt) + (step > 0 ? 1 : 0), 0, id);
      }
      pg.go = gids;
    } else {
      var srcG = null;
      P.groups.forEach(function (g) {
        if (
          g.items.some(function (it) {
            return it.key === id;
          })
        )
          srcG = g;
      });
      if (!srcG) return;
      var dstG = srcG,
        ref = null,
        after = false;
      if (to) {
        dstG = P.groups.filter(function (g) {
          return g.id === to.g;
        })[0];
        if (!dstG) return;
        ref = to.i && to.i !== id ? to.i : null;
        after = !!to.after;
        if (to.i === id) return;
      } else {
        var k = srcG.items.map(function (it) {
            return it.key;
          }),
          ci = k.indexOf(id),
          ni = ci + step;
        if (ni < 0 || ni >= k.length) return;
        ref = k[ni];
        after = step > 0;
      }
      var flat = [];
      P.groups.forEach(function (g) {
        var keys = g.items
          .map(function (it) {
            return it.key;
          })
          .filter(function (x) {
            return x !== id;
          });
        if (g === dstG) {
          var at2 = ref ? keys.indexOf(ref) : -1;
          if (at2 < 0) keys.push(id);
          else keys.splice(at2 + (after ? 1 : 0), 0, id);
        }
        flat = flat.concat(keys);
      });
      pg.io = flat;
      if (dstG !== srcG) {
        if (id.indexOf('u:') === 0)
          (pg.cu || []).forEach(function (c) {
            if ('u:' + c.id === id) c.g = dstG.id;
          });
        else (pg.at = pg.at || {})[id] = dstG.id;
      }
    }
    saveChars();
    rebuild();
  }
  function wireSheet(box, r) {
    pasWire(box.id === 'sheet' && box.querySelector('.pas'));
    box.onchange = function (ev) {
      var t = ev.target;
      if (!t.getAttribute || box.id !== 'sheet') return;
      if (t.hasAttribute('data-pwhide')) {
        var hid = t.getAttribute('data-pwhide'),
          hl = (cur.hidePw || []).filter(function (x) {
            return x !== hid;
          });
        if (t.checked) hl.push(hid);
        cur.hidePw = hl;
        saveChars();
        rebuild();
        return;
      }
      if (t.hasAttribute('data-bio')) {
        (cur.bio = cur.bio || {})[t.getAttribute('data-bio')] = t.value.trim();
        saveChars();
      }
    };
    box.onclick = function (ev) {
      if (ev.target.closest('[data-whyx]')) {
        box.querySelector('#why').hidden = true;
        return;
      }
      if (ev.target.closest('[data-pcall]')) {
        ev.preventDefault();
        var all = box.querySelectorAll('details.pc'),
          any = false;
        all.forEach(function (d) {
          if (!d.open) any = true;
        });
        all.forEach(function (d) {
          d.open = any;
        });
        return;
      }
      if (ev.target.closest('[data-pwcfg]')) {
        ev.preventDefault();
        pwCfgOpen = !pwCfgOpen;
        rebuild();
        return;
      }
      if (ev.target.closest('[data-tokdel]')) {
        ev.stopPropagation();
        if (cur.tok) {
          delete cur.tok;
          rebuild();
        }
        return;
      }
      if (ev.target.closest('[data-tok]')) {
        ev.stopPropagation();
        picMenu('tok', ev.target.closest('[data-tok]'));
        return;
      }
      if (ev.target.closest('[data-portdel]')) {
        if (cur.port) {
          delete cur.port;
          rebuild();
        }
        return;
      }
      if (ev.target.closest('[data-port]')) {
        picMenu('port', ev.target.closest('[data-port]'));
        return;
      }
      var fs = ev.target.closest('[data-fsel]'),
        fd = ev.target.closest('[data-fdel]');
      if (fd) {
        var fk = fd.getAttribute('data-fdel'),
          fi = fd.getAttribute('data-fid');
        cur.choices[fk] = (cur.choices[fk] || []).filter(function (x) {
          return x !== fi;
        });
        saveChars();
        rebuild();
        return;
      }
      if (fs) {
        var sx = (res.selects || []).filter(function (x) {
          return x.key === fs.getAttribute('data-fsel');
        })[0];
        if (sx) openPicker(sx);
        return;
      }
      var sl = ev.target.closest('[data-arma-slot]');
      if (sl) {
        armaDo({ k: 'slots', d: +sl.getAttribute('data-arma-slot') });
        return;
      }
      if (ev.target.closest('.gt-crit')) return;
      var ga = ev.target.closest('[data-gadd]'),
        gk = ev.target.closest('[data-gkey]'),
        gs = ev.target.closest('[data-gslot]');
      if (ga) {
        gearPick(ga.getAttribute('data-gadd'));
        return;
      }
      if (gs && !ev.target.closest('.gt-n,.gt-base')) {
        gearPick(GROW[gs.getAttribute('data-gslot')]);
        return;
      }
      if (gk && !gs && !ev.target.closest('.gt-n,.gt-base')) {
        var kk = gk.getAttribute('data-gkey');
        if (kk === 'other') {
          var oe = gk.querySelector('[data-el]'),
            oid = oe && oe.getAttribute('data-el');
          if (oid && confirm('이 물품을 뺄까요?')) {
            cur.eq.other = (cur.eq.other || []).filter(function (x) {
              return x !== oid;
            });
            syncEquip();
            rebuild();
          }
        } else gearPick(kk);
        return;
      }
      var w = ev.target.closest('[data-why]'),
        e = ev.target.closest('[data-el]');
      if (e) {
        if (ev.target.closest('summary')) ev.preventDefault();
        openDetail(db.byId[e.getAttribute('data-el')]);
        return;
      }
      if (!w) return;
      var k = w.getAttribute('data-why'),
        why = box.querySelector('#why');
      if (!why.hidden && why.getAttribute('data-k') === k) {
        why.hidden = true;
        return;
      }
      why.hidden = false;
      why.setAttribute('data-k', k);
      why.innerHTML = whyHtml(r, k);
    };
  }

  /* ── 조각 10_build.js — 만들기 · 능력치 · 고르기 칸 ── */
  /* ---------- 만들기 ---------- */
  function rebuild() {
    if (window.D4EFx && D4EFx.usePersonal) D4EFx.usePersonal((cur || {}).st);
    if (!db) {
      saveChars();
      return;
    } /* 룰 데이터가 아직 안 읽혔을 때(읽는 중에 레벨 등을 바꾼 경우) — 값만 보관하고, 다 읽히면 그때 그린다 */
    cur.tr = shTr(cur.tr);
    trCtx = { map: cur.tr, edit: true };
    res = E.build(db, cur);
    cur.sum = summary(cur, res);
    saveChars();
    renderSelects();
    $('sheet').innerHTML = sheetHtml(cur, res);
    wireSheet($('sheet'), res);
    $('featBox').innerHTML = extraHtml(cur, res);
    $('featBox').onchange = $('featBox').oninput = hxFormEvent;
    $('featBox').onclick = function (ev) {
      if (hxFormEvent(ev)) return;
      var hx = ev.target.closest(
        '[data-hxadd],[data-hxedit],[data-hxsave],[data-hxdel],[data-hxcancel],[data-hxcat],[data-hxpick],[data-hxoadd],[data-hxodel]'
      );
      var ps = ev.target.closest('[data-pstadd],[data-pstedit],[data-pstsave],[data-pstdel],[data-pstcancel]');
      if (ps && window.D4EStat) {
        ev.preventDefault();
        var pdraw = function () {
          $('featBox').innerHTML = extraHtml(cur, res);
          var d1 = $('featBox').querySelector('[data-sec=pst]');
          if (d1) d1.open = true;
        };
        if (ps.hasAttribute('data-pstadd')) {
          pstEditing = 'new';
          pdraw();
          var pi = $('featBox').querySelector('.pstform [data-ps=n]');
          if (pi) pi.focus();
          return;
        }
        if (ps.hasAttribute('data-pstedit')) {
          pstEditing = ps.getAttribute('data-pstedit');
          pdraw();
          return;
        }
        if (ps.hasAttribute('data-pstcancel')) {
          pstEditing = '';
          pdraw();
          return;
        }
        cur.st = cur.st || [];
        if (ps.hasAttribute('data-pstdel')) {
          var pd = ps.getAttribute('data-pstdel');
          if (!confirm('이 개인 상태를 지울까요?')) return;
          cur.st = cur.st.filter(function (x) {
            return x.id !== pd;
          });
        } else {
          var po2 = D4EStat.pRead(ps.closest('.pstform'), cur.st);
          if (po2.err) {
            toast(po2.err, true);
            return;
          }
          var pe = cur.st.filter(function (x) {
            return x.id === po2.id;
          })[0];
          if (pe) Object.assign(pe, po2);
          else cur.st.push(po2);
        }
        pstEditing = '';
        if (window.D4EFx) D4EFx.usePersonal(cur.st);
        saveChars();
        pdraw();
        renderSelects();
        return;
      }
      if (hx && hx.hasAttribute('data-hxpick') && ev.target.closest('a,button,summary')) hx = null;
      if (hx) {
        ev.preventDefault();
        var redraw = function () {
          $('featBox').innerHTML = extraHtml(cur, res);
          var d0 = $('featBox').querySelector('[data-sec=hb]');
          if (d0) d0.open = true;
        };
        if (hx.hasAttribute('data-hxcat')) {
          var fm = hx.closest('.hxform'),
            ci = fm.querySelector('[data-hx=cat]'),
            on = hx.classList.contains('on');
          fm.querySelectorAll('[data-hxcat]').forEach(function (b) {
            b.classList.remove('on');
          });
          ci.value = on ? '' : hx.getAttribute('data-hxcat');
          hx.classList.toggle('on', !on);
          return;
        }
        if (hx.hasAttribute('data-hxoadd')) {
          var edb = hx.closest('.hxform').querySelector('.hxo-ed');
          edb.insertAdjacentHTML('beforeend', hxOptRow({ id: 'o' + Date.now().toString(36), n: '', flav: '', text: '' }, ''));
          var li = edb.lastElementChild.querySelector('[data-ho=n]');
          if (li) li.focus();
          return;
        }
        if (hx.hasAttribute('data-hxodel')) {
          var rw = hx.closest('.hxo-row');
          if (rw) rw.remove();
          return;
        }
        if (hx.hasAttribute('data-hxpick')) {
          var pk = hx.getAttribute('data-hxpick').split('|'),
            px = (cur.hbx || []).filter(function (x) {
              return x.id === pk[0];
            })[0];
          if (!px) return;
          px.pick = px.pick === pk[1] ? '' : pk[1];
          if (px.pick) hxGear(px, px.pick);
          saveChars();
          rebuild();
          redraw();
          var od = $('featBox').querySelectorAll('.hbd');
          od.forEach(function (d) {
            if (d.querySelector('[data-hxpick^="' + pk[0] + '|"]')) d.open = true;
          });
          renderSelects();
          return;
        }
        if (hx.hasAttribute('data-hxadd')) {
          hbEditing = 'new';
          redraw();
          var ni = $('featBox').querySelector('.hxform [data-hx=n]');
          if (ni) ni.focus();
          return;
        }
        if (hx.hasAttribute('data-hxedit')) {
          hbEditing = hx.getAttribute('data-hxedit');
          redraw();
          return;
        }
        if (hx.hasAttribute('data-hxcancel')) {
          hbEditing = '';
          redraw();
          return;
        }
        cur.hbx = cur.hbx || [];
        if (hx.hasAttribute('data-hxdel')) {
          var did = hx.getAttribute('data-hxdel');
          if (!confirm('이 홈브류 특성을 지울까요?')) return;
          cur.hbx = cur.hbx.filter(function (x) {
            return x.id !== did;
          });
        } else {
          var f2 = hx.closest('.hxform'),
            g = function (k) {
              return f2.querySelector('[data-hx=' + k + ']').value.trim();
            },
            nmv = g('n');
          if (!nmv) {
            toast('이름을 적어 주세요', true);
            return;
          }
          var xid = f2.getAttribute('data-hxid'),
            ex = cur.hbx.filter(function (x) {
              return x.id === xid;
            })[0];
          if (!ex) {
            ex = { id: 'hx' + Date.now().toString(36) };
            cur.hbx.push(ex);
          }
          ex.n = nmv;
          ex.cat = g('cat');
          ex.step = g('step');
          ex.text = f2.querySelector('[data-hx=text]').value.trim();
          hxSaveFx('p:h:' + ex.id, g('fx'));
          var oldO = (ex.opts || []).map(function (o) {
              return o.id;
            }),
            newO = [];
          cur.fx = cur.fx || {};
          f2.querySelectorAll('.hxo-row').forEach(function (rw) {
            var q = function (k) {
                return rw.querySelector('[data-ho=' + k + ']').value.trim();
              },
              on = q('n');
            if (!on) return;
            var oid = rw.getAttribute('data-oid');
            newO.push({ id: oid, n: on, flav: q('flav'), text: q('text') });
            var fv = q('fx'),
              fk = 'p:h:' + ex.id + ':' + oid;
            if (fv) cur.fx[fk] = fv;
            else delete cur.fx[fk];
          });
          oldO.forEach(function (oid) {
            if (
              !newO.some(function (o) {
                return o.id === oid;
              })
            )
              delete cur.fx['p:h:' + ex.id + ':' + oid];
          });
          if (newO.length) ex.opts = newO;
          else {
            delete ex.opts;
            delete ex.pick;
          }
          if (
            ex.pick &&
            !newO.some(function (o) {
              return o.id === ex.pick;
            })
          )
            ex.pick = '';
        }
        hbEditing = '';
        saveChars();
        redraw();
        renderSelects();
        return;
      }
      var t = ev.target.closest('[data-hbadd],[data-hbnew],[data-hbedit],[data-hbdel]');
      if (t) {
        ev.preventDefault();
        if (t.hasAttribute('data-hbadd')) {
          buildTab = 'hb';
          localStorage.setItem('d4e_btab', buildTab);
          var bp = document.querySelector('[data-sec=b_pick]');
          if (bp) bp.open = true;
          renderSelects();
          $('selects').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else if (t.hasAttribute('data-hbnew')) D4EHouse.newEl('Homebrew Feature');
        else if (t.hasAttribute('data-hbedit')) D4EHouse.editEl(t.getAttribute('data-hbedit'));
        else {
          var hid = t.getAttribute('data-hbdel');
          cur.hb = (cur.hb || []).filter(function (x) {
            return x !== hid;
          });
          saveChars();
          rebuild();
        }
        return;
      }
      var e = ev.target.closest('[data-el]');
      if (e && !ev.target.closest('[data-tr]')) openDetail(db.byId[e.getAttribute('data-el')]);
    };
  }
  /* 능력치: 포인트 구매(캠페인에서 정한 포인트) 또는 직접 입력.
   * 4판 방식: 하나는 8, 나머지는 10 에서 시작. 8 기준 값별 비용은 아래 표, 기본 배열(8 하나 + 10 다섯)이 0포인트. */
  /* 포인트는 「모두 10」에서 센다. 하나를 8로 낮추면 2점이 돌아온다 → 공식 규칙(8 하나 + 10 다섯에서 22점)과 같은 값. 세팅의 20점 = 공식 22점. */
  var COST8 = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9, 16: 11, 17: 14, 18: 18 };
  var campaign = { points: 22 };
  function pointsUsed(ab) {
    var t = 0,
      low = 0,
      bad = false;
    E.ABILITIES.forEach(function (a) {
      var v = ab[a];
      if (!(v in COST8)) bad = true;
      else t += COST8[v];
      if (v < 10) low++;
    });
    return { used: t - 12, low: low, bad: bad };
  }
  function renderAbil() {
    var box = $('abil'),
      free = cur.abMode === 'free',
      u = pointsUsed(cur.abilities),
      left = campaign.points - u.used;
    box.innerHTML = '';
    $('abilHead').innerHTML = free
      ? '<span class="hint">직접 입력 중</span> <button class="mini ghost" id="abMode">포인트 구매로</button>'
      : '<span class="pts' +
        (left < 0 || u.bad || u.low > 1 ? ' bad' : left === 0 ? ' ok' : '') +
        '" title="모두 10에서 시작해요. 하나를 8로 낮추면 2점이 돌아와요(공식 규칙의 8 하나 + 10 다섯 · 22점과 같아요).">포인트 ' +
        campaign.points +
        (u.low && !u.bad
          ? ' <small>+' +
            E.ABILITIES.reduce(function (t, k) {
              var v = cur.abilities[k];
              return t + (v < 10 ? 2 - COST8[v] : 0);
            }, 0) +
            '</small>'
          : '') +
        ' 중 <b>' +
        (u.bad ? '?' : left) +
        '</b> 남음</span>' +
        (u.low > 1 ? ' <span class="hint bad">10 미만은 하나만 돼요</span>' : u.bad ? ' <span class="hint bad">8~18 사이로 맞춰 주세요</span>' : '') +
        ' <button class="mini ghost" id="abReset">처음으로</button> <button class="mini ghost" id="abMode">직접 입력</button>';
    $('abMode').onclick = function () {
      cur.abMode = free ? 'buy' : 'free';
      saveChars();
      renderAbil();
    };
    if ($('abReset'))
      $('abReset').onclick = function () {
        cur.abilities = { Strength: 10, Constitution: 10, Dexterity: 10, Intelligence: 10, Wisdom: 10, Charisma: 8 };
        rebuild();
        renderAbil();
      };
    E.ABILITIES.forEach(function (a) {
      var v = cur.abilities[a],
        l = document.createElement('div');
      l.className = 'ab';
      l.innerHTML = '<span class="an"><b>' + a.slice(0, 3).toUpperCase() + '</b> <span class="hint">' + AB_KO[a] + '</span></span>';
      if (free) {
        var i = document.createElement('input');
        i.type = 'number';
        i.min = 3;
        i.max = 20;
        i.value = v;
        i.oninput = function () {
          var nv = Math.round(+i.value);
          if (!(nv >= 1 && nv <= 30) || nv === cur.abilities[a]) return;
          cur.abilities[a] = nv;
          rebuild();
        };
        l.appendChild(i);
      } else {
        var mk = function (txt, nv, ok) {
          var b = document.createElement('button');
          b.className = 'step';
          b.textContent = txt;
          b.disabled = !ok;
          b.onclick = function () {
            cur.abilities[a] = nv;
            rebuild();
            renderAbil();
          };
          return b;
        };
        var up = COST8[v + 1] - COST8[v] || 0;
        l.appendChild(mk('−', v - 1, v > 8));
        var val = document.createElement('b');
        val.className = 'av';
        val.textContent = v;
        l.appendChild(val);
        l.appendChild(mk('+', v + 1, v < 18 && up <= left));
        var c = document.createElement('span');
        c.className = 'hint ac';
        c.textContent = v < 18 ? '다음 ' + up + '점' : '최대';
        l.appendChild(c);
      }
      box.appendChild(l);
    });
  }
  /* 세팅 기능용 요소: 내재 보너스, 기술 특화(배경 대체). 팀 하우스룰이라 코드에서 만든다. */
  function ensureBuiltins() {
    if (db.byId['ID_HOUSE_INHERENT']) return;
    var r = [];
    [2, 7, 12, 17, 22, 27].forEach(function (L) {
      r.push(['statadd', { name: 'Inherent Attack', value: '+1', requires: L + ' level' }]);
    });
    [4, 9, 14, 19, 24, 29].forEach(function (L) {
      r.push(['statadd', { name: 'Inherent Defense', value: '+1', requires: L + ' level' }]);
    });
    ['AC', 'Fortitude Defense', 'Reflex Defense', 'Will Defense'].forEach(function (d) {
      r.push(['statadd', { name: d, value: '+Inherent Defense', type: 'Enhancement' }]);
    });
    var add = [
      {
        id: 'ID_HOUSE_INHERENT',
        n: '내재 보너스',
        t: 'Internal',
        src: ['하우스룰'],
        r: r,
        body: '2/7/12/17/22/27레벨에 공격 · 피해 굴림 +1 강화 보너스(치명타는 보너스마다 +1d6, 마법 무기 · 도구의 치명타 주사위와는 큰 쪽만), 4/9/14/19/24/29레벨에 모든 방어 +1 강화 보너스.'
      },
      {
        id: 'ID_HOUSE_SPEC',
        n: '기술 특화',
        t: 'Internal',
        src: ['하우스룰'],
        r: [['select', { type: 'Skill Specialization', name: '배경 대신', number: '1' }]]
      }
    ];
    (db.byType['Skill'] || []).forEach(function (sk) {
      var key = sk.n.toUpperCase().replace(/[^A-Z]/g, '_'),
        ko = koName('Skill', sk.n) || sk.n,
        tr = ['statadd', { name: sk.n + ' Trained', value: '+5', type: 'trained' }];
      add.push({
        id: 'ID_HOUSE_SPEC_' + key + '_BONUS',
        n: ko + ' 특화 · 판정 +3',
        t: 'Skill Specialization',
        src: ['하우스룰'],
        sp: { 'Short Description': sk.n + ' 훈련 + 판정 +3' },
        r: [tr, ['statadd', { name: sk.n, value: '+3' }]],
        body: '이 기술에 훈련되고, 이 기술 판정에 +3 보너스를 받는다.'
      });
      add.push({
        id: 'ID_HOUSE_SPEC_' + key + '_ABIL',
        n: ko + ' 특화 · 가장 높은 능력치',
        t: 'Skill Specialization',
        src: ['하우스룰'],
        sp: { 'Short Description': sk.n + ' 훈련 + 가장 높은 능력치 사용' },
        r: [tr].concat(
          E.ABILITIES.map(function (a) {
            return ['statadd', { name: sk.n, value: '+ABILITYMOD(' + a + ')', type: 'Ability' }];
          })
        ),
        body: '이 기술에 훈련되고, 이 기술의 능력치 대신 자신의 가장 높은 능력치를 쓴다.'
      });
    });
    db.add(add);
  }
  var setNow = {},
    banRules = [];
  function parseBans(text) {
    return String(text || '')
      .split(/\n/)
      .map(function (line) {
        var c = {};
        line.split(';').forEach(function (p) {
          var i = p.indexOf('=');
          if (i > 0)
            c[p.slice(0, i).trim()] = p
              .slice(i + 1)
              .trim()
              .split('|')
              .map(lc);
        });
        return c;
      })
      .filter(function (c) {
        return Object.keys(c).length;
      });
  }
  function banned(e) {
    for (var i = 0; i < banRules.length; i++) {
      var c = banRules[i],
        ok = true;
      if (c['종류'] && c['종류'].indexOf(lc(e.t)) < 0) ok = false;
      if (
        ok &&
        c['이름'] &&
        !c['이름'].some(function (v) {
          return v.indexOf('*') >= 0 ? lc(e.n).indexOf(v.replace(/\*/g, '')) >= 0 : lc(e.n) === v;
        })
      )
        ok = false;
      if (
        ok &&
        c['출처'] &&
        !c['출처'].some(function (v) {
          return (e.src || []).some(function (x) {
            return lc(x).indexOf(v) >= 0;
          });
        })
      )
        ok = false;
      if (
        ok &&
        c['조건'] &&
        !c['조건'].some(function (v) {
          return lc(e.pre).indexOf(v) >= 0;
        })
      )
        ok = false;
      if (
        ok &&
        c['물품'] &&
        !c['물품'].some(function (v) {
          return lc((e.sp || {})['Magic Item Type']).indexOf(v) >= 0;
        })
      )
        ok = false;
      if (ok) return true;
    }
    return false;
  }
  function useSet() {
    ensureBuiltins();
    var ids = D4EHouse.setIds();
    if (!cur.set || !D4EHouse.sets()[cur.set])
      cur.set = localStorage.getItem('d4e_set') && D4EHouse.sets()[localStorage.getItem('d4e_set')] ? localStorage.getItem('d4e_set') : ids[0];
    var st = (setNow = D4EHouse.setOf(cur.set));
    campaign.points = st.points != null ? +st.points : 22;
    D4EHouse.apply(db, cur.set);
    banRules = parseBans(st.bans);
    cur.grants = [].concat(st.inherent ? ['ID_HOUSE_INHERENT'] : [], st.spec ? ['ID_HOUSE_SPEC'] : []);
    if (!cur.setInit) {
      cur.setInit = cur.set;
      if (st.level > cur.level) cur.level = st.level;
      $('chLevel').value = cur.level;
    }
    var sel = $('chSet');
    sel.innerHTML = '';
    ids.forEach(function (id) {
      var o = document.createElement('option');
      o.value = id;
      o.textContent = D4EHouse.sets()[id].name;
      if (id === cur.set) o.selected = true;
      sel.appendChild(o);
    });
    teamOptions($('chTeam'), cur.team || '', true);
    $('setNote').hidden = !st.memo;
    $('setNoteBody').textContent = st.memo || '';
    $('setNoteTitle').textContent = st.name + ' 메이킹 룰' + (st.level > 1 ? ' · 시작 ' + st.level + '레벨' : '');
  }
  function renderEdit() {
    useSet();
    var sel = $('chSel');
    sel.innerHTML = '';
    Object.keys(chars).forEach(function (id) {
      var o = document.createElement('option');
      o.value = id;
      o.textContent = chars[id].name || id;
      if (id === cur.id) o.selected = true;
      sel.appendChild(o);
    });
    $('chName').value = cur.name || '';
    $('chLevel').value = cur.level;
    $('chVer').textContent = (cur.vers || []).length ? '버전 ' + cur.vers.length : '버전';
    rebuild();
    renderAbil();
  }
  var buildTab = localStorage.getItem('d4e_btab') || 'g0';
  var SEL_GROUPS = [
    ['기본', /^(Race|Class|Hybrid Class|Build|Theme|Background|Background Choice|Deity|Gender|Alignment|Paragon Path|Epic Destiny|Domain)$/],
    ['능력 · 기술', /^(Race Ability Bonus|Skill Training|Language|.*Ability Increase.*)$/],
    ['파워', /^Power$/],
    ['재주', /^Feat$/],
    ['특성', /./]
  ];
  /* 12-16 망령 「토큰툴 따는거 스탠디 프레임도 지원하게」: 웹툴의 포트레이트 따기(oremas/cutter)를 띄워 자른 그림을 받는다.
   * 토큰은 스탠디 모양으로 시작 — 배경을 지운 스탠딩이 있으면 그것으로, 없으면 포트 · 지금 토큰으로 */
  async function cutImg(kind) {
    var tok = kind === 'tok',
      who = cur;
    try {
      var cutter = await D4EPicIn.cutter();
      var got = await cutter.open({
        label: picSlotName(kind),
        src: tok ? cur.stand || cur.port || cur.tok || '' : cur[kind] || '',
        shape: tok ? 'stand' : ''
      });
      if (!got.length || cur !== who) return;
      if (tok) window.D4EImg.setTok(got[0]);
      else if (kind === 'port') window.D4EImg.setPort(got[0]);
      else window.D4EImg.set(kind, got[0], saveChars);
    } catch (e) {
      toast(e.message, true);
    }
  }
  function renderSelects() {
    var box = $('selects'),
      hide = $('hideOpt').checked,
      todo = 0,
      groups = SEL_GROUPS.map(function () {
        return [];
      });
    box.innerHTML = '';
    res.selects.forEach(function (s) {
      if ((setNow.hide || []).indexOf(s.type) >= 0 && !s.picked.length) return;
      var need = !s.optional && s.picked.length < s.number;
      if (need) todo++;
      if (hide && s.optional && !s.picked.length) return;
      for (var g = 0; g < SEL_GROUPS.length; g++)
        if (SEL_GROUPS[g][1].test(s.type)) {
          groups[g].push([s, need]);
          break;
        }
    });
    var tabs = [];
    groups.forEach(function (list, g) {
      if (list.length)
        tabs.push({
          key: 'g' + g,
          label: SEL_GROUPS[g][0],
          list: list,
          left: list.filter(function (x) {
            return x[1];
          }).length
        });
    });
    tabs.push({ key: 'eq', label: '장비', left: 0, n: (cur.equip || []).length });
    var hbEvery = D4EHouse.custom(db),
      hbAll =
        ME.gm || !D4EHouse.gm().hashes.length
          ? hbEvery
          : hbEvery.filter(function (e) {
              return hbFor(e, cur.name) || (cur.hb || []).indexOf(e.id) >= 0;
            });
    cur.hb = (cur.hb || []).filter(function (id) {
      return db.byId[id];
    });
    tabs.push({ key: 'hb', label: '홈브류', left: 0, n: cur.hb.length + (cur.hbx || []).length });
    tabs.push({ key: 'fx', label: '자동화', left: 0, n: Object.keys(cur.fx || {}).length });
    /* 12-25 망령 「길어지니까 줄이 쭉 밀리던데 그냥 포트레이트 로 해서 위에 고르기 한줄에」: 탭 이름은 짧게(토큰 · 초상 · 스탠딩 · 컷신 · 폼이 든 탭) */
    tabs.push({
      key: 'img',
      label: '포트레이트',
      left: 0,
      n: (cur.tok ? 1 : 0) + (cur.face ? 1 : 0) + (cur.stand ? 1 : 0) + (cur.cut ? 1 : 0) + D4EForms.list(cur).length
    });
    if (
      !tabs.some(function (t) {
        return t.key === buildTab;
      })
    )
      buildTab = tabs[0].key;
    var bar = document.createElement('div');
    bar.className = 'btabs';
    tabs.forEach(function (t) {
      var b = document.createElement('button');
      b.className = t.key === buildTab ? 'on' : '';
      b.setAttribute('data-btab', t.label);
      b.innerHTML =
        esc(t.label) +
        (t.left ? '<i>' + t.left + '</i>' : '') +
        ((t.key === 'eq' || t.key === 'hb' || t.key === 'img') && t.n ? '<em>' + t.n + '</em>' : '');
      b.onclick = function () {
        buildTab = t.key;
        localStorage.setItem('d4e_btab', buildTab);
        renderSelects();
      };
      bar.appendChild(b);
    });
    box.appendChild(bar);
    $('equip').hidden = buildTab !== 'eq';
    if (buildTab === 'fx') box.appendChild(fxTab());
    if (buildTab === 'img') {
      var ibx = document.createElement('div');
      ibx.className = 'hbpick';
      ibx.innerHTML =
        '<p class="hint">맵툴 토큰 파일 안에 같이 들어가는 그림이에요. 토큰은 맵 위 말로, 초상은 맵툴 초상화(portrait) 칸과 채팅 얼굴로, 스탠딩은 채팅 대사와 컷인에, 컷신은 치명타 연출에 쓰여요. 넷 다 자르지 않고 통째로 보관해요(토큰 · 초상은 긴 쪽 512, 나머지는 1024).</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:16px">' +
        [
          ['tok', '토큰', '맵 위 말로 나가는 그림'],
          ['face', '초상', '얼굴 위주 상반신 (맵툴 portrait)'],
          ['stand', '스탠딩', '배경을 지운 전신 그림'],
          ['cut', '컷신', '치명타 때 띄울 그림']
        ]
          .map(function (k) {
            var v = cur[k[0]] || '';
            return (
              '<div style="flex:1 1 200px;max-width:300px;padding:12px;border:1px solid #8884;border-radius:12px"><b>' +
              k[1] +
              '</b> <span class="hint">' +
              k[2] +
              '</span>' +
              '<div data-imgpick="' +
              k[0] +
              '" title="눌러서 고르기" style="margin:8px 0;height:260px;display:flex;align-items:center;justify-content:center;border:1px dashed #8886;border-radius:10px;cursor:pointer;background:repeating-conic-gradient(#8882 0% 25%, transparent 0% 50%) 50% / 16px 16px">' +
              (v
                ? '<img src="' + esc(v) + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain">'
                : '<span class="hint">눌러서 그림 고르기</span>') +
              '</div>' +
              '<button class="mini" data-imgpick="' +
              k[0] +
              '">' +
              (v ? '바꾸기' : '고르기') +
              '</button>' +
              (v ? ' <button class="mini ghost" data-imgdel="' + k[0] + '">지우기</button>' : '') +
              ' <button class="mini ghost" data-imgcut="' +
              k[0] +
              '">' +
              (k[0] === 'tok' ? '✂ 스탠디로 따기' : '✂ 자르기') +
              '</button>' +
              (k[0] === 'stand' && !v && cur.tok
                ? ' <button class="mini ghost" data-imgcopy="stand">토큰 그림 그대로 쓰기</button><div class="hint" style="margin-top:6px">비워 두면 내보낼 때 토큰 그림이 스탠딩으로 나가요.</div>'
                : '') +
              '</div>'
            );
          })
          .join('') +
        '</div>';
      ibx.onclick = function (ev) {
        var ct = ev.target.closest('[data-imgcut]');
        if (ct) return cutImg(ct.getAttribute('data-imgcut'));
        var dl = ev.target.closest('[data-imgdel]'),
          pk = ev.target.closest('[data-imgpick]'),
          cp = ev.target.closest('[data-imgcopy]');
        if (cp) {
          if (cur.tok) {
            cur.stand = cur.tok;
            rebuild();
            saveChars();
          }
          return;
        }
        if (dl) {
          var dk = dl.getAttribute('data-imgdel');
          if (dk === 'tok') {
            if (cur.tok) {
              delete cur.tok;
              rebuild();
            }
          } else
            window.D4EImg.del(dk, function () {
              saveChars();
            });
          return;
        }
        if (pk && pk.getAttribute('data-imgpick') === 'tok') {
          $('tokFile').click();
          return;
        }
        if (pk) {
          var kind = pk.getAttribute('data-imgpick'),
            f = document.createElement('input');
          f.type = 'file';
          f.accept = 'image/*';
          f.onchange = function () {
            window.D4EImg.set(kind, f.files[0], function () {
              saveChars();
            });
          };
          f.click();
        }
      };
      var fbx = formBox();
      picWireDrops(ibx);
      picWireDrops(fbx);
      box.appendChild(picInBox());
      box.appendChild(ibx);
      box.appendChild(fbx);
    }
    if (buildTab === 'hb') {
      var hbx = document.createElement('div');
      hbx.className = 'hbpick';
      var gmNow = isGM();
      var own = (cur.hbx || []).slice().sort(function (a, b) {
        var x = HB_ORDER.indexOf(a.cat),
          y = HB_ORDER.indexOf(b.cat);
        return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || String(a.step || '').localeCompare(String(b.step || ''), 'ko', { numeric: true });
      });
      hbx.innerHTML =
        '<div class="hbcat">이 캐릭터의 홈브류 <span class="hint">' +
        own.length +
        '</span></div>' +
        (own.length ? hxPanel(cur, true, 'data-hxgo') : '<p class="hint">아직 없어요.</p>') +
        '<div class="hb-bar"><button class="mini" data-hxgo="new">+ 추가</button></div>' +
        (hbAll.length || gmNow
          ? '<div class="hbcat" style="margin-top:14px">공용 홈브류 <span class="hint">GM 이 만든 것 · 눌러서 넣거나 빼요</span></div>'
          : '') +
        (hbAll.length
          ? hbGroups(hbAll)
              .map(function (g) {
                return (
                  '<div class="hbcat">' +
                  esc(g[0]) +
                  ' <span class="hint">' +
                  g[1].length +
                  '</span></div><div class="hbgrid">' +
                  g[1]
                    .map(function (e) {
                      var on = cur.hb.indexOf(e.id) >= 0,
                        d = (e.sp && (e.sp['Short Description'] || e.sp['Benefit'] || e.sp['Effect'])) || e.body || '',
                        inf = hbInfo(e),
                        other = inf.who.length && !hbFor(e, cur.name);
                      return (
                        '<div class="hbt' +
                        (on ? ' on' : '') +
                        (other ? ' oth' : '') +
                        '" data-hbt="' +
                        esc(e.id) +
                        '"><div class="hbt-h"><b>' +
                        hbStep(e) +
                        esc(e.n) +
                        '</b><span class="badge hbb">' +
                        esc(typeKo(e.t)) +
                        '</span></div>' +
                        (inf.who.length
                          ? '<div class="hbw">' + esc(inf.who.join(', ')) + ' 전용' + (other ? ' · 이 캐릭터 것이 아니에요' : '') + '</div>'
                          : '') +
                        '<small>' +
                        esc(String(d).slice(0, 140)) +
                        '</small><div class="hbt-a"><span>' +
                        (on ? '✔ 넣었어요' : '눌러서 넣기') +
                        '</span><button class="mini ghost" data-hbsee="' +
                        esc(e.id) +
                        '">내용</button>' +
                        (gmNow ? '<button class="mini ghost" data-hbedit="' + esc(e.id) + '">고치기</button>' : '') +
                        '</div></div>'
                      );
                    })
                    .join('') +
                  '</div>'
                );
              })
              .join('')
          : gmNow
            ? '<p class="hint">아직 만든 공용 홈브류가 없어요.</p>'
            : '') +
        (gmNow
          ? '<div class="hb-bar"><button class="mini" data-hbnew="Homebrew Feature">+ 새 홈브류 특성 (GM)</button><button class="mini ghost" data-hbnew="Power">+ 새 홈브류 파워 (GM)</button></div>'
          : '');
      hbx.onclick = function (ev) {
        var go = ev.target.closest('[data-hxgo]'),
          hp = ev.target.closest('[data-hxpick]');
        if (hp && !go) {
          var pk = hp.getAttribute('data-hxpick').split('|'),
            px = (cur.hbx || []).filter(function (x) {
              return x.id === pk[0];
            })[0];
          if (px) {
            px.pick = px.pick === pk[1] ? '' : pk[1];
            if (px.pick) hxGear(px, px.pick);
            saveChars();
            rebuild();
            renderSelects();
          }
          return;
        }
        if (go) {
          hbEditing = go.getAttribute('data-hxgo');
          $('featBox').innerHTML = extraHtml(cur, res);
          var hs = $('featBox').querySelector('[data-sec=hb]');
          if (hs) {
            hs.open = true;
            hs.scrollIntoView({ behavior: 'smooth', block: 'center' });
            var fi = hs.querySelector('.hxform [data-hx=n]');
            if (fi) fi.focus({ preventScroll: true });
          }
          return;
        }
        var see = ev.target.closest('[data-hbsee]'),
          ed2 = ev.target.closest('[data-hbedit]'),
          nw = ev.target.closest('[data-hbnew]'),
          tl = ev.target.closest('[data-hbt]');
        if (see) {
          openDetail(db.byId[see.getAttribute('data-hbsee')]);
          return;
        }
        if (ed2) {
          D4EHouse.editEl(ed2.getAttribute('data-hbedit'));
          return;
        }
        if (nw) {
          D4EHouse.newEl(nw.getAttribute('data-hbnew'));
          return;
        }
        if (tl) {
          var id = tl.getAttribute('data-hbt'),
            i = cur.hb.indexOf(id);
          if (i >= 0) cur.hb.splice(i, 1);
          else cur.hb.push(id);
          saveChars();
          rebuild();
        }
      };
      box.appendChild(hbx);
    }
    tabs.forEach(function (t) {
      if (t.key !== buildTab || !t.list) return;
      var list = t.list,
        grid = document.createElement('div');
      grid.className = 'sgrid';
      box.appendChild(grid);
      list.forEach(function (x) {
        var s = x[0],
          need = x[1],
          d = document.createElement('div');
        d.className = 'sel tile' + (need ? ' todo' : '') + (s.picked.length ? ' has' : '');
        var small = null;
        /* 후보가 적거나(9개 이하), 이름만 있는 단순한 것(기술 · 언어 등 40개 이하)은 창 없이 타일 안에 다 띄워 바로 고른다. */
        if (!/^(Feat|Power|Background|Theme|Paragon Path|Epic Destiny|Race|Class|Deity|Skill Specialization)$/.test(s.type)) {
          small = E.options(db, s, res.vars).filter(function (e) {
            return !/Unselectable|Not Selectable/i.test(e.pre || '') && !banned(e);
          });
          var plain =
            /^(Skill Training|Language)$/.test(s.type) ||
            small.every(function (e) {
              return !e.body && !e.fl && !Object.keys(e.sp || {}).length;
            });
          if (!small.length || small.length > (plain ? 40 : 9)) small = null;
        }
        if (s.type === 'Power') {
          var m = /encounter|daily|utility|at-will/i.exec((s.name || '') + ' ' + (s.category || ''));
          d.className += ' pwt ' + { encounter: 'enc', daily: 'day', utility: 'util', 'at-will': 'at' }[m ? lc(m[0]) : 'at'];
        }
        var from = db.byId[s.from],
          lab = document.createElement('div');
        lab.className = 'lab';
        lab.innerHTML =
          '<strong>' +
          esc(selLabel(s)) +
          '</strong>' +
          (s.number > 1 ? ' <span class="hint">' + s.picked.length + ' / ' + s.number + '</span>' : '') +
          (s.optional ? ' <span class="hint">선택 사항</span>' : '') +
          '<small>' +
          esc(from ? (from.t === 'Level' ? from.n + '레벨' : /^(Level1Rules|Internal)$/.test(from.t) ? '1레벨' : nm(from)) : '') +
          '</small>';
        var chips = document.createElement('div');
        chips.className = 'chips';
        if (small) {
          d.className += ' inline' + (small.length > 9 ? ' wide' : '');
          d.style.cursor = 'default';
          small.forEach(function (e) {
            var on = s.picked.indexOf(e.id) >= 0 || s.picked.indexOf(e.n) >= 0,
              o = document.createElement('button');
            var got = !on && !!res.owned[e.id];
            o.className = 'opt' + (on ? ' on' : '') + (got ? ' got' : '');
            o.textContent = koName(e.t, e.n) || e.n;
            o.title = e.n + (got ? ' (이미 가지고 있어요)' : '');
            o.disabled = got;
            o.onclick = function (ev) {
              ev.stopPropagation();
              var c = (cur.choices[s.key] || []).slice();
              if (on)
                c = c.filter(function (x) {
                  return x !== e.id;
                });
              else if (s.number === 1) c = [e.id];
              else if (c.length < s.number) c.push(e.id);
              else {
                alert(s.number + '개까지만 고를 수 있어요.');
                return;
              }
              cur.choices[s.key] = c;
              rebuild();
            };
            chips.appendChild(o);
          });
          d.appendChild(lab);
          d.appendChild(chips);
          grid.appendChild(d);
          return;
        }
        s.picked.forEach(function (id) {
          var e = db.get(id, s.type),
            c = document.createElement('span');
          c.className = 'chip' + (e && e.t === 'Feat' ? ' ft t-' + lc((e.sp || {})['Tier'] || 'heroic') : '');
          c.innerHTML = esc(e ? nm(e) : id) + (e ? PRE_BADGE[prereq(e, res, cur.level)].replace('조건 확인', '?') : '') + '<b title="빼기">×</b>';
          c.onclick = function (ev) {
            ev.stopPropagation();
            if (ev.target.tagName === 'B') {
              cur.choices[s.key] = (cur.choices[s.key] || []).filter(function (x) {
                return x !== id;
              });
              rebuild();
            } else if (e) openDetail(e);
          };
          chips.appendChild(c);
        });
        if (s.swap && s.picked.length) {
          var os = document.createElement('select');
          os.className = 'mini swp';
          os.innerHTML =
            '<option value="">대신 뺄 파워를 고르세요</option>' +
            swapCands(s)
              .map(function (e) {
                return '<option value="' + esc(e.id) + '"' + (s.out[0] === e.id ? ' selected' : '') + '>' + esc(e.n) + ' 빼기</option>';
              })
              .join('');
          os.onclick = function (ev) {
            ev.stopPropagation();
          };
          os.onchange = function () {
            cur.choices[s.key + ':out'] = os.value ? [os.value] : [];
            rebuild();
          };
          chips.appendChild(os);
          if (!s.out.length) {
            d.className += ' todo';
          }
        }
        var b = document.createElement('button');
        b.className = 'mini' + (need ? '' : ' ghost');
        b.textContent = s.picked.length >= s.number ? '바꾸기' : '고르기';
        b.onclick = function (ev) {
          ev.stopPropagation();
          openPicker(s);
        };
        d.onclick = function () {
          openPicker(s);
        };
        d.appendChild(lab);
        d.appendChild(chips);
        d.appendChild(b);
        grid.appendChild(d);
      });
    });
    $('selCount').textContent = todo ? '남은 필수 칸 ' + todo + '개' : '필수 칸을 다 골랐어요';
    renderEquip();
  }

  /* ── 조각 10_forms.js — 「포트레이트」 탭 아래의 폼(모습 바꾸기) 칸 ── */
  /* 12-23 망령 「시트에서 넣어두고 첨부 못 시켜?」 · 「특정 컨디션을 조건으로 바꾸는 기능」: 폼 그림 셋 + 이름 + 저절로 바뀔 조건. 자료 모양은 js/forms.js */
  function formSlotHtml(k, i, m) {
    var v = cur[k] || '',
      w = m.w[i] || '',
      isFx = w.indexOf('fx:') === 0;
    return (
      '<div style="flex:1 1 200px;max-width:300px;padding:12px;border:1px solid #8884;border-radius:12px"><b>폼 ' +
      (i + 1) +
      '</b>' +
      '<div data-formpick="' +
      k +
      '" title="눌러서 고르기" style="margin:8px 0;height:180px;display:flex;align-items:center;justify-content:center;border:1px dashed #8886;border-radius:10px;cursor:pointer;background:repeating-conic-gradient(#8882 0% 25%, transparent 0% 50%) 50% / 16px 16px">' +
      (v
        ? '<img src="' + esc(v) + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain">'
        : '<span class="hint">눌러서 그림 고르기</span>') +
      '</div>' +
      '<input data-formname="' +
      i +
      '" placeholder="폼 이름 (예: 간략 모드)" value="' +
      esc(m.n[i] || '') +
      '" style="width:100%;margin-bottom:6px">' +
      '<label class="hint" style="display:block">저절로 바뀌는 조건</label>' +
      '<select data-formwhen="' +
      i +
      '" style="width:100%">' +
      D4EForms.WHEN.map(function (o) {
        var on = o[0] === 'fx:' ? isFx : o[0] === w;
        return '<option value="' + o[0] + '"' + (on ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') +
      '</select>' +
      (isFx
        ? '<input data-formfx="' +
          i +
          '" placeholder="효과 이름에 든 글 (예: 격분)" value="' +
          esc(w.slice(3)) +
          '" style="width:100%;margin-top:6px">'
        : '') +
      '<div style="margin-top:8px"><button class="mini ghost" data-formcut="' +
      k +
      '">✂ 자르기</button>' +
      (v ? ' <button class="mini ghost" data-formdel="' + k + '">그림 지우기</button>' : '') +
      ' <button class="mini ghost" data-formdrop="' +
      i +
      '" title="이 폼 칸을 통째로 빼요(그림 · 이름 · 조건)">칸 빼기</button>' +
      '</div>' +
      '</div>'
    );
  }
  function formPut(field, i, v) {
    var m = D4EForms.meta(cur);
    if (field === 'base') m.base = v;
    else m[field][i] = v;
    cur.forms = m;
    saveChars();
  }
  /* 12-25 망령 「폼은 추가로 늘리거나 지우게 할 수 있게 해서 칸 낭비 줄여야지」: 쓰는 폼 칸만 보인다.
   * 그림 · 이름 · 조건 가운데 하나라도 든 칸 + 「＋ 폼 추가」 로 막 연 칸. 연 칸은 이 화면에서만 기억한다(빈 칸은 저장할 것이 없다) */
  var formOpened = {};
  function formOpenKey(i) {
    return (cur.id || cur.name || '') + '|' + i;
  }
  function formUsed(i, m) {
    return !!(cur[D4EForms.KEYS[i]] || (m.n[i] || '').trim() || m.w[i] || formOpened[formOpenKey(i)]);
  }
  function formAdd() {
    var m = D4EForms.meta(cur);
    for (var i = 0; i < D4EForms.KEYS.length; i++)
      if (!formUsed(i, m)) {
        formOpened[formOpenKey(i)] = true;
        break;
      }
    renderSelects();
  }
  function formDrop(i) {
    var m = D4EForms.meta(cur);
    m.n[i] = '';
    m.w[i] = '';
    cur.forms = m;
    delete cur[D4EForms.KEYS[i]];
    delete formOpened[formOpenKey(i)];
    rebuild();
  }
  function formBox() {
    var el = document.createElement('div'),
      m = D4EForms.meta(cur),
      shown = D4EForms.KEYS.map(function (k, i) {
        return i;
      }).filter(function (i) {
        return formUsed(i, m);
      });
    el.className = 'hbpick';
    el.innerHTML =
      '<div class="hbcat">폼 (모습 바꾸기) <span class="hint">' +
      D4EForms.list(cur).length +
      '</span></div>' +
      '<p class="hint">모습이 여럿인 캐릭터의 토큰 그림을 넣어 두는 칸이에요. 맵툴에서 「폼 바꾸기」 단추를 누를 때마다 토큰 그림이 차례로 바뀌고, 조건을 골라 두면 그 상태가 되었을 때 저절로 바뀌어요(위 칸부터 먼저 따져요). 토큰 파일을 받을 때 「폼 보관 토큰」도 같이 받아 맵에 놓아 주세요.</p>' +
      (shown.length
        ? '<label class="hint">위의 토큰 그림(평소 모습)의 이름 <input data-formbase placeholder="기본 (예: 연장 모드)" value="' +
          esc(m.base) +
          '" style="width:220px;margin-left:6px"></label>'
        : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:10px;align-items:flex-start">' +
      shown
        .map(function (i) {
          return formSlotHtml(D4EForms.KEYS[i], i, m);
        })
        .join('') +
      (shown.length < D4EForms.KEYS.length
        ? '<button class="mini" data-formadd>＋ 폼 추가 <span style="font-weight:400">(' +
          shown.length +
          '/' +
          D4EForms.KEYS.length +
          ')</span></button>'
        : '') +
      '</div>';
    el.onclick = function (ev) {
      var dl = ev.target.closest('[data-formdel]'),
        ct = ev.target.closest('[data-formcut]'),
        pk = ev.target.closest('[data-formpick]'),
        dr = ev.target.closest('[data-formdrop]');
      if (ev.target.closest('[data-formadd]')) return formAdd();
      if (dr) return formDrop(+dr.getAttribute('data-formdrop'));
      if (ct) return cutImg(ct.getAttribute('data-formcut'));
      if (dl) return window.D4EImg.del(dl.getAttribute('data-formdel'), saveChars);
      if (!pk) return;
      var f = document.createElement('input');
      f.type = 'file';
      f.accept = 'image/*';
      f.onchange = function () {
        window.D4EImg.set(pk.getAttribute('data-formpick'), f.files[0], saveChars);
      };
      f.click();
    };
    el.onchange = function (ev) {
      var t = ev.target;
      if (t.hasAttribute('data-formbase')) formPut('base', 0, t.value);
      else if (t.hasAttribute('data-formname')) formPut('n', +t.getAttribute('data-formname'), t.value);
      else if (t.hasAttribute('data-formfx')) formPut('w', +t.getAttribute('data-formfx'), 'fx:' + t.value.trim());
      else if (t.hasAttribute('data-formwhen')) {
        formPut('w', +t.getAttribute('data-formwhen'), t.value);
        renderSelects();
      }
    };
    return el;
  }
  /* ── 조각 10_picin.js — 「포트레이트」 탭 위의 받은 그림 · 한 번에 따기 ── */
  /* 12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」: 업로더의 「받은 그림」 · 「토큰 · 초상 · 스탠딩 한 번에」 를 그림 탭에. 보관함 · 자르기 창은 js/pic_in.js */
  var PIC_MAIN = [
    ['tok', '토큰'],
    ['face', '초상'],
    ['stand', '스탠딩'],
    ['cut', '컷신']
  ];
  var PIC_FORMS = D4EForms.KEYS.map(function (k, i) {
    return [k, '폼 ' + (i + 1)];
  });
  var PIC_SLOTS = PIC_MAIN.concat(PIC_FORMS, [['port', '포트']]);
  function picSlotName(kind) {
    var slot = PIC_SLOTS.filter(function (s) {
      return s[0] === kind;
    })[0];
    return slot ? slot[1] : '그림';
  }
  /* 그림 파일을 지금 연 캐릭터의 그 칸에. 다 넣고 화면을 다시 그린 뒤에 끝난다 */
  function picPut(kind, file) {
    return new Promise(function (ok) {
      if (kind === 'tok') window.D4EImg.setTok(file, ok);
      else if (kind === 'port') window.D4EImg.setPort(file, ok);
      else window.D4EImg.set(kind, file, ok);
    });
  }
  function picDone(keys) {
    if (keys.length) toast(keys.map(picSlotName).join(' · ') + '에 넣었어요');
  }
  async function picCutSet() {
    var who = cur,
      put = [];
    try {
      var got = await D4EPicIn.cutSet(cur.stand || cur.port || cur.tok || '');
      for (var i = 0; i < got.length && cur === who; i++) {
        await picPut(got[i].key, got[i].file);
        put.push(got[i].key);
      }
      picDone(put);
    } catch (e) {
      toast(e.message, true);
    }
  }
  /* 12-25 망령 「UI / 기능 / 조작 모두 재검토해서 개선」: 그림 칸마다 끌어다 놓기 · Ctrl+V (업로더처럼). root = 그림 칸이 든 상자 */
  function picWireDrops(root) {
    [].forEach.call(root.querySelectorAll('div[data-imgpick],div[data-formpick]'), function (zone) {
      var kind = zone.getAttribute('data-imgpick') || zone.getAttribute('data-formpick');
      D4EPicIn.dropZone(zone, function (file) {
        picPut(kind, file).then(function () {
          picDone([kind]);
        });
      });
    });
  }
  function picInBox() {
    var el = document.createElement('div');
    el.innerHTML =
      '<div class="hbpick picin-bar"><button class="mini" data-picset>✂ 그림 하나로 토큰 · 초상 · 스탠딩 한 번에</button>' +
      '<p class="hint">칸에 그림 파일을 끌어다 놓거나, 칸에 마우스를 올리고 <b>Ctrl+V</b> 로 붙여 넣어도 돼요. 업로더 · 포트레이트 따기에서 「웹툴로 보내기」 한 그림은 여기에 「받은 그림」으로 떠요.</p></div>';
    el.querySelector('[data-picset]').onclick = picCutSet;
    el.appendChild(D4EPicIn.strip({ slots: PIC_MAIN, more: PIC_FORMS, put: picPut, done: picDone, drag: true, shown: picInShown }));
    return el;
  }
  /* 12-25 망령 「여기를 클릭하면 그냥 생 파일 올리게 하는게 아니라 저 기능 ui랑 연동되는 뭐가 나와야지」: 시트 머리의 포트 · 토큰을 누르면 뜨는 작은 창.
   * 잘라서 넣기 · 받은 그림 · 파일 그대로 · 포트레이트 탭으로 가기. kind = 'port' | 'tok' */
  var PIC_MENU = [
    ['cut', '✂ 잘라서 넣기', '포트레이트 따기 창에서 자르고 바로 넣어요'],
    ['file', '파일 그대로 넣기', ''],
    ['tab', '포트레이트 탭 열기', '토큰 · 초상 · 스탠딩 · 컷신 · 폼을 한곳에서']
  ];
  function picMenuClose() {
    var old = document.querySelector('.picmenu');
    if (old) old.remove();
    document.removeEventListener('pointerdown', picMenuAway, true);
    document.removeEventListener('keydown', picMenuKey);
  }
  function picMenuAway(ev) {
    if (!ev.target.closest('.picmenu')) picMenuClose();
  }
  function picMenuKey(ev) {
    if (ev.key === 'Escape') picMenuClose();
  }
  function picMenuDo(act, kind) {
    picMenuClose();
    if (act === 'cut') cutImg(kind);
    if (act === 'file') $(kind === 'tok' ? 'tokFile' : 'portFile').click();
    if (act === 'tab') openPicTab();
  }
  /* 뜨는 메뉴를 anchor 아래에 놓는다(그림 메뉴 · 패시브 메뉴가 같이 쓴다). 바깥을 누르거나 Esc 면 닫힌다 */
  function popOpen(box, anchor) {
    var at = anchor.getBoundingClientRect();
    document.body.appendChild(box);
    box.style.top = Math.min(window.scrollY + at.bottom + 6, window.scrollY + window.innerHeight - box.offsetHeight - 8) + 'px';
    box.style.left =
      Math.max(8, Math.min(window.scrollX + at.left, window.scrollX + document.documentElement.clientWidth - box.offsetWidth - 8)) + 'px';
    document.addEventListener('pointerdown', picMenuAway, true);
    document.addEventListener('keydown', picMenuKey);
    box.querySelector('button').focus();
  }
  function picMenu(kind, anchor) {
    picMenuClose();
    var box = document.createElement('div');
    box.className = 'picmenu';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', picSlotName(kind) + ' 그림 넣기');
    box.innerHTML =
      '<b>' +
      esc(picSlotName(kind)) +
      ' 그림 넣기</b>' +
      PIC_MENU.map(function (m) {
        return '<button class="mini" data-picdo="' + m[0] + '">' + esc(m[1]) + (m[2] ? '<small>' + esc(m[2]) + '</small>' : '') + '</button>';
      }).join('');
    box.onclick = function (ev) {
      var b = ev.target.closest('[data-picdo]');
      if (b) picMenuDo(b.getAttribute('data-picdo'), kind);
    };
    box.appendChild(
      D4EPicIn.strip({
        slots: [[kind, '여기에']],
        put: picPut,
        done: function (keys) {
          picMenuClose();
          picDone(keys);
        }
      })
    );
    popOpen(box, anchor);
  }
  function openPicTab() {
    picInJump = true;
    buildTab = 'img';
    localStorage.setItem('d4e_btab', buildTab);
    $('selects').closest('details').open = true;
    renderSelects();
  }
  /* 12-25 망령 「탭 만들어서 그냥 포트 따고 bgm 올리고 할 수 있는 곳도 있어야 할거 아냐」: 「업로더」 탭.
   * 웹툴 저장소의 업로더 장(포트레이트 따기 · BGM · 파일 올리기 · 받은 것)을 그대로 띄운다 — 세션 노트의 업로더 탭과 같은 장. 처음 열 때 한 번만 부른다 */
  var UP_PAGE = '/oremas/cutter/index.html?tool=d4e&v=202701011840ib';
  function openUpTab() {
    if (!$('upFrame').getAttribute('src')) $('upFrame').src = UP_PAGE;
  }
  /* ?inbox=1 로 들어왔으면 받은 그림 줄이 보이는 자리로 한 번 내려간다 */
  var picInJump = false;
  function picInShown(el) {
    if (!picInJump) return;
    picInJump = false;
    el.scrollIntoView({ block: 'center' });
  }
  function openPicIn() {
    picInJump = true;
    buildTab = 'img';
    $('selects').closest('details').open = true; /* 좁은 화면에서는 「고르기」가 접혀 있다 */
    tab('edit'); /* 주소 인자로 온 일은 첫 화면을 스스로 편다(20_req_start) */
  }
  /* ── 조각 11_arma.js — 아르마 칸(장비 탭 · 시트 · 요약) ── */
  /* 12-19 망령 「무기/갑옷/목걸이랑 별개의 아르마 시스템」: 낀 아르마는 ch.eq.arma(id 목록), 낄 때 고른 효과 번호는 ch.eq.armaPick[id].
     낀 것은 syncEquip 이 ch.equip 에 넣어 수치 · 패시브 · 아이템 파워가 저절로 붙고 떨어진다. 착용 규칙은 js/arma.js(D4EArma), 만들고 고치는 것은 GM 만 */
  function armaWorn(ch) {
    return ((ch.eq || {}).arma || [])
      .map(function (id) {
        return db.byId[id];
      })
      .filter(Boolean);
  }
  /* 12-19 망령 「맵툴에서도 끼고 빼기」: 가방 = 가졌지만 지금 안 낀 아르마(eq.armaBag, id 목록). 빼면 가방으로 가고, 맵툴 토큰에도 실려 세션 중에 다시 낄 수 있다 */
  function armaBag(ch) {
    var worn = (ch.eq || {}).arma || [];
    return ((ch.eq || {}).armaBag || [])
      .filter(function (id) {
        return worn.indexOf(id) < 0;
      })
      .map(function (id) {
        return db.byId[id];
      })
      .filter(Boolean);
  }
  function armaAll() {
    return (db.byType['Magic Item'] || []).filter(D4EArma.is).sort(function (a, b) {
      return a.n < b.n ? -1 : 1;
    });
  }
  /* 12-29 망령 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」: 보상 전용(D4EArma.isReward)은 GM 이 주거나 세션 노트의 대장간에서 만들어야 가방에 들어간다 — 고르기 목록 · 맵툴 가방에는 가진 사람에게만 */
  function armaFree(gm) {
    return armaAll().filter(function (e) {
      return gm || !D4EArma.isReward(e);
    });
  }
  /* 이 세팅에 아르마가 하나도 없으면 칸을 숨긴다(GM 은 첫 아르마를 만들 수 있게 보인다).
     12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 팀 시트에서도 주인 · GM(ch.can)이면 낀 것이 없어도 보인다 */
  function armaShown(ch) {
    return armaWorn(ch).length > 0 || (armaCan(ch) && (armaFree().length > 0 || armaBag(ch).length > 0 || isGM('house')));
  }
  function armaCan(ch) {
    return ch === cur || !!ch.can;
  }
  /* 12-19 망령 「슬롯 갯수 편집」: 캐릭터에 더한 슬롯(eq.armaSlots, 빼면 음수) — 전체는 레벨 기본 + 이것 + 낀 아르마의 「슬롯 더함」 */
  function armaAdd(ch) {
    return +((ch.eq || {}).armaSlots || 0);
  }
  function armaMax(ch) {
    return D4EArma.maxOf(ch.level, armaWorn(ch), armaAdd(ch));
  }
  /* 슬롯 수 옆 설명: 기본 · 더한 것 · 아르마가 늘린 것 */
  function armaMaxNote(ch) {
    var base = D4EArma.slotsFor(ch.level),
      add = armaAdd(ch),
      got = armaMax(ch) - base - add,
      a = ['기본 ' + base + (base > 4 ? ' (11레벨부터)' : '')];
    if (add) a.push('더함 ' + (add > 0 ? '+' : '') + add);
    if (got) a.push(D4EArmaKind.term('아르마 ') + (got > 0 ? '+' : '') + got);
    return a.join(' · ');
  }
  function armaChosen(ch, e) {
    return e.pick && e.pick[+(((ch.eq || {}).armaPick || {})[e.id] || 0)];
  }
  /* 한 줄 효과: 고른 것 · 늘 켜진 효과 · 파워 · 그 밖 */
  function armaShort(ch, e) {
    var sp = e.sp || {},
      o = armaChosen(ch, e),
      a = [];
    if (o) a.push('고름: ' + o.n);
    if (sp['Property']) a.push(sp['Property']);
    if (sp['Power']) a.push(D4EArma.powerKo(sp['Power']));
    if (sp['Special']) a.push(sp['Special']);
    var s = a.join(' · ').replace(/\s+/g, ' ');
    return s.length > 90 ? s.slice(0, 88) + '…' : s;
  }
  function armaChanged() {
    syncEquip();
    rebuild();
    armaRedraw();
  }
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 아르마 칸을 고치는 일은 이 표 한 벌 — 제작기 화면(cur)과 세션 노트(20_from_notes noteArma)가 같이 쓴다.
     x = {k 할 일(on · off · swap · bag · drop · up · pick · slots), id 아르마, from 강화 전 아르마, i 고른 번호, d 슬롯 ±}. 못 하면 까닭 글을 돌려준다 */
  var ARMA_OPS = {
    on: function (ch, q, x) {
      var e = db.byId[x.id],
        why = e ? D4EArma.blocks(e, armaWorn(ch), ch.level, armaAdd(ch)) : [D4EArmaKind.term('없는 아르마예요')];
      if (why.length) return '못 껴요 — ' + why.join(' · ');
      q.arma = (q.arma || []).concat([x.id]);
      armaBagSet(q, x.id, false);
    },
    /* 빼면 가방으로 — 고른 효과(armaPick)도 그대로 두어 다시 낄 때 같은 것 */
    off: function (ch, q, x) {
      q.arma = (q.arma || []).filter(function (y) {
        return y !== x.id;
      });
      armaBagSet(q, x.id, true);
    },
    /* 12-21: 바꿔 끼기 — 같은 부위의 낀 것(armaSwapFor)을 가방으로 보내고 낀다 */
    swap: function (ch, q, x) {
      var e = db.byId[x.id],
        out = e && armaSwapFor(ch, e);
      if (!out) return '바꿔 낄 수 없어요';
      q.arma = (q.arma || [])
        .filter(function (y) {
          return y !== out.id;
        })
        .concat([x.id]);
      armaBagSet(q, out.id, true);
      armaBagSet(q, x.id, false);
    },
    bag: function (ch, q, x) {
      if (!db.byId[x.id]) return D4EArmaKind.term('없는 아르마예요');
      armaBagSet(q, x.id, true);
    },
    drop: function (ch, q, x) {
      armaBagSet(q, x.id, false);
      if (q.armaPick) delete q.armaPick[x.id];
    },
    /* 12-29: 강화 — 가진 것(from)을 강화판(id)으로 바꾼다. 끼고 있었으면 그 자리에 끼운 채로, 고른 번호도 물려준다 */
    up: function (ch, q, x) {
      var e = db.byId[x.id],
        worn = (q.arma || []).indexOf(x.from),
        picks = q.armaPick || {};
      if (!e) return D4EArmaKind.term('없는 아르마예요');
      if (worn < 0 && (q.armaBag || []).indexOf(x.from) < 0) return D4EArmaKind.term('강화할 아르마를 가지고 있지 않아요');
      if (picks[x.from] != null) {
        picks[x.id] = picks[x.from];
        delete picks[x.from];
      }
      armaBagSet(q, x.from, false);
      if (worn >= 0) q.arma[worn] = x.id;
      else armaBagSet(q, x.id, true);
    },
    pick: function (ch, q, x) {
      (q.armaPick = q.armaPick || {})[x.id] = +x.i;
    },
    slots: function (ch, q, x) {
      var n = armaAdd(ch) + x.d;
      if (D4EArma.slotsFor(ch.level) + n < 0) return '슬롯을 더 줄일 수 없어요';
      if (n) q.armaSlots = n;
      else delete q.armaSlots;
    }
  };
  function armaOp(ch, x) {
    var fn = ARMA_OPS[x.k];
    return fn ? fn(ch, (ch.eq = ch.eq || {}), x) || '' : '모르는 일이에요';
  }
  /* 제작기 화면: 지금 캐릭터에 하고 다시 그린다 */
  function armaDo(x) {
    var err = armaOp(cur, x);
    if (err) status(err);
    else armaChanged();
  }
  /* 12-21 망령 「ui/작동/조작/추가나 편집 모두 개선」: 같은 부위가 찼을 때 「못 껴요」 대신 그것과 바꿔 낀다(뺀 것은 가방으로).
     같은 부위의 낀 것 하나만 빼면 낄 수 있을 때 그 하나 — 「같이 못 끼는 부위」처럼 다른 부위를 빼야 하는 것은 바꾸지 않는다. 없으면 null */
  function armaSwapFor(ch, e) {
    var worn = armaWorn(ch),
      part = D4EArma.partOf(e),
      same = worn.filter(function (w) {
        var rest = worn.filter(function (x) {
          return x !== w;
        });
        return part && D4EArma.partOf(w) === part && !D4EArma.blocks(e, rest, ch.level, armaAdd(ch)).length;
      });
    return same.length === 1 ? same[0] : null;
  }
  /* 이 아르마를 지금 낄 수 있는지: {why 못 끼는 까닭들, swap 바꿔 낄 상대(있으면)} */
  function armaStateOf(ch, e) {
    var why = D4EArma.blocks(e, armaWorn(ch), ch.level, armaAdd(ch));
    return { why: why, swap: why.length ? armaSwapFor(ch, e) : null };
  }
  function armaWear(id) {
    var e = db.byId[id],
      out = e && armaStateOf(cur, e).swap;
    armaDo({ k: out ? 'swap' : 'on', id: id });
    if (out && armaWorn(cur).indexOf(e) >= 0) status('바꿔 꼈어요: 「' + out.n + '」 → 「' + e.n + '」 · 뺀 것은 가방에 있어요');
  }
  function armaTakeOff(id) {
    armaDo({ k: 'off', id: id });
  }
  function armaBagDrop(id) {
    armaDo({ k: 'drop', id: id });
  }
  function armaBagSet(q, id, on) {
    var bag = (q.armaBag || []).filter(function (x) {
      return x !== id;
    });
    if (on) bag.push(id);
    if (bag.length) q.armaBag = bag;
    else delete q.armaBag;
  }
  function armaChoose(id, i) {
    armaDo({ k: 'pick', id: id, i: i });
  }
  /* 아르마 그림(있으면): 카드 · 단추 · 시트 칸이 같이 쓴다 */
  function armaPic(e, cls) {
    return e.img ? '<img class="' + cls + '" src="' + esc(e.img) + '" alt="" loading="lazy">' : '';
  }
  /* 12-21: 부위 딱지 — 카드 보기(js/arma_card.js)와 같은 부위 색 */
  function armaPartTag(e) {
    return '<span class="ar-part" style="--pc:' + D4EArmaCard.colorOf(e) + '">' + esc(D4EArma.partOf(e) || '부위 없음') + '</span>';
  }
  /* 12-21: 낀 아르마의 효과를 종류별 줄로 — [{k 딱지, t 글}]. 한 줄로 줄인 것은 armaShort(요약 · 맵툴이 읽는다) */
  function armaBits(ch, e) {
    var sp = e.sp || {},
      stats = D4EArma.statsKo(e),
      a = [];
    if (stats) a.push({ k: '수치', t: stats });
    if (sp['Property']) a.push({ k: '늘', t: sp['Property'] });
    D4EArma.powersKo(sp['Power']).forEach(function (p) {
      a.push({ k: p.useKo + ' · ' + p.actKo, t: p.text });
    });
    if (D4EArmaGrant.idsOf(e).length) a.push({ k: '붙은 파워', t: D4EArmaGrant.namesOf(e).join(' · ') });
    if (sp['Special']) a.push({ k: '그 밖', t: sp['Special'] });
    return a;
  }
  function armaPickSelect(e) {
    if (!e.pick || !e.pick.length) return '';
    var opts = e.pick
      .map(function (o, i) {
        return '<option value="' + i + '"' + (armaChosen(cur, e) === o ? ' selected' : '') + '>' + esc(o.n) + '</option>';
      })
      .join('');
    return (
      '<label class="ar-pk">고름 <select data-arma-pick="' +
      esc(e.id) +
      '" title="낄 때 고르는 효과 — 언제든 바꿀 수 있어요">' +
      opts +
      '</select></label>'
    );
  }
  function armaCardHtml(e) {
    var bits = armaBits(cur, e)
      .map(function (b) {
        return '<li><i>' + esc(b.k) + '</i><span>' + esc(b.t) + '</span></li>';
      })
      .join('');
    return (
      '<div class="ar-card' +
      (e.img ? ' pic' : '') +
      '" style="--pc:' +
      D4EArmaCard.colorOf(e) +
      '">' +
      armaPic(e, 'ar-pic') +
      '<div class="ar-card-m"><div class="ar-card-h">' +
      armaPartTag(e) +
      '<b data-arma-card="' +
      esc(e.id) +
      '" title="눌러서 카드 보기">' +
      esc(e.n) +
      '</b>' +
      armaPickSelect(e) +
      '<button class="mini ghost" data-arma-off="' +
      esc(e.id) +
      '" title="빼서 가방에 넣어요">빼기</button></div>' +
      (bits ? '<ul class="ar-bits">' + bits + '</ul>' : '') +
      '</div></div>'
    );
  }
  /* 슬롯 칸: 찬 만큼 채운 네모 */
  function armaPips(used, max) {
    var a = [];
    for (var i = 0; i < Math.max(used, max); i++) a.push('<i class="' + (i < used ? (i < max ? 'on' : 'over') : '') + '"></i>');
    return '<span class="ar-pips" aria-hidden="true">' + a.join('') + '</span>';
  }
  function armaPanelHtml() {
    var worn = armaWorn(cur),
      max = armaMax(cur),
      used = D4EArma.usedOf(worn),
      bad = D4EArma.problems(worn, cur.level, armaAdd(cur));
    return (
      D4EArmaKind.term('<div class="ar-h"><b>아르마</b>') +
      armaPips(used, max) +
      '<span class="ar-n' +
      (used > max ? ' bad' : '') +
      '">' +
      used +
      ' / ' +
      max +
      ' 슬롯</span>' +
      armaSlotBtns() +
      '<span class="hint">' +
      esc(armaMaxNote(cur)) +
      ' · 같은 부위는 하나만</span></div><div class="ar-list">' +
      (worn.length ? worn.map(armaCardHtml).join('') : D4EArmaKind.term('<p class="hint">아직 낀 아르마가 없어요. 아래에서 눌러 끼워요.</p>')) +
      '</div>' +
      (bad.length ? '<p class="hint bad">' + bad.map(esc).join('<br>') + '</p>' : '') +
      armaBagHtml() +
      armaShelfHtml() +
      armaActsHtml()
    );
  }
  function armaSlotBtns() {
    var tip = '이 캐릭터의 전체 슬롯을 늘리거나 줄여요 (보상 · 특전 등)';
    return (
      '<span class="ar-adj" title="' +
      tip +
      '"><button class="mini ghost" data-arma="less" aria-label="슬롯 하나 줄이기">−</button>' +
      '<button class="mini ghost" data-arma="more" aria-label="슬롯 하나 늘리기">+</button></span>'
    );
  }
  /* 12-21: 아래 선반을 보는 꼴 — q 찾는 글, list 효과 글이 같이 보이는 목록(끄면 단추만 · 브라우저가 기억한다).
     12-22: kind 분류 · pw 누르는 파워가 있는 것만 · can 지금 낄 수 있는 것만 */
  var armaView = { q: '', kind: '', pw: false, can: false, list: armaListPref() };
  function armaListPref(set) {
    try {
      if (set != null) localStorage.setItem('d4e_arma_list', set ? '1' : '');
      return localStorage.getItem('d4e_arma_list') === '1';
    } catch (err) {
      return !!set;
    }
  }
  /* 선반에 놓일 것: 가졌거나 낀 것을 뺀 나머지 중 찾는 글에 맞는 것 */
  function armaRest() {
    var worn = armaWorn(cur),
      bag = armaBag(cur);
    return armaFree(isGM('house')).filter(function (e) {
      return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
    });
  }
  /* 분류 말고 거르는 것(찾는 글 · 파워 · 낄 수 있는 것) — 분류 단추의 개수도 이것으로 센다 */
  function armaFound(list) {
    var q = lc(armaView.q.trim());
    return list.filter(function (e) {
      if (armaView.pw && !D4EArma.hasPower(e)) return false;
      if (armaView.can && armaBlocked(e)) return false;
      return !q || lc([e.n, D4EArma.partOf(e), D4EArma.kindOf(e), armaShort(cur, e), D4EArma.statsKo(e)].join(' ')).indexOf(q) >= 0;
    });
  }
  function armaBlocked(e) {
    var st = armaStateOf(cur, e);
    return st.why.length > 0 && !st.swap;
  }
  /* 12-19 망령 「조작 편의성이랑 ui 개선도 미리미리」: 고르는 창을 거치지 않고 부위별 단추를 한 번 눌러 낀다. 못 끼는 것은 흐리게, 까닭은 단추 위 글로.
     12-21: 찾기 칸 · 「효과 같이 보기」 목록 · 바꿔 끼기(⇄) */
  function armaShelfHtml() {
    var rest = armaRest();
    if (!rest.length) return '';
    return (
      D4EArmaKind.term('<div class="ar-shelf"><div class="ar-shelf-h"><small class="hint">끼지 않은 아르마 ') +
      rest.length +
      D4EArmaKind.term('개 — 누르면 껴요</small><input type="search" data-arma-q placeholder="이름 · 효과 찾기" aria-label="아르마 찾기" value="') +
      esc(armaView.q) +
      '"><button class="mini ghost' +
      (armaView.list ? ' on' : '') +
      '" data-arma="view" aria-pressed="' +
      armaView.list +
      '" title="이름 단추만 보기 ↔ 효과 글까지 목록으로 보기">효과 같이 보기</button></div><div class="ar-shelf-b">' +
      armaShelfBody() +
      '</div></div>'
    );
  }
  function armaShelfBody() {
    var found = armaFound(armaRest()),
      hit = found.filter(function (e) {
        return !armaView.kind || D4EArma.kindOf(e) === armaView.kind;
      }),
      item = armaView.list ? armaRowHtml : armaChipHtml,
      full = D4EArma.usedOf(armaWorn(cur)) >= armaMax(cur);
    if (!hit.length) return armaFilterHtml(found) + D4EArmaKind.term('<p class="hint">조건에 맞는 아르마가 없어요.</p>');
    var groups = D4EArma.kindsOf(hit).map(function (k) {
      var es = hit.filter(function (e) {
        return D4EArma.kindOf(e) === k;
      });
      return es.length
        ? '<div class="ar-g' + (armaView.list ? ' rows' : '') + '"><small>' + esc(k) + '</small><span>' + es.map(item).join('') + '</span></div>'
        : '';
    });
    return (
      armaFilterHtml(found) +
      (full ? '<p class="hint ar-full">슬롯이 가득 찼어요 — 낀 것을 빼면 낄 수 있어요. ⇄ 표시는 누르면 바로 바꿔 껴요.</p>' : '') +
      groups.join('')
    );
  }
  /* 12-22 망령 「분류별로 필터링도 있어야」: 분류 단추 줄 + 파워 · 낄 수 있는 것 켜고 끄기. found = 분류로 거르기 전 */
  function armaFilterHtml(found) {
    var flag = function (k, label, tip) {
      return (
        '<button type="button" class="adb-pt' +
        (armaView[k] ? ' on' : '') +
        '" data-arma="' +
        k +
        '" aria-pressed="' +
        armaView[k] +
        '" title="' +
        tip +
        '">' +
        label +
        '</button>'
      );
    };
    return (
      '<div class="adb-parts ar-flt">' +
      D4EArmaCard.kindBar('data-arma-kind', found, armaView.kind) +
      '<span class="ar-flt-s"></span>' +
      flag('pw', '누르는 파워', '세션 중에 단추로 쓰는 파워가 있는 것만') +
      flag('can', '낄 수 있는 것', '지금 바로 끼거나 바꿔 낄 수 있는 것만') +
      '</div>'
    );
  }
  /* 가방 줄: 누르면 끼기, × 는 가방에서 꺼내기(가진 것에서 지움) */
  function armaBagHtml() {
    var bag = armaBag(cur);
    if (!bag.length) return '';
    return (
      D4EArmaKind.term('<div class="ar-bag"><small class="hint">가방 — 빼 둔 아르마 · 맵툴 토큰에도 실려 세션 중에 끼고 뺄 수 있어요</small><span>') +
      bag
        .map(function (e) {
          return (
            '<span class="ar-bagi">' +
            armaChipHtml(e) +
            '<button class="mini ghost" data-arma-bagdel="' +
            esc(e.id) +
            '" title="가방에서 지우기" aria-label="' +
            esc(e.n) +
            ' 가방에서 지우기">×</button></span>'
          );
        })
        .join('') +
      '</span></div>'
    );
  }
  /* 단추 · 목록 줄이 같이 쓰는 글: 못 끼면 까닭, 바꿔 끼면 누구와, 아니면 효과 */
  function armaTip(e, st) {
    if (st.swap) return '누르면 「' + st.swap.n + '」와 바꿔 껴요 (뺀 것은 가방으로)';
    if (st.why.length) return '못 껴요 — ' + st.why.join(' · ');
    return armaShort(cur, e) || D4EArma.line(e);
  }
  function armaChipHtml(e) {
    var st = armaStateOf(cur, e);
    return (
      '<button class="ar-chip' +
      (st.swap ? ' swap' : st.why.length ? ' no' : '') +
      '" data-arma-on="' +
      esc(e.id) +
      '" title="' +
      esc(armaTip(e, st)) +
      '">' +
      armaPic(e, 'ar-ico') +
      esc(e.n) +
      (D4EArma.partOf(e) ? '<small>' + esc(D4EArma.partOf(e)) + '</small>' : '') +
      (st.swap ? '<i aria-hidden="true">⇄</i>' : '') +
      '</button>'
    );
  }
  /* 목록 꼴 한 줄: 그림 · 이름(누르면 카드) · 효과 한 줄 · 끼기 / 바꿔 끼기 / 못 끼는 까닭 · 가방에 넣기 */
  function armaRowHtml(e) {
    var st = armaStateOf(cur, e),
      no = st.why.length && !st.swap,
      text = armaShort(cur, e) || D4EArma.statsKo(e) || D4EArma.line(e);
    return (
      '<div class="ar-li' +
      (no ? ' no' : '') +
      '">' +
      (armaPic(e, 'ar-li-p') || '<span class="ar-li-p"></span>') +
      '<div class="ar-li-t"><b data-arma-card="' +
      esc(e.id) +
      '" title="눌러서 카드 보기">' +
      esc(e.n) +
      (D4EArma.partOf(e) ? '</b> ' + armaPartTag(e) + '<small>' : '</b><small>') +
      esc(text) +
      '</small>' +
      (st.why.length ? '<small class="' + (st.swap ? 'swp' : 'bad') + '">' + esc(armaTip(e, st)) + '</small>' : '') +
      '</div>' +
      (no ? '' : '<button class="mini" data-arma-on="' + esc(e.id) + '">' + (st.swap ? '⇄ 바꿔 끼기' : '끼기') + '</button>') +
      '<button class="mini ghost" data-arma-bag="' +
      esc(e.id) +
      '" title="끼지 않고 가방에 넣어 둬요 — 맵툴 토큰에 실려요">가방</button></div>'
    );
  }
  function armaActsHtml() {
    if (!isGM('house')) return '';
    return (
      D4EArmaKind.term('<div class="ar-acts"><small class="hint">GM</small><button class="mini ghost" data-arma="new">+ 새 아르마</button>') +
      D4EArmaKind.term(
        '<button class="mini ghost" data-arma="db" title="데이터 탭의 아르마 DB — 한곳에서 보고 고치고 지워요">아르마 DB 열기</button>'
      ) +
      (armaSeedLeft()
        ? D4EArmaKind.term(
            '<button class="mini ghost" data-arma="seed" title="맵툴 캠페인의 아르마 카드 23장을 이 세팅에 넣어요">대투기장 카드 들여오기</button>'
          )
        : '') +
      '</div>'
    );
  }
  /* 대투기장 카드(ID_HOUSE_ARMA_ARENA_01 ~ 23)가 다 들어와 있으면 들여오기 단추를 숨긴다 */
  function armaSeedLeft() {
    return (
      armaAll().filter(function (e) {
        return /^ID_HOUSE_ARMA_ARENA_/.test(e.id);
      }).length < 23
    );
  }
  var ARMA_ACTS = {
    new: function () {
      D4EArma.edit();
    },
    seed: function () {
      D4EArma.importSeed(cur.set);
    },
    more: function () {
      armaDo({ k: 'slots', d: 1 });
    },
    less: function () {
      armaDo({ k: 'slots', d: -1 });
    },
    pw: function () {
      armaView.pw = !armaView.pw;
      armaShelfRedraw();
    },
    can: function () {
      armaView.can = !armaView.can;
      armaShelfRedraw();
    },
    view: function () {
      armaView.list = armaListPref(!armaView.list);
      armaRedrawAll();
    },
    db: function () {
      armaClose();
      document.querySelector('.tabs [data-tab="data"]').click();
    }
  };
  function armaPanelClick(ev) {
    var t = ev.target.closest('[data-arma],[data-arma-kind],[data-arma-off],[data-arma-on],[data-arma-bag],[data-arma-bagdel],[data-arma-card]');
    if (!t) return;
    var get = function (k) {
      return t.getAttribute('data-arma-' + k);
    };
    if (ARMA_ACTS[t.getAttribute('data-arma')]) ARMA_ACTS[t.getAttribute('data-arma')]();
    else if (get('kind') != null) {
      armaView.kind = get('kind');
      armaShelfRedraw();
    } else if (get('on')) armaWear(get('on'));
    else if (get('bagdel')) armaBagDrop(get('bagdel'));
    else if (get('bag')) armaDo({ k: 'bag', id: get('bag') });
    else if (get('off')) armaTakeOff(get('off'));
    else if (get('card')) armaCardOpen(db.byId[get('card')], true);
  }
  /* 찾기 칸: 적는 동안 선반만 다시 그린다(칸의 커서가 남게) */
  function armaPanelInput(ev) {
    if (!ev.target.hasAttribute('data-arma-q')) return;
    armaView.q = ev.target.value;
    armaShelfRedraw();
  }
  /* 거르기만 바뀌었을 때: 장비 탭 · 창의 선반만 */
  function armaShelfRedraw() {
    document.querySelectorAll('.ar-shelf-b').forEach(function (b) {
      b.innerHTML = armaShelfBody();
    });
  }
  /* 장비 탭 · 시트의 창이 같이 쓰는 아르마 칸 */
  function armaPanel() {
    var d = document.createElement('div');
    d.className = 'arma';
    d.innerHTML = armaPanelHtml();
    d.onclick = armaPanelClick;
    d.oninput = armaPanelInput;
    d.onchange = function (ev) {
      var id = ev.target.getAttribute('data-arma-pick');
      if (id) armaChoose(id, ev.target.value);
    };
    return d;
  }
  /* 화면 위에 뜨는 상자 하나(아르마 창 · 카드 창): 바깥이나 × 를 누르면 닫힌다 */
  function armaPop(id, width) {
    var box = $(id);
    if (box) return box;
    box = document.createElement('div');
    box.id = id;
    box.className = 'mtbox';
    box.innerHTML =
      '<div class="mtin" style="max-width:' +
      width +
      'px"><button class="mtx" data-g="x" aria-label="닫기">×</button><div id="' +
      id +
      'In"></div></div>';
    box.addEventListener('click', function (ev) {
      if (ev.target === box || ev.target.getAttribute('data-g') === 'x') box.style.display = 'none';
    });
    document.body.appendChild(box);
    return box;
  }
  /* 시트의 아르마 줄을 누르면 뜨는 창 */
  function armaManage() {
    var box = armaPop('armaBox', 620);
    $('armaBoxIn').innerHTML = '';
    $('armaBoxIn').appendChild(armaPanel());
    box.style.display = 'flex';
  }
  function armaClose() {
    ['armaBox', 'armaCard'].forEach(function (id) {
      if ($(id)) $(id).style.display = 'none';
    });
  }
  function armaRedraw() {
    var box = $('armaBox');
    if (box && box.style.display === 'flex') armaManage();
  }
  /* 꼴만 바뀌었을 때(수치는 그대로): 장비 탭의 칸과 떠 있는 창을 다시 그린다 */
  function armaRedrawAll() {
    var tab = document.querySelector('#equip > .arma');
    if (tab) tab.parentNode.replaceChild(armaPanel(), tab);
    armaRedraw();
  }
  /* 12-21: 아르마 한 장을 카드(js/arma_card.js)로 본다 — 예전에는 다른 물품과 같은 표로 나왔다. acts = 지금 캐릭터에 끼고 빼는 단추도 */
  function armaCardOpen(e, acts) {
    if (!e) return;
    var box = armaPop('armaCard', 480);
    document.body.appendChild(box);
    $('armaCardIn').innerHTML = D4EArmaCard.html(e, {}) + (acts ? armaCardActs(e) : '');
    $('armaCardIn').onclick = function (ev) {
      var k = ev.target.getAttribute('data-arma-do');
      if (!k) return;
      box.style.display = 'none';
      ARMA_CARD_DO[k](e);
    };
    box.style.display = 'flex';
  }
  var ARMA_CARD_DO = {
    on: function (e) {
      armaWear(e.id);
    },
    off: function (e) {
      armaTakeOff(e.id);
    },
    bag: function (e) {
      armaDo({ k: 'bag', id: e.id });
    },
    edit: function (e) {
      D4EArma.edit(e);
    }
  };
  function armaCardActs(e) {
    var worn = armaWorn(cur).indexOf(e) >= 0,
      st = armaStateOf(cur, e),
      btn = function (k, label, ghost) {
        return '<button' + (ghost ? ' class="ghost"' : '') + ' data-arma-do="' + k + '">' + label + '</button>';
      },
      a = [];
    if (worn) a.push(btn('off', '빼기'));
    else if (st.swap) a.push(btn('on', '⇄ 「' + esc(st.swap.n) + '」와 바꿔 끼기'));
    else if (!st.why.length) a.push(btn('on', '끼기'));
    if (!worn && armaBag(cur).indexOf(e) < 0) a.push(btn('bag', '가방에 넣기', true));
    if (isGM('house')) a.push(btn('edit', '고치기 (GM)', true));
    return (
      (!worn && st.why.length && !st.swap ? '<p class="hint bad">못 껴요 — ' + esc(st.why.join(' · ')) + '</p>' : '') +
      '<p class="adb-acts">' +
      a.join('') +
      '</p>'
    );
  }
  /* 시트의 장비 칸: 무기 · 갑옷 · 목 아래에 한 줄 */
  function armaGearHtml(ch) {
    if (!armaShown(ch)) return '';
    var worn = armaWorn(ch),
      max = armaMax(ch),
      tiles = worn.map(function (e) {
        return (
          '<div class="gtile arma"><div class="gt-h"><span class="gt-slot">' +
          esc(D4EArma.partOf(e) || D4EArmaKind.term('아르마')) +
          '</span></div><div class="gt-n" data-el="' +
          esc(e.id) +
          '">' +
          armaPic(e, 'gt-pic') +
          '<b>' +
          esc(e.n) +
          '</b></div><div class="gt-c"><span>' +
          esc(armaShort(ch, e)) +
          '</span></div></div>'
        );
      });
    /* 12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 슬롯 ± 를 창 속이 아니라 시트 줄에도(팀 시트에서도) */
    var adj =
      '<div class="gm-s ar-adj" title="' +
      esc('전체 슬롯 — ' + armaMaxNote(ch)) +
      '"><small>슬롯</small><button class="mini ghost" data-arma-slot="-1" aria-label="슬롯 하나 줄이기">−</button>' +
      '<b>' +
      max +
      '</b><button class="mini ghost" data-arma-slot="1" aria-label="슬롯 하나 늘리기">+</button></div>';
    return (
      '<div class="gmain arma' +
      (worn.length ? '' : ' empty') +
      '"' +
      (armaCan(ch) ? ' data-gslot="아르마" title="눌러서 끼기 · 빼기"' : '') +
      D4EArmaKind.term('><div class="gm-l"><b>아르마</b><i>') +
      D4EArma.usedOf(worn) +
      '/' +
      max +
      '</i></div><div class="gm-c">' +
      (worn.length ? tiles.join('') : '<span class="gm-none">비어 있음' + (armaCan(ch) ? ' — 눌러서 끼기' : '') + '</span>') +
      '</div>' +
      (armaCan(ch) ? adj : '') +
      '</div>'
    );
  }
  /* 12-22 노트의 「여러 개 등록」: 등록이 끝나면 노트가 창을 닫고 목록을 다시 읽는다 */
  function noteArmaMade(els) {
    tellNotes({ d4e: 'saved', kind: 'dnd4e_house', id: els[0].id, n: els.length });
  }
  /* 12-22 노트의 「분류 고치기」 */
  function noteKindsMade() {
    tellNotes({ d4e: 'saved', kind: 'dnd4e_house', id: 'arma_kinds' });
  }
  /* 세션 노트의 아르마 목록(GM)에서 여는 창: id = 'new' 면 새 아르마. 다른 세팅의 아르마도 문서 그대로 연다 */
  function openNoteArma(id, set) {
    if (id === 'quick') return D4EArmaQuick.open(set, noteArmaMade);
    if (id === 'kinds') return D4EArmaKind.open(noteKindsMade);
    var el = id === 'new' ? null : D4EHouse.elOf(id) || db.byId[id];
    if (id !== 'new' && !el) {
      status(D4EArmaKind.term('그 아르마를 찾지 못했어요'));
      return;
    }
    D4EArma.edit(el, set);
  }
  /* 요약(세션 노트가 읽는 sum.arma): 슬롯과 낀 것(12-22 부터 낀 것이 없어도 슬롯은 적는다 — 노트의 아르마 칸이 사라지지 않게) — {max, used, add 더한 슬롯, list: [{id, n 이름, p 부위, s 슬롯, t 한 줄 효과, i 그림 주소}]} */
  function armaSum(ch) {
    var worn = armaWorn(ch);
    if (!worn.length && !armaAll().length) return undefined;
    return {
      max: armaMax(ch),
      used: D4EArma.usedOf(worn),
      add: armaAdd(ch) || undefined,
      list: worn.map(function (e) {
        var o = { id: e.id, n: e.n, p: D4EArma.partOf(e), s: D4EArma.costOf(e), t: armaShort(ch, e) };
        /* 그림 주소(저장소 그림 img/arma/… · 그림 저장소 주소)만 — 문서에 넣은 그림(data:)은 요약을 무겁게 하니 빼고 노트가 하우스룰에서 찾는다 */
        if (e.img && !/^data:/.test(e.img)) o.i = e.img;
        return o;
      })
    };
  }
  /* 12-19 망령 「맵툴에 적용 되는지도 체크하고 맵툴 기능도」: 토큰의 ar4e — 맵툴(Lib:4E ar_do)이 끼고 뺄 때 읽는 규칙 · 수치.
     {max 레벨 기본 + 더한 슬롯, x 내보낼 때 이미 들어간 수치 합, list: [{id, n, p 부위, c 분류, s 슬롯, add 늘리는 슬롯, ban, two, lv, t 한 줄, b 수치, im 맵툴 그림 주소, pk 고르는 것, pi 고른 번호, on}], kl 분류의 차례와 색 [{n, c}], bag 가방 것의 파워 · 보정}
     파워 · 패시브 단추 번호는 mt.js newPack 이 붙인다 */
  /* 12-22 망령 「가방은 제작기에 추가해 둔 것으로 연동」: 맵툴 토큰의 가방에는 시트 가방(eq.armaBag)에 더해, 이 세팅의 아르마 DB 에서 팀(캠페인)별 설정(js/arma_pack.js — 기본은 전체)이 고른 것을 싣는다
     — 제작기에 아르마를 추가하고 토큰을 다시 뽑으면(또는 「시트 불러오기」) 맵툴 아르마 창에서 바로 끼울 수 있다. 시트 가방 것이 앞에 온다 */
  function armaMtBag(ch) {
    var worn = (ch.eq || {}).arma || [],
      bag = armaBag(ch),
      have = bag.map(function (e) {
        return e.id;
      });
    return bag.concat(
      D4EArmaPack.filter(ch.team, armaFree()).filter(function (e) {
        return worn.indexOf(e.id) < 0 && have.indexOf(e.id) < 0;
      })
    );
  }
  function armaMtOf(ch) {
    var worn = armaWorn(ch),
      bag = armaMtBag(ch);
    if (!worn.length && !bag.length) return undefined;
    var list = worn
      .map(function (e) {
        return armaMtItem(ch, e, 1);
      })
      .concat(
        bag.map(function (e) {
          return armaMtItem(ch, e, 0);
        })
      );
    return {
      max: D4EArma.slotsFor(ch.level) + armaAdd(ch),
      x: armaMtSum(ch, list),
      list: list,
      kl: D4EArmaKind.list().map(function (x) {
        return { n: x.n, c: x.c };
      }),
      bag: armaBagRun(ch, bag)
    };
  }
  function armaMtItem(ch, e, on) {
    var o = {
      id: e.id,
      n: e.n,
      p: D4EArma.partOf(e),
      c: D4EArma.kindOf(e),
      s: D4EArma.costOf(e),
      add: D4EArma.addOf(e),
      ban: D4EArma.listOf(e, '착용 불가 부위'),
      two: D4EArma.listOf(e, '부위 2개'),
      lv: +((e.sp || {})['Level'] || 0),
      t: armaShort(ch, e),
      b: D4EArma.bonusesOf(e.r),
      on: on
    };
    if (E.speedFloor(e) != null) o.mn = E.speedFloor(e);
    if (D4EArma.mtImgOf(e)) o.im = D4EArma.mtImgOf(e);
    if (e.pick && e.pick.length) {
      o.pk = e.pick.map(function (x) {
        return { n: x.n, b: D4EArma.bonusesOf(x.r) };
      });
      o.pi = Math.min(+(((ch.eq || {}).armaPick || {})[e.id] || 0), e.pick.length - 1);
    }
    return o;
  }
  /* 토큰 수치에 이미 들어간 아르마 몫. 「최소 5」에 걸린 이동력 벌점은 실제로 깎인 만큼만(엔진이 셈한 줄에서) */
  function armaMtSum(ch, list) {
    var on = list.filter(function (it) {
        return it.on;
      }),
      sum = D4EArma.totalsOf(on.map(armaMtBonus));
    if (
      on.some(function (it) {
        return it.mn != null;
      })
    )
      sum.Mov = (E.build(db, ch).breakdown['speed'] || []).reduce(function (a, r) {
        var mine = on.some(function (it) {
          return it.id === r.src;
        });
        return mine && !r.off ? a + r.v : a;
      }, 0);
    return sum;
  }
  function armaMtBonus(it) {
    return it.b.concat(it.pk ? it.pk[it.pi].b : []);
  }
  /* 가방의 아르마도 파워 · 패시브 · 상시 보정을 토큰에 실어 둔다(꺼 둔 채로): 가방 것까지 낀 셈으로 한 번 더 세어 그 아르마 몫만 가져온다 */
  function armaBagRun(ch, bag) {
    if (!bag.length) return { powers: [], pm: [], tr: [] };
    var ids = bag.map(function (e) {
        return e.id;
      }),
      eq = Object.assign({}, ch.eq, { arma: ((ch.eq || {}).arma || []).concat(ids) }),
      ch2 = Object.assign({}, ch, { eq: eq, equip: equipIds(eq) }),
      d = mtData(ch2, E.build(db, ch2), { r: E.build(db, ch), ch: ch }),
      mine = function (x) {
        return ids.indexOf(x.ar) >= 0;
      };
    return {
      powers: d.powers.filter(mine).map(function (p) {
        return Object.assign(p, { off: 1 });
      }),
      pm: JSON.parse(d.props.pm4e).filter(mine),
      tr: JSON.parse(d.props.tr4e).filter(mine)
    };
  }
  /* 세션 노트가 자기 화면에 그리는 아르마 칸 — 낀 것 · 가방 · 낄 수 있는 것(못 끼면 까닭), 슬롯 */
  function armaModel(ch, gm) {
    var worn = armaWorn(ch),
      bag = armaBag(ch),
      card = function (e) {
        var o = { id: e.id, n: e.n, p: D4EArma.partOf(e), c: D4EArma.kindOf(e), pw: D4EArma.hasPower(e), t: armaShort(ch, e), line: D4EArma.line(e) };
        if (e.img && !/^data:/.test(e.img)) o.i = e.img;
        return o;
      },
      withWhy = function (e) {
        var st = armaStateOf(ch, e);
        return Object.assign(card(e), { why: st.why }, st.swap ? { swap: { id: st.swap.id, n: st.swap.n } } : {});
      };
    return {
      used: D4EArma.usedOf(worn),
      max: armaMax(ch),
      note: armaMaxNote(ch),
      kinds: D4EArma.kindsOf(armaAll()).map(function (k) {
        return { n: k, c: D4EArma.kindColor(k) };
      }),
      bad: D4EArma.problems(worn, ch.level, armaAdd(ch)),
      worn: worn.map(function (e) {
        var o = card(e),
          c = armaChosen(ch, e);
        if (e.pick && e.pick.length) {
          o.picks = e.pick.map(function (x) {
            return x.n;
          });
          o.pi = e.pick.indexOf(c);
        }
        return o;
      }),
      bag: bag.map(withWhy),
      shelf: armaFree(gm)
        .filter(function (e) {
          return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
        })
        .map(withWhy)
    };
  }
  /* ── 조각 11_equip.js — 장비 ── */
  /* ---------- 장비 ---------- */
  var mit = function (e) {
      return (e.sp && e.sp['Magic Item Type']) || '';
    },
    slotOf = function (e) {
      return lc(e.sp && e.sp['Item Slot']);
    };
  var IMPL = /^(Holy Symbol|Staff|Rod|Orb|Wand|Totem|Ki Focus|Tome|Implement)$/i;
  /* 01-02 망령 「holy symbol (+0, 도구에 있음) 은 안 껴지더라고 · 들고 있어도 애가 내가 이걸 장착했다라고 인식을 안 해서 명중을 안 잡아주더라고」:
   * 도구 갈래를 읽는 곳은 여기 하나 — 상급 도구는 Group, 마법 도구는 Magic Item Type, 일반 도구(Gear 「Holy Symbol」 · 「Orb Implement」)는 이름으로 */
  function implGroup(e) {
    if (!e) return '';
    if (e.t === 'Superior Implement') return (e.sp || {})['Group'] || e.n;
    var g = e.t === 'Gear' ? e.n.replace(/ Implement$/i, '') : e.t === 'Magic Item' ? mit(e) : '';
    return IMPL.test(g) ? g : '';
  }
  /* 낀 도구의 바탕. 도구 칸이 비었으면 「그 밖의 물품」에 든 일반 도구를 든 것으로 본다 */
  function implBase(q) {
    var held = (q.other || [])
      .map(function (id) {
        return db.byId[id];
      })
      .filter(function (e) {
        return e && e.t === 'Gear' && implGroup(e);
      })[0];
    return db.byId[q.impl] || db.byId[q.implM] || held || null;
  }
  var EQ_SLOTS = [
    [
      'body',
      '갑옷',
      function (e) {
        return e.t === 'Armor' && lc(e.sp && e.sp['Armor Type']) !== 'shield';
      }
    ],
    [
      'bodyM',
      '갑옷 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Armor';
      }
    ],
    [
      'main',
      '주 무기',
      function (e) {
        return e.t === 'Weapon';
      }
    ],
    [
      'mainM',
      '주 무기 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Weapon';
      }
    ],
    [
      'offM',
      '보조 손 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Weapon';
      }
    ],
    [
      'off',
      '방패 · 보조 손',
      function (e) {
        return (
          (e.t === 'Armor' && lc(e.sp && e.sp['Armor Type']) === 'shield') || e.t === 'Weapon' || (e.t === 'Magic Item' && slotOf(e) === 'off-hand')
        );
      }
    ],
    [
      'impl',
      '도구',
      function (e) {
        return !!implGroup(e);
      }
    ],
    [
      'implM',
      '도구 마법',
      function (e) {
        return e.t === 'Magic Item' && IMPL.test(mit(e));
      }
    ],
    [
      'head',
      '머리',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'head';
      }
    ],
    [
      'neck',
      '목',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'neck';
      }
    ],
    [
      'arms',
      '팔',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'arms';
      }
    ],
    [
      'hands',
      '손',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'hands';
      }
    ],
    [
      'waist',
      '허리',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'waist';
      }
    ],
    [
      'feet',
      '발',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'feet';
      }
    ],
    [
      'ring1',
      '반지 1',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'ring';
      }
    ],
    [
      'ring2',
      '반지 2',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'ring';
      }
    ],
    [
      'tattoo',
      '문신',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'tattoo';
      }
    ]
  ];
  /* 마법 무기 · 갑옷이 지금 찬 바탕 무기 · 갑옷에 맞는지 (데이터의 Weapon / Armor 칸: "Any melee", "Heavy Blade, Light Blade", "Chain, Scale, Plate" …) */
  var MAGIC_BASE = { mainM: 'main', offM: 'off', bodyM: 'body', implM: 'impl' };
  function fitsBase(e, key) {
    var bk = MAGIC_BASE[key],
      base = bk && db.byId[(cur.eq || {})[bk]];
    if (!base) return true;
    var sp = e.sp || {},
      bs = base.sp || {};
    if (key === 'bodyM') {
      var a = lc(sp['Armor'] || 'any'),
        k = (/(cloth|leather|hide|chain|scale|plate)/.exec(lc(base.n)) || [])[1];
      return /any/.test(a) || !k || a.indexOf(k) >= 0;
    }
    if (key === 'implM') {
      var grp = lc(implGroup(base));
      return !grp || lc(mit(e)) === grp;
    }
    if (base.t !== 'Weapon') return true;
    var w = lc(sp['Weapon'] || 'any'),
      cat = lc(bs['Weapon Category'] || ''),
      ranged = /ranged/.test(cat),
      thrown = /thrown/.test(lc(bs['Properties']));
    if (w === 'any' || /^any\b(?! (melee|ranged|thrown))/.test(w)) return true;
    if (/any melee/.test(w) && !ranged) return true;
    if (/any ranged/.test(w) && ranged) return true;
    if (/any thrown/.test(w) && thrown) return true;
    if (w.indexOf(lc(base.n)) >= 0) return true;
    return lc(bs['Group'])
      .split(',')
      .some(function (g) {
        g = g.trim();
        return g && w.indexOf(g) >= 0;
      });
  }
  function slotTest(key, sl) {
    var f = sl[2];
    return MAGIC_BASE[key]
      ? function (e) {
          return f(e) && fitsBase(e, key);
        }
      : f;
  }
  function slotTitle(key, sl) {
    var bk = MAGIC_BASE[key],
      b = bk && db.byId[(cur.eq || {})[bk]];
    return (
      sl[1] +
      ' 고르기' +
      (b
        ? ' — ' + b.n + '에 맞는 것만'
        : MAGIC_BASE[key]
          ? ' — 먼저 ' + (key === 'bodyM' ? '갑옷' : key === 'implM' ? '도구' : '무기') + '부터 차면 거기에 맞는 것만 보여요'
          : '')
    );
  }
  function eqLine(e) {
    if (D4EArma.is(e)) return D4EArma.line(e);
    var sp = e.sp || {},
      a = [];
    if (e.t === 'Weapon') {
      a.push(sp['Damage'] || '');
      if (sp['Proficiency Bonus']) a.push('숙련 +' + sp['Proficiency Bonus']);
      a.push(sp['Group'] || '');
      if (sp['Range']) a.push('사거리 ' + sp['Range']);
      if (sp['Properties']) a.push(sp['Properties']);
    } else if (e.t === 'Armor') {
      a.push((sp['Armor Type'] || '') + ' ' + (sp['Armor Category'] || ''));
      if (sp['Armor Bonus']) a.push('방어 +' + sp['Armor Bonus']);
      if (sp['Check'] && sp['Check'] !== '-') a.push('판정 ' + sp['Check']);
      if (sp['Speed'] && sp['Speed'] !== '-') a.push('이동 ' + sp['Speed']);
    } else {
      if (sp['Level']) a.push(sp['Level'] + '레벨');
      if (e.t === 'Gear' && implGroup(e)) a.push('일반 도구 · +0');
      a.push(sp['Enhancement'] || mit(e) || '');
    }
    return a.filter(Boolean).join(' · ');
  }
  /* 시트의 장비 칸: 자리별 카드. 갑옷 · 무기는 본체와 마법을 한 장에 묶는다 */
  var GEAR_KIND = {
    body: ['armor', '갑옷'],
    main: ['weapon', '주 무기'],
    off: ['shield', '방패 · 보조 손'],
    impl: ['impl', '도구'],
    head: ['slot', '머리'],
    neck: ['slot', '목'],
    arms: ['slot', '팔'],
    hands: ['slot', '손'],
    waist: ['slot', '허리'],
    feet: ['slot', '발'],
    ring1: ['slot', '반지'],
    ring2: ['slot', '반지'],
    tattoo: ['slot', '문신']
  };
  function gearHtml(ch, r) {
    var q = ch.eq || {},
      used = {},
      tiles = [],
      T = ch.tr || {},
      name = function (e) {
        return (T[e.id] && T[e.id].n) || e.n;
      };
    var chips = function (e) {
      var sp = e.sp || {},
        a = [];
      if (e.t === 'Weapon') {
        if (sp['Damage']) a.push(['피해', sp['Damage']]);
        if (sp['Proficiency Bonus']) a.push(['숙련', '+' + sp['Proficiency Bonus']]);
        if (sp['Range']) a.push(['사거리', sp['Range']]);
        if (sp['Group']) a.push(['', gsub(sp['Group'])]);
        if (sp['Properties']) a.push(['', gsub(sp['Properties'])]);
      } else if (e.t === 'Armor') {
        if (sp['Armor Bonus']) a.push(['방어', '+' + sp['Armor Bonus']]);
        else if (sp['Shield Bonus']) a.push(['방어', '+' + sp['Shield Bonus']]);
        if (sp['Check'] && sp['Check'] !== '0' && sp['Check'] !== '-') a.push(['판정', sp['Check']]);
        if (sp['Speed'] && sp['Speed'] !== '0' && sp['Speed'] !== '-') a.push(['이동', sp['Speed']]);
      } else {
        if (sp['Enhancement']) a.push(['', glossAuto ? gsub(sp['Enhancement']) : sp['Enhancement']]);
        if (sp['Critical']) a.push(['치명타', sp['Critical']]);
      }
      return a;
    };
    var skey = '',
      tile = function (kind, slot, base, magic, crit) {
        var top = magic || base,
          lv = magic && magic.sp && magic.sp['Level'],
          plus = magic ? plusN(magic) : 0,
          cs = (base ? chips(base) : []).concat(magic && magic !== base ? chips(magic) : []);
        if (!cs.length && base && !magic) {
          var l = eqLine(base);
          if (l) cs.push(['', l]);
        }
        tiles.push(
          '<div class="gtile ' +
            kind +
            (magic ? ' magic' : '') +
            '"' +
            (ch === cur && skey ? ' data-gkey="' + skey + '"' : '') +
            '><div class="gt-h"><span class="gt-slot">' +
            slot +
            '</span>' +
            (lv ? '<span class="gt-lv">' + esc(lv) + '레벨</span>' : '') +
            '</div>' +
            '<div class="gt-n" data-el="' +
            esc(top.id) +
            '">' +
            (plus ? '<i class="gt-plus">+' + plus + '</i>' : '') +
            '<b>' +
            esc(name(top)) +
            '</b></div>' +
            (magic && base && magic !== base ? '<div class="gt-base" data-el="' + esc(base.id) + '">' + esc(name(base)) + '</div>' : '') +
            '<div class="gt-c">' +
            cs
              .map(function (c) {
                return '<span>' + (c[0] ? '<small>' + c[0] + '</small> ' : '') + esc(c[1]) + '</span>';
              })
              .join('') +
            (crit || '') +
            '</div></div>'
        );
      };
    /* 무기 · 갑옷 · 목이 중심 자리: 한 줄씩 먼저, 그 아래에 나머지와 소지금 */
    var st = D4EHouse.setOf(ch.set || '') || {},
      min = +st.minEnh || 0,
      E_ = function (k) {
        return db.byId[q[k]];
      },
      take = function (kind, slot, bk, mk) {
        var b = E_(bk),
          m = mk && E_(mk);
        skey = bk + (mk ? ',' + mk : '');
        if (!b && !m) return -1;
        if (b) used[b.id] = 1;
        if (m) used[m.id] = 1;
        if (b && b.t === 'Magic Item' && !m) {
          m = b;
          b = null;
        }
        tile(kind, slot, b, m, ch === cur && (kind === 'weapon' || bk === 'impl') ? critField(ch, bk, m, inherentPlus(r)) : '');
        return m ? plusN(m) : -1;
      }; /* -1 = 마법 물품 없음(최소 강화 규칙은 마법 물품을 살 때만 해당) */
    var row = function (label, kind, fill) {
      var n0 = tiles.length,
        plus = fill(),
        mine = tiles.splice(n0),
        has = mine.length > 0,
        magic = plus >= 0,
        ok = !min || plus >= min;
      return (
        '<div class="gmain ' +
        kind +
        (has ? '' : ' empty') +
        '"' +
        (ch === cur ? ' data-gslot="' + label + '" title="눌러서 고르기 · 바꾸기"' : '') +
        '><div class="gm-l"><b>' +
        label +
        '</b>' +
        (has && plus > 0 ? '<i>+' + plus + '</i>' : '') +
        '</div><div class="gm-c">' +
        (has ? mine.join('') : '<span class="gm-none">비어 있음</span>') +
        '</div>' +
        (min && magic ? '<div class="gm-s ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓ +' + min + ' 이상' : '+' + min + ' 이상 필요') + '</div>' : '') +
        '</div>'
      );
    };
    var mains =
      row('무기', 'weapon', function () {
        var a = take('weapon', '주 무기', 'main', 'mainM'),
          b = take('impl', '도구', 'impl', 'implM');
        return Math.max(a, b);
      }) +
      row('갑옷', 'armor', function () {
        return take('armor', '갑옷', 'body', 'bodyM');
      }) +
      row('목', 'slot', function () {
        return take('slot', '목', 'neck');
      });
    [['off', 'offM'], ['head'], ['arms'], ['hands'], ['waist'], ['feet'], ['ring1'], ['ring2'], ['tattoo']].forEach(function (pr) {
      var k = GEAR_KIND[pr[0]],
        e = E_(pr[0]);
      if (pr[0] === 'off' && e && e.t === 'Weapon') k = ['weapon', '보조 손'];
      take(k[0], k[1], pr[0], pr[1]);
    });
    skey = 'other';
    (r.worn || []).forEach(function (e) {
      if (!used[e.id] && !D4EArma.is(e)) tile('etc', '소지품', e.t === 'Magic Item' ? null : e, e.t === 'Magic Item' ? e : null);
    });
    var gold = '';
    if (st.gold) {
      var spent = 0;
      (r.worn || []).forEach(function (e) {
        if (e.t === 'Magic Item') spent += +((e.sp || {})['Gold'] || 0);
      });
      gold =
        '<div class="ggold' +
        (spent > st.gold ? ' bad' : '') +
        '"><span><small>소지금</small><b>' +
        (st.gold - spent).toLocaleString() +
        '</b> gp</span><span class="gg-bar"><i style="width:' +
        Math.min(100, Math.round((spent / st.gold) * 100)) +
        '%"></i></span><span class="hint">' +
        Number(st.gold).toLocaleString() +
        ' 중 ' +
        spent.toLocaleString() +
        ' 사용</span></div>';
    }
    var addBar =
      ch === cur
        ? '<div class="gadd"><button class="mini ghost" data-gadd="off,offM">방패 · 보조 손</button><button class="mini ghost" data-gadd="head">머리</button><button class="mini ghost" data-gadd="arms">팔</button><button class="mini ghost" data-gadd="hands">손</button><button class="mini ghost" data-gadd="waist">허리</button><button class="mini ghost" data-gadd="feet">발</button><button class="mini ghost" data-gadd="ring1">반지 1</button><button class="mini ghost" data-gadd="ring2">반지 2</button><button class="mini ghost" data-gadd="tattoo">문신</button><button class="mini" data-gadd="other">+ 그 밖의 물품</button></div>'
        : '';
    return (
      '<div class="gmains">' +
      mains +
      armaGearHtml(ch) +
      '</div>' +
      (tiles.length ? '<div class="gtiles">' + tiles.join('') + '</div>' : '') +
      addBar +
      gold
    );
  }
  /* 시트의 장비 칸에서 바로 고르기: keys = 'body,bodyM' 처럼 그 줄에 딸린 자리들 */
  function gearPick(keys) {
    var q = (cur.eq = cur.eq || {}),
      byKey = {};
    EQ_SLOTS.forEach(function (sl) {
      byKey[sl[0]] = sl;
    });
    if (keys === 'arma') {
      armaManage();
      return;
    }
    if (keys === 'other') {
      openSearch(
        '그 밖의 물품 더하기',
        function (x) {
          return [
            {
              label: '더하기',
              fn: function () {
                (q.other = q.other || []).push(x.id);
                syncEquip();
                rebuild();
              }
            }
          ];
        },
        eqList(isOtherItem)
      );
      return;
    }
    var ks = keys.split(',');
    if (ks.length === 1 && !q[ks[0]]) {
      openSlot(ks[0]);
      return;
    }
    /* 자리가 여럿이거나 이미 찬 자리: 무엇을 할지 먼저 묻는다 */
    var box = $('gpick');
    if (!box) {
      box = document.createElement('div');
      box.id = 'gpick';
      box.className = 'mtbox';
      document.body.appendChild(box);
    }
    box.innerHTML =
      '<div class="mtin" style="max-width:420px"><button class="mtx" data-g="x">×</button><h3>장비 고르기</h3><div class="gpl">' +
      ks
        .map(function (k) {
          var e = db.byId[q[k]];
          return (
            '<div><small>' +
            byKey[k][1] +
            '</small><b>' +
            (e ? esc(e.n) : '<span class="hint">비어 있음</span>') +
            '</b><span><button class="mini" data-g="p:' +
            k +
            '">' +
            (e ? '바꾸기' : '고르기') +
            '</button>' +
            (e ? '<button class="mini ghost" data-g="d:' + k + '">빼기</button>' : '') +
            '</span></div>'
          );
        })
        .join('') +
      '</div></div>';
    box.style.display = 'flex';
    box.onclick = function (ev) {
      var g = ev.target.getAttribute && ev.target.getAttribute('data-g');
      if (ev.target === box || g === 'x') {
        box.style.display = 'none';
        return;
      }
      if (!g) return;
      box.style.display = 'none';
      if (g.charAt(0) === 'p') openSlot(g.slice(2));
      else {
        delete q[g.slice(2)];
        syncEquip();
        rebuild();
      }
    };
  }
  var GROW = { '무기': 'main,mainM,impl', '갑옷': 'body,bodyM', '목': 'neck', '아르마': 'arma' };
  function syncEquip() {
    cur.equip = equipIds(cur.eq || {});
  }
  /* 장비 칸(eq) → 찬 것 id 목록. 맵툴 내보내기가 가방의 아르마까지 낀 셈으로 한 번 더 셀 때도 쓴다 */
  function equipIds(q) {
    var ids = [];
    EQ_SLOTS.forEach(function (sl) {
      if (q[sl[0]]) ids.push(q[sl[0]]);
    });
    (q.other || []).concat(q.arma || []).forEach(function (id) {
      ids.push(id);
    });
    return ids;
  }
  var FIGURE =
    '<svg viewBox="0 0 120 260" class="fig" aria-hidden="true"><g fill="currentColor" opacity=".16"><circle cx="60" cy="26" r="18"/><rect x="52" y="42" width="16" height="12" rx="4"/>' +
    '<path d="M30 56h60a10 10 0 0 1 10 10v8H20v-8a10 10 0 0 1 10-10z"/><rect x="34" y="70" width="52" height="66" rx="8"/><rect x="14" y="68" width="16" height="78" rx="8"/><rect x="90" y="68" width="16" height="78" rx="8"/>' +
    '<circle cx="22" cy="154" r="9"/><circle cx="98" cy="154" r="9"/><rect x="36" y="132" width="48" height="16" rx="6"/><rect x="36" y="146" width="21" height="92" rx="9"/><rect x="63" y="146" width="21" height="92" rx="9"/>' +
    '<rect x="30" y="236" width="28" height="14" rx="6"/><rect x="62" y="236" width="28" height="14" rx="6"/></g></svg>';
  var EQ_SIDE = {
    L: ['head', 'neck', 'body', 'bodyM', 'arms', 'hands', 'waist', 'feet'],
    R: ['main', 'mainM', 'off', 'offM', 'impl', 'implM', 'ring1', 'ring2', 'tattoo']
  };
  function renderEquip() {
    var box = $('equip');
    if (!box) return;
    box.innerHTML = '';
    var q = (cur.eq = cur.eq || {});
    if (setNow.gold) {
      var spent = 0,
        low = [];
      (cur.equip || []).forEach(function (id) {
        var e = db.byId[id];
        if (e && e.t === 'Magic Item') spent += +((e.sp || {})['Gold'] || 0);
      });
      [
        ['bodyM', '갑옷'],
        ['mainM', '주 무기'],
        ['neck', '목']
      ].forEach(function (k) {
        var e = db.byId[q[k[0]]],
          m = e && /\+(\d+)\s*$/.exec(e.n);
        if (e && setNow.minEnh && m && +m[1] < setNow.minEnh) low.push(k[1]);
      });
      var g = document.createElement('div');
      g.className = 'gold' + (spent > setNow.gold ? ' bad' : '');
      g.innerHTML =
        '골드 ' +
        Number(setNow.gold).toLocaleString() +
        ' 중 <b>' +
        spent.toLocaleString() +
        '</b> 사용 · ' +
        (setNow.gold - spent).toLocaleString() +
        ' 남음 <span class="hint">마법 물품만 셈 · 비마법 장비는 무료</span>' +
        (low.length ? '<br><span class="hint bad">' + low.join(' · ') + ': +' + setNow.minEnh + ' 이상이어야 해요</span>' : '');
      box.appendChild(g);
    }
    var doll = document.createElement('div');
    doll.className = 'doll';
    var colL = document.createElement('div'),
      mid = document.createElement('div'),
      colR = document.createElement('div');
    colL.className = 'dcol';
    colR.className = 'dcol';
    mid.className = 'dmid';
    mid.innerHTML = FIGURE;
    var byKey = {};
    EQ_SLOTS.forEach(function (sl) {
      byKey[sl[0]] = sl;
    });
    function slot(key) {
      var sl = byKey[key],
        e = db.byId[q[key]],
        d = document.createElement('div');
      d.className = 'slot' + (e ? ' has' : '');
      d.setAttribute('data-slot', key);
      d.innerHTML =
        '<small>' + sl[1] + '</small>' + (e ? '<b>' + esc(e.n) + '</b><i>' + esc(eqLine(e)) + '</i><u title="빼기">×</u>' : '<em>비어 있음</em>');
      d.onclick = function (ev) {
        if (ev.target.tagName === 'U') {
          delete q[key];
          syncEquip();
          rebuild();
          return;
        }
        openSlot(key);
      };
      return d;
    }
    EQ_SIDE.L.forEach(function (k) {
      colL.appendChild(slot(k));
    });
    EQ_SIDE.R.forEach(function (k) {
      colR.appendChild(slot(k));
    });
    var o = document.createElement('div');
    o.className = 'slot other' + ((q.other || []).length ? ' has' : '');
    o.innerHTML = '<small>그 밖의 물품</small>' + ((q.other || []).length ? '' : '<em>신비한 물건 · 소모품 · 일반 장비</em>');
    (q.other || []).forEach(function (id) {
      var e = db.byId[id];
      if (!e) return;
      var c = document.createElement('span');
      c.className = 'chip';
      c.innerHTML = esc(e.n) + '<b title="빼기">×</b>';
      c.onclick = function (ev) {
        ev.stopPropagation();
        if (ev.target.tagName === 'B') {
          q.other = q.other.filter(function (x) {
            return x !== id;
          });
          syncEquip();
          rebuild();
        } else openDetail(e);
      };
      o.appendChild(c);
    });
    o.onclick = function () {
      openSearch(
        '그 밖의 물품 더하기',
        function (x) {
          return [
            {
              label: '더하기',
              fn: function () {
                (q.other = q.other || []).push(x.id);
                syncEquip();
                rebuild();
              }
            }
          ];
        },
        eqList(isOtherItem)
      );
    };
    colR.appendChild(o);
    doll.appendChild(colL);
    doll.appendChild(mid);
    doll.appendChild(colR);
    box.appendChild(doll);
    if (armaShown(cur)) box.appendChild(armaPanel());
  }
  /* 「그 밖의 물품」에 고를 것: 일반 장비 · 자리 없는 마법 물품(아르마는 따로 낀다) */
  function isOtherItem(e) {
    return e.t === 'Gear' || (e.t === 'Magic Item' && !slotOf(e) && !/^(Armor|Weapon|Arma)$/.test(mit(e)) && !IMPL.test(mit(e)));
  }
  function eqList(pred) {
    var out = [];
    ['Armor', 'Weapon', 'Gear', 'Superior Implement', 'Magic Item'].forEach(function (t) {
      (db.byType[t] || []).forEach(function (e) {
        if (pred(e) && !banned(e)) out.push(e);
      });
    });
    out.sort(function (a, b) {
      var la = +((a.sp || {})['Level'] || 0),
        lb = +((b.sp || {})['Level'] || 0);
      var ga = +((a.sp || {})['Gold'] || 0),
        gb = +((b.sp || {})['Gold'] || 0);
      return la - lb || ga - gb || (a.n < b.n ? -1 : 1);
    });
    return out;
  }

  /* ── 조각 12_picker.js — 고르기 창 ── */
  /* ---------- 고르기 창 ---------- */
  /* 클래스 · 종족 · 패러곤 경로 등: 수치와 주는 것(특성 · 파워)을 먼저, 설정 글은 접어서 뒤에. */
  var MECH = {
    'Class': [
      'Role',
      'Power Source',
      'Key Abilities',
      'Hit Points at 1st Level',
      'Hit Points per Level Gained',
      'Healing Surges',
      'Bonus to Defense',
      'Armor Proficiencies',
      'Weapon Proficiencies',
      'Implements',
      'Trained Skills',
      'Class Skills',
      'Build Options'
    ],
    'Race': ['Ability Scores', 'Size', 'Speed', 'Vision', 'Languages', 'Skill Bonuses']
  };
  MECH['Hybrid Class'] = MECH['Class'];
  var MECH_KO = {
    'Role': '역할',
    'Power Source': '파워 원천',
    'Key Abilities': '주요 능력치',
    'Hit Points at 1st Level': '1레벨 HP',
    'Hit Points per Level Gained': '레벨당 HP',
    'Healing Surges': '원기 횟수',
    'Bonus to Defense': '방어 보너스',
    'Armor Proficiencies': '갑옷 숙련',
    'Weapon Proficiencies': '무기 숙련',
    'Implements': '도구',
    'Trained Skills': '숙련 기술',
    'Class Skills': '클래스 기술',
    'Build Options': '빌드',
    'Ability Scores': '능력치',
    'Size': '크기',
    'Speed': '이동',
    'Vision': '시야',
    'Languages': '언어',
    'Skill Bonuses': '기술 보너스'
  };
  var RICH_TYPES = /^(Class|Hybrid Class|Race|Paragon Path|Epic Destiny|Theme|Build)$/;
  function gives(e) {
    var out = [],
      seen = {};
    var push = function (el, lv) {
      if (!el || seen[el.id]) return;
      seen[el.id] = 1;
      out.push({ el: el, lv: lv || 0 });
    };
    (function walk(x, depth, lv0) {
      (x.r || []).forEach(function (rule) {
        var a = rule[1];
        if (rule[0] !== 'grant') return;
        var t = db.get(a.name, a.type),
          lv = +a.level || lv0 || 0;
        if (!t) return;
        if (/^(Grants|Internal|Trait Package)$/.test(t.t)) {
          if (depth < 3) walk(t, depth + 1, lv);
        } else if (/^(Power|Class Feature|Racial Trait|Feat)$/.test(t.t)) {
          push(t, lv);
          if (depth < 3 && t.t !== 'Power') walk(t, depth + 1, lv);
        }
      });
    })(e, 0, 0);
    ['Class Features', 'Powers', '_DisplayPowers', 'Racial Traits', '_PARSED_SUB_FEATURES', '_PARSED_CLASS_FEATURE'].forEach(function (k) {
      String((e.sp || {})[k] || '')
        .split(',')
        .forEach(function (tok) {
          tok = tok.trim();
          if (!tok) return;
          var t = db.byId[tok] || (/^ID_/.test(tok) ? null : db.get(tok, 'Class Feature') || db.get(tok, 'Racial Trait') || db.get(tok, 'Power'));
          if (t && t.sp && t.sp['Level']) push(t, +t.sp['Level'] || 0);
          else push(t, 0);
        });
    });
    out.sort(function (a, b) {
      return a.lv - b.lv;
    });
    return out;
  }
  /* 클래스 · 종족의 수치 칸: [{k, label, html}]. 고르기 창의 비교표도 이것을 읽는다 */
  function mechCells(e) {
    var sp = e.sp || {};
    return (MECH[e.t] || [])
      .filter(function (k) {
        return sp[k];
      })
      .map(function (k) {
        var v = (tview(e) && TR(e) && (TR(e).f || {})[k]) || sp[k];
        if (k === 'Role' || k === 'Power Source') v = v.split('.')[0];
        return { k: k, label: MECH_KO[k], html: esc(v) };
      });
  }
  function richDetail(e) {
    var sp = e.sp || {},
      used = {},
      h =
        '<div class="rd"><h3>' +
        tname(e, nm(e)) +
        ' <span class="hint">' +
        esc(typeKo(e.t)) +
        (e.src ? ' · ' + esc(e.src.join(', ')) : '') +
        '</span></h3>';
    if (sp['Short Description']) {
      h += '<p><b>' + tx(e, 'Short Description', sp['Short Description']) + '</b></p>';
      used['Short Description'] = 1;
    }
    var trfl = tview(e) && TR(e) && TR(e).fl;
    if (trfl) h += '<p class="fl"><span class="mine">' + esc(trfl) + '</span></p>';
    if (e.pre || e.pp) h += '<p><b>선행 조건</b> ' + esc(e.pp || e.pre) + '</p>';
    var mech = mechCells(e);
    if (mech.length)
      h +=
        '<div class="mech">' +
        mech
          .map(function (c) {
            used[c.k] = 1;
            var look = cellLook(c.label);
            return '<div class="tn-' + look[2] + '"><small>' + lookIcon(look[1]) + c.label + '</small><span>' + c.html + '</span></div>';
          })
          .join('') +
        '</div>';
    var g = gives(e),
      feats = g.filter(function (x) {
        return x.el.t !== 'Power';
      }),
      pws = g.filter(function (x) {
        return x.el.t === 'Power' && x.el.sp && x.el.sp['Power Usage'];
      });
    if (feats.length) {
      h += '<h4>특성</h4>';
      feats.forEach(function (x) {
        var t = x.el;
        var tt = TR(t),
          tvw = tview(t);
        h +=
          '<details class="ft" data-ftid="' +
          esc(t.id) +
          '"><summary>' +
          (tvw && tt && tt.n ? esc(tt.n) + ' <small class="hint">' + esc(t.n) + '</small>' : esc(t.n)) +
          (x.lv > 1 ? ' <span class="badge">' + x.lv + '레벨</span>' : '') +
          shortHint(t) +
          '</summary>' +
          (RICH_TYPES.test(t.t) ? '<p>' + rich(t.body || '') + '</p>' : cardHtml(t)) +
          '</details>';
      });
    }
    if (pws.length) {
      h +=
        '<h4>주는 파워</h4><div class="pcards one">' +
        pws
          .map(function (x) {
            return powerCard(x.el, false);
          })
          .join('') +
        '</div>';
    }
    if (e.t === 'Class' || e.t === 'Hybrid Class') {
      var mine = (db.byType['Power'] || []).filter(function (p) {
        return (p.cat || []).indexOf(e.id) >= 0 && p.sp && p.sp['Power Usage'] && (p.cat || []).indexOf('1') >= 0;
      });
      [
        ['at', '1레벨 무제한 파워'],
        ['enc', '1레벨 조우 파워'],
        ['day', '1레벨 일일 파워']
      ].forEach(function (u) {
        var list = mine
          .filter(function (p) {
            return usageClass(p) === u[0];
          })
          .sort(function (a, b) {
            return a.n < b.n ? -1 : 1;
          });
        if (list.length)
          h +=
            '<details class="ft pg ' +
            u[0] +
            '"><summary>' +
            u[1] +
            ' <span class="hint">' +
            list.length +
            '개 · 눌러서 보기</span></summary><div class="pcards one">' +
            list
              .map(function (p) {
                return powerCard(p, false);
              })
              .join('') +
            '</div></details>';
      });
    }
    var sels = (e.r || []).filter(function (r) {
      return r[0] === 'select';
    });
    if (sels.length)
      h +=
        '<p class="hint">고르는 것: ' +
        sels
          .map(function (r) {
            return esc(typeKo(r[1].type) + ' ' + (r[1].number || 1) + '개');
          })
          .join(' · ') +
        '</p>';
    var lore = e.fl ? '<p class="fl">' + esc(e.fl) + '</p>' : '';
    Object.keys(sp).forEach(function (k) {
      if (used[k] || k.charAt(0) === '_' || /^(type|Full Text|Class Features|Powers|Power Name|Racial Traits|Trait Package)$/i.test(k)) return;
      lore += '<p><b>' + esc(rowLabel(k)) + '</b> ' + tx(e, k, sp[k]) + '</p>';
    });
    if (e.body) lore += '<p>' + tx(e, '_body', e.body) + '</p>';
    if (lore) h += '<details class="ft lore"><summary>설정 · 소개 글 <span class="hint">눌러서 보기</span></summary>' + lore + '</details>';
    return h + trBar(e) + '</div>';
  }
  var F_KO = {
    'Weight': '무게',
    'Armor Bonus': '방어 보너스',
    'Minimum Enhancement Bonus': '최소 강화',
    'Check': '판정 벌점',
    'Speed': '이동 벌점',
    'Gold': '가격',
    'Silver': '가격(은)',
    'Special': '특수',
    'Armor Type': '갑옷 분류',
    'Item Slot': '부위',
    'Armor Category': '종류',
    'Damage': '피해',
    'Proficiency Bonus': '숙련 보너스',
    'Weapon Category': '무기 분류',
    'Hands Required': '손',
    'Group': '무기군',
    'Properties': '속성',
    'Range': '사거리',
    'Level': '레벨',
    'Rarity': '희귀도',
    'Magic Item Type': '물품 종류',
    'Enhancement': '강화',
    'Critical': '치명타',
    'Property': '특성',
    'Power': '파워',
    'Requirement': '요구 조건',
    'Tier': '티어',
    'Short Description': '요약',
    'Prerequisite': '선행 조건',
    'Weapon': '무기',
    'Armor': '갑옷',
    'Size': '크기',
    'Key Ability': '주 능력치',
    'Benefit': '혜택',
    'Associated Skills': '관련 기술',
    'Associated Languages': '관련 언어',
    'Campaign': '캠페인',
    'Key Skill': '주 기술',
    'Component Cost': '재료비',
    'Market Price': '시세',
    'Time': '시간',
    'Duration': '지속',
    'Category': '분류',
    'Alignment': '성향',
    'Domains': '영역',
    'Granted Powers': '주는 파워',
    'Characteristics': '성격',
    'Physical Qualities': '신체 특징',
    'Immortality': '불멸'
  };
  var TIER_KO = { heroic: '영웅', paragon: '패러곤', epic: '에픽' },
    RAR_KO = { common: '일반', uncommon: '비범', rare: '희귀', mundane: '평범' };
  var readablePre = function (e) {
    if (e.pp) return e.pp;
    return String(e.pre || '')
      .split(/[;,]/)
      .map(function (x) {
        return x.trim();
      })
      .filter(function (x) {
        return x && !/^[~!]/.test(x) && !/unselectable|not selectable/i.test(x);
      })
      .join(', ');
  };
  var idNames = function (t) {
    return String(t).replace(/ID_[A-Z0-9_()\-]+/g, function (id) {
      return db.byId[id] ? db.byId[id].n : id;
    });
  };
  var ITEM_TYPES = /^(Armor|Weapon|Gear|Magic Item|Superior Implement|Item Set|Ritual|Ritual Scroll)$/;
  /* 재주 · 물품 카드의 칸: chip = 짧은 값(위의 네모 칸), 아니면 글 줄. 고르기 창의 비교표도 이것을 읽는다 */
  function cardCells(e) {
    var sp = e.sp || {},
      own = (tview(e) && TR(e) && TR(e).f) || {},
      out = [],
      skip = {
        'Tier': 1,
        'Rarity': 1,
        'Short Description': 1,
        'Level': ITEM_TYPES.test(e.t),
        'Magic Item Type': 1,
        'type': 1,
        'Type': 1,
        'Full Text': 1,
        'Associated Power Info': 1,
        'Associated Powers': 1,
        'Container': 1
      };
    Object.keys(sp).forEach(function (k) {
      var v = String(sp[k]).trim();
      if (!v || v === '-' || skip[k] || k.charAt(0) === '_') return;
      v = idNames(v);
      if (k === 'Gold') v = Number(v).toLocaleString() + ' gp';
      if (k === 'Weight') v = v + ' lb';
      if (k === 'Proficiency Bonus' || k === 'Armor Bonus') v = '+' + v.replace(/^\+/, '');
      var tk = /^(Gold|Weight|Proficiency Bonus|Armor Bonus)$/.test(k) ? '' : own[k];
      if (v.length <= 30 && v.indexOf('\n') < 0)
        out.push({ k: k, chip: true, label: rowLabel(k), html: tk ? '<span class="mine">' + esc(tk) + '</span>' : esc(v) });
      else out.push({ k: k, label: F_KO[k] || gloss(k) || k, html: k === '하우스룰' ? rich(v) : tx(e, k, v) });
    });
    return out;
  }
  function cardHtml(e, preState) {
    var sp = e.sp || {},
      isItem = ITEM_TYPES.test(e.t),
      isFeat = e.t === 'Feat';
    var tier = lc(sp['Tier']),
      rar = lc(sp['Rarity']) || (isItem && e.t !== 'Magic Item' ? 'mundane' : '');
    var cls = isFeat ? 'feat t-' + (tier || 'heroic') : isItem ? 'item r-' + (rar || 'common') : 'misc';
    var right = isFeat
      ? (TIER_KO[tier] || sp['Tier'] || '') + ' 재주'
      : isItem
        ? [typeKo(e.t === 'Magic Item' ? sp['Magic Item Type'] || '마법 물품' : e.t), sp['Level'] ? sp['Level'] + '레벨' : '', RAR_KO[rar] || '']
            .filter(Boolean)
            .join(' · ')
        : typeKo(e.t);
    var tv = tview(e);
    var h =
      '<div class="gc ' + cls + '"><div class="gh"><span class="pn">' + tname(e, nm(e)) + '</span><span class="pd">' + esc(right) + '</span></div>';
    if (sp['Short Description']) h += '<div class="gm">' + tx(e, 'Short Description', sp['Short Description']) + '</div>';
    var chips = '',
      rows = '';
    cardCells(e).forEach(function (c) {
      if (c.chip) chips += '<div><small>' + lookIcon(cellLook(c.label)[1]) + ' ' + esc(c.label) + '</small><span>' + c.html + '</span></div>';
      else rows += '<div class="pr' + (c.k === '하우스룰' ? ' hr' : '') + '"><b>' + esc(c.label) + '</b><span>' + c.html + '</span></div>';
    });
    var pre = readablePre(e);
    if (pre)
      rows =
        '<div class="pr pre ' +
        (preState || '') +
        '"><b>선행 조건</b><span>' +
        esc(pre) +
        (preState ? ' ' + PRE_BADGE[preState] : '') +
        '</span></div>' +
        rows;
    if (chips) h += '<div class="gs">' + chips + '</div>';
    h +=
      '<div class="pb">' +
      (e.fl ? '<p class="pfl">' + (tv && TR(e) && TR(e).fl ? esc(TR(e).fl) : esc(e.fl)) + '</p>' : '') +
      rows +
      (e.body ? '<div class="pr"><span>' + tx(e, '_body', e.body) + '</span></div>' : '') +
      (e.src ? '<p class="psrc">' + esc(e.src.join(', ')) + '</p>' : '') +
      '</div>' +
      trBar(e) +
      '</div>';
    return h;
  }
  function fields(e, preState) {
    if (RICH_TYPES.test(e.t)) return richDetail(e);
    if (!(e.t === 'Power' && e.sp && e.sp['Power Usage'])) return cardHtml(e, preState);
    if (e.t === 'Power' && e.sp && e.sp['Power Usage'])
      return '<div class="pcards one">' + powerCard(e, true) + '</div>' + (e.pre ? '<p class="hint">선행 조건: ' + esc(e.pp || e.pre) + '</p>' : '');
    var h = '<h3>' + esc(nm(e)) + ' <span class="hint">' + esc(typeKo(e.t)) + (e.src ? ' · ' + esc(e.src.join(', ')) : '') + '</span></h3>';
    if (e.fl) h += '<p class="fl">' + esc(e.fl) + '</p>';
    if (e.pre || e.pp) h += '<p><b>선행 조건</b> ' + esc(e.pp || e.pre) + '</p>';
    var sp = e.sp || {};
    Object.keys(sp).forEach(function (k) {
      if (k.charAt(0) === '_' || /^(type|Full Text)$/i.test(k)) return;
      h +=
        '<p><b>' +
        esc(k) +
        '</b> ' +
        esc(
          String(sp[k]).replace(/ID_[A-Z0-9_()\-]+/g, function (id) {
            return db.byId[id] ? db.byId[id].n : id;
          })
        ) +
        '</p>';
    });
    if (e.body) h += '<p>' + esc(e.body) + '</p>';
    return h;
  }
  function short(e) {
    var sp = e.sp || {};
    return sp['Display'] || sp['Short Description'] || (sp['Tier'] ? sp['Tier'] : '') || (e.src ? e.src[0] : '');
  }
  /* ── 조각 13_picker_compare.js — 고르기 창의 「지금 고른 것」 · 바꿀 것과 나란히 보기 ── */
  /* 01-02 망령 「고르기 할 때 이미 골라져있는게 있으면 현재 골라진거 표시해주고 교체 예정인거랑 비교하기 쉽게 해줘」:
   * 지금 것은 목록 맨 위에 붙박이로 두고, 다른 것을 누르면 나란히 보인다.
   * 01-02 망령 「내용이 더 우선되야지」: 차례는 ① 글이 다 있는 카드 두 장 ② 두 것의 다른 점 ③ 바꾼 셈으로 다시 낸 내 수치.
   * 선택 칸(openPicker)과 장비 칸(openSearch)이 같이 쓴다. */
  var CMP_STATS = ['hit points', 'healing surges', 'ac', 'fortitude defense', 'reflex defense', 'will defense', 'speed', 'initiative'];
  var CMP_MAX = { atk: 5, names: 8, text: 400 };
  /* 비교 한 줄. dir = 좋아졌는지(1) · 나빠졌는지(-1) · 숫자가 아님(0) */
  function cmpRow(label, now, next, dir) {
    return { label: label, now: now, next: next, dir: dir || 0, same: now === next };
  }
  /* 수치(HP · 방어 · 능력치 · 기술)에서 달라지는 것만. big = 전투 수치라 크게 */
  function cmpStatRows(a, b) {
    var keys = CMP_STATS.concat(
      E.ABILITIES.map(lc),
      (db.byType['Skill'] || []).map(function (sk) {
        return lc(sk.n);
      })
    );
    return keys
      .map(function (k, i) {
        var v = a.r.stats[k] || 0,
          w = b.r.stats[k] || 0,
          look = statLook(k),
          row = cmpRow(look[0], v, w, w - v);
        row.look = look;
        row.big = i < CMP_STATS.length;
        return row;
      })
      .filter(function (x) {
        return x.dir;
      });
  }
  function cmpPowers(c) {
    return ownedOf(c.r, 'Power').filter(function (p) {
      return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(c.r, p) && (c.ch.hidePw || []).indexOf(p.id) < 0;
    });
  }
  function atkMain(p, ctx) {
    var i = attackInfo(p, ctx),
      m = i && i.main;
    return m ? { text: atkWords(m) + (m.dmg ? ' · ' + m.dmg : ''), atk: m.sure ? null : m.atk, avg: avgDamage(m.dmg) } : { text: '' };
  }
  /* 「2d8+3」의 평균. 읽을 수 없는 식이면 null */
  function avgDamage(dmg) {
    var m = /^(?:(\d+)d(\d+))?([+-]?\d+)?$/.exec(String(dmg || '').replace(/\s/g, ''));
    if (!m || !m[0]) return null;
    return (m[1] ? (+m[1] * (+m[2] + 1)) / 2 : 0) + (+m[3] || 0);
  }
  function deltaChip(word, v, w) {
    var d = v == null || w == null ? 0 : w - v;
    if (!d) return v == null || w == null ? '' : '<i class="eq">' + word + ' 그대로</i>';
    return '<i class="' + (d > 0 ? 'up' : 'dn') + '">' + word + ' ' + signed(d) + '</i>';
  }
  /* 둘 다 가지고 있는 파워 가운데 명중 · 피해가 달라지는 것 */
  function cmpAttackRows(a, b, skip) {
    return cmpPowers(a)
      .filter(function (p) {
        return b.r.owned[p.id] && skip.indexOf(p.id) < 0;
      })
      .map(function (p) {
        var x = atkMain(p, a),
          y = atkMain(p, b),
          row = cmpRow(koOr(p), esc(x.text), esc(y.text));
        row.use = usageClass(p);
        row.chips = deltaChip('명중', x.atk, y.atk) + deltaChip('평균 피해', x.avg, y.avg);
        return row;
      })
      .filter(function (x) {
        return !x.same;
      });
  }
  /* 딸려 오고 가는 것: 한쪽에만 있는 재주 · 파워 · 특성의 이름 */
  function cmpOnlyIn(x, y, skip) {
    var seen = {};
    return Object.keys(x.r.owned)
      .map(function (id) {
        return x.r.owned[id];
      })
      .filter(function (e) {
        var fresh =
          /^(Power|Class Feature|Racial Trait|Feat)$/.test(e.t) &&
          !y.r.owned[e.id] &&
          skip.indexOf(e.id) < 0 &&
          !/^ID_INTERNAL/.test(e.id) &&
          !(e.t === 'Power' && !(e.sp || {})['Power Usage']) &&
          !seen[e.n];
        if (fresh) seen[e.n] = 1;
        return fresh;
      });
  }
  function cmpChips(cls, word, names) {
    if (!names.length) return '';
    return '<div class="cmp-chips ' + cls + '"><small>' + word + '</small>' + names.join('') + '</div>';
  }
  function cmpNameChips(list) {
    var more = list.length - CMP_MAX.names;
    return list
      .slice(0, CMP_MAX.names)
      .map(function (e) {
        return (
          '<span' +
          (e.t === 'Power' ? ' class="' + usageClass(e) + '"' : '') +
          ' title="' +
          esc(nm(e) + ' · ' + typeKo(e.t)) +
          '">' +
          esc(koOr(e)) +
          '</span>'
        );
      })
      .concat(more > 0 ? '<span class="more">외 ' + more + '개</span>' : []);
  }
  function cmpTiedHtml(a, b, skip) {
    var chips = cmpChips('lost', '사라져요', cmpNameChips(cmpOnlyIn(a, b, skip))) + cmpChips('got', '생겨요', cmpNameChips(cmpOnlyIn(b, a, skip)));
    return chips && cmpLine('딸린 것', chips);
  }
  /* 한 요소의 짧은 칸들: [[이름, 글 HTML], …]. 요약 · 명중 · 효과 같은 글은 바로 위 카드에 있어 되풀이하지 않는다 */
  function cmpFacts(e, ctx) {
    if (!e) return [];
    var sp = e.sp || {},
      out = [],
      add = function (label, html) {
        if (html) out.push([label, String(html)]);
      },
      cell = function (c) {
        if (c.html.length <= CMP_MAX.text) add(c.label, c.html);
      };
    if (e.t === 'Power' && sp['Power Usage']) {
      var info = attackInfo(e, ctx),
        m = info && info.main,
        act = sp['Action Type'] || '';
      add('레벨', esc(sp['Level'] || ''));
      add('사용', esc(usageKo(e)));
      add('행동', esc(gloss(act) || ACT_KO[lc(act)] || act));
      add('거리', sp['Attack Type'] && tx(e, 'Attack Type', sp['Attack Type']));
      add('대상', sp['Target'] && tx(e, 'Target', sp['Target']));
      add('공격', m && esc(atkWords(m)));
      add('피해', m && esc(m.dmg));
      add('키워드', sp['Keywords'] && tx(e, 'Keywords', sp['Keywords']));
      ['Trigger', 'Requirement'].forEach(function (k) {
        add(ROW_KO[k], sp[k] && tx(e, k, sp[k]));
      });
      return out;
    }
    add('선행 조건', esc(readablePre(e)));
    if (RICH_TYPES.test(e.t)) mechCells(e).forEach(cell);
    else {
      add('레벨', esc(sp['Level'] || ''));
      add('티어', esc(TIER_KO[lc(sp['Tier'])] || ''));
      add('희귀도', esc(RAR_KO[lc(sp['Rarity'])] || ''));
      cardCells(e).forEach(cell);
    }
    return out;
  }
  /* 하는 일과 먼 칸은 「다른 점」의 끝으로 */
  var CMP_LATE = /^(무게|가격|희귀도)$/;
  function cmpFactRows(now, next, a, b) {
    var x = cmpFacts(now, a),
      y = cmpFacts(next, b),
      val = function (list, label) {
        var hit = list.filter(function (f) {
          return f[0] === label;
        })[0];
        return hit ? hit[1] : '—';
      },
      labels = x.concat(y).map(function (f) {
        return f[0];
      });
    return labels
      .filter(function (l, i) {
        return labels.indexOf(l) === i;
      })
      .map(function (l) {
        return cmpRow(l, val(x, l), val(y, l));
      })
      .filter(function (row) {
        return !row.same;
      })
      .sort(function (x, y) {
        return CMP_LATE.test(x.label) - CMP_LATE.test(y.label);
      });
  }
  /* 쉼표로 늘어놓은 칸(숙련 · 기술 · 언어 …)은 두 글을 견주지 않고 빠지는 것 · 생기는 것만 색으로 */
  function cmpListHtml(now, next) {
    var cut = function (v) {
        return /[<—]/.test(v) ? [] : v.split(/\s*[,;]\s*/).filter(Boolean);
      },
      x = cut(now),
      y = cut(next),
      pick = function (from, other, want) {
        return from
          .filter(function (v) {
            return other.indexOf(v) >= 0 === want;
          })
          .map(function (v) {
            return '<span>' + v + '</span>';
          });
      };
    if (x.length + y.length < 4 || !x.length || !y.length || x.concat(y).some(tooLong)) return '';
    return (
      cmpChips('lost', '빠져요', pick(x, y, false)) + cmpChips('got', '생겨요', pick(y, x, false)) + cmpChips('kept', '그대로', pick(x, y, true))
    );
  }
  function tooLong(v) {
    return v.length > 24;
  }
  function cmpLine(label, body) {
    var look = cellLook(label);
    return (
      '<div class="cmp-d tn-' + look[2] + '"><b class="cmp-l">' + lookIcon(look[1]) + esc(label) + '</b><div class="cmp-v">' + body + '</div></div>'
    );
  }
  function cmpSwapHtml(row) {
    return '<span class="now">' + row.now + '</span><em>→</em><span class="next">' + row.next + '</span>';
  }
  function cmpFactHtml(row) {
    return cmpLine(row.label, cmpListHtml(row.now, row.next) || '<div class="cmp-sw">' + cmpSwapHtml(row) + '</div>');
  }
  function cmpTile(row) {
    return (
      '<div class="cmp-tile tn-' +
      row.look[2] +
      (row.big ? ' big' : '') +
      (row.dir > 0 ? ' up' : ' dn') +
      '"><small>' +
      lookIcon(row.look[1]) +
      esc(row.label) +
      '</small><div>' +
      cmpSwapHtml(row) +
      '</div><i>' +
      (row.dir > 0 ? '▲ ' : '▼ ') +
      Math.abs(row.dir) +
      '</i></div>'
    );
  }
  function cmpAttackHtml(row) {
    return (
      '<div class="cmp-atk ' +
      row.use +
      '"><b>' +
      esc(row.label) +
      '</b><div class="cmp-sw">' +
      cmpSwapHtml(row) +
      '</div><div class="cmp-dl">' +
      row.chips +
      '</div></div>'
    );
  }
  function cmpAttacksHtml(rows) {
    if (!rows.length) return '';
    var more = rows.length - CMP_MAX.atk;
    return (
      '<div class="cmp-atks">' +
      rows.slice(0, CMP_MAX.atk).map(cmpAttackHtml).join('') +
      (more > 0 ? '<p class="hint">그 밖의 파워 ' + more + '개도 달라져요.</p>' : '') +
      '</div>'
    );
  }
  function cmpCount(rows, dir, word) {
    var n = rows.filter(function (x) {
      return x.dir * dir > 0;
    }).length;
    return n ? '<span class="' + (dir > 0 ? 'up' : 'dn') + '">' + word + ' ' + n + '</span>' : '';
  }
  function cmpBox(cls, icon, title, side, body) {
    return '<section class="cmp-box ' + cls + '"><h4>' + lookIcon(icon) + '<b>' + title + '</b>' + side + '</h4>' + body + '</section>';
  }
  /* 카드는 제 셈(지금 시트 · 바꾼 셈)의 명중 · 피해로 그린다 */
  function cmpCard(e, ctx, pre) {
    var keep = calcCtx;
    calcCtx = ctx;
    try {
      return fields(e, pre);
    } finally {
      calcCtx = keep;
    }
  }
  /* 카드 아래: 다른 점(띠 · 조각) → 바꾸면 달라지는 내 수치(타일 · 파워 띠) */
  function cmpChanges(o, a, b) {
    var skip = [o.now.id, o.next.id],
      facts = cmpTiedHtml(a, b, skip) + cmpFactRows(o.now, o.next, a, b).map(cmpFactHtml).join(''),
      stats = cmpStatRows(a, b),
      attacks = cmpAttacksHtml(cmpAttackRows(a, b, skip)),
      legend = '<span class="cmp-lg"><s>' + esc(koOr(o.now)) + '</s> → <b>' + esc(koOr(o.next)) + '</b></span>';
    return (
      (facts ? cmpBox('facts', 'swap', '다른 점', legend, facts) : '') +
      (stats.length || attacks
        ? cmpBox(
            'mine',
            'target',
            '바꾸면 달라지는 내 수치',
            '<span class="cmp-ct">' + cmpCount(stats, 1, '▲ 오름') + cmpCount(stats, -1, '▼ 내림') + '</span>',
            (stats.length ? '<div class="cmp-tiles">' + stats.map(cmpTile).join('') + '</div>' : '') + attacks
          )
        : '<p class="cmp-flat">' + lookIcon('shield') + '바꿔도 시트의 숫자는 그대로예요.</p>')
    );
  }
  /* now = 지금 것 · next = 눌러 본 것 · ch2 = 바꾼 셈의 캐릭터 · label = 지금 것의 이름표 · pre = next 의 선행 조건 상태 */
  function compareHtml(o) {
    var a = { ch: cur, r: res },
      b = { ch: o.ch2, r: E.build(db, o.ch2) },
      side = function (k, label, e, ctx, pre) {
        return '<div class="cmp-card ' + k + '"><small>' + label + '</small>' + cmpCard(e, ctx, pre) + '</div>';
      };
    return (
      '<div class="cmp" data-see="next"><div class="cmp-seg"><button type="button" data-cmpsee="now">' +
      o.label +
      '</button><button type="button" data-cmpsee="next">바꿀 것</button></div><div class="cmp-cards">' +
      side('now', o.label, o.now, a) +
      side('next', '바꿀 것', o.next, b, o.pre) +
      '</div>' +
      cmpChanges(o, a, b) +
      '</div>'
    );
  }
  /* 지금 것을 그대로 볼 때의 머리 */
  function nowHtml(e, label) {
    return '<p class="cmp-nowh"><b>' + label + '</b> 다른 것을 누르면 이것과 나란히 비교해요.</p>' + fields(e);
  }
  /* 좁은 화면에서는 카드를 한 장씩: 「지금 것 | 바꿀 것」 */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-cmpsee]');
    if (b) b.closest('.cmp').setAttribute('data-see', b.getAttribute('data-cmpsee'));
  });
  /* 목록 맨 위의 붙박이. rows = [{e, active}] · open(e) = 눌렀을 때 */
  function pinNow(box, label, rows, open) {
    if (!rows.length) return;
    var pin = document.createElement('div');
    pin.className = 'mnow';
    pin.innerHTML = '<b>' + label + '</b>';
    rows.forEach(function (x) {
      var d = document.createElement('div');
      d.className = x.active ? 'on' : '';
      d.innerHTML = '✔ ' + esc(nm(x.e)) + '<small>' + esc(x.small) + '</small>';
      d.onclick = function () {
        open(x.e);
      };
      pin.appendChild(d);
    });
    box.appendChild(pin);
  }
  /* 비교할 것이 있으면 창을 넓게 */
  function compareWide(on) {
    $('modal').querySelector('.box').classList.toggle('cmpw', !!on);
  }

  /* ---------- 선택 칸(재주 · 파워 · 종족 · 클래스 · 패러곤 …)의 비교 ---------- */
  /* 교체 칸에서 대신 뺄 수 있는 파워: 같은 쓰임의 다른 칸에서 고른 것 */
  function swapCands(s) {
    var use = /encounter|daily|utility/i.exec(s.category || ''),
      re = new RegExp(use ? use[0] : '', 'i'),
      cand = [];
    res.selects.forEach(function (o) {
      if (o.type !== 'Power' || o.key === s.key || !re.test((o.category || '') + ' ' + (o.name || ''))) return;
      o.picked.forEach(function (id) {
        var e = db.get(id, 'Power');
        if (e && cand.indexOf(e) < 0) cand.push(e);
      });
    });
    return cand;
  }
  /* 견줄 상대들: 이 칸에서 고른 것(at = 몇 번째) + 교체 칸이면 뺄 수 있는 파워(out) */
  function compareBases(s, chosen) {
    var list = [];
    chosen.forEach(function (id, i) {
      var e = db.get(id, s.type);
      if (e) list.push({ e: e, at: i, label: '지금 고른 것' });
    });
    if (s.swap && !chosen.length)
      swapCands(s).forEach(function (e) {
        list.push({ e: e, at: -1, out: true, label: '대신 뺄 파워' });
      });
    return list;
  }
  /* 처음에 견줄 것: 칸이 찼으면 첫 번째, 교체 칸이면 이미 정해 둔 뺄 파워 */
  function firstBase(s, bases, full) {
    return (
      bases.filter(function (b) {
        return b.out ? (s.out || [])[0] === b.e.id : full;
      })[0] || null
    );
  }
  /* base 자리에 e 를 넣은 고르기: 바뀐 칸만 {열쇠: 목록} */
  function swappedChoices(s, chosen, e, base) {
    var c = chosen.slice(),
      o = {};
    if (base && base.at >= 0) c[base.at] = e.id;
    else c.push(e.id);
    o[s.key] = c;
    if (base && base.out) o[s.key + ':out'] = [base.e.id];
    return o;
  }
  function baseChips(bases, base) {
    if (bases.length < 2 && base) return '';
    return (
      '<div class="cmp-with"><small>' +
      (bases[0].out ? '대신 뺄 파워' : '비교할 것') +
      '</small>' +
      bases
        .map(function (b, i) {
          return (
            '<button type="button" class="opt' + (base && b.e === base.e ? ' on' : '') + '" data-cmpwith="' + i + '">' + esc(nm(b.e)) + '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  /* 고르기 창 바닥의 단추: 빼기 · 그냥 고르기 · 견준 것과 바꾸기 */
  function pickButtons(on, owned, full, base) {
    var b = function (k, label, ghost) {
      return '<button data-pick="' + k + '"' + (ghost ? ' class="ghost"' : '') + '>' + label + '</button> ';
    };
    if (on) return b('drop', '빼기');
    if (owned) return '<button disabled>이미 가지고 있어요</button>';
    if (!base) return b('add', '이걸로 고르기');
    var swap = '「' + esc(koName(base.e.t, base.e.n) || base.e.n) + '」 ' + (base.out ? '빼고 이걸로 고르기' : '대신 이걸로 바꾸기');
    return b('swap', swap) + (full || base.out ? '' : b('add', '바꾸지 않고 더하기', true));
  }
  function preNote(state) {
    if (state === 'no') return ' <span class="hint bad">선행 조건에 맞지 않아요.</span>';
    if (state === 'unk') return ' <span class="hint">선행 조건을 자동으로 풀지 못했어요. 직접 확인해 주세요.</span>';
    return '';
  }

  /* ---------- 장비 칸의 비교 ---------- */
  /* 그 자리에 찬 것을 표시하고, 다른 것을 누르면 바꿔 찬 셈과 견준다 */
  function openSlot(key) {
    var q = (cur.eq = cur.eq || {}),
      sl = EQ_SLOTS.filter(function (x) {
        return x[0] === key;
      })[0],
      now = db.byId[q[key]];
    openSearch(
      slotTitle(key, sl),
      function (x) {
        return [
          {
            label: now ? '이걸로 바꿔 차기' : '이걸로 차기',
            fn: function () {
              q[key] = x.id;
              syncEquip();
              rebuild();
            }
          }
        ];
      },
      eqList(slotTest(key, sl)),
      false,
      now && {
        e: now,
        label: '지금 찬 것',
        ch2: function (x) {
          var eq = Object.assign({}, q);
          eq[key] = x.id;
          return Object.assign({}, cur, { eq: eq, equip: equipIds(eq) });
        }
      }
    );
  }
  /* ── 조각 13_picker_filter.js — 고르기 창의 걸러 보기 · 상세 ── */
  /* ---------- 고르기 창의 걸러 보기 ----------
   * 후보의 종류에 맞는 것만 몇 개 둔다. 재주: 티어 · 분류 · 출처 / 파워: 키워드 · 행동 유형 · 출처 /
   * 물품: 레벨대 · 희귀도 · 종류 · 출처 · (세팅에 골드가 있으면) 남은 골드로 살 수 있는 것만. */
  function buildFilters(all, onChange) {
    var box = $('mFilter');
    box.innerHTML = '';
    if (!all || all.length < 8)
      return function () {
        return true;
      };
    var t0 = all[0].t,
      isItem = /^(Magic Item|Armor|Weapon|Gear|Superior Implement)$/.test(t0),
      F = [],
      st = {};
    var sp = function (e, k) {
      return (e.sp || {})[k] || '';
    };
    var band = function (e) {
      var L = +sp(e, 'Level') || 0;
      return !L ? '레벨 없음' : Math.floor((L - 1) / 5) * 5 + 1 + '~' + (Math.floor((L - 1) / 5) * 5 + 5);
    };
    if (t0 === 'Feat') {
      F.push([
        'tier',
        '티어',
        'chips',
        function (e) {
          return TIER_KO[lc(sp(e, 'Tier'))] || sp(e, 'Tier') || '기타';
        },
        ['영웅', '패러곤', '에픽']
      ]);
      F.push([
        'ftype',
        '분류',
        'select',
        function (e) {
          return sp(e, 'type') || sp(e, 'Type') || '일반';
        }
      ]);
    }
    if (t0 === 'Power') {
      F.push([
        'kw',
        '키워드',
        'select',
        function (e) {
          return String(sp(e, 'Keywords'))
            .split(',')
            .map(function (x) {
              return x.trim();
            })
            .filter(Boolean);
        },
        null,
        function (v) {
          return gloss(v) ? gloss(v) + ' ' + v : v;
        }
      ]);
      F.push([
        'act',
        '행동',
        'select',
        function (e) {
          return sp(e, 'Action Type') || '—';
        },
        null,
        function (v) {
          return gloss(v) || ACT_KO[lc(v)] || v;
        }
      ]);
    }
    if (isItem) {
      F.push(['lv', '레벨', 'chips', band]);
      F.push([
        'rar',
        '희귀도',
        'chips',
        function (e) {
          return RAR_KO[lc(sp(e, 'Rarity'))] || (e.t === 'Magic Item' ? '일반' : '평범');
        },
        ['평범', '일반', '비범', '희귀']
      ]);
      F.push([
        'kind',
        '종류',
        'select',
        function (e) {
          return e.t === 'Magic Item'
            ? sp(e, 'Magic Item Type') || sp(e, 'Item Slot') || '기타'
            : e.t === 'Armor'
              ? sp(e, 'Armor Category') || 'Armor'
              : e.t === 'Weapon'
                ? String(sp(e, 'Group')).split(',')[0].trim() || 'Weapon'
                : e.t;
        }
      ]);
    }
    if (t0 === 'Class' || t0 === 'Hybrid Class') {
      F.push([
        'role',
        '역할',
        'chips',
        function (e) {
          return String(sp(e, 'Role')).split('.')[0] || '—';
        },
        null,
        function (v) {
          return koName('Role', v) || v;
        }
      ]);
      F.push([
        'psrc',
        '파워 원천',
        'chips',
        function (e) {
          return String(sp(e, 'Power Source')).split('.')[0] || '—';
        },
        null,
        function (v) {
          return gloss(v) || v;
        }
      ]);
    }
    if (all.length > 20)
      F.push([
        'src',
        '출처',
        'select',
        function (e) {
          return (e.src || ['?'])[0];
        }
      ]);
    var gold = isItem && setNow.gold ? { on: false } : null;
    var vals = function (f, e) {
      var v = f[3](e);
      return Array.isArray(v) ? v : [v];
    };
    var num = function (x) {
      var m = /\d+/.exec(x);
      return m ? +m[0] : 999;
    };
    F.forEach(function (f) {
      var c = {};
      all.forEach(function (e) {
        vals(f, e).forEach(function (v) {
          c[v] = (c[v] || 0) + 1;
        });
      });
      var keys = Object.keys(c);
      if (keys.length < 2) return;
      keys.sort(function (a, b) {
        if (f[4]) {
          var ia = f[4].indexOf(a),
            ib = f[4].indexOf(b);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        }
        return f[0] === 'lv' ? num(a) - num(b) : f[2] === 'select' ? c[b] - c[a] || (a < b ? -1 : 1) : a < b ? -1 : 1;
      });
      var lab =
          f[5] ||
          function (v) {
            return v;
          },
        row = document.createElement('span');
      row.className = 'fg';
      row.innerHTML = '<small>' + f[1] + '</small>';
      if (f[2] === 'chips' && keys.length <= 8) {
        st[f[0]] = {};
        keys.forEach(function (k) {
          var b = document.createElement('button');
          b.className = 'opt';
          b.textContent = lab(k);
          b.title = c[k] + '개';
          b.onclick = function () {
            if (st[f[0]][k]) delete st[f[0]][k];
            else st[f[0]][k] = 1;
            b.classList.toggle('on');
            onChange();
          };
          row.appendChild(b);
        });
      } else {
        var sel = document.createElement('select');
        sel.innerHTML =
          '<option value="">전체</option>' +
          keys
            .slice(0, 120)
            .map(function (k) {
              return '<option value="' + esc(k) + '">' + esc(lab(k)) + ' (' + c[k] + ')</option>';
            })
            .join('');
        sel.onchange = function () {
          st[f[0]] = sel.value
            ? (function () {
                var o = {};
                o[sel.value] = 1;
                return o;
              })()
            : {};
          onChange();
        };
        st[f[0]] = {};
        row.appendChild(sel);
      }
      box.appendChild(row);
    });
    if (gold) {
      var spent = 0;
      (cur.equip || []).forEach(function (id) {
        var e = db.byId[id];
        if (e && e.t === 'Magic Item') spent += +((e.sp || {})['Gold'] || 0);
      });
      var left = setNow.gold - spent;
      var gl = document.createElement('label');
      gl.className = 'fg';
      gl.innerHTML = '<input type="checkbox"> 남은 골드(' + left.toLocaleString() + ') 안에서';
      gl.querySelector('input').onchange = function (ev) {
        gold.on = ev.target.checked;
        onChange();
      };
      gold.left = left;
      box.appendChild(gl);
    }
    var cnt = document.createElement('span');
    cnt.className = 'fcnt';
    box.appendChild(cnt);
    var test = function (e) {
      for (var i = 0; i < F.length; i++) {
        var s0 = st[F[i][0]];
        if (!s0 || !Object.keys(s0).length) continue;
        if (
          !vals(F[i], e).some(function (v) {
            return s0[v];
          })
        )
          return false;
      }
      if (gold && gold.on && e.t === 'Magic Item' && +((e.sp || {})['Gold'] || 0) > gold.left) return false;
      return true;
    };
    test.count = function (n) {
      cnt.textContent = n + '개';
    };
    return test;
  }
  function openDetail(e) {
    if (!e) return;
    if (D4EArma.is(e)) return armaCardOpen(e, false);
    $('mOpt').hidden = true;
    $('mFilter').innerHTML = '';
    $('mTitle').textContent = e.n;
    $('mSearch').hidden = true;
    $('mList').hidden = true;
    $('mDetail').innerHTML = fields(e);
    $('modal').querySelector('.mbody').style.gridTemplateColumns = 'minmax(0,1fr)';
    $('modal').querySelector('.box').classList.add('fit');
    $('modal').hidden = false;
  }
  function openPicker(s) {
    trCtx = { map: shTr({}), edit: false };
    var all0 = E.options(db, s, res.vars).filter(function (e) {
        return !/Unselectable|Not Selectable/i.test(e.pre || '');
      }),
      all = all0.filter(function (e) {
        return !banned(e);
      }),
      nBan = all0.length - all.length;
    var pre = {};
    all.forEach(function (e) {
      pre[e.id] = prereq(e, res, cur.level);
    });
    var rank = { ok: 0, unk: 1, no: 2 };
    var plv = function (e) {
      return e.t === 'Power' ? +(e.sp || {})['Level'] || 0 : 0;
    };
    all.sort(function (a, b) {
      return rank[pre[a.id]] - rank[pre[b.id]] || plv(b) - plv(a) || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0);
    });
    var chosen = (cur.choices[s.key] || []).filter(function (id) {
        return db.get(id, s.type);
      }),
      active = null,
      nNo = all.filter(function (e) {
        return pre[e.id] === 'no';
      }).length;
    var onlyOk = localStorage.getItem('d4e_onlyok') !== '0';
    $('mOpt').hidden = !nNo;
    $('mOnly').checked = onlyOk;
    $('mOnlyN').textContent = '(조건 미달 ' + nNo + '개)';
    $('mOnly').onchange = function () {
      onlyOk = $('mOnly').checked;
      localStorage.setItem('d4e_onlyok', onlyOk ? '1' : '0');
      list();
    };
    $('modal')
      .querySelector('.box')
      .classList.toggle('few', all.length <= 12);
    var ftest = buildFilters(all, function () {
      list();
    });
    $('mTitle').textContent = selLabel(s) + ' — 후보 ' + all.length + '개' + (nBan ? ' (세팅 금지 ' + nBan + '개 뺌)' : '');
    $('mSearch').hidden = false;
    $('mSearch').value = '';
    $('mList').hidden = false;
    $('modal').querySelector('.mbody').style.gridTemplateColumns = '';
    $('mDetail').innerHTML = '<p class="hint">왼쪽에서 하나를 누르면 내용이 보여요.</p>';
    var base; /* 견줄 상대(compareBases 의 한 줄) · null = 견주지 않음 */
    function setBases() {
      var bases = compareBases(s, chosen);
      base = firstBase(s, bases, chosen.length >= s.number);
      compareWide(bases.length);
    }
    function take(o) {
      Object.assign(cur.choices, o);
      chosen = o[s.key];
      rebuild();
      setBases();
    }
    function add(e, b) {
      if (pre[e.id] === 'no' && !confirm('선행 조건(' + (e.pp || e.pre) + ')에 맞지 않아요. 그래도 고를까요?')) return;
      take(swappedChoices(s, chosen, e, b));
      if (chosen.length >= s.number) closeModal();
      else {
        s =
          res.selects.filter(function (x) {
            return x.key === s.key;
          })[0] || s;
        show(e);
      }
    }
    function drop(e) {
      var o = {};
      o[s.key] = chosen.filter(function (x) {
        return x !== e.id && x !== e.n;
      });
      take(o);
      show(e);
    }
    function isOn(e) {
      return chosen.indexOf(e.id) >= 0 || chosen.indexOf(e.n) >= 0;
    }
    function show(e) {
      active = e;
      var on = isOn(e),
        owned = !!res.owned[e.id] && !on && !(base && base.out && base.e === e),
        bases = on || owned ? [] : compareBases(s, chosen),
        full = chosen.length >= s.number,
        state = e.pre ? pre[e.id] : '';
      $('mDetail').innerHTML =
        (bases.length ? baseChips(bases, base) : '') +
        (on
          ? nowHtml(e, '지금 고른 것')
          : bases.length && base
            ? compareHtml({
                now: base.e,
                next: e,
                label: base.label,
                pre: state,
                ch2: Object.assign({}, cur, { choices: Object.assign({}, cur.choices, swappedChoices(s, chosen, e, base)) })
              })
            : fields(e, state)) +
        '<div class="pick">' +
        pickButtons(on, owned, full, bases.length ? base : null) +
        (on ? '' : preNote(pre[e.id])) +
        '</div>';
      $('mDetail').scrollTop = 0;
      $('mDetail').onclick = function (ev) {
        var w = ev.target.closest('[data-cmpwith]'),
          k = ev.target.closest('[data-pick]');
        if (w) {
          var hit = compareBases(s, chosen)[+w.getAttribute('data-cmpwith')];
          base = !full && base && base.e === hit.e ? null : hit;
          show(e);
        } else if (k) {
          if (k.getAttribute('data-pick') === 'drop') drop(e);
          else add(e, k.getAttribute('data-pick') === 'swap' ? base : null);
        }
      };
      list();
    }
    function list() {
      var q = lc($('mSearch').value),
        box = $('mList'),
        n = 0,
        total = 0;
      box.innerHTML = '';
      pinNow(
        box,
        '지금 고른 것',
        compareBases(s, chosen)
          .filter(function (b) {
            return !b.out;
          })
          .map(function (b) {
            return { e: b.e, active: active === b.e, small: short(b.e) };
          }),
        show
      );
      for (var i = 0; i < all.length; i++) {
        var e = all[i];
        if (isOn(e)) continue;
        if (q && lc(nm(e)).indexOf(q) < 0 && lc(short(e)).indexOf(q) < 0 && lc(e.pre).indexOf(q) < 0) continue;
        if (onlyOk && pre[e.id] === 'no') continue;
        if (!ftest(e)) continue;
        total++;
        if (n >= 300) continue;
        var d = document.createElement('div');
        n++;
        d.className =
          (active === e ? 'on ' : '') +
          (res.owned[e.id] || pre[e.id] === 'no' ? 'dim' : '') +
          (e.t === 'Power' ? ' pl ' + usageClass(e) : e.t === 'Feat' ? ' fl t-' + (lc((e.sp || {})['Tier']) || 'heroic') : '');
        var tr0 = e.t === 'Feat' ? lc((e.sp || {})['Tier']) || 'heroic' : '';
        d.innerHTML =
          (tr0 ? '<i class="tchip t-' + tr0 + '">' + ({ heroic: '영웅', paragon: '패러곤', epic: '에픽' }[tr0] || tr0) + '</i>' : '') +
          esc(nm(e)) +
          (res.owned[e.id] ? '<span class="badge">이미 가짐</span>' : '') +
          PRE_BADGE[pre[e.id]] +
          '<small>' +
          (e.t === 'Power' && (e.sp || {})['Level'] ? esc(e.sp['Level']) + '레벨 · ' : '') +
          esc(short(e)) +
          (e.pre ? ' · 조건: ' + esc(e.pp || e.pre) : '') +
          '</small>';
        d.onclick = (function (e) {
          return function () {
            show(e);
          };
        })(e);
        box.appendChild(d);
      }
      if (ftest.count) ftest.count(total);
      if (total > n) {
        var m = document.createElement('div');
        m.className = 'dim';
        m.textContent = total + '개 중 300개만 보여요. 걸러 보기나 검색으로 좁혀 주세요.';
        box.appendChild(m);
      }
      if (!n) box.insertAdjacentHTML('beforeend', '<div class="dim">맞는 후보가 없어요.</div>');
    }
    $('mSearch').oninput = list;
    setBases();
    if (base && !base.out) show(base.e);
    else list();
    $('modal').hidden = false;
  }
  /* 모든 요소에서 찾기 (하우스룰용). actions(e) → [{label, fn, ghost}]. now = 바꿀 자리에 지금 있는 것 {e, label, ch2(x) 바꾼 셈의 캐릭터} */
  function openSearch(title, actions, given, needQuery, now) {
    var active = null;
    trCtx = { map: shTr({}), edit: false };
    $('mOpt').hidden = true;
    $('modal').querySelector('.box').classList.remove('few');
    var ftest2 =
      given && !needQuery
        ? buildFilters(given, function () {
            list();
          })
        : (($('mFilter').innerHTML = ''),
          function () {
            return true;
          });
    var all =
      given ||
      Object.keys(db.byId).map(function (k) {
        return db.byId[k];
      });
    $('mTitle').textContent = title;
    $('mSearch').hidden = false;
    $('mSearch').value = '';
    $('mList').hidden = false;
    $('modal').querySelector('.mbody').style.gridTemplateColumns = '';
    $('mDetail').innerHTML = '<p class="hint">찾아서 하나를 누르면 내용이 보여요.</p>';
    function show(e) {
      var on = now && now.e === e;
      active = e;
      $('mDetail').innerHTML =
        (on ? nowHtml(e, now.label) : now ? compareHtml({ now: now.e, next: e, label: now.label, ch2: now.ch2(e) }) : fields(e)) +
        '<div class="pick" id="mActs"></div>';
      $('mDetail').scrollTop = 0;
      $('mDetail').onclick = null;
      list();
      if (on) return;
      actions(e).forEach(function (a) {
        var b = document.createElement('button');
        b.textContent = a.label;
        if (a.ghost) b.className = 'ghost';
        b.style.marginRight = '6px';
        b.onclick = function () {
          closeModal();
          a.fn();
        };
        $('mActs').appendChild(b);
      });
    }
    function list() {
      var q = lc($('mSearch').value),
        box = $('mList'),
        n = 0;
      box.innerHTML = '';
      if ((!given || needQuery) && q.length < 2) {
        box.innerHTML = '<div class="dim">이름을 두 글자 넘게 적어 주세요.</div>';
        return;
      }
      if (now) pinNow(box, now.label, [{ e: now.e, active: active === now.e, small: eqLine(now.e) }], show);
      var total = 0;
      for (var i = 0; i < all.length; i++) {
        var e = all[i];
        if (now && now.e === e) continue;
        if (q && lc(nm(e)).indexOf(q) < 0 && lc(given && !needQuery ? eqLine(e) : '').indexOf(q) < 0) continue;
        if (!ftest2(e)) continue;
        total++;
        if (n >= 200) continue;
        var d = document.createElement('div');
        n++;
        if (needQuery && e.t === 'Power') d.className = 'pl ' + usageClass(e);
        else if (given && e.t === 'Magic Item') d.className = 'il r-' + (lc((e.sp || {})['Rarity']) || 'common');
        else if (given) d.className = 'il r-mundane';
        if (active === e) d.className += ' on';
        d.innerHTML =
          esc(nm(e)) +
          '<small>' +
          esc(
            given && !needQuery
              ? eqLine(e) + ((e.sp || {})['Gold'] ? ' · ' + Number(e.sp['Gold']).toLocaleString() + ' gp' : '')
              : typeKo(e.t) + ' · ' + short(e)
          ) +
          '</small>';
        d.onclick = (function (e) {
          return function () {
            show(e);
          };
        })(e);
        box.appendChild(d);
      }
      if (ftest2.count) ftest2.count(total);
      if (total > n) {
        var m = document.createElement('div');
        m.className = 'dim';
        m.textContent = total + '개 중 200개만 보여요. 걸러 보기나 검색으로 좁혀 주세요.';
        box.appendChild(m);
      }
      if (!n) box.insertAdjacentHTML('beforeend', '<div class="dim">맞는 요소가 없어요.</div>');
    }
    $('mSearch').oninput = list;
    compareWide(now);
    if (now) show(now.e);
    else list();
    $('modal').hidden = false;
    $('mSearch').focus();
  }
  function closeModal() {
    if (cur && !$('tab-edit').hidden) trCtx = { map: shTr(cur.tr || (cur.tr = {})), edit: true };
    $('modal').hidden = true;
    $('modal').querySelector('.box').classList.remove('fit', 'few', 'cmpw');
  }

  /* ── 조각 14_sign_gm.js — 서명 · GM ── */
  /* ---------- 서명 · GM ----------
   * 망켓몬 제작기와 같은 방식: 이름 + 비밀구. 비밀구의 해시가 「자리」를 구별한다(비밀구 자체는 이 브라우저에만 남는다).
   * GM 은 공유 DB 의 gm 문서에 해시가 등록된 서명. GM 이 한 명도 없으면 누구나 세팅 · 하우스룰을 고칠 수 있다.
   * 화면에서 막는 것이라 DB 자체를 잠그는 것은 아니다.
   * 12-29 망령 「그 4판제작기」(디스코드 로그인): 로그인했으면 계정에 붙은 서명을 쓴다. 처음이면 이 브라우저의 비밀구를 계정에 붙여 시트 주인 · GM 이 이어진다. */
  var ME = { name: '', hash: '', gm: false, acct: false };
  async function sha256hex(t) {
    var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return Array.prototype.map
      .call(new Uint8Array(b), function (x) {
        return x.toString(16).padStart(2, '0');
      })
      .join('');
  }
  function localSign() {
    try {
      return JSON.parse(localStorage.getItem('d4e_sign') || 'null') || {};
    } catch (e) {
      return {};
    }
  }
  function setSign(sign, acct) {
    ME.name = sign.name || '';
    ME.hash = sign.hash;
    ME.acct = acct;
    refreshSign();
    noteSign();
  }
  /* 기억해 둔 서명으로 바로 시작하고, 서버에 물어 달라졌을 때만 바꿔 끼운다. fresh 면 서버의 답까지 기다린다 */
  async function loadSign(fresh) {
    var o = localSign(),
      kept = window.OM_DC && OM_DC.signNow('d4e');
    if (kept) setSign(kept, true);
    else if (o.secret) setSign({ name: o.name, hash: (await sha256hex('d4e:' + o.secret)).slice(0, 24) }, false);
    else setSign({ name: localStorage.getItem('d4e_me') || '', hash: '' }, false);
    if (!window.OM_DC) return;
    var asked = OM_DC.sign('d4e', o.secret, o.name).then(function (got) {
      if (!got || (got.hash === ME.hash && got.name === ME.name && ME.acct)) return;
      setSign(got, true);
      if (!$('tab-team').hidden) renderTeam();
      if (db) syncDown(true);
    });
    if (fresh) await asked;
  }
  /* 서명 명부: 서명한 사람이 사이트를 열면 공유 DB(kind = dnd4e_sig)에 「해시 → 이름」 한 줄을 남긴다. GM 을 올릴 때 접속해 있지 않은 서명도 고를 수 있게.
   * 비밀 문구는 남기지 않는다(시트의 ownerHash 와 같은 해시뿐). 같은 이름 · 같은 날이면 다시 쓰지 않는다. */
  var SIG_KIND = 'dnd4e_sig';
  async function noteSign() {
    if (!ME.hash || !D4EShare.ready() || (window.OM_DC && !(await OM_DC.canWrite()))) return;
    var day = new Date().toISOString().slice(0, 10),
      key = ME.hash + '|' + ME.name + '|' + day;
    if (localStorage.getItem('d4e_signote') === key) return;
    D4EShare.put(ME.hash, { name: ME.name || '이름 없음', at: Date.now() }, SIG_KIND).then(
      function () {
        localStorage.setItem('d4e_signote', key);
      },
      function () {}
    );
  }
  function refreshSign() {
    var g = D4EHouse.gm();
    ME.gm = !!(ME.hash && g.hashes.indexOf(ME.hash) >= 0);
    $('me').value = ME.name;
    localStorage.setItem('d4e_me', ME.name);
    $('signBtn').textContent = ME.hash ? ME.name + (ME.gm ? ' · GM' : '') : '서명하기';
    $('signBtn').className = ME.hash ? 'ghost' : '';
    $('signBtn2').hidden = !!ME.hash;
    document.body.classList.toggle('is-gm', ME.gm || !g.hashes.length);
    if (window.D4EPresence) D4EPresence.refresh();
    if (!$('tab-house').hidden) renderGm();
  }
  /* 홈브류의 분류 · 단계 · 대상 캐릭터 */
  var HB_ORDER = ['공격', '생존', '활용'],
    hbEditing = '';
  function hbInfo(e) {
    var sp = e.sp || {};
    return {
      cat: String(sp['분류'] || '').trim(),
      step: String(sp['단계'] || '').trim(),
      who: String(sp['대상 캐릭터'] || '')
        .split(',')
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean)
    };
  }
  function hbFor(e, name) {
    var w = hbInfo(e).who;
    return !w.length || w.map(lc).indexOf(lc(String(name || '').trim())) >= 0;
  }
  function hbGroups(list) {
    var g = {},
      keys = [];
    list.forEach(function (e) {
      var c = hbInfo(e).cat || '그 밖';
      if (!g[c]) {
        g[c] = [];
        keys.push(c);
      }
      g[c].push(e);
    });
    keys.sort(function (a, b) {
      var x = HB_ORDER.indexOf(a),
        y = HB_ORDER.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1);
    });
    return keys.map(function (k) {
      return [
        k,
        g[k].sort(function (a, b) {
          return hbInfo(a).step.localeCompare(hbInfo(b).step, 'ko', { numeric: true }) || (a.n < b.n ? -1 : 1);
        })
      ];
    });
  }
  var hbStep = function (e) {
    var st = hbInfo(e).step;
    return st ? '<i class="hbs">' + esc(st) + '</i>' : '';
  };
  /* ── 조각 15_bio.js — 설정 · 백스토리 ── */
  /* ---------- 설정 · 백스토리 (ch.bio) ---------- */
  var BIO = [
    ['tag', '한 줄 소개', 1, '이 캐릭터를 한 줄로'],
    ['look', '외모', 3, '생김새, 차림, 눈에 띄는 점'],
    ['pers', '성격 · 말투', 3, '어떤 사람인지, 버릇, 말버릇'],
    ['story', '백스토리', 8, '어디서 와서 왜 여기 있는지'],
    ['goal', '목표 · 인연', 3, '바라는 것, 아는 사람, 빚진 것'],
    ['note', '메모', 3, '그 밖에 적어 둘 것']
  ];
  function bioHtml(ch) {
    var b = ch.bio || {},
      mine = ch === cur,
      has = BIO.some(function (f) {
        return b[f[0]];
      });
    if (!mine && !has) return '';
    var body = mine
      ? '<div class="bio ed">' +
        BIO.map(function (f) {
          return (
            '<label><b>' +
            f[1] +
            '</b>' +
            (f[2] === 1
              ? '<input type="text" data-bio="' + f[0] + '" value="' + esc(b[f[0]] || '') + '" placeholder="' + f[3] + '">'
              : '<textarea data-bio="' + f[0] + '" rows="' + f[2] + '" placeholder="' + f[3] + '">' + esc(b[f[0]] || '') + '</textarea>') +
            '</label>'
          );
        }).join('') +
        '</div>'
      : '<div class="bio">' +
        BIO.filter(function (f) {
          return b[f[0]];
        })
          .map(function (f) {
            return '<div><b>' + f[1] + '</b><p>' + esc(b[f[0]]).replace(/\n/g, '<br>') + '</p></div>';
          })
          .join('') +
        '</div>';
    return sec(
      'bio',
      '설정 · 백스토리' +
        (b.tag ? ' <span class="hint">' + esc(b.tag) + '</span>' : mine && !has ? ' <span class="hint">아직 비어 있어요</span>' : ''),
      body,
      mine ? has : true
    );
  }
  /* ── 조각 16_onepage.js — 한 장 요약 ── */
  /* ---------- 한 장 요약 ---------- */
  function onePage(ch, r, owner) {
    var s = r.stats,
      T = ch.tr || {},
      b = ch.bio || {},
      one = function (t) {
        var e = ownedOf(r, t)[0];
        return e ? koName(t, e.n) || e.n : '';
      },
      nmOf = function (e) {
        var t0 = T[e.id] || itemTr(T, e);
        return (t0 && t0.n) || gloss(e.n) || e.n;
      },
      sg = function (v) {
        return (v >= 0 ? '+' : '') + v;
      };
    var short = function (x) {
      x = String(x || '')
        .split('\n')[0]
        .trim();
      return x.length > 120 ? x.slice(0, 118) + '…' : x;
    };
    var lang = ownedOf(r, 'Language')
      .map(function (e) {
        return esc(nm(e));
      })
      .join(', ');
    var hp = s['hit points'] || 0,
      hsv = Math.floor(hp / 4) + (s['healing surge value'] || 0),
      cell = function (l, v, tint) {
        return '<div' + (tint ? ' class="tn-' + tint + '"' : '') + '><small>' + l + '</small><b>' + v + '</b></div>';
      };
    var slotLv = slotLevels(r),
      hidePw = ch.hidePw || [],
      ctx = { r: r, ch: ch },
      pws = ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && hidePw.indexOf(p.id) < 0;
        })
        .map(function (p) {
          return eff(p, ch);
        })
        .concat(
          itemPowers(ch).map(function (p) {
            return eff(p, ch);
          })
        )
        .sort(function (a, b) {
          return (
            ((usageClass(a) === 'util' && usageClass(b) === 'util') || (a._item && b._item) ? usageOrder(a) - usageOrder(b) : 0) ||
            (isBasicPw(a) ? 1 : 0) - (isBasicPw(b) ? 1 : 0) ||
            pwLevel(a, slotLv) - pwLevel(b, slotLv) ||
            (a.n < b.n ? -1 : 1)
          );
        });
    /* 딸린 파워 · 증강 버전은 어미 바로 아래에 「↳」로 */
    var subOf = {},
      grp = { at: [], enc: [], day: [], util: [], item: [] };
    pws.forEach(function (p) {
      if ((/^ID_INTERNAL/.test(p.id) && !/Basic Attack/.test(p.n)) || isChildOwned(r, p)) return;
      var g = grp[p._item ? 'item' : usageClass(p)];
      g.push(p);
      childPowers(p).forEach(function (c) {
        if (r.owned[c.id]) {
          subOf[c.id] = '↳ ';
          g.push(eff(c, ch));
        }
      });
      augVersions(p).forEach(function (c) {
        var m = /\(Augment (\d+)\)/.exec(c.n);
        if (m && m[1] === '0') return;
        subOf[c.id] = '↳ 증강 ' + (m ? m[1] : '') + ' ';
        g.push(eff(c, ch));
      });
    });
    var pline = function (p) {
      var ai = attackInfo(p, ctx),
        m = ai && ai.main,
        sp = p.sp || {},
        act = ACT_KO[lc(sp['Action Type'] || '')] || '',
        t = T[p.id] || itemTr(T, p) || {},
        f = t.f || {},
        eff0 = short(riderPlain(riderPlan(p, ctx), f, sp, f['Hit'] ? 'Hit' : f['Effect'] ? 'Effect' : sp['Hit'] ? 'Hit' : 'Effect'));
      var rng = f['Attack Type'] || gsub(String(sp['Attack Type'] || '').replace(/\s*\([^)]*\blevel\b[^)]*\)/gi, '')).replace(/\s+/g, ' ');
      var lvN = pwLevel(p, slotLv),
        lvTag = subOf[p.id] || isBasicPw(p) || !lvN ? '' : '<i class="op-lv" title="' + lvN + '레벨 칸">' + lvN + '</i>',
        useTag =
          (usageClass(p) === 'util' || p._item) && !subOf[p.id]
            ? '<i class="op-use ' + USE_CL[usageOrder(p)] + '">' + USE_NAMES[usageOrder(p)] + '</i>'
            : '';
      return (
        '<div class="op-p' +
        (subOf[p.id] ? ' sub' : '') +
        '"><b>' +
        lvTag +
        useTag +
        (subOf[p.id] ? esc(subOf[p.id]) + (/증강/.test(subOf[p.id]) ? '' : esc(nmOf(p))) : esc(nmOf(p))) +
        '</b><span>' +
        [act.replace(' 행동', ''), esc(rng)].filter(Boolean).join(' · ') +
        '</span>' +
        (m ? '<i>' + esc(atkWords(m, { Fortitude: 'Fort', Reflex: 'Ref' }[m.vs] || m.vs)) + (m.dmg ? ' · ' + esc(m.dmg) : '') + '</i>' : '') +
        (eff0 ? '<em>' + esc(eff0) + '</em>' : '') +
        '</div>'
      );
    };
    var pcol = function (k, lab) {
      return grp[k].length
        ? '<div class="op-g ' + k + '"><h4>' + lab + ' <small>' + grp[k].length + '</small></h4>' + grp[k].map(pline).join('') + '</div>'
        : '';
    };
    var skills = (db.byType['Skill'] || [])
      .slice()
      .sort(function (a, c) {
        return a.n < c.n ? -1 : 1;
      })
      .map(function (sk) {
        var v = s[lc(sk.n)] || 0,
          tr = (s[lc(sk.n + ' trained')] || 0) > 0;
        return '<span class="' + (tr ? 'tr' : '') + '">' + esc(koName('Skill', sk.n) || sk.n) + ' <b>' + sg(v) + '</b></span>';
      })
      .join('');
    /* 장비: 찬 자리마다 효과까지 한 줄씩, 자리 없는 물품(그 밖)은 이름만 */
    var q = ch.eq || {},
      tx = function (e, k) {
        var t = T[e.id],
          v = t && t.f && t.f[k];
        return v || (glossAuto ? gsub(String((e.sp || {})[k] || '')) : String((e.sp || {})[k] || ''));
      };
    var gfx = function (e) {
      if (!e) return [];
      var sp = e.sp || {},
        a = [];
      if (e.t === 'Weapon') {
        if (sp['Damage']) a.push('피해 ' + sp['Damage']);
        if (sp['Proficiency Bonus']) a.push('숙련 +' + sp['Proficiency Bonus']);
        if (sp['Range']) a.push('사거리 ' + sp['Range']);
      } else if (e.t === 'Armor') {
        if (sp['Armor Bonus']) a.push('방어 +' + sp['Armor Bonus']);
        else if (sp['Shield Bonus']) a.push('방어 +' + sp['Shield Bonus']);
        if (sp['Check'] && !/^(0|-)$/.test(sp['Check'])) a.push('판정 ' + sp['Check']);
        if (sp['Speed'] && !/^(0|-)$/.test(sp['Speed'])) a.push('이동 ' + sp['Speed']);
      } else {
        ['Enhancement', 'Critical']
          .concat(
            Object.keys(sp).filter(function (k) {
              return /^Property( \(\d+\))?$/.test(k);
            })
          )
          .forEach(function (k) {
            if (sp[k]) a.push((k === 'Critical' ? '치명타 ' : '') + short(tx(e, k)));
          });
        Object.keys(sp).forEach(function (k) {
          if (/^(Power|Utility Power|Attack Power)/.test(k) && sp[k]) {
            var pv = short(tx(e, k));
            a.push(/^(파워|Power|활용|Utility|공격|Attack)/.test(pv) ? pv : '파워: ' + pv);
          }
        });
      }
      return a;
    };
    var used = {},
      grow = function (lab, keys) {
        var es = [].concat
          .apply(
            [],
            keys.map(function (k) {
              return [].concat(q[k] || []);
            })
          )
          .map(function (id) {
            return db.byId[id];
          })
          .filter(Boolean);
        if (!es.length) return '';
        es.forEach(function (e) {
          used[e.id] = 1;
        });
        var magic = es.filter(function (e) {
            return e.t === 'Magic Item';
          }),
          base = es.filter(function (e) {
            return e.t !== 'Magic Item';
          }),
          title = magic.length
            ? magic.map(nmOf).join(' + ') + (base.length ? ' <small>(' + base.map(nmOf).join(', ') + ')</small>' : '')
            : base.map(nmOf).join(', ');
        var fx = [];
        base.concat(magic).forEach(function (e) {
          fx = fx.concat(gfx(e));
        });
        return '<div class="op-gr"><b>' + lab + '</b><span><em>' + title + '</em>' + (fx.length ? ' — ' + esc(fx.join(' · ')) : '') + '</span></div>';
      };
    var gearMain =
      grow('무기', ['main', 'mainM']) +
      grow('도구', ['impl', 'implM']) +
      grow('갑옷', ['body', 'bodyM']) +
      grow('방패', ['off', 'offM']) +
      grow('목', ['neck']) +
      grow('머리', ['head']) +
      grow('팔', ['arms']) +
      grow('손', ['hands']) +
      grow('허리', ['waist']) +
      grow('발', ['feet']) +
      grow('반지', ['ring1']) +
      grow('반지', ['ring2']) +
      grow('문신', ['tattoo']) +
      grow(D4EArmaKind.term('아르마'), ['arma']);
    var gear = (r.worn || [])
        .filter(function (e) {
          return !used[e.id];
        })
        .map(function (e) {
          return esc(nmOf(e));
        })
        .join(', '),
      feats = ownedOf(r, 'Feat')
        .sort(function (a, b) {
          return (slotLv[a.id] || 0) - (slotLv[b.id] || 0);
        })
        .map(function (e) {
          var t = T[e.id],
            d =
              (t && t.f && t.f['Short Description']) ||
              (function (x) {
                return glossAuto ? gsub(x) : x;
              })(String((e.sp || {})['Short Description'] || ''));
          return (
            '<div class="op-f"><b>' +
            (slotLv[e.id] ? '<i class="op-lv" title="' + slotLv[e.id] + '레벨 칸">' + slotLv[e.id] + '</i>' : '') +
            esc(nmOf(e)) +
            '</b>' +
            (d ? ' ' + esc(d) : '') +
            '</div>'
          );
        })
        .join('');
    /* 클래스 · 종족 특성: 고르기만 하는 껍데기(Choose …, Fighter Talents 같은 것)와 파워만 주는 것은 빼고 이름 + 한 줄 */
    var featLine = function (ty) {
      return ownedOf(r, ty)
        .filter(function (e) {
          var sp = e.sp || {};
          return !/^Choose /.test(e.n) && !/^(You gain a |Choose )/.test(sp['Short Description'] || '') && (sp['Short Description'] || e.body);
        })
        .map(function (e) {
          var t = T[e.id],
            sp = e.sp || {},
            d =
              (t && (t.body || (t.f && t.f['Short Description']))) ||
              (function (x) {
                return glossAuto ? gsub(x) : x;
              })(String(sp['Short Description'] || short(e.body || '')));
          return '<div class="op-f"><b>' + esc(nmOf(e)) + '</b>' + (d ? ' ' + esc(d) : '') + '</div>';
        })
        .join('');
    };
    var cfs = featLine('Class Feature'),
      rts = featLine('Racial Trait');
    var hbl =
      (ch.hbx || [])
        .map(function (x) {
          var po = hxOpt(x);
          return (
            '<div class="op-h"><b>' +
            esc(x.n) +
            '</b> ' +
            esc(x.text || '') +
            '</div>' +
            (po ? '<div class="op-h"><b>' + esc(x.n + ' — ' + po.n) + '</b> ' + esc(po.text || '') + '</div>' : '')
          );
        })
        .join('') +
      (ch.hb || [])
        .map(function (id) {
          var e = db.byId[id];
          return e ? '<div class="op-h"><b>' + esc(nmOf(e)) + '</b> ' + esc((e.sp && e.sp['Short Description']) || '') + '</div>' : '';
        })
        .join('');
    return (
      '<div class="op-page"><div class="op-top">' +
      (ch.port ? '<img src="' + esc(ch.port) + '" alt="">' : '') +
      '<div class="op-id"><h2>' +
      esc(ch.name || '이름 없음') +
      '</h2><p>' +
      esc([one('Race'), one('Class'), one('Paragon Path'), one('Epic Destiny')].filter(Boolean).join(' · ')) +
      ' · ' +
      ch.level +
      '레벨' +
      (owner ? ' · ' + esc(owner) : '') +
      '</p>' +
      (b.tag ? '<p class="op-tag">' + esc(b.tag) + '</p>' : '') +
      (lang ? '<p class="op-lang"><b>언어</b> ' + lang + '</p>' : '') +
      '<div class="op-ab">' +
      E.ABILITIES.map(function (a) {
        var v = s[lc(a)] || 10;
        return cell(a.slice(0, 3).toUpperCase(), v + ' <i>' + sg(Math.floor((v - 10) / 2)) + '</i>');
      }).join('') +
      '</div>' +
      '<div class="op-st"><div class="op-hp"><span><small>HP</small><b>' +
      hp +
      '</b></span><span class="mid"><small>반죽음</small><b>' +
      Math.floor(hp / 2) +
      '</b></span></div><div class="op-sg"><span class="t">원기</span>' +
      cell('회복량', hsv) +
      cell('횟수', s['healing surges'] || 0) +
      '</div>' +
      cell('이동', s['speed'] || 0, 'mv') +
      cell('우선권', sg(s['initiative'] || 0), 'in') +
      '</div>' +
      '<div class="op-df">' +
      cell('AC', s['ac'] || 0, 'ac') +
      cell('Fort', s['fortitude defense'] || 0, 'fo') +
      cell('Ref', s['reflex defense'] || 0, 're') +
      cell('Will', s['will defense'] || 0, 'wi') +
      '</div></div></div>' +
      '<div class="op-sk">' +
      skills +
      '</div>' +
      '<div class="op-pw">' +
      pcol('at', '무제한') +
      pcol('enc', '조우') +
      pcol('day', '일일') +
      pcol('util', '활용') +
      pcol('item', '아이템') +
      '</div>' +
      (gearMain ? '<div class="op-gear">' + gearMain + '</div>' : '') +
      '<div class="op-ft">' +
      (gear ? '<p><b>그 밖의 장비</b> ' + gear + '</p>' : '') +
      '</div>' +
      (cfs ? '<div class="op-feats"><h4>클래스 특성</h4><div class="op-fl">' + cfs + '</div></div>' : '') +
      (rts ? '<div class="op-feats"><h4>종족 특성</h4><div class="op-fl">' + rts + '</div></div>' : '') +
      (feats ? '<div class="op-feats"><h4>재주</h4><div class="op-fl">' + feats + '</div></div>' : '') +
      (hbl ? '<div class="op-hb"><h4>홈브류 특성</h4>' + hbl + '</div>' : '') +
      (b.look || b.pers || b.story || b.goal
        ? '<div class="op-bio">' +
          BIO.filter(function (f) {
            return f[0] !== 'tag' && f[0] !== 'note' && b[f[0]];
          })
            .map(function (f) {
              return '<p><b>' + f[1] + '</b> ' + esc(b[f[0]]).replace(/\n/g, '<br>') + '</p>';
            })
            .join('') +
          '</div>'
        : '') +
      '</div>'
    );
  }
  async function savePng(el, name, btn) {
    var t0 = btn.textContent;
    btn.disabled = true;
    btn.textContent = '만드는 중…';
    try {
      D4EUtil.download(await D4EUtil.shootPng(el), name.replace(/[\\/:*?"<>|]/g, '_'), 4000);
      toast('PNG 로 저장했어요');
    } catch (e) {
      toast('PNG 를 만들지 못했어요: ' + e.message, true);
    }
    btn.disabled = false;
    btn.textContent = t0;
  }
  function openOnePage(ch, r, owner) {
    var box = $('onePage');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onePage';
      document.body.appendChild(box);
    }
    box.innerHTML =
      '<div class="op-bar"><b>한 장 요약</b><span class="hint">PNG 는 그림 파일로, 인쇄 창에서 「PDF 로 저장」을 고르면 PDF 로 남아요</span><span class="sp"></span><button data-op="png">PNG 저장</button><button class="ghost" data-op="print">인쇄 · PDF</button><button class="ghost" data-op="close">닫기 ×</button></div>' +
      onePage(ch, r, owner);
    box.style.display = 'block';
    document.body.classList.add('op-open');
    box.scrollTop = 0;
    box.onclick = function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-op');
      if (k === 'close') {
        box.style.display = 'none';
        document.body.classList.remove('op-open');
      } else if (k === 'print') window.print();
      else if (k === 'png') savePng(box.querySelector('.op-page'), (ch.name || '시트') + '_한장요약.png', ev.target);
    };
  }
  /* ── 조각 17_hxform.js — 내 홈브류(운명) 고치기 칸 ── */
  /* 12-23 망령 「그 운명 편집도 자동화 추천, 단추 … 추가/편집이 되게 하기 쉬워야 한다」 · 「전체적으로 개선해라 그거」:
     칸마다 이름표를 달고, 구문 칸 아래에 풀이(무슨 일이 일어나는지 · 오류)를 바로 보여 주고, 「추천 넣기」 · 「자주 쓰는 줄」 · 「단추로 조합」 을 그 자리에 둔다.
     선택지는 접히는 카드(순서 바꾸기 · 복사). 저장은 10_build 의 featBox 누름 처리가 [data-hx] · .hxo-row [data-ho] 를 읽으므로 그 이름들은 바꾸지 않는다.
     구문 칸 id = 'main'(항목 자체) | 선택지 id */
  function hxFxField(id, attr, value) {
    return (
      '<div class="hxf-f hxf-fx"><span class="hxf-lab">맵툴 자동화 구문 <span class="hint">비워 둬도 돼요 · 한 줄에 하나</span></span>' +
      '<textarea ' +
      attr +
      ' class="hxo-fxin" rows="' +
      Math.max(2, String(value || '').split('\n').length) +
      '" placeholder="예) 상시: 보정 명중+1 전투우위  /  반죽음: 부여 생명선  /  수치 AC+1 방패" spellcheck="false">' +
      esc(value || '') +
      '</textarea><div data-hxex>' +
      pasFxExplain(value || '') +
      '</div><div class="hx-r hx-fxt"><button type="button" class="mini ghost" data-hxsug="' +
      esc(id) +
      '" title="위에 적은 글에서 자동화 구문을 읽어 칸에 넣어요">추천 넣기</button>' +
      D4EFxKo.tplSelect('data-hxtpl="' + esc(id) + '"') +
      D4EFxBuild.opener('hx:' + id, 'pas') +
      '<span class="hint" data-hxsugmsg></span></div></div>'
    );
  }
  function hxOptRow(o, fxv) {
    return (
      '<details class="hxo-row" data-oid="' +
      esc(o.id) +
      '"' +
      (o.n ? '' : ' open') +
      '><summary><b data-hxosum>' +
      esc(o.n || '새 선택지') +
      '</b><span class="hxo-act"><button type="button" class="mini ghost" data-hxomove="-1" title="위로">↑</button>' +
      '<button type="button" class="mini ghost" data-hxomove="1" title="아래로">↓</button>' +
      '<button type="button" class="mini ghost" data-hxodup="1" title="이 선택지를 복사해 아래에 하나 더">복사</button>' +
      '<button type="button" class="mini ghost" data-hxodel="1" title="이 선택지 지우기">×</button></span></summary>' +
      '<label class="hxf-f"><span class="hxf-lab">선택지 이름</span><input type="text" data-ho="n" value="' +
      esc(o.n || '') +
      '"></label><label class="hxf-f"><span class="hxf-lab">분위기 글 <span class="hint">없어도 돼요</span></span><input type="text" data-ho="flav" value="' +
      esc(o.flav || '') +
      '"></label><label class="hxf-f"><span class="hxf-lab">효과</span><textarea data-ho="text" placeholder="이 선택지를 골랐을 때의 효과를 그대로 적어요">' +
      esc(o.text || '') +
      '</textarea></label>' +
      hxFxField(o.id, 'data-ho="fx"', fxv) +
      '</details>'
    );
  }
  function hxFormHtml(x) {
    var isNew = !x;
    x = x || { id: '', n: '', cat: '', step: '', text: '' };
    return (
      '<div class="hxform" data-hxid="' +
      esc(x.id) +
      '"><div class="hxf-h">' +
      (isNew ? '새 고유 능력' : '「' + esc(x.n) + '」 고치기') +
      '</div><div class="hx-r"><label class="hxf-f hxf-grow"><span class="hxf-lab">이름</span><input type="text" data-hx="n" value="' +
      esc(x.n) +
      '"></label><label class="hxf-f hxf-step"><span class="hxf-lab">단계 <span class="hint">예: 1, 1-2</span></span><input type="text" data-hx="step" value="' +
      esc(x.step) +
      '"></label></div><div class="hxf-f"><span class="hxf-lab">분류 <span class="hint">눌러서 고르거나 직접 적어요</span></span><div class="hx-r kwbox">' +
      HB_ORDER.map(function (c) {
        return '<button type="button" class="opt' + (x.cat === c ? ' on' : '') + '" data-hxcat="' + c + '">' + c + '</button>';
      }).join('') +
      '<input type="text" data-hx="cat" placeholder="직접 적기" value="' +
      esc(x.cat) +
      '"></div></div><label class="hxf-f"><span class="hxf-lab">내용 <span class="hint">효과를 그대로 적어요. 선택지가 있는 능력이면 여기 글은 용어 풀이로 아래에 작게 나와요</span></span><textarea data-hx="text">' +
      esc(x.text) +
      '</textarea></label>' +
      hxFxField('main', 'data-hx="fx"', (x.id && (cur.fx || {})['p:h:' + x.id]) || '') +
      '<div class="hxo-h">선택지 <span class="hint">여럿 중 하나를 고르는 능력(운명)이면 여기에 하나씩. 시트에서 카드를 눌러 골라요</span></div><div class="hxo-ed">' +
      (x.opts || [])
        .map(function (o) {
          return hxOptRow(o, (cur.fx || {})['p:h:' + x.id + ':' + o.id] || '');
        })
        .join('') +
      '</div><div class="hx-r"><button type="button" class="mini ghost" data-hxoadd="1">+ 선택지</button></div>' +
      '<div class="hx-r hxf-bar"><button class="mini" data-hxsave="1">저장</button><button class="mini ghost" data-hxcancel="1">그만두기</button>' +
      (x.id ? '<button class="mini ghost hxf-del" data-hxdel="' + esc(x.id) + '">이 능력 지우기</button>' : '') +
      '</div></div>'
    );
  }
  function hxFxBox(form, id) {
    if (id === 'main') return form;
    return [].filter.call(form.querySelectorAll('.hxo-row'), function (rw) {
      return rw.getAttribute('data-oid') === id;
    })[0];
  }
  function hxFxInput(form, id) {
    var box = hxFxBox(form, id);
    return box && box.querySelector(id === 'main' ? '[data-hx=fx]' : '[data-ho=fx]');
  }
  function hxFxAppend(inp, lines) {
    inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + lines.join('\n');
    inp.rows = Math.max(2, inp.value.split('\n').length);
  }
  /* 글에서 읽은 구문 가운데 칸에 아직 없는 줄만 붙인다. 붙인 줄 수 */
  function hxSuggest(form, id) {
    var inp = hxFxInput(form, id),
      text = hxFxBox(form, id).querySelector(id === 'main' ? '[data-hx=text]' : '[data-ho=text]').value,
      have = inp.value.split('\n'),
      add = D4EFxKo.passive(text, { loose: true }).filter(function (l) {
        return !D4EFx.parse(l, false).errs.length && have.indexOf(l) < 0;
      });
    if (add.length) hxFxAppend(inp, add);
    return add.length;
  }
  /* 구문 칸 아래 풀이를 지금 적힌 글대로 다시 그린다 */
  function hxExplain(form) {
    form.querySelectorAll('[data-hxex]').forEach(function (ex) {
      ex.innerHTML = pasFxExplain(ex.previousElementSibling.value);
    });
  }
  function hxOptMove(row, dir) {
    var other = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (other) row.parentNode.insertBefore(dir < 0 ? row : other, dir < 0 ? other : row);
  }
  function hxOptCopy(row) {
    var q = function (k) {
      return row.querySelector('[data-ho=' + k + ']').value;
    };
    row.insertAdjacentHTML('afterend', hxOptRow({ id: 'o' + Date.now().toString(36), n: '', flav: q('flav'), text: q('text') }, q('fx')));
    row.nextElementSibling.querySelector('[data-ho=n]').focus();
  }
  function hxFormClick(ev, form) {
    var t = ev.target,
      sg = t.closest('[data-hxsug]'),
      mv = t.closest('[data-hxomove]'),
      dup = t.closest('[data-hxodup]');
    if (!sg && !mv && !dup) return false;
    ev.preventDefault();
    if (mv) hxOptMove(mv.closest('.hxo-row'), +mv.getAttribute('data-hxomove'));
    if (dup) hxOptCopy(dup.closest('.hxo-row'));
    if (sg) {
      var n = hxSuggest(form, sg.getAttribute('data-hxsug'));
      sg.parentNode.querySelector('[data-hxsugmsg]').textContent = n
        ? n + '줄 넣었어요'
        : '글에서 읽어 낸 구문이 없어요. 「자주 쓰는 줄」 이나 「단추로 조합」 으로 넣어 보세요';
      hxExplain(form);
    }
    return true;
  }
  function hxFormTyped(ev, form) {
    var t = ev.target;
    if (t.hasAttribute('data-hxtpl') && t.value) {
      hxFxAppend(hxFxInput(form, t.getAttribute('data-hxtpl')), [t.value]);
      t.value = '';
    }
    if (t.getAttribute('data-ho') === 'n') t.closest('.hxo-row').querySelector('[data-hxosum]').textContent = t.value || '새 선택지';
    hxExplain(form);
  }
  /* 홈브류 고치기 칸의 누름 · 입력: 이 조각이 처리했으면 true(누름은 featBox 의 다른 처리로 넘기지 않는다) */
  function hxFormEvent(ev) {
    var form = ev.target.closest && ev.target.closest('.hxform');
    if (!form) return false;
    var built = D4EFxBuild.onEvent(ev, function (bid) {
      return hxFxInput(form, bid.slice(3));
    });
    if (built) {
      hxExplain(form);
      return true;
    }
    if (ev.type === 'click') return hxFormClick(ev, form);
    hxFormTyped(ev, form);
    return true;
  }
  function hxSaveFx(key, v) {
    cur.fx = cur.fx || {};
    if (v) cur.fx[key] = v;
    else delete cur.fx[key];
  }
  /* ── 조각 17_passive.js — 패시브 효과 · 홈브류 운명 ── */
  /* ---------- 패시브 효과 ----------
   * 지금 적용 중인 글로 된 효과(재주 · 글로만 된 특성 · 장비 속성 · 홈브류 · 조건부 보정)를 모아 묶음으로 보여 준다.
   * ch.pg = { groups:[{id,n}], at:{key:묶음}, hide:{key:1}, tx:{key:글}, nm:{묶음:이름}, cu:[{id,g,n,text}] } */
  var PAS_DEF = [
    ['feat', '재주'],
    ['feature', '클래스 · 종족 특성'],
    ['item', '장비'],
    ['hb', '홈브류'],
    ['cond', '조건부 보정']
  ];
  /* 개인 상태(2026-11-29 망령: "개인적인 건 개인 시트에 첨부, GM 아니어도 본인이 수정") — 시트의 st 칸. 구문 `부여 이름` 이 여기서 지속 · 칸 · 맵툴 동작을 읽는다 */
  var pstEditing = '';
  function pstSec(ch, mine) {
    if (!window.D4EStat) return '';
    var L = ch.st || [];
    if (!L.length && !mine) return '';
    return sec(
      'pst',
      '개인 상태 <span class="hint">' + L.length + ' · 이 캐릭터만의 상태(생명선 · 모드 …)</span>',
      D4EStat.pHtml(L, mine, pstEditing)
    );
  }
  function hxOptsHtml(ch, x, mine) {
    var po = hxOpt(x),
      ol = x.opts || [];
    if (!ol.length) return '';
    return (
      '<div class="hxo-g">' +
      ol
        .map(function (o, oi) {
          var on = po === o,
            fxv = (ch.fx || {})['p:h:' + x.id + ':' + o.id] || '';
          return (
            '<div class="hxo' +
            (on ? ' on' : '') +
            (mine ? ' can' : '') +
            '"' +
            (mine
              ? ' data-hxpick="' + esc(x.id) + '|' + esc(o.id) + '" title="' + (on ? '눌러서 고르기를 풀어요' : '눌러서 이 선택지로') + '"'
              : '') +
            '><div class="hxo-t"><i>' +
            (oi + 1) +
            '</i><b>' +
            esc(o.n) +
            '</b>' +
            (on ? '<span class="badge hxo-b">선택</span>' : '') +
            '</div>' +
            (o.flav ? '<p class="hxo-f">' + esc(o.flav) + '</p>' : '') +
            '<div class="hxo-x">' +
            esc(o.text || '').replace(/\n/g, '<br>') +
            '</div>' +
            (fxv ? '<div class="hxo-fx" title="자동화 구문">' + esc(fxv).replace(/\n/g, '<br>') + '</div>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  /* 캐릭터 홈브류 한 덩어리: 고정 능력은 이름 + 글, 선택지 있는 항목(운명)은 그 아래 카드로 바로 고르고, 본문(각주 · 용어 풀이)은 맨 아래 작게.
     edAttr = 고치기 단추 속성(만들기 칸 data-hxedit, 홈브류 탭 data-hxgo), form = 고치는 중인 항목 자리에 넣을 폼 */
  function hxPanel(ch, mine, edAttr, editing, form) {
    var L = ch.hbx || [];
    if (!L.length) return '';
    var fixed = L.filter(function (x) {
        return !(x.opts || []).length;
      }),
      opt = L.filter(function (x) {
        return (x.opts || []).length;
      });
    var edb = function (x) {
      return mine ? '<button class="mini ghost" ' + edAttr + '="' + esc(x.id) + '">고치기</button>' : '';
    };
    var one = function (x) {
      if (mine && editing === x.id && form) return form(x);
      if (!(x.opts || []).length)
        return (
          '<div class="hxp-i"><div class="hxp-n"><b>' +
          (x.step ? '<i class="hbs">' + esc(x.step) + '</i>' : '') +
          esc(x.n) +
          '</b>' +
          edb(x) +
          '</div><div class="hxp-t">' +
          esc(x.text || '').replace(/\n/g, '<br>') +
          '</div></div>'
        );
      var po = hxOpt(x);
      return (
        '<div class="hxp-o"><div class="hxp-n"><b>' +
        esc(x.n) +
        '</b><span class="hint">' +
        x.opts.length +
        '개 중 하나 · ' +
        (po ? '고른 것: <b class="hxp-pk">' + esc(po.n) + '</b>' : '아직 안 골랐어요') +
        (mine ? ' · 카드를 눌러 고르거나 풀어요' : '') +
        '</span>' +
        edb(x) +
        '</div>' +
        hxOptsHtml(ch, x, mine) +
        (x.text ? '<div class="hxp-note"><b>용어</b> ' + esc(x.text).replace(/\n/g, '<br>') + '</div>' : '') +
        '</div>'
      );
    };
    return (
      '<div class="hxp"><div class="hxp-hd"><i>✦</i>' +
      esc(ch.name || '') +
      ' 고유 능력<small>' +
      [fixed.length ? '능력 ' + fixed.length : '', opt.length ? '고르기 ' + opt.length : ''].filter(Boolean).join(' · ') +
      '</small></div><div class="hxp-bd">' +
      fixed.map(one).join('') +
      opt.map(one).join('') +
      '</div></div>'
    );
  }
  /* 선택지에 「무기 이름 [표시 이름]」 줄이 있으면 고를 때 주 무기를 바꿀지 묻는다 */
  function hxGear(x, oid) {
    if (!window.D4EFx || !cur) return;
    var t = (cur.fx || {})['p:h:' + x.id + ':' + oid],
      g = D4EFx.extras([t]).gear[0];
    if (!g) return;
    var e = db.get(g.id, 'Weapon') || db.byId[g.id];
    if (!e) {
      toast('무기 「' + g.id + '」 를 찾지 못했어요', true);
      return;
    }
    cur.eq = cur.eq || {};
    if (cur.eq.main === e.id) return;
    var cn = function (id) {
      var w = db.byId[id];
      return w ? nm(w) : '없음';
    };
    if (
      !confirm('이 선택지는 주 무기를 ' + nm(e) + (g.n ? '(「' + g.n + '」)' : '') + ' 로 바꿔요.\n지금 주 무기: ' + cn(cur.eq.main) + '\n바꿀까요?')
    )
      return;
    cur.eq.main = e.id;
    if (g.n) {
      cur.tr = cur.tr || {};
      cur.tr[e.id] = Object.assign({}, cur.tr[e.id] || {}, { n: g.n });
    }
    syncEquip();
  }
  function hxOpt(x) {
    var o = (x && x.opts) || [];
    for (var i = 0; i < o.length; i++) if (o[i].id === x.pick) return o[i];
    return null;
  }
  /* 카드 요약: 선택지가 있으면 고른 것의 글, 안 골랐으면 선택지 이름들 (본문이 각주뿐일 때 각주가 보이던 것) */
  function passiveList(ch, r) {
    var T = ch.tr || {},
      out = [],
      g = function (x) {
        return glossAuto ? gsub(String(x || '')) : String(x || '');
      },
      nmOf = function (e) {
        return (T[e.id] && T[e.id].n) || e.n;
      };
    ownedOf(r, 'Feat').forEach(function (e) {
      var t = T[e.id],
        d = (t && t.f && t.f['Short Description']) || g((e.sp || {})['Short Description'] || (e.sp || {})['Benefit'] || '');
      out.push({ key: 'f:' + e.id, g: 'feat', n: nmOf(e), text: d, el: e.id });
    });
    ['Class Feature', 'Racial Trait'].forEach(function (ty) {
      ownedOf(r, ty).forEach(function (e) {
        var sp = e.sp || {};
        var mkPas = window.D4EMarks && (D4EMarks.of(e.n) || {}).pas;
        /* 표식을 발동 단추로 거는 특성(자연의 분노)은 파워가 딸려 있어도 패시브에 올린다 */ if (
          !e.body ||
          ((sp['Powers'] || sp['_DisplayPowers']) && !mkPas) ||
          /^Choose /.test(e.n)
        )
          return;
        if (
          (e.r || []).some(function (x) {
            return x[0] === 'select';
          }) &&
          String(e.body).length < 90
        )
          return;
        out.push({
          key: 'c:' + e.id,
          g: 'feature',
          n: nmOf(e),
          text: (T[e.id] && (T[e.id].body || T[e.id].t)) || g(sp['Short Description'] || e.body),
          el: e.id
        });
      });
    });
    (r.worn || []).forEach(function (e) {
      if (e.t !== 'Magic Item') return;
      var sp = e.sp || {},
        parts = [];
      ['Property', 'Critical', 'Special'].forEach(function (k) {
        if (sp[k]) parts.push((k === 'Property' ? '' : (F_KO[k] || k) + ' ') + ((T[e.id] && T[e.id].f && T[e.id].f[k]) || g(sp[k])));
      });
      /* 아르마는 글이 없어도 자동화 구문(패시브)이 있으면 한 줄 — 그래야 맵툴 패시브 탭에 단추가 생긴다 */
      if (!parts.length && D4EArma.auto(e, 'pas')) parts.push(D4EArma.auto(e, 'pas'));
      if (parts.length) out.push({ key: 'i:' + e.id, g: 'item', n: nmOf(e), text: parts.join(' · '), el: e.id });
    });
    (ch.hbx || []).forEach(function (x) {
      out.push({ key: 'h:' + x.id, g: 'hb', n: x.n, text: x.text || '' });
      var po = hxOpt(x);
      if (po) out.push({ key: 'h:' + x.id + ':' + po.id, g: 'hb', n: x.n + ' — ' + po.n, text: po.text || '' });
    });
    (ch.hb || []).forEach(function (id) {
      var e = db.byId[id];
      if (!e || (e.t === 'Power' && e.sp && e.sp['Power Usage'])) return;
      var sp = e.sp || {};
      out.push({ key: 'h:' + id, g: 'hb', n: nmOf(e), text: e.body || sp['Benefit'] || sp['Effect'] || sp['Short Description'] || '', el: id });
    });
    Object.keys(r.breakdown).forEach(function (k) {
      r.breakdown[k].forEach(function (x) {
        if (!x.cond || !x.v) return;
        var se = db.byId[x.src];
        out.push({
          key: 'k:' + k + ':' + x.src,
          g: 'cond',
          n: (x.v > 0 ? '+' : '') + x.v + ' ' + (gloss(k) || k),
          see: signed(x.v) + ' ' + statLook(k)[0],
          text: g(x.cond) + (se ? ' (' + se.n + ')' : ''),
          el: se ? se.id : ''
        });
      });
    });
    return out;
  }
  function passiveGroups(ch, r) {
    var pg = ch.pg || {},
      at = pg.at || {},
      hide = pg.hide || {},
      tx = pg.tx || {},
      nm2 = pg.nm || {},
      groups = PAS_DEF.map(function (d) {
        return { id: d[0], n: nm2[d[0]] || d[1], items: [] };
      }).concat(
        (pg.groups || []).map(function (x) {
          return { id: x.id, n: x.n, items: [], custom: 1 };
        })
      );
    var by = {};
    groups.forEach(function (x) {
      by[x.id] = x;
    });
    var hidden = [];
    /* moved = 여기 있던 효과를 다른 묶음으로 옮겼다 → 비어도 자리를 보여 다시 끌어 놓을 수 있게 */
    passiveList(ch, r).forEach(function (it) {
      if (tx[it.key] != null) {
        it.orig = it.text;
        it.text = tx[it.key];
      }
      if (hide[it.key]) {
        hidden.push(it);
        return;
      }
      if (by[at[it.key]]) by[it.g].moved = 1;
      (by[at[it.key]] || by[it.g]).items.push(it);
    });
    (pg.cu || []).forEach(function (c) {
      var it = { key: 'u:' + c.id, n: c.n, text: c.text, cu: c.id };
      if (hide[it.key]) hidden.push(it);
      else (by[c.g] || groups[0]).items.push(it);
    });
    /* 끌어서 정한 순서(2026-11-24): go = 묶음 순서, io = 효과 순서. 목록에 없는 것은 원래 차례대로 뒤에 */
    var ord = function (arr, list, keyOf) {
      if (!list || !list.length) return arr;
      var ix = {};
      list.forEach(function (k, i) {
        ix[k] = i;
      });
      return arr
        .map(function (x, i) {
          return [x, ix[keyOf(x)] != null ? ix[keyOf(x)] : 1e6 + i];
        })
        .sort(function (p, q) {
          return p[1] - q[1];
        })
        .map(function (p) {
          return p[0];
        });
    };
    groups = ord(groups, pg.go, function (x) {
      return x.id;
    });
    groups.forEach(function (x) {
      x.items = ord(x.items, pg.io, function (it) {
        return it.key;
      });
    });
    return { groups: groups, hidden: hidden };
  }
  /* 12-05 망령 「패시브 편집 ui는 좀 잘 해봐 · 자동화 구문 추천기 · 목록도 있어야」: 구문 풀이 · 추천. 화면은 17_passive_ui.js */
  var PAS_MOD_KO = {
    hit: '명중',
    dmg: '피해',
    AC: 'AC',
    Fort: '인내',
    Reflex: '반사',
    Will: '의지',
    all: '모든 방어',
    ahit: '내 명중',
    admg: '내 피해'
  };
  var PAS_DUR_KO = {
    '내성': '내성 굴림으로 끝',
    '내다음턴끝': '내 다음 턴 끝까지',
    '내다음턴시작': '내 다음 턴 시작까지',
    '대상다음턴끝': '대상의 다음 턴 끝까지',
    '대상다음턴시작': '대상의 다음 턴 시작까지',
    '내턴끝': '이번 내 턴 끝까지',
    '조우': '조우 끝까지',
    '_man': '일어날 때까지'
  };
  /* 늘 켜진 보정 한 줄의 앞말: 방어만 바꾸면 「… 상대가 칠 때 → 내 방어」 */
  function pasModWhen(o) {
    var defense = o.m.every(function (x) {
      return !/^(hit|dmg|ahit|admg)$/.test(MODK_EN(x[0]));
    });
    if (!defense) return (o.c ? D4EFx.condLabel(o.c) + ' → ' : '언제나 → ') + '내 굴림에 ';
    return (o.c ? D4EFx.defenseWhen(o.c) + ' → ' : '언제나 → ') + '내 ';
  }
  function pasOpKo(o) {
    var who = o.to === 's' ? '나' : '대상',
      d = o.d ? ' · ' + (PAS_DUR_KO[o.d] || o.d) : '',
      sg = function (v) {
        return (v > 0 ? '+' : '') + v;
      };
    var mods =
      o.k === 'mod'
        ? o.m
            .map(function (x) {
              return (PAS_MOD_KO[MODK_EN(x[0])] || x[0]) + ' ' + sg(x[1]);
            })
            .join(', ')
        : '';
    if (o.k === 'mod' && o.w === 'p') return pasModWhen(o) + mods;
    if (o.k === 'mod') return who + ' ' + mods + d;
    if (o.k === 'give') return who + '에게 「' + o.n + '」' + d;
    if (o.k === 'st') return who + '에게 ' + o.s.join(', ') + d;
    if (o.k === 'etc') return who + ': ' + o.t + d;
    if (o.k === 'sv')
      return (
        who + ' 내성 굴림' + (o.b ? ' ' + sg(o.b) : '') + ' — 성공하면 ' + (o.s ? o.s.join(' · ') + ' 중' : '내성으로 끝나는 효과') + ' 하나가 끝나요'
      );
    if (o.k === 'trade') return who + ' 원기 1 소모 · 반죽음까지 피해 → 그 피해 + 서지값만큼 임시 HP';
    if (o.k === 'ally') return '아군에게도 쓸 수 있음 (' + o.a + ' · ' + o.r + ')';
    if (o.k === 'thp') return who + ' 임시 HP ' + o.v;
    if (o.k === 'heal') return who + ' 회복 ' + (o.sg ? (o.ns ? '' : '원기 1 소모 · ') + '서지값' + (o.v ? ' + ' + o.v : '') : o.v);
    if (o.k === 'mv') return o.m + ' ' + (o.v || '') + '칸 (' + who + ')';
    if (o.k === 'og') return who + ' 지속 피해 ' + o.n + (o.ty ? ' ' + o.ty : '') + d;
    if (o.k === 'note') return '메모: ' + o.t;
    if (o.k === 'dmg') return who + '에게 피해 ' + o.v + (o.ty ? ' ' + o.ty : '') + ' (굴림 없이)';
    if (o.k === 'stat') return '시트 수치 ' + (o.raw || '').replace(/^수치\s*/, '');
    if (o.k === 'grant') return '시트에 얻기: ' + (db.get(o.id) ? nm(db.get(o.id)) : o.id);
    if (o.k === 'gear') return '고를 때 주 무기를 ' + o.id + ' 로';
    if (o.k === 'morph') return '변형 무기 (' + o.cls + ')';
    if (o.k === 'half') return '빗나가도 절반 피해';
    return o.raw || o.k;
  }
  function MODK_EN(k) {
    return (
      {
        '명중': 'hit',
        '피해': 'dmg',
        'AC': 'AC',
        'ac': 'AC',
        '인내': 'Fort',
        '반사': 'Reflex',
        '의지': 'Will',
        '모든방어': 'all',
        '내명중': 'ahit',
        '내피해': 'admg'
      }[k] || k
    );
  }
  var PAS_WHEN_KO = {
    e: '발동 단추',
    p: '늘 켜짐',
    b: '처음 반죽음이 될 때',
    k: '내 공격으로 적이 반죽음이 될 때마다',
    i: '우선권 굴릴 때',
    h: '무기 공격이 명중하면',
    m: '무기 공격이 빗나가면',
    c: '무기 공격이 치명타면'
  };
  function pasFxExplain(have) {
    if (!have || !window.D4EFx) return '';
    var pr = D4EFx.parse(have, false);
    var rows = pr.ops.map(function (o) {
      return '<li><span class="pas-w w-' + o.w + '">' + (PAS_WHEN_KO[o.w] || o.w) + '</span>' + esc(pasOpKo(o)) + '</li>';
    });
    pr.errs.forEach(function (x) {
      rows.push('<li class="bad"><span class="pas-w">오류</span>' + x.line + '번째 줄: ' + esc(x.msg) + '</li>');
    });
    return rows.length ? '<ul class="pas-ex">' + rows.join('') + '</ul>' : '';
  }
  /* 한글 설명 글(팀 번역 · 직접 적은 글)에서 읽는 추천은 js/fx_ko.js(D4EFxKo) — 12-21 아르마 추천기와 표를 한 벌로 합침. 영어 원문 추천(D4EFx.suggest)과 합친다 */
  function pasSuggest(it, have, mk) {
    if (!window.D4EFx) return [];
    var el = it.el ? db.byId[it.el] : null,
      esp = (el && el.sp) || {},
      mkp = mk.pas(el && el.n),
      src =
        it.key.charAt(0) === 'i'
          ? [esp['Property'], esp['Critical'], esp['Special']].filter(Boolean).join(' ')
          : esp['Benefit'] || esp['Short Description'] || (el && el.body) || '',
      out = mkp ? mkp.split('\n') : src ? D4EFx.suggest({ Effect: src }, false) : [];
    if (!mkp)
      D4EFxKo.passive(it.text, { loose: true }).forEach(function (l) {
        if (out.indexOf(l) < 0) out.push(l);
      });
    /* 이미 적은 줄은 뺀다 — 「명중: 상태 감속」 처럼 때만 바꿔 적은 것도 같은 줄로 본다 */
    var bare = function (l) {
        return l.replace(/^[가-힣]+\s*[:：]\s*/, '').trim();
      },
      done = have.split('\n').map(bare);
    return out.filter(function (l) {
      return done.indexOf(bare(l)) < 0 && !D4EFx.parse(l, false).errs.length;
    });
  }
  /* 시트에 안 적어도 맵툴로 나가는 기본 구문: 표식류(js/marks.js)와 아르마. 아르마 것은 그 속성 줄(i:)에만 — 조건부 보정 줄(k:)에도 붙으면 같은 보정이 두 번 들어간다 */
  function pasAutoFx(it, mk) {
    var el = (it.el && db.byId[it.el]) || {};
    return mk.pas(el.n) || (it.key.charAt(0) === 'i' ? D4EArma.auto(el, 'pas') : '');
  }
  /* 효과가 조건 없는 수치뿐이라 시트 계산에 이미 다 들어간 것 */
  function pasSheetOnly(it) {
    var rr = ((it.el && db.byId[it.el]) || {}).r || [];
    return (
      rr.some(function (x) {
        return x[0] === 'statadd';
      }) &&
      rr.every(function (x) {
        return /^(statadd|statalias|textstring|grant)$/.test(x[0]) && !(x[1] || {}).condition;
      })
    );
  }
  /* 12-23 망령 「상시 패시브도 제대로 추천기나 조합단추 만든거임?」: 패시브 고치기의 구문 칸마다 「단추로 조합」(js/fx_build.js).
     눌러야 펴지고, 줄을 넣어 화면을 다시 그려도 펴 둔 칸(pasFxbOpen)은 펴진 채로 둔다. 조합기 것이면 true */
  var pasFxbOpen = '';
  function pasFxBuild(ev, box) {
    var t = ev.target;
    if (ev.type === 'click' && t.hasAttribute && t.hasAttribute('data-fxb-open')) pasFxbOpen = t.getAttribute('data-fxb-open');
    return D4EFxBuild.onEvent(ev, function (id) {
      return [].filter.call(box.querySelectorAll('[data-pasfx]'), function (x) {
        return 'p:' + x.getAttribute('data-pasfx') === id;
      })[0];
    });
  }
  /* GM 이 정하는 권한: gm 문서의 perm = { house, set, team, gloss, hb } — true 면 PL 도 할 수 있다 */
  var PERMS = [
    ['house', '하우스룰 · 자작 요소 만들고 고치기'],
    ['hb', '공용 홈브류 만들고 고치기'],
    ['set', '세팅(메이킹 룰) 고치기'],
    ['gloss', '용어집 고치기'],
    ['team', '팀 만들기 · 이름 바꾸기 · 지우기']
  ];
  var PERM_OF = { '하우스룰': 'house', '세팅': 'set', '용어집': 'gloss', '팀': 'team' };
  function perm(k) {
    var g = D4EHouse.gm();
    return !!(g.perm && g.perm[k]);
  }
  function isGM(k) {
    var g = D4EHouse.gm();
    return !g.hashes.length || !!ME.gm || perm(k || 'hb');
  }
  function renderGm() {
    var box = $('gmPanel');
    if (!box) return;
    var g = D4EHouse.gm(),
      real = !!ME.gm,
      open0 = !g.hashes.length;
    box.innerHTML =
      '<div class="bar"><strong>GM · 권한</strong><span class="hint">' +
      (g.hashes.length ? 'GM: ' + (g.names || []).map(esc).join(', ') : '아직 GM 이 없어요. 지금은 누구나 전부 고칠 수 있어요') +
      '</span><span class="sp"></span>' +
      (ME.hash && !real && open0 ? '<button class="mini" data-gm="add">내 서명을 GM 으로 등록</button>' : '') +
      (!ME.hash ? '<button class="mini ghost" data-gm="sign">서명하기</button>' : '') +
      '</div>' +
      (g.hashes.length
        ? '<div class="gmgrid"><div><b>GM 목록</b>' +
          (g.names || [])
            .map(function (n, i) {
              return (
                '<div class="gmrow"><span>' +
                esc(n) +
                (g.hashes[i] === ME.hash ? ' <span class="hint">(나)</span>' : '') +
                '</span>' +
                (real ? '<button class="mini ghost" data-gm="del" data-i="' + i + '">GM 풀기</button>' : '') +
                '</div>'
              );
            })
            .join('') +
          (real
            ? '<p class="hint">다른 사람을 GM 으로 올리려면 아래에서 골라요. 서명한 채로 사이트를 연 적이 있는 서명이 모두 나와요. 같은 이름이 여럿이면 비밀구가 다른 서명이에요(기기마다 다르게 서명한 경우) — 이름 뒤 네 글자로 가려요.</p><div class="gmrow"><select id="gmPick"><option value="">서명 고르기</option></select><button class="mini ghost" data-gm="promote">GM 으로 올리기</button></div>'
            : '') +
          '</div>' +
          '<div><b>PL 에게 허용할 것</b>' +
          PERMS.map(function (p) {
            return (
              '<label class="gmrow"><span>' +
              p[1] +
              '</span><input type="checkbox" data-perm="' +
              p[0] +
              '"' +
              (perm(p[0]) ? ' checked' : '') +
              (real ? '' : ' disabled') +
              '></label>'
            );
          }).join('') +
          '<p class="hint">' +
          (real ? '끄면 GM 만 할 수 있어요. 자기 시트를 고치고 올리는 것은 언제나 누구나 돼요.' : 'GM 만 바꿀 수 있어요.') +
          '</p></div></div>'
        : '');
    /* GM 으로 올릴 수 있는 서명: 접속 중인 서명 + 시트를 올린 서명 + 요청 · 답글을 적은 서명 (서명 해시가 남아 있는 곳들) */
    var pk = $('gmPick');
    if (pk) {
      var seenH = {},
        addOpt = function (hash, name, where) {
          if (!hash || !name || seenH[hash] || g.hashes.indexOf(hash) >= 0 || !$('gmPick')) return;
          seenH[hash] = 1;
          var o = document.createElement('option');
          o.value = hash + '|' + name;
          o.textContent = name + ' · ' + String(hash).slice(0, 4) + ' (' + where + ')';
          $('gmPick').appendChild(o);
        };
      if (window.D4EPresence && D4EPresence.signed)
        D4EPresence.signed().forEach(function (p) {
          addOpt(p.hash, p.name, '접속 중');
        });
      (REQS || []).forEach(function (d) {
        addOpt(d.byHash, d.by, '요청');
        (d.replies || []).forEach(function (r) {
          addOpt(r.byHash, r.by, '요청');
        });
      });
      if (D4EShare.ready()) {
        D4EShare.list(SIG_KIND)
          .then(function (rows) {
            rows.forEach(function (r) {
              addOpt(r.id, (r.data || {}).name, '서명');
            });
          })
          .catch(function () {});
        D4EShare.list(undefined, '', ['owner', 'ownerHash'])
          .then(function (rows) {
            rows.forEach(function (r) {
              var d = r.data || {};
              addOpt(d.ownerHash, d.owner, '시트');
            });
          })
          .catch(function () {});
      }
    }
    box.onclick = async function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-gm');
      if (!k) return;
      var g2 = D4EHouse.gm();
      try {
        if (k === 'sign') {
          openSign();
          return;
        }
        if (k === 'add') {
          if (g2.hashes.length || !ME.hash || !confirm('「' + ME.name + '」 서명을 GM 으로 등록할까요?')) return;
          await saveGm({ hashes: [ME.hash], names: [ME.name] });
        } else if (k === 'del') {
          if (!ME.gm) return;
          var i = +ev.target.getAttribute('data-i');
          if (
            !confirm(
              '「' + g2.names[i] + '」의 GM 을 풀까요?' + (g2.hashes.length === 1 ? '\nGM 이 아무도 없으면 누구나 전부 고칠 수 있게 돼요.' : '')
            )
          )
            return;
          var h = g2.hashes.slice(),
            nn = g2.names.slice();
          h.splice(i, 1);
          nn.splice(i, 1);
          await saveGm({ hashes: h, names: nn });
        } else if (k === 'promote') {
          if (!ME.gm) return;
          var v = ($('gmPick').value || '').split('|');
          if (!v[0]) return;
          await saveGm({ hashes: g2.hashes.concat([v[0]]), names: g2.names.concat([v.slice(1).join('|')]) });
        }
        renderGm();
      } catch (e) {
        alert('저장하지 못했어요: ' + e.message);
      }
    };
    box.onchange = async function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-perm');
      if (!k || !ME.gm) return;
      var g2 = D4EHouse.gm(),
        pm = Object.assign({}, g2.perm || {});
      pm[k] = ev.target.checked;
      try {
        await saveGm({ hashes: g2.hashes, names: g2.names, perm: pm });
        toast('권한을 바꿨어요');
      } catch (e) {
        alert('저장하지 못했어요: ' + e.message);
      }
      renderGm();
    };
  }
  function canGM(what) {
    var g = D4EHouse.gm();
    if (!g.hashes.length || ME.gm || perm(PERM_OF[what])) return true;
    alert((what || '이것') + '은(는) GM 만 고칠 수 있어요. GM 서명으로 들어와 주세요.');
    return false;
  }
  /* after: 서명이 없어 멈춘 일. 서명을 저장하면 이어서 한다 */
  var afterSign = null;
  function openSign(after) {
    afterSign = typeof after === 'function' ? after : null;
    var g = D4EHouse.gm(),
      o = localSign();
    $('sgName').value = (ME.acct && ME.name) || o.name || ME.name || '';
    $('sgSecret').value = ME.acct ? '' : o.secret || '';
    signWords();
    $('sgState').textContent = ME.hash ? '지금 서명: ' + ME.name + (ME.gm ? ' (GM)' : '') : '아직 서명하지 않았어요.';
    $('sgGm').textContent = g.hashes.length
      ? 'GM: ' + (g.names || []).join(', ')
      : '아직 GM 이 등록되지 않았어요. 서명한 뒤 「GM 으로 등록」을 누르면 이 서명이 GM 이 돼요.';
    $('sgGmAdd').hidden = !(ME.hash && (!g.hashes.length || ME.gm) && !ME.gm);
    $('sgGmDel').hidden = !ME.gm;
    $('signBox').hidden = false;
  }
  /* 계정에 붙은 서명이면 비밀구는 바꿔 붙일 때만 쓴다 */
  function signWords() {
    if (window.OM_DC) OM_DC.strip($('sgAcct'), { tab: true });
    $('sgHint').textContent = ME.acct
      ? '이 서명은 로그인한 계정에 붙어 있어서 어느 기기에서든 그대로예요. 비밀구는 예전에 쓰던 다른 서명으로 바꿔 붙일 때만 적으면 돼요.'
      : '이름과 비밀구로 자리를 구별해요. 같은 비밀구를 적은 브라우저가 같은 사람으로 통해요. 시트에는 비밀구가 아니라 그 해시만 적혀요.';
    $('sgSecret').placeholder = ME.acct ? '바꿔 붙일 때만' : '';
    $('sgClear').hidden = ME.acct;
  }
  async function saveGm(d) {
    var old = D4EHouse.gm();
    if (!d.perm && old.perm) d.perm = old.perm;
    d.at = Date.now();
    await D4EShare.put('gm', d, D4EHouse.CFG);
    D4EHouse.setGm(d);
    refreshSign();
    if (!$('signBox').hidden) openSign();
  }
  function wireSign() {
    if (window.OM_DC)
      OM_DC.onChange(async function () {
        await loadSign(true);
        if (window.D4EMon) D4EMon.reload();
        await D4EHouse.refresh();
        if (!$('signBox').hidden) openSign(afterSign);
      });
    /* signBtn2: 세션 노트의 창은 머리(signBtn)를 감추므로 저장 글 옆에 하나 더 둔다 */
    $('signBtn').onclick = $('signBtn2').onclick = function () {
      openSign();
    };
    $('sgClose').onclick = function () {
      afterSign = null;
      $('signBox').hidden = true;
    };
    $('sgSave').onclick = async function () {
      var n = $('sgName').value.trim(),
        sc = $('sgSecret').value;
      if (!n || (!sc && !ME.acct)) {
        alert(ME.acct ? '이름을 적어 주세요.' : '이름과 비밀구를 모두 적어 주세요.');
        return;
      }
      if (ME.acct) await OM_DC.sign('d4e', sc, n, true);
      if (sc) localStorage.setItem('d4e_sign', JSON.stringify({ name: n, secret: sc }));
      var next = afterSign;
      await loadSign(true);
      /* 처음 쓰는 곳이라 GM 을 등록할 수 있을 때만 창을 남긴다 */
      openSign();
      if ($('sgGmAdd').hidden || next) $('signBox').hidden = true;
      toast('「' + ME.name + '」(으)로 서명했어요' + (ME.gm ? ' (GM)' : ''));
      if (!$('tab-team').hidden) renderTeam();
      await syncDown(true);
      if (next && ME.hash) next();
    };
    $('sgClear').onclick = async function () {
      localStorage.removeItem('d4e_sign');
      await loadSign();
      openSign();
    };
    $('sgGmAdd').onclick = async function () {
      var g = D4EHouse.gm();
      if (g.hashes.length && !ME.gm) return;
      if (!confirm('「' + ME.name + '」 서명을 GM 으로 등록할까요?')) return;
      try {
        await saveGm({ hashes: g.hashes.concat([ME.hash]), names: (g.names || []).concat([ME.name]), at: Date.now() });
      } catch (e) {
        alert('등록하지 못했어요: ' + e.message);
      }
    };
    $('sgGmDel').onclick = async function () {
      var g = D4EHouse.gm(),
        i = g.hashes.indexOf(ME.hash);
      if (i < 0 || !confirm('이 서명의 GM 등록을 풀까요?')) return;
      var h = g.hashes.slice(),
        nn = (g.names || []).slice();
      h.splice(i, 1);
      nn.splice(i, 1);
      try {
        await saveGm({ hashes: h, names: nn, at: Date.now() });
      } catch (e) {
        alert(e.message);
      }
    };
  }

  /* ── 조각 17_passive_ui.js — 패시브 효과 화면: 끌어 옮기기 · 눌러 고치기 ── */
  /* 12-27 망령 「편집 기능 따로 안 누르고 그냥 드래그로 그룹 이동에 구문도 클릭하면 자연스럽게 수정」: 묶음 편집 화면을 없애고 보는 화면에서 바로 고친다.
   * 줄을 끌면 순서 · 묶음이 바뀌고(마우스는 줄 아무 데나, 손가락은 ⠿), ⠿ 를 누르면 메뉴, 구문 · 설명 글 · 묶음 이름은 누른 자리가 그대로 입력 칸이 된다.
   * pasEd = 지금 펴 둔 칸 { k: 'fx' 구문 | 'tx' 설명 글 | 'nm' 직접 적은 효과 이름 | 'gn' 묶음 이름, id, v: 아직 저장 안 한 글 } */
  var pasEd = null,
    pasHidOpen = false,
    pasTimer = 0,
    pasDirty = false,
    pasPressed = false,
    pasDragged = false;
  var PAS_ADD_TIP = '맵툴에서 저절로 처리할 구문을 적어요';

  /* ---------- 그리기 ---------- */
  function pasIs(k, id) {
    return !!pasEd && pasEd.k === k && pasEd.id === id;
  }
  function pasSpot(k, id) {
    return ' data-pased="' + k + ':' + esc(id) + '" role="button" tabindex="0"';
  }
  function pasGripHtml(spec, name) {
    return (
      '<button type="button" class="pas-grip" data-pasgrip="' +
      esc(spec) +
      '" title="끌어서 옮기기 · 누르면 메뉴" aria-label="' +
      esc(name) +
      ' 옮기기 · 메뉴">⠿</button>'
    );
  }
  function pasInput(k, id, val, attrs) {
    return (
      '<input type="text" class="pas-in" data-pasin="' + k + ':' + esc(id) + '" value="' + esc(pasEd.v != null ? pasEd.v : val) + '"' + attrs + '>'
    );
  }
  function pasArea(k, id, val, attrs) {
    var v = pasEd.v != null ? pasEd.v : val;
    return (
      '<textarea class="pas-in" data-pasin="' + k + ':' + esc(id) + '" rows="' + v.split('\n').length + '"' + attrs + '>' + esc(v) + '</textarea>'
    );
  }
  /* 펴 둔 구문 칸: 글 칸 + 바로 바뀌는 풀이 + 추천 · 자주 쓰는 줄 · 단추로 조합 */
  function pasFxEditor(it, have, mk) {
    var key = it.key,
      sug = pasSuggest(it, have, mk);
    return (
      '<div class="pas-ed">' +
      pasArea('fx', key, have, ' data-pasfx="' + esc(key) + '" spellcheck="false" placeholder="한 줄에 하나 · 예) 보정 AC+1,반사+1 자신"') +
      '<div class="pas-live">' +
      pasFxExplain(pasEd.v != null ? pasEd.v : have) +
      '</div>' +
      (!have && pasSheetOnly(it) ? '<p class="hint">이 수치는 시트 계산에 이미 들어가 있어요. 보통은 구문이 필요 없어요.</p>' : '') +
      '<div class="pas-tools">' +
      sug
        .map(function (l) {
          return (
            '<button type="button" class="pas-chip" data-pasdo="line" data-v="' +
            esc(l) +
            '" title="설명 글에서 읽은 추천 줄">＋ ' +
            esc(l) +
            '</button>'
          );
        })
        .join('') +
      D4EFxKo.tplSelect('data-pastpl="' + esc(key) + '"') +
      (pasFxbOpen === 'p:' + key ? D4EFxBuild.html('p:' + key, 'pas') : D4EFxBuild.opener('p:' + key, 'pas')) +
      '<button type="button" class="pas-link" data-pasdo="help">구문 설명</button>' +
      '<button type="button" class="pas-link pas-done" data-pasdo="done">완료</button></div></div>'
    );
  }
  function pasFxCell(ch, it, mine, mk) {
    if (!window.D4EFx) return '';
    var have = (ch.fx || {})['p:' + it.key] || '',
      auto = have ? '' : pasAutoFx(it, mk),
      n;
    if (mine && pasIs('fx', it.key)) return pasFxEditor(it, have, mk);
    if (have || auto)
      return (
        '<div class="pas-fx"' +
        (mine ? pasSpot('fx', it.key) + ' title="눌러서 구문 고치기"' : '') +
        '>' +
        (auto ? '<span class="pas-lab">기본값</span>' : '') +
        pasFxExplain(have || auto) +
        '</div>'
      );
    if (!mine) return '';
    n = pasSheetOnly(it) ? 0 : pasSuggest(it, have, mk).length;
    return (
      '<button type="button" class="pas-add' +
      (n ? ' sug' : '') +
      '" data-pased="fx:' +
      esc(it.key) +
      '" title="' +
      PAS_ADD_TIP +
      '">＋ 자동화' +
      (n ? ' · 추천 ' + n : '') +
      '</button>'
    );
  }
  function pasTextCell(it, mine) {
    var t = esc(it.text || '').replace(/\n/g, '<br>');
    if (!mine) return '<div class="pas-t">' + t + '</div>';
    if (pasIs('tx', it.key)) return pasArea('tx', it.key, it.text || '', ' placeholder="설명"');
    return '<div class="pas-t"' + pasSpot('tx', it.key) + ' title="눌러서 설명 글 고치기">' + (t || '<span class="hint">설명 적기</span>') + '</div>';
  }
  function pasNameCell(it, mine) {
    if (mine && it.cu) {
      if (pasIs('nm', it.key)) return pasInput('nm', it.key, it.n, ' placeholder="이름"');
      return '<b class="pas-n"' + pasSpot('nm', it.key) + ' title="눌러서 이름 고치기">' + esc(it.n) + '</b>';
    }
    return '<b class="pas-n"' + (mine && it.el ? ' data-el="' + esc(it.el) + '" title="눌러서 원문 보기"' : '') + '>' + esc(it.see || it.n) + '</b>';
  }
  /* 「따로 단추」: 맵툴 토큰에 이 효과만 자기 버튼으로. 꺼져 있을 때는 줄에 올렸을 때만 흐리게 */
  function pasSoloHtml(on, attr, label, tip, mine) {
    if (!mine) return on ? '<small class="pas-solo on">' + label + '</small>' : '';
    return (
      '<button type="button" class="pas-solo' +
      (on ? ' on' : '') +
      '" ' +
      attr +
      ' aria-pressed="' +
      on +
      '" title="' +
      tip +
      '">' +
      label +
      '</button>'
    );
  }
  function pasRow(ch, it, g, mine, mk) {
    var pg = ch.pg || {},
      whole = !!(pg.soloG || {})[g.id],
      on = !!(pg.solo || {})[it.key];
    return (
      '<div class="pasl" data-pasit="' +
      esc(it.key) +
      '"' +
      (!mine && it.el ? ' data-el="' + esc(it.el) + '"' : '') +
      '>' +
      (mine ? pasGripHtml('i:' + it.key, it.n) : '') +
      pasNameCell(it, mine) +
      '<div class="pas-b">' +
      pasTextCell(it, mine) +
      pasFxCell(ch, it, mine, mk) +
      '</div>' +
      (whole ? '' : pasSoloHtml(on, 'data-passolo="' + esc(it.key) + '"', '따로 단추', '맵툴 토큰에 이 효과만 자기 버튼으로 내보내기', mine)) +
      '</div>'
    );
  }
  function pasGroupHead(ch, g, mine) {
    var on = !!((ch.pg || {}).soloG || {})[g.id],
      name = !mine
        ? '<b>' + esc(g.n) + '</b>'
        : pasIs('gn', g.id)
          ? pasInput('gn', g.id, g.n, ' placeholder="묶음 이름"')
          : '<b' + pasSpot('gn', g.id) + ' title="눌러서 묶음 이름 고치기">' + esc(g.n) + '</b>';
    return (
      '<div class="pasg-h">' +
      (mine ? pasGripHtml('g:' + g.id, g.n) : '') +
      name +
      '<span class="hint">' +
      (g.items.length || '비어 있음') +
      '</span><span class="sp"></span>' +
      (mine ? '<button type="button" class="pas-add" data-pasdo="add" data-v="' + esc(g.id) + '">＋ 직접 적기</button>' : '') +
      pasSoloHtml(on, 'data-passolog="' + esc(g.id) + '"', '모두 따로 단추', '이 묶음의 효과를 하나하나 자기 버튼으로 내보내기', mine) +
      '</div>'
    );
  }
  /* 맨 아래 자리: 누르면 새 묶음 · 숨긴 것 보기, 효과를 끌어다 놓으면 새 묶음으로 · 숨기기 */
  function pasDock(hidden) {
    return (
      '<div class="pas-dock"><button type="button" data-pasdo="gadd" data-pasdrop="new">＋ 새 묶음</button><button type="button" data-pasdo="hid" data-pasdrop="hide" aria-expanded="' +
      pasHidOpen +
      '">숨긴 것 ' +
      hidden.length +
      '</button></div>' +
      (pasHidOpen && hidden.length
        ? '<div class="pas-hid">' +
          hidden
            .map(function (it) {
              return (
                '<button type="button" class="pas-chip" data-pasdo="show" data-v="' +
                esc(it.key) +
                '" title="눌러서 다시 보이기">↩ ' +
                esc(it.n) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '')
    );
  }
  function passiveHtml(ch, r) {
    var mine = ch === cur,
      P = passiveGroups(ch, r),
      mk = markPlan(ch, r),
      n = 0;
    var h = P.groups
      .map(function (g) {
        n += g.items.length;
        if (!g.items.length && !(mine && (g.custom || g.moved))) return '';
        return (
          '<div class="pasg" data-pasg="' +
          esc(g.id) +
          '">' +
          pasGroupHead(ch, g, mine) +
          g.items
            .map(function (it) {
              return pasRow(ch, it, g, mine, mk);
            })
            .join('') +
          '</div>'
        );
      })
      .join('');
    return { html: '<div class="pas' + (mine ? ' mine' : '') + '">' + h + (mine ? pasDock(P.hidden) : '') + '</div>', n: n };
  }

  /* ---------- 저장 · 다시 그리기 ---------- */
  function pasItem(key) {
    var P = passiveGroups(cur, res),
      all = P.hidden;
    P.groups.forEach(function (g) {
      all = all.concat(g.items);
    });
    return all.filter(function (it) {
      return it.key === key;
    })[0];
  }
  function pasCustom(key) {
    return ((cur.pg || {}).cu || []).filter(function (c) {
      return 'u:' + c.id === key;
    })[0];
  }
  function pasPutFx(key, v) {
    var k = 'p:' + key,
      t = v
        .replace(/\r/g, '')
        .replace(/\n{2,}/g, '\n')
        .trim();
    cur.fx = cur.fx || {};
    if (t === (cur.fx[k] || '')) return false;
    if (t) cur.fx[k] = t;
    else delete cur.fx[k];
    return true;
  }
  function pasPutText(key, v) {
    var c = pasCustom(key),
      it = pasItem(key);
    if (!it || v === (it.text || '')) return false;
    if (c) c.text = v;
    else if (it.orig === v) delete cur.pg.tx[key];
    else (cur.pg.tx = cur.pg.tx || {})[key] = v;
    return true;
  }
  function pasPutGroupName(id, v) {
    var own = (cur.pg.groups || []).filter(function (x) {
        return x.id === id;
      })[0],
      now = own ? own.n : (cur.pg.nm || {})[id] || '';
    if (v.trim() === now) return false;
    if (own) own.n = v.trim() || own.n;
    else (cur.pg.nm = cur.pg.nm || {})[id] = v.trim();
    return true;
  }
  var PAS_PUT = {
    fx: pasPutFx,
    tx: pasPutText,
    gn: pasPutGroupName,
    nm: function (key, v) {
      var c = pasCustom(key);
      if (!c || !v.trim() || c.n === v.trim()) return false;
      c.n = v.trim();
      return true;
    }
  };
  /* 입력 칸의 글을 시트에 적는다. 바뀐 것이 있으면 true */
  function pasCommit(inp) {
    var a = inp.getAttribute('data-pasin'),
      i = a.indexOf(':');
    cur.pg = cur.pg || {};
    var hit = PAS_PUT[a.slice(0, i)](a.slice(i + 1), inp.value);
    if (pasEd) delete pasEd.v;
    if (hit) saveChars();
    return hit;
  }
  /* 다시 그려도 치던 칸 · 커서 자리 · 펴 둔 조합기는 그대로. full = 시트 수치까지 다시 계산 */
  function pasPaint(full) {
    clearTimeout(pasTimer);
    full = full || pasDirty;
    pasDirty = false;
    var box = $('sheet').querySelector('.pas'),
      inp = box && box.querySelector('.pas-in'),
      fxb = box && box.querySelector('.fxb'),
      sel = inp && inp === document.activeElement ? [inp.getAttribute('data-pasin'), inp.selectionStart, inp.selectionEnd] : null;
    if (full || !box) rebuild();
    else {
      box.outerHTML = passiveHtml(cur, res).html;
      pasWire($('sheet').querySelector('.pas'));
    }
    box = $('sheet').querySelector('.pas');
    if (!box) return;
    var nf = box.querySelector('.fxb'),
      ni = box.querySelector('.pas-in');
    if (nf && fxb && nf.getAttribute('data-fxb') === fxb.getAttribute('data-fxb')) nf.replaceWith(fxb);
    else if (nf) D4EFxBuild.init(box);
    if (sel && ni && ni.getAttribute('data-pasin') === sel[0]) {
      ni.focus({ preventScroll: true });
      ni.setSelectionRange(sel[1], sel[2]);
    }
  }
  /* 누르는 도중에 다시 그리면 누른 것이 사라져 두 번 눌러야 한다 → 손을 뗀 다음에 그린다 */
  function pasSoon(full) {
    pasDirty = pasDirty || !!full;
    clearTimeout(pasTimer);
    pasTimer = setTimeout(function () {
      if (pasPressed) pasSoon();
      else pasPaint();
    }, 40);
  }
  function pasOpen(k, id) {
    var old = $('sheet').querySelector('.pas .pas-in'),
      hit = old && pasCommit(old);
    pasEd = { k: k, id: id };
    pasPaint(hit);
    var inp = $('sheet').querySelector('.pas .pas-in');
    if (!inp) return;
    inp.focus({ preventScroll: true });
    inp.setSelectionRange(inp.value.length, inp.value.length);
    inp.scrollIntoView({ block: 'nearest' });
  }
  function pasClose(save) {
    var inp = $('sheet').querySelector('.pas .pas-in');
    var hit = inp && save && pasCommit(inp);
    /* 되돌리기: 칸이 사라질 때 브라우저가 change 를 보내도 저장되지 않게 */
    if (inp && !save) inp.removeAttribute('data-pasin');
    pasEd = null;
    pasSoon(hit);
  }

  /* ---------- 하는 일 ---------- */
  function pasToggle(k, id) {
    var o = (cur.pg[k] = cur.pg[k] || {});
    if (o[id]) delete o[id];
    else o[id] = 1;
  }
  function pasNewId(p) {
    return p + Date.now().toString(36);
  }
  function pasNewGroup(key) {
    var id = pasNewId('g');
    (cur.pg.groups = cur.pg.groups || []).push({ id: id, n: '새 묶음' });
    if (key) pasMove('i', key, { g: id });
    pasOpen('gn', id);
    var inp = $('sheet').querySelector('.pas .pas-in');
    if (inp) inp.select();
  }
  /* 묶음만 없앤다 — 안에 있던 효과는 원래 묶음으로 돌아간다 */
  function pasDropGroup(id) {
    var pg = cur.pg;
    pg.groups = (pg.groups || []).filter(function (x) {
      return x.id !== id;
    });
    Object.keys(pg.at || {}).forEach(function (k) {
      if (pg.at[k] === id) delete pg.at[k];
    });
  }
  /* 단추 · 메뉴가 하는 일. true 를 돌려주면 저장하고 다시 그린다 */
  var PAS_DO = {
    line: function (v, inp) {
      inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + v;
      return pasCommit(inp);
    },
    done: function () {
      pasClose(true);
    },
    help: function () {
      var tb = document.querySelector('[data-btab="자동화"]');
      if (!tb) return toast('「고르기」 의 「자동화」 탭에 모든 구문 설명이 있어요');
      tb.click();
      tb.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    add: function (gid) {
      var id = pasNewId('u');
      (cur.pg.cu = cur.pg.cu || []).push({ id: id, g: gid, n: '새 효과', text: '' });
      saveChars();
      pasOpen('nm', 'u:' + id);
      var inp = $('sheet').querySelector('.pas .pas-in');
      if (inp) inp.select();
    },
    gadd: function () {
      pasNewGroup('');
    },
    hid: function () {
      pasHidOpen = !pasHidOpen;
      return true;
    },
    hide: function (key) {
      (cur.pg.hide = cur.pg.hide || {})[key] = 1;
      toast('숨겼어요. 맨 아래 「숨긴 것」 에서 다시 꺼낼 수 있어요');
      return true;
    },
    show: function (key) {
      delete (cur.pg.hide || {})[key];
      return true;
    },
    reset: function (key) {
      delete (cur.pg.tx || {})[key];
      return true;
    },
    del: function (key) {
      cur.pg.cu = (cur.pg.cu || []).filter(function (c) {
        return 'u:' + c.id !== key;
      });
      return true;
    },
    solo: function (key) {
      pasToggle('solo', key);
      return true;
    },
    solog: function (gid) {
      pasToggle('soloG', gid);
      return true;
    },
    edit: function (key) {
      pasOpen('fx', key);
    },
    rename: function (gid) {
      pasOpen('gn', gid);
    },
    gdel: function (gid) {
      pasDropGroup(gid);
      return true;
    },
    'new': pasNewGroup
  };
  function pasDo(act, v, inp) {
    cur.pg = cur.pg || {};
    if (PAS_DO[act](v, inp) !== true) return;
    saveChars();
    pasPaint(true);
  }

  /* ⠿ 를 눌렀을 때의 메뉴: 끌기 어려운 휴대폰 · 자판에서도 같은 일을 할 수 있게 */
  function pasMenuRows(kind, id) {
    var P = passiveGroups(cur, res),
      pg = cur.pg || {},
      check = function (on) {
        return on ? ' ✓' : '';
      };
    if (kind === 'g')
      return [
        ['step', '위로', -1],
        ['step', '아래로', 1],
        ['rename', '이름 고치기'],
        ['add', '여기에 직접 적기'],
        ['solog', '모두 따로 단추' + check((pg.soloG || {})[id])]
      ].concat(
        (pg.groups || []).some(function (x) {
          return x.id === id;
        })
          ? [['gdel', '묶음 없애기']]
          : []
      );
    var it = pasItem(id),
      here = P.groups.filter(function (g) {
        return g.items.some(function (x) {
          return x.key === id;
        });
      })[0];
    return [
      ['step', '위로', -1],
      ['step', '아래로', 1],
      ['edit', '자동화 구문'],
      ['solo', '따로 단추' + check((pg.solo || {})[id])]
    ]
      .concat(it && it.orig != null && !it.cu ? [['reset', '원래 설명으로']] : [], [['hide', '숨기기']], it && it.cu ? [['del', '지우기']] : [])
      .concat(
        [['', '묶음으로 옮기기']],
        P.groups
          .filter(function (g) {
            return g !== here;
          })
          .map(function (g) {
            return ['to', g.n, g.id];
          }),
        [['new', '＋ 새 묶음']]
      );
  }
  function pasMenu(spec, anchor) {
    var kind = spec.charAt(0),
      id = spec.slice(2),
      rows = pasMenuRows(kind, id),
      box = document.createElement('div');
    picMenuClose();
    box.className = 'picmenu pasmenu';
    box.innerHTML = rows
      .map(function (m, i) {
        return m[0] ? '<button type="button" data-i="' + i + '">' + esc(m[1]) + '</button>' : '<small>' + esc(m[1]) + '</small>';
      })
      .join('');
    box.onclick = function (ev) {
      var b = ev.target.closest('[data-i]'),
        m = b && rows[+b.getAttribute('data-i')];
      if (!m) return;
      picMenuClose();
      if (m[0] === 'step') pasMove(kind, id, null, m[2]);
      else if (m[0] === 'to') pasMove(kind, id, { g: m[2] });
      else pasDo(m[0], id);
    };
    popOpen(box, anchor);
  }

  /* ---------- 끌어 옮기기 (마우스 · 손가락 같은 코드) ---------- */
  /* 어디에 놓을지: { el: 표시할 요소, mark: 표시 방식, drop: 'new' | 'hide' } 또는 { el, mark, g, i, after }. 묶음 사이 틈에서는 앞의 자리를 그대로 쓴다(undefined) */
  function pasTarget(kind, x, y) {
    var at = document.elementFromPoint(x, y),
      box = at && at.closest('.pas.mine');
    if (!box) return null;
    var dock = at.closest('[data-pasdrop]'),
      gp = at.closest('[data-pasg]'),
      it = at.closest('[data-pasit]');
    if (dock && kind === 'i') return { el: dock, mark: 'pas-into', drop: dock.getAttribute('data-pasdrop') };
    if (!gp) return undefined;
    /* 효과를 묶음 제목에 놓으면 맨 앞, 빈 묶음에 놓으면 그 안으로 */
    var row = kind === 'g' ? gp : it || gp.querySelector('[data-pasit]');
    if (!row) return { el: gp, mark: 'pas-into', g: gp.getAttribute('data-pasg'), i: null, after: true };
    var rc = row.getBoundingClientRect(),
      after = y > rc.top + rc.height / 2;
    return {
      el: row,
      mark: after ? 'pas-over-b' : 'pas-over',
      g: gp.getAttribute('data-pasg'),
      i: kind === 'i' ? row.getAttribute('data-pasit') : null,
      after: after
    };
  }
  function pasMark(t) {
    [].forEach.call(document.querySelectorAll('.pas-over,.pas-over-b,.pas-into'), function (x) {
      x.classList.remove('pas-over', 'pas-over-b', 'pas-into');
    });
    if (t) t.el.classList.add(t.mark);
  }
  function pasGhost(src, x, y) {
    var rc = src.getBoundingClientRect(),
      g = src.cloneNode(true);
    g.className += ' pas-ghost';
    g.style.width = rc.width + 'px';
    g.style.left = rc.left + 'px';
    g.style.top = rc.top + 'px';
    document.body.appendChild(g);
    return {
      to: function (nx, ny) {
        g.style.transform = 'translate(' + (nx - x) + 'px,' + (ny - y) + 'px)';
      },
      end: function () {
        g.remove();
      }
    };
  }
  /* 화면 위아래 끝에 가져가면 저절로 굴러간다 */
  function pasAutoScroll(d) {
    var top = 90,
      low = window.innerHeight - 60,
      v = d.y < top ? (d.y - top) / 5 : d.y > low ? (d.y - low) / 4 : 0;
    if (v) {
      window.scrollBy(0, Math.max(-18, Math.min(18, v)));
      pasDragTo(d);
    }
    d.raf = requestAnimationFrame(function () {
      pasAutoScroll(d);
    });
  }
  function pasDragTo(d) {
    var t = pasTarget(d.kind, d.x, d.y);
    d.ghost.to(d.x, d.y);
    if (t === undefined) return;
    d.to = t;
    pasMark(t);
  }
  function pasDrop(d) {
    var t = d.to;
    if (!t) return;
    cur.pg = cur.pg || {};
    if (t.drop) pasDo(t.drop, d.id);
    else pasMove(d.kind, d.id, { g: t.g, i: t.i, after: t.after });
  }
  function pasDragStart(ev) {
    var grip = ev.target.closest('[data-pasgrip]'),
      row = ev.target.closest('[data-pasit]'),
      head = ev.target.closest('.pasg-h'),
      free = ev.pointerType !== 'touch' && !ev.target.closest('input,textarea,select,.pas-ed,.pas-solo,.pas-dock') && (row || head);
    if (ev.button || !ev.isPrimary || (!grip && !free)) return;
    var src = row || head,
      kind = row ? 'i' : 'g',
      d = {
        kind: kind,
        id: row ? row.getAttribute('data-pasit') : head.closest('[data-pasg]').getAttribute('data-pasg'),
        x: ev.clientX,
        y: ev.clientY
      },
      x0 = d.x,
      y0 = d.y;
    var move = function (e) {
      if (e.pointerId !== ev.pointerId) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (!d.ghost) {
        if (Math.abs(d.x - x0) + Math.abs(d.y - y0) < 6) return;
        d.ghost = pasGhost(src, x0, y0);
        src.classList.add('pas-src');
        document.body.classList.add('pas-dragging');
        pasAutoScroll(d);
      }
      e.preventDefault();
      pasDragTo(d);
    };
    var end = function (e) {
      if (e.type === 'keydown' && e.key !== 'Escape') return;
      if (e.pointerId != null && e.pointerId !== ev.pointerId) return;
      document.removeEventListener('pointermove', move);
      ['pointerup', 'pointercancel', 'keydown'].forEach(function (n) {
        document.removeEventListener(n, end);
      });
      if (!d.ghost) return;
      cancelAnimationFrame(d.raf);
      d.ghost.end();
      src.classList.remove('pas-src');
      document.body.classList.remove('pas-dragging');
      pasMark(null);
      /* 놓을 때 따라오는 click 이 칸을 열지 않게 */
      pasDragged = true;
      setTimeout(function () {
        pasDragged = false;
        if (e.type === 'pointerup') pasDrop(d);
      }, 0);
    };
    document.addEventListener('pointermove', move, { passive: false });
    ['pointerup', 'pointercancel', 'keydown'].forEach(function (n) {
      document.addEventListener(n, end);
    });
  }

  /* ---------- 누르기 · 치기 ---------- */
  function pasClick(ev, box) {
    var t = ev.target,
      inp = box.querySelector('.pas-in'),
      at = function (k) {
        var e = t.closest('[data-' + k + ']');
        return e && [e.getAttribute('data-' + k), e];
      },
      hit;
    if (pasDragged || t.closest('.pas-in') || pasFxBuild(ev, box)) return true;
    if ((hit = at('pasgrip'))) pasMenu(hit[0], hit[1]);
    else if ((hit = at('passolo'))) pasDo('solo', hit[0]);
    else if ((hit = at('passolog'))) pasDo('solog', hit[0]);
    else if ((hit = at('pasdo'))) pasDo(hit[0], hit[1].getAttribute('data-v'), inp);
    else if ((hit = at('pased'))) pasOpen(hit[0].slice(0, 2), hit[0].slice(3));
    else return false;
    return true;
  }
  function pasKey(ev) {
    var inp = ev.target.closest('.pas-in'),
      spot = ev.target.closest('[data-pased]');
    if (inp && ev.key === 'Escape') pasClose(false);
    else if (inp && ev.key === 'Enter' && !ev.isComposing && (inp.tagName === 'INPUT' || ev.ctrlKey || ev.metaKey)) pasClose(true);
    else if (!inp && spot && spot.tagName !== 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) spot.click();
    else return;
    ev.preventDefault();
  }
  function pasInputEvent(ev, box) {
    var inp = ev.target.closest('.pas-in');
    if (!inp) return pasFxBuild(ev, box);
    if (pasEd) pasEd.v = inp.value;
    if (inp.tagName === 'TEXTAREA') pasFit(inp);
    var live = box.querySelector('.pas-live');
    if (live) live.innerHTML = pasFxExplain(inp.value);
  }
  function pasChange(ev, box) {
    var t = ev.target;
    ev.stopPropagation();
    if (pasFxBuild(ev, box)) return;
    if (t.hasAttribute('data-pastpl') && t.value) pasDo('line', t.value, box.querySelector('.pas-in'));
    else if (t.hasAttribute('data-pasin') && pasCommit(t)) pasSoon(true);
  }
  function pasFit(inp) {
    inp.style.height = 'auto';
    inp.style.height = inp.scrollHeight + 2 + 'px';
  }
  function pasWire(box) {
    if (!box || !box.classList.contains('mine')) return;
    box.addEventListener('click', function (ev) {
      if (pasClick(ev, box)) ev.stopPropagation();
    });
    box.addEventListener('pointerdown', pasDragStart);
    box.addEventListener('keydown', pasKey);
    box.addEventListener('input', function (ev) {
      pasInputEvent(ev, box);
    });
    box.addEventListener('change', function (ev) {
      pasChange(ev, box);
    });
    [].forEach.call(box.querySelectorAll('textarea.pas-in'), pasFit);
  }
  /* 칸 바깥을 누르면 저장하고 닫는다 */
  document.addEventListener(
    'pointerdown',
    function (ev) {
      pasPressed = true;
      if (pasEd && !ev.target.closest('.pas-ed,.pas-in,.picmenu')) pasClose(true);
    },
    true
  );
  ['pointerup', 'pointercancel'].forEach(function (n) {
    document.addEventListener(
      n,
      function () {
        pasPressed = false;
      },
      true
    );
  });
  /* ── 조각 18_team.js — 팀 ── */
  /* ---------- 팀 ---------- */
  var teamView = localStorage.getItem('d4e_team') || '';
  function teamOptions(sel, val, withNone) {
    var T = D4EHouse.teams();
    sel.innerHTML = withNone ? '<option value="">(팀 없음)</option>' : '';
    Object.keys(T)
      .sort(function (a, b) {
        return T[a].name < T[b].name ? -1 : 1;
      })
      .forEach(function (id) {
        var o = document.createElement('option');
        o.value = id;
        o.textContent = T[id].name;
        if (id === val) o.selected = true;
        sel.appendChild(o);
      });
  }
  async function teamEdit(id) {
    if (!canGM('팀')) return;
    var T = D4EHouse.teams(),
      name = prompt(id ? '팀 이름 바꾸기' : '새 팀 이름', id ? T[id].name : '');
    if (!name || !name.trim()) return;
    id = id || 'team_' + Date.now().toString(36);
    try {
      await D4EHouse.saveTeam(id, { name: name.trim() });
      teamView = id;
      localStorage.setItem('d4e_team', id);
      renderTeam();
      teamOptions($('chTeam'), cur.team || '', true);
    } catch (e) {
      alert('저장하지 못했어요: ' + e.message);
    }
  }
  async function teamDel(id) {
    if (!canGM('팀')) return;
    var T = D4EHouse.teams();
    if (!confirm('팀 「' + T[id].name + '」을 지울까요? 시트는 남고 「팀 없음」으로 보여요.')) return;
    try {
      await D4EShare.del(id, D4EHouse.CFG);
      delete T[id];
      teamView = '';
      renderTeam();
      teamOptions($('chTeam'), cur.team || '', true);
    } catch (e) {
      alert(e.message);
    }
  }

  /* ── 조각 19_team_sheet.js — 팀 시트 ── */
  /* ---------- 팀 시트 ---------- */
  async function shareCur() {
    if (!ME.hash) {
      alert('먼저 서명해 주세요. 서명이 이 시트의 주인을 구별해요. 서명하면 이어서 올릴게요.');
      openSign(shareCur);
      return;
    }
    var me = ME.name,
      btn = $('chShare'),
      bt0 = '팀에 올리기';
    cur.owner = me;
    saveChars();
    status('올리는 중…');
    btn.disabled = true;
    btn.textContent = '올리는 중…';
    try {
      var ex = await D4EShare.get(cur.id);
      if (ex && ex.data && ex.data.ownerHash && ex.data.ownerHash !== ME.hash && !ME.gm) {
        status('');
        btn.disabled = false;
        btn.textContent = bt0;
        alert('이 시트는 「' + (ex.data.owner || '?') + '」 서명으로 올라가 있어요. 주인이나 GM 만 덮어쓸 수 있어요.');
        return;
      }
      var keep = ex && ex.data && ex.data.ownerHash && ex.data.ownerHash !== ME.hash && ME.gm;
      clearTimeout(upTimer);
      cur.pub = true;
      if (ex && ex.data) {
        restoreImg(cur, ex.data);
        mergeRemote(cur, ex.data);
      }
      if (cur._img) {
        status('');
        btn.disabled = false;
        btn.textContent = bt0;
        alert('그림을 아직 DB 에서 다시 받지 못했어요. 잠깐 뒤에 다시 올려 주세요.');
        return;
      }
      var doc = docOf(cur, res);
      if (keep) {
        doc.owner = ex.data.owner;
        doc.ownerHash = ex.data.ownerHash;
      }
      await D4EShare.put(cur.id, doc);
      if (keep) {
        /* GM 이 남의 시트를 올린 뒤: 사본이 팀 판과 같아졌으니 「고친 것 없음」으로 되돌린다. 안 그러면 주인이 나중에 고친 것을 영영 안 받는다 */
        markForeign(cur, doc.at);
        SNAP[cur.id] = sig(cur);
        saveRaw();
      } else {
        cur.sy = doc.at;
        REMOTE[cur.id] = { ownerHash: ME.hash, at: doc.at };
        delete cur.foreign;
        SNAP[cur.id] = sig(cur);
        saveRaw();
        syncNote('저장됨 · 팀에 보임');
      }
      var tn = (D4EHouse.teams()[cur.team] || {}).name;
      status('팀 시트에 올렸어요 (' + new Date().toLocaleTimeString() + ')');
      toast(
        '「' +
          (cur.name || '이름 없음') +
          '」 시트를 ' +
          (tn ? '「' + tn + '」 팀에' : '팀 없이') +
          (ex && !(ex.data || {}).priv ? ' 다시 올렸어요 (덮어씀)' : ' 올렸어요')
      );
      btn.textContent = '올렸어요 ✓';
      setTimeout(function () {
        btn.textContent = bt0;
      }, 2500);
    } catch (e) {
      status('');
      btn.textContent = bt0;
      toast('올리지 못했어요: ' + e.message, true);
      alert('올리지 못했어요: ' + e.message);
    }
    btn.disabled = false;
  }
  /* 올라온 시트 한 줄(row)로 캐릭터와 계산 결과를 만든다 */
  function teamBuilt(row) {
    var d = row.data || {};
    ensureBuiltins(); /* 12-16: 만들기 화면을 거치지 않고 바로 열면(노트의 액자) 내재 보너스 · 기술 특화가 빠져 방어가 2 낮게 나오던 것 */
    if (d.set) D4EHouse.apply(db, d.set);
    var ch = {
        id: row.id,
        name: d.name,
        port: d.port || '',
        tok: d.tok || '',
        face: d.face || '',
        stand: d.stand || '',
        cut: d.cut || '',
        hidePw: d.hidePw || [],
        abPick: d.abPick || {},
        fx: d.fx || {},
        level: d.level || 1,
        abilities: d.abilities || {},
        choices: d.choices || {},
        equip: d.equip || [],
        grants: d.grants || [],
        tr: d.tr || {},
        ed: d.ed || {},
        hb: d.hb || [],
        hbx: d.hbx || [],
        st: d.st || [],
        pg: d.pg || {},
        bio: d.bio || {},
        set: d.set || '',
        eq: d.eq || {}
      },
      r = E.build(db, ch);
    return { ch: ch, r: r };
  }
  /* 이 시트를 고칠 수 있는 사람: 주인 · GM (주인이 안 적힌 옛 시트는 누구나) */
  function teamCanEdit(row) {
    var d = row.data || {};
    return !!(ME.gm || (d.ownerHash ? d.ownerHash === ME.hash : chars[row.id] || (d.owner && d.owner === ME.name) || !d.ownerHash));
  }
  /* 이 브라우저에서 고쳤지만 아직 DB 에 안 올라간 것이 있는지. 남의 시트(foreign)는 가져온 뒤 고쳤는지로 본다 */
  function chUnsaved(ch) {
    return ch.foreign ? (ch.mt || 0) !== (ch.fmt || 0) : (ch.mt || 0) > (ch.sy || 0);
  }
  /* 팀에 올라온 시트를 만들기 화면으로 가져와 고친다 */
  function teamEditSheet(row) {
    var d = row.data || {};
    var loc = chars[row.id];
    var ask = '내 브라우저에 이 캐릭터가 이미 있어요.\n확인 = 팀에 올라온 판으로 덮어쓰고 고치기\n취소 = 내 브라우저의 판을 그대로 열기';
    if (loc && chUnsaved(loc) && !confirm(ask)) {
      cur = loc;
      saveChars();
      tab('edit');
      return;
    }
    var n = loc || newChar();
    if (!loc) {
      delete chars[n.id];
      n.id = row.id;
      chars[n.id] = n;
    }
    applyDoc(n, d);
    n.pub = !d.priv;
    if (d.ownerHash === ME.hash && ME.hash) {
      delete n.foreign;
      n.mt = n.sy = d.at || Date.now();
      REMOTE[row.id] = { ownerHash: d.ownerHash, at: d.at || 0 };
    } else {
      n.foreign = true;
      n.fat = d.at || 0;
    }
    SNAP[n.id] = sig(n);
    cur = n;
    saveChars();
    tab('edit');
    /* 만들기 화면이 처음 그리며 빠진 칸을 채운 것은 고친 것으로 치지 않는다 */
    if (n.foreign) markForeign(n, n.fat);
    toast(
      n.foreign
        ? '만들기 화면으로 가져왔어요. 남의 시트라 고친 뒤 「팀에 올리기」를 눌러야 반영돼요'
        : '만들기 화면으로 가져왔어요. 고치면 저절로 저장돼요'
    );
  }
  /* 12-23 망령 「디자인 감각 재검토」: 「시트 보기」 머리줄이 사이트 머리줄을 덮지 않게, 사이트 머리줄 높이를 --top-h 로 알려 준다(css/type.css 가 읽는다) */
  var topWatch = null;
  function watchTopHeight() {
    var top = document.querySelector('header.top');
    if (topWatch || !top || !window.ResizeObserver) return;
    function tell() {
      document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
    }
    tell();
    topWatch = new ResizeObserver(tell);
    topWatch.observe(top);
  }
  /* 팀 시트 보기: 아래 칸(teamSheet)에 온 시트를 펼친다 */
  function teamOpenSheet(row, onClose) {
    if (!db) {
      alert('전체 시트는 룰 데이터를 불러온 뒤에 볼 수 있어요. 「데이터」 탭을 확인해 주세요.');
      return;
    }
    var d = row.data || {},
      canEdit = teamCanEdit(row),
      bb = teamBuilt(row),
      ch = bb.ch,
      r = bb.r;
    ch.can = canEdit;
    var ts = $('teamSheet');
    ts.hidden = false;
    ts.innerHTML =
      '<div class="tsbar"><b>' +
      esc(d.name || '이름 없음') +
      '</b><span class="hint">' +
      (canEdit ? '주인이나 GM 은 「이 시트 고치기」로 만들기 화면에서 고친 뒤 다시 올릴 수 있어요' : '보기 전용이에요') +
      '</span>' +
      '<button class="mini ghost" data-ts="one">한 장 요약</button>' +
      (canEdit ? '<button class="mini" data-ts="edit">이 시트 고치기</button>' : '') +
      '<button class="mini ghost" data-ts="close">닫기 ×</button></div>' +
      sheetHtml(ch, r, d.owner);
    teamCtx = { map: shTr(ch.tr), edit: false };
    teamCalc = { r: r, ch: ch };
    wireSheet(ts, r);
    teamArmaWire(ts, row);
    watchTopHeight();
    ts.scrollIntoView({ behavior: 'smooth' });
    ts.querySelector('[data-ts=close]').onclick = function (ev) {
      ev.stopPropagation();
      ts.hidden = true;
      ts.innerHTML = '';
      if (onClose) onClose();
    };
    ts.querySelector('[data-ts=one]').onclick = function (ev) {
      ev.stopPropagation();
      trCtx = teamCtx;
      calcCtx = teamCalc;
      openOnePage(ch, r, d.owner);
    };
    var eb = ts.querySelector('[data-ts=edit]');
    if (eb)
      eb.onclick = function (ev) {
        ev.stopPropagation();
        teamFull(row).then(teamEditSheet, teamReadFail);
      };
  }
  /* 12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 팀 시트의 아르마 줄 — ± 는 여기서 바로 저장하고(노트와 같은 길 noteArma), 줄을 누르면 만들기 화면에서 끼고 뺀다 */
  function teamArmaWire(ts, row) {
    var box = ts.querySelector('.gmain.arma[data-gslot]');
    if (!box) return;
    box.onclick = function (ev) {
      var b = ev.target.closest('[data-arma-slot]');
      if (!b && ev.target.closest('.gt-n')) return;
      ev.stopPropagation();
      if (b) teamArmaSlot(ts, row, box, +b.getAttribute('data-arma-slot'));
      else
        teamFull(row).then(function (full) {
          teamEditSheet(full);
          armaManage();
        }, teamReadFail);
    };
  }
  async function teamArmaSlot(ts, row, box, d) {
    if (box._busy) return;
    box._busy = true;
    try {
      await noteArma(row.id, { k: 'slots', d: d });
      var now = await D4EShare.get(row.id),
        ch = teamBuilt(now).ch;
      ch.can = true;
      Object.assign(row.data, { eq: now.data.eq, sum: now.data.sum, at: now.data.at });
      box.outerHTML = armaGearHtml(ch);
      teamArmaWire(ts, row);
      toast('슬롯을 바꿔 저장했어요 — 전체 ' + armaMax(ch) + '칸');
    } catch (err) {
      box._busy = false;
      toast(err.message);
    }
  }
  /* 12-19 망령 「supa 용량 문제도 검토」: 팀 목록은 큰 그림(얼굴 · 스탠딩 · 컷신)과 버전 없이 읽는다 — 시트 보기 · 한 장 요약에는 안 쓰는 것들.
     고쳐서 다시 쓰는 일(시트 고치기 · 내리기 · 팀 옮기기)만 그 한 장을 통째로 받는다 */
  var TEAM_LIST = [
    'name',
    'owner',
    'ownerHash',
    'team',
    'set',
    'port',
    'tok',
    'priv',
    'level',
    'abilities',
    'choices',
    'eq',
    'equip',
    'grants',
    'tr',
    'ed',
    'hb',
    'hbx',
    'st',
    'pg',
    'bio',
    'fx',
    'hidePw',
    'abMode',
    'setInit',
    'sum',
    'at'
  ];
  async function teamFull(row) {
    if (!row.lite) return row;
    var full = await D4EShare.get(row.id);
    if (!full) throw new Error('시트가 지워졌어요');
    return full;
  }
  function teamReadFail(e) {
    alert('시트를 읽지 못했어요: ' + e.message);
  }
  async function renderTeam() {
    var box = $('teamList');
    box.innerHTML = '<p class="hint">읽는 중이에요.</p>';
    $('teamSheet').hidden = true;
    try {
      await D4EHouse.load(db);
      refreshSign();
    } catch (e) {}
    var T = D4EHouse.teams(),
      tb = $('teamBar');
    tb.innerHTML = '';
    if (teamView && teamView !== '_none' && !T[teamView]) teamView = '';
    var chip = function (id, label) {
      var b = document.createElement('button');
      b.className = 'tchip' + (teamView === id ? ' on' : '');
      b.textContent = label;
      b.onclick = function () {
        teamView = id;
        localStorage.setItem('d4e_team', id);
        renderTeam();
      };
      tb.appendChild(b);
    };
    chip('', '전체');
    Object.keys(T)
      .sort(function (a, b) {
        return T[a].name < T[b].name ? -1 : 1;
      })
      .forEach(function (id) {
        chip(id, T[id].name);
      });
    chip('_none', '팀 없음');
    $('teamRen').hidden = $('teamDelBtn').hidden = !T[teamView];
    var rows;
    try {
      rows = (await D4EShare.list(undefined, '', TEAM_LIST)).filter(function (r) {
        return !(r.data && r.data.priv);
      });
    } catch (e) {
      box.innerHTML = '<p class="hint">읽지 못했어요: ' + esc(e.message) + '</p>';
      return;
    }
    rows = rows.filter(function (r) {
      var t = (r.data || {}).team || '';
      if (t && !T[t]) t = '';
      return teamView === '' || (teamView === '_none' ? !t : t === teamView);
    });
    box.innerHTML = rows.length
      ? ''
      : '<p class="hint">여기에는 아직 올라온 시트가 없어요. 「내 캐릭터」에서 팀을 고르고 「팀에 올리기」를 눌러 보세요.</p>';
    rows.forEach(function (row) {
      var d = row.data || {},
        s = d.sum || {},
        c = document.createElement('section');
      c.className = 'tcard';
      /* 옛 시트에는 파워 가짓수가 없어서, 룰 데이터가 있으면 이름으로 찾아 센다 */
      var pw =
        s.pw ||
        (db
          ? pwCount(
              (s.powers || []).map(function (n) {
                return (db.byName[lc(n)] || []).filter(function (e) {
                  return e.t === 'Power';
                })[0];
              })
            )
          : null);
      var cls =
          db &&
          (db.byName[lc(s.cls || '')] || []).filter(function (e) {
            return e.t === 'Class';
          })[0],
        role = s.role || (cls && cls.sp && cls.sp['Role']) || '';
      role = role ? String(role).split(/[.:]/)[0].trim() : '';
      role = role ? koName('Role', role) || gsub(role) : '';
      var sg = function (v) {
          return (v >= 0 ? '+' : '') + v;
        },
        cell = function (l, v, k) {
          return '<div class="' + (k || '') + '"><small>' + l + '</small><b>' + v + '</b></div>';
        };
      c.innerHTML =
        '<div class="tc-top' +
        (d.port ? '' : ' none') +
        '">' +
        (d.port ? '<img src="' + esc(d.port) + '" alt="">' : '<span class="tc-ini">' + esc((d.name || '?').charAt(0)) + '</span>') +
        (T[d.team] ? '<span class="tc-team">' + esc(T[d.team].name) + '</span>' : '') +
        '<span class="tc-lv">Lv ' +
        (d.level || 1) +
        '</span>' +
        '<div class="tc-name"><h3>' +
        esc(d.name || '이름 없음') +
        '</h3><p>' +
        esc(koName('Race', s.race) || s.race || '종족 미정') +
        ' ' +
        esc(koName('Class', s.cls) || s.cls || '클래스 미정') +
        (s.path ? ' · ' + esc(s.path) : '') +
        '</p></div></div>' +
        '<div class="tc-body"><p class="tc-who">' +
        (role ? '<span class="tc-role">' + esc(role) + '</span>' : '') +
        '<span>' +
        esc(d.owner || '?') +
        '</span></p>' +
        '<div class="tc-hp"><span><small>HP</small><b>' +
        (s.hp || 0) +
        '</b></span><span class="mid"><small>반죽음</small><b>' +
        Math.floor((s.hp || 0) / 2) +
        '</b></span><span class="sg"><small>원기</small><b>' +
        (s.hsv || Math.floor((s.hp || 0) / 4)) +
        '</b><i>×' +
        (s.surges || 0) +
        '</i></span></div>' +
        '<div class="tc-def">' +
        cell('AC', s.ac || 0, 'tn-ac') +
        cell('Fort', s.fort || 0, 'tn-fo') +
        cell('Ref', s.ref || 0, 'tn-re') +
        cell('Will', s.will || 0, 'tn-wi') +
        '</div>' +
        '<div class="tc-row">' +
        cell('이동', s.speed || 0, 'tn-mv') +
        cell('우선권', sg(s.init || 0), 'tn-in') +
        (pw
          ? cell('상시', pw.at, 'at pwc" data-u="at') +
            cell('조우', pw.enc, 'enc pwc" data-u="enc') +
            cell('일일', pw.day, 'day pwc" data-u="day') +
            cell('활용', pw.util, 'util pwc" data-u="util')
          : cell('파워', (s.powers || []).length)) +
        '</div><div class="tc-pw" hidden></div></div>';
      var acts = document.createElement('div');
      acts.className = 'tc-act';
      c.appendChild(acts);
      var card = c,
        card0 = function () {
          return card;
        };
      c = acts;
      var built = function () {
        return teamBuilt(row);
      };
      /* 파워 가짓수 칸을 누르면 그 묶음의 파워 이름이 펼쳐지고, 이름을 누르면 파워 카드가 뜬다 */
      var pwBox = card0().querySelector('.tc-pw'),
        pwOpen = '';
      card0()
        .querySelectorAll('.pwc')
        .forEach(function (el) {
          el.title = '눌러서 파워 보기';
          el.onclick = function () {
            if (!db) {
              alert('파워 내용은 룰 데이터를 불러온 뒤에 볼 수 있어요. 「데이터」 탭을 확인해 주세요.');
              return;
            }
            var u = el.getAttribute('data-u');
            card0()
              .querySelectorAll('.pwc')
              .forEach(function (x) {
                x.classList.remove('on');
              });
            if (pwOpen === u) {
              pwOpen = '';
              pwBox.hidden = true;
              return;
            }
            pwOpen = u;
            el.classList.add('on');
            var bb = built(),
              list = ownedOf(bb.r, 'Power').filter(function (p) {
                return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && p.n !== 'Second Wind' && usageClass(p) === u;
              });
            trCtx = { map: shTr(bb.ch.tr), edit: false };
            calcCtx = bb;
            pwBox.hidden = false;
            pwBox.innerHTML = list.length ? '' : '<span class="hint">없어요</span>';
            list.forEach(function (p) {
              var b = document.createElement('button');
              b.className = 'tc-pchip ' + u;
              var t = (bb.ch.tr || {})[p.id];
              b.textContent = (t && t.n) || p.n;
              b.onclick = function () {
                trCtx = { map: shTr(bb.ch.tr), edit: false };
                calcCtx = bb;
                openDetail(p);
                $('mTitle').textContent = (d.name || '') + ' · ' + b.textContent;
                $('mDetail').innerHTML = powerCard(p, true);
              };
              pwBox.appendChild(b);
            });
          };
        });
      var b1 = document.createElement('button');
      b1.className = 'mini';
      b1.textContent = '시트 보기';
      b1.onclick = function () {
        teamOpenSheet(row, function () {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      };
      var b2 = document.createElement('button');
      b2.className = 'mini ghost';
      b2.textContent = '복제해서 내 것으로';
      b2.onclick = function () {
        var n = newChar();
        n.name = (d.name || '') + ' (복제)';
        n.level = d.level || 1;
        n.port = d.port || '';
        n.abilities = Object.assign(n.abilities, d.abilities || {});
        n.choices = JSON.parse(JSON.stringify(d.choices || {}));
        n.eq = JSON.parse(JSON.stringify(d.eq || {}));
        n.equip = (d.equip || []).slice();
        n.set = d.set || '';
        n.setInit = n.set;
        n.tr = JSON.parse(JSON.stringify(d.tr || {}));
        n.ed = JSON.parse(JSON.stringify(d.ed || {}));
        n.hb = (d.hb || []).slice();
        n.hbx = JSON.parse(JSON.stringify(d.hbx || []));
        n.st = JSON.parse(JSON.stringify(d.st || []));
        n.pg = JSON.parse(JSON.stringify(d.pg || {}));
        n.fx = JSON.parse(JSON.stringify(d.fx || {}));
        n.bio = JSON.parse(JSON.stringify(d.bio || {}));
        cur = n;
        saveChars();
        tab('edit');
      };
      c.appendChild(b1);
      c.appendChild(document.createTextNode(' '));
      c.appendChild(b2);
      if (ME.gm || (d.ownerHash ? d.ownerHash === ME.hash : chars[row.id] || (d.owner && d.owner === ME.name))) {
        var b3 = document.createElement('button');
        b3.className = 'mini ghost';
        b3.textContent = '내리기';
        if (ME.gm && Object.keys(T).length) {
          var mv = document.createElement('select');
          mv.className = 'mini';
          teamOptions(mv, T[d.team] ? d.team : '', true);
          mv.onchange = async function () {
            try {
              var fd = (await teamFull(row)).data;
              fd.team = mv.value;
              await D4EShare.put(row.id, fd);
              renderTeam();
            } catch (e) {
              alert(e.message);
            }
          };
          c.appendChild(document.createTextNode(' '));
          c.appendChild(mv);
        }
        b3.onclick = async function (ev) {
          ev.stopPropagation();
          if (!confirm('팀 시트에서 내릴까요? 시트는 주인의 보관용으로 남아요.')) return;
          try {
            /* 목록의 문서는 그림이 빠진 것이라 그대로 덮어쓰면 그림이 날아간다 — 통째로 받아서 고친다 */
            var fd = (await teamFull(row)).data;
            fd.priv = true;
            fd.at = Date.now();
            await D4EShare.put(row.id, fd);
            var lc0 = chars[row.id];
            if (lc0) {
              lc0.pub = false;
              lc0.sy = fd.at;
              SNAP[row.id] = sig(lc0);
              saveRaw();
            }
            renderTeam();
          } catch (e) {
            alert(e.message);
          }
        };
        c.appendChild(document.createTextNode(' '));
        c.appendChild(b3);
      }
      /* 카드 어디를 눌러도 시트가 열린다 (단추 · 고르기 · 파워 칸은 제 할 일을 한다) */
      card.title = '눌러서 시트 보기';
      card.onclick = function (ev) {
        if (ev.target.closest('button,select,.pwc,.tc-pw,.tc-act')) return;
        b1.onclick();
      };
      box.appendChild(card);
    });
  }

  /* ── 조각 20_from_notes.js — 세션 노트에서 들어오기 ── */
  /* ---------- 세션 노트에서 들어오기 ----------
     12-16 망령 「세션 노트 4판 버전도 만들자. 이건 제작기랑 연동되도록」 · 「세션 노트에서 캐릭터 시트나 조우 판 수정도 가능한거겠지?」
     노트(mangketmon-notes · js/d4_*.js)가 쓰는 주소. &embed=1 이면 머리 · 탭 없이 그 화면만(노트 안의 액자), 없으면 보통 새 탭.
       ?sheet=<시트 id>                 그 시트 보기 · &edit=1 이면 바로 고치기
       ?newch=1&team=&set=&name=        그 팀의 새 시트
       ?enc=<조우 id>                   조우 판 · ?newenc=1&fold=&name=&plv=&pn= 새 조우
       ?inbox=1                        받은 그림 넣기(웹툴 보내기 창의 「4판 제작기」 단추 · 12-25) — 내 캐릭터의 그림 탭을 편다
       ?mon=<몬스터 id>[&edit=1]        몬스터 · ?newmon=1 새 몬스터
       ?arma=<아르마 id>|new|quick|kinds[&set=] 아르마 고치기 · 새 아르마 · 여러 개 등록 · 분류 고치기(GM, 12-19 · 12-22) — 저장하면 kind dnd4e_house
     저장하면 js/share.js 가 노트에 알리고({d4e:'saved'|'deleted', kind, id}), 닫기 전에 노트가 D4ENotes 로 안 저장한 것을 묻는다.
     창 없이 부르는 일: D4ENotes.arma(시트 id, 할 일) — 노트가 자기 화면에서 아르마를 끼고 뺀다(아래 noteArma) */
  var FROM_NOTES = new URLSearchParams(location.search);
  function noteJob(q) {
    var embed = q.get('embed') === '1',
      edit = q.get('edit') === '1';
    if (q.get('sheet'))
      return function () {
        openNoteSheet(q.get('sheet'), embed, edit);
      };
    if (q.get('newch'))
      return function () {
        newNoteChar(q.get('team') || '', q.get('name') || '', q.get('set') || '');
      };
    if (q.get('arma'))
      return function () {
        if (embed) hideTabs();
        openNoteArma(q.get('arma'), q.get('set') || '');
      };
    if (q.get('inbox')) return openPicIn;
    if (q.get('mon') || q.get('newmon') || (embed && (q.get('enc') || q.get('newenc'))))
      return function () {
        openGmTool(q, edit);
      };
    return null;
  }
  function fromNotes() {
    var q = FROM_NOTES,
      embed = q.get('embed') === '1';
    var job = noteJob(q);
    if (embed) tellNotes({ d4e: 'ready' });
    /* 미리 띄워 둔 창(?warm=1&embed=1)은 노트가 {d4n:'open'} 을 보낼 때까지 아무 화면도 펴지 않는다 */
    if (embed && q.get('warm') === '1') {
      document.body.classList.add('embed');
      return true;
    }
    if (!job) return false;
    if (embed) document.body.classList.add('embed');
    else history.replaceState(null, '', location.pathname);
    job();
    return true;
  }
  function tellNotes(m) {
    if (parent !== window) parent.postMessage(m, location.origin);
  }
  /* 12-18 망령 「제작기를 불러오면서 로딩이 생겨버리잖아」 · 「함께 개선해」: 노트가 4판 탭에서 이 제작기를 미리 한 번 띄워 두고,
     고치기를 누르면 {d4n:'open', q:'?sheet=…&edit=1'} 만 보낸다 → 새로 부르지 않고 그 화면을 편 뒤 {d4e:'opened'} 로 답한다 */
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (e.origin !== location.origin || e.source !== parent || !m || m.d4n !== 'open') return;
    var q = new URLSearchParams(String(m.q || '').replace(/^\?/, '') + '&embed=1');
    var job = noteJob(q);
    if (!job) return;
    clearForNotes();
    job();
    tellNotes({ d4e: 'opened', q: m.q });
  });
  /* 앞 일이 남긴 것(보기 액자 표시 · 한 장 요약 · 아르마 창 · 시트 상자)을 걷는다 */
  function clearForNotes() {
    document.body.classList.remove('embed-view', 'op-open');
    ['onePage', 'armaEd', 'armaBox', 'armaQuick', 'armaKind'].forEach(function (id) {
      var el = $(id);
      if (el) el.style.display = 'none';
    });
    var ts = $('teamSheet');
    ts.hidden = true;
    ts.innerHTML = '';
  }
  /* 조우 판 · 몬스터는 GM 만 */
  function openGmTool(q, edit) {
    var isEnc = q.get('enc') || q.get('newenc');
    tab('mon');
    if (!D4EMon.gm()) {
      $('monNote').hidden = false;
      $('monNote').textContent = '제작기에 GM 으로 서명한 브라우저에서만 열 수 있어요.';
      return;
    }
    if (!isEnc) D4EEnc.showList();
    if (!isEnc)
      return D4EMon.load().then(function () {
        D4EMon.openFor(q.get('mon'), edit);
      });
    D4EEnc.openFor(q.get('enc'), {
      name: q.get('name') || '새 조우',
      fold: q.get('fold') || '',
      plv: +q.get('plv') || 10,
      pn: +q.get('pn') || 4
    });
  }
  /* 액자에서 탭 화면을 모두 걷는다 */
  function hideTabs() {
    ['edit', 'house', 'data', 'req', 'mon', 'team'].forEach(function (t) {
      $('tab-' + t).hidden = true;
    });
  }
  async function openNoteSheet(id, embed, edit) {
    var box = $('teamSheet');
    var say = function (t) {
      box.hidden = false;
      box.innerHTML = '<p class="hint">' + esc(t) + '</p>';
    };
    if (embed) {
      hideTabs();
      $('tab-team').hidden = false;
      say('시트를 펴는 중이에요.');
    } else tab('team');
    var row;
    try {
      row = await D4EShare.get(id);
    } catch (e) {
      return say('시트를 읽지 못했어요: ' + e.message);
    }
    if (!row) return say('이 시트가 제작기에 없어요. 지워졌거나 다른 시트로 바뀌었어요.');
    var hidden = row.data && row.data.priv && !teamCanEdit(row);
    if (hidden) return say('주인이 아직 팀에 올리지 않은 시트예요.');
    if (edit) {
      if (teamCanEdit(row)) return teamEditSheet(row);
      return say('이 시트는 주인이나 GM 만 고칠 수 있어요. 제작기에 서명한 브라우저인지 확인해 주세요.');
    }
    await Promise.all([loadShTr(), loadTrPack()]);
    teamOpenSheet(row);
    if (embed) embedFit(id);
  }
  /* 보기 액자: 고치기 · 닫기는 노트 쪽 단추가 맡고, 높이가 바뀔 때마다 노트에 알린다 */
  function embedFit(id) {
    document.body.classList.add('embed-view');
    ['edit', 'close'].forEach(function (k) {
      var b = $('teamSheet').querySelector('[data-ts=' + k + ']');
      if (b) b.remove();
    });
    var tell = function () {
      parent.postMessage({ d4e: 'size', id: id, h: Math.ceil($('teamSheet').getBoundingClientRect().height) + 24 }, location.origin);
    };
    new ResizeObserver(tell).observe($('teamSheet'));
    tell();
  }
  function newNoteChar(team, name, set) {
    cur = newChar();
    if (name) cur.name = name;
    if (D4EHouse.teams()[team]) cur.team = team;
    if (D4EHouse.sets()[set]) cur.set = set;
    saveChars();
    tab('edit');
    toast(
      ME.hash
        ? '새 시트를 만들었어요. 다 짜면 「팀에 올리기」를 눌러 주세요 — 세션 노트에서 고를 수 있게 돼요'
        : '새 시트를 만들었어요. 위의 「서명하기」를 먼저 하면 저절로 저장돼요. 다 짜면 「팀에 올리기」를 눌러 주세요'
    );
  }
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 노트는 자기 화면에서 아르마를 끼고 빼고, 계산(수치 · 요약)과 저장만 숨겨 둔 이 제작기가 한다.
     x 가 없으면 지금 모양만, 있으면 ARMA_OPS 의 일을 하고 올린 뒤 {can 고칠 수 있나, model 아르마 칸, sum 새 요약}.
     trusted = 노트가 그 자리 주인 · GM 인지 확인함(노트는 이야기 칸도 같은 권한으로 바로 쓴다) — 아니면 이 브라우저의 제작기 서명으로 본다 */
  async function noteArma(id, x, trusted) {
    for (var i = 0; i < 120 && !db; i++) await new Promise(sleepTick);
    if (!db) throw new Error('룰 데이터를 아직 못 읽었어요');
    var row = await D4EShare.get(id);
    if (!row) throw new Error('이 시트가 제작기에 없어요');
    var can = !!trusted || teamCanEdit(row),
      d = row.data || {};
    if (x) {
      if (!can) throw new Error('이 시트는 주인이나 GM 만 고칠 수 있어요. 제작기에 서명한 브라우저인지 확인해 주세요.');
      d.eq = JSON.parse(JSON.stringify(d.eq || {}));
      var err = armaOp(teamBuilt(row).ch, x);
      if (err) throw new Error(err);
      d.equip = equipIds(d.eq);
      var bb = teamBuilt(row);
      d.sum = summary(bb.ch, bb.r);
      d.at = Date.now();
      await D4EShare.put(id, d);
      noteArmaLocal(id, d);
    }
    return { can: can, model: armaModel(teamBuilt(row).ch, trusted), sum: d.sum };
  }
  function sleepTick(ok) {
    setTimeout(ok, 500);
  }
  /* 이 브라우저에 같은 시트가 있으면 맞춰 둔다 — 그대로 두면 다음 저장이 옛 아르마로 덮는다 */
  function noteArmaLocal(id, d) {
    var c = chars[id];
    if (!c) return;
    var clean = !chUnsaved(c);
    c.eq = JSON.parse(JSON.stringify(d.eq));
    c.equip = d.equip.slice();
    if (clean && c.foreign) markForeign(c, d.at);
    else if (clean) c.mt = c.sy = d.at;
    SNAP[id] = sig(c);
    saveRaw();
    if (c === cur) rebuild();
  }
  /* 노트가 액자를 닫기 전에 부른다. 내 시트는 여기서 바로 올리고, 남은 것이 있으면 그 글을 돌려준다 */
  window.D4ENotes = {
    arma: noteArma,
    /* 노트 자기 화면의 상자에 아르마 고치는 칸을 그린다 — 칸 · 검사 · 그림 올리기 · 저장은 js/arma.js 하나(D4EArma.mount) */
    armaEdit: function (box, el, opts) {
      D4EArma.mount(box, el, opts);
    },
    armaDrop: function (id) {
      return D4EHouse.dropEl(id);
    },
    /* 12-22 분류: 노트의 아르마 DB 거르기도 제작기와 같은 규칙으로 → {n 이름, c 색} */
    armaKind: function (el) {
      var k = D4EArma.kindOf(el);
      return { n: k, c: D4EArma.kindColor(k) };
    },
    armaKinds: function () {
      return D4EArmaKind.list();
    },
    /* 12-19 망령 「아르마 ui 디자인도 이거보단 더 개선하고」: 노트 자료 탭의 아르마 한 장도 제작기와 같은 카드로 */
    armaCard: function (doc, el, o) {
      D4EArma.useCss(doc);
      return D4EArmaCard.html(el, o);
    },
    async unsaved() {
      if (window.D4EEnc && D4EEnc.dirty()) return '조우 판에 저장하지 않은 것이 있어요.';
      if (window.D4EMon && D4EMon.editing()) return '고치던 몬스터를 아직 저장하지 않았어요.';
      if ($('tab-edit').hidden || !cur || !chUnsaved(cur)) return '';
      if (ME.hash && !cur.foreign) await pushCur();
      if (!chUnsaved(cur)) return '';
      if (cur.foreign) return '고친 것을 아직 「팀에 올리기」로 올리지 않았어요.';
      return '아직 제작기에 올라가지 않았어요. 이 브라우저의 제작기에는 남아 있어요.';
    }
  };

  /* ── 조각 20_req_start.js — 버그 · 개선 요청 · 탭 · 시작 ── */
  /* ---------- 탭 · 시작 ---------- */
  /* ---------- 버그 · 개선 요청 게시판 (docs kind dnd4e_req, 한 글 = 문서 하나) ---------- */
  var REQ_KIND = 'dnd4e_req',
    REQS = [],
    reqKind = 'bug',
    reqF = localStorage.getItem('d4e_reqf') || 'open',
    reqOpen = {};
  var REQ_ST = {
    new: ['새 글', 'st-new'],
    seen: ['확인 중', 'st-seen'],
    done: ['고침', 'st-done'],
    hold: ['보류', 'st-hold'],
    no: ['안 함', 'st-no']
  };
  var REQ_TY = { bug: '버그', idea: '개선 요청' };
  function reqText(t) {
    return esc(t || '')
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
      .replace(/\n/g, '<br>');
  }
  function reqWho() {
    return ME.name || ($('rqName').value || '').trim();
  }
  function reqMine(d) {
    return !!(ME.hash && d.byHash && d.byHash === ME.hash);
  }
  async function loadReqs() {
    try {
      var rows = await D4EShare.list(REQ_KIND);
      REQS = rows.map(function (r) {
        return Object.assign({ id: r.id }, r.data || {});
      });
      renderReqs();
    } catch (e) {
      $('rqList').innerHTML = '<p class="hint bad">글을 읽지 못했어요: ' + esc(e.message) + '</p>';
    }
  }
  function reqCount() {
    var n = REQS.filter(function (d) {
      return d.status === 'new' || d.status === 'seen' || !d.status;
    }).length;
    $('reqN').textContent = n ? ' ' + n : '';
  }
  function renderReqs() {
    reqCount();
    var gm = isGM('hb');
    var fl = [
      ['open', '열린 것'],
      ['bug', '버그'],
      ['idea', '개선 요청'],
      ['done', '고친 것'],
      ['all', '전체']
    ];
    $('rqFilter').innerHTML = fl
      .map(function (f) {
        var n = REQS.filter(function (d) {
          return reqPass(d, f[0]);
        }).length;
        return '<button class="mini' + (reqF === f[0] ? '' : ' ghost') + '" data-rf="' + f[0] + '">' + f[1] + ' ' + n + '</button>';
      })
      .join('');
    var list = REQS.filter(function (d) {
      return reqPass(d, reqF);
    }).sort(function (a, b) {
      return (b.last || b.at || 0) - (a.last || a.at || 0);
    });
    $('rqList').innerHTML = list.length
      ? list
          .map(function (d) {
            var st = REQ_ST[d.status || 'new'] || REQ_ST.new,
              open = reqOpen[d.id],
              rp = d.replies || [],
              can = gm || reqMine(d);
            var h =
              '<article class="rq card' +
              (open ? ' open' : '') +
              '" data-rq="' +
              esc(d.id) +
              '"><div class="rqhead"><span class="rqty ty-' +
              (d.type === 'idea' ? 'idea' : 'bug') +
              '">' +
              (REQ_TY[d.type] || '버그') +
              '</span><b class="rqt">' +
              esc(d.title || '(제목 없음)') +
              '</b><span class="rqst ' +
              st[1] +
              '">' +
              st[0] +
              '</span></div>' +
              '<div class="rqmeta">' +
              esc(d.by || '익명') +
              ' · ' +
              verWhen(d.at || 0) +
              (rp.length ? ' · 답 ' + rp.length : '') +
              '</div>';
            if (!open)
              return (
                h +
                (d.body ? '<div class="rqprev">' + esc(String(d.body).slice(0, 140)) + (String(d.body).length > 140 ? '…' : '') + '</div>' : '') +
                '</article>'
              );
            h += '<div class="rqbody">' + reqText(d.body) + '</div>';
            h += rp
              .map(function (r, i) {
                return (
                  '<div class="rqrep' +
                  (r.gm ? ' gm' : '') +
                  '"><div class="rqmeta"><b>' +
                  esc(r.by || '익명') +
                  '</b>' +
                  (r.gm ? ' <span class="rqgm">GM</span>' : '') +
                  ' · ' +
                  verWhen(r.at || 0) +
                  (gm || (ME.hash && r.byHash === ME.hash) ? ' <button class="mini ghost" data-rqrdel="' + i + '">지우기</button>' : '') +
                  '</div>' +
                  reqText(r.text) +
                  '</div>'
                );
              })
              .join('');
            h += '<div class="rqreply"><textarea rows="2" placeholder="답 달기"></textarea><button class="mini" data-rqrep>답 달기</button></div>';
            h +=
              '<div class="rqacts">' +
              (gm
                ? '<label class="hint">상태 <select data-rqst>' +
                  Object.keys(REQ_ST)
                    .map(function (k) {
                      return '<option value="' + k + '"' + ((d.status || 'new') === k ? ' selected' : '') + '>' + REQ_ST[k][0] + '</option>';
                    })
                    .join('') +
                  '</select></label>'
                : '') +
              '<span class="sp"></span>' +
              (can ? '<button class="mini ghost" data-rqdel>글 지우기</button>' : '') +
              '<button class="mini ghost" data-rqfold>접기</button></div>';
            return h + '</article>';
          })
          .join('')
      : '<p class="hint" style="padding:0 4px">' + (REQS.length ? '이 걸러 보기에 맞는 글이 없어요.' : '아직 올라온 글이 없어요.') + '</p>';
  }
  function reqPass(d, f) {
    var st = d.status || 'new';
    return f === 'all'
      ? true
      : f === 'open'
        ? st === 'new' || st === 'seen'
        : f === 'done'
          ? st === 'done'
          : (d.type || 'bug') === f && (st === 'new' || st === 'seen');
  }
  async function reqSave(id, fn) {
    var row = await D4EShare.get(id, REQ_KIND);
    if (!row) throw new Error('글이 이미 지워졌어요');
    var d = row.data || {};
    fn(d);
    await D4EShare.put(id, d, REQ_KIND);
    var i = REQS.findIndex(function (x) {
      return x.id === id;
    });
    if (i >= 0) REQS[i] = Object.assign({ id: id }, d);
    renderReqs();
  }
  function wireReqs() {
    $('rqName').value = localStorage.getItem('d4e_reqname') || '';
    document.querySelectorAll('.rqkind button').forEach(function (b) {
      b.onclick = function () {
        reqKind = b.getAttribute('data-rk');
        document.querySelectorAll('.rqkind button').forEach(function (x) {
          x.classList.toggle('on', x === b);
        });
      };
    });
    $('rqRefresh').onclick = loadReqs;
    $('rqFilter').onclick = function (ev) {
      var b = ev.target.closest('[data-rf]');
      if (!b) return;
      reqF = b.getAttribute('data-rf');
      localStorage.setItem('d4e_reqf', reqF);
      renderReqs();
    };
    $('rqPost').onclick = async function () {
      var t = $('rqTitle').value.trim(),
        body = $('rqBody').value.trim(),
        who = reqWho();
      if (!t) {
        toast('제목을 적어 주세요', true);
        return;
      }
      if (!who) {
        toast('이름을 적어 주세요 (서명하면 자동으로 들어가요)', true);
        $('rqName').focus();
        return;
      }
      if (!ME.name) localStorage.setItem('d4e_reqname', who);
      var id = 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        d = {
          type: reqKind,
          title: t.slice(0, 120),
          body: body.slice(0, 5000),
          by: who,
          byHash: ME.hash || '',
          at: Date.now(),
          last: Date.now(),
          status: 'new',
          replies: []
        };
      $('rqPost').disabled = true;
      try {
        await D4EShare.put(id, d, REQ_KIND);
        REQS.unshift(Object.assign({ id: id }, d));
        $('rqTitle').value = '';
        $('rqBody').value = '';
        if (reqF === 'done') reqF = 'open';
        renderReqs();
        toast('올렸어요. 고마워요!');
      } catch (e) {
        toast('올리지 못했어요: ' + e.message, true);
      } finally {
        $('rqPost').disabled = false;
      }
    };
    $('rqList').onclick = async function (ev) {
      var art = ev.target.closest('[data-rq]');
      if (!art) return;
      var id = art.getAttribute('data-rq'),
        b = ev.target.closest('button,select,textarea,a');
      if (!b) {
        reqOpen[id] = !reqOpen[id];
        renderReqs();
        return;
      }
      try {
        if (b.hasAttribute('data-rqfold')) {
          reqOpen[id] = false;
          renderReqs();
        } else if (b.hasAttribute('data-rqrep')) {
          var ta = art.querySelector('.rqreply textarea'),
            txt = ta.value.trim(),
            who = reqWho();
          if (!txt) return;
          if (!who) {
            toast('위쪽 이름 칸에 이름을 적어 주세요 (서명하면 자동)', true);
            return;
          }
          b.disabled = true;
          await reqSave(id, function (d) {
            (d.replies = d.replies || []).push({
              by: who,
              byHash: ME.hash || '',
              gm: !!(ME.hash && isGM('hb')),
              text: txt.slice(0, 3000),
              at: Date.now()
            });
            d.last = Date.now();
            if (isGM('hb') && ME.hash && (d.status || 'new') === 'new') d.status = 'seen';
          });
        } else if (b.hasAttribute('data-rqrdel')) {
          var i = +b.getAttribute('data-rqrdel');
          if (!confirm('이 답을 지울까요?')) return;
          await reqSave(id, function (d) {
            (d.replies || []).splice(i, 1);
          });
        } else if (b.hasAttribute('data-rqdel')) {
          if (!confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return;
          await D4EShare.del(id, REQ_KIND);
          REQS = REQS.filter(function (x) {
            return x.id !== id;
          });
          renderReqs();
          toast('지웠어요');
        }
      } catch (e) {
        toast('저장하지 못했어요: ' + e.message, true);
      }
    };
    $('rqList').onchange = async function (ev) {
      var s = ev.target.closest('[data-rqst]');
      if (!s) return;
      var id = ev.target.closest('[data-rq]').getAttribute('data-rq');
      try {
        await reqSave(id, function (d) {
          d.status = s.value;
          d.last = Date.now();
        });
        toast('상태를 「' + REQ_ST[s.value][0] + '」(으)로 바꿨어요');
      } catch (e) {
        toast('저장하지 못했어요: ' + e.message, true);
      }
    };
  }
  /* 12-19 망령 「데이터에 아르마 DB/도감/상태변화는 각자 탭으로 나눠」: 데이터 탭 안의 작은 탭. 고른 것은 이 브라우저에 기억한다(룰 데이터가 없으면 「룰 데이터」) */
  function dataSub(k) {
    k = db ? k || localStorage.getItem('d4e_dsub') || 'arma' : 'rule';
    document.querySelectorAll('#tab-data [data-dsub-of]').forEach(function (s) {
      s.hidden = s.getAttribute('data-dsub-of') !== k;
    });
    document.querySelectorAll('#dataSubs [data-dsub]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-dsub') === k);
    });
    if (db) localStorage.setItem('d4e_dsub', k);
    if (k === 'arma' && window.D4EArmaDb) D4EArmaDb.render();
    if (k === 'dex' && window.D4EDex) D4EDex.render();
  }
  function tab(name) {
    if ((name === 'edit' || name === 'house') && !db) name = 'data';
    ['edit', 'team', 'house', 'data', 'req', 'mon', 'up'].forEach(function (t) {
      $('tab-' + t).hidden = t !== name;
    });
    if (name === 'mon' && window.D4EMon) D4EMon.render();
    if (name === 'up') openUpTab();
    if (name === 'data') dataSub();
    if (name === 'data' && window.D4EDex) {
      loadShTr().then(function () {
        if (!$('tab-data').hidden && !$('dexCard').hidden) D4EDex.render();
      });
    }
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === name);
    });
    if (name === 'edit') renderEdit();
    if (name === 'team') renderTeam();
    if (name === 'req') {
      $('rqName').hidden = !!ME.name;
      renderReqs();
      loadReqs();
    }
    if (name === 'house') {
      renderGm();
      Promise.resolve(D4EHouse.refresh()).then(
        function () {
          refreshSign();
          renderGm();
        },
        function () {}
      );
    }
  }
  function useData(d) {
    db = new E.Db();
    Object.keys(d.groups).forEach(function (g) {
      db.add(d.groups[g]);
    });
    $('dataState').textContent =
      '룰 요소 ' + d.total.toLocaleString() + '개를 쓰고 있어요' + (d.meta && d.meta.site ? ' (사이트의 data 폴더).' : ' (이 브라우저에 보관).');
    status('룰 요소 ' + d.total.toLocaleString() + '개');
  }
  async function loadHouse() {
    setTimeout(refreshSign, 0);
    try {
      var n = await D4EHouse.load(db);
      refreshSign();
      if (n) status('룰 요소 ' + Object.keys(db.byId).length.toLocaleString() + '개 · 하우스룰 ' + n + '개');
    } catch (e) {
      status('하우스룰을 읽지 못했어요');
    }
  }
  async function start() {
    await loadChars();
    for (var L = 1; L <= 30; L++) {
      var o = document.createElement('option');
      o.value = L;
      o.textContent = L;
      $('chLevel').appendChild(o);
    }
    var id = localStorage.getItem('d4e_cur');
    cur = chars[id] || chars[Object.keys(chars)[0]] || newChar();
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.onclick = function () {
        tab(b.getAttribute('data-tab'));
      };
    });
    document.querySelectorAll('#dataSubs [data-dsub]').forEach(function (b) {
      b.onclick = function () {
        dataSub(b.getAttribute('data-dsub'));
      };
    });
    wireReqs();
    setTimeout(function () {
      if (D4EShare.ready())
        D4EShare.list(REQ_KIND).then(
          function (rows) {
            REQS = rows.map(function (r) {
              return Object.assign({ id: r.id }, r.data || {});
            });
            reqCount();
          },
          function () {}
        );
    }, 1500);
    $('mClose').onclick = closeModal;
    $('modal').onclick = function (ev) {
      if (ev.target === $('modal')) closeModal();
    };
    $('chSel').onchange = function () {
      clearTimeout(upTimer);
      cur = chars[$('chSel').value];
      saveChars();
      renderEdit();
      if (cur && canAuto(cur) && (cur.mt || 0) > (cur.sy || 0)) queueUp();
      else syncNote(cur && cur.sy && canAuto(cur) ? '저장됨 · ' + (cur.pub ? '팀에 보임' : '내 보관용') : '');
      if (!canAuto(cur)) queueUp();
    };
    $('chNew').onclick = function () {
      cur = newChar();
      saveChars();
      renderEdit();
    };
    wireVers();
    $('chDel').onclick = function () {
      var rm = REMOTE[cur.id],
        mineRemote = !!(ME.hash && rm && rm.ownerHash === ME.hash && !cur.foreign);
      if (
        !confirm(
          '「' +
            (cur.name || '') +
            '」을(를) 지울까요?' +
            (mineRemote ? '\n저장된 것도 함께 지워져서 다른 기기와 팀 시트에서도 사라져요.' : '\n이 브라우저에서만 지워져요.')
        )
      )
        return;
      clearTimeout(upTimer);
      if (mineRemote) {
        var did = cur.id;
        D4EShare.del(did).catch(function (e) {
          toast('저장된 것을 지우지 못했어요: ' + e.message, true);
        });
        delete REMOTE[did];
      }
      delete SNAP[cur.id];
      delete chars[cur.id];
      cur = chars[Object.keys(chars)[0]] || newChar();
      saveChars();
      renderEdit();
    };
    $('chName').oninput = function () {
      cur.name = $('chName').value.trim();
      saveChars();
      var o = $('chSel').selectedOptions[0];
      if (o) o.textContent = cur.name || cur.id;
      var h = $('sheet').querySelector('h2');
      if (h && h.firstChild && h.firstChild.nodeType === 3) h.firstChild.nodeValue = (cur.name || '이름 없음') + ' ';
    };
    $('chLevel').onchange = function () {
      cur.level = +$('chLevel').value;
      rebuild();
    };
    $('gAuto').checked = glossAuto;
    $('gAuto').onchange = function () {
      glossAuto = $('gAuto').checked;
      localStorage.setItem('d4e_gauto', glossAuto ? '1' : '0');
      trOrig = {};
      if (db && !$('tab-edit').hidden) rebuild();
    };
    $('hideOpt').onchange = renderSelects;
    $('chTeam').onchange = function () {
      cur.team = $('chTeam').value;
      saveChars();
    };
    $('teamAdd').onclick = function () {
      teamEdit('');
    };
    $('teamRen').onclick = function () {
      teamEdit(teamView);
    };
    $('teamDelBtn').onclick = function () {
      teamDel(teamView);
    };
    wireSign();
    $('chSet').onchange = function () {
      cur.set = $('chSet').value;
      delete cur.setInit;
      saveChars();
      renderEdit();
    };
    /* 포트: 고른 그림을 세로 480 안으로 줄여 캐릭터에 함께 보관한다(팀 시트에도 같이 올라간다). */
    var setPort = function (f, cb) {
      if (!f || !/^image\//.test(f.type)) {
        alert('그림 파일을 놓아 주세요.');
        return;
      }
      var img = new Image(),
        url = URL.createObjectURL(f);
      img.onload = function () {
        var k = Math.min(1, 480 / img.height, 480 / img.width),
          c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/webp', 0.82);
        if (out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(url);
        cur.port = out;
        $('portFile').value = '';
        rebuild();
        if (cb) cb(out);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        alert('그림 파일을 읽지 못했어요.');
      };
      img.src = url;
    };
    /* 토큰 그림: 자르지 않고 통째로, 긴 쪽 512 까지 줄여 보관(2026-11-24: 전에는 정사각형 256 으로 잘랐음). 화면에서는 동그랗게 보이고 맵툴 토큰으로 나간다. */
    /* 스탠딩 · 컷신: 맵툴 토큰 안에 같이 넣는 그림. 자르지 않고 긴 쪽 1024 까지(2026-11-24). kind = 'face' | 'stand' | 'cut' | 폼 그림(form1~3). 초상(face) · 폼은 512 */
    var IMG_KINDS = ['face', 'stand', 'cut'].concat(D4EForms.KEYS);
    window.D4EImg = {
      set: function (kind, f, cb) {
        if (!cur || IMG_KINDS.indexOf(kind) < 0) return;
        if (!f || !/^image\//.test(f.type)) {
          alert('그림 파일을 골라 주세요.');
          return;
        }
        var img = new Image(),
          url = URL.createObjectURL(f);
        img.onload = function () {
          var k = Math.min(1, (kind === 'stand' || kind === 'cut' ? 1024 : 512) / Math.max(img.width, img.height)),
            c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/webp', 0.86);
          if (out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/png');
          URL.revokeObjectURL(url);
          cur[kind] = out;
          rebuild();
          if (cb) cb(out);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          alert('그림 파일을 읽지 못했어요.');
        };
        img.src = url;
      },
      del: function (kind, cb) {
        if (cur && cur[kind]) {
          delete cur[kind];
          rebuild();
        }
        if (cb) cb('');
      },
      get: function (kind) {
        return cur ? cur[kind] || '' : '';
      }
    };
    var setTok = function (f, cb) {
      if (!f || !/^image\//.test(f.type)) {
        alert('그림 파일을 놓아 주세요.');
        return;
      }
      var img = new Image(),
        url = URL.createObjectURL(f);
      img.onload = function () {
        var k = Math.min(1, 512 / Math.max(img.width, img.height)),
          c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/webp', 0.86);
        if (out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/png');
        URL.revokeObjectURL(url);
        cur.tok = out;
        $('tokFile').value = '';
        rebuild();
        if (cb) cb(out);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        alert('그림 파일을 읽지 못했어요.');
      };
      img.src = url;
    };
    window.D4EImg.setTok = setTok;
    window.D4EImg.setPort = setPort;
    if (!$('tokFile')) {
      var tf = document.createElement('input');
      tf.type = 'file';
      tf.accept = 'image/*';
      tf.id = 'tokFile';
      tf.hidden = true;
      document.body.appendChild(tf);
    }
    $('tokFile').onchange = function () {
      setTok($('tokFile').files[0]);
    };
    $('portFile').onchange = function () {
      setPort($('portFile').files[0]);
    };
    $('portDrop').onclick = function () {
      $('portFile').click();
    };
    ['portDrop', 'sheet'].forEach(function (id) {
      var z = $(id);
      z.addEventListener('dragover', function (ev) {
        if (ev.dataTransfer && [].indexOf.call(ev.dataTransfer.types, 'Files') >= 0) {
          ev.preventDefault();
          z.classList.add('drag');
        }
      });
      z.addEventListener('dragleave', function () {
        z.classList.remove('drag');
      });
      z.addEventListener('drop', function (ev) {
        ev.preventDefault();
        z.classList.remove('drag');
        (ev.target.closest && ev.target.closest('.ptok') ? setTok : setPort)(ev.dataTransfer.files[0]);
      });
    });
    $('portDel').onclick = function () {
      if (cur.port) {
        delete cur.port;
        rebuild();
      }
    };
    $('chShare').onclick = shareCur;
    $('teamRefresh').onclick = renderTeam;
    $('xmlFile').onchange = async function () {
      var f = $('xmlFile').files[0];
      if (!f) return;
      $('dataProg').textContent = '파일을 읽는 중이에요. 잠시만 기다려 주세요.';
      try {
        var d = await D4EData.importAny(f, function (n, p) {
          $('dataProg').textContent = '바꾸는 중… ' + n.toLocaleString() + '개 (' + Math.round(p * 100) + '%)';
        });
        $('dataProg').textContent = '끝났어요. ' + d.total.toLocaleString() + '개를 보관했어요.' + (d.bad ? ' 읽지 못한 요소 ' + d.bad + '개.' : '');
        useData({ groups: d.groups, total: d.total });
        await loadHouse();
        tab('edit');
      } catch (e) {
        $('dataProg').textContent = '불러오지 못했어요: ' + e.message;
      }
    };
    $('dataClear').onclick = async function () {
      if (!confirm('이 브라우저에 보관한 룰 데이터를 지울까요? 캐릭터는 남아요.')) return;
      await D4EData.clear();
      location.reload();
    };
    $('dataExport').onclick = async function () {
      $('dataExportMsg').textContent = '만드는 중이에요.';
      try {
        var size = await D4EData.exportPack();
        $('dataExportMsg').textContent = '내보냈어요 (' + (size / 1048576).toFixed(1) + 'MB).';
      } catch (e) {
        $('dataExportMsg').textContent = e.message;
      }
    };
    /* 조우의 일행 배치용(2026-11-24): 팀 시트 목록(팀을 안 주면 고른 팀)과, 시트 하나의 맵툴 자료 */
    var teamPcs = async function (team) {
      var tv = team || localStorage.getItem('d4e_team') || '',
        rows = await D4EShare.list(undefined, '', ['name', 'abilities', 'team', 'tok', 'port']);
      return rows
        .filter(function (r) {
          var d = r.data || {};
          return d.name && d.abilities && (!tv || d.team === tv);
        })
        .map(function (r) {
          return { id: r.id, name: r.data.name, tok: r.data.tok || r.data.port || '' };
        });
    };
    var mtDataOf = async function (id) {
      var row = await D4EShare.get(id),
        d = row && row.data;
      if (!d || !db) throw new Error('시트를 읽지 못했어요.');
      if (d.set) D4EHouse.apply(db, d.set);
      var ch = {
          id: id,
          name: d.name,
          port: d.port || '',
          tok: d.tok || '',
          face: d.face || '',
          stand: d.stand || '',
          cut: d.cut || '',
          hidePw: d.hidePw || [],
          abPick: d.abPick || {},
          fx: d.fx || {},
          level: d.level || 1,
          abilities: d.abilities || {},
          choices: d.choices || {},
          equip: d.equip || [],
          grants: d.grants || [],
          tr: shTr(d.tr || {}),
          ed: d.ed || {},
          hb: d.hb || [],
          hbx: d.hbx || [],
          st: d.st || [],
          pg: d.pg || {},
          bio: d.bio || {},
          set: d.set || '',
          team: d.team || ''
        },
        r = E.build(db, ch);
      ch.eq = d.eq || {};
      D4EForms.copy(ch, d);
      var out = mtData(ch, r);
      if (cur && cur.set !== d.set) D4EHouse.apply(db, cur.set || '');
      if (window.D4EFx && D4EFx.usePersonal) D4EFx.usePersonal((cur || {}).st);
      return out;
    };
    window.D4EApp = {
      storage: {
        save: function () {
          saveRaw();
        },
        chars: function () {
          return chars;
        },
        full: function () {
          storageFull();
        },
        idb: function () {
          return useIdb;
        }
      },
      teamPcs: teamPcs,
      /* 올라온 시트 한 줄의 요약을 지금 룰 데이터로 다시 낸다(옛 시트에 한국어 이름표 sum.ko 채우기) */
      sumOfRow: function (row) {
        var b = teamBuilt(row);
        return summary(b.ch, b.r);
      },
      mtDataOf: mtDataOf,
      /* 맵툴 토큰의 기능 이름(sk4e 의 이름) — 조우 기믹 편집 창의 판정 단추 */
      mtSkillNames: function () {
        return Object.keys(MT_SKILL).map(function (k) {
          return MT_SKILL[k][0];
        });
      },
      onePage: function () {
        if (db && cur && res) openOnePage(cur, res, ME.name);
      },
      mtData: mtData,
      hasChar: function () {
        return !!(db && cur && res);
      },
      charNames: function () {
        return Object.keys(chars)
          .map(function (k) {
            return chars[k].name;
          })
          .filter(Boolean);
      },
      gsub: gsub,
      vocab: function (key, n) {
        var V = vocabCache[key];
        if (!V) {
          var c = {};
          (db.byType['Power'] || []).forEach(function (p) {
            var v = (p.sp || {})[key];
            if (!v) return;
            (key === 'Keywords' ? String(v).split(',') : [String(v)]).forEach(function (x) {
              x = x.trim();
              if (x && x.length < 60) c[x] = (c[x] || 0) + 1;
            });
          });
          V = vocabCache[key] = Object.keys(c).sort(function (a, b) {
            return c[b] - c[a];
          });
        }
        return V.slice(0, n || 30);
      },
      canGM: canGM,
      isGM: isGM,
      me: function () {
        return ME;
      },
      curName: function () {
        return cur ? cur.name : '';
      },
      card: function (e) {
        return fields(e);
      },
      shName: function (id) {
        var t = SHTR[id];
        return (t && t.n) || '';
      },
      cardIn: function (e) {
        trCtx = { map: SHTR, edit: !!ME.hash, shared: true };
        var kc = calcCtx;
        calcCtx = null;
        try {
          return fields(e);
        } finally {
          calcCtx = kc;
        }
      },
      db: function () {
        return db;
      },
      esc: esc,
      nm: nm,
      typeKo: typeKo,
      openSearch: openSearch,
      status: status,
      houseChanged: function () {
        /* 12-19: 아르마 · 자작 물품의 파워 글을 고치면 아이템 파워 카드도 다시 만든다 */
        ITEMPW = {};
        if (!$('tab-edit').hidden) renderEdit();
        armaRedraw();
        if (window.D4EArmaDb && !$('tab-data').hidden) D4EArmaDb.render();
        status('룰 요소 ' + Object.keys(db.byId).length.toLocaleString() + '개 · 하우스룰 ' + D4EHouse.count() + '개');
      }
    };
    D4EHouse.start();
    await loadSign();
    loadShTr().then(function () {
      if (shLoaded && Object.keys(SHTR).length && db && cur && !$('tab-edit').hidden) rebuild();
    });
    loadTrPack().then(function (n) {
      if (n && db && cur && !$('tab-edit').hidden) rebuild();
      if (n && window.D4EDex && !$('tab-data').hidden) D4EDex.render();
    });
    status('데이터를 찾는 중…');
    /* 사이트의 기본 데이터가 먼저(고쳐 올린 판이 모두에게 바로 가게). 사이트에서 못 읽을 때만 이 브라우저에 예전에 보관한 것을 쓴다. */
    var d = (await D4EData.loadSite()) || (await D4EData.loadStored());
    if (d) {
      useData(d);
      await loadHouse();
      if (!fromNotes()) tab('edit');
      if (window.D4EEnc) D4EEnc.fromUrl();
      if (!ME.hash) queueUp();
      syncDown(true);
      window.addEventListener('focus', function () {
        syncDown();
      });
    } else {
      $('dataState').textContent = '아직 룰 데이터가 없어요. 아래에서 파일을 한 번 불러와 주세요.';
      status('룰 데이터 없음');
      tab('data');
    }
  }
  start();
})();
