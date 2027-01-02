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
