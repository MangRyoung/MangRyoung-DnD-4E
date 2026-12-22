  /* ── 조각 16_onepage.js — 한 장 요약 ── */
  /* ---------- 한 장 요약 ---------- */
  function onePage(ch, r, owner) {
    var s = r.stats,
      T = ch.tr || {},
      b = ch.bio || {},
      one = function (t) {
        var e = ownedOf(r, t)[0];
        return e ? koName(t, e.n) || e.n : '';
      },
      nmOf = function (e) {
        var t0 = T[e.id] || itemTr(T, e);
        return (t0 && t0.n) || gloss(e.n) || e.n;
      },
      sg = function (v) {
        return (v >= 0 ? '+' : '') + v;
      };
    var short = function (x) {
      x = String(x || '')
        .split('\n')[0]
        .trim();
      return x.length > 120 ? x.slice(0, 118) + '…' : x;
    };
    var lang = ownedOf(r, 'Language')
      .map(function (e) {
        return esc(nm(e));
      })
      .join(', ');
    var hp = s['hit points'] || 0,
      hsv = Math.floor(hp / 4) + (s['healing surge value'] || 0),
      cell = function (l, v) {
        return '<div><small>' + l + '</small><b>' + v + '</b></div>';
      };
    var slotLv = slotLevels(r),
      hidePw = ch.hidePw || [],
      ctx = { r: r, ch: ch },
      pws = ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && hidePw.indexOf(p.id) < 0;
        })
        .map(function (p) {
          return eff(p, ch);
        })
        .concat(
          itemPowers(ch).map(function (p) {
            return eff(p, ch);
          })
        )
        .sort(function (a, b) {
          return (
            ((usageClass(a) === 'util' && usageClass(b) === 'util') || (a._item && b._item) ? usageOrder(a) - usageOrder(b) : 0) ||
            (isBasicPw(a) ? 1 : 0) - (isBasicPw(b) ? 1 : 0) ||
            pwLevel(a, slotLv) - pwLevel(b, slotLv) ||
            (a.n < b.n ? -1 : 1)
          );
        });
    /* 딸린 파워 · 증강 버전은 어미 바로 아래에 「↳」로 */
    var subOf = {},
      grp = { at: [], enc: [], day: [], util: [], item: [] };
    pws.forEach(function (p) {
      if ((/^ID_INTERNAL/.test(p.id) && !/Basic Attack/.test(p.n)) || isChildOwned(r, p)) return;
      var g = grp[p._item ? 'item' : usageClass(p)];
      g.push(p);
      childPowers(p).forEach(function (c) {
        if (r.owned[c.id]) {
          subOf[c.id] = '↳ ';
          g.push(eff(c, ch));
        }
      });
      augVersions(p).forEach(function (c) {
        var m = /\(Augment (\d+)\)/.exec(c.n);
        if (m && m[1] === '0') return;
        subOf[c.id] = '↳ 증강 ' + (m ? m[1] : '') + ' ';
        g.push(eff(c, ch));
      });
    });
    var pline = function (p) {
      var ai = attackInfo(p, ctx),
        m = ai && ai.main,
        sp = p.sp || {},
        act = ACT_KO[lc(sp['Action Type'] || '')] || '',
        t = T[p.id] || itemTr(T, p) || {},
        f = t.f || {},
        eff0 = short(
          f['Hit'] ||
            f['Effect'] ||
            (function (x) {
              return x && glossAuto ? gsub(x) : x;
            })(sp['Hit'] || sp['Effect'] || '')
        );
      var rng = f['Attack Type'] || gsub(String(sp['Attack Type'] || '').replace(/\s*\([^)]*\blevel\b[^)]*\)/gi, '')).replace(/\s+/g, ' ');
      var lvN = pwLevel(p, slotLv),
        lvTag = subOf[p.id] || isBasicPw(p) || !lvN ? '' : '<i class="op-lv" title="' + lvN + '레벨 칸">' + lvN + '</i>',
        useTag =
          (usageClass(p) === 'util' || p._item) && !subOf[p.id]
            ? '<i class="op-use ' + USE_CL[usageOrder(p)] + '">' + USE_NAMES[usageOrder(p)] + '</i>'
            : '';
      return (
        '<div class="op-p' +
        (subOf[p.id] ? ' sub' : '') +
        '"><b>' +
        lvTag +
        useTag +
        (subOf[p.id] ? esc(subOf[p.id]) + (/증강/.test(subOf[p.id]) ? '' : esc(nmOf(p))) : esc(nmOf(p))) +
        '</b><span>' +
        [act.replace(' 행동', ''), esc(rng)].filter(Boolean).join(' · ') +
        '</span>' +
        (m
          ? '<i>' +
            sg(m.atk) +
            ' vs ' +
            esc(m.vs === 'Fortitude' ? 'Fort' : m.vs === 'Reflex' ? 'Ref' : m.vs) +
            (m.dmg ? ' · ' + esc(m.dmg) : '') +
            '</i>'
          : '') +
        (eff0 ? '<em>' + esc(eff0) + '</em>' : '') +
        '</div>'
      );
    };
    var pcol = function (k, lab) {
      return grp[k].length
        ? '<div class="op-g ' + k + '"><h4>' + lab + ' <small>' + grp[k].length + '</small></h4>' + grp[k].map(pline).join('') + '</div>'
        : '';
    };
    var skills = (db.byType['Skill'] || [])
      .slice()
      .sort(function (a, c) {
        return a.n < c.n ? -1 : 1;
      })
      .map(function (sk) {
        var v = s[lc(sk.n)] || 0,
          tr = (s[lc(sk.n + ' trained')] || 0) > 0;
        return '<span class="' + (tr ? 'tr' : '') + '">' + esc(koName('Skill', sk.n) || sk.n) + ' <b>' + sg(v) + '</b></span>';
      })
      .join('');
    /* 장비: 찬 자리마다 효과까지 한 줄씩, 자리 없는 물품(그 밖)은 이름만 */
    var q = ch.eq || {},
      tx = function (e, k) {
        var t = T[e.id],
          v = t && t.f && t.f[k];
        return v || (glossAuto ? gsub(String((e.sp || {})[k] || '')) : String((e.sp || {})[k] || ''));
      };
    var gfx = function (e) {
      if (!e) return [];
      var sp = e.sp || {},
        a = [];
      if (e.t === 'Weapon') {
        if (sp['Damage']) a.push('피해 ' + sp['Damage']);
        if (sp['Proficiency Bonus']) a.push('숙련 +' + sp['Proficiency Bonus']);
        if (sp['Range']) a.push('사거리 ' + sp['Range']);
      } else if (e.t === 'Armor') {
        if (sp['Armor Bonus']) a.push('방어 +' + sp['Armor Bonus']);
        else if (sp['Shield Bonus']) a.push('방어 +' + sp['Shield Bonus']);
        if (sp['Check'] && !/^(0|-)$/.test(sp['Check'])) a.push('판정 ' + sp['Check']);
        if (sp['Speed'] && !/^(0|-)$/.test(sp['Speed'])) a.push('이동 ' + sp['Speed']);
      } else {
        ['Enhancement', 'Critical']
          .concat(
            Object.keys(sp).filter(function (k) {
              return /^Property( \(\d+\))?$/.test(k);
            })
          )
          .forEach(function (k) {
            if (sp[k]) a.push((k === 'Critical' ? '치명타 ' : '') + short(tx(e, k)));
          });
        Object.keys(sp).forEach(function (k) {
          if (/^(Power|Utility Power|Attack Power)/.test(k) && sp[k]) {
            var pv = short(tx(e, k));
            a.push(/^(파워|Power|활용|Utility|공격|Attack)/.test(pv) ? pv : '파워: ' + pv);
          }
        });
      }
      return a;
    };
    var used = {},
      grow = function (lab, keys) {
        var es = [].concat
          .apply(
            [],
            keys.map(function (k) {
              return [].concat(q[k] || []);
            })
          )
          .map(function (id) {
            return db.byId[id];
          })
          .filter(Boolean);
        if (!es.length) return '';
        es.forEach(function (e) {
          used[e.id] = 1;
        });
        var magic = es.filter(function (e) {
            return e.t === 'Magic Item';
          }),
          base = es.filter(function (e) {
            return e.t !== 'Magic Item';
          }),
          title = magic.length
            ? magic.map(nmOf).join(' + ') + (base.length ? ' <small>(' + base.map(nmOf).join(', ') + ')</small>' : '')
            : base.map(nmOf).join(', ');
        var fx = [];
        base.concat(magic).forEach(function (e) {
          fx = fx.concat(gfx(e));
        });
        return '<div class="op-gr"><b>' + lab + '</b><span><em>' + title + '</em>' + (fx.length ? ' — ' + esc(fx.join(' · ')) : '') + '</span></div>';
      };
    var gearMain =
      grow('무기', ['main', 'mainM']) +
      grow('도구', ['impl', 'implM']) +
      grow('갑옷', ['body', 'bodyM']) +
      grow('방패', ['off', 'offM']) +
      grow('목', ['neck']) +
      grow('머리', ['head']) +
      grow('팔', ['arms']) +
      grow('손', ['hands']) +
      grow('허리', ['waist']) +
      grow('발', ['feet']) +
      grow('반지', ['ring1']) +
      grow('반지', ['ring2']) +
      grow('문신', ['tattoo']) +
      grow(D4EArmaKind.term('아르마'), ['arma']);
    var gear = (r.worn || [])
        .filter(function (e) {
          return !used[e.id];
        })
        .map(function (e) {
          return esc(nmOf(e));
        })
        .join(', '),
      feats = ownedOf(r, 'Feat')
        .sort(function (a, b) {
          return (slotLv[a.id] || 0) - (slotLv[b.id] || 0);
        })
        .map(function (e) {
          var t = T[e.id],
            d =
              (t && t.f && t.f['Short Description']) ||
              (function (x) {
                return glossAuto ? gsub(x) : x;
              })(String((e.sp || {})['Short Description'] || ''));
          return (
            '<div class="op-f"><b>' +
            (slotLv[e.id] ? '<i class="op-lv" title="' + slotLv[e.id] + '레벨 칸">' + slotLv[e.id] + '</i>' : '') +
            esc(nmOf(e)) +
            '</b>' +
            (d ? ' ' + esc(d) : '') +
            '</div>'
          );
        })
        .join('');
    /* 클래스 · 종족 특성: 고르기만 하는 껍데기(Choose …, Fighter Talents 같은 것)와 파워만 주는 것은 빼고 이름 + 한 줄 */
    var featLine = function (ty) {
      return ownedOf(r, ty)
        .filter(function (e) {
          var sp = e.sp || {};
          return !/^Choose /.test(e.n) && !/^(You gain a |Choose )/.test(sp['Short Description'] || '') && (sp['Short Description'] || e.body);
        })
        .map(function (e) {
          var t = T[e.id],
            sp = e.sp || {},
            d =
              (t && (t.body || (t.f && t.f['Short Description']))) ||
              (function (x) {
                return glossAuto ? gsub(x) : x;
              })(String(sp['Short Description'] || short(e.body || '')));
          return '<div class="op-f"><b>' + esc(nmOf(e)) + '</b>' + (d ? ' ' + esc(d) : '') + '</div>';
        })
        .join('');
    };
    var cfs = featLine('Class Feature'),
      rts = featLine('Racial Trait');
    var hbl =
      (ch.hbx || [])
        .map(function (x) {
          var po = hxOpt(x);
          return (
            '<div class="op-h"><b>' +
            esc(x.n) +
            '</b> ' +
            esc(x.text || '') +
            '</div>' +
            (po ? '<div class="op-h"><b>' + esc(x.n + ' — ' + po.n) + '</b> ' + esc(po.text || '') + '</div>' : '')
          );
        })
        .join('') +
      (ch.hb || [])
        .map(function (id) {
          var e = db.byId[id];
          return e ? '<div class="op-h"><b>' + esc(nmOf(e)) + '</b> ' + esc((e.sp && e.sp['Short Description']) || '') + '</div>' : '';
        })
        .join('');
    return (
      '<div class="op-page"><div class="op-top">' +
      (ch.port ? '<img src="' + esc(ch.port) + '" alt="">' : '') +
      '<div class="op-id"><h2>' +
      esc(ch.name || '이름 없음') +
      '</h2><p>' +
      esc([one('Race'), one('Class'), one('Paragon Path'), one('Epic Destiny')].filter(Boolean).join(' · ')) +
      ' · ' +
      ch.level +
      '레벨' +
      (owner ? ' · ' + esc(owner) : '') +
      '</p>' +
      (b.tag ? '<p class="op-tag">' + esc(b.tag) + '</p>' : '') +
      (lang ? '<p class="op-lang"><b>언어</b> ' + lang + '</p>' : '') +
      '<div class="op-ab">' +
      E.ABILITIES.map(function (a) {
        var v = s[lc(a)] || 10;
        return cell(a.slice(0, 3).toUpperCase(), v + ' <i>' + sg(Math.floor((v - 10) / 2)) + '</i>');
      }).join('') +
      '</div>' +
      '<div class="op-st"><div class="op-hp"><span><small>HP</small><b>' +
      hp +
      '</b></span><span class="mid"><small>반죽음</small><b>' +
      Math.floor(hp / 2) +
      '</b></span></div><div class="op-sg"><span class="t">원기</span>' +
      cell('회복량', hsv) +
      cell('횟수', s['healing surges'] || 0) +
      '</div>' +
      cell('이동', s['speed'] || 0) +
      cell('우선권', sg(s['initiative'] || 0)) +
      '</div>' +
      '<div class="op-df">' +
      cell('AC', s['ac'] || 0) +
      cell('Fort', s['fortitude defense'] || 0) +
      cell('Ref', s['reflex defense'] || 0) +
      cell('Will', s['will defense'] || 0) +
      '</div></div></div>' +
      '<div class="op-sk">' +
      skills +
      '</div>' +
      '<div class="op-pw">' +
      pcol('at', '무제한') +
      pcol('enc', '조우') +
      pcol('day', '일일') +
      pcol('util', '활용') +
      pcol('item', '아이템') +
      '</div>' +
      (gearMain ? '<div class="op-gear">' + gearMain + '</div>' : '') +
      '<div class="op-ft">' +
      (gear ? '<p><b>그 밖의 장비</b> ' + gear + '</p>' : '') +
      '</div>' +
      (cfs ? '<div class="op-feats"><h4>클래스 특성</h4><div class="op-fl">' + cfs + '</div></div>' : '') +
      (rts ? '<div class="op-feats"><h4>종족 특성</h4><div class="op-fl">' + rts + '</div></div>' : '') +
      (feats ? '<div class="op-feats"><h4>재주</h4><div class="op-fl">' + feats + '</div></div>' : '') +
      (hbl ? '<div class="op-hb"><h4>홈브류 특성</h4>' + hbl + '</div>' : '') +
      (b.look || b.pers || b.story || b.goal
        ? '<div class="op-bio">' +
          BIO.filter(function (f) {
            return f[0] !== 'tag' && f[0] !== 'note' && b[f[0]];
          })
            .map(function (f) {
              return '<p><b>' + f[1] + '</b> ' + esc(b[f[0]]).replace(/\n/g, '<br>') + '</p>';
            })
            .join('') +
          '</div>'
        : '') +
      '</div>'
    );
  }
  function savePng(el, name, btn) {
    var go = function () {
      var t0 = btn.textContent;
      btn.disabled = true;
      btn.textContent = '만드는 중…';
      window
        .html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
        .then(function (cv) {
          cv.toBlob(function (b) {
            D4EUtil.download(b, name.replace(/[\\/:*?"<>|]/g, '_'), 4000);
            btn.disabled = false;
            btn.textContent = t0;
            toast('PNG 로 저장했어요');
          }, 'image/png');
        })
        .catch(function (e) {
          btn.disabled = false;
          btn.textContent = t0;
          toast('PNG 를 만들지 못했어요: ' + e.message, true);
        });
    };
    if (window.html2canvas) return go();
    var sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    sc.onload = go;
    sc.onerror = function () {
      toast('그림 도구를 불러오지 못했어요', true);
    };
    document.head.appendChild(sc);
  }
  function openOnePage(ch, r, owner) {
    var box = $('onePage');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onePage';
      document.body.appendChild(box);
    }
    box.innerHTML =
      '<div class="op-bar"><b>한 장 요약</b><span class="hint">PNG 는 그림 파일로, 인쇄 창에서 「PDF 로 저장」을 고르면 PDF 로 남아요</span><span class="sp"></span><button data-op="png">PNG 저장</button><button class="ghost" data-op="print">인쇄 · PDF</button><button class="ghost" data-op="close">닫기 ×</button></div>' +
      onePage(ch, r, owner);
    box.style.display = 'block';
    document.body.classList.add('op-open');
    box.scrollTop = 0;
    box.onclick = function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-op');
      if (k === 'close') {
        box.style.display = 'none';
        document.body.classList.remove('op-open');
      } else if (k === 'print') window.print();
      else if (k === 'png') savePng(box.querySelector('.op-page'), (ch.name || '시트') + '_한장요약.png', ev.target);
    };
  }
