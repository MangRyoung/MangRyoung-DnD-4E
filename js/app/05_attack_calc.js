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
  function calcAttack(p, ctx, W, I, enhItem, atkText, hitText) {
    W = effW(W, ctx.r);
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
      flatOv = null,
      ABR = /Strength|Constitution|Dexterity|Intelligence|Wisdom|Charisma/g;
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
    /* 능력치를 골라 쓰는 파워("Intelligence, Wisdom, or Charisma + 4 vs. Will", "highest ability modifier"): 가장 높은 것으로. 무기 파워는 손에 따라 갈리는 것(근접 근력 · 원거리 민첩)이라 건드리지 않는다 */
    if (!/(^|,)\s*weapon/i.test(String(sp['Keywords'] || ''))) {
      var abs = /highest ability/i.test(atkText)
          ? ['Strength', 'Constitution', 'Dexterity', 'Intelligence', 'Wisdom', 'Charisma']
          : atkText.match(ABR) || [],
        dfm = /vs\.?\s+(AC|Fortitude|Reflex|Will)/i.exec(atkText);
      if (abs.length > 1 && dfm) {
        var bestA = abs[0];
        abs.forEach(function (x) {
          if ((st[lc(x)] || 10) > (st[lc(bestA)] || 10)) bestA = x;
        });
        atkText = bestA + ' vs. ' + dfm[1];
      }
    }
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
      var it = lc(x.t === 'Superior Implement' ? (x.sp || {})['Group'] || x.n : (x.sp || {})['Magic Item Type'] || x.n);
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
      var wgrp = lc(wsp['Group'] || ''),
        wcat = lc(wsp['Weapon Category'] || ''),
        twoH = /two/i.test(wsp['Hands Required'] || '') || (/versatile/i.test(wsp['Properties'] || '') && !(ch.eq || {}).off);
      var wok =
        fighterPw ||
        lc(wm[1])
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
    /* 치명타: 주사위 최댓값 + 보정, 그리고 강화 +N 마다 추가 주사위(마법 무기에 치명타 칸이 있으면 그 글), High Crit 무기는 [W] 추가 */
    var crit = '';
    if (dice) {
      var mx = maxDice + dbonus,
        ex = [];
      /* 치명타 주사위는 마법 무기 · 도구의 치명타 속성에서만(강화가 내재 보너스에 밀려도 속성은 그대로). 내재 보너스는 치명타 주사위를 주지 않는다 — 2026-11-16 망령 님 결정 */
      var critAdd =
        isW || isI
          ? critLabel(ch, isI ? 'impl' : W && W === db.byId[(ch.eq || {}).off] && W !== db.byId[(ch.eq || {}).main] ? 'off' : 'main', enhItem)
          : '';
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
      I = isI ? db.byId[q.impl] || db.byId[q.implM] || null : null,
      Im = isI ? db.byId[q.implM] || I : null;
    if (isSureText(sp['Attack'])) return sureAttackInfo(p, ctx, W, I, isW ? db.byId[q.mainM] : Im);
    var main = calcAttack(p, ctx, W, I, isW ? db.byId[q.mainM] : Im, sp['Attack'] || sp['Primary Attack'], sp['Hit']);
    if (!main) return null;
    var out = { main: main },
      off = db.byId[q.off];
    if (isW && off && off.t === 'Weapon')
      out.off = calcAttack(p, ctx, off, null, db.byId[q.offM] || null, sp['Attack'] || sp['Primary Attack'], sp['Hit']);
    if (sp['Secondary Attack']) out.sec = calcAttack(p, ctx, W, I, isW ? db.byId[q.mainM] : Im, sp['Secondary Attack'], sp['Secondary Hit'] || '');
    return out;
  }
  function attackDetail(p, ctx) {
    var ai = attackInfo(p, ctx);
    if (!ai) return '';
    var line = function (o) {
      return (
        '<div class="' +
        (o.off ? 'off' : '') +
        '"><b>' +
        (o.v >= 0 ? '+' : '') +
        o.v +
        '</b> ' +
        esc(o.label) +
        (o.type ? ' <i>[' + esc(gloss(o.type + ' Bonus') || o.type) + ']</i>' : '') +
        (o.scope ? ' <small>' + esc(o.scope) + '</small>' : '') +
        (o.cond ? ' <small>— ' + esc(glossAuto ? gsub(o.cond) : o.cond) + '</small>' : '') +
        '</div>'
      );
    };
    var block = function (x, title) {
      var h = '<div class="padc"><strong>' + title + (x.sure ? ' · ' : ' · 공격 ') + esc(atkWords(x)) + '</strong>' + x.A.map(line).join('');
      if (x.dmg)
        h +=
          '<strong>피해 ' +
          esc(x.dmg) +
          '</strong>' +
          (x.dice ? '<div><b>' + esc(x.dice) + '</b> 주사위</div>' : '') +
          x.D.map(line).join('') +
          (x.crit ? '<div><b>치명타</b> ' + esc(x.crit) + '</div>' : '');
      if (x.condA.length || x.condD.length)
        h +=
          '<strong class="cnh">조건부 (위 숫자에 넣지 않음)</strong>' +
          x.condA
            .map(function (o) {
              o = Object.assign({}, o, { label: '공격 · ' + o.label });
              return line(o);
            })
            .join('') +
          x.condD
            .map(function (o) {
              o = Object.assign({}, o, { label: '피해 · ' + o.label });
              return line(o);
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

