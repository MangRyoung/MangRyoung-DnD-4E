/* 아르마 빠른 등록 (12-22 망령 「아르마 도구 등록도 GM이 좀 더 편하게 할 수 있도록」): 글을 붙여 넣어 여러 개를 한 번에 만든다.
   · 빈 줄로 나눈 덩이 하나 = 아르마 하나. 첫 줄이 이름 — 뒤 괄호에 부위 · 분류 · 슬롯 · 레벨. 다음 줄부터 효과.
   · 파워 줄 다음에 「공격: 고정 +12 vs AC · 피해 2d6+4」 · 「공격: 사용자 +2 vs AC」 를 적으면 명중 굴림이 붙는다(js/arma_atk.js).
   · 표(스프레드시트)에서 이름 | 부위 | 효과 칸을 복사해 붙여도 된다.
   읽은 것은 옆에 바로 보이고, 이미 있는 이름이면 그 아르마를 고친다(그림 · 고를 것은 그대로). 칸 하나하나 고치기는 js/arma.js 의 창 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var EXAMPLE = [
    '세그만타타 (주 방어구)',
    'AC와 반사 방어에 +1 아르마 보너스. 저항 2(무기 공격).',
    '설명: 가로 방향 금속판을 연결한 방어구입니다.',
    '',
    '도약의 샌달 (기동, 5레벨)',
    '순보 중 험지를 무시합니다.',
    '조우 간략: 3칸 순보합니다.',
    '',
    '열정의 토템 (공격성)',
    '피해 +4',
    '같이 못 끼는 부위: 주 방어구',
    '',
    '센트리건 (공격성)',
    '조우 표준: 포탑이 적을 쏩니다.',
    '공격: 고정 +12 vs AC · 거리 원거리 10 · 피해 2d6+4 화염'
  ].join('\n');
  /* 「열쇠: 값」 줄 → 아르마의 칸 */
  var KEYS = {
    '부위': '부위',
    '분류': '분류',
    '슬롯': '슬롯',
    '레벨': 'Level',
    '조건': '장비 조건',
    '장비 조건': '장비 조건',
    '같이 못 끼는 부위': '착용 불가 부위',
    '착용 불가 부위': '착용 불가 부위',
    '둘까지 낄 수 있는 부위': '부위 2개',
    '슬롯 더함': '슬롯 더함',
    '끼면 슬롯': '슬롯 더함',
    '그 밖': 'Special'
  };
  /* 수치 이름 → 룰 이름. 화면 이름(D4EArma.STATS) 말고도 흔히 쓰는 말 */
  var STAT_NAMES = {
    '인내': 'Fortitude Defense',
    '건강': 'Fortitude Defense',
    '이동': 'Speed',
    'HP': 'Hit Points',
    '치유 서지': 'Healing Surges',
    '원기': 'Healing Surges'
  };
  D4EArma.STATS.forEach(function (s) {
    STAT_NAMES[s[1]] = s[0];
  });
  var NAMES_RE = Object.keys(STAT_NAMES)
    .sort(function (a, b) {
      return b.length - a.length;
    })
    .join('|');
  /* 「AC와 반사 방어에 +1 아르마 보너스」 · 「피해 +4」 — 조건 말(…때 · …적)이 붙은 문장은 안 맞으니 수치로 잡지 않는다 */
  var STAT_RE = new RegExp(
    '^((?:' +
      NAMES_RE +
      ')(?:\\s*(?:와|과|,|·|및)\\s*(?:' +
      NAMES_RE +
      '))*)(\\s*방어)?(에|이|가)?\\s*([+＋-]\\s*\\d+)\\s*(?:아르마 보너스)?(?:를 받습니다|를 얻습니다)?(?:\\s*\\(최소\\s*\\d+\\))?$'
  );
  var USE = { '조우': 'Encounter', '일일': 'Daily', '무한': 'At-Will' };
  var POWER_RE = /^(조우|일일|무한)\s*[·/,]?\s*(간략|표준|이동|자유|즉각 간섭|즉각 대응|행동 없음)?(?:\s*행동)?\s*[:：—–-]\s*(.+)$/;

  /* ---------- 읽기 ---------- */
  function blank(name) {
    return { id: '', n: name, t: 'Magic Item', src: ['아르마'], sp: { 'Magic Item Type': 'Arma', '슬롯': '1' }, r: [] };
  }
  /* 이름 뒤 괄호: 부위 · 분류 · 슬롯 2 · 5레벨. 모르는 말은 부위로(새 부위일 수 있다) */
  function readTags(e, text) {
    text
      .split(/[,·/]/)
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean)
      .forEach(function (x) {
        var slot = /^슬롯\s*(\d+)$/.exec(x),
          lv = /^(\d+)\s*레벨(?:부터)?$/.exec(x),
          own = /^분류\s*[:：]?\s*(.+)$/.exec(x),
          kind = own ? own[1] : D4EArma.PARTS.indexOf(x) < 0 && D4EArma.kindsOf([]).indexOf(x) >= 0 ? x : '';
        if (slot) e.sp['슬롯'] = slot[1];
        else if (lv) e.sp['Level'] = lv[1];
        else if (kind) e.sp['분류'] = kind;
        else if (x !== '부위 없음') e.sp['부위'] = x;
      });
  }
  /* 글 한 문장 → 수치 규칙들. 수치 문장이 아니면 빈 목록. 「피해 +4, 명중 +1」 은 조각마다 — 하나라도 수치가 아니면 글로 둔다 */
  function statsOf(sentence) {
    var whole = statRules(sentence);
    if (whole.length) return whole;
    var parts = sentence.split(/[,·]/).map(statRules);
    return parts.every(function (p) {
      return p.length;
    })
      ? [].concat.apply([], parts)
      : [];
  }
  /* 이동력은 종류 없는 보너스(대투기장 카드와 같게) */
  function statRules(text) {
    var m = STAT_RE.exec(text.trim());
    if (!m) return [];
    var value = m[4].replace('＋', '+').replace(/\s/g, '');
    return m[1].split(/\s*(?:와|과|,|·|및)\s*/).map(function (n) {
      var name = STAT_NAMES[n];
      return ['statadd', { name: name, value: String(+value), type: name === 'Speed' ? '' : 'Arma' }];
    });
  }
  function readEffect(e, line) {
    var left = [];
    line.split(/\.(?=\s|$)/).forEach(function (s) {
      var stats = statsOf(s);
      e.r = e.r.concat(stats);
      /* 「피해 +4」 처럼 수치만 적은 것은 수치 칸이 보여 주니 글로는 남기지 않는다 */
      if (s.trim() && !(stats.length && !/보너스|최소/.test(s))) left.push(s.trim());
    });
    if (left.length) add(e.sp, 'Property', left.join('. ') + (/\.\s*$/.test(line) ? '.' : ''));
  }
  function add(sp, key, text) {
    sp[key] = sp[key] ? sp[key] + '\n' + text : text;
  }
  function readLine(e, line) {
    var p = POWER_RE.exec(line),
      k = /^([^:：]{1,14})\s*[:：]\s*(.+)$/.exec(line),
      key = k && k[1].trim();
    if (p) add(e.sp, 'Power', D4EArma.powerText([{ use: USE[p[1]], act: D4EArma.actOf(p[2] || '간략'), text: p[3] }]));
    else if (e.sp['Power'] && D4EArmaAtk.split(line).atk) add(e.sp, 'Power', line);
    else if (key && KEYS[key]) e.sp[KEYS[key]] = k[2].trim();
    else if (key === '설명' || key === '맛글') e.fl = k[2].trim();
    else readEffect(e, line);
  }
  function readBlock(lines) {
    var head = /^(.+?)\s*[([（]([^)\]）]*)[)\]）]\s*$/.exec(lines[0]),
      e = blank((head ? head[1] : lines[0]).trim());
    if (head) readTags(e, head[2]);
    lines.slice(1).forEach(function (l) {
      readLine(e, l);
    });
    var s = D4EArma.suggestAuto(e);
    if (s.pw.length || s.pas.length) e.auto = { pw: s.pw.join('\n'), pas: s.pas.join('\n') };
    return e;
  }
  /* 표에서 복사한 글(탭): 칸 안에 줄바꿈이 있으면 "…" 로 싸여 온다 */
  function cellsOf(text) {
    var rows = [[]],
      re = /(?:"((?:[^"]|"")*)"|([^\t\n]*))(\t|\n|$)/g,
      m;
    while (re.lastIndex < text.length && (m = re.exec(text))) {
      rows[rows.length - 1].push((m[1] != null ? m[1].replace(/""/g, '"') : m[2]).trim());
      if (m[3] === '\n') rows.push([]);
    }
    return rows.filter(function (r) {
      return r[0] && r[0] !== '이름';
    });
  }
  function linesOf(text) {
    return text
      .split('\n')
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);
  }
  function read(text) {
    text = String(text || '')
      .replace(/\r/g, '')
      .trim();
    if (!text) return [];
    if (/\t/.test(text))
      return cellsOf(text).map(function (c) {
        return readBlock([c[0] + (c[1] ? ' (' + c[1] + ')' : '')].concat(linesOf(c.slice(2).join('\n'))));
      });
    return text.split(/\n\s*\n/).map(function (b) {
      return readBlock(linesOf(b));
    });
  }
  /* 같은 세팅(또는 공통)에 같은 이름이 있으면 그것을 고친다: 적어 온 칸만 바꾸고 그림 · 고를 것 · 안 적은 칸은 그대로 */
  function merged(e, set) {
    var old = D4EHouse.all().filter(function (d) {
      return !d.off && D4EArma.is(d.el) && d.el.n === e.n && (!d.set || d.set === set);
    })[0];
    if (!old) return { el: e, old: null };
    var out = Object.assign(JSON.parse(JSON.stringify(old.el)), { sp: Object.assign({}, old.el.sp, e.sp) });
    if (e.r.length) out.r = e.r;
    if (e.auto) out.auto = e.auto;
    if (e.fl) out.fl = e.fl;
    return { el: out, old: old };
  }

  /* ---------- 창 ---------- */
  function boxOf() {
    var box = document.getElementById('armaQuick');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'armaQuick';
    box.className = 'mtbox';
    document.body.appendChild(box);
    return box;
  }
  function setOpts(now) {
    var sets = D4EHouse.sets();
    return D4EHouse.setIds()
      .map(function (id) {
        return '<option value="' + esc(id) + '"' + (id === now ? ' selected' : '') + '>' + esc(sets[id].name) + '</option>';
      })
      .join('');
  }
  function shell(set) {
    return (
      D4EArmaKind.term('<div class="mtin aq"><button class="mtx" data-aq="x" aria-label="닫기">×</button><h3>아르마 여러 개 등록</h3>') +
      '<p class="hint">빈 줄로 나눠 적거나, 표에서 「이름 · 부위 · 효과」 칸을 복사해 붙여 넣어요. 첫 줄이 이름이고 괄호에 부위를 적어요.</p>' +
      '<div class="aq-cols"><div><textarea data-aq-x placeholder="' +
      esc(EXAMPLE) +
      D4EArmaKind.term(
        '" aria-label="아르마 글"></textarea><p class="aq-row"><button class="mini ghost" data-aq="ex">예시 넣기</button><label class="hint">넣을 세팅 <select data-aq-set>'
      ) +
      setOpts(set) +
      '</select></label></p></div><div class="aq-pv" data-aq-pv></div></div>' +
      '<p class="aq-row aq-foot"><button data-aq="save" disabled>등록</button><span class="hint" data-aq-msg></span></p></div>'
    );
  }
  function rowHtml(x) {
    var e = x.el,
      auto = Object.values(e.auto || {})
        .join('\n')
        .split('\n')
        .filter(Boolean);
    return (
      '<div class="ar-li"><div class="ar-li-t"><b>' +
      esc(e.n) +
      ' <span class="ar-part" style="--pc:' +
      D4EArma.kindColor(D4EArma.kindOf(e)) +
      '">' +
      esc(D4EArma.kindOf(e)) +
      '</span></b><small>' +
      esc(D4EArma.line(e)) +
      '</small><small>' +
      esc(D4EArma.brief(e) || '효과 글 없음') +
      '</small>' +
      (auto.length ? '<small class="aq-auto">자동화 ' + auto.map(esc).join(' · ') + '</small>' : '') +
      '</div><em class="adb-w">' +
      (x.old ? '있는 것 고침' : '새것') +
      '</em></div>'
    );
  }
  function open(set, done) {
    if (!D4EApp.canGM('하우스룰')) return;
    var box = boxOf(),
      list = [],
      q = function (s) {
        return box.querySelector(s);
      },
      draw = function () {
        var to = q('[data-aq-set]').value;
        list = read(q('[data-aq-x]').value).map(function (e) {
          return merged(e, to);
        });
        q('[data-aq-pv]').innerHTML = list.length ? list.map(rowHtml).join('') : '<p class="hint">붙여 넣으면 읽은 것이 여기에 보여요.</p>';
        q('[data-aq="save"]').disabled = !list.length;
        q('[data-aq="save"]').textContent = list.length ? list.length + '개 등록' : '등록';
      },
      acts = {
        x: function () {
          box.style.display = 'none';
        },
        ex: function () {
          q('[data-aq-x]').value = EXAMPLE;
          draw();
        },
        save: async function () {
          q('[data-aq="save"]').disabled = true;
          q('[data-aq-msg]').textContent = '저장하는 중…';
          try {
            var els = await save(list, q('[data-aq-set]').value);
            acts.x();
            done(els);
          } catch (err) {
            q('[data-aq="save"]').disabled = false;
            q('[data-aq-msg]').textContent = '저장하지 못했어요: ' + err.message;
          }
        }
      };
    box.innerHTML = shell(set || D4EHouse.setIds()[0]);
    box.oninput = draw;
    box.onclick = function (ev) {
      var k = ev.target.getAttribute('data-aq');
      if (acts[k]) acts[k]();
    };
    draw();
    box.style.display = 'flex';
    q('[data-aq-x]').focus();
  }
  /* 맵툴 가방이 「고른 것만」인 팀을 보고 있으면 새 아르마도 같이 고른다(안 그러면 등록해도 맵툴에 안 실린다) */
  async function save(list, set) {
    var els = list.map(function (x) {
      if (!x.el.id) x.el.id = D4EHouse.newId('ARMA');
      return x.el;
    });
    await D4EHouse.putEls(els, set);
    await D4EArmaPack.addNew(
      els.map(function (e) {
        return e.id;
      })
    );
    return els;
  }
  window.D4EArmaQuick = { open: open, read: read };
})();
