/* 몬스터 (GM용): 레벨 · 역할로 4판 표준 수치를 채워 몬스터를 만들고, 불러온 자료집의 몬스터를 바탕으로 고친다.
 * 만든 몬스터는 공유 DB(kind = dnd4e_mon)에, 불러온 자료집은 이 브라우저에만 둔다(책 내용을 사이트에 올리지 않는다). */
(function () {
  'use strict';
  var KIND = 'dnd4e_mon',
    PACK_KEY = 'd4e_monpack';
  var $ = D4EUtil.$,
    esc = D4EUtil.esc;
  var ROLES = ['Skirmisher', 'Brute', 'Soldier', 'Lurker', 'Controller', 'Artillery'];
  var ROLE_KO = {
    Skirmisher: '척후',
    Brute: '맹수',
    Soldier: '병사',
    Lurker: '잠복',
    Controller: '제어',
    Artillery: '포격',
    Minion: '하수인',
    Blaster: '폭발형',
    Obstacle: '장애형',
    Warder: '수비형'
  };
  var TRAP_KO = { Trap: '함정', Hazard: '위험 요소', Terrain: '지형' };
  var TIERS = ['Standard', 'Elite', 'Solo', 'Minion'],
    TIER_KO = { Standard: '일반', Elite: '정예', Solo: '단독', Minion: '하수인' };
  var KINDS = [
    ['', '특성'],
    ['aura', '오라'],
    ['m', '근접 기본'],
    ['M', '근접'],
    ['r', '원거리 기본'],
    ['R', '원거리'],
    ['C', '근거리'],
    ['A', '범위']
  ];
  var KIND_KO = { '': '', aura: '오라', m: '근접 기본', M: '근접', r: '원거리 기본', R: '원거리', c: '근거리', C: '근거리', a: '범위', A: '범위' };
  var XP = [
    0, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 1000, 1200, 1400, 1600, 2000, 2400, 2800, 3200, 4150, 5100, 6050, 7000, 9000,
    11000, 13000, 15000, 19000
  ];
  var mine = [],
    pack = [],
    sel = null,
    editing = null,
    loaded = false,
    F = { q: '', role: '', lo: '', hi: '', kind: '' },
    orig = {},
    koCache = {};
  /* 자료집(영어 원문)은 번역해서 보여 주고, 「원문」 탭을 누른 것만 그대로 보여 준다 */
  function isEn(m) {
    return !!(m && (m._pack || m.src === 'MM') && !m.ko);
  }
  var koN = {};
  function nameKo(m) {
    if (!isEn(m) || !window.D4E_MONKO) return { n: m.n, type: m.type || '' };
    var c = koN[m.id];
    if (!c) {
      c = koN[m.id] = {
        n: koCache[m.id] ? koCache[m.id].n : m.nko || D4E_MONKO.name(m.n),
        type: D4E_MONKO.type ? D4E_MONKO.type(m.type) : m.type || ''
      };
    }
    return c;
  }
  /* 12-15 몬스터 자동화(js/mon_fx.js): 번역한 사본에도 영어 원문(추천을 읽는 곳)과 적어 둔 구문을 그대로 */
  function keepPwFx(m, o) {
    (o.pw || []).forEach(function (q, i) {
      var p = (m.pw || [])[i] || {};
      q.t_en = p.t;
      if (typeof p.fx === 'string') q.fx = p.fx;
    });
  }
  function ko(m) {
    if (!isEn(m) || !window.D4E_MONKO) return m;
    if (!koCache[m.id]) {
      var o = D4E_MONKO.mon(m),
        g = window.D4EApp && D4EApp.gsub;
      if (g)
        o.pw.forEach(function (p) {
          try {
            p.t = g(p.t);
          } catch (e) {}
        });
      keepPwFx(m, o);
      koCache[m.id] = o;
    }
    return koCache[m.id];
  }
  function shown(m) {
    return isEn(m) && !orig[m.id] ? ko(m) : m;
  }

  /* ---------- 4판 표준 수치 (MM3 이후의 표) ---------- */
  function roleOf(m) {
    return m.role === 'Minion' ? m.role2 || 'Skirmisher' : m.role;
  }
  function math(lv, role, tier) {
    lv = Math.max(1, Math.min(35, +lv || 1));
    var half = Math.floor(lv / 2);
    var hi = 16 + half,
      mid = 13 + half,
      lo = 10 + half,
      mod = function (v) {
        return Math.floor((v - 10) / 2);
      };
    var ab = { str: mid, con: mid, dex: mid, int: lo, wis: mid, cha: lo };
    if (role === 'Brute') {
      ab.str = hi;
      ab.con = hi;
    } else if (role === 'Soldier') {
      ab.str = hi;
      ab.con = mid;
    } else if (role === 'Skirmisher' || role === 'Lurker') {
      ab.dex = hi;
    } else if (role === 'Artillery') {
      ab.dex = hi;
      ab.int = mid;
    } else if (role === 'Controller') {
      ab.int = hi;
      ab.wis = hi;
      ab.cha = mid;
    }
    var f = role === 'Brute' ? 10 : role === 'Lurker' || role === 'Artillery' ? 6 : 8;
    var hp = f * (lv + 1) + ab.con;
    if (tier === 'Elite') hp *= 2;
    else if (tier === 'Solo') hp *= 4;
    else if (tier === 'Minion') hp = 1;
    var ac = lv + (role === 'Soldier' ? 16 : role === 'Brute' || role === 'Artillery' ? 12 : 14),
      nad = lv + 12;
    var fort = nad + (role === 'Brute' || role === 'Soldier' ? 1 : role === 'Artillery' ? -1 : 0),
      ref = nad + (role === 'Skirmisher' || role === 'Lurker' || role === 'Artillery' ? 1 : role === 'Brute' ? -1 : 0),
      will = nad + (role === 'Controller' ? 1 : 0);
    var dmg = lv + 8;
    if (role === 'Brute') dmg *= 1.25;
    if (tier === 'Minion') dmg = (lv + 8) / 2;
    var xp = (XP[Math.min(lv, 30)] || 19000) * (tier === 'Elite' ? 2 : tier === 'Solo' ? 5 : tier === 'Minion' ? 0.25 : 1);
    return {
      ab: ab,
      hp: hp,
      ac: ac,
      fort: fort,
      ref: ref,
      will: will,
      atkAC: lv + 5,
      atkNAD: lv + 3,
      dmg: Math.round(dmg),
      dmgArea: Math.round(dmg * 0.75),
      dmgLim: Math.round(dmg * 1.5),
      init: half + mod(ab.dex) + (role === 'Skirmisher' || role === 'Lurker' ? 2 : 0),
      xp: Math.round(xp),
      saves: tier === 'Elite' ? '+2' : tier === 'Solo' ? '+5' : '',
      ap: tier === 'Elite' ? '1' : tier === 'Solo' ? '2' : '',
      perc: half + mod(ab.wis)
    };
  }
  /* 평균 피해 → 주사위 식 (졸개는 고정 수치) */
  function dice(avg, flat) {
    avg = Math.max(1, Math.round(avg));
    if (flat) return String(avg);
    var die = avg >= 40 ? 10 : avg >= 22 ? 8 : avg >= 12 ? 8 : 6,
      n = Math.max(1, Math.round((avg * 0.55) / ((die + 1) / 2))),
      b = Math.round(avg - (n * (die + 1)) / 2);
    if (b < 0) {
      n = Math.max(1, n - 1);
      b = Math.round(avg - (n * (die + 1)) / 2);
    }
    return n + 'd' + die + (b > 0 ? ' + ' + b : '');
  }
  function blank() {
    var m = {
      id: '',
      n: '새 몬스터',
      lv: 1,
      role: 'Skirmisher',
      tier: 'Standard',
      leader: false,
      type: '중형 자연 인간형',
      senses: '',
      speed: '6',
      align: '무성향',
      lang: '',
      skills: '',
      eq: '',
      immune: '',
      resist: '',
      vuln: '',
      note: '',
      pw: []
    };
    fill(m, true);
    return m;
  }
  function fill(m, all) {
    var r = math(m.lv, roleOf(m), m.tier),
      set = function (k, v) {
        if (all || m[k] === '' || m[k] == null) m[k] = String(v);
      };
    ['hp', 'ac', 'fort', 'ref', 'will', 'init', 'xp'].forEach(function (k) {
      set(k, r[k]);
    });
    Object.keys(r.ab).forEach(function (k) {
      set(k, r.ab[k]);
    });
    if (all) {
      m.saves = r.saves;
      m.ap = r.ap;
      if (!m.senses || /^Perception [+\-]\d+$/.test(m.senses) || /^지각 [+\-]\d+$/.test(m.senses))
        m.senses = '지각 ' + (r.perc >= 0 ? '+' : '') + r.perc;
    }
    return m;
  }
  function atkTpl(m, kind) {
    var r = math(m.lv, roleOf(m), m.tier),
      mn = m.tier === 'Minion';
    if (kind === 'A' || kind === 'C')
      return {
        n: kind === 'A' ? '범위 공격' : '근거리 공격',
        k: kind,
        act: '표준',
        use: '조우',
        kw: '',
        t:
          (kind === 'A' ? '범위 폭발 1 (10칸 안)' : '근거리 분사 3') +
          '; +' +
          r.atkNAD +
          ' vs. Ref; ' +
          dice(mn ? r.dmg : r.dmgLim * 0.75, mn) +
          ' 피해.'
      };
    if (kind === 'R' || kind === 'r')
      return { n: '원거리 공격', k: 'r', act: '표준', use: '무제한', kw: '', t: '원거리 10; +' + r.atkAC + ' vs. AC; ' + dice(r.dmg, mn) + ' 피해.' };
    if (kind === 'lim')
      return {
        n: '강한 일격',
        k: 'M',
        act: '표준',
        use: '조우',
        kw: '',
        t: '+' + r.atkAC + ' vs. AC; ' + dice(mn ? r.dmg : r.dmgLim, mn) + ' 피해.'
      };
    return { n: '기본 공격', k: 'm', act: '표준', use: '무제한', kw: '', t: '+' + r.atkAC + ' vs. AC; ' + dice(r.dmg, mn) + ' 피해.' };
  }

  /* ---------- 읽기 · 쓰기 ---------- */
  function gm() {
    return !window.D4EApp || D4EApp.isGM();
  }
  var sitePack = null,
    PACK_URL = 'data/monster-pack.json';
  /* 이 브라우저에 불러온 자료집은 IndexedDB 에 둔다(자료집이 커서 localStorage 5MB 를 넘음). 예전 localStorage 것은 처음 읽을 때 옮긴다 */
  var localPack = [];
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('d4e_mon', 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore('kv');
      };
      r.onsuccess = function () {
        res(r.result);
      };
      r.onerror = function () {
        rej(r.error);
      };
    });
  }
  async function kvGet(k) {
    var db = await idb();
    return new Promise(function (res) {
      var q = db.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = function () {
        res(q.result);
      };
      q.onerror = function () {
        res(null);
      };
    });
  }
  async function kvSet(k, v) {
    var db = await idb();
    return new Promise(function (res, rej) {
      var tx = db.transaction('kv', 'readwrite'),
        st = tx.objectStore('kv');
      if (v == null) st.delete(k);
      else st.put(v, k);
      tx.oncomplete = function () {
        res();
      };
      tx.onerror = function () {
        rej(tx.error);
      };
    });
  }
  async function loadLocal() {
    var a = null;
    try {
      a = await kvGet(PACK_KEY);
      if (!a) {
        var old = localStorage.getItem(PACK_KEY);
        if (old) {
          a = JSON.parse(old);
          await kvSet(PACK_KEY, a);
          localStorage.removeItem(PACK_KEY);
        }
      }
    } catch (e) {
      try {
        a = JSON.parse(localStorage.getItem(PACK_KEY) || '[]');
      } catch (e2) {
        a = [];
      }
    }
    localPack = Array.isArray(a) ? a : [];
  }
  async function setLocal(a) {
    localPack = Array.isArray(a) ? a : [];
    try {
      await kvSet(PACK_KEY, localPack.length ? localPack : null);
      localStorage.removeItem(PACK_KEY);
    } catch (e) {
      localStorage.setItem(PACK_KEY, JSON.stringify(localPack));
    }
  }
  function loadPack() {
    var site = sitePack || [],
      key = function (m) {
        return String(m.n || '').toLowerCase() + (m.trap ? '|t' : '|m');
      },
      seen = {};
    /* 사이트 기본 자료집(data/monster-pack.json) + 이 브라우저에 불러온 자료집. 같은 이름이 둘 다 있으면 사이트 것(새 자료 기준, 2026-11-17 망령 님) */
    pack = [];
    site.forEach(function (m) {
      seen[key(m)] = 1;
      pack.push(m);
    });
    localPack.forEach(function (m) {
      if (!seen[key(m)]) pack.push(m);
    });
    packFrom = localPack.length && site.length ? 'both' : localPack.length ? 'local' : site.length ? 'site' : '';
    pack.forEach(function (m, i) {
      m.id = m.id || 'pk' + i;
      m._pack = 1;
      (m.pw || []).forEach(fixPackPw);
    });
    koCache = {};
    koN = {};
    borrowIndex = null;
  }
  /* 12-14 감우(전체 검토): 자료집 247개 파워가 행동 · 사용 조건을 kw 에 「standard, recharge 6」 꼴로 담고 act · use 는 비어 있다(컴펜디엄 ✦ 줄). 그대로 두면 맵툴에서 「상시 · 행동 없음」 에 재충전도 안 되므로 자리를 바로잡는다 */
  function fixPackPw(p) {
    if (p.act || p.use || !p.kw) return;
    var parts = String(p.kw).split(/\s*[,;]\s*/),
      rest = [];
    parts.forEach(function (x) {
      var l = x.toLowerCase();
      if (!p.act && /^(standard|minor|move|free|immediate (interrupt|reaction)|opportunity)( action)?$/.test(l)) p.act = x;
      else if (!p.use && /^(at-will|encounter|daily|recharge\b.*)$/.test(l)) p.use = x;
      else rest.push(x);
    });
    if (p.act || p.use) p.kw = rest.join(', ');
  }
  async function readPackFile(f) {
    var text = /\.gz$/i.test(f.name) ? await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).text() : await f.text();
    var a = JSON.parse(text);
    if (!Array.isArray(a)) throw new Error('몬스터 목록 파일이 아니에요.');
    return a;
  }
  var packFrom = '';
  async function loadSitePack() {
    if (sitePack !== null) return;
    sitePack = false;
    try {
      var r = await fetch(PACK_URL + '?v=' + (document.querySelector('meta[name=d4e-version]') || {}).content, { cache: 'no-cache' });
      if (r.ok) {
        var a = await r.json();
        if (Array.isArray(a) && a.length) sitePack = a;
      }
    } catch (e) {}
  }
  async function load() {
    await Promise.all([loadSitePack(), loadLocal()]);
    loadPack();
    try {
      mine = (await D4EShare.list(KIND)).map(function (r) {
        var d = r.data || {};
        d.id = r.id;
        return d;
      });
      await D4EEncFold.load();
    } catch (e) {
      mine = [];
      note('공유 DB에서 몬스터를 읽지 못했어요: ' + e.message);
    }
    loaded = true;
  }
  function note(t) {
    var n = $('monNote');
    if (n) {
      n.textContent = t || '';
      n.hidden = !t;
    }
  }
  function all() {
    return mine.concat(pack);
  }
  function byId(id) {
    return (
      all().filter(function (m) {
        return m.id === id;
      })[0] || null
    );
  }
  function clean(m) {
    var o = {};
    Object.keys(m).forEach(function (k) {
      if (k.charAt(0) !== '_') o[k] = m[k];
    });
    if (Array.isArray(o.pw))
      o.pw = o.pw.map(function (p) {
        var q = {};
        Object.keys(p).forEach(function (k) {
          if (k.charAt(0) !== '_') q[k] = p[k];
        });
        return q;
      });
    return o;
  }
  async function save(m) {
    var me = (window.D4EApp && D4EApp.me()) || {};
    if (!m.id || m._pack || /^pk\d+$/.test(m.id)) m.id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    delete m._pack;
    var d = clean(m);
    d.by = d.by || me.name || '';
    d.at = Date.now();
    if (d.fold == null) d.fold = D4EEncFold.home();
    await D4EShare.put(m.id, d, KIND);
    var i = mine.findIndex(function (x) {
      return x.id === m.id;
    });
    if (i >= 0) mine[i] = d;
    else mine.unshift(d);
    return d;
  }

  /* 12-30: 만든 몬스터도 캠페인(조우의 맨 위 폴더)별로 나뉘고, 그 폴더의 「볼 사람」에게만 보인다. 캠페인 폴더를 지울 때 js/enc_fold.js 가 부른다 */
  async function refold(from, to) {
    var L = mine.filter(function (m) {
      return m.fold === from;
    });
    for (var i = 0; i < L.length; i++) await save(Object.assign({}, L[i], { fold: to }));
  }
  function campSel(m) {
    return selc(
      'fold',
      m.fold == null ? D4EEncFold.home() : D4EEncFold.topOf(m.fold),
      [['', '없음 (나만 보기)']].concat(
        D4EEncFold.tops().map(function (f) {
          return [f.id, f.n + ' (' + D4EEncSee.text(f) + ')'];
        })
      )
    );
  }
  function campTag(m) {
    var f = D4EEncFold.tops().filter(function (x) {
      return x.id === D4EEncFold.topOf(m.fold);
    })[0];
    return f ? '<em title="볼 사람: ' + esc(D4EEncSee.text(f)) + '">' + esc(f.n) + '</em>' : '';
  }

  /* ---------- 스탯 블록 ---------- */
  function sg(v) {
    v = String(v == null ? '' : v).trim();
    return v === '' ? '' : /^[+\-]/.test(v) ? v : '+' + v;
  }
  function mod(v, lv) {
    v = +v;
    if (!v) return '';
    var x = Math.floor((v - 10) / 2) + Math.floor((+lv || 0) / 2);
    return v + ' (' + (x >= 0 ? '+' : '') + x + ')';
  }
  /* 등급 · 역할 이름표: ['정예 ', '병사'] */
  function tierRole(m) {
    return [
      m.tier && m.tier !== 'Standard' && m.tier !== 'Minion' ? TIER_KO[m.tier] + ' ' : '',
      m.role === 'Minion' || m.tier === 'Minion'
        ? '하수인' + (m.role !== 'Minion' ? ' ' + (ROLE_KO[m.role] || m.role) : '')
        : ROLE_KO[m.role] || m.role
    ];
  }
  function block(m) {
    var names = tierRole(m),
      tier = names[0],
      role = names[1];
    var ln = function (a, b) {
        return b ? '<div class="mb-l"><b>' + a + '</b> ' + esc(b) + '</div>' : '';
      },
      hpN = +m.hp || 0;
    var h =
      '<div class="mblock r-' +
      esc(String(m.role || '').toLowerCase()) +
      ' t-' +
      esc(String(m.tier || '').toLowerCase()) +
      '"><div class="mb-h">' +
      (m.img ? '<img class="mb-img" src="' + esc(m.img) + '" alt="">' : '') +
      '<div class="mb-t"><b>' +
      esc(m.n) +
      (m.n_en ? ' <small>' + esc(m.n_en) + '</small>' : '') +
      (m.q ? ' <i title="자료집에서 이름을 확실히 못 읽었어요. 확인해 주세요">?</i>' : '') +
      '</b><span>' +
      esc(m.type || '') +
      '</span></div><div class="mb-r"><b>' +
      (m.trap && !+m.lv ? esc(TRAP_KO[m.ttype] || m.ttype || '함정') : (m.lv || 1) + '레벨 ' + tier + role + (m.leader ? ' (지휘)' : '')) +
      '</b>' +
      (m.trap && !+m.xp ? '' : '<span>XP ' + esc(Number(m.xp || 0).toLocaleString()) + '</span>') +
      '</div></div><div class="mb-b">' +
      (m.flavor ? '<div class="mb-l mb-fl"><i>' + esc(m.flavor) + '</i></div>' : '');
    if (!m.trap || m.init || m.senses)
      h += '<div class="mb-l"><b>우선권</b> ' + esc(sg(m.init) || '-') + (m.senses ? ' &nbsp; <b>감각</b> ' + esc(m.senses) : '') + '</div>';
    (m.pw || [])
      .filter(function (p) {
        return p.k === 'aura';
      })
      .forEach(function (p) {
        h +=
          '<div class="mb-l"><b>' +
          esc(p.n) +
          '</b>' +
          (p.kw ? ' (' + esc(p.kw) + ')' : '') +
          ' ' +
          esc(p.use || '오라') +
          '; ' +
          esc(p.t) +
          '</div>' +
          (window.D4EMonFx ? D4EMonFx.blockLine(m, p) : '');
      });
    if (!m.trap || m.hp)
      h +=
        '<div class="mb-l"><b>HP</b> ' +
        esc(m.hp) +
        (m.tier === 'Minion' || hpN <= 1
          ? '; ' + esc(m.hpnote || '빗나간 공격은 하수인에게 피해를 주지 못한다.')
          : '; <b>반죽음</b> ' + Math.floor(hpN / 2) + (m.hpnote ? '; ' + esc(m.hpnote) : '')) +
        '</div>';
    if (!m.trap || m.ac)
      h +=
        '<div class="mb-def"><span><small>AC</small><b>' +
        esc(m.ac) +
        '</b></span><span><small>Fort</small><b>' +
        esc(m.fort) +
        '</b></span><span><small>Ref</small><b>' +
        esc(m.ref) +
        '</b></span><span><small>Will</small><b>' +
        esc(m.will) +
        '</b></span></div>';
    h +=
      ln('면역', m.immune) +
      ln('저항', m.resist) +
      ln('취약', m.vuln) +
      ln('내성 굴림', m.saves) +
      ln('이동', m.speed) +
      ln('행동 점수', m.ap) +
      '</div><div class="mb-p">';
    (m.pw || [])
      .filter(function (p) {
        return p.k !== 'aura';
      })
      .forEach(function (p) {
        var head = [p.act, p.use].filter(Boolean).join('; ');
        h +=
          '<div class="mb-pw' +
          (p.k ? ' mb-atk' : '') +
          '"><div class="mb-pn">' +
          (p.k ? '<i class="mb-ic">' + esc(KIND_KO[p.k] || p.k) + '</i>' : '') +
          '<b>' +
          esc(p.n || '') +
          '</b>' +
          (head ? ' <span>(' + esc(head) + ')</span>' : '') +
          (p.kw ? ' <em>✦ ' + esc(p.kw) + '</em>' : '') +
          '</div>' +
          (p.t ? '<div class="mb-pt">' + esc(p.t).replace(/\n/g, '<br>') + '</div>' : '') +
          (window.D4EMonFx ? D4EMonFx.blockLine(m, p) : '') +
          '</div>';
      });
    h +=
      '</div><div class="mb-f">' +
      ln('성향', m.align) +
      ln('언어', m.lang) +
      ln('기술', m.skills) +
      (m.trap && !m.str
        ? ''
        : '<div class="mb-ab">' +
          [
            ['근력', 'str'],
            ['건강', 'con'],
            ['민첩', 'dex'],
            ['지능', 'int'],
            ['지혜', 'wis'],
            ['매력', 'cha']
          ]
            .map(function (a) {
              return '<span><small>' + a[0] + '</small>' + esc(mod(m[a[1]], m.lv) || '-') + '</span>';
            })
            .join('') +
          '</div>') +
      ln('장비', m.eq) +
      (m.src && m._pack ? ln('출처', m.src) : '') +
      D4EWild.blockHtml(m) +
      ln('메모', m.note) +
      '</div></div>';
    return h;
  }

  /* ---------- 화면 ---------- */
  var srcPick = D4EMonSrc.create(all, renderList);
  function filtered() {
    var q = F.q.trim().toLowerCase(),
      inBooks = srcPick.typed(q);
    return all()
      .filter(function (m) {
        if (!srcPick.pass(m)) return false;
        if (F.role && m.role !== F.role && !(F.role === 'Minion' && m.tier === 'Minion')) return false;
        if (F.lo && +m.lv < +F.lo) return false;
        if (F.hi && +m.lv > +F.hi) return false;
        if (F.kind === 'mon' && m.trap) return false;
        if (F.kind === 'trap' && !m.trap) return false;
        if (inBooks) return inBooks(m);
        if (
          q &&
          (m.n + ' ' + (m.type || '') + ' ' + (m.src || '') + ' ' + (isEn(m) ? nameKo(m).n + ' ' + nameKo(m).type : '')).toLowerCase().indexOf(q) < 0
        )
          return false;
        return true;
      })
      .sort(function (a, b) {
        return (a._pack ? 1 : 0) - (b._pack ? 1 : 0) || +a.lv - +b.lv || (a.n < b.n ? -1 : 1);
      });
  }
  function renderList() {
    var box = $('monList');
    if (!box) return;
    var L = filtered();
    $('monCount').textContent =
      L.length +
      '개' +
      (pack.length
        ? ' · 자료집 ' +
          pack.length +
          { site: ' (사이트 기본)', local: ' (이 브라우저)', both: ' (사이트 기본 + 이 브라우저 ' + localPack.length + ')' }[packFrom]
        : '') +
      (mine.length ? ' · 만든 것 ' + mine.length : '');
    box.innerHTML = L.length
      ? L.slice(0, 400)
          .map(function (m) {
            return (
              '<div class="mrow r-' +
              esc(String(m.role || '').toLowerCase()) +
              (sel === m.id ? ' on' : '') +
              '" data-mid="' +
              esc(m.id) +
              '"><i>' +
              (m.trap && !+m.lv ? '-' : m.lv || 1) +
              '</i>' +
              (m.img ? '<img class="mrow-img" src="' + esc(m.img) + '" alt="">' : '') +
              '<b title="' +
              esc(m.n) +
              '">' +
              esc(isEn(m) ? nameKo(m).n : m.n) +
              '</b><span>' +
              (m.trap ? esc(TRAP_KO[m.ttype] || '함정') + ' ' : '') +
              (m.tier && m.tier !== 'Standard' ? TIER_KO[m.tier] + ' ' : '') +
              (m.role === 'Minion' || m.ttype === 'Terrain' ? '' : ROLE_KO[m.role] || m.role || '') +
              '</span>' +
              (m._pack ? '<em title="출처 ' + esc(m.src || '자료집') + '">' + esc(m.src || '자료집') + '</em>' : campTag(m)) +
              '</div>'
            );
          })
          .join('') + (L.length > 400 ? '<p class="hint">400개까지만 보여요. 검색 · 레벨 · 종류로 좁혀 주세요.</p>' : '')
      : '<p class="hint">' +
        (all().length ? '조건에 맞는 몬스터가 없어요.' : '아직 몬스터가 없어요. 「+ 새 몬스터」로 만들거나, 자료집 파일을 불러와 보세요.') +
        '</p>';
  }
  /* 다른 화면(조우 판)에서 몬스터 사본을 고칠 때: ext = { box: 칸 id, cb: 끝났을 때 부를 함수 } — DB에는 쓰지 않는다 */
  var ext = null;
  function editIn(boxId, m, cb) {
    if (editing && !ext) {
      alert('「몬스터 목록」에서 고치던 것이 있어요. 먼저 저장하거나 취소해 주세요.');
      return false;
    }
    editing = JSON.parse(JSON.stringify(m));
    if (!Array.isArray(editing.pw)) editing.pw = [];
    foldInit(editing);
    ext = { box: boxId, cb: cb };
    renderView();
    return true;
  }
  function editEnd() {
    if (ext) {
      ext = null;
      editing = null;
    }
  }
  function renderView() {
    if (ext) {
      var xb = $(ext.box);
      if (xb && editing)
        xb.innerHTML =
          '<p class="hint">이 조우에 올린 사본만 바뀌어요. 같은 몬스터 토큰은 함께 바뀌고, 「몬스터 목록」의 원본은 그대로예요.</p>' + form(editing);
      if (xb && editing) monPicIn(xb);
      return;
    }
    var box = $('monView');
    if (!box) return;
    box.parentNode.classList.toggle('editing', !!editing);
    if (editing) {
      box.innerHTML = form(editing);
      monPicIn(box);
      return;
    }
    var m = sel && byId(sel);
    if (!m) {
      box.innerHTML = '<p class="hint">왼쪽에서 몬스터를 고르면 스탯 블록이 여기에 나와요.</p>';
      return;
    }
    var en = isEn(m),
      tabs = en
        ? '<span class="trtab"><button data-mact="vtr" class="' +
          (orig[m.id] ? '' : 'on') +
          '">번역</button><button data-mact="vor" class="' +
          (orig[m.id] ? 'on' : '') +
          '">원문</button></span>'
        : '';
    var mv = shown(m);
    box.innerHTML =
      '<div class="mbar">' +
      tabs +
      '<button data-mact="tok" title="맵툴 토큰 파일(.rptok)로 받아요. 맵 위로 끌어다 놓으면 돼요">맵툴 토큰</button>' +
      (window.D4EMt ? D4EMt.fmtSelect() : '') +
      (m._pack
        ? '<button data-mact="base">이걸 바탕으로 새로 만들기</button>'
        : '<button data-mact="edit">고치기</button><button class="ghost" data-mact="base">복사해서 새로</button><button class="ghost" data-mact="del">지우기</button>') +
      '</div>' +
      block(mv) +
      '<p class="hint">그림 파일을 이 칸으로 끌어다 놓거나, 복사한 그림을 Ctrl+V 로 붙여 넣으면 이 몬스터의 그림이 돼요.</p>' +
      (en && !orig[m.id]
        ? '<p class="hint">자동 번역이에요. 규칙으로 못 옮긴 문장은 영어가 섞여 있어요. 「원문」 탭에서 원래 글을 볼 수 있고, 「이걸 바탕으로 새로 만들기」로 손봐서 쓸 수 있어요.</p>'
        : '');
  }
  function inp(k, v, w, ph) {
    return (
      '<input type="text" data-mf="' +
      k +
      '" value="' +
      esc(v == null ? '' : v) +
      '"' +
      (w ? ' style="width:' + w + '"' : '') +
      (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      '>'
    );
  }
  function selc(k, v, opts) {
    return (
      '<select data-mf="' +
      k +
      '">' +
      opts
        .map(function (o) {
          var val = Array.isArray(o) ? o[0] : o,
            lab = Array.isArray(o) ? o[1] : o;
          return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(lab) + '</option>';
        })
        .join('') +
      '</select>'
    );
  }
  /* ---------- 파워 편집 칸 ----------
   * 저장되는 것은 여전히 p.t(글) 하나다. 편집하는 동안만 p._x 에 칸으로 나눠 두고, 읽을 때마다 글로 다시 합친다(pwJoin).
   * 글을 나눴다 합쳐서 원래 글과 같을 때만 칸으로 연다. 다르면 글 그대로 두고 「칸으로 나누기」를 누를 수 있다. */
  var DEF_KO = { ac: 'AC', fortitude: 'Fort', fort: 'Fort', '인내': 'Fort', reflex: 'Ref', ref: 'Ref', '반사': 'Ref', will: 'Will', '의지': 'Will' };
  var ACTS = ['표준', '이동', '보조', '자유', '즉각 개입', '즉각 반응', '기회', ''],
    USES = ['무제한', '조우', '일일', '재충전 6', '재충전 5 6', '재충전 4 5 6', '재충전 3 4 5 6'];
  /* 사거리: 모양을 고르고 숫자를 적는다. [키, 이름, 숫자 칸 수, 기본값] */
  var RG = {
    m: [
      ['adj', '인접 (근접 1칸)', 0],
      ['reach', '도달', 1, [2]]
    ],
    r: [
      ['rng', '원거리', 1, [10]],
      ['rng2', '원거리 (가까이/멀리)', 2, [10, 20]]
    ],
    C: [
      ['cburst', '근거리 폭발', 1, [1]],
      ['cblast', '근거리 분사', 1, [3]]
    ],
    A: [
      ['aburst', '범위 폭발', 2, [1, 10]],
      ['awall', '범위 벽', 2, [8, 10]]
    ]
  };
  RG.M = RG.m;
  RG.R = RG.r;
  var RG_ALL = RG.m.concat(RG.r, RG.C, RG.A),
    RG_LBL = { reach: ['칸'], rng: ['칸'], rng2: ['', '칸'], cburst: [''], cblast: [''], aburst: ['', '칸 안'], awall: ['', '칸 안'] };
  function rgParse(v) {
    v = String(v || '').trim();
    var m;
    if (!v || /^(근접|근접 1|간격 1|도달 1|melee|reach 1)$/i.test(v)) return { t: 'adj' };
    if ((m = /^(?:간격|도달|reach)\s*(\d+)$/i.exec(v))) return { t: 'reach', a: m[1] };
    if ((m = /^(?:원거리|ranged)\s*(\d+)\s*\/\s*(\d+)$/i.exec(v))) return { t: 'rng2', a: m[1], b: m[2] };
    if ((m = /^(?:원거리|ranged)\s*(\d+)$/i.exec(v))) return { t: 'rng', a: m[1] };
    if ((m = /^(?:근거리 폭발|close burst)\s*(\d+)$/i.exec(v))) return { t: 'cburst', a: m[1] };
    if ((m = /^(?:근거리 분사|close blast)\s*(\d+)$/i.exec(v))) return { t: 'cblast', a: m[1] };
    if ((m = /^(?:범위 폭발|area burst)\s*(\d+)\s*\(?\s*(?:within\s*)?(\d+)\s*(?:칸 안|칸 이내|squares)?\s*\)?$/i.exec(v)))
      return { t: 'aburst', a: m[1], b: m[2] };
    if ((m = /^(?:범위 벽|area wall)\s*(\d+)\s*\(?\s*(?:within\s*)?(\d+)\s*(?:칸 안|칸 이내|squares)?\s*\)?$/i.exec(v)))
      return { t: 'awall', a: m[1], b: m[2] };
    return { t: 'txt' };
  }
  function rgText(t, a, b) {
    a = Math.max(1, +a || 1);
    b = Math.max(1, +b || 1);
    return t === 'adj'
      ? ''
      : t === 'reach'
        ? '도달 ' + a
        : t === 'rng'
          ? '원거리 ' + a
          : t === 'rng2'
            ? '원거리 ' + a + '/' + b
            : t === 'cburst'
              ? '근거리 폭발 ' + a
              : t === 'cblast'
                ? '근거리 분사 ' + a
                : t === 'aburst'
                  ? '범위 폭발 ' + a + ' (' + b + '칸 안)'
                  : t === 'awall'
                    ? '범위 벽 ' + a + ' (' + b + '칸 안)'
                    : null;
  }
  function rgForm(t) {
    return RG_ALL.filter(function (o) {
      return o[0] === t;
    })[0];
  }
  /* 대상: 빈 값은 기본(한 개체 / 범위 내 모든 개체)이라 글에 적지 않는다 */
  var TG1 = [
    '',
    '크리처 하나 또는 둘',
    '크리처 둘',
    '크리처 셋',
    '적 하나',
    '반죽음 상태인 크리처 하나',
    '멍한 크리처 하나',
    '넘어진 크리처 하나',
    '붙잡힌 크리처 하나',
    '고정 상태인 크리처 하나',
    '둔화된 크리처 하나',
    '견제된 크리처 하나',
    '전투 우위를 가진 크리처 하나'
  ];
  var TGA = [
    '',
    '범위 내 모든 적',
    '범위 내 적 하나',
    '범위 내 크리처 하나 또는 둘',
    '범위 내 반죽음 상태인 모든 적',
    '범위 내 모든 아군',
    '범위 내 자신과 모든 아군'
  ];
  /* 12-14 감우 「조우 제작기 몬스터 추출 신버전 호환 시험」: 공격 굴림(「+10 vs AC」) 앞의 「;」 조각이 사거리 · 대상 · 설명문 중 무엇인지.
   * 「…만 · only」 로 끝나면 대상, 사거리 낱말로 시작하거나 짧으면 사거리, 그 밖의 문장(「놀 청소부는 돌진하여 … 공격을 한다」 — 자료집 671개)은 효과로. 전엔 전부 사거리로 들어가 토큰의 「사거리」 에 문장이 나왔다 */
  var RANGE_WORD = /^(Reach|Ranged|Close|Area|Melee|간격|도달|원거리|근거리|범위|근접|오라|aura)/i;
  function preSegKind(x) {
    if (/^(targets?)\b|대상|\bonly\s*[.:]?$|만$/i.test(x)) return 'target';
    if (RANGE_WORD.test(x) || x.length <= 12) return 'range';
    return 'effect';
  }
  /* 12-30 망령 「원거리 광역기로 표시는 뜨는데 명중굴림을 안하는 기능 · 확정명중류들」: 글에서 「+10 vs. AC」 자리에 「확정 명중」 이라고 적으면 굴림 없는 공격.
   * 자료집 문장 속 낱말과 헷갈리지 않게 「;」 로 나뉜 한 조각일 때만 읽는다 */
  var SURE = '확정';
  function atkMark(t) {
    var m = /([+\-]\d+)\s*vs\.?\s*(AC|Fortitude|Reflex|Will|Fort|Ref|인내|반사|의지)/i.exec(t);
    if (m) return { index: m.index, end: m.index + m[0].length, bonus: String(+m[1]), vs: DEF_KO[m[2].toLowerCase()] || 'AC' };
    m = /(^|;\s*)(?:확정|자동) 명중\s*(?=[;.,]|$)/.exec(t);
    return m && { index: m.index + m[1].length, end: m.index + m[0].length, bonus: '', vs: SURE };
  }
  /* 「+12 vs. AC」 또는 「확정 명중」 */
  function atkText(bonus, vs) {
    var b = String(bonus == null ? '' : bonus).trim();
    if (vs === SURE) return '확정 명중';
    return b === '' ? '' : (/^[+\-]/.test(b) ? b : '+' + b) + ' vs. ' + (vs || 'AC');
  }
  function pwSplit(p) {
    var x = { trigger: '', range: '', target: '', bonus: '', vs: 'AC', dice: '', dtype: '', hit: '', miss: '', effect: '' },
      main = [];
    String(p.t || '')
      .split(/\n/)
      .forEach(function (l) {
        l = l.trim();
        if (!l) return;
        var mm;
        if ((mm = /^(?:빗나감|빗나가면|Miss)\s*:\s*/i.exec(l)) && !x.miss) x.miss = l.slice(mm[0].length);
        else if ((mm = /^(?:효과|Effect)\s*:\s*/i.exec(l)) && !x.effect) x.effect = l.slice(mm[0].length);
        else if ((mm = /^(?:유발 조건|발동|발동 조건|Trigger)\s*:\s*/i.exec(l)) && !x.trigger) x.trigger = l.slice(mm[0].length);
        else main.push(l);
      });
    var t = main.join(' '),
      am = atkMark(t);
    if (!am) {
      var r0 = /^((?:Reach|Ranged|Close|Area|Melee|간격|도달|원거리|근거리|범위|근접)[^;.]*)[;.]\s*/i.exec(t);
      if (r0) {
        x.range = r0[1];
        t = t.slice(r0[0].length);
      }
      x.hit = t;
      x.noatk = true;
      return x;
    }
    x.bonus = am.bonus;
    x.vs = am.vs;
    t.slice(0, am.index)
      .split(';')
      .map(function (y) {
        return y.trim();
      })
      .filter(Boolean)
      .forEach(function (y) {
        var kind = preSegKind(y);
        if (kind === 'effect') x.effect = x.effect ? y + ' ' + x.effect : y;
        else if (kind === 'target' || x.range)
          x.target = x.target ? x.target + '; ' + y.replace(/^(targets?|대상)\s*:?\s*/i, '') : y.replace(/^(targets?|대상)\s*:?\s*/i, '');
        else x.range = y;
      });
    var rest = t.slice(am.end).replace(/^\s*[;,.]\s*/, ''),
      dm = /^(\d+d\d+(?:\s*[+\-]\s*\d+)?|\d+)\s+((?:[^,.;(]*?\s)?)(?:damage|피해)/i.exec(rest);
    if (dm) {
      x.dice = dm[1];
      x.dtype = dm[2].trim();
      x.hit = rest
        .slice(dm[0].length)
        .replace(/^\s*[,;]\s*/, '')
        .replace(/^\.\s*/, '')
        .trim();
    } else x.hit = rest.trim();
    return x;
  }
  function pwJoin(x) {
    var head = [x.range, x.target ? '대상: ' + x.target : ''].filter(Boolean),
      atk = x.noatk ? '' : atkText(x.bonus, x.vs);
    if (atk) head.push(atk);
    var dmg = x.dice && !x.noatk ? String(x.dice).trim() + ' ' + (x.dtype ? String(x.dtype).trim() + ' ' : '') + '피해' : '',
      hit = String(x.hit || '').trim(),
      tail = dmg && hit ? dmg + (hit.charAt(0) === '(' ? ' ' : ', ') + hit : dmg || hit;
    var line = head.join('; ') + (tail ? (head.length ? '; ' : '') + tail : '');
    if (line && !/[.!?)…]$/.test(line)) line += '.';
    return [x.trigger ? '유발 조건: ' + x.trigger : '', line, x.miss ? '빗나감: ' + x.miss : '', x.effect ? '효과: ' + x.effect : '']
      .filter(Boolean)
      .join('\n');
  }
  function pwSame(a, b) {
    var n = function (v) {
      return String(v || '')
        .replace(/\s+/g, ' ')
        .replace(/[.]\s*$/, '')
        .trim();
    };
    return n(a) === n(b);
  }
  function pwStd(m, p, mul) {
    var r = math(m.lv, roleOf(m), m.tier),
      mn = m.tier === 'Minion' || m.role === 'Minion',
      x = p._x;
    if (!x) return;
    var lim = useOf(p) !== 'at',
      area = /^[CcAa]$/.test(p.k || '');
    x.noatk = false;
    x.bonus = x.vs === SURE ? '' : String(x.vs === 'AC' ? r.atkAC : r.atkNAD);
    x.dice = dice(mn ? r.dmg : (lim ? r.dmgLim : r.dmg) * (area ? 0.75 : 1) * (mul || 1), mn);
  }
  function opt(list, cur, blank) {
    var has = list.indexOf(cur) >= 0;
    return (
      list
        .map(function (v) {
          return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v || blank || '없음') + '</option>';
        })
        .join('') +
      (has ? '' : '<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>') +
      '<option value="__">직접 적기…</option>'
    );
  }
  /* 파워 · 사냥 칸의 소환 줄에 넣는 그림(js/sum_ui.js)은 고치는 중인 몬스터에 */
  D4ESumUi.addStore({
    has: function (input) {
      return !!editing && !!input.closest('#tab-mon');
    },
    get: function () {
      return editing.sumImg;
    },
    set: function (pics) {
      editing.sumImg = pics;
    }
  });
  /* 자동화 칸의 「단추로 조합」(js/fx_build.js): 조합기 것이면 처리하고 true. 넣은 줄은 그 파워의 구문 칸 끝에 붙는다 */
  function fxBuildEvent(ev) {
    var box = ev.target.closest && ev.target.closest('.mfx');
    if (!editing || !box || !window.D4EFxBuild) return false;
    var done = D4EFxBuild.onEvent(ev, function () {
      return box.querySelector('textarea');
    });
    if (done && ev.type === 'click' && ev.target.hasAttribute('data-fxb-add')) previewNow();
    return done;
  }
  /* 고치는 중인 칸을 읽어 옆의 미리 보기만 다시 그린다(칸은 그대로) */
  function previewNow() {
    readForm();
    var pv = document.querySelector('#tab-mon .mf-prev');
    if (pv) pv.innerHTML = '<small>미리 보기</small>' + block(editing);
  }
  /* 사냥 칸(js/wild_ui.js)의 단추 하나: 자료를 고치고 그 칸과 미리 보기만 다시 그린다. what 이 비면 고른 부위 · 카드만 바뀐 것 */
  function wildAct(what) {
    if (!editing) return;
    readForm();
    if (what) {
      D4EWild.act(editing, what);
      D4EWildUi.picked(editing, what);
    }
    D4EWildUi.redraw($(ext ? ext.box : 'monView'), editing);
    previewNow();
  }
  /* 자동화 칸의 「추천으로」 · 「끄기」 */
  function fxButton(t) {
    readForm();
    var row = t.closest('[data-pi]'),
      p = row && editing.pw[+row.getAttribute('data-pi')];
    if (!p) return;
    if (t.closest('[data-mfxsug]')) delete p.fx;
    else p.fx = '';
    renderView();
  }
  /* 파워 카드 맨 아래(카드를 닫는 </div> 앞)에 자동화 칸(js/mon_fx.js) */
  function pwCardFx(m, p, i) {
    var h = pwCard(m, p, i);
    return window.D4EMonFx ? h.slice(0, -'</div>'.length) + D4EMonFx.rowHtml(m, p) + '</div>' : h;
  }
  function pwCard(m, p, i) {
    var kind = p.k === 'c' ? 'C' : p.k === 'a' ? 'A' : p.k || '',
      atk = kind && kind !== 'aura',
      n = (m.pw || []).length;
    if (atk && !p._x && !p._raw) {
      var sx = pwSplit(p);
      if (!String(p.t || '').trim() || pwSame(pwJoin(sx), p.t)) p._x = sx;
    }
    var x = p._x,
      f = function (k, v, ph, cls, list) {
        return (
          '<input type="text" data-mf="px.' +
          k +
          '" value="' +
          esc(v == null ? '' : v) +
          '" placeholder="' +
          esc(ph || '') +
          '"' +
          (cls ? ' class="' + cls + '"' : '') +
          (list ? ' list="' + list + '"' : '') +
          '>'
        );
      };
    var sum = [p.act, p.use].filter(Boolean).join(' · '),
      body = String(p.t || '').replace(/\s+/g, ' ');
    var h =
      '<div class="mf-pw u-' +
      (kind === 'aura' || !kind ? 'tr' : useOf(p)) +
      (p._fold ? ' fold' : '') +
      '" data-pi="' +
      i +
      '"><div class="pw-h"><button class="mini ghost pw-fold" data-mpfold="' +
      i +
      '" title="' +
      (p._fold ? '펴기' : '접기') +
      '">' +
      (p._fold ? '▸' : '▾') +
      '</button>' +
      selc('pw.k', kind, KINDS) +
      '<input type="text" class="pw-n" data-mf="pw.n" value="' +
      esc(p.n) +
      '" placeholder="이름">' +
      '<span class="pw-b"><button class="mini ghost" data-mpup="' +
      i +
      '" title="위로"' +
      (i ? '' : ' disabled') +
      '>↑</button><button class="mini ghost" data-mpdn="' +
      i +
      '" title="아래로"' +
      (i < n - 1 ? '' : ' disabled') +
      '>↓</button><button class="mini ghost" data-mpcp="' +
      i +
      '" title="복사해서 하나 더">복사</button><button class="mini ghost" data-mpdel="' +
      i +
      '" title="지우기">×</button></span></div><div class="pw-sum" data-mpfold="' +
      i +
      '">' +
      (sum ? '<i>' + esc(sum) + '</i>' : '') +
      esc(body.length > 120 ? body.slice(0, 120) + '…' : body || '내용 없음') +
      '</div>';
    if (kind === 'aura') {
      var an = (/\d+/.exec(p.use || '') || ['1'])[0];
      return (
        h +
        '<div class="pw-r"><label>오라 범위<input type="number" min="1" max="20" class="num" data-mf="pw.aur" value="' +
        esc(an) +
        '"></label><label class="grow">키워드<input type="text" data-mf="pw.kw" value="' +
        esc(p.kw) +
        '" list="mfKw" placeholder="없으면 비워 두기"></label></div><label class="pw-f">효과<textarea data-mf="pw.t" rows="2" placeholder="오라 안의 적은 …">' +
        esc(p.t) +
        '</textarea></label></div>'
      );
    }
    h +=
      '<div class="pw-r"><label>행동<select data-mf="pw.actsel">' +
      opt(ACTS, window.D4E_MONKO && D4E_MONKO.team ? D4E_MONKO.team(p.act || '') : p.act || '', '없음') +
      '</select></label><label>사용<select data-mf="pw.usesel">' +
      opt(USES.concat(['']), p.use || '', '없음') +
      '</select></label><label class="grow">키워드<input type="text" data-mf="pw.kw" value="' +
      esc(p.kw) +
      '" list="mfKw" placeholder="화염, 무기…"></label></div>';
    if (!atk)
      return h + '<label class="pw-f">내용<textarea data-mf="pw.t" rows="2" placeholder="특성의 효과">' + esc(p.t) + '</textarea></label></div>';
    if (!x)
      return (
        h +
        '<label class="pw-f">내용<textarea data-mf="pw.t" rows="3" placeholder="사거리; +명중 vs. 방어; 피해와 효과">' +
        esc(p.t) +
        '</textarea></label><div class="pw-m"><span class="hint">글이 복잡해서 그대로 뒀어요.</span><button class="mini ghost" data-mpsplit="' +
        i +
        '" title="글을 칸으로 나눠요. 문장 모양이 조금 바뀔 수 있어요">칸으로 나누기</button></div></div>'
      );
    var forms = RG[kind] || RG_ALL,
      rg = rgParse(x.range);
    if (x._rt === 'txt') rg = { t: 'txt' };
    if (
      rg.t !== 'txt' &&
      !forms.some(function (o) {
        return o[0] === rg.t;
      })
    ) {
      if (String(x.range || '').trim()) rg = { t: 'txt' };
      else {
        rg = { t: forms[0][0], a: (forms[0][3] || [])[0], b: (forms[0][3] || [])[1] };
        x.range = rgText(rg.t, rg.a, rg.b);
      }
    }
    var fo = rgForm(rg.t),
      lb = RG_LBL[rg.t] || [];
    h +=
      '<div class="pw-g"><label>사거리<span class="pw-in"><select data-mf="px._rt">' +
      forms
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === rg.t ? ' selected' : '') + '>' + o[1] + '</option>';
        })
        .join('') +
      '<option value="txt"' +
      (rg.t === 'txt' ? ' selected' : '') +
      '>직접 적기</option></select>' +
      (rg.t === 'txt'
        ? f('range', x.range, '예: 근거리 폭발 2', 'grow')
        : (fo && fo[2] >= 1
            ? '<input type="number" min="1" max="99" class="num" data-mf="px._ra" value="' + esc(rg.a) + '">' + (lb[0] ? '<i>' + lb[0] + '</i>' : '')
            : '') +
          (fo && fo[2] >= 2
            ? '<i>' +
              (rg.t === 'rng2' ? '/' : '·') +
              '</i><input type="number" min="1" max="99" class="num" data-mf="px._rb" value="' +
              esc(rg.b) +
              '"><i>' +
              (lb[1] || '') +
              '</i>'
            : '')) +
      '</span></label>';
    var tgl = kind === 'C' || kind === 'A' ? TGA : TG1,
      tcur = String(x.target || '');
    h +=
      '<label>대상<select data-mf="px._tg" class="wide">' +
      tgl
        .map(function (v) {
          return (
            '<option value="' +
            esc(v) +
            '"' +
            (v === tcur ? ' selected' : '') +
            '>' +
            esc(v || (tgl === TGA ? '범위 내 모든 개체 (기본)' : '한 개체 (기본)')) +
            '</option>'
          );
        })
        .join('') +
      (tgl.indexOf(tcur) >= 0 ? '' : '<option value="' + esc(tcur) + '" selected>' + esc(tcur) + '</option>') +
      '<option value="__">직접 적기…</option></select></label></div>';
    h +=
      '<div class="pw-a"><label>명중<span class="pw-in">' +
      (x.vs === SURE ? '' : '+' + f('bonus', x.bonus, '', 'num') + '<i>vs</i>') +
      '<select data-mf="px.vs" title="확정 명중을 고르면 사거리와 범위는 그대로이고 명중 굴림만 하지 않아요">' +
      ['AC', 'Fort', 'Ref', 'Will', SURE]
        .map(function (d) {
          return '<option value="' + d + '"' + (d === x.vs ? ' selected' : '') + '>' + (d === SURE ? '확정 명중 (굴림 없음)' : d) + '</option>';
        })
        .join('') +
      '</select></span></label><label class="grow">피해<span class="pw-in">' +
      f('dice', x.dice, '2d8 + 5', 'dice') +
      f('dtype', x.dtype, '종류 (화염…)', 'dt', 'mfKw') +
      '<i>피해</i></span></label><span class="pw-std" title="레벨 · 역할의 표준 명중과 피해로 채워요. 약 = 피해 ¾, 강 = 피해 1¼"><button class="mini ghost" data-mpstd="' +
      i +
      '" data-mul="0.75">약</button><button class="mini" data-mpstd="' +
      i +
      '">표준</button><button class="mini ghost" data-mpstd="' +
      i +
      '" data-mul="1.25">강</button></span></div>';
    h +=
      '<label class="pw-f">명중 시 추가 효과<textarea data-mf="px.hit" rows="1" placeholder="아래 칩을 누르거나 직접 적어요">' +
      esc(x.hit) +
      '</textarea></label>' +
      D4EMonPw.chipBar(i, x._dur);
    var more = x.miss || x.effect || x.trigger || p._more;
    h += more
      ? '<div class="pw-g"><label>빗나감' +
        f('miss', x.miss, '절반 피해') +
        '</label><label>효과 (명중과 상관없이)' +
        f('effect', x.effect, '') +
        '</label><label class="full">유발 조건' +
        f('trigger', x.trigger, '적이 인접한 칸을 떠날 때') +
        '</label></div>'
      : '';
    h +=
      '<div class="pw-m">' +
      (more ? '' : '<button class="mini ghost" data-mpmore="' + i + '">+ 빗나감 · 효과 · 유발 조건</button>') +
      (x.miss || x.vs === SURE
        ? ''
        : '<button class="mini ghost" data-mphalf="' + i + '" title="빗나감 칸에 「절반 피해」를 넣어요">빗나가면 절반 피해</button>') +
      '<span class="sp"></span><button class="mini ghost" data-mptext="' +
      i +
      '" title="칸 대신 글 한 덩어리로 적어요">글로 적기</button></div></div>';
    return h;
  }
  /* 다른 몬스터의 파워 가져오기 (찾기 표 · 문장은 js/mon_pw.js) */
  /* at: 사냥 칸에서 연 것이면 그 자리(p.0 부위 · c.1 반응 카드 · r 분노) — 가져온 파워를 거기에 바로 잇는다 */
  var borrow = { open: false, at: '', q: '', fit: true, found: [] };
  var borrowIndex = null;
  function borrowFind() {
    if (!borrowIndex)
      borrowIndex = all()
        .filter(function (m) {
          return !m.trap;
        })
        .map(function (m) {
          return { key: (nameKo(m).n + ' ' + m.n).toLowerCase(), raw: m };
        });
    borrow.found = D4EMonPw.search(borrowIndex, borrow.q, 40).map(function (f) {
      var mon = shown(f.raw);
      return { mon: mon, p: (mon.pw || [])[f.pi] || f.raw.pw[f.pi] };
    });
    return D4EMonPw.borrowRows(borrow.found);
  }
  function borrowBox(at) {
    if (!borrow.open || borrow.at !== at)
      return at ? '' : '<div class="pw-bor"><button class="mini ghost" data-mact="borrow">다른 몬스터의 파워 가져오기…</button></div>';
    return (
      '<div class="pw-bor on"><div class="pw-borh"><input type="text" id="pwBorrowQ" placeholder="몬스터 이름이나 파워 이름 (예: 놀, 브레스)" value="' +
      esc(borrow.q) +
      '"><label class="chk" title="가져온 파워의 명중과 피해를 이 몬스터의 레벨에 맞춰 옮겨요(레벨마다 +1)"><input type="checkbox" id="pwBorrowFit"' +
      (borrow.fit ? ' checked' : '') +
      '> 내 레벨에 맞추기</label><button class="mini ghost" data-mact="borrow">닫기</button></div><div id="pwBorrowList" class="pw-borl">' +
      (borrow.q.trim() ? borrowFind() : '<p class="hint">이름을 적으면 그 몬스터의 파워가 나와요. 누르면 사본이 들어와요.</p>') +
      '</div></div>'
    );
  }
  function borrowTake(i) {
    var f = borrow.found[i];
    if (!f || !editing) return;
    var p = clean({ pw: [f.p] }).pw[0],
      delta = borrow.fit ? (+editing.lv || 1) - (+f.mon.lv || 1) : 0;
    p.t = D4EMonPw.rescale(p.t, delta, dice);
    editing.pw.push(p);
    if (borrow.at) D4EWild.linkLast(editing, borrow.at);
  }
  /* 12-29 망령 「파워 첨부도 있어야 되고 … 위에 몬스터 기믹도」: 사냥 칸의 자리에 파워 붙이기. preset 이 있으면 새로 만들고, 없으면 다른 몬스터에서 찾는 칸을 여닫는다 */
  function wildAttach(place, preset) {
    if (!editing) return;
    readForm();
    if (preset) {
      editing.pw.push(D4EMonPw.make(preset, editing, math(editing.lv, roleOf(editing), editing.tier), dice));
      D4EWild.linkLast(editing, place);
    } else {
      borrow.open = !(borrow.open && borrow.at === place);
      borrow.at = place;
      borrowIndex = null;
    }
    renderView();
    var q = $('pwBorrowQ');
    if (q && !preset) q.focus();
  }
  /* 파워가 많은 몬스터는 접어서 연다(한눈에 보이게). 새로 넣는 파워는 펴져 있다 */
  function foldInit(m) {
    var many = (m.pw || []).length > 4;
    (m.pw || []).forEach(function (p) {
      if (many) p._fold = 1;
    });
  }
  /* 12-19 망령 「몹 고치기 ui도 이거보단 더 개선할 수 있을 것 같은데」: 수치 칸을 제목 붙은 덩어리로 묶는다(칸 · data-mf 는 그대로) */
  function formSec(title, hint, html) {
    return '<section class="mf-sec"><h4>' + title + (hint ? '<small>' + hint + '</small>' : '') + '</h4>' + html + '</section>';
  }
  function statSections(m, r, lab) {
    var img =
      '<div class="mf-img"><div class="mf-imgbox' +
      (m.img ? '' : ' none') +
      '" id="monImgBox" data-mact="img" title="눌러서 그림 고르기 · 파일을 여기로 끌어다 놓아도 돼요">' +
      (m.img ? '<img src="' + esc(m.img) + '" alt="">' : '<span>그림</span>') +
      '</div><div><button class="mini" data-mact="img">그림 넣기</button> <button class="mini ghost" data-mact="imgurl" title="그림 주소(https://…)를 적어 넣어요">주소로 넣기</button> <button class="mini ghost" data-mact="imgcut" title="포트레이트 따기를 열어 얼굴 쪽으로 자르거나 배경을 지워요">✂ 자르기</button> ' +
      (m.img ? '<button class="mini ghost" data-mact="imgdel">빼기</button>' : '') +
      '<p class="hint">파일을 끌어다 놓거나, 복사한 그림을 <b>Ctrl+V</b> 로 붙여 넣어도 돼요. 넣을 때 토큰으로 쓸 곳을 맞출 수 있어요.</p><input type="file" id="monImgFile" accept="image/*" hidden></div></div>';
    var basic =
      '<div class="mf-g">' +
      lab('이름', inp('n', m.n, '100%')) +
      lab('레벨', '<input type="number" min="1" max="35" data-mf="lv" value="' + esc(m.lv) + '" style="width:64px">') +
      lab(
        '역할',
        selc(
          'role',
          m.role === 'Minion' ? m.role2 || 'Skirmisher' : m.role,
          ROLES.map(function (x) {
            return [x, ROLE_KO[x] + ' ' + x];
          })
        )
      ) +
      lab(
        '등급',
        selc(
          'tier',
          m.tier,
          TIERS.map(function (x) {
            return [x, TIER_KO[x]];
          })
        )
      ) +
      '<label class="chk"><input type="checkbox" data-mf="leader"' +
      (m.leader ? ' checked' : '') +
      '> 지휘(Leader)</label></div>' +
      (ext ? '' : '<div class="mf-g">' + lab('캠페인 (괄호 안 사람에게만 보여요)', campSel(m)) + '</div>');
    var fill =
      '<div class="mf-auto"><button data-mact="fill" title="레벨 · 역할 · 등급에 맞는 표준 수치로 HP · 방어 · 우선권 · 능력치 · XP 를 다시 채워요">표준 수치로 채우기</button><span class="hint" id="mfHint">기준: 명중 +' +
      r.atkAC +
      ' vs AC / +' +
      r.atkNAD +
      ' vs 그 밖 · 평균 피해 ' +
      r.dmg +
      ' (범위 ' +
      r.dmgArea +
      ', 조우 ' +
      r.dmgLim +
      ')</span></div>';
    var kind =
      '<div class="mf-g">' +
      lab('크기 · 기원 · 종류', inp('type', m.type, '100%', '예: 대형 원소 인간형 (불)')) +
      lab('XP', inp('xp', m.xp, '80px')) +
      '</div>';
    var def =
      '<div class="mf-g n">' +
      lab('HP', inp('hp', m.hp)) +
      lab('AC', inp('ac', m.ac)) +
      lab('Fort', inp('fort', m.fort)) +
      lab('Ref', inp('ref', m.ref)) +
      lab('Will', inp('will', m.will)) +
      lab('우선권', inp('init', m.init)) +
      lab('내성', inp('saves', m.saves)) +
      lab('행동 점수', inp('ap', m.ap)) +
      '</div>';
    var sense =
      '<div class="mf-g">' +
      lab('감각', inp('senses', m.senses, '100%', '지각 +5; 암시야')) +
      lab('이동', inp('speed', m.speed, '100%', '6, 비행 8')) +
      '</div>';
    var res =
      '<div class="mf-g">' +
      lab('면역', inp('immune', m.immune, '100%')) +
      lab('저항', inp('resist', m.resist, '100%', '불 10')) +
      lab('취약', inp('vuln', m.vuln, '100%')) +
      '</div>';
    var abil =
      '<div class="mf-g n">' +
      [
        ['근력', 'str'],
        ['건강', 'con'],
        ['민첩', 'dex'],
        ['지능', 'int'],
        ['지혜', 'wis'],
        ['매력', 'cha']
      ]
        .map(function (a) {
          return lab(a[0], inp(a[1], m[a[1]]));
        })
        .join('') +
      '</div>';
    var etc =
      '<div class="mf-g">' +
      lab('성향', inp('align', m.align, '100%')) +
      lab('언어', inp('lang', m.lang, '100%')) +
      lab('기술', inp('skills', m.skills, '100%')) +
      lab('장비', inp('eq', m.eq, '100%')) +
      '</div>';
    return (
      formSec('기본', '', img + basic + kind) +
      formSec('전투 수치', 'HP · 방어 · 우선권 — 표준 수치로 한 번에 채울 수 있어요', fill + def) +
      formSec('감각 · 이동 · 면역 · 저항', '', sense + res) +
      formSec('능력치', '', abil) +
      formSec('그 밖', '', etc)
    );
  }
  function form(m) {
    var r = math(m.lv, roleOf(m), m.tier),
      lab = function (t, x) {
        return '<label><small>' + t + '</small>' + x + '</label>';
      };
    var h =
      '<div class="mform"><div class="mbar"><b>' +
      (ext ? '조우에 올린 몬스터 고치기' : m.id && !m._pack ? '몬스터 고치기' : '새 몬스터') +
      '</b><span class="sp"></span><button data-mact="save">저장</button><button class="ghost" data-mact="cancel">취소</button></div><div class="mf-cols"><div class="mf-main">';
    h += statSections(m, r, lab);
    h +=
      '<div class="mf-ph"><b>파워 · 특성</b>' +
      ((m.pw || []).length > 1
        ? '<button class="mini ghost" data-mact="foldall" title="파워 칸을 모두 접거나 펴요">' +
          (m.pw.every(function (p) {
            return p._fold;
          })
            ? '모두 펴기'
            : '모두 접기') +
          '</button>'
        : '') +
      '<span class="sp"></span><button class="mini" data-madd="m">+ 기본 공격</button><button class="mini" data-madd="r">+ 원거리</button><button class="mini" data-madd="lim">+ 조우 일격</button><button class="mini" data-madd="C">+ 근거리</button><button class="mini" data-madd="A">+ 범위</button><button class="mini ghost" data-madd="trait">+ 특성</button><button class="mini ghost" data-madd="aura">+ 오라</button></div>' +
      D4EMonPw.presetBar() +
      borrowBox('');
    h +=
      (m.pw || [])
        .map(function (p, i) {
          return pwCardFx(m, p, i);
        })
        .join('') || '<p class="hint">위 단추로 공격이나 특성을 넣어 주세요. 명중과 피해는 표준 수치로 미리 채워져요.</p>';
    h +=
      '<datalist id="mfKw">' +
      [
        '무기',
        '도구',
        '화염',
        '냉기',
        '전기',
        '천둥',
        '산성',
        '독성',
        '사령',
        '광휘',
        '염동',
        '역장',
        '공포',
        '매혹',
        '환영',
        '순간이동',
        '치유',
        '변신',
        '질병',
        '영역',
        '집중',
        '주시'
      ]
        .map(function (x) {
          return '<option value="' + x + '">';
        })
        .join('') +
      '</datalist><datalist id="mfTg">' +
      ['한 개체', '적 한 명', '한 개체 또는 두 개체', '범위 내 모든 개체', '범위 내 모든 적', '멍해진 개체 하나']
        .map(function (x) {
          return '<option value="' + x + '">';
        })
        .join('') +
      '</datalist>';
    h += D4EWildUi.section(m);
    h +=
      lab('메모 (GM만 보는 전술 · 설명)', '<textarea data-mf="note" rows="2">' + esc(m.note || '') + '</textarea>') +
      '</div><div class="mf-prev"><small>미리 보기</small>' +
      block(m) +
      '</div></div></div>';
    return h;
  }
  function readForm() {
    var m = editing,
      box = $(ext ? ext.box : 'monView');
    if (!m || !box) return;
    box.querySelectorAll('[data-mf]').forEach(function (x) {
      var k = x.getAttribute('data-mf');
      if (k.indexOf('w.') === 0) return D4EWild.read(m, k.slice(2), x.value);
      if (k.indexOf('pw.') === 0 || k.indexOf('px.') === 0) {
        var row = x.closest('[data-pi]'),
          p = m.pw[+row.getAttribute('data-pi')],
          kk = k.slice(3);
        if (!p) return;
        if (k.charAt(1) === 'x') {
          if (!p._x) return;
          if (kk === '_tg') {
            if (x.value !== '__') p._x.target = x.value;
          } else p._x[kk] = x.value;
        } else if (kk === 'actsel') {
          if (x.value !== '__') p.act = x.value;
        } else if (kk === 'usesel') {
          if (x.value !== '__') p.use = x.value;
        } else if (kk === 'aur') p.use = '오라 ' + Math.max(1, +x.value || 1);
        else if (kk === 'fx') D4EMonFx.readInput(p, x);
        else {
          if (kk === 'n') D4EWild.rename(m, p.n, x.value);
          p[kk] = x.value;
        }
        return;
      }
      if (k === 'leader') m.leader = x.checked;
      else if (k === 'lv') m.lv = Math.max(1, Math.min(35, +x.value || 1));
      else m[k] = x.value;
    });
    (m.pw || []).forEach(function (p) {
      if (p._x) {
        var X = p._x;
        if (X._rt && X._rt !== 'txt') {
          var dv = (rgForm(X._rt) || [])[3] || [];
          X.range = rgText(X._rt, X._ra || dv[0], X._rb || dv[1]);
        }
        if (String(p._x.bonus || '').trim() !== '' || p._x.dice || p._x.vs === SURE) p._x.noatk = false;
        p.t = pwJoin(p._x);
      }
    });
    if (m.tier === 'Minion') {
      m.role2 = m.role === 'Minion' ? m.role2 : m.role;
    }
  }
  /* 몬스터 그림: 정사각형 256px, 되도록 작게(공유 DB에 들어가므로).
   * 12-08 망령 「이미지 넣기도 쉬웠으면」: 자를 곳을 고르는 창(js/imgcrop.js)을 거친다. auto 면 묻지 않고 가운데(세로로 길면 위쪽)를 자른다 — 토큰 파일을 불러올 때 */
  function loadImg(file) {
    return new Promise(function (ok, no) {
      if (!file || (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name || '')))
        return no(new Error('그림 파일이 아니에요.'));
      var fr = new FileReader();
      fr.onerror = function () {
        no(new Error('파일을 읽지 못했어요.'));
      };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () {
          no(new Error('그림을 읽지 못했어요.'));
        };
        im.onload = function () {
          ok(im);
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function cropAuto(im) {
    var sz = Math.min(im.width, im.height),
      cv = document.createElement('canvas'),
      x = cv.getContext('2d');
    cv.width = cv.height = 256;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 256);
    x.drawImage(im, (im.width - sz) / 2, im.height > im.width ? 0 : (im.height - sz) / 2, sz, sz, 0, 0, 256, 256);
    var u = cv.toDataURL('image/webp', 0.86);
    return u.indexOf('data:image/webp') === 0 ? u : cv.toDataURL('image/jpeg', 0.86);
  }
  function readImg(file, auto) {
    return loadImg(file).then(function (im) {
      if (auto || !window.D4ECrop) return cropAuto(im);
      return D4ECrop.open(im).then(function (u) {
        if (u) return u;
        var e = new Error('');
        e.cancel = true;
        throw e;
      });
    });
  }
  /* 그림 넣기를 그만둔 것(자르기 창 취소)은 알리지 않는다 */
  function imgFail(e) {
    if (e && !e.cancel) alert(e.message);
  }
  var IMG_BLOCKED = '그 사이트가 그림을 바로 가져가지 못하게 막아 두었어요. 그림을 복사해서 Ctrl+V 로 붙여 넣거나, 저장한 파일을 끌어다 놓아 주세요.';
  function urlImg(url) {
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error('x');
        return r.blob();
      })
      .then(function (b) {
        if (!/^image\//.test(b.type || '')) throw new Error('x');
        return new File([b], 'drop', { type: b.type });
      })
      .catch(function () {
        throw new Error(IMG_BLOCKED);
      })
      .then(function (f) {
        return readImg(f);
      });
  }
  /* 얻은 그림을 지금 보고 있는 몬스터에 넣는다: 고치는 중이면 그 몬스터, 아니면 목록에서 고른 몬스터(자료집이면 사본을 연다) */
  async function giveImg(u) {
    if (editing) {
      editing.img = u;
      renderView();
      return;
    }
    var m = sel && byId(sel);
    if (!m) {
      note('그림을 넣을 몬스터를 먼저 골라 주세요.');
      return;
    }
    if (m._pack) {
      startBase(m);
      editing.img = u;
      renderView();
      note('자료집 몬스터는 고칠 수 없어서, 그림을 넣은 사본을 열었어요. 「저장」을 누르면 만든 몬스터로 남아요.');
      return;
    }
    m.img = u;
    try {
      await save(m);
      renderList();
      renderView();
      note('「' + m.n + '」에 그림을 넣었어요.');
    } catch (e) {
      alert('저장하지 못했어요: ' + e.message);
    }
  }
  /* Ctrl+V: 복사한 그림(또는 그림 주소)을 붙여 넣는다. 조우 판을 보고 있으면 조우 판이 먼저 받는다 */
  function clipImg(ev) {
    var cd = ev.clipboardData,
      items = Array.prototype.slice.call((cd && cd.items) || []);
    var it = items.filter(function (x) {
      return x.kind === 'file' && /^image\//.test(x.type);
    })[0];
    if (it) return { file: it.getAsFile() };
    var typing = /^(INPUT|TEXTAREA)$/.test((ev.target && ev.target.tagName) || ''),
      txt = cd ? String(cd.getData('text/plain') || '').trim() : '';
    return !typing && /^https?:\/\/\S+$/i.test(txt) ? { url: txt } : null;
  }
  function wirePaste() {
    document.addEventListener('paste', function (ev) {
      var root = $('tab-mon');
      if (!root || root.hidden || !gm() || document.querySelector('.crop-back')) return;
      var got = clipImg(ev);
      if (!got) return;
      var inEnc = !editing && window.D4EEnc && D4EEnc.wantsImg && D4EEnc.wantsImg();
      if (!editing && !inEnc && !(sel && byId(sel))) return;
      ev.preventDefault();
      if (editing) readForm();
      var p = got.file ? readImg(got.file) : urlImg(got.url);
      p.then(function (u) {
        return inEnc ? D4EEnc.giveImg(u) : giveImg(u);
      }).catch(imgFail);
    });
  }
  /* 12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」: 몬스터 그림도 포트레이트 따기(배경 지우기 · 얼굴 쪽으로)와 「받은 그림」 으로.
   * 따기 창에서 이미 맞춘 그림이라 자를 곳을 다시 묻지 않는다(auto) */
  function putCutImg(file) {
    readForm();
    return readImg(file, true).then(giveImg);
  }
  function cutMonImg() {
    D4EPicIn.cutter()
      .then(function (c) {
        return c.open({ label: '몬스터 그림', src: editing.img || '', shape: 'square' });
      })
      .then(function (got) {
        if (got.length && editing) return putCutImg(got[0]);
      })
      .catch(imgFail);
  }
  function monPicIn(box) {
    var host = box.querySelector('.mf-img');
    if (!host) return;
    host.parentNode.insertBefore(
      D4EPicIn.strip({
        slots: [['img', '이 몬스터에']],
        put: function (key, file) {
          return putCutImg(file);
        }
      }),
      host.nextSibling
    );
  }
  function setImg(file) {
    if (!editing) return;
    readForm();
    readImg(file).then(function (u) {
      editing.img = u;
      renderView();
    }, imgFail);
  }
  function render() {
    var root = $('tab-mon');
    if (!root) return;
    D4EEncSee.askLogin($('monLogin'));
    if (window.D4EEnc) D4EEnc.sync();
    if (!gm()) {
      $('monBody').hidden = true;
      note('몬스터 탭은 GM 서명으로 들어왔을 때 쓸 수 있어요.');
      return;
    }
    $('monBody').hidden = false;
    note('');
    if (!loaded) {
      $('monList').innerHTML = '<p class="hint">읽는 중이에요.</p>';
      load().then(function () {
        renderList();
        renderView();
      });
      return;
    }
    renderList();
    renderView();
  }
  /* 로그인 · 서명이 바뀌면 볼 수 있는 것이 달라진다 → 다음에 볼 때(보고 있으면 바로) 다시 읽는다 */
  function reload() {
    loaded = false;
    D4EEnc.stale();
    if (!$('tab-mon').hidden) render();
  }
  function wire() {
    var root = $('tab-mon');
    if (!root || root._w) return;
    root._w = 1;
    srcPick.draw($('monSrc'));
    root.addEventListener('input', function (ev) {
      var t = ev.target;
      if (fxBuildEvent(ev)) return;
      if (t.id === 'monQ') {
        F.q = t.value;
        renderList();
      } else if (t.id === 'monLo') {
        F.lo = t.value;
        renderList();
      } else if (t.id === 'monHi') {
        F.hi = t.value;
        renderList();
      } else if (t.id === 'pwBorrowQ') {
        borrow.q = t.value;
        var bl = $('pwBorrowList');
        if (bl) bl.innerHTML = borrowFind();
      } else if (t.closest('.mform') && editing) {
        previewNow();
        if (t.closest('.wild-sec')) {
          D4EWildUi.typing(editing, t);
          D4EWildUi.repaint(t.closest('.mform'), editing);
        } else if (t.getAttribute('data-mf') === 'pw.n') D4EWildUi.redraw(t.closest('.mform'), editing);
      }
    });
    D4EWildUi.bind(root, wildAct, wildAttach);
    root.addEventListener('change', function (ev) {
      var t = ev.target;
      if (fxBuildEvent(ev)) return;
      if (t.id === 'pwBorrowFit') {
        borrow.fit = t.checked;
        return;
      }
      if (t.hasAttribute('data-mtfmt')) {
        D4EMt.setFmt(t.value);
        Array.prototype.forEach.call(root.querySelectorAll('[data-mtfmt]'), function (x) {
          x.value = t.value;
        });
        return;
      }
      if (t.id === 'monRole') {
        F.role = t.value;
        renderList();
      } else if (t.id === 'monKind') {
        F.kind = t.value;
        renderList();
      } else if (t.id === 'monImgFile') {
        setImg(t.files && t.files[0]);
        t.value = '';
      } else if (t.id === 'monTokFile') {
        var fl = Array.prototype.slice.call(t.files || []);
        t.value = '';
        importFiles(fl);
      } else if (t.id === 'monFile') {
        var f = t.files && t.files[0];
        if (!f) return;
        note('자료집을 읽는 중이에요…');
        readPackFile(f)
          .then(function (a) {
            return setLocal(a).then(function () {
              loadPack();
              note('자료집 ' + a.length + '개를 이 브라우저에 불러왔어요.');
              renderList();
            });
          })
          .catch(function (e) {
            note('');
            alert('불러오지 못했어요: ' + e.message);
          });
        t.value = '';
      } else if (t.closest('.mform') && editing && /^(pw\.(k|actsel|usesel)|px\.(_rt|_tg|vs))$/.test(t.getAttribute('data-mf') || '')) {
        var mfk = t.getAttribute('data-mf'),
          pr = t.closest('[data-pi]'),
          pq = editing.pw[+pr.getAttribute('data-pi')];
        if (mfk === 'px._rt' && pq && pq._x) {
          readForm();
          var nf = rgForm(t.value),
            nd = (nf && nf[3]) || [];
          pq._x._rt = t.value;
          pq._x._ra = nd[0];
          pq._x._rb = nd[1];
          if (t.value !== 'txt') pq._x.range = rgText(t.value, nd[0], nd[1]);
          pq.t = pwJoin(pq._x);
        } else if (mfk === 'px._tg' && pq && pq._x) {
          readForm();
          if (t.value === '__') {
            var tv = prompt('대상을 적어 주세요 (예: 불타고 있는 크리처 하나)', pq._x.target || '');
            if (tv != null) pq._x.target = tv.trim();
          }
          pq.t = pwJoin(pq._x);
        } else if (mfk === 'px.vs' && pq && pq._x) {
          readForm();
          /* 확정 명중에서 되돌리면 비어 있던 명중을 표준값으로 */
          if (t.value !== SURE && String(pq._x.bonus || '').trim() === '') {
            var st = math(editing.lv, roleOf(editing), editing.tier);
            pq._x.bonus = String(t.value === 'AC' ? st.atkAC : st.atkNAD);
          } else if (t.value === SURE) pq._x.bonus = '';
          pq.t = pwJoin(pq._x);
        } else if (t.value === '__' && pq) {
          var cur = mfk === 'pw.actsel' ? pq.act : pq.use,
            v = prompt(
              mfk === 'pw.actsel' ? '행동을 적어 주세요 (예: 즉각 반응, 자유)' : '사용 조건을 적어 주세요 (예: 재충전 — 처음 반죽음이 될 때)',
              cur || ''
            );
          readForm();
          if (v != null) {
            if (mfk === 'pw.actsel') pq.act = v.trim();
            else pq.use = v.trim();
          }
        } else {
          readForm();
          if (mfk === 'pw.k' && pq) {
            delete pq._x;
            delete pq._raw;
            var RF = RG[pq.k];
            if (RF) {
              var sx = pwSplit(pq),
                g = rgParse(sx.range);
              if (
                g.t !== 'txt' &&
                !RF.some(function (o) {
                  return o[0] === g.t;
                })
              ) {
                var d0 = RF[0][3] || [];
                sx.range = rgText(RF[0][0], d0[0], d0[1]);
                sx.target = '';
                pq._x = sx;
                pq.t = pwJoin(sx);
              }
            }
            if (pq.k === 'aura' && !/오라/.test(pq.use || '')) pq.use = '오라 1';
            else if (pq.k !== 'aura' && /^오라/.test(pq.use || '')) pq.use = '';
          }
        }
        setTimeout(renderView, 0);
      } else if (t.closest('.mform') && editing && /^(role|tier|lv)$/.test(t.getAttribute('data-mf') || '')) {
        readForm();
        var r = math(editing.lv, roleOf(editing), editing.tier),
          hn = $('mfHint');
        if (hn)
          hn.textContent =
            '기준: 명중 +' +
            r.atkAC +
            ' vs AC / +' +
            r.atkNAD +
            ' vs 그 밖 · 평균 피해 ' +
            r.dmg +
            ' (범위 ' +
            r.dmgArea +
            ', 조우 ' +
            r.dmgLim +
            ')';
        var pv = root.querySelector('.mf-prev');
        if (pv) pv.innerHTML = '<small>미리 보기</small>' + block(editing);
      }
    });
    root.addEventListener('click', async function (ev) {
      var t = ev.target,
        row = t.closest('[data-mid]'),
        act = t.closest('[data-mact]'),
        add = t.closest('[data-madd]');
      if (ext && t.closest('[data-mview]')) {
        var cbx = ext.cb;
        editEnd();
        cbx(null);
      }
      if (ext && (t.id === 'monNew' || (t.closest('[data-mid]') && !t.closest('.mform')))) return;
      if (t.id === 'monNew') {
        editing = blank();
        sel = null;
        renderList();
        renderView();
        return;
      }
      if (t.id === 'monPick') {
        $('monFile').click();
        return;
      }
      if (t.id === 'monTokIn') {
        $('monTokFile').click();
        return;
      }
      if (t.id === 'monPackDel') {
        if (!localPack.length) {
          alert('이 브라우저에 따로 불러온 자료집이 없어요. 사이트 기본 자료집만 쓰는 중이에요.');
          return;
        }
        if (confirm('이 브라우저에 불러온 자료집 ' + localPack.length + '개를 지울까요? (사이트 기본 자료집 · 만든 몬스터는 그대로예요)')) {
          setLocal([]).then(function () {
            loadPack();
            renderList();
            renderView();
          });
        }
        return;
      }
      if (row && !editing) {
        sel = row.getAttribute('data-mid');
        renderList();
        renderView();
        return;
      }
      if (row && editing) {
        if (confirm('고치던 것을 버리고 다른 몬스터를 볼까요?')) {
          editing = null;
          sel = row.getAttribute('data-mid');
          renderList();
          renderView();
        }
        return;
      }
      if (add && editing) {
        readForm();
        var k = add.getAttribute('data-madd');
        editing.pw.push(
          k === 'trait'
            ? { n: '', k: '', act: '', use: '', kw: '', t: '' }
            : k === 'aura'
              ? { n: '', k: 'aura', act: '', use: '오라 1', kw: '', t: '' }
              : atkTpl(editing, k)
        );
        renderView();
        return;
      }
      var pre = t.closest('[data-mpre]'),
        chip = t.closest('[data-mchip]'),
        bor = t.closest('[data-mborrow]'),
        fold = t.closest('[data-mpfold]'),
        half = t.closest('[data-mphalf]');
      if (pre && editing) {
        readForm();
        var made = D4EMonPw.make(pre.getAttribute('data-mpre'), editing, math(editing.lv, roleOf(editing), editing.tier), dice);
        if (made) editing.pw.push(made);
        renderView();
        return;
      }
      if (chip && editing) {
        readForm();
        var ck = chip.getAttribute('data-mchip').split(':'),
          cq = editing.pw[+ck[0]];
        if (cq && cq._x) {
          cq._x.hit = D4EMonPw.addHit(cq._x.hit, ck[1], cq._x._dur, editing.lv);
          cq.t = pwJoin(cq._x);
        }
        renderView();
        return;
      }
      if (half && editing) {
        readForm();
        var hq = editing.pw[+half.getAttribute('data-mphalf')];
        if (hq && hq._x) {
          hq._x.miss = '절반 피해';
          hq.t = pwJoin(hq._x);
        }
        renderView();
        return;
      }
      if (bor && editing) {
        readForm();
        borrowTake(+bor.getAttribute('data-mborrow'));
        renderView();
        return;
      }
      if (fxBuildEvent(ev)) return;
      if (t.closest('[data-mfxsug],[data-mfxoff]') && editing) {
        fxButton(t);
        return;
      }
      if (fold && editing && !t.closest('select,input')) {
        readForm();
        var fq = editing.pw[+fold.getAttribute('data-mpfold')];
        if (fq) {
          if (fq._fold) delete fq._fold;
          else fq._fold = 1;
        }
        renderView();
        return;
      }
      var pd = t.closest('[data-mpdel]'),
        pu = t.closest('[data-mpup]');
      if (pd && editing) {
        readForm();
        editing.pw.splice(+pd.getAttribute('data-mpdel'), 1);
        renderView();
        return;
      }
      var px = t.closest('[data-mpdn],[data-mpcp],[data-mpstd],[data-mpsplit],[data-mptext],[data-mpmore]');
      if (px && editing) {
        readForm();
        var ds = px.dataset,
          pi = +(ds.mpdn || ds.mpcp || ds.mpstd || ds.mpsplit || ds.mptext || ds.mpmore),
          P = editing.pw,
          q = P[pi];
        if (!q) return;
        if ('mpdn' in ds) {
          if (pi < P.length - 1) {
            P[pi] = P[pi + 1];
            P[pi + 1] = q;
          }
        } else if ('mpcp' in ds) {
          var cp = JSON.parse(JSON.stringify(q));
          cp.n = (cp.n || '') + ' 2';
          P.splice(pi + 1, 0, cp);
        } else if ('mpstd' in ds) {
          pwStd(editing, q, +ds.mul || 1);
          q.t = pwJoin(q._x);
        } else if ('mpsplit' in ds) {
          delete q._raw;
          q._x = pwSplit(q);
          q.t = pwJoin(q._x);
        } else if ('mptext' in ds) {
          delete q._x;
          q._raw = 1;
        } else if ('mpmore' in ds) q._more = 1;
        renderView();
        return;
      }
      if (pu && editing) {
        readForm();
        var i = +pu.getAttribute('data-mpup');
        if (i > 0) {
          var x = editing.pw[i];
          editing.pw[i] = editing.pw[i - 1];
          editing.pw[i - 1] = x;
        }
        renderView();
        return;
      }
      if (!act) return;
      var a = act.getAttribute('data-mact'),
        m = sel && byId(sel);
      if ((a === 'vtr' || a === 'vor') && m) {
        if (a === 'vor') orig[m.id] = 1;
        else delete orig[m.id];
        renderView();
      } else if (a === 'tok' && m) {
        act.disabled = true;
        try {
          var mx = shown(m);
          await saveMonToken(mx);
          var td = monTokenData(mx);
          note(
            '「' + m.n + '」 토큰을 받았어요. 공격 버튼 ' + td.attacks + '개, 그 밖 버튼 ' + (td.macros.length - td.attacks * 2) + '개가 들어 있어요.'
          );
        } catch (e) {
          alert('토큰을 만들지 못했어요: ' + e.message);
        }
        act.disabled = false;
      } else if (a === 'edit' && m) {
        editing = JSON.parse(JSON.stringify(m));
        foldInit(editing);
        renderView();
      } else if (a === 'base' && m) {
        startBase(m);
        foldInit(editing);
        renderView();
      } else if (a === 'del' && m) {
        if (!confirm('「' + m.n + '」을(를) 지울까요? 되돌릴 수 없어요.')) return;
        try {
          await D4EShare.del(m.id, KIND);
          mine = mine.filter(function (x) {
            return x.id !== m.id;
          });
          sel = null;
          renderList();
          renderView();
        } catch (e) {
          alert('지우지 못했어요: ' + e.message);
        }
      } else if (a === 'borrow' && editing) {
        readForm();
        borrow.open = !borrow.open || (borrow.at !== '' && !act.closest('.wild-sec'));
        borrow.at = '';
        borrowIndex = null;
        renderView();
        var bq = $('pwBorrowQ');
        if (bq) bq.focus();
      } else if (a && a.indexOf('wild-') === 0 && editing) {
        wildAct(a.slice(5));
      } else if (a === 'foldall' && editing) {
        readForm();
        var allFold = editing.pw.every(function (p) {
          return p._fold;
        });
        editing.pw.forEach(function (p) {
          if (allFold) delete p._fold;
          else p._fold = 1;
        });
        renderView();
      } else if (a === 'fill' && editing) {
        readForm();
        fill(editing, true);
        renderView();
      } else if (a === 'img' && editing) {
        $('monImgFile').click();
      } else if (a === 'imgurl' && editing) {
        var iu = prompt('그림 주소를 적어 주세요 (https://…)', '');
        if (iu && iu.trim()) {
          readForm();
          urlImg(iu.trim()).then(giveImg, imgFail);
        }
      } else if (a === 'imgcut' && editing) {
        cutMonImg();
      } else if (a === 'imgdel' && editing) {
        readForm();
        delete editing.img;
        renderView();
      } else if (a === 'cancel' && ext) {
        var cb0 = ext.cb;
        editEnd();
        cb0(null);
      } else if (a === 'save' && editing && ext) {
        readForm();
        if (!String(editing.n || '').trim()) {
          alert('이름을 적어 주세요.');
          return;
        }
        var res = clean(editing),
          cb1 = ext.cb;
        delete res.id;
        editEnd();
        cb1(res);
      } else if (a === 'cancel') {
        editing = null;
        renderView();
      } else if (a === 'save' && editing) {
        readForm();
        if (!String(editing.n || '').trim()) {
          alert('이름을 적어 주세요.');
          return;
        }
        act.disabled = true;
        try {
          var d = await save(editing);
          editing = null;
          sel = d.id;
          renderList();
          renderView();
          note('「' + d.n + '」을(를) 저장했어요.');
        } catch (e) {
          act.disabled = false;
          alert('저장하지 못했어요: ' + e.message);
        }
      }
    });
  }
  /* ---------- 맵툴 토큰 내보내기 ----------
   * 캠페인의 「몹 기본」 토큰을 본으로, 속성(Level · HP · AC …)과 공격(at1~at8 의 JSON + 공격 버튼 · 수정 버튼), 비공격 버튼을 채운다.
   * 버튼 본문은 Lib:Initiative 의 Create_creature_ability · set_creature_ability_natk 가 만드는 것과 같다(js/mon_tpl.js). */
  var USE_C = { at: ['#407040', '669966', '1', 'teal'], enc: ['#704040', '990033', '2', 'red'], day: ['#404040', '333333', '3', 'gray25'] };
  function useOf(p) {
    var u = String(p.use || '').toLowerCase();
    return /daily|일일/.test(u) ? 'day' : /encounter|recharge|조우|재충전/.test(u) ? 'enc' : 'at';
  }
  function actOf(p) {
    var a = String(p.act || '').toLowerCase();
    return /immediate interrupt|즉시 방해|즉각 개입|즉시 개입/.test(a)
      ? ['즉각 개입', '4. 즉각 행동', 'Immediate Interrupt']
      : /immediate reaction|즉시 반응|즉각 반응/.test(a)
        ? ['즉각 반응', '4. 즉각 행동', 'Immediate Reaction']
        : /opportunity|기회/.test(a)
          ? ['기회 행동', '4. 즉각 행동', 'Opportunity Action']
          : /standard|일반|표준/.test(a)
            ? ['일반', '1. 기본 행동', 'Standard Action']
            : /move|이동/.test(a)
              ? ['이동', '2. 이동 행동', 'Move Action']
              : /minor|보조|간략/.test(a)
                ? ['간략', '3. 간략 행동', 'Minor Action']
                : /free|자유/.test(a)
                  ? ['자유 행동', '5. 자유 행동', 'Free Action']
                  : ['-', '6. 행동 없음', 'No Action'];
  }
  var NATK_ACT = {
    '일반': '기본 행동',
    '이동': '이동 행동',
    '간략': '간략 행동',
    '즉각 반응': '즉각 반응',
    '즉각 개입': '즉각 개입',
    '기회 행동': '기회 행동',
    '자유 행동': '자유 행동',
    '-': '행동 없음'
  };
  /* 파워 한 줄 → 맵툴 공격 틀의 칸들. 본문에서 사거리 · 대상 · 명중 · 피해 주사위 · 피해 종류 · 명중 효과를 읽어 낸다 */
  function parsePw(p) {
    var sx0 = pwSplit(p),
      t = String(p.t || '')
        .split(/\n/)
        .filter(function (l) {
          return !/^\s*(빗나감|빗나가면|효과|유발 조건|발동|발동 조건)\s*:/.test(l);
        })
        .join(' ')
        .trim(),
      u = String(p.use || ''),
      o = {
        name: p.n || KIND_KO[p.k] || '특성',
        usage: useOf(p),
        act: actOf(p),
        trait: p.kw || '',
        recharge: '',
        trigger: '',
        range: '',
        target: '',
        bonus: '',
        vs: '',
        dice: '',
        dtype: '',
        hit: '',
        effect: ''
      };
    var fin = function (r) {
      if (sx0.trigger) r.trigger = sx0.trigger;
      if (sx0.miss) r.hit = (r.hit ? r.hit + ' ' : '') + '빗나감: ' + sx0.miss;
      if (sx0.effect) r.effect = (r.effect ? r.effect + ' ' : '') + sx0.effect;
      return r;
    };
    var rc = /(recharge[sd]?[^;]*|재충전[^;]*)/i.exec(u);
    if (rc) o.recharge = rc[1].replace(/^recharges?\s*/i, '').replace(/^재충전\s*/, '') || '있음';
    var tg = /((?:when|if)\s[^;]*|[^;]*(?:때|하면))$/i.exec(u);
    if (tg && !rc) o.trigger = tg[1].trim();
    else {
      var tg2 = u
        .split(';')
        .map(function (x) {
          return x.trim();
        })
        .filter(function (x) {
          return /^(when|if)\b|때$|하면$/i.test(x);
        })[0];
      if (tg2) o.trigger = tg2;
    }
    var am = atkMark(t);
    if (!am) {
      o.effect = t;
      var r0 = /^((?:Reach|Ranged|Close|Area|Melee|간격|도달|원거리|근거리|범위|근접)[^;.]*)[;.]\s*/i.exec(t);
      if (r0) {
        o.range = r0[1];
        o.effect = t.slice(r0[0].length);
      }
      return fin(o);
    }
    o.bonus = am.bonus;
    o.vs = am.vs;
    t.slice(0, am.index)
      .split(';')
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean)
      .forEach(function (x) {
        /* 설명문 조각은 pwSplit 이 이미 effect 로 담아 fin 이 붙이므로 여기선 건너뜀 */
        var kind = preSegKind(x);
        if (kind === 'target') o.target = x.replace(/^(targets?|대상)\s*:?\s*/i, '');
        else if (kind === 'range' && !o.range) o.range = x;
        else if (kind === 'range') o.trigger = o.trigger || x;
      });
    if (!o.range) o.range = p.k === 'm' || p.k === 'M' ? '근접 1' : p.k === 'r' || p.k === 'R' ? '원거리 10' : '';
    if (!o.target && /^[CcAa]$/.test(p.k || '')) o.target = '범위 내 모든 크리처';
    var rest = t.slice(am.end).replace(/^\s*[;,.]\s*/, ''),
      dm = /^(\d+d\d+(?:\s*[+\-]\s*\d+)?|\d+)\s+([^,.;(]*?(?:damage|피해))/i.exec(rest);
    if (dm) {
      o.dice = dm[1].replace(/\s+/g, '');
      o.dtype = dm[2].replace(/damage/i, '피해').trim() + '.';
      o.hit = rest
        .slice(dm[0].length)
        .replace(/^\s*[,;.]?\s*(and\s+)?/i, '')
        .trim();
    } else o.hit = rest;
    return fin(o);
  }
  /* 12-29 망령 「Lib:Wild … 제작기랑은 서로 연계」: 사냥 자료가 있는 몬스터는 속성 wild4e 와 「사냥 시작」 단추를 더 단다 */
  function monTokenData(m) {
    var d = baseTokenData(m),
      wild = D4EWild.pack(m);
    if (!wild) return d;
    d.props.wild4e = JSON.stringify(wild);
    d.macros.unshift(D4EWild.macro());
    return d;
  }
  function baseTokenData(m) {
    var T = window.D4E_MONT,
      num = function (v, d) {
        var x = /-?\d+/.exec(String(v == null ? '' : v));
        return x ? x[0] : d == null ? '' : d;
      };
    /* 캠페인 「몹 기본」의 역할 · 입력 단추가 하는 일을 미리 해 둠: Role = 솔져 · 브루트 …, 토큰 라벨 = 미니언 · 엘리트 · 솔로, 엘리트 AP 1 · Save 2, 솔로 AP 2 · Save 5 */
    var mn = m.tier === 'Minion' || m.role === 'Minion',
      tr = mn ? 'Minion' : m.tier || 'Standard',
      role = MT_ROLE[m.role === 'Minion' ? m.role2 : m.role] || '',
      label = MT_TIER[tr] || '';
    var ap = num(m.ap, '') || (tr === 'Elite' ? '1' : tr === 'Solo' ? '2' : '0'),
      sv = num(m.saves, '') || (tr === 'Elite' ? '2' : tr === 'Solo' ? '5' : '0');
    var memo1 = [m.leader ? '지휘' : '', m.senses ? '감각 ' + m.senses : '', m.speed ? '이동 ' + m.speed : ''].filter(Boolean).join(' / '),
      memo2 = [m.immune ? '면역 ' + m.immune : '', m.resist ? '저항 ' + m.resist : '', m.vuln ? '취약 ' + m.vuln : ''].filter(Boolean).join(' / ');
    /* 캠페인 Monster 속성 중 기본값이 없는 칸은 비워서라도 넣어 둠 — 안 넣으면 맵툴이 「Value For "at1"」처럼 값을 물어봄 */
    var props = {};
    [
      'Attack Bonus1',
      'Damage1',
      'Attack Bonus2',
      'Damage2',
      'Attack Bonus3',
      'Damage3',
      'Attack Bonus4',
      'Damage4',
      'Attack Bonus5',
      'Damage5',
      'at1',
      'at2',
      'at3',
      'at4',
      'at5',
      'at6',
      'at7',
      'at8',
      'Other',
      'Ongoing1',
      'Ongoing2',
      'Ongoing3',
      'EoNT'
    ].forEach(function (k) {
      props[k] = '';
    });
    var keep = clean(m);
    delete keep.id;
    delete keep.img;
    delete keep.sumImg;
    delete keep.by;
    delete keep.fold;
    delete keep.own;
    delete keep.at;
    delete keep.q;
    delete keep.src;
    delete keep.n_en;
    props.D4E = JSON.stringify(keep);
    Object.assign(props, {
      Level: String(m.lv || 1),
      HP: num(m.hp, 1),
      MaxHP: num(m.hp, 1),
      AC: num(m.ac),
      MaxAC: num(m.ac),
      Fort: num(m.fort),
      MaxFort: num(m.fort),
      Reflex: num(m.ref),
      MaxReflex: num(m.ref),
      Will: num(m.will),
      MaxWill: num(m.will),
      DisplayNAD: num(m.fort) + '/' + num(m.ref) + '/' + num(m.will),
      Mov: num(m.speed, 6),
      IniBonus: num(m.init, 0),
      save: sv,
      AP: ap,
      Role: role,
      Memo1: memo1,
      Memo2: memo2
    });
    /* 12-11 망령 「몹 추출할 때 매크로가 망령 버전으로」: 새 캠페인 꼴이면 파워를 pw4e 로 싣고 단추는 Lib:4E 한 줄 호출(js/mon_mt.js) */
    if (window.D4EMt && D4EMt.fmt() === 'new' && window.D4EMonMt) {
      var nk = D4EMonMt.pack(m, props);
      return { name: m.n, label: label, props: nk.props, macros: nk.macros, attacks: nk.attacks, fresh: true };
    }
    var macros = [],
      n = 0;
    (m.pw || []).forEach(function (p) {
      var a = parsePw(p),
        uc = USE_C[a.usage],
        br = function (s) {
          return String(s || '').replace(/\n/g, ' ');
        };
      if (a.bonus !== '' && n < 8) {
        n++;
        var js = {
          submit: '수정',
          AA_name_origin: a.name,
          index: n,
          AA_name: a.name,
          AA_usage: uc[0],
          AA_trait: a.trait,
          Recharge: a.recharge,
          AA_action: a.act[0],
          AA_range: a.range,
          AA_trigger: a.trigger,
          AA_target: a.target || '한 개체',
          AA_bonus: +a.bonus,
          AA_vs: a.vs,
          AA_Dice: a.dice,
          AA_dtype: a.dtype || (a.dice ? '피해.' : ''),
          AA_hit: br(a.hit),
          AA_effect: '',
          A_memo: ''
        };
        props['at' + n] = JSON.stringify(js);
        var tip = [
          a.recharge ? '재충전: ' + a.recharge : '',
          a.trigger ? '트리거: ' + a.trigger : '',
          '사거리: ' + (a.range || '근접 무기'),
          '공격: +' + a.bonus + ' vs ' + a.vs,
          '대상: ' + js.AA_target,
          a.dice ? '피해 주사위: ' + a.dice : '',
          a.hit ? '명중시: ' + br(a.hit) : ''
        ]
          .filter(Boolean)
          .join('\n\t');
        macros.push({
          label: a.name,
          group: '1-' + a.act[1],
          color: uc[3],
          font: 'white',
          sort: uc[2],
          tip: tip,
          command: T.attack.replace(/"\+index\+"/g, String(n)).replace(/"\+power_table_color\+"/g, uc[1])
        });
        macros.push({
          label: a.name + ' 수정',
          group: '2. 몹 공격 수정',
          color: 'default',
          font: 'default',
          sort: '',
          tip: '',
          command: T.edit.replace(/"\+index\+"/g, String(n))
        });
      } else {
        var eff = [
            a.vs
              ? (a.vs === SURE ? '확정 명중' : '+' + a.bonus + ' vs ' + a.vs) +
                (a.dice ? '; ' + a.dice + ' ' + a.dtype : '') +
                (a.hit ? ' ' + a.hit : '')
              : '',
            a.effect
          ]
            .filter(Boolean)
            .join(' '),
          v = {
            AA_name: a.name,
            AA_usage: uc[0],
            AA_trait: a.trait,
            Recharge: a.recharge,
            AA_action: NATK_ACT[a.act[0]] || a.act[0],
            AA_Range: a.range || (p.k === 'aura' ? p.use || '오라' : ''),
            AA_trigger: a.trigger,
            AA_effect: eff.replace(/\n/g, '<br>&nbsp;'),
            power_table_color: uc[1]
          };
        var tip2 = [a.recharge ? '재충전: ' + a.recharge : '', a.trigger ? '트리거: ' + a.trigger : '', '사거리: ' + (v.AA_Range || '근접 무기'), eff]
          .filter(Boolean)
          .join('\n\t');
        macros.push({
          label: a.name,
          group: '1-' + a.act[1],
          color: uc[3],
          font: 'white',
          sort: uc[2],
          tip: tip2,
          command: T.natk
            .replace(/"\+(\w+)\+"/g, function (x, k) {
              return v[k] == null ? '' : String(v[k]);
            })
            .replace(/\[r: ?Recharge\]/g, function () {
              return a.recharge;
            })
        });
      }
    });
    return { name: m.n, label: label, props: props, macros: macros, attacks: n };
  }
  /* 12-14 망령 「보스 같은 적만 골라 오른쪽 오버레이에」: 조우 판에서 체크한 토큰은 속성 ov4e = 1 (Lib:4E pov_card 가 읽음) */
  function monTokenXml(m, img, hash, o) {
    var d = monTokenData(m);
    if (m._pics && m._pics !== '{}') d.props.sum_pics = m._pics;
    if (o && o.ov) {
      d.props.ov4e = '1';
      if (o.ovsz) d.props.ov4esz = o.ovsz;
    }
    return packTokenXml(d, img, hash, o);
  }
  /* 틀에 속성 · 단추 · 그림 · 자리를 채운 토큰 xml. d = {name, label, props, macros, fresh} (몬스터는 monTokenData, 조우 기믹 메모 토큰은 enc_gim.js) */
  function packTokenXml(d, img, hash, o) {
    var T = window.D4E_MONT,
      U = window.D4EMt,
      xe = U.xe;
    var props =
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
    var idx = d.fresh ? 1 : T.nextIndex,
      macros = d.macros
        .map(function (mc) {
          var i = idx++;
          return T.entry
            .replace(/@@INDEX@@/g, i)
            .replace('@@UUID@@', U.uuid())
            .replace('@@COLOR@@', mc.color)
            .replace('@@FONT@@', mc.font)
            .replace('@@SORT@@', xe(mc.sort))
            .replace('@@GROUP@@', function () {
              return xe(mc.group);
            })
            .replace('@@LABEL@@', function () {
              return xe(mc.label);
            })
            .replace('@@TIP@@', function () {
              return xe(mc.tip);
            })
            .replace('@@COMMAND@@', function () {
              return xe(mc.command);
            });
        })
        .join('\n');
    var FOOT = {
      T: 'fwABAc5lFSoDAAAAKgABAA==',
      S: 'fwABAc5lFSoEAAAAKgABAA==',
      1: 'fwABAc9lFSoFAAAAKgABAQ==',
      2: 'fwABAdBlFSoGAAAAKgABAA==',
      3: 'fwABAdBlFSoHAAAAKgABAA==',
      4: 'fwABAdFlFSoIAAAAKgABAQ=='
    };
    var tk = D4EMonMt.gimmickMakerButton(d.fresh ? D4EMonMt.stripTemplateMacros(T.token) : T.token);
    if (o) {
      tk = tk.replace(
        /<x>-?\d+<\/x>(\s*)<y>-?\d+<\/y>(\s*)<z>-?\d+<\/z>(\s*)<lastX>-?\d+<\/lastX>(\s*)<lastY>-?\d+<\/lastY>/,
        '<x>' + o.x + '</x>$1<y>' + o.y + '</y>$2<z>' + o.z + '</z>$3<lastX>' + o.x + '</lastX>$4<lastY>' + o.y + '</lastY>'
      );
      if (FOOT[o.size]) tk = tk.replace('fwABAc9lFSoFAAAAKgABAQ==', FOOT[o.size]);
    }
    return (
      (o ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n') +
      tk
        .replace('@@ID@@', o && o.id ? o.id : U.guid())
        .replace('@@EXP@@', U.guid())
        .replace('@@IMG@@', hash)
        .replace('@@NAME@@', function () {
          return xe(d.name);
        })
        .replace('<label></label>', function () {
          return '<label>' + xe(d.label || '') + '</label>';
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
  var MT_ROLE = { Soldier: '솔져', Brute: '브루트', Artillery: '아틸러리', Skirmisher: '스커미셔', Controller: '컨트롤러', Lurker: '럴커' },
    MT_TIER = { Minion: '미니언', Elite: '엘리트', Solo: '솔로' };
  var ROLE_COL = {
    Skirmisher: '#3f7d4e',
    Brute: '#93283a',
    Soldier: '#3d6a8a',
    Lurker: '#5b4a7a',
    Controller: '#a8661c',
    Artillery: '#7a2b6b',
    Minion: '#6b6b6b',
    Blaster: '#b0461f',
    Obstacle: '#6d5a3a',
    Warder: '#2f6f6a'
  };
  /* 토큰 그림: 몬스터에 넣어 둔 그림이 있으면 원형으로, 없으면 역할 색 원에 이름 첫 글자 */
  function monImage(m) {
    return new Promise(function (ok) {
      var cv = document.createElement('canvas');
      cv.width = cv.height = 256;
      var x = cv.getContext('2d');
      var done = function () {
        x.lineWidth = 10;
        x.strokeStyle = m.tier === 'Solo' ? '#d4af37' : m.tier === 'Elite' ? '#c0c0c0' : '#222';
        x.beginPath();
        x.arc(128, 128, 121, 0, 7);
        x.stroke();
        cv.toBlob(function (b) {
          b.arrayBuffer().then(function (ab) {
            ok({ bytes: new Uint8Array(ab), w: 256, h: 256 });
          });
        }, 'image/png');
      };
      var blank = function () {
        x.fillStyle = ROLE_COL[m.role] || '#555';
        x.beginPath();
        x.arc(128, 128, 124, 0, 7);
        x.fill();
        x.fillStyle = '#fff';
        x.font = 'bold 120px sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(
          String(m.n || '?')
            .trim()
            .charAt(0),
          128,
          136
        );
        done();
      };
      if (!m.img) return blank();
      var im = new Image();
      im.onload = function () {
        var s = Math.min(im.width, im.height);
        x.save();
        x.beginPath();
        x.arc(128, 128, 124, 0, 7);
        x.clip();
        x.drawImage(im, (im.width - s) / 2, 0, s, s, 0, 0, 256, 256);
        x.restore();
        done();
      };
      im.onerror = blank;
      im.src = m.img;
    });
  }
  /* 토큰 파일 하나의 내용(zip blob). nameAs 를 주면 토큰 이름을 그것으로(조우 판의 「고블린 2」 같은 번호 붙은 이름) */
  /* 맵 파일(.rpmap)에 넣을 토큰 한 개: 자리(x, y) · 쌓이는 순서(z) · 크기(칸 수)를 받아 토큰 글과 그림을 돌려준다 */
  async function monTokenPart(m, nameAs, o) {
    var U = window.D4EMt;
    if (!window.D4E_MONT || !U) throw new Error('토큰 본을 읽지 못했어요.');
    var mm = nameAs ? Object.assign({}, m, { n: nameAs }) : m,
      img = await monImage(m),
      hash = U.md5(img.bytes),
      sa = await U.sumAssets(m.sumImg),
      id = U.guid();
    return {
      id: id,
      hash: hash,
      bytes: img.bytes,
      name: mm.n,
      xml: monTokenXml(Object.assign({}, mm, { _pics: U.sumPics(sa) }), img, hash, {
        id: id,
        x: o.x,
        y: o.y,
        z: o.z,
        size: o.size,
        ov: o.ov,
        ovsz: o.ovsz
      }),
      sumKeepers: await U.sumKeeperParts(m.n, sa, { x: o.x, y: o.y, z: 2000 + o.z })
    };
  }
  async function monTokenBlob(m, nameAs, size, ov, ovsz) {
    var U = window.D4EMt;
    if (!window.D4E_MONT || !U) throw new Error('토큰 본을 읽지 못했어요.');
    await U.loadZip();
    var mm = Object.assign({}, m, { _pics: U.sumPics(await U.sumAssets(m.sumImg)) }, nameAs ? { n: nameAs } : {}),
      img = await monImage(m),
      hash = U.md5(img.bytes),
      zip = new window.JSZip(),
      xe = U.xe;
    zip.file('content.xml', monTokenXml(mm, img, hash, size ? { x: 0, y: 0, z: 0, size: size, ov: ov, ovsz: ovsz } : null));
    zip.file(
      'properties.xml',
      '<map>\n  <entry>\n    <string>version</string>\n    <string>' + window.D4E_MONT.version + '</string>\n  </entry>\n</map>'
    );
    zip.file(
      'assets/' + hash,
      '<net.rptools.maptool.model.Asset>\n  <id>\n    <id>' +
        hash +
        '</id>\n  </id>\n  <name>' +
        xe(mm.n) +
        '</name>\n  <extension>png</extension>\n  <type>IMAGE</type>\n</net.rptools.maptool.model.Asset>'
    );
    zip.file('assets/' + hash + '.png', img.bytes);
    zip.file('thumbnail', img.bytes);
    zip.file('thumbnail_large', img.bytes);
    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  }
  function fileName(n) {
    return String(n || 'monster').replace(/[\\/:*?"'<>|\s]+/g, '_');
  }
  var download = D4EUtil.download;
  async function saveMonToken(m) {
    download(await monTokenBlob(m), fileName(m.n) + '.rptok');
    await window.D4EMt.saveSumKeepers(m.n, m.sumImg);
  }
  /* 끌어다 놓은 것에서 그림 얻기: 파일이 먼저, 없으면 다른 창에서 끌어온 그림 주소 */
  function dragOk(ev) {
    var ts = Array.prototype.slice.call((ev.dataTransfer && ev.dataTransfer.types) || []);
    return ts.indexOf('Files') >= 0 || ts.indexOf('text/uri-list') >= 0 || ts.indexOf('text/html') >= 0;
  }
  function dropImg(ev) {
    var dt = ev.dataTransfer,
      f =
        dt &&
        dt.files &&
        Array.prototype.filter.call(dt.files, function (x) {
          return /^image\//.test(x.type || '') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(x.name || '');
        })[0];
    if (f) return readImg(f);
    var url = '',
      html = dt ? dt.getData('text/html') : '',
      mm = /<img[^>]+src=["']([^"']+)["']/i.exec(html || '');
    if (mm) url = mm[1].replace(/&amp;/g, '&');
    if (!url && dt)
      url =
        (dt.getData('text/uri-list') || '').split(/\r?\n/).filter(function (x) {
          return x && x.charAt(0) !== '#';
        })[0] || '';
    if (!url) return Promise.reject(new Error('그림 파일이 아니에요.'));
    return urlImg(url);
  }
  function startBase(m) {
    editing = JSON.parse(JSON.stringify(clean(shown(m))));
    editing.id = '';
    delete editing.q;
    delete editing.src;
    delete editing.n_en;
    editing.ko = 1;
    editing.base = m.n;
    if (m.role === 'Minion') {
      editing.tier = 'Minion';
      editing.role = 'Skirmisher';
    }
  }
  /* 맵툴 토큰(.rptok) · 맵(.rpmap) 파일을 「만든 것」 몬스터로 불러와 공유 DB에 저장 */
  async function importFiles(files) {
    var I = window.D4EMonIn,
      L = (files || []).filter(function (f) {
        return I && (I.isTok(f) || I.isMap(f));
      });
    if (!L.length) return false;
    if (ext) {
      alert('조우 판에서 고치는 중에는 불러올 수 없어요.');
      return true;
    }
    if (editing && !confirm('고치던 것을 버리고 토큰을 불러올까요?')) return true;
    editing = null;
    note('토큰을 읽는 중…');
    var got = [],
      bad = [];
    for (var i = 0; i < L.length; i++) {
      try {
        if (I.isTok(L[i])) got.push((await I.tokenFile(L[i])).m);
        else
          (await I.mapFile(L[i])).mons.forEach(function (m) {
            got.push(m);
          });
      } catch (e) {
        bad.push(L[i].name + ': ' + e.message);
      }
    }
    for (var j = 0; j < got.length; j++) {
      try {
        got[j].ko = 1;
        got[j].from = 'maptool';
        fill(got[j], false);
        await save(got[j]);
        sel = got[j].id;
      } catch (e) {
        bad.push(got[j].n + ': 저장 실패 (' + e.message + ')');
      }
    }
    renderList();
    renderView();
    note(
      (got.length ? '토큰 ' + got.length + '마리를 「만든 것」으로 불러왔어요. 수치와 파워는 한 번 훑어봐 주세요.' : '불러온 몬스터가 없어요.') +
        (bad.length ? ' 실패: ' + bad.join(' / ') : '')
    );
    return true;
  }
  function wireDrop() {
    var root = $('tab-mon');
    if (!root || root._wd) return;
    root._wd = 1;
    /* 그림을 받을 수 있는 곳: 편집 화면(어디든), 스탯 블록을 보고 있는 칸 */
    var zone = function (ev) {
      var t = ev.target;
      if (!t.closest) return null;
      var f = t.closest('.mform');
      if (f && editing) return f;
      var v = t.closest('#monView');
      if (v && !editing && sel && byId(sel)) return v;
      return null;
    };
    var mtFile = function (ev) {
      var dt = ev.dataTransfer,
        I = window.D4EMonIn;
      if (!dt || !I || !ev.target.closest || !ev.target.closest('#monListWrap')) return null;
      var L = Array.prototype.slice.call(dt.files || []).filter(function (f) {
        return I.isTok(f) || I.isMap(f);
      });
      return L.length ? L : Array.prototype.indexOf.call(dt.types || [], 'Files') >= 0 && !dt.files.length ? [] : null;
    };
    root.addEventListener('dragover', function (ev) {
      var w = ev.target.closest && ev.target.closest('#monListWrap');
      if (!w || !ev.dataTransfer || Array.prototype.indexOf.call(ev.dataTransfer.types || [], 'Files') < 0 || zone(ev)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
      w.classList.add('imgdrop');
    });
    root.addEventListener('dragleave', function (ev) {
      var w = ev.target.closest && ev.target.closest('#monListWrap');
      if (w && !w.contains(ev.relatedTarget)) w.classList.remove('imgdrop');
    });
    root.addEventListener(
      'drop',
      function (ev) {
        var L = mtFile(ev);
        root.querySelectorAll('#monListWrap.imgdrop').forEach(function (x) {
          x.classList.remove('imgdrop');
        });
        if (!L || !L.length) return;
        ev.preventDefault();
        ev.stopPropagation();
        importFiles(L);
      },
      true
    );
    root.addEventListener('dragover', function (ev) {
      var z = zone(ev);
      if (!z || !dragOk(ev)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
      z.classList.add('imgdrop');
    });
    root.addEventListener('dragleave', function (ev) {
      var z = ev.target.closest && (ev.target.closest('.mform') || ev.target.closest('#monView'));
      if (z && !z.contains(ev.relatedTarget)) z.classList.remove('imgdrop');
    });
    root.addEventListener('drop', function (ev) {
      var z = zone(ev);
      if (!z || !dragOk(ev)) return;
      ev.preventDefault();
      root.querySelectorAll('.imgdrop').forEach(function (x) {
        x.classList.remove('imgdrop');
      });
      if (editing) readForm();
      dropImg(ev).then(giveImg, imgFail);
    });
  }
  wirePaste();
  window.D4EMon = {
    borrowAt: borrowBox,
    readImg: readImg,
    imgFail: imgFail,
    urlImg: urlImg,
    importFiles: importFiles,
    fill: function (m) {
      return fill(m, false);
    },
    tokenPart: monTokenPart,
    packTokenXml: packTokenXml,
    tplVersion: function () {
      return (window.D4E_MONT || {}).version || '';
    },
    dragOk: dragOk,
    dropImg: dropImg,
    editIn: editIn,
    editEnd: editEnd,
    tokenBlob: monTokenBlob,
    download: download,
    fileName: fileName,
    shown: shown,
    clean: clean,
    load: function () {
      return loaded ? Promise.resolve() : load();
    },
    refold: refold,
    reload: reload,
    gm: gm,
    XP: XP,
    ROLE_COL: ROLE_COL,
    ROLE_KO: ROLE_KO,
    tierRole: tierRole,
    /* 세션 노트의 액자: 그 몬스터를 보거나(edit 이면 바로 고치기), id 가 없으면 새로 만든다 */
    openFor: function (id, edit) {
      var m = id && byId(id);
      sel = m ? m.id : null;
      editing = m ? (edit ? JSON.parse(JSON.stringify(m)) : null) : blank();
      if (editing) foldInit(editing);
      render();
    },
    editing: function () {
      return !!editing && !ext;
    },
    TIER_KO: TIER_KO,
    tokenData: monTokenData,
    tokenXml: monTokenXml,
    parsePw: parsePw,
    pwSplit: pwSplit,
    saveToken: saveMonToken,
    render: function () {
      wire();
      wireDrop();
      render();
    },
    math: math,
    dice: dice,
    block: block,
    all: all,
    byId: byId
  };
})();
