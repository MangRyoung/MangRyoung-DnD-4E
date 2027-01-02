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
