/* 사냥 칸의 아이콘 한 벌 (12-29 망령 「부위반응 카드 조건은 아이콘을 첨부 시키는게 좋을 것 같음」)
 * 반응 조건(ts_f · hit_m …) · 바로 깨기 조건(crit · big · prone) · 분노 · 재료 · 구역 판. 24칸 네모 안의 svg 안쪽 글이고 색은 currentColor 를 따른다.
 * 맵툴 판도 같은 것을 쓴다: Lib:Wild 속성 tr_ic 는 이 파일의 all() 을 그대로 옮긴 것(프로젝트 파일 4판맵툴/LibWild_… 의 icons.js 가 만든다). */
(function () {
  'use strict';
  /* 구역 색 — 맵툴 사냥 판의 고리와 같다 */
  var ZONE_COLOR = { f: '#e0553a', s: '#c9b07a', r: '#56a0e2' };
  /* 네 부채꼴: 위 머리 · 오른쪽과 왼쪽 측면 · 아래 후면 */
  var WEDGES = [
    ['f', 'M12 12L4.6 4.6A10.5 10.5 0 0 1 19.4 4.6Z'],
    ['s', 'M12 12L19.4 4.6A10.5 10.5 0 0 1 19.4 19.4Z'],
    ['r', 'M12 12L19.4 19.4A10.5 10.5 0 0 1 4.6 19.4Z'],
    ['s', 'M12 12L4.6 19.4A10.5 10.5 0 0 1 4.6 4.6Z']
  ];
  function line(d, width) {
    return (
      '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="' + (width || 2) + '" stroke-linecap="round" stroke-linejoin="round"/>'
    );
  }
  function solid(d) {
    return '<path d="' + d + '" fill="currentColor"/>';
  }
  /* 구역 판: zones(f · s · r 의 묶음)에 든 부채꼴만 제 색으로, 나머지는 흐리게. 가운데 세모는 몬스터가 보는 쪽 */
  function zoneInner(zones) {
    return (
      WEDGES.map(function (w) {
        var on = zones.indexOf(w[0]) >= 0;
        return '<path d="' + w[1] + '" fill="' + (on ? ZONE_COLOR[w[0]] : 'currentColor') + '" fill-opacity="' + (on ? 1 : 0.16) + '"/>';
      }).join('') + '<circle cx="12" cy="12" r="4.6" fill="#2a2622"/><path d="M12 8.6L14.6 13.6H9.4Z" fill="#fff"/>'
    );
  }
  var INNER = {
    ts_f: zoneInner('f'),
    ts_s: zoneInner('s'),
    ts_r: zoneInner('r'),
    hit_m: solid('M21 3L20 8.5L11.5 16L8 12.5L15.5 4Z') + line('M5.5 11.5L12.5 18.5') + line('M8 16L3.5 20.5', 3),
    hit_r: line('M6 3C16 4 20 8 21 18') + line('M6 3L21 18', 1.2) + line('M3 21L13.5 10.5') + solid('M17 7L15.6 13L11 8.4Z') + line('M3 17.5V21H6.5'),
    twice: solid('M2.5 15.5C8.5 15 12 10.5 12 3C15.5 11 10.5 18 2.5 15.5Z') + solid('M9.5 21.5C15.5 21 19.5 16.5 19.5 9C23 17 17.5 24 9.5 21.5Z'),
    leave: line('M4 3.5V20.5', 2.6) + line('M9 12H20') + line('M15.5 7L20.5 12L15.5 17'),
    heal: solid('M9.2 3.5H14.8V9.2H20.5V14.8H14.8V20.5H9.2V14.8H3.5V9.2H9.2Z'),
    brk:
      solid('M10.8 2.8L4 5.5V11.5C4 16 6.7 19.4 10.4 21L12.2 14.8L8.2 12.4Z') +
      solid('M13.6 2.8L20 5.5V11.5C20 16 17.3 19.4 13.2 21.2L15.6 13.6L11.4 11.2Z'),
    aggro: line('M2 12C5 7 8.3 5 12 5S19 7 22 12C19 17 15.7 19 12 19S5 17 2 12Z') + '<circle cx="12" cy="12" r="3.6" fill="currentColor"/>',
    round:
      line('M6 2.8H18M6 21.2H18') +
      line('M7.5 3C7.5 8 11 9.5 11 12S7.5 16 7.5 21M16.5 3C16.5 8 13 9.5 13 12S16.5 16 16.5 21', 1.8) +
      solid('M9 20.4C9.4 17.6 14.6 17.6 15 20.4Z'),
    custom: line('M3.5 4.5H20.5V16H12L7 20.5V16H3.5Z') + line('M8 10.2H8.1M12 10.2H12.1M16 10.2H16.1', 2.6),
    crit: solid('M12 1.5L14.4 8.1L20.5 4.6L17.2 10.4L22.8 12.8L16.6 14.8L18.8 21.2L13 17.4L9.4 22.6L8.8 16.4L2.4 17.6L6.8 12.8L1.8 8.6L8.4 8.8Z'),
    big: solid('M12.4 2.6L21.4 11.6L17.4 15.6L8.4 6.6Z') + line('M12.6 11.4L4 20', 3.2),
    prone:
      '<circle cx="5" cy="14.5" r="2.6" fill="currentColor"/>' +
      line('M9.5 16H17L21 14', 3.4) +
      line('M2.5 21H21.5') +
      line('M14 2.5V9M10.8 6.2L14 9.4L17.2 6.2'),
    hp0:
      line('M12 20.5C5 15.5 2.8 12 2.8 8.6A4.7 4.7 0 0 1 12 7A4.7 4.7 0 0 1 21.2 8.6C21.2 12 19 15.5 12 20.5Z') +
      line('M12.5 7L9.8 11L13.8 12.6L11.4 17', 1.8),
    rage: solid('M12.5 1.5C13.5 6.5 19.5 8.6 19.5 15A7.5 7.5 0 0 1 4.5 15C4.5 11.4 6.8 9.6 7 6.4C9 7.4 10 8.8 10.2 10.8C12 8.8 13 5.6 12.5 1.5Z'),
    mat:
      line('M8 16L16 8', 4.2) +
      solid('M14.2 6.4A2.9 2.9 0 1 1 18.6 5.4A2.9 2.9 0 1 1 17.6 9.8Z') +
      solid('M9.8 17.6A2.9 2.9 0 1 1 5.4 18.6A2.9 2.9 0 1 1 6.4 14.2Z'),
    power: solid('M13.5 1.8L4.5 13.6H10.4L8.8 22.2L19.5 9.6H12.8Z')
  };
  function wrap(inner, size) {
    return '<svg class="wi" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' + inner + '</svg>';
  }
  function icon(key, size) {
    return wrap(INNER[key || 'custom'] || INNER.custom, size || 20);
  }
  function zone(zones, size) {
    return wrap(zoneInner(zones), size || 20);
  }
  function all() {
    var out = Object.assign({}, INNER);
    ['f', 's', 'r', 'fs', 'sr', 'fr', 'fsr'].forEach(function (z) {
      out['z_' + z] = zoneInner(z);
    });
    return out;
  }

  window.D4EWildIcon = { icon: icon, zone: zone, all: all, ZONE_COLOR: ZONE_COLOR, WEDGES: WEDGES };
})();
