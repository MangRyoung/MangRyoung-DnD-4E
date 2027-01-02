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

