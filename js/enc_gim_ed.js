/* 조우 기믹 편집 창 (12-23 망령 「이 기믹은 자동화 추천, 버튼 조합, 그 외에 ui 다듬고 해서 훨씬 쓰기 편하게」)
 * 조우 메모의 [기믹 …] 덩이(js/enc_memo.js 가 읽고 쓰는 꼴)를 손으로 안 적어도 되게 단추와 칸으로 만든다. 글은 여전히 조우의 note 하나뿐이다.
 *   판정    기능 단추 + DC. 「쉬움 · 보통 · 어려움」 은 기준 레벨의 기능 DC 표에서
 *   발동    아르마 파워의 공격 칸(D4EArmaAtk)을 그대로 — 고정 명중만. 명중 · 피해 추천은 기준 레벨에서
 *   자동화  구문 칸 + 글에서 읽은 추천(D4EFxKo) + 「단추로 조합」(D4EFxBuild) — 아르마 고치기 창과 같은 한 벌
 * open(t, enc, done)  조우 화면의 클릭을 넘기면 「+ 기믹」 · 카드의 「고치기」 일 때 창을 열고 true. 저장 · 지우기를 하면 done(새 메모 글) */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  /* 레벨별 기능 DC [쉬움, 보통, 어려움] — 룰 컴펜디엄 「레벨별 난이도」 표(1 ~ 30레벨) */
  var DC = [
      [8, 12, 19],
      [9, 13, 20],
      [9, 13, 21],
      [10, 14, 21],
      [10, 15, 22],
      [11, 15, 23],
      [11, 16, 23],
      [12, 16, 24],
      [12, 17, 25],
      [13, 18, 26],
      [13, 19, 27],
      [14, 20, 28],
      [14, 20, 29],
      [15, 21, 29],
      [15, 22, 30],
      [16, 22, 31],
      [16, 23, 31],
      [17, 23, 32],
      [17, 24, 33],
      [18, 25, 34],
      [19, 26, 35],
      [20, 27, 36],
      [20, 27, 37],
      [21, 28, 37],
      [21, 29, 38],
      [22, 29, 39],
      [22, 30, 39],
      [23, 30, 40],
      [23, 31, 41],
      [24, 32, 42]
    ],
    DC_NAMES = ['쉬움', '보통', '어려움'],
    /* 피해 추천: [글, 평균에 곱할 값]. 평균은 레벨 + 8(MM3 뒤의 몬스터 한 대 피해) */
    DMG = [
      ['약하게', 0.75],
      ['보통', 1],
      ['강하게', 1.25]
    ];
  var st = null; /* 열린 창: {i 몇 번째 기믹(-1 새로), note, done} */

  function lvClamp(lv) {
    return Math.max(1, Math.min(30, Math.round(+lv) || 1));
  }
  /* 함정 · 위험 요소의 명중: 같은 레벨 몬스터처럼 AC 는 레벨 + 5, 그 밖의 방어는 레벨 + 3 */
  function hitOf(lv, vs) {
    return lv + (vs === 'AC' ? 5 : 3);
  }
  function dmgOf(lv, mul) {
    var avg = Math.round((lv + 8) * mul),
      n = lv <= 3 ? 1 : lv <= 10 ? 2 : lv <= 20 ? 3 : 4,
      flat = Math.round(avg - n * 4.5);
    return n + 'd8' + (flat > 0 ? '+' + flat : flat < 0 ? String(flat) : '');
  }
  /* 메모 글에 적힌 「+12 vs 반사 … 2d10+5 화염 피해」 → 공격 자료. 못 읽으면 null */
  function atkFromText(text) {
    var hit = /([+-]\s*\d+)\s*vs\.?\s*(AC|체질|인내|반사|의지)/i.exec(text),
      dmg = /(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)\s*(?:점의?\s*)?([가-힣]{2,3})?\s*피해/.exec(text),
      types = Object.keys(D4EFx.types).map(function (k) {
        return D4EFx.types[k];
      });
    var sure = !hit && /(?:확정|자동)(?:으로)?\s*명중/.test(text);
    if (!hit && !sure) return null;
    var ty = dmg && types.indexOf(dmg[2]) >= 0 ? ' ' + dmg[2] : '';
    return D4EArmaAtk.split(
      '공격: 고정 ' +
        (sure ? '확정 명중' : hit[1].replace(/\s/g, '') + ' vs ' + hit[2]) +
        (dmg ? ' · 피해 ' + dmg[1].replace(/\s/g, '') + ty : '') +
        (/빗나가(?:도|면)[^.]*절반/.test(text) ? ' · 빗나가면 절반' : '')
    ).atk;
  }

  function skillChips(ck) {
    var on = ck.map(function (c) {
      return c[0];
    });
    return D4EApp.mtSkillNames()
      .map(function (n) {
        return '<button type="button" class="gim-sk' + (on.indexOf(n) >= 0 ? ' on' : '') + '" data-gsk="' + esc(n) + '">' + esc(n) + '</button>';
      })
      .join('');
  }
  function checkRows(ck) {
    return ck
      .map(function (c) {
        return (
          '<label class="gim-ckrow" data-gck="' +
          esc(c[0]) +
          '"><b>' +
          esc(c[0]) +
          '</b> DC <input type="number" min="1" max="60" value="' +
          esc(c[1]) +
          '" aria-label="' +
          esc(c[0]) +
          ' DC"></label>'
        );
      })
      .join('');
  }
  function dcButtons(lv) {
    return DC[lv - 1]
      .map(function (dc, k) {
        return (
          '<button type="button" class="gim-rec" data-gdc="' +
          dc +
          '" title="고른 판정의 DC 를 모두 ' +
          dc +
          ' 로">' +
          DC_NAMES[k] +
          ' ' +
          dc +
          '</button>'
        );
      })
      .join('');
  }
  function atkButtons(lv) {
    return (
      '<button type="button" class="gim-rec" data-ghit title="AC 는 레벨 + 5, 그 밖의 방어는 레벨 + 3">명중 추천</button>' +
      DMG.map(function (d) {
        var dice = dmgOf(lv, d[1]);
        return (
          '<button type="button" class="gim-rec" data-gdmg="' +
          dice +
          '" title="평균 ' +
          Math.round((lv + 8) * d[1]) +
          ' 피해">피해 ' +
          d[0] +
          ' ' +
          dice +
          '</button>'
        );
      }).join('') +
      '<button type="button" class="gim-rec" data-gatk-read title="위 글에 적힌 「+12 vs 반사 · 2d10+5 화염 피해」 를 읽어 채워요" hidden>글에서 읽기</button>'
    );
  }
  function formHtml(g, isNew, lv) {
    return (
      '<div class="gim-ed"><div class="gim-bar"><b>' +
      (isNew ? '새 기믹' : '기믹 고치기') +
      '</b><span class="sp"></span>' +
      (isNew ? '' : '<button type="button" class="mini ghost danger" data-gact="del">지우기</button>') +
      '<button type="button" class="mini ghost" data-gact="cancel">취소</button><button type="button" class="mini" data-gact="save">저장</button></div>' +
      '<div class="gim-row"><label class="gim-name">이름 <input type="text" data-g="t" value="' +
      esc(g.t === '기믹' && isNew ? '' : g.t) +
      '" placeholder="무너지는 다리" maxlength="30"></label>' +
      '<span class="gim-seg" role="group" aria-label="누가 보나"><label title="맵툴에서 GM 만 보는 단추. 세션 중에 「공개로 바꾸기」 로 PL 에게 넘길 수 있어요"><input type="radio" name="gimPub" value=""' +
      (g.pub ? '' : ' checked') +
      '>GM만</label><label title="처음부터 PL 도 누르는 단추"><input type="radio" name="gimPub" value="1"' +
      (g.pub ? ' checked' : '') +
      '>공개</label></span>' +
      '<label class="gim-lv" title="DC · 명중 · 피해 추천의 기준 레벨(일행 레벨에서 시작해요)">기준 레벨 <input type="number" data-g="lv" min="1" max="30" value="' +
      lv +
      '"></label></div>' +
      '<label class="gim-f">효과 글 <textarea data-g="s" rows="3" placeholder="매 라운드 끝에 다리 한 칸이 무너진다.&#10;그 위에 있으면 추락: 2d10 피해">' +
      esc(g.s) +
      '</textarea></label>' +
      '<fieldset class="gim-sec"><legend>판정 <small>카드에 「굴리기」 가 붙어요</small></legend><div class="gim-sks">' +
      skillChips(g.ck) +
      '</div><div class="gim-cks">' +
      checkRows(g.ck) +
      '</div><div class="gim-recs" data-gdcs>' +
      dcButtons(lv) +
      '</div></fieldset>' +
      '<fieldset class="gim-sec"><legend>발동 <small>GM 이 카드의 「발동」 을 누르면 대상을 골라 명중 · 피해를 굴려요</small></legend>' +
      D4EArmaAtk.rowHtml(g.atk, true) +
      '<div class="gim-recs" data-gatks>' +
      atkButtons(lv) +
      '</div></fieldset>' +
      '<fieldset class="gim-sec"><legend>자동화 구문 <small>발동할 때 같이 걸리는 상태 · 지속 피해 · 강제 이동</small></legend><div class="ar-sug" data-gsug hidden></div>' +
      '<textarea id="gimFx" data-g="fx" rows="2" placeholder="명중: 상태 넘어짐 대상&#10;명중: 지속피해 5 화염 대상 내성">' +
      esc(g.fx.join('\n')) +
      '</textarea><small class="gim-err" data-gerr></small>' +
      D4EFxBuild.html('gimFx', 'pw') +
      '</fieldset><details class="gim-raw"><summary>메모에 적히는 글</summary><pre data-gout></pre></details></div>'
    );
  }

  function q(box, sel) {
    return box.querySelector(sel);
  }
  function read(box) {
    return {
      t:
        q(box, '[data-g="t"]')
          .value.replace(/[[\]\n]/g, ' ')
          .trim() || '기믹',
      s: q(box, '[data-g="s"]').value.trim(),
      pub: !!q(box, '[name="gimPub"]:checked').value,
      ck: [].map.call(box.querySelectorAll('.gim-ckrow'), function (r) {
        return [r.getAttribute('data-gck'), Math.max(1, parseInt(q(r, 'input').value, 10) || 10)];
      }),
      atk: D4EArmaAtk.rowRead(q(box, '.ar-atk')),
      fx: q(box, '[data-g="fx"]')
        .value.split('\n')
        .map(function (l) {
          return l.trim();
        })
        .filter(Boolean)
    };
  }
  function lvOf(box) {
    return lvClamp(q(box, '[data-g="lv"]').value);
  }
  /* 글에서 읽은 구문 가운데 칸에 아직 없는 줄 */
  function fxSuggestions(g) {
    return D4EFxKo.lines(g.s, { loose: true, name: g.t }).filter(function (l) {
      return g.fx.indexOf(l) < 0;
    });
  }
  /* 칸이 바뀔 때마다: 추천 · 구문 오류 · 적히는 글을 다시 보여 준다 */
  function refresh(box) {
    var g = read(box),
      sug = fxSuggestions(g),
      errs = D4EFx.parse(g.fx.join('\n'), !!g.atk).errs,
      sugBox = q(box, '[data-gsug]');
    sugBox.hidden = !sug.length;
    sugBox.innerHTML =
      '<b>글에서 읽은 추천</b>' +
      sug
        .map(function (l) {
          return '<code>' + esc(l) + '</code>';
        })
        .join('') +
      '<button type="button" class="ar-add" data-gsug-add>추천 넣기</button>';
    q(box, '[data-gerr]').textContent = errs
      .map(function (e) {
        return (e.raw || '') + ' ← ' + (e.msg || e.err);
      })
      .join(' / ');
    q(box, '[data-gatk-read]').hidden = !!g.atk || !atkFromText(g.s);
    q(box, '[data-gout]').textContent = D4EEncMemo.setGimmick('', 0, g);
    q(box, '[data-gact="save"]').disabled = !!errs.length;
  }

  /* ---------- 단추 ---------- */
  function toggleSkill(box, name) {
    var g = read(box),
      has = g.ck.filter(function (c) {
        return c[0] === name;
      }).length,
      last = g.ck[g.ck.length - 1],
      ck = has
        ? g.ck.filter(function (c) {
            return c[0] !== name;
          })
        : g.ck.concat([[name, last ? last[1] : DC[lvOf(box) - 1][1]]]);
    q(box, '.gim-sks').innerHTML = skillChips(ck);
    q(box, '.gim-cks').innerHTML = checkRows(ck);
  }
  function setAllDc(box, dc) {
    [].forEach.call(box.querySelectorAll('.gim-ckrow input'), function (i) {
      i.value = dc;
    });
  }
  /* 공격 칸을 a 로 다시 그린다 */
  function setAtk(box, a) {
    q(box, '.ar-atk').outerHTML = D4EArmaAtk.rowHtml(a, true);
  }
  function atkOrBlank(box) {
    return D4EArmaAtk.rowRead(q(box, '.ar-atk')) || { mode: 'fix', hit: 0, vs: 'Reflex', rng: '', tgt: '', dmg: '', half: false };
  }
  var CLICK = {
    'data-gsk': function (box, v) {
      toggleSkill(box, v);
    },
    'data-gdc': function (box, v) {
      setAllDc(box, v);
    },
    'data-ghit': function (box) {
      var a = atkOrBlank(box);
      /* 「명중 추천」 을 누른 것은 굴리겠다는 뜻 — 확정이었으면 반사로 돌린다 */
      if (D4EArmaAtk.isSure(a)) a.vs = 'Reflex';
      a.hit = hitOf(lvOf(box), a.vs);
      setAtk(box, a);
    },
    'data-gdmg': function (box, v) {
      var a = atkOrBlank(box),
        ty = (/\s+[가-힣].*$/.exec(a.dmg || '') || [''])[0];
      if (!a.hit && !D4EArmaAtk.isSure(a)) a.hit = hitOf(lvOf(box), a.vs);
      a.dmg = v + ty;
      setAtk(box, a);
    },
    'data-gatk-read': function (box) {
      setAtk(box, atkFromText(read(box).s));
    },
    'data-gsug-add': function (box) {
      var g = read(box);
      q(box, '[data-g="fx"]').value = g.fx.concat(fxSuggestions(g)).join('\n');
    }
  };
  function onClick(box, t) {
    var act = t.getAttribute('data-gact');
    if (act === 'cancel') return close();
    if (act === 'save') return finish(D4EEncMemo.setGimmick(st.note, st.i < 0 ? Infinity : st.i, read(box)));
    if (act === 'del') return window.confirm('이 기믹을 지울까요?') ? finish(D4EEncMemo.setGimmick(st.note, st.i, null)) : null;
    Object.keys(CLICK).some(function (k) {
      if (!t.hasAttribute(k)) return false;
      CLICK[k](box, t.getAttribute(k));
      return true;
    });
    refresh(box);
  }
  function onEvent(ev) {
    var box = ev.currentTarget.querySelector('.gim-ed'),
      t = ev.target,
      fxb = D4EFxBuild.onEvent(ev, function () {
        return q(box, '#gimFx');
      });
    if (ev.type === 'click' && t === ev.currentTarget) return close();
    if (ev.type === 'click' && !fxb && t.closest('button')) return onClick(box, t.closest('button'));
    if (ev.type === 'change') D4EArmaAtk.modeShow(t);
    if (ev.type === 'change' && t.matches('[data-g="lv"]')) {
      q(box, '[data-gdcs]').innerHTML = dcButtons(lvOf(box));
      q(box, '[data-gatks]').innerHTML = atkButtons(lvOf(box));
    }
    if (ev.type !== 'click' || fxb) refresh(box);
  }

  function close() {
    var md = document.getElementById('gimModal');
    if (md) md.remove();
    document.body.classList.remove('noscroll');
    st = null;
  }
  function finish(note) {
    var done = st.done;
    close();
    done(note);
  }
  function show(g, isNew, lv) {
    var md = document.createElement('div');
    md.id = 'gimModal';
    md.className = 'encmodal';
    md.innerHTML = '<div class="encmodal-box gim-box">' + formHtml(g, isNew, lv) + '</div>';
    document.body.appendChild(md);
    document.body.classList.add('noscroll');
    ['click', 'change', 'input'].forEach(function (type) {
      md.addEventListener(type, onEvent);
    });
    D4EFxBuild.init(md);
    refresh(md.querySelector('.gim-ed'));
    md.querySelector('[data-g="t"]').focus();
  }
  function open(t, enc, done) {
    var btn = t.closest('[data-gim]');
    if (!btn) return false;
    var i = +btn.getAttribute('data-gim'),
      g = D4EEncMemo.gimmicks(enc.note)[i];
    st = { i: g ? i : -1, note: enc.note || '', done: done };
    show(g || { t: '', s: '', ck: [], atk: null, fx: [], pub: false }, !g, lvClamp(enc.plv));
    return true;
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && st) close();
  });

  window.D4EEncGimEd = { open: open };
})();
