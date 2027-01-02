  /* ── 조각 05_level_step.js — 레벨로 오르는 줄(「Level 6: 2d6 additional hit points.」)을 본문의 수에 넣기 ── */
  /* 01-02 망령 「치유의 말」 에서 찾음(노트 923): 추천 구문이 늘 1레벨 주사위(회복 서지+1d6)라 6레벨부터 오르지 않던 것.
   * 지금 레벨의 줄과 같은 꼴의 말을 본문에서 찾아 그 수로 바꾼 글을 자동화 추천이 읽는다.
   * 카드와 맵툴 글은 원문 그대로(레벨 줄이 다 보인다), 명중 · 피해 굴림의 레벨 줄은 05_attack_calc 가 센다 */
  var STEP_LINE = /^\s*(?:Level (\d+)|(\d+)(?:st|nd|rd|th) Level|(\d+) ?레벨)\s*[:：]\s*(.+)$/i,
    STEP_NUM = '(?:\\d+d\\d+|\\d+)',
    STEP_FIELDS = ['Hit', 'Miss', 'Effect'],
    /* 레벨 줄 한 마디 → [본문에서 찾을 말(숫자는 아무 수나), 넣을 말]. 위에서부터 해 보고 본문에 있는 첫 꼴을 쓴다 */
    STEP_FORMS = [
      function (s) {
        return [s, s];
      },
      /* 「1d6 + Charisma modifier additional hit points」 ↔ 본문 「additional hit points equal to your Charisma modifier」 */
      function (s) {
        var m = /^(?:.+? \+ )?((?:your )?\w+ modifier) ((?:[a-z]+ )?(?:hit points|damage))$/i.exec(s);
        return m && [m[2] + ' equal to ' + m[1], m[2] + ' equal to ' + s.slice(0, -m[2].length - 1)];
      },
      /* 「Healing surge value + your Wisdom modifier + 2」 ↔ 본문에는 「+ 2」 가 없다 */
      function (s) {
        var m = /^(.+) \+ \d+$/.exec(s);
        return m && [m[1], s];
      },
      /* 「The target regains 1d6 additional hit points」 ↔ 본문 「The target can spend a healing surge」(치료의 룬) */
      function (s) {
        var m = /^the target regains (.+ additional hit points)$/i.exec(s);
        return m && ['spend a healing surge', 'spend a healing surge and regain ' + m[1]];
      }
    ];
  /* 글 → 본문(base)과 레벨 줄들(steps) */
  function stepsOf(text) {
    var out = { base: [], steps: [] };
    String(text || '')
      .split('\n')
      .forEach(function (l) {
        var m = STEP_LINE.exec(l);
        if (m) out.steps.push({ lv: +(m[1] || m[2] || m[3]), text: m[4].trim() });
        else out.base.push(l);
      });
    return out;
  }
  /* 말 → 숫자 자리에 아무 수나 들어가는 정규식 */
  function stepShape(words) {
    var src = words
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\d+d\d+|\d+/g, STEP_NUM)
      .replace(/\b(?:your )?(?=\w+ modifier)/gi, '(?:your )?')
      .replace(/squares?\b/g, 'squares?')
      .replace(/ +/g, '\\s+');
    return new RegExp('(?<![\\w+])' + src + '(?!\\w)', 'i');
  }
  /* 꼴이 하나도 안 맞을 때: 본문에도 레벨 줄에도 주사위가 하나뿐이면 그 주사위만(한국어로 적은 파워는 거의 이쪽) */
  function stepDice(base, step) {
    var re = /\d+d\d+/g,
      a = base.match(re) || [],
      b = step.match(re) || [];
    return a.length === 1 && b.length === 1 ? base.replace(a[0], b[0]) : base;
  }
  function stepInto(base, sentence) {
    sentence = sentence.trim();
    for (var i = 0; i < STEP_FORMS.length; i++) {
      var f = STEP_FORMS[i](sentence),
        m = f && stepShape(f[0]).exec(base);
      /* 빌드 줄이 이미 바꾼 수(RIDER_MARK)는 건드리지 않는다 */
      if (m && !/9\d{4}/.test(m[0])) return base.slice(0, m.index) + f[1] + base.slice(m.index + m[0].length);
    }
    return stepDice(base, sentence);
  }
  /* 지금 레벨에 드는 가장 높은 줄을 본문에 넣은 글 */
  function levelText(text, lv) {
    var got = stepsOf(text),
      now = got.steps.reduce(
        function (a, b) {
          return b.lv <= lv && b.lv > a.lv ? b : a;
        },
        { lv: 0, text: '' }
      );
    return now.text
      .split(/\.\s+|\.$/)
      .filter(Boolean)
      .reduce(stepInto, got.base.join('\n'));
  }
  function levelSp(sp, lv) {
    var out = Object.assign({}, sp);
    STEP_FIELDS.forEach(function (k) {
      if (out[k]) out[k] = levelText(out[k], lv);
    });
    return out;
  }
  /* 이 파워의 수가 바뀌는 레벨들(1 포함). 오르는 줄이 없으면 빈 목록 */
  function stepLevels(p) {
    var out = [];
    STEP_FIELDS.forEach(function (k) {
      stepsOf((p.sp || {})[k]).steps.forEach(function (x) {
        if (out.indexOf(x.lv) < 0) out.push(x.lv);
      });
    });
    return out.length ? out.concat(1) : out;
  }
  /* 시트에 넣어 둔 구문: 다른 레벨의 추천과 똑같은 줄이면 지금 레벨의 추천으로 읽는다(레벨이 올라도 다시 넣지 않아도 되게). 손으로 고친 줄은 그대로 */
  function fxAtLevel(p, text, ctx, isAtk) {
    var levels = text ? stepLevels(p) : [];
    if (!levels.length) return text;
    var now = riderSuggest(p, ctx, isAtk),
      lines = String(text).split('\n');
    levels.forEach(function (lv) {
      var old = riderSuggest(p, ctx, isAtk, lv);
      if (old.length !== now.length) return;
      lines = lines.map(function (l) {
        var i = old.indexOf(l.trim());
        return i >= 0 && now.indexOf(l.trim()) < 0 ? now[i] : l;
      });
    });
    return lines.join('\n');
  }
