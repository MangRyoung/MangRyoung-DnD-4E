/* D&D 4판 룰 엔진 (핵심부)
 * 데이터: tools/convert.py 가 만든 JSON 묶음. 요소 꼴 {id,n,t,src,cat,pre,sp,r,body}
 * 규칙 문장 9종 중 grant · select · statadd · statalias · textstring 을 해석한다.
 * modify · replace · drop · suggest 는 다음 단계.
 * 브라우저(window.D4E) · node(module.exports) 둘 다에서 쓴다. 빌드 없음. */
(function (root) {
  'use strict';

  var ABILITIES = ['Strength', 'Constitution', 'Dexterity', 'Intelligence', 'Wisdom', 'Charisma'];
  var lc = D4EUtil.lc;

  function Db() {
    this.byId = {};
    this.byName = {};
    this.byType = {};
    this.catName = {};
  }
  Db.prototype.add = function (arr) {
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i];
      this.byId[e.id] = e;
      (this.byName[lc(e.n)] = this.byName[lc(e.n)] || []).push(e);
      (this.byType[e.t] = this.byType[e.t] || []).push(e);
      if (e.t === 'Category') this.catName[lc(e.n)] = e.id;
    }
    return this;
  };
  /* 하우스룰용: 같은 id 가 있으면 바꿔 끼우고, 없으면 더한다. 바뀌기 전 요소를 돌려준다. */
  Db.prototype.remove = function (id) {
    var old = this.byId[id];
    if (!old) return null;
    delete this.byId[id];
    var drop = function (arr) {
      var i = arr ? arr.indexOf(old) : -1;
      if (i >= 0) arr.splice(i, 1);
    };
    drop(this.byName[lc(old.n)]);
    drop(this.byType[old.t]);
    if (old.t === 'Category' && this.catName[lc(old.n)] === id) delete this.catName[lc(old.n)];
    return old;
  };
  Db.prototype.put = function (e) {
    var old = this.remove(e.id);
    this.add([e]);
    return old;
  };
  Db.prototype.get = function (ref, type) {
    if (this.byId[ref]) return this.byId[ref];
    var c = this.byName[lc(ref)] || [];
    for (var i = 0; i < c.length; i++) if (!type || c[i].t === type) return c[i];
    return null;
  };

  /* 분류 필터: 쉼표 = 그리고, | = 또는. 토큰은 id · 분류 이름 · 그냥 글자(레벨 숫자 등). */
  function matchCategory(db, el, expr, vars) {
    if (!expr) return true;
    var ands = expr.split(',');
    for (var i = 0; i < ands.length; i++) {
      var ors = ands[i].split('|'),
        ok = false;
      for (var j = 0; j < ors.length && !ok; j++) {
        var tk = ors[j].trim();
        if (!tk) {
          ok = true;
          break;
        }
        /* "!beast form" 처럼 앞에 ! 가 붙으면 그 분류가 없어야 맞는다 (드루이드의 야수 형상이 아닌 상시 파워 칸) */
        if (tk.charAt(0) === '!') {
          tk = tk.slice(1).trim();
          if (!matchCategory(db, el, tk, vars)) {
            ok = true;
            break;
          }
          continue;
        }
        if (tk.charAt(0) === '$') tk = vars[tk] || tk;
        var cats = el.cat || [],
          k = lc(tk),
          cid = db.catName[k],
          named = db.byName[k] || [];
        if (el.id === tk || lc(el.n) === k) ok = true;
        /* 파워 레벨(숫자 분류)은 그 레벨 이하면 된다 — 4판 규칙: 새 파워는 자기 레벨 이하에서 고른다 (예: 7레벨 조우 자리에 3레벨 조우) */
        if (!ok && el.t === 'Power' && /^\d+$/.test(tk))
          for (var c0 = 0; c0 < cats.length && !ok; c0++) if (/^\d+$/.test(cats[c0]) && +cats[c0] <= +tk) ok = true;
        for (var c = 0; c < cats.length && !ok; c++) {
          if (cats[c] === tk || lc(cats[c]) === k || (cid && cats[c] === cid)) ok = true;
          /* 분류 이름이 다른 요소의 이름일 때(예: Human Power Selection): 그 요소의 id 를 분류로 가진 것도 맞는다 */
          for (var q = 0; q < named.length && !ok; q++) if (named[q].id === cats[c]) ok = true;
        }
      }
      if (!ok) return false;
    }
    return true;
  }

  /* 식을 & | 로 자르다 남은 짝 없는 괄호만 벗긴다. "Shield Proficiency (Heavy)" 의 괄호는 이름의 일부라 남긴다. */
  function unwrap(t) {
    t = String(t).trim();
    for (;;) {
      var o = (t.match(/\(/g) || []).length,
        c = (t.match(/\)/g) || []).length;
      if (o > c && t.charAt(0) === '(') t = t.slice(1).trim();
      else if (c > o && t.charAt(t.length - 1) === ')') t = t.slice(0, -1).trim();
      else if (o && o === c && t.charAt(0) === '(' && t.charAt(t.length - 1) === ')' && t.indexOf(')') === t.length - 1) t = t.slice(1, -1).trim();
      else return t;
    }
  }
  /* requires: & | ! 와 쉼표(그리고). 토큰 = 가진 요소의 id · 이름, 또는 "11 level". */
  function evalRequires(expr, st) {
    if (!expr) return true;
    var ands = expr.split(/[&,]/);
    for (var i = 0; i < ands.length; i++) {
      var ors = ands[i].split('|'),
        ok = false;
      for (var j = 0; j < ors.length && !ok; j++) {
        var tk = unwrap(ors[j]),
          neg = false;
        while (tk.charAt(0) === '!') {
          neg = !neg;
          tk = unwrap(tk.slice(1));
        }
        var m = /^(\d+)\s*level$/i.exec(tk),
          has;
        if (m) has = st.level >= +m[1];
        else has = !!(st.prevIds[tk] || st.prevNames[lc(tk)]);
        if (has !== neg) ok = true;
      }
      if (!ok) return false;
    }
    return true;
  }

  /* 캐릭터 꼴: {level, abilities:{Strength:16,..}, choices:{칸 열쇠:[요소 id,..]}}
   * 반환: {stats, breakdown, owned, selects, text, warnings} */
  function build(db, ch) {
    var prevIds = {},
      prevNames = {},
      out = null;
    for (var pass = 0; pass < 8; pass++) {
      out = onePass(db, ch, prevIds, prevNames);
      var ids = {},
        names = {},
        same = true,
        k;
      for (k in out.owned) {
        ids[k] = 1;
        names[lc(out.owned[k].n)] = 1;
        names[lc(out.owned[k].n + ' ' + out.owned[k].t)] = 1;
        if (!prevIds[k]) same = false;
      }
      for (k in prevIds) if (!ids[k]) same = false;
      prevIds = ids;
      prevNames = names;
      if (same) break;
    }
    out.passes = pass + 1;
    return out;
  }

  function onePass(db, ch, prevIds, prevNames) {
    var st = {
      level: ch.level || 1,
      prevIds: prevIds,
      prevNames: prevNames,
      owned: {},
      via: {},
      order: [],
      adds: [],
      alias: {},
      text: {},
      selects: [],
      warnings: [],
      vars: {},
      mods: [],
      swapOut: []
    };
    /* $$LEVEL(2026-12-05): 「Skill Power」 · 「Skill Swap」 재주 등 "$$LEVEL,Skill Power" — 지금 레벨 이하 파워. 비워 두면 후보가 0개였음 */
    st.vars['$$LEVEL'] = String(st.level);
    var choices = ch.choices || {};

    function apply(el, via) {
      if (!el || st.owned[el.id]) return;
      st.owned[el.id] = el;
      st.via[el.id] = via || '';
      st.order.push({ id: el.id, via: via || null });
      var rules = el.r || [],
        selN = 0,
        repN = 0;
      for (var i = 0; i < rules.length; i++) {
        var tag = rules[i][0],
          a = rules[i][1];
        if (a.level && st.level < +a.level) {
          if (tag === 'select') selN++;
          continue;
        }
        if (tag === 'select') {
          var key = el.id + '#' + selN++;
          if (a.requires && !evalRequires(a.requires, st)) continue;
          var picked = (choices[key] || []).slice(0, +a.number || 1);
          st.selects.push({
            key: key,
            from: el.id,
            type: a.type,
            name: a.name || null,
            number: +a.number || 1,
            category: a.category || null,
            optional: a.optional === 'true',
            picked: picked
          });
          for (var p = 0; p < picked.length; p++) {
            var pe = db.get(picked[p], a.type);
            if (!pe) {
              st.warnings.push('고른 요소를 찾지 못함: ' + picked[p]);
              continue;
            }
            apply(pe, key);
          }
          continue;
        }
        if (a.requires && !evalRequires(a.requires, st)) continue;
        if (tag === 'replace') {
          /* 13레벨부터의 파워 교체: 새 파워를 하나 고르고, 대신 뺄 파워를 하나 정한다(칸 열쇠 뒤에 :out). 재훈련은 고른 것을 그냥 바꾸면 되므로 따로 다루지 않는다. */
          if (!a.powerswap) continue;
          var rkey = el.id + '#r' + repN++,
            rp = (choices[rkey] || []).slice(0, 1),
            ro = (choices[rkey + ':out'] || []).slice(0, 1);
          st.selects.push({
            key: rkey,
            from: el.id,
            type: 'Power',
            name: a.name || null,
            number: 1,
            category: a.powerswap,
            optional: false,
            swap: true,
            picked: rp,
            out: ro
          });
          if (rp.length) {
            var np = db.get(rp[0], 'Power');
            if (np) apply(np, rkey);
            if (ro.length) st.swapOut.push(ro[0]);
          }
          continue;
        }
        if (tag === 'modify') {
          if (a.name && a.value != null) st.mods.push({ name: a.name, type: a.type || '', field: a.field || '', value: a.value, src: el.id });
          else if (a.name && a.field && a['list-addition'])
            st.mods.push({ name: a.name, type: a.type || '', field: a.field, add: a['list-addition'], src: el.id });
          continue;
        }
        if (tag === 'grant') {
          var ge = db.get(a.name, a.type);
          if (!ge) {
            st.warnings.push('grant 대상 없음: ' + a.name + ' (' + el.id + ')');
            continue;
          }
          apply(ge, el.id);
        } else if (tag === 'statadd') {
          st.adds.push({
            stat: a.name,
            value: a.value,
            type: a.type || '',
            src: el.id,
            wearing: a.wearing,
            notWearing: a['not-wearing'],
            condition: a.condition,
            floor: lc(a.name) === 'speed' && +a.value < 0 ? speedFloor(el) : null
          });
        } else if (tag === 'statalias') {
          st.alias[lc(a.alias)] = a.name;
        } else if (tag === 'textstring') {
          st.text[a.name] = a.value;
          if (a.name === '_CLASSNAME') {
            st.vars['$$CLASS'] = a.value;
            /* 하이브리드: 클래스 이름이 하이브리드 클래스면 그 바탕 클래스(_BaseClass)를 모아 둔다 — 파워 고르기에서 두 클래스 파워를 다 후보로 */
            var hc = db.byId[a.value];
            if (hc && hc.t === 'Hybrid Class' && hc.sp && hc.sp._BaseClass) {
              var hb = (st.vars['$$HYB'] = st.vars['$$HYB'] || []);
              if (hb.indexOf(hc.sp._BaseClass) < 0) hb.push(hc.sp._BaseClass);
            }
          }
        }
      }
    }

    for (var L = 1; L <= st.level; L++) apply(db.byId['ID_INTERNAL_LEVEL_' + L], 'level');

    /* 세팅이 모든 캐릭터에게 주는 것(내재 보너스 · 기술 특화 등) */
    (ch.grants || []).forEach(function (id) {
      if (db.byId[id]) apply(db.byId[id], 'setting');
    });
    (ch.hb || []).forEach(function (id) {
      if (db.byId[id]) apply(db.byId[id], 'homebrew');
    });
    /* 캐릭터 홈브류(ch.hbx)의 구문 가운데 시트 쪽 줄 — 「얻기」 요소 · 「수치」 보너스. 선택지는 고른 것만 (2026-11-29) */
    if (root.D4EFx && root.D4EFx.extras && (ch.hbx || []).length) {
      var hxt = [];
      (ch.hbx || []).forEach(function (x) {
        var fx = ch.fx || {};
        hxt.push(fx['p:h:' + x.id]);
        if (
          x.pick &&
          (x.opts || []).some(function (o) {
            return o.id === x.pick;
          })
        )
          hxt.push(fx['p:h:' + x.id + ':' + x.pick]);
      });
      var hxe = root.D4EFx.extras(hxt);
      hxe.grants.forEach(function (id) {
        var ge = db.get(id);
        if (ge) apply(ge, 'homebrew');
        else st.warnings.push('홈브류 얻기 대상 없음: ' + id);
      });
      hxe.adds.forEach(function (a) {
        st.adds.push({ stat: a.stat, value: a.value, type: a.type || '', src: '홈브류' });
      });
      if (hxe.morph) st.morph = hxe.morph;
    }

    st.swapOut.forEach(function (id) {
      delete st.owned[id];
    });

    /* 장비: 찬 것의 규칙도 그대로 적용한다. wearing="armor:heavy" 같은 조건은 찬 장비를 보고 가린다. */
    var worn = [];
    (ch.equip || []).forEach(function (id) {
      var e = db.byId[id];
      if (e) {
        worn.push(e);
        apply(e, 'equip');
        applyPick(e);
      }
    });
    /* 12-19 망령 「아르마」: 낄 때 하나 고르는 효과(강철 흉갑 「체질 or 반사 +2」)는 고른 줄의 수치만 더한다(출처는 그 아르마). 고른 번호는 ch.eq.armaPick[아르마 id] */
    function applyPick(e) {
      var i = +(((ch.eq || {}).armaPick || {})[e.id] || 0),
        o = e.pick && e.pick[i];
      ((o && o.r) || []).forEach(function (x) {
        var a = x[1] || {};
        if (x[0] === 'statadd') st.adds.push({ stat: a.name, value: a.value, type: a.type || '', src: e.id, condition: a.condition });
      });
    }
    function wears(expr) {
      var i = String(expr).indexOf(':'),
        kind = lc(i < 0 ? expr : expr.slice(0, i)),
        val = lc(i < 0 ? '' : expr.slice(i + 1));
      for (var w = 0; w < worn.length; w++) {
        var e = worn[w],
          sp = e.sp || {};
        var kindOk =
          kind === 'armor'
            ? e.t === 'Armor'
            : kind === 'weapon'
              ? e.t === 'Weapon'
              : lc(sp['Magic Item Type']).indexOf(kind) >= 0 || lc(e.t) === kind || lc(sp['Properties']).indexOf(kind) >= 0;
        if (!kindOk) continue;
        if (!val || lc(e.n) === val) return true;
        var f = ['Armor Type', 'Armor Category', 'Group', 'Weapon Category', 'Properties', 'Hands Required'];
        for (var k = 0; k < f.length; k++) if (lc(sp[f[k]]).indexOf(val) >= 0) return true;
      }
      return false;
    }

    /* 수치 계산: 종류(type)가 있는 보너스는 같은 종류끼리 가장 큰 것만, 없는 것 · 벌점은 전부 더함.
     * 능력 수정치(Ability)는 음수여도 둘 중 큰 것 하나만(포티 = 힘/건강 중 높은 쪽). */
    var cache = {},
      busy = {},
      breakdown = {};
    var canon = function (n) {
      var k = lc(n);
      return lc(st.alias[k] || n);
    };
    var byStat = {};
    st.adds.forEach(function (ad) {
      (byStat[canon(ad.stat)] = byStat[canon(ad.stat)] || []).push(ad);
    });
    var base = {};
    ABILITIES.forEach(function (ab) {
      base[lc(ab)] = (ch.abilities && ch.abilities[ab]) || 10;
    });

    function stat(name) {
      var k = canon(name);
      if (k in cache) return cache[k];
      if (busy[k]) return 0;
      busy[k] = 1;
      var total = base[k] || 0,
        typed = {},
        rows = [];
      if (base[k]) rows.push({ v: base[k], src: '기본', type: '' });
      (byStat[k] || []).forEach(function (ad) {
        if (ad.wearing && !wears(ad.wearing)) return;
        if (ad.notWearing && wears(ad.notWearing)) return;
        if (ad.condition) {
          rows.push({ v: valueOf(ad.value), src: ad.src, type: ad.type, cond: ad.condition, off: true });
          return;
        }
        var v = valueOf(ad.value),
          t = lc(ad.type),
          row = { v: v, src: ad.src, type: ad.type };
        if (ad.floor != null) row.floor = ad.floor;
        if (t && (v > 0 || t === 'ability')) {
          if (!typed[t] || v > typed[t].v) {
            if (typed[t]) typed[t].off = true;
            typed[t] = row;
          } else row.off = true;
        }
        rows.push(row);
      });
      rows.forEach(function (r) {
        if (!r.off && r.src !== '기본' && r.floor == null) total += r.v;
      });
      /* 「최소 N」이 붙은 벌점은 다른 것을 다 더한 뒤에, N 아래로 내려가지 않는 만큼만 */
      rows.forEach(function (r) {
        if (r.off || r.floor == null) return;
        r.v = Math.max(r.v, Math.min(0, r.floor - total));
        total += r.v;
      });
      delete busy[k];
      cache[k] = total;
      breakdown[k] = rows;
      return total;
    }
    function valueOf(expr) {
      var s = String(expr).trim(),
        sign = 1;
      if (s.charAt(0) === '+') s = s.slice(1);
      else if (s.charAt(0) === '-' && !/^-\d+$/.test(s)) {
        sign = -1;
        s = s.slice(1);
      }
      if (/^-?\d+$/.test(s)) return sign * +s;
      var m = /^(ABILITYMOD|HALFMOD|MINONEMOD)\((.+)\)$/i.exec(s);
      if (m) {
        var mod = Math.floor((stat(m[2]) - 10) / 2),
          f = m[1].toUpperCase();
        if (f === 'HALFMOD') mod = Math.floor(mod / 2);
        if (f === 'MINONEMOD') mod = Math.max(1, mod);
        return sign * mod;
      }
      return sign * stat(s);
    }

    var stats = {};
    Object.keys(byStat).forEach(function (k) {
      stats[k] = stat(k);
    });
    ABILITIES.forEach(function (ab) {
      stats[lc(ab)] = stat(ab);
    });
    return {
      stats: stats,
      breakdown: breakdown,
      owned: st.owned,
      via: st.via,
      order: st.order,
      selects: st.selects,
      text: st.text,
      vars: st.vars,
      warnings: st.warnings,
      worn: worn,
      mods: st.mods,
      morph: st.morph || null,
      stat: function (n) {
        return stat(n);
      }
    };
  }

  /* 12-25 망령 「이동력 -1에 최소 5가 안먹혀서 5가 끼면 4가 되는 버그」: 요소 글의 「이동력 -1(최소 5)」 에서 최소 수를 읽는다(없으면 null).
     맵툴 Lib:4E 의 ar_mov 도 같은 글을 읽는다 */
  function speedFloor(el) {
    var sp = (el && el.sp) || {},
      m = /이동(?:력| 속도)?\s*[-−－]\s*\d+\s*\(\s*최소\s*(\d+)/.exec([sp['Property'], sp['Special']].filter(Boolean).join('\n'));
    return m ? +m[1] : null;
  }

  /* 고르기 칸의 후보 목록 */
  function options(db, sel, vars) {
    vars = vars || {};
    var from = db.byId[sel.from],
      list = db.byType[sel.type] || [];
    /* 하이브리드 클래스가 직접 주는 칸(예: 그 클래스의 1레벨 상시 파워)은 그 클래스의 바탕 클래스로, 레벨이 주는 칸은 두 바탕 클래스 중 하나면 된다 */
    if (/\$\$CLASS/.test(sel.category || '')) {
      if (from && from.t === 'Hybrid Class' && from.sp && from.sp._BaseClass) {
        var v1 = Object.assign({}, vars, { '$$CLASS': from.sp._BaseClass });
        return list.filter(function (e) {
          return e.id !== sel.from && matchCategory(db, e, sel.category, v1);
        });
      }
      var hyb = vars['$$HYB'];
      if (hyb && hyb.length) {
        var vs = hyb.map(function (b) {
          return Object.assign({}, vars, { '$$CLASS': b });
        });
        return list.filter(function (e) {
          return (
            e.id !== sel.from &&
            vs.some(function (v) {
              return matchCategory(db, e, sel.category, v);
            })
          );
        });
      }
    }
    return list.filter(function (e) {
      return e.id !== sel.from && matchCategory(db, e, sel.category, vars);
    });
  }

  var api = {
    Db: Db,
    build: build,
    options: options,
    matchCategory: matchCategory,
    evalRequires: evalRequires,
    speedFloor: speedFloor,
    ABILITIES: ABILITIES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D4E = api;
})(typeof window !== 'undefined' ? window : this);
