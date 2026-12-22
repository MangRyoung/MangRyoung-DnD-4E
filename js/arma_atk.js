/* 아르마 파워의 공격 (12-23 망령, 비단화살 님 「고정 명중 or 복사해간 사람 명중」): 파워마다 명중 굴림을 붙인다.
 *   고정 명중   = 적어 둔 값 그대로. 누가 끼든 같다(센트리건 같은 오브젝트 포탑)
 *   사용자 명중 = 낀 캐릭터의 명중(레벨 절반 · 능력 · 숙련 · 강화 · 재주 …)으로 캐릭터마다 다시 센다
 * 파워 글(sp['Power'])의 한 줄로 적혀 있어 카드 · 세션 노트 · 여러 개 등록이 같은 글을 읽는다:
 *   공격: 고정 +12 vs AC · 거리 원거리 10 · 대상 적 하나 · 피해 2d6+4 화염 · 빗나가면 절반
 *   공격: 사용자 무기 근력 +2 vs 반사 · 거리 근접 1 · 피해 2W+능력
 * 그 줄을 읽고 쓰는 곳은 여기 한 곳. 계산은 js/app/05_item_attack.js, 맵툴 단추는 js/app/06_mtdata.js 의 armaAtkPowers. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var VS = [
      ['AC', 'AC'],
      ['Fortitude', '체질'],
      ['Reflex', '반사'],
      ['Will', '의지']
    ],
    MODES = [
      ['', '굴림 없음'],
      ['fix', '고정 명중'],
      ['user', '사용자 명중']
    ],
    TOOLS = [
      ['', '무기 · 도구 중 높은 쪽'],
      ['무기', '무기로'],
      ['도구', '도구로'],
      ['능력만', '능력만(무기 없이)']
    ],
    ABILS = [
      ['', '가장 높은 능력'],
      ['근력', '근력'],
      ['건강', '건강'],
      ['민첩', '민첩'],
      ['지능', '지능'],
      ['지혜', '지혜'],
      ['매력', '매력']
    ];
  var LINE_RE = /^공격\s*[:：]\s*(?=고정|사용자)/,
    HEAD_RE =
      /^(?:(고정)\s*([+-]?\s*\d+)|사용자(?:\s+(무기|도구|능력만))?(?:\s+(근력|건강|민첩|지능|지혜|매력))?(?:\s*([+-]\s*\d+))?)\s*vs\.?\s*(AC|체질|인내|반사|의지)$/i,
    DMG_RE = /^(\d+)(?:(d\d+)|\[?(W)\]?)?\s*([+-]\s*\d+)?\s*(\+\s*능력)?\s*([가-힣]+(?:\s*,\s*[가-힣]+)*)?$/i;

  function sign(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  function int(x) {
    return parseInt(String(x || '0').replace(/\s/g, ''), 10) || 0;
  }
  /* 「2d6+4 화염」 → {n 주사위 수, die 면, w [W] 인지, flat 더하는 수, ab 능력 더함, ty 속성}. 못 읽으면 null */
  function parseDmg(text) {
    var m = DMG_RE.exec(String(text || '').trim());
    if (!m) return null;
    var dice = !!(m[2] || m[3]);
    if (dice && (+m[1] < 1 || +m[1] > 9)) return null;
    return {
      n: dice ? +m[1] : 0,
      die: m[2] ? +m[2].slice(1) : 0,
      w: !!m[3],
      flat: (dice ? 0 : +m[1]) + int(m[4]),
      ab: !!m[5],
      ty: m[6] || ''
    };
  }
  /* 「공격: …」 한 줄 → {mode, hit, tool, abil, vs, rng, tgt, dmg 글, half} 또는 {err 까닭} */
  function parseLine(line) {
    var parts = line
        .replace(LINE_RE, '')
        .split(/\s*·\s*/)
        .map(function (x) {
          return x.trim();
        }),
      h = HEAD_RE.exec(parts[0]);
    if (!h) return { err: '명중을 못 읽었어요 — 「고정 +12 vs AC」 나 「사용자 +2 vs AC」 처럼 적어 주세요' };
    var ko = h[6].toUpperCase() === 'AC' ? 'AC' : h[6] === '인내' ? '체질' : h[6];
    var a = {
      mode: h[1] ? 'fix' : 'user',
      hit: int(h[1] ? h[2] : h[5]),
      tool: h[3] || '',
      abil: h[4] || '',
      vs: VS.filter(function (v) {
        return v[1] === ko;
      })[0][0],
      rng: '',
      tgt: '',
      dmg: '',
      half: false
    };
    parts.slice(1).forEach(function (x) {
      var m = /^(거리|대상|피해)\s+(.+)$/.exec(x);
      if (m) a[{ '거리': 'rng', '대상': 'tgt', '피해': 'dmg' }[m[1]]] = m[2];
      else if (/^빗나가면 절반$/.test(x)) a.half = true;
    });
    var d = a.dmg ? parseDmg(a.dmg) : null;
    if (a.dmg && !d) return { err: '피해 「' + a.dmg + '」 를 못 읽었어요 — 「2d6+4 화염」 처럼 적어 주세요(주사위는 9개까지)' };
    if (d && a.mode === 'fix' && (d.w || d.ab)) return { err: '고정 명중의 피해에는 [W] · 능력을 못 써요 — 「2d6+4」 처럼 적어 주세요' };
    return a;
  }
  /* 파워 하나의 글 → {atk 공격(없으면 null), text 나머지 글, err 못 읽은 까닭} */
  function split(text) {
    var out = { atk: null, text: '', err: '' };
    out.text = String(text || '')
      .split('\n')
      .filter(function (l) {
        if (out.atk || !LINE_RE.test(l.trim())) return true;
        var a = parseLine(l.trim());
        out.err = a.err || '';
        if (!a.err) out.atk = a;
        return !!a.err;
      })
      .join('\n')
      .trim();
    return out;
  }
  function line(a) {
    var plain = function (x) {
      return String(x || '')
        .replace(/[·\n]+/g, ',')
        .trim();
    };
    var head = a.mode === 'fix' ? ['고정', sign(a.hit)] : ['사용자', a.tool, a.abil, a.hit ? sign(a.hit) : ''];
    return (
      '공격: ' +
      [
        head.concat('vs', vsKo(a.vs)).filter(Boolean).join(' '),
        a.rng && '거리 ' + plain(a.rng),
        a.tgt && '대상 ' + plain(a.tgt),
        a.dmg && '피해 ' + plain(a.dmg),
        a.half && '빗나가면 절반'
      ]
        .filter(Boolean)
        .join(' · ')
    );
  }
  function vsKo(vs) {
    return VS.filter(function (v) {
      return v[0] === vs;
    })[0][1];
  }
  /* 파워 카드 · 맵툴 단추의 칸으로: 공격 · 명중 · 빗나감 · 거리 · 대상. _Atk 는 계산(js/app/05_item_attack.js)이 읽는다 */
  function toSp(a) {
    var d = parseDmg(a.dmg),
      sp = { '_Atk': a };
    sp['Attack'] = line({ mode: a.mode, hit: a.hit, tool: a.tool, abil: a.abil, vs: a.vs }).replace(/^공격: (고정|사용자)/, '$1 명중');
    if (a.rng) sp['Attack Type'] = a.rng;
    if (a.tgt) sp['Target'] = a.tgt;
    if (d) sp['Hit'] = (d.ty ? d.ty + ' ' : '') + '피해 ' + dmgText(d) + (d.ab ? ' + 능력 수정치' : '');
    if (a.half) sp['Miss'] = '피해 절반';
    return sp;
  }
  function dmgText(d) {
    if (!d.n) return String(d.flat);
    return d.n + (d.w ? '[W]' : 'd' + d.die) + (d.flat ? sign(d.flat) : '');
  }

  /* ---------- 고치기 창의 칸 ---------- */
  function sel(k, list, val, label) {
    return (
      '<select data-k="' +
      k +
      '" aria-label="' +
      label +
      '" title="' +
      label +
      '">' +
      list
        .map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === (val || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
        })
        .join('') +
      '</select>'
    );
  }
  function inp(k, val, label, ph) {
    return '<label>' + label + ' <input type="text" data-k="' + k + '" value="' + esc(val || '') + '" placeholder="' + esc(ph) + '"></label>';
  }
  /* 파워 한 줄 아래의 공격 칸. data-mode 에 따라 쓰는 칸만 보인다(css/arma.css) */
  function rowHtml(a) {
    a = a || { mode: '', hit: 0, vs: 'AC' };
    return (
      '<div class="ar-atk" data-mode="' +
      a.mode +
      '"><b>공격</b>' +
      sel('aMode', MODES, a.mode, '명중 굴림') +
      '<label class="u">' +
      sel('aTool', TOOLS, a.tool, '무엇으로') +
      '</label><label class="u">' +
      sel('aAbil', ABILS, a.abil, '능력') +
      '</label><label class="r"><span class="f">명중</span><span class="us">추가 보정</span> <input type="number" data-k="aHit" value="' +
      esc(a.hit) +
      '"></label><label class="r">vs ' +
      sel('aVs', VS, a.vs, '노리는 방어') +
      '</label><div class="r ar-atk-t">' +
      inp('aRng', a.rng, '거리', '원거리 10') +
      inp('aTgt', a.tgt, '대상', '한 개체') +
      inp('aDmg', a.dmg, '피해', '2d6+4 화염') +
      '<label><input type="checkbox" data-k="aHalf"' +
      (a.half ? ' checked' : '') +
      '> 빗나가면 절반</label></div><small class="f">누가 끼든 적은 값 그대로 굴려요. 낀 사람의 명중 · 피해 보정은 안 붙어요.</small>' +
      '<small class="us">낀 캐릭터의 명중으로 저절로 세요. 피해에 「2W」(무기 주사위) · 「2d6+능력」 도 돼요.</small></div>'
    );
  }
  function rowRead(row) {
    var v = function (k) {
        return row.querySelector('[data-k="' + k + '"]');
      },
      mode = v('aMode').value;
    if (!mode) return null;
    return {
      mode: mode,
      hit: int(v('aHit').value),
      tool: mode === 'user' ? v('aTool').value : '',
      abil: mode === 'user' ? v('aAbil').value : '',
      vs: v('aVs').value,
      rng: v('aRng').value.trim(),
      tgt: v('aTgt').value.trim(),
      dmg: v('aDmg').value.trim(),
      half: v('aHalf').checked
    };
  }
  /* 「공격」 고르기를 바꾸면 쓰는 칸만 보이게 */
  function modeShow(select) {
    select.closest('.ar-atk').setAttribute('data-mode', select.value);
  }
  window.D4EArmaAtk = { split: split, line: line, toSp: toSp, parseDmg: parseDmg, rowHtml: rowHtml, rowRead: rowRead, modeShow: modeShow };
})();
