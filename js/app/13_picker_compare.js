  /* ── 조각 13_picker_compare.js — 고르기 창의 「지금 고른 것」 · 바꿀 것과 나란히 보기 ── */
  /* 01-02 망령 「고르기 할 때 이미 골라져있는게 있으면 현재 골라진거 표시해주고 교체 예정인거랑 비교하기 쉽게 해줘」:
   * 지금 것은 목록 맨 위에 붙박이로 두고, 다른 것을 누르면 나란히 보인다.
   * 01-02 망령 「내용이 더 우선되야지」: 차례는 ① 글이 다 있는 카드 두 장 ② 두 것의 다른 점 ③ 바꾼 셈으로 다시 낸 내 수치.
   * 선택 칸(openPicker)과 장비 칸(openSearch)이 같이 쓴다. */
  var CMP_STATS = ['hit points', 'healing surges', 'ac', 'fortitude defense', 'reflex defense', 'will defense', 'speed', 'initiative'];
  var CMP_MAX = { atk: 5, names: 8, text: 400 };
  /* 비교 한 줄. dir = 좋아졌는지(1) · 나빠졌는지(-1) · 숫자가 아님(0) */
  function cmpRow(label, now, next, dir) {
    return { label: label, now: now, next: next, dir: dir || 0, same: now === next };
  }
  /* 수치(HP · 방어 · 능력치 · 기술)에서 달라지는 것만. big = 전투 수치라 크게 */
  function cmpStatRows(a, b) {
    var keys = CMP_STATS.concat(
      E.ABILITIES.map(lc),
      (db.byType['Skill'] || []).map(function (sk) {
        return lc(sk.n);
      })
    );
    return keys
      .map(function (k, i) {
        var v = a.r.stats[k] || 0,
          w = b.r.stats[k] || 0,
          look = statLook(k),
          row = cmpRow(look[0], v, w, w - v);
        row.look = look;
        row.big = i < CMP_STATS.length;
        return row;
      })
      .filter(function (x) {
        return x.dir;
      });
  }
  function cmpPowers(c) {
    return ownedOf(c.r, 'Power').filter(function (p) {
      return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(c.r, p) && (c.ch.hidePw || []).indexOf(p.id) < 0;
    });
  }
  function atkMain(p, ctx) {
    var i = attackInfo(p, ctx),
      m = i && i.main;
    return m ? { text: atkWords(m) + (m.dmg ? ' · ' + m.dmg : ''), atk: m.sure ? null : m.atk, avg: avgDamage(m.dmg) } : { text: '' };
  }
  /* 「2d8+3」의 평균. 읽을 수 없는 식이면 null */
  function avgDamage(dmg) {
    var m = /^(?:(\d+)d(\d+))?([+-]?\d+)?$/.exec(String(dmg || '').replace(/\s/g, ''));
    if (!m || !m[0]) return null;
    return (m[1] ? (+m[1] * (+m[2] + 1)) / 2 : 0) + (+m[3] || 0);
  }
  function deltaChip(word, v, w) {
    var d = v == null || w == null ? 0 : w - v;
    if (!d) return v == null || w == null ? '' : '<i class="eq">' + word + ' 그대로</i>';
    return '<i class="' + (d > 0 ? 'up' : 'dn') + '">' + word + ' ' + signed(d) + '</i>';
  }
  /* 둘 다 가지고 있는 파워 가운데 명중 · 피해가 달라지는 것 */
  function cmpAttackRows(a, b, skip) {
    return cmpPowers(a)
      .filter(function (p) {
        return b.r.owned[p.id] && skip.indexOf(p.id) < 0;
      })
      .map(function (p) {
        var x = atkMain(p, a),
          y = atkMain(p, b),
          row = cmpRow(koOr(p), esc(x.text), esc(y.text));
        row.use = usageClass(p);
        row.chips = deltaChip('명중', x.atk, y.atk) + deltaChip('평균 피해', x.avg, y.avg);
        return row;
      })
      .filter(function (x) {
        return !x.same;
      });
  }
  /* 딸려 오고 가는 것: 한쪽에만 있는 재주 · 파워 · 특성의 이름 */
  function cmpOnlyIn(x, y, skip) {
    var seen = {};
    return Object.keys(x.r.owned)
      .map(function (id) {
        return x.r.owned[id];
      })
      .filter(function (e) {
        var fresh =
          /^(Power|Class Feature|Racial Trait|Feat)$/.test(e.t) &&
          !y.r.owned[e.id] &&
          skip.indexOf(e.id) < 0 &&
          !/^ID_INTERNAL/.test(e.id) &&
          !(e.t === 'Power' && !(e.sp || {})['Power Usage']) &&
          !seen[e.n];
        if (fresh) seen[e.n] = 1;
        return fresh;
      });
  }
  function cmpChips(cls, word, names) {
    if (!names.length) return '';
    return '<div class="cmp-chips ' + cls + '"><small>' + word + '</small>' + names.join('') + '</div>';
  }
  function cmpNameChips(list) {
    var more = list.length - CMP_MAX.names;
    return list
      .slice(0, CMP_MAX.names)
      .map(function (e) {
        return (
          '<span' +
          (e.t === 'Power' ? ' class="' + usageClass(e) + '"' : '') +
          ' title="' +
          esc(nm(e) + ' · ' + typeKo(e.t)) +
          '">' +
          esc(koOr(e)) +
          '</span>'
        );
      })
      .concat(more > 0 ? '<span class="more">외 ' + more + '개</span>' : []);
  }
  function cmpTiedHtml(a, b, skip) {
    var chips = cmpChips('lost', '사라져요', cmpNameChips(cmpOnlyIn(a, b, skip))) + cmpChips('got', '생겨요', cmpNameChips(cmpOnlyIn(b, a, skip)));
    return chips && cmpLine('딸린 것', chips);
  }
  /* 한 요소의 짧은 칸들: [[이름, 글 HTML], …]. 요약 · 명중 · 효과 같은 글은 바로 위 카드에 있어 되풀이하지 않는다 */
  function cmpFacts(e, ctx) {
    if (!e) return [];
    var sp = e.sp || {},
      out = [],
      add = function (label, html) {
        if (html) out.push([label, String(html)]);
      },
      cell = function (c) {
        if (c.html.length <= CMP_MAX.text) add(c.label, c.html);
      };
    if (e.t === 'Power' && sp['Power Usage']) {
      var info = attackInfo(e, ctx),
        m = info && info.main,
        act = sp['Action Type'] || '';
      add('레벨', esc(sp['Level'] || ''));
      add('사용', esc(usageKo(e)));
      add('행동', esc(gloss(act) || ACT_KO[lc(act)] || act));
      add('거리', sp['Attack Type'] && tx(e, 'Attack Type', sp['Attack Type']));
      add('대상', sp['Target'] && tx(e, 'Target', sp['Target']));
      add('공격', m && esc(atkWords(m)));
      add('피해', m && esc(m.dmg));
      add('키워드', sp['Keywords'] && tx(e, 'Keywords', sp['Keywords']));
      ['Trigger', 'Requirement'].forEach(function (k) {
        add(ROW_KO[k], sp[k] && tx(e, k, sp[k]));
      });
      return out;
    }
    add('선행 조건', esc(readablePre(e)));
    if (RICH_TYPES.test(e.t)) mechCells(e).forEach(cell);
    else {
      add('레벨', esc(sp['Level'] || ''));
      add('티어', esc(TIER_KO[lc(sp['Tier'])] || ''));
      add('희귀도', esc(RAR_KO[lc(sp['Rarity'])] || ''));
      cardCells(e).forEach(cell);
    }
    return out;
  }
  /* 하는 일과 먼 칸은 「다른 점」의 끝으로 */
  var CMP_LATE = /^(무게|가격|희귀도)$/;
  function cmpFactRows(now, next, a, b) {
    var x = cmpFacts(now, a),
      y = cmpFacts(next, b),
      val = function (list, label) {
        var hit = list.filter(function (f) {
          return f[0] === label;
        })[0];
        return hit ? hit[1] : '—';
      },
      labels = x.concat(y).map(function (f) {
        return f[0];
      });
    return labels
      .filter(function (l, i) {
        return labels.indexOf(l) === i;
      })
      .map(function (l) {
        return cmpRow(l, val(x, l), val(y, l));
      })
      .filter(function (row) {
        return !row.same;
      })
      .sort(function (x, y) {
        return CMP_LATE.test(x.label) - CMP_LATE.test(y.label);
      });
  }
  /* 쉼표로 늘어놓은 칸(숙련 · 기술 · 언어 …)은 두 글을 견주지 않고 빠지는 것 · 생기는 것만 색으로 */
  function cmpListHtml(now, next) {
    var cut = function (v) {
        return /[<—]/.test(v) ? [] : v.split(/\s*[,;]\s*/).filter(Boolean);
      },
      x = cut(now),
      y = cut(next),
      pick = function (from, other, want) {
        return from
          .filter(function (v) {
            return other.indexOf(v) >= 0 === want;
          })
          .map(function (v) {
            return '<span>' + v + '</span>';
          });
      };
    if (x.length + y.length < 4 || !x.length || !y.length || x.concat(y).some(tooLong)) return '';
    return (
      cmpChips('lost', '빠져요', pick(x, y, false)) + cmpChips('got', '생겨요', pick(y, x, false)) + cmpChips('kept', '그대로', pick(x, y, true))
    );
  }
  function tooLong(v) {
    return v.length > 24;
  }
  function cmpLine(label, body) {
    var look = cellLook(label);
    return (
      '<div class="cmp-d tn-' + look[2] + '"><b class="cmp-l">' + lookIcon(look[1]) + esc(label) + '</b><div class="cmp-v">' + body + '</div></div>'
    );
  }
  function cmpSwapHtml(row) {
    return '<span class="now">' + row.now + '</span><em>→</em><span class="next">' + row.next + '</span>';
  }
  function cmpFactHtml(row) {
    return cmpLine(row.label, cmpListHtml(row.now, row.next) || '<div class="cmp-sw">' + cmpSwapHtml(row) + '</div>');
  }
  function cmpTile(row) {
    return (
      '<div class="cmp-tile tn-' +
      row.look[2] +
      (row.big ? ' big' : '') +
      (row.dir > 0 ? ' up' : ' dn') +
      '"><small>' +
      lookIcon(row.look[1]) +
      esc(row.label) +
      '</small><div>' +
      cmpSwapHtml(row) +
      '</div><i>' +
      (row.dir > 0 ? '▲ ' : '▼ ') +
      Math.abs(row.dir) +
      '</i></div>'
    );
  }
  function cmpAttackHtml(row) {
    return (
      '<div class="cmp-atk ' +
      row.use +
      '"><b>' +
      esc(row.label) +
      '</b><div class="cmp-sw">' +
      cmpSwapHtml(row) +
      '</div><div class="cmp-dl">' +
      row.chips +
      '</div></div>'
    );
  }
  function cmpAttacksHtml(rows) {
    if (!rows.length) return '';
    var more = rows.length - CMP_MAX.atk;
    return (
      '<div class="cmp-atks">' +
      rows.slice(0, CMP_MAX.atk).map(cmpAttackHtml).join('') +
      (more > 0 ? '<p class="hint">그 밖의 파워 ' + more + '개도 달라져요.</p>' : '') +
      '</div>'
    );
  }
  function cmpCount(rows, dir, word) {
    var n = rows.filter(function (x) {
      return x.dir * dir > 0;
    }).length;
    return n ? '<span class="' + (dir > 0 ? 'up' : 'dn') + '">' + word + ' ' + n + '</span>' : '';
  }
  function cmpBox(cls, icon, title, side, body) {
    return '<section class="cmp-box ' + cls + '"><h4>' + lookIcon(icon) + '<b>' + title + '</b>' + side + '</h4>' + body + '</section>';
  }
  /* 카드는 제 셈(지금 시트 · 바꾼 셈)의 명중 · 피해로 그린다 */
  function cmpCard(e, ctx, pre) {
    var keep = calcCtx;
    calcCtx = ctx;
    try {
      return fields(e, pre);
    } finally {
      calcCtx = keep;
    }
  }
  /* 카드 아래: 다른 점(띠 · 조각) → 바꾸면 달라지는 내 수치(타일 · 파워 띠) */
  function cmpChanges(o, a, b) {
    var skip = [o.now.id, o.next.id],
      facts = cmpTiedHtml(a, b, skip) + cmpFactRows(o.now, o.next, a, b).map(cmpFactHtml).join(''),
      stats = cmpStatRows(a, b),
      attacks = cmpAttacksHtml(cmpAttackRows(a, b, skip)),
      legend = '<span class="cmp-lg"><s>' + esc(koOr(o.now)) + '</s> → <b>' + esc(koOr(o.next)) + '</b></span>';
    return (
      (facts ? cmpBox('facts', 'swap', '다른 점', legend, facts) : '') +
      (stats.length || attacks
        ? cmpBox(
            'mine',
            'target',
            '바꾸면 달라지는 내 수치',
            '<span class="cmp-ct">' + cmpCount(stats, 1, '▲ 오름') + cmpCount(stats, -1, '▼ 내림') + '</span>',
            (stats.length ? '<div class="cmp-tiles">' + stats.map(cmpTile).join('') + '</div>' : '') + attacks
          )
        : '<p class="cmp-flat">' + lookIcon('shield') + '바꿔도 시트의 숫자는 그대로예요.</p>')
    );
  }
  /* now = 지금 것 · next = 눌러 본 것 · ch2 = 바꾼 셈의 캐릭터 · label = 지금 것의 이름표 · pre = next 의 선행 조건 상태 */
  function compareHtml(o) {
    var a = { ch: cur, r: res },
      b = { ch: o.ch2, r: E.build(db, o.ch2) },
      side = function (k, label, e, ctx, pre) {
        return '<div class="cmp-card ' + k + '"><small>' + label + '</small>' + cmpCard(e, ctx, pre) + '</div>';
      };
    return (
      '<div class="cmp" data-see="next"><div class="cmp-seg"><button type="button" data-cmpsee="now">' +
      o.label +
      '</button><button type="button" data-cmpsee="next">바꿀 것</button></div><div class="cmp-cards">' +
      side('now', o.label, o.now, a) +
      side('next', '바꿀 것', o.next, b, o.pre) +
      '</div>' +
      cmpChanges(o, a, b) +
      '</div>'
    );
  }
  /* 지금 것을 그대로 볼 때의 머리 */
  function nowHtml(e, label) {
    return '<p class="cmp-nowh"><b>' + label + '</b> 다른 것을 누르면 이것과 나란히 비교해요.</p>' + fields(e);
  }
  /* 좁은 화면에서는 카드를 한 장씩: 「지금 것 | 바꿀 것」 */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-cmpsee]');
    if (b) b.closest('.cmp').setAttribute('data-see', b.getAttribute('data-cmpsee'));
  });
  /* 목록 맨 위의 붙박이. rows = [{e, active}] · open(e) = 눌렀을 때 */
  function pinNow(box, label, rows, open) {
    if (!rows.length) return;
    var pin = document.createElement('div');
    pin.className = 'mnow';
    pin.innerHTML = '<b>' + label + '</b>';
    rows.forEach(function (x) {
      var d = document.createElement('div');
      d.className = x.active ? 'on' : '';
      d.innerHTML = '✔ ' + esc(nm(x.e)) + '<small>' + esc(x.small) + '</small>';
      d.onclick = function () {
        open(x.e);
      };
      pin.appendChild(d);
    });
    box.appendChild(pin);
  }
  /* 비교할 것이 있으면 창을 넓게 */
  function compareWide(on) {
    $('modal').querySelector('.box').classList.toggle('cmpw', !!on);
  }

  /* ---------- 선택 칸(재주 · 파워 · 종족 · 클래스 · 패러곤 …)의 비교 ---------- */
  /* 교체 칸에서 대신 뺄 수 있는 파워: 같은 쓰임의 다른 칸에서 고른 것 */
  function swapCands(s) {
    var use = /encounter|daily|utility/i.exec(s.category || ''),
      re = new RegExp(use ? use[0] : '', 'i'),
      cand = [];
    res.selects.forEach(function (o) {
      if (o.type !== 'Power' || o.key === s.key || !re.test((o.category || '') + ' ' + (o.name || ''))) return;
      o.picked.forEach(function (id) {
        var e = db.get(id, 'Power');
        if (e && cand.indexOf(e) < 0) cand.push(e);
      });
    });
    return cand;
  }
  /* 견줄 상대들: 이 칸에서 고른 것(at = 몇 번째) + 교체 칸이면 뺄 수 있는 파워(out) */
  function compareBases(s, chosen) {
    var list = [];
    chosen.forEach(function (id, i) {
      var e = db.get(id, s.type);
      if (e) list.push({ e: e, at: i, label: '지금 고른 것' });
    });
    if (s.swap && !chosen.length)
      swapCands(s).forEach(function (e) {
        list.push({ e: e, at: -1, out: true, label: '대신 뺄 파워' });
      });
    return list;
  }
  /* 처음에 견줄 것: 칸이 찼으면 첫 번째, 교체 칸이면 이미 정해 둔 뺄 파워 */
  function firstBase(s, bases, full) {
    return (
      bases.filter(function (b) {
        return b.out ? (s.out || [])[0] === b.e.id : full;
      })[0] || null
    );
  }
  /* base 자리에 e 를 넣은 고르기: 바뀐 칸만 {열쇠: 목록} */
  function swappedChoices(s, chosen, e, base) {
    var c = chosen.slice(),
      o = {};
    if (base && base.at >= 0) c[base.at] = e.id;
    else c.push(e.id);
    o[s.key] = c;
    if (base && base.out) o[s.key + ':out'] = [base.e.id];
    return o;
  }
  function baseChips(bases, base) {
    if (bases.length < 2 && base) return '';
    return (
      '<div class="cmp-with"><small>' +
      (bases[0].out ? '대신 뺄 파워' : '비교할 것') +
      '</small>' +
      bases
        .map(function (b, i) {
          return (
            '<button type="button" class="opt' + (base && b.e === base.e ? ' on' : '') + '" data-cmpwith="' + i + '">' + esc(nm(b.e)) + '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  /* 고르기 창 바닥의 단추: 빼기 · 그냥 고르기 · 견준 것과 바꾸기 */
  function pickButtons(on, owned, full, base) {
    var b = function (k, label, ghost) {
      return '<button data-pick="' + k + '"' + (ghost ? ' class="ghost"' : '') + '>' + label + '</button> ';
    };
    if (on) return b('drop', '빼기');
    if (owned) return '<button disabled>이미 가지고 있어요</button>';
    if (!base) return b('add', '이걸로 고르기');
    var swap = '「' + esc(koName(base.e.t, base.e.n) || base.e.n) + '」 ' + (base.out ? '빼고 이걸로 고르기' : '대신 이걸로 바꾸기');
    return b('swap', swap) + (full || base.out ? '' : b('add', '바꾸지 않고 더하기', true));
  }
  function preNote(state) {
    if (state === 'no') return ' <span class="hint bad">선행 조건에 맞지 않아요.</span>';
    if (state === 'unk') return ' <span class="hint">선행 조건을 자동으로 풀지 못했어요. 직접 확인해 주세요.</span>';
    return '';
  }

  /* ---------- 장비 칸의 비교 ---------- */
  /* 그 자리에 찬 것을 표시하고, 다른 것을 누르면 바꿔 찬 셈과 견준다 */
  function openSlot(key) {
    var q = (cur.eq = cur.eq || {}),
      sl = EQ_SLOTS.filter(function (x) {
        return x[0] === key;
      })[0],
      now = db.byId[q[key]];
    openSearch(
      slotTitle(key, sl),
      function (x) {
        return [
          {
            label: now ? '이걸로 바꿔 차기' : '이걸로 차기',
            fn: function () {
              q[key] = x.id;
              syncEquip();
              rebuild();
            }
          }
        ];
      },
      eqList(slotTest(key, sl)),
      false,
      now && {
        e: now,
        label: '지금 찬 것',
        ch2: function (x) {
          var eq = Object.assign({}, q);
          eq[key] = x.id;
          return Object.assign({}, cur, { eq: eq, equip: equipIds(eq) });
        }
      }
    );
  }
