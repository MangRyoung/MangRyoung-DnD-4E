/* 12-23 망령 「연장 모드랑 간략 모드를 넘나드는데 토큰 사진 하나 더 준비해서 매크로 하나 누를 때마다 구분」 · 「특정 컨디션을 조건으로 바꾸는 기능」
 * · 「폼 설정을 꼭 맵에 끌어다 놔야 해? 시트에서 넣어두고 첨부 못 시켜?」: 시트에 폼(모습) 그림을 셋까지 넣어 두면 맵툴 토큰에 실려 나간다.
 * 그림은 시트의 form1 · form2 · form3(토큰 그림과 같은 크기), 이름 · 조건은 forms = { base, n: [], w: [] }.
 * 셋인 까닭: 맵툴 토큰 하나가 나르는 그림 자리가 셋(토큰 · 초상 · 스탠딩)이라 「폼 보관」 토큰 한 장에 다 실으려고.
 * 조건 표 WHEN 의 열쇠는 맵툴 토큰 상태 이름 그대로 — Lib:4E form_mgr 의 표와 짝이다. 'fx:글' 은 걸린 효과 이름에 그 글이 들었을 때. */
window.D4EForms = (function () {
  'use strict';
  var KEYS = ['form1', 'form2', 'form3'];
  var WHEN = [
    ['', '저절로 안 바꿈'],
    ['Bloodied', '중상'],
    ['Dying', '빈사'],
    ['Prone', '넘어짐'],
    ['Dazed', '멍함'],
    ['Stunned', '기절'],
    ['Unconscious', '의식 없음'],
    ['Slowed', '감속'],
    ['Immobilized', '고정'],
    ['Restrained', '속박'],
    ['Weakened', '약화'],
    ['Dominated', '지배'],
    ['Blinded', '실명'],
    ['Deafened', '귀먹음'],
    ['Grabbed', '붙잡힘'],
    ['Invisible', '투명'],
    ['Flying', '비행'],
    ['Raged', '격노'],
    ['TemporaryHP', '임시 체력 있음'],
    ['SecondWind', '재기의 바람 씀'],
    ['fx:', '효과 이름으로…']
  ];
  function meta(ch) {
    var m = (ch && ch.forms) || {};
    return { base: m.base || '', n: (m.n || []).slice(0, KEYS.length), w: (m.w || []).slice(0, KEYS.length) };
  }
  function base(ch) {
    return meta(ch).base.trim() || '기본';
  }
  /* 그림이 든 칸만: [{ n, img, w }] */
  function list(ch) {
    var m = meta(ch),
      out = [];
    KEYS.forEach(function (k, i) {
      if (ch && ch[k]) out.push({ n: (m.n[i] || '').trim() || '폼 ' + (i + 1), img: ch[k], w: m.w[i] || '' });
    });
    return out;
  }
  /* 시트 한 장에서 다른 장으로(저장 문서 ↔ 캐릭터) 폼 칸을 옮긴다 */
  function copy(dst, src) {
    KEYS.forEach(function (k) {
      dst[k] = (src && src[k]) || '';
    });
    dst.forms = meta(src);
    return dst;
  }
  return { KEYS: KEYS, WHEN: WHEN, meta: meta, base: base, list: list, copy: copy };
})();
