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
        body: '2/7/12/17/22/27레벨에 공격 · 피해 굴림 +1 강화 보너스, 4/9/14/19/24/29레벨에 모든 방어 +1 강화 보너스.'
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
  var CUTTER_JS = '/oremas/js/cutter.js?v=202612161100st';
  function loadCutter() {
    return new Promise(function (ok, no) {
      if (window.OM_CUTTER) return ok(window.OM_CUTTER);
      var s = document.createElement('script');
      s.src = CUTTER_JS;
      s.onload = function () {
        ok(window.OM_CUTTER);
      };
      s.onerror = function () {
        no(new Error('자르기 화면을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'));
      };
      document.head.appendChild(s);
    });
  }
  async function cutImg(kind) {
    var tok = kind === 'tok',
      who = cur;
    try {
      var cutter = await loadCutter();
      var got = await cutter.open({
        label: { tok: '토큰', face: '초상', stand: '스탠딩', cut: '컷신' }[kind],
        src: tok ? cur.stand || cur.port || cur.tok || '' : cur[kind] || '',
        shape: tok ? 'stand' : ''
      });
      if (!got.length || cur !== who) return;
      if (tok) window.D4EImg.setTok(got[0]);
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
    tabs.push({
      key: 'img',
      label: '토큰 · 초상 · 스탠딩 · 컷신',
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
      box.appendChild(ibx);
      box.appendChild(formBox());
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
          var use = /encounter|daily|utility/i.exec(s.category || ''),
            uw = use ? lc(use[0]) : '',
            cand = [];
          res.selects.forEach(function (o) {
            if (o.type !== 'Power' || o.key === s.key || !new RegExp(uw, 'i').test((o.category || '') + ' ' + (o.name || ''))) return;
            o.picked.forEach(function (id) {
              var e = db.get(id, 'Power');
              if (e && cand.indexOf(e) < 0) cand.push(e);
            });
          });
          var os = document.createElement('select');
          os.className = 'mini swp';
          os.innerHTML =
            '<option value="">대신 뺄 파워를 고르세요</option>' +
            cand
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

