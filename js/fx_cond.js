/* 효과 글에 적힌 「누구를 상대로 · 어떤 때」를 구문의 조건 낱말로 (01-02 망령 「이런거 4판 쪽 모든 파워의 추천기 조합 단추에 반영은 되었고?」)
 * 시트 파워 · 패시브 · 아르마 · 몬스터 · 기믹 · 사냥의 추천기가 이 표 하나를 같이 읽는다. 새 조건은 표에 줄을 더한다.
 * 추천기: js/fx_ko.js(한국어) · js/fx4e.js suggest(영어) · js/mon_fx.js suggestTrait(늘 켜진 특성) */
(function (root) {
  'use strict';
  /* [글, 조건 낱말] — 낱말은 js/fx4e.js CND */
  var WORDS = [
    [
      /\b(?:while|when) (?:it is |you are |(?!an? |any |each |the target|that )[\w' -]+ is )?bloodied|(?<!(?:상대|대상|적|공격자)[가이] )(?:반죽음 상태인 동안|반죽음 상태일 때|반죽음일 때|반죽음인 동안)|자신이 반죽음|피투성이인 동안/i,
      '자신혈흔'
    ],
    [/\b(?:non|un|not )-?bloodied (?:targets?|enem(?:y|ies)|creatures?)|반죽음(?: 상태)?[이가] 아닌 (?:상대|대상|적|크리처)/i, '대상안혈흔'],
    [
      /\buntil (?:it is |you are )?(?:first )?bloodied|\bwhile (?:it is |you are )?(?:not |un|non)bloodied|반죽음(?: 상태)?[이가] 아닌 동안/i,
      '자신안혈흔'
    ],
    [/HP가\s*가득\s*찬 (?:상대|대상|적)|HP가 최대인 (?:상대|대상|적)|at full hit points|that (?:is|are) at maximum hit points/i, '대상만피'],
    [
      /(?:against|to|attacking|attacks? (?:made )?by) (?:a |any |each )?bloodied|(?<!non|un|non-|not )\bbloodied (?:targets?|enem(?:y|ies)|creatures?)|(?:혈흔|반죽음|부상|블러디드)(?: 상태)?(?:인|의)? (?:상대|대상|적|크리처)|반죽은 (?:상대|대상|적|크리처)|(?:상대|대상|적|공격자)[가이] (?:혈흔|반죽음|부상|블러디드)(?: 상태)?(?:일|인|이면|이라면)/i,
      '대상혈흔'
    ],
    [/combat advantage|전투\s*우위/i, '전투우위'],
    [/(?:against|to) (?:a |any )?prone|prone (?:targets?|enem(?:y|ies))|넘어진 (?:상대|대상|적)/i, '대상넘어짐'],
    [/\bcharg|돌격/i, '돌격'],
    [/(?<!provok(?:e|es|ing) (?:an )?)opportunity attack|기회\s*공격(?!을 (?:유발|받지|당하지))/i, '기회공격']
  ];
  /* 방어 보정은 나를 치는 쪽을 보므로(맵툴 Lib:4E ps_vs) 전투 우위 · 돌격처럼 내 공격의 조건이면 추천하지 않는다 */
  var GUARD = /^(?:대상혈흔|대상안혈흔|자신안혈흔|대상넘어짐|대상만피|기회공격|자신혈흔|근접|원거리)$/,
    /* 지속이 적힌 파워 글에서는 조건인지 흐린 낱말(전투 우위를 얻고 … · 돌격하고 …)을 빼고 읽는다 */
    TIMED = /^(?:대상혈흔|대상안혈흔|자신안혈흔|대상넘어짐|대상만피|기회공격|자신혈흔)$/,
    /* 「반죽은 적을 명중시키면 …」 은 걸리는 때이지 보정의 조건이 아니다 */
    /* 보정이 여럿 가운데 하나를 고르는 것이거나, 「나는 반죽음인 동안 …, 나와 아군은 AC +2」 처럼 조건이 다른 마디의 것이면 붙이지 않는다 */
    LOOSE = /(?:가운데|중) 하나|반죽음[^.]*, (?:나와|대상|자신과|폭발 안|아군)/,
    /* 수치에 이미 들어 있는 보정은 다시 더하지 않는다 */
    INCLUDED = /already (?:included|factored)|이미 (?:포함|반영|계산)/i,
    TRIGGER = /(?:명중(?:시키|하)|쓰러뜨리|처치하|맞히|받으|빗나가|되)면|명중(?:한|했을) (?:뒤|때)/;
  var DEFENSE = [
    [/\+(\d+) (?:\w+ )?bonus to all defenses|모든\s*(?:방어|디펜스)[^.]*?\+\s*(\d+)/i, '모든방어'],
    [/\+(\d+) (?:\w+ )?bonus to AC\b|\bAC[^.]*?\+\s*(\d+)/i, 'AC'],
    [/\+(\d+) (?:\w+ )?bonus to Fortitude|(?:인내|Fort)[^.]*?\+\s*(\d+)/i, '인내'],
    [/\+(\d+) (?:\w+ )?bonus to Reflex|(?:반사|Ref)[^.]*?\+\s*(\d+)/i, '반사'],
    [/\+(\d+) (?:\w+ )?bonus to Will|(?:의지|Will)[^.]*?\+\s*(\d+)/i, '의지']
  ];
  function read(text) {
    var out = [];
    WORDS.forEach(function (w) {
      if (w[0].test(text) && out.indexOf(w[1]) < 0) out.push(w[1]);
    });
    return out;
  }
  /* 「원거리 공격에 대해 AC +2」 */
  function attackKind(text) {
    var melee = /(?:against|from) melee|근접 공격(?:에 대|(?:과|이나|,|·| 및)[^.]{0,4}원거리 공격)/i.test(text),
      ranged = /(?:against|from|and|or) ranged|원거리 공격(?:에 대|(?:과|이나|,|·| 및)[^.]{0,4}근접 공격)/i.test(text);
    return melee === ranged ? [] : [melee ? '근접' : '원거리'];
  }
  /* 지속이 적힌 보정에 붙일 조건 — ' 대상혈흔' 꼴, 없으면 빈 글 */
  function timed(text, defense) {
    if (TRIGGER.test(text) || LOOSE.test(text)) return '';
    var list = (defense ? attackKind(text) : []).concat(
      read(text).filter(function (c) {
        return TIMED.test(c);
      })
    );
    return list.length ? ' ' + list.join('+') : '';
  }
  /* 「AC and Reflex」 → AC+2,반사+2 */
  function defenseNames(words, n) {
    return words
      .match(/AC|Fortitude|Reflex|Will/gi)
      .map(function (w) {
        return { ac: 'AC', fortitude: '인내', reflex: '반사', will: '의지' }[w.toLowerCase()] + '+' + n;
      })
      .join(',');
  }
  /* 영어 보정 뒤에 붙은 꼬리 「… against bloodied enemies」 · 「… while you are bloodied」 */
  function tail(text, defense) {
    return timed((/\b(?:against|while)\b[^.]*/i.exec(text) || [''])[0], defense);
  }
  /* 늘 켜진 방어 보정 한 줄. 조건 없는 것은 시트 수치가 맡으므로 추천하지 않는다 */
  function guardLine(text, more) {
    if (INCLUDED.test(text)) return '';
    var list = attackKind(text)
      .concat(read(text), more || [])
      .filter(function (c, i, all) {
        return all.indexOf(c) === i;
      });
    if (
      !list.length ||
      !list.every(function (c) {
        return GUARD.test(c);
      })
    )
      return '';
    var many = /\+(\d+) (?:\w+ )?bonus to ((?:(?:AC|Fortitude|Reflex|Will)(?: defenses?)?(?:, and |, | and )?){2,})/i.exec(text);
    if (many) return '상시: 보정 ' + defenseNames(many[2], many[1]) + ' ' + list.join('+');
    var mods = DEFENSE.map(function (r) {
      var m = r[0].exec(text);
      return m ? r[1] + '+' + (m[1] || m[2]) : '';
    }).filter(Boolean);
    if (/^모든방어/.test(mods[0] || '')) mods = mods.slice(0, 1);
    return mods.length ? '상시: 보정 ' + mods.join(',') + ' ' + list.join('+') : '';
  }
  root.D4EFxCond = { read: read, timed: timed, tail: tail, guardLine: guardLine };
})(typeof window !== 'undefined' ? window : globalThis);
