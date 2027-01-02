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
