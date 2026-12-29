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

