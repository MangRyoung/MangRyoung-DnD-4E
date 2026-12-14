/* 표식 기본값 (2026-12-02): 사냥감 · 저주 · 맹세 · 수호자 마크처럼 「대상을 찍어 두는」 클래스 능력.
 * 시트의 구문 칸 · 개인 상태가 비어 있어도 맵툴로 내보낼 때 여기 기본값이 대신 들어간다(시트에 적은 것이 있으면 그쪽이 이긴다).
 * 열쇠 = 영어 원문 이름(소문자, 뒤의 (Hybrid) · (Augment N) 은 뗀다).
 *   fx  = 그 파워 칸에 넣을 구문   pas = 그 특성의 패시브 칸에 넣을 구문(발동 단추)   all = 「모든 공격 파워」 줄에 넣을 구문
 *   st  = 구문이 부르는 개인 상태 { n, d, fl, x(레벨 → 추가 피해 식), text } */
(function (root) {
  'use strict';
  function dice(lv) {
    return (lv >= 21 ? 3 : lv >= 11 ? 2 : 1) + 'd6';
  }
  var MARK = '상태 마크 조우';
  var DEF = {
    "hunter's quarry": {
      fx: '부여 사냥감',
      st: { n: '사냥감', d: '조우', fl: 'quarry', x: dice, text: '내가 찍은 사냥감. 맞히면 라운드에 한 번 추가 피해.' }
    },
    "warlock's curse": {
      fx: '부여 저주',
      st: { n: '저주', d: '조우', fl: 'curse', x: dice, text: '내가 건 저주. 맞히면 라운드에 한 번 추가 피해.' }
    },
    'oath of enmity': {
      fx: '부여 숙적의 맹세',
      st: { n: '숙적의 맹세', d: '조우', fl: 'oath', text: '맹세 표적. 내 근접 공격은 두 번 굴려 높은 쪽.' }
    },
    'divine challenge': { fx: MARK + '\n메모 마크된 적이 나를 넣지 않고 공격하면 광휘 피해(턴에 한 번)' },
    'aegis of assault': { fx: MARK },
    'aegis of shielding': { fx: MARK },
    'aegis of ensnarement': { fx: MARK },
    "battlemind's demand": { fx: MARK },
    "nature's wrath": { pas: '상태 마크' },
    'combat challenge': { all: '효과: 상태 마크' }
  };
  function of(name) {
    return (
      DEF[
        String(name || '')
          .toLowerCase()
          .replace(/\s*\((hybrid|augment \d+)\)\s*$/, '')
          .trim()
      ] || null
    );
  }
  /* names = 가진 파워 · 특성의 영어 이름들, have = 시트의 개인 상태. → { fx(파워 이름) · pas(특성 이름) → 구문 글, all, st: 시트에 없는 개인 상태만 } */
  function plan(names, lv, have) {
    var st = [],
      all = '',
      seen = {};
    (have || []).forEach(function (x) {
      if (x && x.n) seen[x.n] = 1;
    });
    (names || []).forEach(function (n) {
      var d = of(n);
      if (!d) return;
      if (d.all) all = d.all;
      if (d.st && !seen[d.st.n]) {
        seen[d.st.n] = 1;
        st.push({
          id: 'auto:' + d.st.fl,
          n: d.st.n,
          slot: '',
          d: d.st.d,
          fl: d.st.fl,
          x: d.st.x ? d.st.x(lv || 1) : '',
          text: d.st.text || '',
          auto: 1
        });
      }
    });
    return {
      st: st,
      all: all,
      fx: function (n) {
        var d = of(n);
        return (d && d.fx) || '';
      },
      pas: function (n) {
        var d = of(n);
        return (d && d.pas) || '';
      }
    };
  }
  root.D4EMarks = { of: of, plan: plan };
  if (typeof module !== 'undefined') module.exports = root.D4EMarks;
})(typeof window !== 'undefined' ? window : globalThis);
