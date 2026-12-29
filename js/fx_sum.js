/* 불러내는 파워의 글 → 「소환 …」 구문 줄 (12-30 망령 「드루이드 같은 소환물은 관리가 현재 안되는가 보더라」)
 * 룰 데이터의 소환 파워는 Effect 에 크기 · 속도 · 방어 보너스가, 명령은 「Standard action」 · 「Opportunity Attack」 같은 칸에 한 줄씩 들어 있다. 그대로 읽어 소환수 한 줄로 만든다.
 * 명중 · 피해는 능력 이름으로 적어 두고(지혜 vs 반사 · 1d8+지혜) 시트가 레벨 · 기구에 맞춰 센다. 못 읽은 명령은 굴림 없는 명령(글)으로 남긴다.
 *   read(sp, 이름)  소환 파워면 구문 줄, 아니면 ''
 *   fromText(글)    몬스터 글의 「사막 전갈 3마리를 부른다」 · 「summons two gnolls」 → 구문 줄, 아니면 '' */
(function (root) {
  'use strict';
  var SIZE = { large: 2, huge: 3, gargantuan: 4 },
    ABILITY = { strength: '근력', constitution: '건강', dexterity: '민첩', intelligence: '지능', wisdom: '지혜', charisma: '매력' },
    DEFENSE = { ac: 'AC', fortitude: '인내', reflex: '반사', will: '의지' },
    /* 명령이 든 칸 이름 → 보이는 이름 */
    COMMAND = [
      [/^\W*stand\w*\s+act/i, '명령'],
      [/^\W*opportunity/i, '기회 공격'],
      [/^\W*minor/i, '간략 명령'],
      [/^\W*move/i, '이동 명령'],
      [/^\W*immediate interrupt/i, '즉각 개입'],
      [/^\W*immediate reaction/i, '즉각 반응'],
      [/^\W*free/i, '자유 명령']
    ],
    NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

  function F() {
    return root.D4EFx;
  }
  function plain(t) {
    return String(t || '')
      .replace(/[|\n]/g, ' ')
      .replace(/[→]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }
  /* 「Close burst 2」 → 근거리 폭발 2 */
  function rangeOf(t) {
    var m,
      foe = /each enemy|enemies in/i.test(t) ? ', 적만' : '';
    if ((m = /area burst (\d+) within (\d+)/i.exec(t))) return '범위 폭발 ' + m[1] + ', ' + m[2] + '칸 안' + foe;
    if ((m = /close (burst|blast) (\d+)/i.exec(t))) return '근거리 ' + (m[1].toLowerCase() === 'burst' ? '폭발 ' : '분사 ') + m[2] + foe;
    if ((m = /ranged (\d+)/i.exec(t))) return '원거리 ' + m[1];
    m = /melee (\d+)/i.exec(t);
    return '근접 ' + (m ? m[1] : 1);
  }
  /* 피해 뒤에 이어지는 일: 영어 추천기가 읽는다. 그 표가 「the wolf grabs the target」 처럼 소환수를 주어로 적은 것은 you 로 바꿔 준다 */
  function ridersOf(hit, name) {
    var t = hit.replace(/\bthe [a-z' -]{3,24}? (grabs|pulls|pushes|slides|marks|knocks)\b/gi, function (all, v) {
      return 'you ' + v.replace(/(sh)?es$/i, '$1').replace(/s$/i, '');
    });
    t = t.replace(/\b(?:the target )?is (push|pull|slid)(?:ed)? (\d+) squares?/gi, function (all, v, n) {
      return 'you ' + (v === 'slid' ? 'slide' : v) + ' the target ' + n + ' squares';
    });
    t = t.replace(new RegExp('\\bmarked by (?:the )?' + name + '\\b', 'i'), 'marked');
    return F()
      .suggest({ Hit: t }, true)
      .filter(function (l) {
        return /^(상태|넘어뜨리기|밀기|당기기|미끄러뜨리기|지속피해|보정)/.test(l) && !/자신/.test(l);
      });
  }
  /* 「Melee 3; targets one creature; Wisdom vs. Reflex; 1d8 + Wisdom modifier damage, and …」 → 공격 칸 */
  function attackOf(label, t, name) {
    var m =
        /(strength|constitution|dexterity|intelligence|wisdom|charisma)\s*(?:\+\s*\d+\s*)?vs\.?\s*(ac|fortitude|reflex|will)[;,.:]?\s*(.*)$/i.exec(t),
      types = Object.keys(F().types).join('|');
    if (!m) return '';
    var hit = m[3].replace(/^hit:\s*/i, ''),
      d = new RegExp(
        '^(?:the target takes )?((?:\\d+d\\d+|\\d+)(?:\\s*\\+\\s*(?:your )?(?:\\w+ modifier|\\d+))*)\\s*(' + types + ')?[^.;]*? ?damage',
        'i'
      ).exec(hit),
      expr = d ? F().enExpr(d[1]) : '',
      riders = ridersOf(hit, name);
    return (
      '공격 ' +
      label +
      ' ' +
      ABILITY[m[1].toLowerCase()] +
      ' vs ' +
      DEFENSE[m[2].toLowerCase()] +
      (expr ? ' 피해 ' + expr + (d[2] ? ' ' + F().types[d[2].toLowerCase()] : '') : '') +
      ' (' +
      rangeOf(t) +
      ')' +
      riders
        .map(function (r) {
          return ' → ' + r;
        })
        .join('')
    );
  }
  function commandsOf(sp, name) {
    var seen = {},
      out = [];
    Object.keys(sp).forEach(function (k) {
      var row = COMMAND.filter(function (c) {
          return c[0].test(k);
        })[0],
        t = plain(sp[k]);
      if (!row || !t) return;
      seen[row[1]] = (seen[row[1]] || 0) + 1;
      var label = row[1] + (seen[row[1]] > 1 ? ' ' + seen[row[1]] : ''),
        atk = attackOf(label, t, name);
      out.push(atk || '명령 ' + label + ': ' + t.replace(/[:：]/g, ' -'));
    });
    return out;
  }
  /* 「It has a +4 bonus to AC and a +2 bonus to its other defenses」 → 방어 AC+4,인내+2,… */
  function defenseOf(t) {
    var got = {};
    t.replace(
      /\+(\d+) bonus to (all defenses|(?:its )?(?:other )?defenses|(?:AC|Fortitude|Reflex|Will)(?:(?:,? and |, )(?:AC|Fortitude|Reflex|Will))*)/gi,
      function (all, n, what) {
        var other = /other/i.test(what);
        Object.keys(DEFENSE).forEach(function (k) {
          if (/defenses/i.test(what) ? !(other && got[k]) : new RegExp('\\b' + k + '\\b', 'i').test(what)) got[k] = +n;
        });
        return all;
      }
    );
    var keys = Object.keys(DEFENSE).filter(function (k) {
      return got[k];
    });
    return (
      keys.length &&
      '방어 ' +
        keys
          .map(function (k) {
            return DEFENSE[k] + '+' + got[k];
          })
          .join(',')
    );
  }
  function resistOf(t) {
    var out = [];
    t.replace(/\bresist (\d+)(?: (\w+))?/gi, function (all, n, ty) {
      var ko = F().types[String(ty || '').toLowerCase()];
      out.push('몸: 저항 ' + n + (ko ? ' ' + ko : ''));
      return all;
    });
    return out;
  }
  function read(sp, name) {
    if (!sp || !F() || !/\bsummoning\b/i.test(sp['Keywords'] || '')) return '';
    var fx = plain([sp['Effect'], sp['Effect (2)'], sp['Size'], sp['Speed'] && 'speed ' + sp['Speed']].filter(Boolean).join('. ')),
      cmds = commandsOf(sp, name);
    if (!/\bsummon|\bconjure/i.test(fx) && !cmds.length) return '';
    var size = /\b(large|huge|gargantuan)\b/i.exec(fx),
      speed = /\bspeed(?: of)?(?: fly)? (\d+)/i.exec(fx),
      free = /(?:don.t|do not|doesn.t cost you|without) los\w+ a healing surge/i.test(fx),
      ins = plain(sp['Instinctive Effect'] || sp['Intrinsic Nature']).replace(/^If you haven.t given [^,]*, /i, '');
    var line = [
      '소환 ' + (plain(name).replace(/\s*\d+$/, '') || '소환수'),
      '소환수',
      size && '크기 ' + SIZE[size[1].toLowerCase()],
      speed && '이동력 ' + speed[1],
      defenseOf(fx)
    ]
      .concat(rangeFar(sp), cmds, resistOf(fx), ins && '명령 없으면: ' + ins, free && '원기 그대로')
      .filter(Boolean)
      .join(' | ');
    return F().parse(line, false).errs.length ? '' : line;
  }
  function rangeFar(sp) {
    var m = /(?:ranged|within|close burst) (\d+)/i.exec(sp['Attack Type'] || '');
    return m && '거리 ' + m[1];
  }
  /* 몬스터 글 */
  function fromText(t) {
    t = plain(t);
    var ko =
        /([가-힣A-Za-z][가-힣A-Za-z ]{0,18}?)\s*(\d+)\s*(?:마리|기|명|개|체|구)(?:를|을|가|이)?\s[^.]{0,30}?(?:소환|불러|부른|부르|나타나|합류)/.exec(
          t
        ),
      en = /\bsummons? (a|an|one|two|three|four|five|six|\d+) ([a-z' -]{3,30}?)(?= (?:in|within|adjacent|to|that|which)\b|[.,;(]|$)/i.exec(t),
      name = ko ? ko[1].replace(/^.*(?:칸|안에|곁에|빈칸에|에|의)\s+/, '') : en && en[2].replace(/s$/, ''),
      n = ko ? +ko[2] : en && (NUMBER[en[1].toLowerCase()] || +en[1]);
    if (!name || !n || n > 12) return '';
    return '소환 ' + name.trim() + (n > 1 ? ' ' + n : '') + (/미니언|졸개|minion/i.test(t) ? ' | 미니언' : '');
  }
  root.D4EFxSum = { read: read, fromText: fromText };
  if (typeof module !== 'undefined') module.exports = root.D4EFxSum;
})(typeof window !== 'undefined' ? window : globalThis);
