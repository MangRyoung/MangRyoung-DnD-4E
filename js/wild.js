/* 사냥 자료 (12-29 망령 「보드게임 프라이멀 … 그 골자를 참고하잔거야」 「이 기능들은 Lib:Wild 로 새로 만들어서 관리 · 제작기랑은 서로 연계」)
 * 대형 몬스터의 부위 · 반응 카드 · 분노 눈금. 몬스터 문서의 m.wild 에 두고, 토큰으로 내보낼 때 속성 wild4e 와 「사냥 시작」 단추로 나간다.
 * wild4e 의 꼴은 맵툴 라이브러리 Lib:Wild(프로젝트 파일 4판맵툴/LibWild_… 의 wild_init · wild_save)와 짝이다. 바꾸면 그쪽도 같이 본다.
 *   section(m)        몬스터 고치기 창에 들어갈 칸(data-mf="w.…" · 단추 data-mact="wild-…")
 *   act(m, what)      그 단추가 하는 일: 부위 · 카드 넣기(p · c) · 빼기(xp.0 · xc.0) · 예시(ex)
 *   read(m, key, v)   그 칸 하나를 m.wild 에 적는다(mon.js readForm 이 부른다)
 *   pack(m)           wild4e 로 나갈 객체, 낼 것이 없으면 null
 *   macro()           토큰 단추 「사냥 시작」
 *   blockHtml(m)      스탯 블록 끝에 붙는 부위 · 반응 · 분노 줄 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var PARTS = 3,
    CARDS = 6;
  /* 부위가 맞는 구역 — 몬스터 정면 기준 90도 부채꼴. 열쇠는 Lib:Wild wild_zone 이 돌려주는 글자(f · s · r)의 묶음 */
  var ZONES = [
    ['f', '머리 구역'],
    ['s', '측면 구역'],
    ['r', '후면 구역'],
    ['fs', '머리 · 측면'],
    ['sr', '측면 · 후면'],
    ['fsr', '어디서나']
  ];
  /* 바로 깨기 글에 들어가는 구역 이름 — Lib:Wild wild_save 의 ws_zn 과 같다 */
  var ZONE_AT = { f: '머리 구역', s: '측면 구역', r: '후면 구역', fs: '머리나 측면', sr: '측면이나 후면', fsr: '어디서든' };
  /* 「머리 · 다리 · 꼬리로 채우기」 의 바탕 */
  var SAMPLE = [
    { n: '머리', z: 'f', ck: 'crit' },
    { n: '다리', z: 's', ck: 'prone' },
    { n: '꼬리', z: 'r', ck: 'big', cn: '20' }
  ];
  /* 바로 깨기(내구가 남아도 바로 깨지는 조건) — Lib:Wild wild_hit 이 저절로 판정하는 것만 */
  var CUTS = [
    ['', '직접 판단(글로)'],
    ['crit', '그 구역에서 치명타'],
    ['big', '한 번에 N 이상 피해'],
    ['prone', '넘어져 있을 때 명중']
  ];
  /* 반응 조건 — Lib:Wild 속성 tr_ko 와 같은 열쇠. 맵툴이 저절로 알아채는 것들 */
  var TRIGGERS = [
    ['', '직접 적기'],
    ['ts_f', '머리 구역에서 턴을 시작함'],
    ['ts_s', '측면 구역에서 턴을 시작함'],
    ['ts_r', '후면 구역에서 턴을 시작함'],
    ['hit_m', '근접 공격으로 맞힘'],
    ['hit_r', '원거리 · 범위 공격으로 맞힘'],
    ['twice', '같은 사람이 두 번 연속 맞힘'],
    ['brk', '부위가 깨짐'],
    ['aggro', '어그로가 바뀜'],
    ['round', '몬스터의 턴이 시작됨']
  ];
  var STANCES = [
    ['0', '모든 태세'],
    ['1', '1태세만'],
    ['2', '2태세만'],
    ['3', '3태세만']
  ];

  function blank() {
    return { parts: [], cards: [], rage: { max: '', n: '', t: '' }, mats: '', reach: '' };
  }
  function dataOf(m) {
    var w = m.wild || blank();
    w.parts = w.parts || [];
    w.cards = w.cards || [];
    w.rage = w.rage || { max: '', n: '', t: '' };
    return w;
  }
  function labelOf(table, key) {
    var hit = table.filter(function (row) {
      return row[0] === key;
    })[0];
    return hit ? hit[1] : '';
  }
  function field(label, html, grow) {
    return '<label' + (grow ? ' style="flex:' + grow + '"' : '') + '><small>' + label + '</small>' + html + '</label>';
  }
  function input(key, value, placeholder) {
    return (
      '<input type="text" data-mf="w.' +
      key +
      '" value="' +
      esc(value == null ? '' : value) +
      '" style="width:100%"' +
      (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') +
      '>'
    );
  }
  function select(key, value, table) {
    return (
      '<select data-mf="w.' +
      key +
      '" style="width:100%">' +
      table
        .map(function (row) {
          return '<option value="' + row[0] + '"' + (String(value || '') === row[0] ? ' selected' : '') + '>' + row[1] + '</option>';
        })
        .join('') +
      '</select>'
    );
  }
  /* 부위 내구의 기준: 본체 최대 HP 의 8분의 1 (설계안 3절) */
  function partHp(m) {
    return Math.max(10, Math.round((parseInt(m.hp, 10) || 240) / 8));
  }
  function delButton(what, label) {
    return '<button class="mini ghost wild-del" data-mact="wild-x' + what + '" title="' + label + ' 빼기">✕</button>';
  }
  function partRow(m, p, i) {
    var k = 'p.' + i + '.',
      num = p.ck === 'big' ? field('몇 이상', input(k + 'cn', p.cn, '20'), 1) : '';
    return (
      '<div class="wild-row z-' +
      (p.z || 'f') +
      '"><div class="mf-g">' +
      field('부위 이름', input(k + 'n', p.n, '꼬리'), 2) +
      field('맞는 구역', select(k + 'z', p.z || 'f', ZONES), 2) +
      field('내구', input(k + 'max', p.max, String(partHp(m))), 1) +
      field('바로 깨지는 조건 (저절로 판정)', select(k + 'ck', p.ck, CUTS), 3) +
      num +
      delButton('p.' + i, '부위') +
      '</div><div class="mf-g">' +
      field('성한 동안 강해지는 것', input(k + 'on', p.on, '꼬리 휩쓸기 폭발 3 · 2칸 밀어냄'), 3) +
      field('깨진 뒤 달라지는 것', input(k + 'off', p.off, '폭발 1 · 밀어내지 못함'), 3) +
      field('깨면 얻는 재료', input(k + 'mat', p.mat), 2) +
      '</div>' +
      (p.ck ? '' : '<div class="mf-g">' + field('바로 깨지는 조건을 글로 (없으면 비워 둬요)', input(k + 'cut', p.cut), 1) + '</div>') +
      '</div>'
    );
  }
  function cardRow(c, i) {
    var k = 'c.' + i + '.';
    return (
      '<div class="wild-row"><div class="mf-g">' +
      field('조건', select(k + 'tr', c.tr, TRIGGERS), 3) +
      (c.tr ? '' : field('조건을 글로', input(k + 'w', c.w, '작은 울음소리가 남'), 3)) +
      field('반응 이름', input(k + 'n', c.n, '꼬리 치기'), 2) +
      field('태세', select(k + 'st', c.st, STANCES), 1) +
      delButton('c.' + i, '카드') +
      '</div><div class="mf-g">' +
      field('하는 일', input(k + 't', c.t, '후면 구역의 모두에게 2d8+6, 넘어뜨림'), 1) +
      '</div></div>'
    );
  }
  function addButton(what, label, off) {
    return off ? '' : '<button class="mini" data-mact="wild-' + what + '">' + label + '</button> ';
  }
  function restFields(w) {
    return (
      '<h5>분노 <small>몬스터 턴이 시작할 때와 부위가 깨질 때 +1, 다 차면 큰 공격</small></h5><div class="mf-g">' +
      field('칸 수 (0 = 안 씀)', input('r.max', w.rage.max, '4'), 1) +
      field('다 찼을 때 이름', input('r.n', w.rage.n, '짓밟기'), 2) +
      field('다 찼을 때 하는 일', input('r.t', w.rage.t), 5) +
      '</div><h5>그 밖</h5><div class="mf-g">' +
      field('잡으면 얻는 공통 재료 (쉼표로)', input('mats', w.mats, '질긴 비늘, 큰 뼈'), 5) +
      field('발밑 고리 칸 수 (0 = 숨김)', input('reach', w.reach, '2'), 2) +
      '</div>'
    );
  }
  /* 몬스터 고치기 창의 「사냥」 칸. 넣은 줄만 보이고 단추로 늘린다. 정예 · 단독이거나 이미 적은 것이 있으면 펴 둔다 */
  function section(m) {
    var w = dataOf(m),
      any = w.parts.length + w.cards.length > 0,
      open = any || m.tier === 'Solo' || m.tier === 'Elite',
      parts = w.parts.map(function (p, i) {
        return partRow(m, p, i);
      }),
      cards = w.cards.map(cardRow);
    return (
      '<details class="mf-sec wild-sec"' +
      (open ? ' open' : '') +
      '><summary>사냥 (대형 몬스터)<small>부위 파괴 · 반응 카드 · 분노 — 맵툴의 Lib:Wild 가 읽어요</small></summary>' +
      '<h5>부위 <small>공격자가 선 구역의 부위에 본체와 같은 피해가 쌓여요. 내구를 비우면 HP 의 8분의 1(' +
      partHp(m) +
      ')</small></h5>' +
      parts.join('') +
      addButton('p', '+ 부위', w.parts.length >= PARTS) +
      addButton('ex', '머리 · 다리 · 꼬리로 채우기', w.parts.length > 0) +
      '<h5>반응 카드 <small>판에 세 장이 펼쳐져 PL 도 보고, 발동하면 다음 카드가 나와요</small></h5>' +
      cards.join('') +
      addButton('c', '+ 반응 카드', w.cards.length >= CARDS) +
      (any ? restFields(w) : '') +
      '</details>'
    );
  }
  /* 「사냥」 칸의 단추 하나. 다 빼면 m.wild 도 없앤다 */
  function act(m, what) {
    var w = (m.wild = dataOf(m)),
      cut = /^x([pc])\.(\d+)$/.exec(what);
    if (what === 'p') w.parts.push({ z: ZONES[Math.min(w.parts.length, 2)][0] });
    else if (what === 'c') w.cards.push({ tr: 'hit_m' });
    else if (what === 'ex') w.parts = JSON.parse(JSON.stringify(SAMPLE));
    else if (cut) (cut[1] === 'p' ? w.parts : w.cards).splice(+cut[2], 1);
    if (!w.parts.length && !w.cards.length) delete m.wild;
  }
  /* 칸 하나(key = p.0.n · c.2.tr · r.max · mats · reach)를 m.wild 에 적는다 */
  function read(m, key, value) {
    var w = (m.wild = dataOf(m)),
      path = key.split('.');
    if (path.length === 1) w[key] = value;
    else if (path[0] === 'r') w.rage[path[1]] = value;
    else {
      var list = path[0] === 'p' ? w.parts : w.cards,
        row = list[+path[1]];
      if (row) row[path[2]] = value;
    }
  }
  function cutText(p) {
    var zone = ZONE_AT[p.z];
    if (p.ck === 'crit') return zone + '에서 치명타';
    if (p.ck === 'big') return zone + '에서 한 번에 ' + (parseInt(p.cn, 10) || 0) + ' 이상';
    if (p.ck === 'prone') return '넘어져 있을 때 ' + zone + '에서 명중';
    return '';
  }
  /* 토큰 속성 wild4e 로 나갈 객체. 부위도 카드도 없으면 null */
  function pack(m) {
    var w = dataOf(m),
      parts = w.parts
        .map(function (p, i) {
          var name = String(p.n || '').trim();
          if (!name) return null;
          var z = p.z || 'f';
          return {
            k: 'p' + i,
            n: name,
            z: z,
            max: Math.max(1, parseInt(p.max, 10) || partHp(m)),
            ck: p.ck || '',
            cn: parseInt(p.cn, 10) || 0,
            cut: p.ck ? cutText({ z: z, ck: p.ck, cn: p.cn }) : String(p.cut || '').trim(),
            mat: String(p.mat || '').trim(),
            on: String(p.on || '').trim(),
            off: String(p.off || '').trim()
          };
        })
        .filter(Boolean),
      cards = w.cards
        .map(function (c) {
          var name = String(c.n || '').trim();
          return name
            ? { n: name, tr: c.tr || '', w: c.tr ? '' : String(c.w || '').trim(), t: String(c.t || '').trim(), st: parseInt(c.st, 10) || 0 }
            : null;
        })
        .filter(Boolean);
    if (!parts.length && !cards.length) return null;
    return {
      v: 1,
      parts: parts,
      cards: cards,
      rage: { max: parseInt(w.rage.max, 10) || 0, n: String(w.rage.n || '').trim(), t: String(w.rage.t || '').trim() },
      mats: String(w.mats || '')
        .split(',')
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean),
      reach: String(w.reach || '').trim() === '' ? 2 : Math.max(0, Math.min(10, parseInt(w.reach, 10) || 0))
    };
  }
  /* 토큰 단추 「사냥 시작」 — Lib:Wild 의 wild_init 을 이 토큰으로 부른다 */
  function macro() {
    return {
      label: '사냥 시작',
      group: '0. 사냥',
      color: 'green',
      font: 'white',
      sort: '',
      tip: '부위 · 반응 카드 · 분노를 처음 상태로 펴고 사냥 판을 띄워요 (Lib:Wild)',
      command: '[h, macro("wild_init@Lib:Wild"): currentToken()]'
    };
  }
  function blockLine(head, text) {
    return '<div class="mb-l"><b>' + esc(head) + '</b> ' + esc(text) + '</div>';
  }
  function joinDot(list) {
    return list.filter(Boolean).join(' · ');
  }
  /* 스탯 블록 끝에 붙는 줄 */
  function blockHtml(m) {
    var d = pack(m);
    if (!d) return '';
    var parts = d.parts.map(function (p) {
      var more = joinDot([p.cut && '바로 깨기: ' + p.cut, p.on && '성한 동안: ' + p.on, p.off && '깨진 뒤: ' + p.off, p.mat && '재료: ' + p.mat]);
      return blockLine('부위 · ' + p.n, labelOf(ZONES, p.z) + ' · 내구 ' + p.max + (more ? ' — ' + more : ''));
    });
    var cards = d.cards.map(function (c) {
      return blockLine(
        '반응 · ' + c.n,
        (c.w || (c.tr && labelOf(TRIGGERS, c.tr)) || '조건 없음') + ' → ' + c.t + (c.st ? ' (' + c.st + '태세)' : '')
      );
    });
    var rage = d.rage.max ? blockLine('분노 ' + d.rage.max + '칸', joinDot([d.rage.n, d.rage.t])) : '';
    return parts.join('') + cards.join('') + rage;
  }

  window.D4EWild = { section: section, act: act, read: read, pack: pack, macro: macro, blockHtml: blockHtml };
})();
