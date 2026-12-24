  /* ── 조각 09_fx_tab.js — 자동화 구문 탭 ── */
  /* ---------- 자동화 구문 탭 (2026-11-24) ----------
   * ch.fx = { 파워 id: 구문 글 }. 추천은 영어 원문을 읽어 보여 주기만 하고, 「추천 넣기」 를 눌러야 시트에 들어간다. 내보낼 때는 시트 구문만 나간다. */
  /* 12-21 망령 「구문 추천기 … 개선하고 추가」: 추천 줄 — 영어 원문은 D4EFx.suggest, 한글로 적은 글(홈브류 · 직접 만든 파워)은 D4EFxKo 가 읽는다 */
  function fxSuggest(sp, isAtk) {
    var en = D4EFx.suggest(sp, isAtk);
    if (en.length || !D4EFxKo.hasKo(sp)) return en;
    return D4EFxKo.power(sp, isAtk);
  }
  function fxPowers() {
    var out = [];
    ownedOf(res, 'Power')
      .filter(function (p) {
        return p.sp && p.sp['Power Usage'] && p.n !== 'Second Wind';
      })
      .forEach(function (p) {
        var av = augVersions(p);
        if (av.length)
          av.forEach(function (c) {
            out.push(c);
          });
        else out.push(p);
      });
    return out;
  }
  /* 12-23 망령 「구문 자동화 추천버튼 제대로 달고」: 자동화 탭의 구문 칸(파워 · 홈브류 파워 · 장비 파워 · 패시브)마다 「단추로 조합」(js/fx_build.js).
     펴 둔 칸(fxOpen)은 줄을 넣어 탭을 다시 그려도 펴진 채로 둔다 */
  var fxOpen = '';
  function fxOpener(id, kind) {
    if (!window.D4EFxBuild) return '';
    return fxOpen === id ? D4EFxBuild.html(id, kind) : D4EFxBuild.opener(id, kind);
  }
  /* 조합기 것이면 처리하고 true */
  function fxBuildEvent(ev, bx) {
    var t = ev.target;
    if (!window.D4EFxBuild) return false;
    if (ev.type === 'click' && t.hasAttribute && t.hasAttribute('data-fxb-open')) fxOpen = t.getAttribute('data-fxb-open');
    return D4EFxBuild.onEvent(ev, function (id) {
      return [].filter.call(bx.querySelectorAll('[data-fx]'), function (x) {
        return x.getAttribute('data-fx') === id;
      })[0];
    });
  }
  function fxTab() {
    var F = window.D4EFx,
      bx = document.createElement('div');
    bx.className = 'hbpick';
    if (!F) {
      bx.textContent = '구문 도구를 읽지 못했어요.';
      return bx;
    }
    cur.fx = cur.fx || {};
    var MK = markPlan(cur, res),
      list = fxPowers(),
      T = cur.tr || {},
      nSug = 0,
      nErr = 0,
      actx = { r: res, ch: cur },
      txt = function (p, k) {
        var t = T[p.id],
          f = (t && t.f) || {},
          sp = p.sp || {};
        return String(f[k] || (glossAuto ? gsub(sp[k] || '') : sp[k] || ''));
      };
    var SUG = {},
      cards = list
        .map(function (p0) {
          var p = eff(p0, cur),
            isAtk = !!attackInfo(p, actx),
            have = cur.fx[p.id] || '',
            mk = MK.fx(p0.n),
            sug = (SUG[p.id] = mk ? mk.split('\n') : fxSuggest(p0.sp || {}, isAtk)),
            pr = F.parse(have, isAtk),
            u = usageClass(p),
            same = have && sug.join('\n') === F.str(pr.ops, isAtk);
          if (sug.length && !have) nSug++;
          if (pr.errs.length) nErr++;
          var rows = [
            ['명중', 'Hit'],
            ['빗나감', 'Miss'],
            ['효과', 'Effect']
          ]
            .map(function (k) {
              var t = txt(p, k[1]);
              return t ? '<div class="fx-src"><b>' + k[0] + '</b> ' + esc(t) + '</div>' : '';
            })
            .join('');
          return (
            '<div class="fx-card' +
            (pr.errs.length ? ' bad' : have ? ' on' : '') +
            '"><div class="fx-h"><b>' +
            esc((T[p.id] && T[p.id].n) || p.n) +
            '</b> <span class="hint">' +
            (u === 'day' ? '일일' : u === 'enc' ? '조우' : '상시') +
            (isAtk ? ' · 공격' : '') +
            '</span></div>' +
            rows +
            '<textarea data-fx="' +
            esc(p.id) +
            '" rows="' +
            Math.max(2, have.split('\n').length) +
            '" placeholder="' +
            (isAtk ? '예) 상태 멍함 내성' : '예) 효과: 임시HP 건강') +
            '">' +
            esc(have) +
            '</textarea>' +
            fxOpener(p.id, 'pw') +
            (pr.errs.length
              ? '<div class="fx-err">' +
                pr.errs
                  .map(function (e) {
                    return e.line + '번째 줄: ' + esc(e.msg);
                  })
                  .join('<br>') +
                '</div>'
              : '') +
            (sug.length && !same
              ? '<div class="fx-sug">' +
                (mk ? '<span class="hint">표식 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>' : '<span class="hint">추천</span>') +
                ' <code>' +
                sug.map(esc).join('</code> <code>') +
                '</code> <button class="mini" data-fxuse="' +
                esc(p.id) +
                '">' +
                (mk ? '칸에 넣기' : '추천 넣기') +
                '</button></div>'
              : sug.length
                ? '<div class="fx-sug"><span class="hint">추천과 같아요</span></div>'
                : '') +
            '</div>'
          );
        })
        .join('');
    /* 장비 파워: 입고 있는 마법 물품 가운데 파워가 있는 것. 구문은 그 물품의 파워 단추에 실린다 */
    var items = (res.worn || []).filter(function (e) {
      return (
        e.t === 'Magic Item' &&
        Object.keys(e.sp || {}).some(function (k) {
          return /^(Power|Utility Power|Attack Power)/.test(k) && e.sp[k];
        })
      );
    });
    cards += items
      .map(function (e) {
        var sp = e.sp || {},
          have = cur.fx[e.id] || '',
          pk = Object.keys(sp).filter(function (k) {
            return /^(Power|Utility Power|Attack Power)/.test(k) && sp[k];
          }),
          mkw = D4EArma.auto(e, 'pw'),
          sug = (SUG[e.id] = mkw ? mkw.split('\n') : []),
          pr = F.parse(have, false);
        pk.forEach(function (k) {
          if (mkw) return;
          F.suggest({ Power: sp[k] }, false).forEach(function (l) {
            if (sug.indexOf(l) < 0) sug.push(l);
          });
        });
        var same = have && sug.join('\n') === F.str(pr.ops, false);
        if (sug.length && !have) nSug++;
        if (pr.errs.length) nErr++;
        return (
          '<div class="fx-card' +
          (pr.errs.length ? ' bad' : have ? ' on' : '') +
          '"><div class="fx-h"><b>' +
          esc((T[e.id] && T[e.id].n) || e.n) +
          '</b> <span class="hint">장비 파워</span></div>' +
          pk
            .map(function (k) {
              return '<div class="fx-src"><b>파워</b> ' + esc(txt(e, k)) + '</div>';
            })
            .join('') +
          (sp['Property'] ? '<div class="fx-src"><b>속성</b> ' + esc(txt(e, 'Property')) + '</div>' : '') +
          '<textarea data-fx="' +
          esc(e.id) +
          '" rows="' +
          Math.max(2, have.split('\n').length) +
          '" placeholder="예) 보정 피해+2 자신 조우">' +
          esc(have) +
          '</textarea>' +
          fxOpener(e.id, 'pw') +
          (pr.errs.length
            ? '<div class="fx-err">' +
              pr.errs
                .map(function (x) {
                  return x.line + '번째 줄: ' + esc(x.msg);
                })
                .join('<br>') +
              '</div>'
            : '') +
          (sug.length && !same
            ? '<div class="fx-sug">' +
              (mkw
                ? D4EArmaKind.term('<span class="hint">아르마 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>')
                : '<span class="hint">추천</span>') +
              ' <code>' +
              sug.map(esc).join('</code> <code>') +
              '</code> <button class="mini" data-fxuse="' +
              esc(e.id) +
              '">' +
              (mkw ? '칸에 넣기' : '추천 넣기') +
              '</button></div>'
            : sug.length
              ? '<div class="fx-sug"><span class="hint">추천과 같아요</span></div>'
              : '') +
          '</div>'
        );
      })
      .join('');
    /* 패시브(재주 · 특성 · 장비 속성 · 홈브류 · 직접 적은 것): 구문을 적으면 맵툴 행동판 패시브 탭의 그 줄에 「발동」 단추가 생긴다. 저장 칸 = 'p:' + 패시브 열쇠 */
    var pasCards = '';
    passiveGroups(cur, res).groups.forEach(function (g) {
      g.items.forEach(function (it) {
        var id = 'p:' + it.key,
          have = cur.fx[id] || '',
          el = it.el ? db.byId[it.el] : null,
          esp = (el && el.sp) || {},
          src =
            it.key.charAt(0) === 'i'
              ? [esp['Property'], esp['Critical'], esp['Special']].filter(Boolean).join(' ')
              : esp['Benefit'] || esp['Short Description'] || (el && el.body) || '',
          mkp = MK.pas(el && el.n) || (it.key.charAt(0) === 'i' ? D4EArma.auto(el, 'pas') : ''),
          sug = (SUG[id] = mkp ? mkp.split('\n') : src ? fxSuggest({ Effect: src }, false) : []),
          pr = F.parse(have, false),
          same = have && sug.join('\n') === F.str(pr.ops, false);
        if (sug.length && !have) nSug++;
        if (pr.errs.length) nErr++;
        pasCards +=
          '<div class="fx-card' +
          (pr.errs.length ? ' bad' : have ? ' on' : '') +
          '"><div class="fx-h"><b>' +
          esc(it.n) +
          '</b> <span class="hint">패시브 · ' +
          esc(g.n) +
          '</span></div><div class="fx-src">' +
          esc(it.text) +
          '</div>' +
          '<textarea data-fx="' +
          esc(id) +
          '" rows="' +
          Math.max(1, have.split('\n').length) +
          '" placeholder="발동 단추용: 보정 AC+1,반사+1 자신 · 늘 켜 두기: 상시: 보정 명중+1 전투우위">' +
          esc(have) +
          '</textarea>' +
          fxOpener(id, 'pas') +
          (pr.errs.length
            ? '<div class="fx-err">' +
              pr.errs
                .map(function (x) {
                  return x.line + '번째 줄: ' + esc(x.msg);
                })
                .join('<br>') +
              '</div>'
            : '') +
          (sug.length && !same
            ? '<div class="fx-sug">' +
              (mkp
                ? D4EArmaKind.term('<span class="hint">기본값(표식 · 아르마) · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>')
                : '<span class="hint">추천</span>') +
              ' <code>' +
              sug.map(esc).join('</code> <code>') +
              '</code> <button class="mini" data-fxuse="' +
              esc(id) +
              '">' +
              (mkp ? '칸에 넣기' : '추천 넣기') +
              '</button></div>'
            : '') +
          '</div>';
      });
    });
    if (pasCards)
      cards +=
        '<h4 style="margin:14px 0 4px">패시브 <span class="hint">그냥 적으면 행동판 패시브 탭에 「발동」 단추가 생기고, <code>상시:</code> 로 시작하면 늘 켜져 있다가 조건(근접 · 원거리 · 전투우위 · 대상혈흔 · 대상넘어짐 · 돌격 · 기회공격 · 행동점수 · 자신혈흔 · 지난라운드처치 · 맹세대상 · <code>걸림:상태 이름</code>, <code>+</code> 로 묶으면 모두 맞을 때)이 맞을 때 굴림에 더해져요. 홈브류에는 시트용 줄 <code>수치 AC+1,반사+1 방패</code> · <code>얻기 파워 id</code> · <code>무기 Mordenkrad 이름</code> 도 써요. <code>반죽음:</code> 은 조우에서 처음 반죽음이 될 때, <code>우선권:</code> 은 우선권을 굴릴 때 저절로 걸려요(예: <code>반죽음: 부여 생명선</code>). 시트 수치에 이미 든 보정은 적지 마세요</span></h4>' +
        pasCards;
    var allHave = cur.fx['*'] || '',
      allPr = F.parse(allHave, true),
      allCard =
        '<div class="fx-card' +
        (allPr.errs.length ? ' bad' : allHave ? ' on' : '') +
        '"><div class="fx-h"><b>모든 공격 파워</b> <span class="hint">공격할 때마다 같이 붙는 줄 · 예) 파이터의 표식 <code>효과: 상태 마크</code></span></div><textarea data-fx="*" rows="' +
        Math.max(1, allHave.split('\n').length) +
        '" placeholder="예) 효과: 상태 마크">' +
        esc(allHave) +
        '</textarea>' +
        fxOpener('*', 'pw') +
        (allPr.errs.length
          ? '<div class="fx-err">' +
            allPr.errs
              .map(function (e) {
                return e.line + '번째 줄: ' + esc(e.msg);
              })
              .join('<br>') +
            '</div>'
          : '') +
        (MK.all && !allHave
          ? '<div class="fx-sug">' +
            '<span class="hint">표식 기본값 · 비워 둬도 맵툴로 내보낼 때 저절로 들어가요</span>' +
            ' <code>' +
            esc(MK.all) +
            '</code></div>'
          : '') +
        (MK.st.length
          ? '<div class="fx-sug"><span class="hint">표식 기본 상태(개인 상태에 같은 이름을 만들면 그쪽을 써요)</span> ' +
            MK.st
              .map(function (x) {
                return '<code>' + esc(x.n) + (x.x ? ' +' + esc(x.x) : '') + '</code>';
              })
              .join(' ') +
            '</div>'
          : '') +
        '</div>';
    cards = allCard + cards;
    bx.innerHTML =
      '<p class="hint">파워마다 한 줄에 효과 하나씩 적으면 맵툴 토큰에 실려 자동으로 걸려요. <code>상태 멍함 내성</code> · <code>지속피해 5 화염</code> · <code>빗나감: 반감</code> · <code>효과: 임시HP 건강</code> · <code>밀기 2</code> · <code>넘어뜨리기</code> · <code>회복 서지</code>(원기 1 소모) · <code>회복 서지값</code>(원기 소모 없이 서지 값만) · <code>기타 저항 5 자신</code>(걸어 두는 글 효과) · <code>내성굴림 +5</code>(성공하면 내성으로 끝나는 효과 하나가 풀림) · <code>아군사용 간략 5칸</code>(나 · 아군을 골라 씀) · <code>보정 명중+2,피해+4 자신 조우</code>(굴림에 실제로 더해짐 · AC 인내 반사 의지 모든방어 · 내명중 내피해 = 이 대상에게 내가 칠 때) · <code>메모 글</code>. 지속: 내성 · 내다음턴끝(기본) · 내다음턴시작 · 대상다음턴끝 · 조우. 조건이 붙은 효과는 적지 말고 손으로 처리해 주세요. 이름 붙은 상태는 <code>부여 생명선 자신</code> · <code>부여 싸움꾼 자세 칸:자세 자신 조우</code>(같은 칸은 새것이 옛것을 밀어내요). 상시 보정의 조건: 근접 · 원거리 · 전투우위 · 대상혈흔 · 대상넘어짐 · 돌격 · 기회공격 · 행동점수(뒤 셋은 맵툴 대상 창에서 체크).</p>' +
      '<div class="pas-bar"><button class="mini" data-fxall="1">빈 칸을 추천으로 채우기 (' +
      nSug +
      ')</button><span class="hint">적은 칸 ' +
      Object.keys(cur.fx).filter(function (k) {
        return k !== '*';
      }).length +
      ' · 파워 ' +
      list.length +
      (nErr ? ' · 오류 ' + nErr : '') +
      '</span></div>' +
      (cards || '<p class="hint">파워가 아직 없어요.</p>');
    if (window.D4EFxBuild) D4EFxBuild.init(bx);
    var setFx = function (id, v) {
      v = String(v || '')
        .replace(/\r/g, '')
        .replace(/\n{2,}/g, '\n')
        .trim();
      if (v) cur.fx[id] = v;
      else delete cur.fx[id];
    };
    bx.oninput = function (ev) {
      fxBuildEvent(ev, bx);
    };
    bx.onchange = function (ev) {
      var t = ev.target;
      if (fxBuildEvent(ev, bx)) return;
      if (!t.hasAttribute || !t.hasAttribute('data-fx')) return;
      setFx(t.getAttribute('data-fx'), t.value);
      saveChars();
      rebuild();
    };
    bx.onclick = function (ev) {
      if (fxBuildEvent(ev, bx)) return;
      var u = ev.target.closest('[data-fxuse]'),
        al = ev.target.closest('[data-fxall]');
      if (!u && !al) return;
      Object.keys(SUG).forEach(function (id) {
        if (u ? id !== u.getAttribute('data-fxuse') : !!cur.fx[id] || id.indexOf('p:') === 0) return;
        /* 한꺼번에 채우기는 패시브를 건너뛴다(조건 글이 많아서) */ if (SUG[id].length) setFx(id, SUG[id].join('\n'));
      });
      saveChars();
      rebuild();
    };
    return bx;
  }
  /* 패시브 순서 옮기기. kind = 'g' 묶음 | 'i' 효과. to = {g:묶음, i:효과키, after:bool} 로 놓거나 step(±1) 으로 한 칸 */
  function pasMove(kind, id, to, step) {
    if (!cur || !res) return;
    var pg = (cur.pg = cur.pg || {}),
      P = passiveGroups(cur, res),
      gids = P.groups.map(function (g) {
        return g.id;
      });
    if (kind === 'g') {
      var shown = P.groups
          .filter(function (g) {
            return g.items.length || g.custom;
          })
          .map(function (g) {
            return g.id;
          }),
        from = gids.indexOf(id);
      if (from < 0) return;
      var tgt;
      if (to) {
        if (!to.g || to.g === id) return;
        tgt = to.g;
        gids.splice(from, 1);
        gids.splice(gids.indexOf(tgt) + (to.after ? 1 : 0), 0, id);
      } else {
        var si = shown.indexOf(id),
          ti = si + step;
        if (si < 0 || ti < 0 || ti >= shown.length) return;
        tgt = shown[ti];
        gids.splice(from, 1);
        gids.splice(gids.indexOf(tgt) + (step > 0 ? 1 : 0), 0, id);
      }
      pg.go = gids;
    } else {
      var srcG = null;
      P.groups.forEach(function (g) {
        if (
          g.items.some(function (it) {
            return it.key === id;
          })
        )
          srcG = g;
      });
      if (!srcG) return;
      var dstG = srcG,
        ref = null,
        after = false;
      if (to) {
        dstG = P.groups.filter(function (g) {
          return g.id === to.g;
        })[0];
        if (!dstG) return;
        ref = to.i && to.i !== id ? to.i : null;
        after = !!to.after;
        if (to.i === id) return;
      } else {
        var k = srcG.items.map(function (it) {
            return it.key;
          }),
          ci = k.indexOf(id),
          ni = ci + step;
        if (ni < 0 || ni >= k.length) return;
        ref = k[ni];
        after = step > 0;
      }
      var flat = [];
      P.groups.forEach(function (g) {
        var keys = g.items
          .map(function (it) {
            return it.key;
          })
          .filter(function (x) {
            return x !== id;
          });
        if (g === dstG) {
          var at2 = ref ? keys.indexOf(ref) : -1;
          if (at2 < 0) keys.push(id);
          else keys.splice(at2 + (after ? 1 : 0), 0, id);
        }
        flat = flat.concat(keys);
      });
      pg.io = flat;
      if (dstG !== srcG) {
        if (id.indexOf('u:') === 0)
          (pg.cu || []).forEach(function (c) {
            if ('u:' + c.id === id) c.g = dstG.id;
          });
        else (pg.at = pg.at || {})[id] = dstG.id;
      }
    }
    saveChars();
    rebuild();
  }
  function wireSheet(box, r) {
    var pasDrag = null,
      pasClear = function () {
        box.querySelectorAll('.pas-over,.pas-over-b').forEach(function (x) {
          x.classList.remove('pas-over', 'pas-over-b');
        });
      };
    var pasTarget = function (ev) {
      if (!pasDrag) return null;
      var it = ev.target.closest('[data-pasit]'),
        gp = ev.target.closest('[data-pasg]');
      if (!gp) return null;
      var el = pasDrag.kind === 'i' && it ? it : gp,
        rc = el.getBoundingClientRect();
      return {
        el: el,
        g: gp.getAttribute('data-pasg'),
        i: pasDrag.kind === 'i' && it ? it.getAttribute('data-pasit') : null,
        after: ev.clientY > rc.top + rc.height / 2
      };
    };
    box.ondragstart = function (ev) {
      var h = ev.target.closest && ev.target.closest('[data-pasdrag]');
      if (!h) return;
      var v = h.getAttribute('data-pasdrag');
      pasDrag = { kind: v.slice(0, 1), id: v.slice(2) };
      try {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', v);
        var holder = h.closest(pasDrag.kind === 'g' ? '[data-pasg]' : '[data-pasit]');
        if (holder && ev.dataTransfer.setDragImage) ev.dataTransfer.setDragImage(holder, 12, 12);
      } catch (e) {}
    };
    box.ondragover = function (ev) {
      var t = pasTarget(ev);
      if (!t) return;
      ev.preventDefault();
      pasClear();
      t.el.classList.add(t.after ? 'pas-over-b' : 'pas-over');
    };
    box.ondragend = function () {
      pasDrag = null;
      pasClear();
    };
    box.ondrop = function (ev) {
      var t = pasTarget(ev);
      if (!t) return;
      ev.preventDefault();
      var d = pasDrag;
      pasDrag = null;
      pasClear();
      pasMove(d.kind, d.id, { g: t.g, i: t.i, after: d.kind === 'g' || t.i ? t.after : true });
    };
    box.onchange = function (ev) {
      var t = ev.target;
      if (!t.getAttribute || box.id !== 'sheet') return;
      if (pasFxBuild(ev, box)) return;
      if (t.hasAttribute('data-pwhide')) {
        var hid = t.getAttribute('data-pwhide'),
          hl = (cur.hidePw || []).filter(function (x) {
            return x !== hid;
          });
        if (t.checked) hl.push(hid);
        cur.hidePw = hl;
        saveChars();
        rebuild();
        return;
      }
      var pg = (cur.pg = cur.pg || {}),
        hit = true;
      if (t.hasAttribute('data-pasat')) {
        var k = t.getAttribute('data-pasat'),
          v = t.value;
        if (k.indexOf('u:') === 0) {
          (pg.cu || []).forEach(function (c) {
            if ('u:' + c.id === k) {
              if (v === '_hide') c.del = 1;
              else c.g = v;
            }
          });
          pg.cu = (pg.cu || []).filter(function (c) {
            return !c.del;
          });
        } else if (v === '_hide') (pg.hide = pg.hide || {})[k] = 1;
        else (pg.at = pg.at || {})[k] = v;
      } else if (t.hasAttribute('data-pastx')) {
        var k2 = t.getAttribute('data-pastx');
        if (k2.indexOf('u:') === 0)
          (pg.cu || []).forEach(function (c) {
            if ('u:' + c.id === k2) c.text = t.value;
          });
        else (pg.tx = pg.tx || {})[k2] = t.value;
      } else if (t.hasAttribute('data-pastpl')) {
        if (!t.value) return;
        var tk2 = 'p:' + t.getAttribute('data-pastpl'),
          tv = (cur.fx = cur.fx || {})[tk2] || '';
        cur.fx[tk2] = (tv ? tv + '\n' : '') + t.value;
      } else if (t.hasAttribute('data-pasfx')) {
        var fk = 'p:' + t.getAttribute('data-pasfx'),
          fv = String(t.value || '')
            .replace(/\r/g, '')
            .replace(/\n{2,}/g, '\n')
            .trim();
        cur.fx = cur.fx || {};
        if (fv) cur.fx[fk] = fv;
        else delete cur.fx[fk];
      } else if (t.hasAttribute('data-pascn'))
        (pg.cu || []).forEach(function (c) {
          if (c.id === t.getAttribute('data-pascn')) c.n = t.value.trim() || '효과';
        });
      else if (t.hasAttribute('data-bio')) {
        (cur.bio = cur.bio || {})[t.getAttribute('data-bio')] = t.value.trim();
        saveChars();
        return;
      } else if (t.hasAttribute('data-pasname')) {
        var gid = t.getAttribute('data-pasname'),
          cg = (pg.groups || []).filter(function (x) {
            return x.id === gid;
          })[0];
        if (cg) cg.n = t.value.trim() || cg.n;
        else (pg.nm = pg.nm || {})[gid] = t.value.trim();
      } else hit = false;
      if (hit) {
        saveChars();
        rebuild();
      }
    };
    box.onclick = function (ev) {
      if (pasFxBuild(ev, box)) return;
      if (ev.target.closest('[data-whyx]')) {
        box.querySelector('#why').hidden = true;
        return;
      }
      if (ev.target.closest('[data-pcall]')) {
        ev.preventDefault();
        var all = box.querySelectorAll('details.pc'),
          any = false;
        all.forEach(function (d) {
          if (!d.open) any = true;
        });
        all.forEach(function (d) {
          d.open = any;
        });
        return;
      }
      if (ev.target.closest('[data-pwcfg]')) {
        ev.preventDefault();
        pwCfgOpen = !pwCfgOpen;
        rebuild();
        return;
      }
      if (ev.target.closest('[data-tokdel]')) {
        ev.stopPropagation();
        if (cur.tok) {
          delete cur.tok;
          rebuild();
        }
        return;
      }
      if (ev.target.closest('[data-tok]')) {
        ev.stopPropagation();
        picMenu('tok', ev.target.closest('[data-tok]'));
        return;
      }
      if (ev.target.closest('[data-portdel]')) {
        if (cur.port) {
          delete cur.port;
          rebuild();
        }
        return;
      }
      if (ev.target.closest('[data-port]')) {
        picMenu('port', ev.target.closest('[data-port]'));
        return;
      }
      var mvb = ev.target.closest('[data-pasmv]');
      if (mvb) {
        var mp = mvb.getAttribute('data-pasmv'),
          mi = mp.lastIndexOf(':');
        pasMove(mp.slice(0, 1), mp.slice(2, mi), null, +mp.slice(mi + 1));
        return;
      }
      var pb = ev.target.closest(
        '[data-pasedit],[data-pasgadd],[data-pasgdel],[data-pasadd],[data-pascdel],[data-pasreset],[data-passhow],[data-passolo],[data-passolog],[data-pasfxadd],[data-fxtab]'
      );
      if (pb) {
        var pg = (cur.pg = cur.pg || {}),
          A = function (k) {
            return pb.getAttribute('data-' + k);
          };
        if (pb.hasAttribute('data-pasedit')) pasEdit = !pasEdit;
        else if (pb.hasAttribute('data-pasgadd')) {
          var gn = prompt('새 묶음 이름');
          if (!gn || !gn.trim()) return;
          (pg.groups = pg.groups || []).push({ id: 'g' + Date.now().toString(36), n: gn.trim() });
        } else if (pb.hasAttribute('data-pasgdel')) {
          var gid = A('pasgdel');
          pg.groups = (pg.groups || []).filter(function (x) {
            return x.id !== gid;
          });
          Object.keys(pg.at || {}).forEach(function (k) {
            if (pg.at[k] === gid) delete pg.at[k];
          });
          pg.cu = (pg.cu || []).filter(function (c) {
            return c.g !== gid;
          });
        } else if (pb.hasAttribute('data-pasadd'))
          (pg.cu = pg.cu || []).push({ id: 'u' + Date.now().toString(36), g: A('pasadd'), n: '새 효과', text: '' });
        else if (pb.hasAttribute('data-pascdel'))
          pg.cu = (pg.cu || []).filter(function (c) {
            return c.id !== A('pascdel');
          });
        else if (pb.hasAttribute('data-pasreset')) delete (pg.tx || {})[A('pasreset')];
        else if (pb.hasAttribute('data-passhow')) delete (pg.hide || {})[A('passhow')];
        else if (pb.hasAttribute('data-pasfxadd')) {
          var ak = 'p:' + A('pasfxadd'),
            av = (cur.fx = cur.fx || {})[ak] || '';
          cur.fx[ak] = (av ? av + '\n' : '') + A('line');
        } else if (pb.hasAttribute('data-fxtab')) {
          var ftb = document.querySelector('[data-btab="자동화"]');
          if (ftb) {
            ftb.click();
            ftb.scrollIntoView({ block: 'start', behavior: 'smooth' });
          } else toast('「고르기」 의 「자동화」 탭에 모든 구문 설명이 있어요');
          return;
        } else if (pb.hasAttribute('data-passolog')) {
          var sg = A('passolog'),
            sgo = (pg.soloG = pg.soloG || {});
          if (sgo[sg]) delete sgo[sg];
          else sgo[sg] = 1;
        } else if (pb.hasAttribute('data-passolo')) {
          var sk = A('passolo'),
            so = (pg.solo = pg.solo || {});
          if (so[sk]) delete so[sk];
          else so[sk] = 1;
        }
        saveChars();
        rebuild();
        return;
      }
      var fs = ev.target.closest('[data-fsel]'),
        fd = ev.target.closest('[data-fdel]');
      if (fd) {
        var fk = fd.getAttribute('data-fdel'),
          fi = fd.getAttribute('data-fid');
        cur.choices[fk] = (cur.choices[fk] || []).filter(function (x) {
          return x !== fi;
        });
        saveChars();
        rebuild();
        return;
      }
      if (fs) {
        var sx = (res.selects || []).filter(function (x) {
          return x.key === fs.getAttribute('data-fsel');
        })[0];
        if (sx) openPicker(sx);
        return;
      }
      var sl = ev.target.closest('[data-arma-slot]');
      if (sl) {
        armaDo({ k: 'slots', d: +sl.getAttribute('data-arma-slot') });
        return;
      }
      var ga = ev.target.closest('[data-gadd]'),
        gk = ev.target.closest('[data-gkey]'),
        gs = ev.target.closest('[data-gslot]');
      if (ga) {
        gearPick(ga.getAttribute('data-gadd'));
        return;
      }
      if (gs && !ev.target.closest('.gt-n,.gt-base')) {
        gearPick(GROW[gs.getAttribute('data-gslot')]);
        return;
      }
      if (gk && !gs && !ev.target.closest('.gt-n,.gt-base')) {
        var kk = gk.getAttribute('data-gkey');
        if (kk === 'other') {
          var oe = gk.querySelector('[data-el]'),
            oid = oe && oe.getAttribute('data-el');
          if (oid && confirm('이 물품을 뺄까요?')) {
            cur.eq.other = (cur.eq.other || []).filter(function (x) {
              return x !== oid;
            });
            syncEquip();
            rebuild();
          }
        } else gearPick(kk);
        return;
      }
      var w = ev.target.closest('[data-why]'),
        e = ev.target.closest('[data-el]');
      if (e) {
        if (ev.target.closest('summary')) ev.preventDefault();
        openDetail(db.byId[e.getAttribute('data-el')]);
        return;
      }
      if (!w) return;
      var k = w.getAttribute('data-why'),
        rows = r.breakdown[k] || [],
        why = box.querySelector('#why');
      if (!why.hidden && why.getAttribute('data-k') === k) {
        why.hidden = true;
        return;
      }
      why.hidden = false;
      why.setAttribute('data-k', k);
      why.innerHTML =
        '<button class="mini ghost wx" data-whyx="1">닫기</button><b>' +
        esc(k) +
        ' = ' +
        (r.stats[k] || 0) +
        '</b><br>' +
        rows
          .map(function (x) {
            var se = db.byId[x.src],
              src = !se ? x.src : se.t === 'Level' ? se.n + '레벨 기본 규칙' : se.n + ' (' + typeKo(se.t) + ')';
            return (
              '<span class="' +
              (x.off ? 'off' : '') +
              '">' +
              (x.v >= 0 ? '+' : '') +
              x.v +
              ' ' +
              esc(src) +
              (x.type ? ' [' + esc(x.type) + ']' : '') +
              (x.cond ? ' — ' + esc(x.cond) : '') +
              '</span>'
            );
          })
          .join('<br>') +
        '<br><span class="hint">줄 그어진 것은 겹치지 않아 빠졌거나 조건부 보너스예요.</span>';
    };
  }

