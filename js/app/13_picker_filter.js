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

