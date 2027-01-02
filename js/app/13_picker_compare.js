  /* ── 조각 13_picker_compare.js — 고르기 창의 「지금 고른 것」 · 바꿀 것과 나란히 보기 ── */
  /* 01-02 망령 「고르기 할 때 이미 골라져있는게 있으면 현재 골라진거 표시해주고 교체 예정인거랑 비교하기 쉽게 해줘」:
   * 지금 것은 목록 맨 위에 붙박이로 두고, 다른 것을 누르면 나란히 보인다.
   * 01-02 망령 「내용이 더 우선되야지」: 차례는 ① 글이 다 있는 카드 두 장 ② 두 것의 다른 점 ③ 바꾼 셈으로 다시 낸 내 수치.
   * 선택 칸(openPicker)과 장비 칸(openSearch)이 같이 쓴다. */
  var CMP_STATS = [
    ['HP', 'hit points'],
    ['원기 횟수', 'healing surges'],
    ['AC', 'ac'],
    ['Fort', 'fortitude defense'],
    ['Ref', 'reflex defense'],
    ['Will', 'will defense'],
    ['이동 속도', 'speed'],
    ['우선권', 'initiative']
  ];
  var CMP_MAX = { atk: 5, names: 8, text: 400 };
  function signed(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  /* 비교표 한 줄: diff = 좋아졌는지(1) · 나빠졌는지(-1) · 숫자가 아님(0) */
  function cmpRow(label, now, next, dir) {
    return { label: label, now: now, next: next, dir: dir || 0, same: now === next };
  }
  /* 수치(HP · 방어 · 능력치 · 기술)에서 달라지는 줄만 */
  function cmpStatRows(a, b) {
    var list = CMP_STATS.concat(
      E.ABILITIES.map(function (x) {
        return [AB_KO[x], lc(x)];
      }),
      (db.byType['Skill'] || []).map(function (sk) {
        return [koName('Skill', sk.n) || sk.n, lc(sk.n)];
      })
    );
    return list
      .map(function (x) {
        var v = a.r.stats[x[1]] || 0,
          w = b.r.stats[x[1]] || 0;
        return cmpRow(x[0], String(v), w + ' <i>' + signed(w - v) + '</i>', w - v);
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
  function atkText(p, ctx) {
    var i = attackInfo(p, ctx),
      m = i && i.main;
    return m ? atkWords(m) + (m.dmg ? ' · ' + m.dmg : '') : '';
  }
  /* 둘 다 가지고 있는 파워 가운데 명중 · 피해가 달라지는 것 */
  function cmpAttackRows(a, b, skip) {
    var rows = cmpPowers(a)
      .filter(function (p) {
        return b.r.owned[p.id] && skip.indexOf(p.id) < 0;
      })
      .map(function (p) {
        return cmpRow(nm(p), esc(atkText(p, a)), esc(atkText(p, b)));
      })
      .filter(function (x) {
        return !x.same;
      });
    var more = rows.length - CMP_MAX.atk;
    if (more > 0) rows = rows.slice(0, CMP_MAX.atk).concat(cmpRow('그 밖의 파워', '', more + '개도 달라져요'));
    return rows;
  }
  /* 딸려 오고 가는 것: 한쪽에만 있는 재주 · 파워 · 특성의 이름 */
  function cmpOnlyIn(x, y, skip) {
    var names = Object.keys(x.r.owned)
      .map(function (id) {
        return x.r.owned[id];
      })
      .filter(function (e) {
        return (
          /^(Power|Class Feature|Racial Trait|Feat)$/.test(e.t) &&
          !y.r.owned[e.id] &&
          skip.indexOf(e.id) < 0 &&
          !/^ID_INTERNAL/.test(e.id) &&
          !(e.t === 'Power' && !(e.sp || {})['Power Usage'])
        );
      })
      .map(nm)
      .filter(function (n, i, all) {
        return all.indexOf(n) === i;
      });
    var more = names.length - CMP_MAX.names;
    return names.slice(0, CMP_MAX.names).join(', ') + (more > 0 ? ' 외 ' + more + '개' : '');
  }
  function cmpTiedRows(a, b, skip) {
    var lost = cmpOnlyIn(a, b, skip),
      got = cmpOnlyIn(b, a, skip);
    return lost || got ? [cmpRow('딸린 것', lost ? '사라져요: ' + esc(lost) : '—', got ? '생겨요: ' + esc(got) : '—')] : [];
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
  function cmpRowsHtml(title, rows) {
    if (!rows.length) return '';
    return (
      '<tr class="cmp-g"><th colspan="3">' +
      title +
      '</th></tr>' +
      rows
        .map(function (r) {
          return (
            '<tr class="diff' +
            (r.dir > 0 ? ' up' : r.dir < 0 ? ' dn' : '') +
            '"><th>' +
            esc(r.label) +
            '</th><td>' +
            r.now +
            '</td><td>' +
            r.next +
            '</td></tr>'
          );
        })
        .join('')
    );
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
  function cmpTable(o, a, b) {
    var skip = [o.now.id, o.next.id],
      facts = cmpTiedRows(a, b, skip).concat(cmpFactRows(o.now, o.next, a, b)),
      me = cmpStatRows(a, b).concat(cmpAttackRows(a, b, skip));
    return (
      (facts.length || me.length
        ? '<table class="cmp-t"><thead><tr><th></th><th class="now"><small>' +
          o.label +
          '</small>' +
          esc(nm(o.now)) +
          '</th><th class="next"><small>바꿀 것</small>' +
          esc(nm(o.next)) +
          '</th></tr></thead><tbody>' +
          cmpRowsHtml('다른 점', facts) +
          cmpRowsHtml('바꾸면 달라지는 내 수치', me) +
          '</tbody></table>'
        : '') + (me.length ? '' : '<p class="hint">바꿔도 시트의 숫자는 그대로예요.</p>')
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
      cmpTable(o, a, b) +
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
