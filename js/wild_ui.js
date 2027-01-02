/* 몬스터 고치기의 「사냥」 칸 화면 (12-29 망령 「저대로 어디 부위인지 뭐가 뭔지 감이 오겠어 … 몬스터 그림 세워놓고 부위를 파생시키거나 저기에 몬스터 데이터 파워 같은걸 연관하거나」)
 * 가운데 몬스터 그림에 부위 핀을 꽂고, 핀마다 옆으로 선을 뽑아 쪽지를 단다. 쪽지나 핀을 누르면 아래에서 그 부위만 고친다. 반응 카드는 카드 모양 그대로 늘어놓고, 분노는 불꽃 수로 고른다.
 * 자료와 단추의 뜻은 js/wild.js(D4EWild.act), 아이콘은 js/wild_icon.js.
 *   section(m)            칸 전체
 *   redraw(box, m)        그 칸만 통째로 다시(단추를 누른 뒤)
 *   repaint(box, m)       글을 치는 동안 — 고치는 칸은 두고 그림 쪽지 · 카드만 다시
 *   bind(root, act, attach)  그림 누르기 · 핀 끌기 · 구문 칸 · 파워 붙이기. act(what) · attach(자리, 새 파워 종류) 는 mon.js 가 준다 */
(function () {
  'use strict';
  var esc = D4EUtil.esc,
    W = D4EWild,
    icon = D4EWildIcon.icon,
    zone = D4EWildIcon.zone;
  /* 지금 고치는 부위 · 카드. 다른 몬스터를 열면 처음으로 */
  var pick = { m: null, part: 0, card: 0 };
  var drag = null;
  /* 그림이 없을 때 세워 둘 짐승 윤곽(왼쪽이 머리) */
  var BEAST =
    '<svg class="wild-pic none" viewBox="0 0 320 230" aria-hidden="true"><path fill="currentColor" d="M6 74C8 64 18 58 32 56L52 44L46 26L66 42L84 34L78 48C92 54 100 64 108 78L120 66L122 84L138 66L144 82L160 64L168 80L184 66L190 84L206 74L208 90C230 96 252 96 272 84C292 72 304 54 312 32C322 74 306 112 262 124C250 128 240 130 234 136C240 148 252 158 256 172L250 206H262L266 214H226L230 178L206 152C184 162 156 164 132 158L126 178L130 206H142L146 214H106L108 180L94 146C84 132 78 114 74 98L52 100L30 96L38 90L12 88C8 84 6 80 6 74Z"/><circle cx="56" cy="62" r="4" fill="#fff"/></svg>';

  function button(act, cls, html, title, on) {
    return (
      '<button type="button" class="' +
      cls +
      (on ? ' on' : '') +
      '" data-mact="wild-' +
      act +
      '"' +
      (title ? ' title="' + esc(title) + '"' : '') +
      '>' +
      html +
      '</button>'
    );
  }
  function field(label, html, cls) {
    return '<label class="wild-f ' + (cls || '') + '"><small>' + label + '</small>' + html + '</label>';
  }
  function input(key, value, placeholder) {
    return '<input type="text" data-mf="w.' + key + '" value="' + esc(value == null ? '' : value) + '" placeholder="' + esc(placeholder || '') + '">';
  }
  function block(title, hint, html, cls) {
    return '<div class="wild-b ' + (cls || '') + '"><h6>' + title + (hint ? '<small>' + hint + '</small>' : '') + '</h6>' + html + '</div>';
  }
  function mainZone(p) {
    return (p.z || 'f').charAt(0);
  }

  /* ---------- 그림과 쪽지 ---------- */
  function noteHtml(m, p, i) {
    var cut = W.cutText(p) || p.cut,
      links =
        (p.pw || [])
          .map(function (l) {
            return '<em>' + icon('power', 11) + esc(l.n) + (l.e ? ' <b>' + W.labelOf(W.EFFECTS, l.e) + '</b>' : '') + '</em>';
          })
          .join('') + (W.slowText(p) ? '<em>' + W.slowText(p) + '</em>' : ''),
      guard = W.guardText(p);
    return (
      '<div role="button" tabindex="0" class="wild-note z-' +
      mainZone(p) +
      (i === pick.part ? ' on' : '') +
      '" style="order:' +
      i +
      '" data-wpick="part.' +
      i +
      '"><div class="nt"><i class="num">' +
      (i + 1) +
      '</i><b>' +
      (esc(p.n) || '이름 없음') +
      '</b>' +
      zone(p.z || 'f', 24) +
      '</div><div class="hp">내구 <b>' +
      esc(p.max || W.partHp(m)) +
      '</b>' +
      (guard ? ' <span class="gd">' + guard + '</span>' : '') +
      '</div>' +
      (cut ? '<div class="ck">' + icon(p.ck || 'custom', 15) + '<span>' + esc(cut) + '</span></div>' : '') +
      (links ? '<div class="lk"><small>깨지면</small>' + links + '</div>' : '') +
      (p.mat ? '<div class="ck">' + icon('mat', 15) + '<span>' + esc(p.mat) + '</span></div>' : '') +
      '</div>'
    );
  }
  function pinHtml(p, i) {
    return (
      '<span class="wild-pin z-' +
      mainZone(p) +
      (i === pick.part ? ' on' : '') +
      '" data-wpin="' +
      i +
      '" style="left:' +
      (+p.x || 50) +
      '%;top:' +
      (+p.y || 50) +
      '%" title="끌어서 옮겨요">' +
      (i + 1) +
      '</span>'
    );
  }
  function stageInner(m) {
    var w = W.dataOf(m),
      side = { l: '', r: '' };
    /* 쪽지는 핀에 가까운 쪽으로. 셋이 한쪽에 몰리면 가운데에 가장 가까운 것을 건너편으로 */
    var left = w.parts.map(function (p) {
      return (+p.x || 50) < 50;
    });
    if (w.parts.length === 3 && (left.join() === 'true,true,true' || left.join() === 'false,false,false')) {
      var near = [0, 1, 2].sort(function (a, b) {
        return Math.abs(w.parts[a].x - 50) - Math.abs(w.parts[b].x - 50);
      })[0];
      left[near] = !left[near];
    }
    w.parts.forEach(function (p, i) {
      side[left[i] ? 'l' : 'r'] += noteHtml(m, p, i);
    });
    return (
      '<svg class="wild-lines" aria-hidden="true"></svg><div class="wild-side l">' +
      side.l +
      '</div><div class="wild-fig" data-wfig>' +
      (m.img ? '<img class="wild-pic" src="' + esc(m.img) + '" alt="" draggable="false">' : BEAST) +
      w.parts.map(pinHtml).join('') +
      '</div><div class="wild-side r">' +
      side.r +
      '</div>'
    );
  }
  function stageTools(m) {
    var n = W.dataOf(m).parts.length;
    return (
      '<div class="wild-tools">' +
      (n < W.MAX_PARTS ? button('part', 'mini', '+ 부위') : '') +
      (n ? '' : button('guess', 'mini', icon('power', 13) + ' 파워 이름을 보고 채우기')) +
      '<span class="hint">' +
      (n < W.MAX_PARTS ? '그림에서 부위가 있는 곳을 눌러도 돼요. ' : '') +
      (n ? '번호를 끌면 자리가 옮겨져요.' : '부위는 셋까지예요.') +
      '</span></div>'
    );
  }
  /* 핀과 쪽지를 잇는 선. 좁은 화면(쪽지가 아래로 내려감)에서는 번호로만 잇는다 */
  function drawLines(stage) {
    var svg = stage && stage.querySelector('.wild-lines');
    if (!svg) return;
    var box = stage.getBoundingClientRect(),
      wide = getComputedStyle(svg).display !== 'none',
      out = '';
    if (wide && box.width) {
      stage.querySelectorAll('[data-wpin]').forEach(function (pin) {
        var note = stage.querySelector('[data-wpick="part.' + pin.getAttribute('data-wpin') + '"]');
        if (!note) return;
        var a = pin.getBoundingClientRect(),
          b = note.getBoundingClientRect(),
          onLeft = !!note.closest('.wild-side.l'),
          x1 = a.left + a.width / 2 - box.left,
          y1 = a.top + a.height / 2 - box.top,
          x2 = (onLeft ? b.right : b.left) - box.left,
          y2 = b.top + Math.min(24, b.height / 2) - box.top,
          bend = x2 + (onLeft ? 16 : -16),
          color = D4EWildIcon.ZONE_COLOR[/z-(\w)/.exec(pin.className)[1]];
        out += '<path d="M' + x1 + ' ' + y1 + 'L' + bend + ' ' + y2 + 'H' + x2 + '" fill="none" stroke="' + color + '" stroke-width="2"/>';
      });
    }
    svg.innerHTML = out;
  }

  /* ---------- 고르기 부품 ---------- */
  function tile(act, key, label, on, svg) {
    return button(act, 'wild-tile', svg + '<span>' + label + '</span>', '', on);
  }
  /* 네 부채꼴을 눌러 켜고 끄는 구역 판 */
  function zoneDial(i, zones) {
    var names = { f: '머리', s: '측면', r: '후면' };
    return (
      '<div class="wild-dial"><svg viewBox="0 0 24 24" width="96" height="96">' +
      D4EWildIcon.WEDGES.map(function (w) {
        var on = zones.indexOf(w[0]) >= 0;
        return (
          '<path class="wz" data-mact="wild-z.' +
          i +
          '.' +
          w[0] +
          '" d="' +
          w[1] +
          '" fill="' +
          (on ? D4EWildIcon.ZONE_COLOR[w[0]] : 'currentColor') +
          '" fill-opacity="' +
          (on ? 1 : 0.13) +
          '"><title>' +
          names[w[0]] +
          '</title></path>'
        );
      }).join('') +
      '<circle cx="12" cy="12" r="4.2" fill="#2a2622"/><path d="M12 9L14.3 13.5H9.7Z" fill="#fff"/></svg><div>' +
      ['f', 's', 'r']
        .map(function (z) {
          return button('z.' + i + '.' + z, 'wild-seg z-' + z, names[z], '', zones.indexOf(z) >= 0);
        })
        .join('') +
      '</div></div>'
    );
  }
  /* 이 몬스터의 파워 고르기. act 뒤에 파워 번호가 붙는다 */
  function powerChips(list, act, isOn) {
    if (!list.length) return '<p class="hint">위에서 파워를 먼저 넣으면 여기에 나와요.</p>';
    return (
      '<div class="wild-chips">' +
      list
        .map(function (p) {
          return button(act + '.' + p.i, 'wild-chip', icon('power', 13) + esc(p.n), p.t.slice(0, 160), isOn(p.n));
        })
        .join('') +
      '</div>'
    );
  }
  function effectRows(m, p, i) {
    var known = W.powers(m);
    return (p.pw || [])
      .map(function (l, k) {
        var pw = known.filter(function (x) {
          return x.n === l.n;
        })[0];
        if (!pw) return '';
        return (
          '<div class="wild-eff"><span>깨지면 <b>' +
          esc(l.n) +
          '</b></span><div>' +
          W.EFFECTS.filter(function (e) {
            return !e[0] || (pw.use && (pw.atk || e[0] === 'no'));
          })
            .map(function (e) {
              return button('eff.' + i + '.' + k + '.' + e[0], 'wild-seg', e[1], '', (l.e || '') === e[0]);
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('');
  }

  /* ---------- 자동화 구문 칸 (12-29 망령 「이런 패시브도 · 구문 추천기 단추도 · 기존 파워의 강화나 변형도 … 위에 몬스터 기믹도 말한거야」) ---------- */
  /* 칸 종류마다: 안내 글 · 자주 쓰는 줄 묶음(js/fx_ko.js TPL 번호) */
  var FX_CELL = {
    on: ['성한 동안 늘 걸려 있어요', [6, 5, 2]],
    off: ['「상시:」 는 깨진 뒤로 계속, 나머지는 깨지는 순간 한 번', [5, 2, 6, 1, 0, 7, 8]],
    card: ['발동하면 조건을 채운 사람(대상)이나 몬스터(자신)에게 한 번', [1, 0, 6, 7, 8]],
    rage: ['터질 때 위에서 고른 사람(대상)이나 몬스터(자신)에게 한 번, 「상시:」 는 격노하는 동안 · 그 태세부터 계속', [8, 7, 5, 2, 6, 1, 0]]
  };
  /* 단추로 조합을 펴 둔 칸의 열쇠 */
  var building = '';
  function fxState(m, kind, text) {
    var pr = window.D4EFx.parse(kind === 'on' ? W.alwaysText(text) : text, false);
    if (pr.errs.length)
      return (
        '<span class="bad">' +
        pr.errs
          .map(function (e) {
            return e.line + '번째 줄: ' + esc(e.msg);
          })
          .join('<br>') +
        '</span>'
      );
    return text.trim() ? '맵툴이 하는 일: ' + esc(W.fxText(m, kind === 'on' ? W.alwaysText(text) : text)) : '';
  }
  function fxRecs(text, words, kind) {
    var have = String(text || '')
      .split('\n')
      .map(function (l) {
        return l.trim();
      });
    return D4EFxKo.hunt(words, kind).filter(function (l) {
      return have.indexOf(l) < 0;
    });
  }
  /* place = p.0 · c.1 · r, key = 그 줄의 구문 칸 이름, words = 추천이 읽을 글 */
  function fxCell(m, place, key, kind, text, words) {
    var id = place + '.' + key,
      recs = fxRecs(text, words, kind),
      names = W.powers(m).map(function (p) {
        return p.n;
      });
    return (
      '<div class="wild-fx" data-wfx="' +
      id +
      '" data-kind="' +
      kind +
      '"><b>자동화</b><small>' +
      FX_CELL[kind][0] +
      '</small>' +
      (recs.length
        ? '<div class="rec"><i>글에서 읽은 추천</i>' +
          recs
            .map(function (l) {
              return (
                '<button type="button" class="wild-chip" data-wfxadd="' + esc(l) + '" title="누르면 아래 칸에 들어가요">+ ' + esc(l) + '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '<textarea data-mf="w.' +
      id +
      '" rows="' +
      Math.max(1, String(text || '').split('\n').length) +
      '" placeholder="비워 두면 글만 보여요">' +
      esc(text || '') +
      '</textarea><p class="st">' +
      fxState(m, kind, String(text || '')) +
      '</p>' +
      D4EFxKo.tplSelect('data-wfxtpl aria-label="자주 쓰는 줄 넣기"', FX_CELL[kind][1]) +
      (building === id ? D4EFxBuild.html('w.' + id, kind, names) : D4EFxBuild.opener('w.' + id, kind, names)) +
      '</div>'
    );
  }
  /* 칸 끝에 한 줄 붙이고 그 칸을 다시 그린다 */
  function fxAppend(cell, line, act) {
    var inp = cell.querySelector('textarea');
    inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + line;
    act('');
  }
  /* 구문 칸의 누름 · 고름. 처리했으면 true */
  function fxEvent(ev, act) {
    var cell = ev.target.closest && ev.target.closest('.wild-fx');
    if (!cell) return false;
    if (ev.type === 'click' && ev.target.hasAttribute('data-wfxadd')) fxAppend(cell, ev.target.getAttribute('data-wfxadd'), act);
    else if (ev.type === 'change' && ev.target.hasAttribute('data-wfxtpl')) {
      if (ev.target.value) fxAppend(cell, ev.target.value, act);
    } else if (ev.type === 'click' && ev.target.hasAttribute('data-fxb-open')) {
      building = cell.getAttribute('data-wfx');
      act('');
    } else {
      var used = D4EFxBuild.onEvent(ev, function () {
        return cell.querySelector('textarea');
      });
      if (used && ev.type === 'click' && ev.target.hasAttribute('data-fxb-add')) act('');
      return used;
    }
    return true;
  }
  /* 글을 치는 동안: 틀린 줄 · 뜻만 다시 */
  function fxTyping(m, inp) {
    var cell = inp.matches('textarea') && inp.closest('.wild-fx');
    if (cell) cell.querySelector('.st').innerHTML = fxState(m, cell.getAttribute('data-kind'), inp.value);
  }

  /* 이 자리에 파워 붙이기: 새로 만들기 · 다른 몬스터에서 가져오기 (찾는 칸은 mon.js borrowAt) */
  function attachBar(place) {
    return (
      '<div class="wild-att"><select data-wnew="' +
      place +
      '" aria-label="새 파워 만들어 붙이기"><option value="">+ 새 파워 만들어 붙이기…</option>' +
      D4EMonPw.presetOpts() +
      '</select><button type="button" class="mini ghost" data-wborrow="' +
      place +
      '">다른 몬스터의 파워 가져와 붙이기</button></div>' +
      D4EMon.borrowAt(place)
    );
  }

  /* ---------- 부위 하나 고치기 ---------- */
  /* 성한 동안 · 깨진 뒤 한 칸씩: 수는 맵툴이 셈하고, 글은 사냥 판에 적혀 보인다 */
  function stateBlock(title, numLabel, numKey, num, textLabel, textKey, text, holder, fx) {
    return block(
      title,
      '수는 맵툴이 저절로 셈해요',
      '<div class="wild-edh">' + field(numLabel, input(numKey, num, '0'), 'n') + field(textLabel, input(textKey, text, holder), 'w') + '</div>' + fx
    );
  }
  function partEditor(m) {
    var w = W.dataOf(m),
      i = pick.part,
      p = w.parts[i];
    if (!p) return '';
    var k = 'p.' + i + '.',
      linked = (p.pw || []).map(function (l) {
        return l.n;
      });
    var cuts = W.CUTS.map(function (c) {
      return tile('ck.' + i + '.' + c[0], c[0], c[1], (p.ck || '') === c[0], icon(c[0] || 'custom', 24));
    }).join('');
    return (
      '<div class="wild-ed z-' +
      mainZone(p) +
      '"><div class="wild-edh"><i class="num">' +
      (i + 1) +
      '</i>' +
      field('부위 이름', input(k + 'n', p.n, '꼬리')) +
      field('내구', input(k + 'max', p.max, String(W.partHp(m))), 'n') +
      field('깨면 얻는 재료', input(k + 'mat', p.mat, '짱룡의 꼬리뼈')) +
      button('xpart.' + i, 'mini ghost', '빼기') +
      '</div><div class="wild-two">' +
      block('어디서 때리면 맞나', '몬스터를 위에서 본 판', zoneDial(i, p.z || 'f')) +
      block(
        '바로 깨지는 조건',
        '내구가 남아도 깨져요',
        '<div class="wild-tiles">' +
          cuts +
          '</div>' +
          (p.ck === 'big' ? field('한 번에 몇 이상', input(k + 'cn', p.cn, '20'), 'n') : '') +
          (p.ck ? '' : field('조건 (없으면 비워 둬요)', input(k + 'cut', p.cut, '화염 피해를 받은 다음 턴에 냉기 피해')))
      ) +
      '</div>' +
      block(
        '이 부위를 쓰는 파워',
        '고른 파워는 부위가 깨지면 맵툴에서 정말로 약해져요',
        powerChips(W.powers(m), 'link.' + i, function (n) {
          return linked.indexOf(n) >= 0;
        }) +
          effectRows(m, p, i) +
          attachBar('p.' + i)
      ) +
      '<div class="wild-two">' +
      stateBlock(
        '성한 동안',
        '몬스터가 받는 피해 −',
        k + 'rd',
        p.rd,
        '더 강한 점 (글)',
        k + 'on',
        p.on,
        '폭발 3 · 2칸 밀어냄',
        fxCell(m, 'p.' + i, 'fon', 'on', p.fon, p.on)
      ) +
      stateBlock(
        '깨진 뒤',
        '몬스터의 이동력 −',
        k + 'mv',
        p.mv,
        '달라지는 점 (글)',
        k + 'off',
        p.off,
        '폭발 1 · 밀어내지 못함',
        fxCell(m, 'p.' + i, 'foff', 'off', p.foff, p.off)
      ) +
      '</div></div>'
    );
  }

  /* ---------- 반응 카드 ---------- */
  function trigText(c) {
    return c.tr ? W.labelOf(W.TRIGGERS, c.tr) : c.w || '조건을 적어 주세요';
  }
  function handInner(m) {
    var cards = W.dataOf(m).cards;
    return (
      cards
        .map(function (c, i) {
          return (
            '<div role="button" tabindex="0" class="wild-card' +
            (i === pick.card ? ' on' : '') +
            '" data-wpick="card.' +
            i +
            '">' +
            (+c.st ? '<span class="sta">' + W.stanceName(c.st) + '</span>' : '') +
            '<div class="ic">' +
            icon(c.tr, 40) +
            '</div><div class="tr">' +
            esc(trigText(c)) +
            '</div><b>' +
            (esc(c.n) || '이름 없음') +
            '</b><p>' +
            esc(c.t || '') +
            '</p>' +
            (c.pw ? '<em>' + icon('power', 11) + esc(c.pw) + '</em>' : '') +
            '</div>'
          );
        })
        .join('') + (cards.length < W.MAX_CARDS ? button('card', 'wild-card add', '<span>+</span>반응 카드') : '')
    );
  }
  function cardEditor(m) {
    var i = pick.card,
      c = W.dataOf(m).cards[i];
    if (!c) return '';
    var k = 'c.' + i + '.';
    return (
      '<div class="wild-ed"><div class="wild-edh"><span class="big">' +
      icon(c.tr, 30) +
      '</span>' +
      field('반응 이름', input(k + 'n', c.n, '꼬리 치기')) +
      field('하는 일', input(k + 't', c.t, '후면 구역의 모두에게 2d8+6, 넘어뜨림'), 'w') +
      button('xcard.' + i, 'mini ghost', '빼기') +
      '</div>' +
      block(
        '언제 발동하나',
        '맵툴이 알아채고 카드를 빛내 줘요',
        '<div class="wild-tiles">' +
          W.TRIGGERS.map(function (t) {
            return tile('tr.' + i + '.' + t[0], t[0], t[2], (c.tr || '') === t[0], icon(t[0], 24));
          }).join('') +
          '</div>' +
          (c.tr ? '' : field('조건 (이것만 GM 이 직접 봐요)', input(k + 'w', c.w, '작은 울음소리가 남')))
      ) +
      '<div class="wild-two">' +
      block(
        '이 몬스터의 파워로 반응',
        '「발동」을 누르면 그 파워가 바로 나가요',
        powerChips(
          W.powers(m).filter(function (p) {
            return p.use;
          }),
          'cpw.' + i,
          function (n) {
            return n === c.pw;
          }
        ) + attachBar('c.' + i)
      ) +
      block('나오는 태세', '아래 「태세 전환」 의 문턱에서 바뀜', stancePick(m, c, i)) +
      '</div>' +
      fxCell(m, 'c.' + i, 'fx', 'card', c.fx, c.t) +
      '</div>'
    );
  }

  /* 카드가 나오는 태세: 언제나 · N태세에서만 · N태세부터 */
  function stancePick(m, c, i) {
    var last = W.dataOf(m).ph.length + 1,
      st = parseInt(c.st, 10) || 0,
      n = Math.abs(st),
      out = button('st.' + i + '.0', 'wild-seg', '언제나', '', !st);
    for (var k = 1; k <= last; k++) out += button('st.' + i + '.' + k, 'wild-seg', k + '태세', k + '태세에서만 나와요', n === k);
    if (n > 1 && n < last) out += button('st.' + i + '.' + -st, 'wild-seg', '그 뒤로도 계속', '켜면 ' + n + '태세부터 끝까지 나와요', st < 0);
    return '<div>' + out + '</div>';
  }

  /* ---------- 분출 (12-30 망령 「보스가 추가 행동을 얻거나, 강화 버프를 얻거나, 주변에 대미지나 상태이상을 걸거나(혹은 그를 유발하는 스킬체크를 시키거나)」) ---------- */
  /* 분노(place r)와 태세(h.0 · h.1 …)가 같이 쓰는 칸: 누구에게 · 판정 · 추가 행동 · 파워 · 구문 */
  function burstHtml(m, place, r) {
    var at = place.replace('.', '-'),
      ck = W.checksOf(r.ck);
    return (
      '<div class="wild-edh wild-burst">' +
      field(
        '누구에게',
        '<select data-mf="w.' +
          place +
          '.who">' +
          W.BURST_WHO.map(function (o) {
            return '<option value="' + o[0] + '"' + ((r.who || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
          '</select>'
      ) +
      field(
        '판정으로 피하기 (실패하면 효과를 받음)' + (r.ck && !ck.length ? ' <b class="bad">못 읽었어요</b>' : ''),
        input(place + '.ck', r.ck, '운동 20 / 곡예 20'),
        'w'
      ) +
      button('bact.' + at, 'wild-seg', '추가 행동 하나', '이 몬스터가 그 자리에서 표준 행동을 하나 더 해요', !!r.act) +
      '</div>' +
      powerChips(
        W.powers(m).filter(function (p) {
          return p.use;
        }),
        'bpw.' + at,
        function (n) {
          return n === r.pw;
        }
      ) +
      attachBar(place) +
      fxCell(m, place, 'fx', 'rage', r.fx, r.t)
    );
  }
  /* ---------- 태세 (12-30 망령 「태세 갯수는 자유롭게 쪼갤 수 있겠지?」) ---------- */
  /* HP 막대: 칸을 누르면 그 태세가 둘로 나뉘고, 금을 끌면 문턱이 옮겨진다. 오른쪽 끝이 HP 100% */
  function stanceBar(at) {
    var full = at.length >= W.MAX_STANCES - 1,
      cuts = at
        .map(function (v, i) {
          return { i: i, v: v };
        })
        .filter(function (c) {
          return c.v;
        }),
      below = function (k) {
        return cuts[k] ? cuts[k].v : 0;
      },
      low = [],
      out = '';
    /* 금이 촘촘하면 숫자를 위아래로 번갈아 적는다(폰에서 겹치지 않게) */
    cuts.forEach(function (c, k) {
      low.push(k > 0 && !low[k - 1] && cuts[k - 1].v - c.v < 10);
    });
    for (var k = 0; k <= cuts.length; k++) {
      var hi = k ? cuts[k - 1].v : 100,
        n = k ? cuts[k - 1].i + 2 : 1,
        wide = Math.max(0, hi - below(k));
      out +=
        '<button type="button" class="seg" data-mact="wild-hsplit.' +
        (cuts[k] ? cuts[k].i : at.length) +
        '" style="left:' +
        below(k) +
        '%;width:' +
        wide +
        '%"' +
        (full || wide < 2 ? ' disabled' : ' title="누르면 ' + n + '태세가 둘로 나뉘어요"') +
        '>' +
        (wide >= 15 ? n + '태세' : n) +
        '</button>';
    }
    return (
      '<div class="wild-hpbar' +
      (low.indexOf(true) >= 0 ? ' two' : '') +
      '">' +
      out +
      cuts
        .map(function (c, k) {
          return (
            '<i' +
            (low[k] ? ' class="low"' : '') +
            ' data-wcut="' +
            c.i +
            '" data-lo="' +
            (below(k + 1) + 1) +
            '" data-hi="' +
            ((k ? cuts[k - 1].v : 100) - 1) +
            '" style="left:' +
            c.v +
            '%" title="끌어서 옮겨요"><b>' +
            c.v +
            '%</b></i>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function stanceCard(m, p, i, at) {
    var k = 'h.' + i;
    return (
      '<div class="wild-b wild-stance"><h6>' +
      (i + 2) +
      '태세<small>' +
      (at ? 'HP ' + at + '% 아래로 내려가면' : '안 씀') +
      '</small>' +
      button('xh.' + i, 'mini ghost', '빼기', '이 태세를 없애요') +
      '</h6><div class="wild-edh">' +
      field('HP % (비우면 고르게)', input(k + '.at', p.at, String(at)), 'n') +
      field('이름', input(k + '.n', p.n, i ? '피의 광란' : '깨어난 포식자')) +
      '</div>' +
      field('모두에게 뜨는 글', input(k + '.t', p.t, '비늘이 붉게 달아오른다')) +
      '<div class="wild-cuts"><small>대미지컷</small>' +
      W.DAMAGE_CUTS.map(function (c) {
        return button('dcut.' + i + '.' + c[0], 'wild-seg', c[1], c[2], W.damageCut(m, p) === c[0]);
      }).join('') +
      '</div><div class="wild-cuts"><small>바뀌는 순간</small>' +
      button(
        'shed.' + i,
        'wild-seg',
        '나쁜 상태 하나 떨침',
        '이 태세로 바뀌는 순간 가장 무거운 나쁜 상태 하나를 풀어요. 마크 · 사냥감 · 저주와 부위가 깨진 휘청은 그대로예요',
        p.sh !== 0
      ) +
      '</div><details' +
      (p.fx || p.pw || p.ck || p.act ? ' open' : '') +
      '><summary>바뀌면서 터지는 것 · 이 태세부터 강해지는 것</summary>' +
      burstHtml(m, k, p) +
      '</details></div>'
    );
  }
  function stanceHtml(m) {
    var ph = W.dataOf(m).ph,
      at = W.stanceAts(ph),
      many = '';
    for (var n = 1; n <= W.MAX_STANCES; n++)
      many += button('hn.' + n, 'wild-seg', String(n), n === 1 ? '태세가 안 바뀌어요' : n + '태세까지', ph.length + 1 === n);
    return (
      '<div class="wild-cuts"><small>태세 수</small>' +
      many +
      '</div>' +
      stanceBar(at) +
      '<p class="wild-pace">막대의 칸을 누르면 그 태세가 둘로 나뉘고, 금을 끌면 자리가 옮겨져요.</p><div class="wild-two">' +
      ph
        .map(function (p, i) {
          return stanceCard(m, p, i, at[i]);
        })
        .join('') +
      '</div>'
    );
  }

  /* ---------- 분노 · 재료 ---------- */
  /* 12-30 망령 「분노 최대치 갯수조절이 안되는건 아니지?? 몹마다 분출 빈도가 다를 수도 있잖아」: 고른 칸 수가 얼마나 잦은지 풀어 준다 */
  function paceHtml(max) {
    if (!max) return '';
    return (
      '<p class="wild-pace">' +
      (max === 1
        ? '몬스터 턴마다 터져요.'
        : '아무 일 없으면 몬스터 턴 ' + max + '번마다, 반응이 계속 겹치면 ' + Math.ceil(max / 3) + '번마다쯤 터져요.') +
      ' 몬스터마다 따로 정해요.</p>'
    );
  }
  function rageHtml(m) {
    var r = W.dataOf(m).rage,
      max = Math.min(W.MAX_RAGE, parseInt(r.max, 10) || 0),
      flames = '';
    for (var n = 1; n <= W.MAX_RAGE; n++)
      flames += button('rage.' + (n === max ? 0 : n), 'wild-flame', icon('rage', 26), n === max ? '다시 누르면 분노를 안 써요' : n + '칸', n <= max);
    return (
      '<div class="wild-rage"><div class="up">' +
      '<span>' +
      icon('round', 20) +
      '몬스터 턴마다 <b>+1</b></span><span>' +
      icon('brk', 20) +
      '부위가 깨질 때 <b>+1</b></span><span>' +
      icon('twice', 20) +
      '반응을 이미 썼는데 조건이 또 맞으면 <b>+1</b></span></div><div class="fl">' +
      flames +
      '<span class="cnt">' +
      (max ? max + '칸이 차면' : '불꽃을 눌러 칸 수를 정해요') +
      '</span></div>' +
      paceHtml(max) +
      (max
        ? '<div class="boom"><div class="wild-edh">' +
          field('터지는 공격', input('r.n', r.n, '짓밟기')) +
          field('하는 일', input('r.t', r.t, '폭발 3 의 모두에게 3d10+8, 넘어뜨림'), 'w') +
          '</div>' +
          burstHtml(m, 'r', r) +
          '</div>'
        : '') +
      '</div>'
    );
  }
  function restHtml(m) {
    var w = W.dataOf(m);
    return (
      '<div class="wild-edh">' +
      field(icon('mat', 13) + ' 잡으면 얻는 공통 재료 (쉼표로)', input('mats', w.mats, '질긴 비늘, 큰 뼈'), 'w') +
      field('발밑 고리 칸 수 (0 = 숨김)', input('reach', w.reach, '2')) +
      field('라운드당 반응 (장)', input('cap', w.cap, '1')) +
      field('버티기 (밀림 −칸)', input('hold', w.hold, m.tier === 'Solo' ? '2' : '1')) +
      '</div>'
    );
  }

  /* ---------- 칸 전체 ---------- */
  function clampPick(m) {
    var w = W.dataOf(m);
    if (pick.m !== m) {
      pick = { m: m, part: 0, card: 0 };
      building = '';
    }
    pick.part = Math.max(0, Math.min(pick.part, w.parts.length - 1));
    pick.card = Math.max(0, Math.min(pick.card, w.cards.length - 1));
    return w;
  }
  function bodyHtml(m) {
    var w = clampPick(m),
      any = w.parts.length + w.cards.length > 0;
    return (
      '<div class="wild-stage' +
      (w.parts.length ? '' : ' empty') +
      '">' +
      stageInner(m) +
      '</div>' +
      stageTools(m) +
      partEditor(m) +
      '<h5>반응 카드 <small>판에 세 장이 펼쳐져 PL 도 봐요. 한 라운드에 한 장. 그 뒤로 조건이 또 맞으면 몬스터의 다음 차례까지 분노가 1씩 차요</small></h5><div class="wild-hand">' +
      handInner(m) +
      '</div>' +
      cardEditor(m) +
      (any
        ? '<h5>분노 <small>다 차면 분출하고 0 으로 돌아가요</small></h5>' +
          rageHtml(m) +
          '<h5>태세 전환 <small>문턱을 넘으면 화면에 띠가 뜨고 반응 카드가 새로 펴져요</small></h5>' +
          stanceHtml(m) +
          '<h5>그 밖</h5>' +
          restHtml(m)
        : '')
    );
  }
  /* 정예 · 단독이거나 이미 적은 것이 있으면 펴 둔다 */
  function section(m) {
    var open = !!m.wild || m.tier === 'Solo' || m.tier === 'Elite';
    setTimeout(function () {
      drawLines(document.querySelector('.wild-stage'));
    }, 0);
    return (
      '<details class="mf-sec wild-sec"' +
      (open ? ' open' : '') +
      '><summary>사냥 (대형 몬스터)<small>부위 파괴 · 반응 카드 · 분노. 맵툴의 사냥 판으로 나가요</small></summary><div class="wild-body">' +
      bodyHtml(m) +
      '</div></details>'
    );
  }
  function redraw(box, m) {
    var body = box.querySelector('.wild-body');
    if (!body) return;
    body.innerHTML = bodyHtml(m);
    D4EFxBuild.init(body);
    drawLines(body.querySelector('.wild-stage'));
  }
  function repaint(box, m) {
    var stage = box.querySelector('.wild-stage'),
      hand = box.querySelector('.wild-hand');
    if (!stage || !hand) return;
    stage.innerHTML = stageInner(m);
    hand.innerHTML = handInner(m);
    drawLines(stage);
  }

  /* 그림 위의 자리(%)를 가장자리 안쪽으로 */
  function spot(fig, ev) {
    var r = fig.getBoundingClientRect(),
      clamp = function (v) {
        return Math.round(Math.max(4, Math.min(96, v)));
      };
    return [clamp(((ev.clientX - r.left) / r.width) * 100), clamp(((ev.clientY - r.top) / r.height) * 100)];
  }
  function select(what) {
    var a = what.split('.');
    pick[a[0]] = +a[1];
  }
  /* 태세의 금: 앞뒤 금 사이에서만 움직인다 */
  function grabCut(ev, el) {
    ev.preventDefault();
    drag = { cut: el, bar: el.parentNode };
    if (el.setPointerCapture) el.setPointerCapture(ev.pointerId);
  }
  function moveCut(ev) {
    var r = drag.bar.getBoundingClientRect(),
      v = Math.round(((ev.clientX - r.left) / r.width) * 100);
    drag.v = Math.max(+drag.cut.dataset.lo, Math.min(+drag.cut.dataset.hi, v));
    drag.cut.style.left = drag.v + '%';
    drag.cut.firstChild.textContent = drag.v + '%';
  }
  function dropCut(act) {
    var i = drag.cut.dataset.wcut,
      v = drag.v;
    drag = null;
    if (v) act('hat.' + i + '.' + v);
  }
  function onDown(ev) {
    var cut = ev.target.closest('[data-wcut]');
    if (cut) return grabCut(ev, cut);
    var pin = ev.target.closest('[data-wpin]');
    if (!pin) return;
    ev.preventDefault();
    drag = { pin: pin, fig: pin.closest('[data-wfig]'), x: ev.clientX, y: ev.clientY, moved: false };
    if (pin.setPointerCapture) pin.setPointerCapture(ev.pointerId);
  }
  function onMove(ev) {
    if (!drag) return;
    if (drag.cut) return moveCut(ev);
    if (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) > 4) drag.moved = true;
    if (!drag.moved) return;
    drag.at = spot(drag.fig, ev);
    drag.pin.style.left = drag.at[0] + '%';
    drag.pin.style.top = drag.at[1] + '%';
    drawLines(drag.fig.closest('.wild-stage'));
  }
  /* 끌기가 끝나면 자리를 적고, 안 움직였으면 그 부위를 고른다 */
  function onUp(act) {
    if (!drag) return;
    if (drag.cut) return dropCut(act);
    var i = drag.pin.getAttribute('data-wpin'),
      at = drag.moved && drag.at;
    drag = null;
    pick.part = +i;
    act(at ? 'at.' + i + '.' + at.join('.') : '');
  }
  function onClick(ev, act) {
    var note = ev.target.closest('[data-wpick]'),
      fig = ev.target.closest('[data-wfig]');
    if (note) {
      select(note.getAttribute('data-wpick'));
      act('');
    } else if (fig && !ev.target.closest('[data-wpin]')) {
      var n = fig.querySelectorAll('[data-wpin]').length;
      if (n >= W.MAX_PARTS) return;
      pick.part = n;
      act('part.' + spot(fig, ev).join('.'));
    }
  }
  /* 글칸에 적은 문턱이 앞 태세보다 높으면 줄을 다시 세운다 */
  function onChange(ev, act, attach) {
    var place = ev.target.getAttribute('data-wnew');
    if (place && ev.target.value) attach(place, ev.target.value);
    else if (/^w\.h\.\d+\.at$/.test(ev.target.getAttribute('data-mf') || '')) {
      if (W.stancesMixed(pick.m)) act('hsort');
    } else fxEvent(ev, act);
  }
  function bind(root, act, attach) {
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', function () {
      onUp(act);
    });
    root.addEventListener('pointercancel', function () {
      drag = null;
    });
    root.addEventListener('click', function (ev) {
      if (ev.target.hasAttribute('data-wborrow')) attach(ev.target.getAttribute('data-wborrow'));
      else if (!fxEvent(ev, act)) onClick(ev, act);
    });
    root.addEventListener('input', function (ev) {
      if (ev.target.closest('.wild-fx .fxb')) fxEvent(ev, act);
    });
    root.addEventListener('change', function (ev) {
      onChange(ev, act, attach);
    });
    root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target.hasAttribute('data-wpick')) onClick(ev, act);
    });
    root.addEventListener(
      'toggle',
      function (ev) {
        if (ev.target.classList.contains('wild-sec')) drawLines(ev.target.querySelector('.wild-stage'));
      },
      true
    );
    window.addEventListener('resize', function () {
      drawLines(root.querySelector('.wild-stage'));
    });
  }
  /* 부위 · 카드를 새로 넣으면 그것을 고른다 */
  function picked(m, what) {
    var w = W.dataOf(m);
    if (/^part/.test(what)) pick.part = w.parts.length - 1;
    if (what === 'card') pick.card = w.cards.length - 1;
  }

  window.D4EWildUi = { section: section, redraw: redraw, repaint: repaint, typing: fxTyping, bind: bind, picked: picked };
})();
