/* 아르마 파워의 공격 (12-23 망령, 비단화살 님 「고정 명중 or 복사해간 사람 명중」): 파워마다 명중 굴림을 붙인다.
 *   고정 명중   = 적어 둔 값 그대로. 누가 끼든 같다(센트리건 같은 오브젝트 포탑)
 *   사용자 명중 = 낀 캐릭터의 명중(레벨 절반 · 능력 · 숙련 · 강화 · 재주 …)으로 캐릭터마다 다시 센다
 * 파워 글(sp['Power'])의 한 줄로 적혀 있어 카드 · 세션 노트 · 여러 개 등록이 같은 글을 읽는다:
 *   공격: 고정 +12 vs AC · 거리 원거리 10 · 대상 적 하나 · 피해 2d6+4 화염 · 빗나가면 절반
 *   공격: 고정 +12 vs AC · 피해 2d6+4 · 버프 적용   ← 12-23 비단화살 님 「수치는 주어진 값으로 계산하되 명중 증가/감소 · 넘어짐이 걸리면 적용」:
 *     값은 고정이되 쓰는 토큰에 걸린 버프 · 상태(명중/피해 버프 · 걸린 효과 · 넘어짐 · 실명 · 약화 · 마크 · 돌격)는 붙는다. 낀 사람의 능력 · 장비 · 재주는 여전히 안 붙는다
 *   공격: 사용자 무기 근력 +2 vs 반사 · 거리 근접 1 · 피해 2W+능력
 *   공격: 고정 확정 명중 · 거리 범위 폭발 1 (10칸 안) · 피해 2d6+4   ← 12-30 망령 「원거리 광역기로 표시는 뜨는데 명중굴림을 안하는 기능 · 확정명중류들」:
 *     vs 자리가 「확정」. 거리 · 대상 · 피해는 공격 그대로이고 굴림 · 치명타 · 빗나감만 없다. 「사용자 … 확정 명중」 이면 피해에 능력 · 무기 · 버프가 붙는다
 * 12-23 망령 「피해는 태그를 규칙에 의해 나누고. 사용자 명중은 좀 더 세분화 — 능력치 뭐 쓰게 하던지 가장 높은걸 따라가던지」:
 *   피해 속성은 규칙의 열 가지(D4EFx.types)만, 쉼표로 여럿(「2d6 화염,냉기」) — 파워 키워드로 나가 저항 · 취약 · 속성 재주가 읽는다
 *   능력은 안 적으면 가장 높은 것, 「근력/민첩」 처럼 여럿이면 그중 높은 쪽
 * 그 줄을 읽고 쓰는 곳은 여기 한 곳. 계산은 js/app/05_item_attack.js, 맵툴 단추는 js/app/06_mtdata.js 의 armaAtkPowers. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var SURE = '확정',
    VS = [
      ['AC', 'AC'],
      ['Fortitude', '체질'],
      ['Reflex', '반사'],
      ['Will', '의지'],
      [SURE, '확정']
    ],
    VS_PICK = VS.slice(0, 4).concat([[SURE, '확정 명중 (굴림 없음)']]),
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
    ABILS = ['근력', '건강', '민첩', '지능', '지혜', '매력'];
  var LINE_RE = /^공격\s*[:：]\s*(?=고정|사용자)/,
    HEAD_RE =
      /^(?:(고정)(?:\s*([+-]?\s*\d+))?|사용자(?:\s+(무기|도구|능력만))?(?:\s+((?:근력|건강|민첩|지능|지혜|매력)(?:\/(?:근력|건강|민첩|지능|지혜|매력))*))?(?:\s*([+-]\s*\d+))?)\s*(?:vs\.?\s*(AC|체질|인내|반사|의지)|(확정)(?:\s*명중)?)$/i,
    DMG_RE = /^(\d+)(?:(d\d+)|\[?(W)\]?)?\s*([+-]\s*\d+)?\s*(\+\s*능력)?\s*([가-힣]+(?:[\s,]+[가-힣]+)*)?$/i;

  function sign(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  function int(x) {
    return parseInt(String(x || '0').replace(/\s/g, ''), 10) || 0;
  }
  /* 규칙의 피해 속성: [[한글, 영어 키워드] …] — 표는 js/fx4e.js(EN_TY) 한 벌 */
  function types() {
    var T = window.D4EFx.types;
    return Object.keys(T).map(function (en) {
      return [T[en], en.charAt(0).toUpperCase() + en.slice(1)];
    });
  }
  /* 「2d6+4 화염,냉기」 → {n 주사위 수, die 면, w [W] 인지, flat 더하는 수, ab 능력 더함, tys 속성들, ty 쉼표로 이은 것}. 못 읽거나 규칙에 없는 속성이면 null */
  function parseDmg(text) {
    var m = DMG_RE.exec(String(text || '').trim());
    if (!m) return null;
    var dice = !!(m[2] || m[3]),
      tys = m[6] ? m[6].split(/[\s,]+/) : [],
      known = types().map(function (t) {
        return t[0];
      });
    if (dice && (+m[1] < 1 || +m[1] > 9)) return null;
    if (
      tys.some(function (t) {
        return known.indexOf(t) < 0;
      })
    )
      return null;
    return {
      n: dice ? +m[1] : 0,
      die: m[2] ? +m[2].slice(1) : 0,
      w: !!m[3],
      flat: (dice ? 0 : +m[1]) + int(m[4]),
      ab: !!m[5],
      tys: tys,
      ty: tys.join(',')
    };
  }
  function isSure(a) {
    return !!a && a.vs === SURE;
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
    if (!h || (h[1] && !h[2] && !h[7]))
      return { err: '명중을 못 읽었어요 — 「고정 +12 vs AC」 나 「사용자 +2 vs AC」, 굴림이 없으면 「고정 확정 명중」 처럼 적어 주세요' };
    var ko = h[7] ? h[7] : h[6].toUpperCase() === 'AC' ? 'AC' : h[6] === '인내' ? '체질' : h[6];
    var a = {
      mode: h[1] ? 'fix' : 'user',
      hit: h[7] ? 0 : int(h[1] ? h[2] : h[5]),
      tool: h[3] || '',
      abil: h[4] || '',
      vs: VS.filter(function (v) {
        return v[1] === ko;
      })[0][0],
      rng: '',
      tgt: '',
      dmg: '',
      half: false,
      buf: false
    };
    parts.slice(1).forEach(function (x) {
      var m = /^(거리|대상|피해)\s+(.+)$/.exec(x);
      if (m) a[{ '거리': 'rng', '대상': 'tgt', '피해': 'dmg' }[m[1]]] = m[2];
      else if (/^빗나가면 절반$/.test(x)) a.half = !isSure(a);
      else if (/^버프 적용$/.test(x)) a.buf = a.mode === 'fix';
    });
    var d = a.dmg ? parseDmg(a.dmg) : null;
    if (a.dmg && !d)
      return { err: '피해 「' + a.dmg + '」 를 못 읽었어요 — 「2d6+4 화염」 처럼 적어 주세요(주사위는 9개까지 · 속성은 규칙의 열 가지만)' };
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
    var sure = isSure(a),
      head = a.mode === 'fix' ? ['고정', sure ? '' : sign(a.hit)] : ['사용자', a.tool, a.abil, a.hit && !sure ? sign(a.hit) : ''];
    return (
      '공격: ' +
      [
        head
          .concat(sure ? '확정 명중' : ['vs', vsKo(a.vs)])
          .filter(Boolean)
          .join(' '),
        a.rng && '거리 ' + plain(a.rng),
        a.tgt && '대상 ' + plain(a.tgt),
        a.dmg && '피해 ' + plain(a.dmg),
        a.half && !sure && '빗나가면 절반',
        a.buf && a.mode === 'fix' && '버프 적용'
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
    sp['Attack'] =
      line({ mode: a.mode, hit: a.hit, tool: a.tool, abil: a.abil, vs: a.vs }).replace(/^공격: (고정|사용자)/, isSure(a) ? '$1' : '$1 명중') +
      (a.buf ? ' (버프 · 상태 적용)' : '');
    if (a.rng) sp['Attack Type'] = a.rng;
    if (a.tgt) sp['Target'] = a.tgt;
    if (d) sp['Hit'] = (d.ty ? d.tys.join(' · ') + ' ' : '') + '피해 ' + dmgText(d) + (d.ab ? ' + 능력 수정치' : '');
    if (d && d.ty) sp['Keywords'] = typeWords(d, 1);
    if (a.half) sp['Miss'] = '피해 절반';
    return sp;
  }
  /* 피해 속성을 키워드 글로: col 0 = 한글(맵툴 단추), 1 = 영어(시트 계산 · 카드) */
  function typeWords(d, col) {
    return types()
      .filter(function (t) {
        return d.tys.indexOf(t[0]) >= 0;
      })
      .map(function (t) {
        return t[col];
      })
      .join(', ');
  }
  /* 맵툴 단추의 키워드 칸 — Lib:4E 가 여기서 피해 속성을 읽어 저항 · 취약을 센다 */
  function typesKo(a) {
    var d = a && a.dmg ? parseDmg(a.dmg) : null;
    return d ? typeWords(d, 0) : '';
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
  /* 여럿 고르는 단추 줄(능력 · 피해 속성). 고른 것은 rowRead 가 :checked 로 읽는다 */
  function chips(k, cls, label, names, on) {
    return (
      '<span class="ar-chips ' +
      cls +
      '" role="group" aria-label="' +
      label +
      '"><i>' +
      label +
      '</i>' +
      names
        .map(function (n) {
          return '<label><input type="checkbox" data-k="' + k + '" value="' + n + '"' + (on.indexOf(n) >= 0 ? ' checked' : '') + '>' + n + '</label>';
        })
        .join('') +
      '</span>'
    );
  }
  /* 파워 한 줄 아래의 공격 칸. data-mode 에 따라 쓰는 칸만 보인다(css/arma.css) */
  /* fixOnly = 고정 명중만 고르게(조우 기믹 편집 창 js/enc_gim_ed.js — 낀 사람이 없는 함정 · 위험 요소) */
  function rowHtml(a, fixOnly) {
    a = a || { mode: '', hit: 0, vs: 'AC' };
    var d = a.dmg ? parseDmg(a.dmg) : null,
      tyNames = types().map(function (t) {
        return t[0];
      });
    return (
      '<div class="ar-atk" data-mode="' +
      a.mode +
      (isSure(a) ? '" data-sure="1' : '') +
      '"><b>공격</b>' +
      sel(
        'aMode',
        MODES.filter(function (m) {
          return !fixOnly || m[0] !== 'user';
        }),
        a.mode,
        '명중 굴림'
      ) +
      '<label class="u">' +
      sel('aTool', TOOLS, a.tool, '무엇으로') +
      '</label>' +
      chips('aAb', 'u', '능력', ABILS, String(a.abil || '').split('/')) +
      '<label class="r hit"><span class="f">명중</span><span class="us">추가 보정</span> <input type="number" data-k="aHit" value="' +
      esc(a.hit) +
      '"></label><label class="r"><span class="hit">vs</span> ' +
      sel('aVs', VS_PICK, a.vs, '노리는 방어') +
      '</label><div class="r ar-atk-t">' +
      inp('aRng', a.rng, '거리', '원거리 10') +
      inp('aTgt', a.tgt, '대상', '한 개체') +
      inp('aDmg', d ? dmgText(d) + (d.ab ? '+능력' : '') : a.dmg, '피해', '2d6+4') +
      chips('aTy', 'r', '피해 속성', tyNames, d ? d.tys : []) +
      '<label class="hit"><input type="checkbox" data-k="aHalf"' +
      (a.half ? ' checked' : '') +
      '> 빗나가면 절반</label><label class="f" title="쓰는 토큰에 걸린 명중 · 피해 버프, 넘어짐 · 실명 · 약화 같은 상태가 맵툴에서 붙어요"><input type="checkbox" data-k="aBuf"' +
      (a.buf ? ' checked' : '') +
      '> 버프 · 상태 적용</label></div><small class="f">누가 끼든 적은 값으로 굴려요. 낀 사람의 능력 · 장비 보정은 안 붙어요. 「버프 · 상태 적용」 을 켜면 걸린 버프 · 넘어짐 등은 붙어요.</small>' +
      '<small class="us">낀 캐릭터의 명중으로 저절로 세요. 능력을 안 고르면 가장 높은 능력, 여럿 고르면 그중 높은 쪽이에요. 피해에 「2W」(무기 주사위) · 「2d6+능력」 도 돼요.</small>' +
      '<small class="sure">굴림 없이 고른 대상 모두에게 맞아요. 거리 · 범위 표시와 피해 · 명중 효과는 그대로 나가고 치명타와 빗나감은 없어요.</small></div>'
    );
  }
  function rowRead(row) {
    var v = function (k) {
        return row.querySelector('[data-k="' + k + '"]');
      },
      picked = function (k) {
        return [].map.call(row.querySelectorAll('[data-k="' + k + '"]:checked'), function (c) {
          return c.value;
        });
      },
      mode = v('aMode').value,
      sure = v('aVs').value === SURE;
    if (!mode) return null;
    return {
      mode: mode,
      hit: sure ? 0 : int(v('aHit').value),
      tool: mode === 'user' ? v('aTool').value : '',
      abil: mode === 'user' ? picked('aAb').join('/') : '',
      vs: v('aVs').value,
      rng: v('aRng').value.trim(),
      tgt: v('aTgt').value.trim(),
      dmg: (v('aDmg').value.trim() + ' ' + picked('aTy').join(',')).trim(),
      half: !sure && v('aHalf').checked,
      buf: mode === 'fix' && v('aBuf').checked
    };
  }
  /* 「공격」 · 「노리는 방어」 고르기를 바꾸면 쓰는 칸만 보이게. 그 둘이 아니면 false */
  function modeShow(select) {
    var k = select.getAttribute('data-k'),
      row = k === 'aMode' || k === 'aVs' ? select.closest('.ar-atk') : null;
    if (!row) return false;
    if (k === 'aMode') row.setAttribute('data-mode', select.value);
    else row.toggleAttribute('data-sure', select.value === SURE);
    return true;
  }
  window.D4EArmaAtk = {
    SURE: SURE,
    isSure: isSure,
    split: split,
    line: line,
    toSp: toSp,
    parseDmg: parseDmg,
    typesKo: typesKo,
    rowHtml: rowHtml,
    rowRead: rowRead,
    modeShow: modeShow
  };
})();
