  /* ── 조각 05_sure_attack.js — 확정 명중(굴림 없는 공격)의 계산과 보이는 글 ── */
  /* 12-30 망령 「원거리 광역기로 표시는 뜨는데 명중굴림을 안하는 기능도 있으면 좋을것 같거든요 · 확정명중류들」:
   * 파워의 Attack 칸이 「확정 명중」 이면 거리 · 범위 · 피해는 공격 그대로이고 굴림 · 치명타만 없다. 시트 「성능 고치기」 · 홈브류 · 아르마 공격 칸이 같은 낱말(vs 확정)을 쓴다 */
  var SURE = D4EArmaAtk.SURE;
  function isSureText(t) {
    return /(?:확정|자동)\s*명중/.test(String(t || ''));
  }
  /* calcAttack 이 센 것 → 확정 명중이면 명중 쪽을 비운다 */
  function asSure(m) {
    if (m.vs !== SURE) return m;
    var flat = !m.dice && !!m.dmg;
    return Object.assign(m, { sure: 1, atk: 0, A: [], condA: [], crit: '', flatOnly: flat, dmg: flat ? m.dmg.replace(/^\+/, '') : m.dmg });
  }
  /* 「2 + Intelligence modifier force damage. Level 11: 3 + …」(Magic Missile)의 주사위 없는 수 — 지금 레벨에 맞는 줄에서 */
  function sureFlat(text, lv) {
    var line = String(text || '').split(/\n|\.\s+(?=Level \d)/)[0];
    String(text || '').replace(/Level (\d+):\s*([^\n]*)/g, function (all, n, t) {
      if (+n <= lv) line = t;
      return all;
    });
    var m = /(?:^|\s)(\d+)\s*(?=\+|[a-z]*\s*damage)/i.exec(line.split(/damage/i)[0] + ' damage');
    return m ? +m[1] : 0;
  }
  /* Attack 칸이 확정 명중인 파워: 피해 글은 Hit, 없으면 Effect */
  function sureAttackInfo(p, ctx, W, I, enhItem) {
    var sp = p.sp,
      text = sp['Hit'] || sp['Effect'] || '',
      p2 = Object.assign({}, p, { sp: Object.assign({}, sp, { '_Flat': sureFlat(text, ctx.r.stats['level'] || 1) }) }),
      m = calcAttack(p2, ctx, W, I, enhItem, 'Strength vs. ' + SURE, text);
    return m && { main: m };
  }
  function vsWord(vs) {
    return gloss(vs === 'AC' ? 'Armor Class' : vs) || vs;
  }
  /* 「+12 vs AC」 또는 「확정 명중」 — 파워 카드 · 보정 내역 · 한 장 요약이 같이 쓴다 */
  function atkWords(m, vs) {
    return m.sure ? '확정 명중' : (m.atk >= 0 ? '+' : '') + m.atk + ' vs ' + (vs || vsWord(m.vs));
  }
