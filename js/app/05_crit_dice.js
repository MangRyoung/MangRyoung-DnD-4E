  /* ── 조각 05_crit_dice.js — 치명타 추가 주사위(마법 무기 · 도구의 글, 손으로 적은 값, High Crit) ── */
  /* 01-01 망령 「제작기에서 무기 크리티컬 추가 다이스 설정하는 방법 없음?」: 무기 · 도구 칸에 적은 값(eq.crit[main · off · impl])이 있으면 마법 물품의 글 대신 그것.
   * 「+1d6 damage per plus」 는 강화 수만큼 곱한다. 맵툴에는 High Crit 까지 더해 나간다(속성 CritRoll) */
  var CRIT_SLOTS = ['main', 'off', 'impl'];
  /* 「+2d8」 · 「2d8 + 5」 → 「2d8+5」. 안 쓰면 「0」, 못 읽으면 null */
  function critText(t) {
    var x = String(t || '')
      .replace(/\s+/g, '')
      .replace(/^\+/, '')
      .toLowerCase();
    if (x === '없음') return '0';
    return /^(?:\d+d\d+|\d+)(?:\+(?:\d+d\d+|\d+))*$/.test(x) ? x : null;
  }
  /* 마법 물품의 치명타 글에서 주사위만 */
  function critOfItem(item) {
    var t = ((item && item.sp) || {})['Critical'] || '',
      m = /(\d+)d(\d+)/.exec(t);
    if (!m) return '0';
    return m[1] * (/per plus/i.test(t) ? plusN(item) || 1 : 1) + 'd' + m[2];
  }
  function critSet(ch, slot) {
    return ((ch.eq || {}).crit || {})[slot] || '';
  }
  /* High Crit 무기: 영웅 1[W] · 패러곤 2[W] · 에픽 3[W] */
  function highCrit(w, level) {
    var sp = (w && w.sp) || {},
      die = /(\d+)d(\d+)/.exec(sp['Damage'] || '');
    if (!die || !/high crit/i.test(sp['Properties'] || '')) return '';
    return (level >= 21 ? 3 : level >= 11 ? 2 : 1) * die[1] + 'd' + die[2];
  }
  /* 맵툴 CritRoll 한 줄 */
  function critRoll(ch, slot, item, w) {
    return (
      [critSet(ch, slot) || critOfItem(item), highCrit(w, ch.level || 1)]
        .filter(function (x) {
          return x && x !== '0';
        })
        .join('+') || '0'
    );
  }
  /* 파워 카드의 치명타 글: 적은 값 > 마법 물품의 글 */
  function critLabel(ch, slot, item) {
    var own = critSet(ch, slot);
    if (own) return own === '0' ? '' : '+' + own;
    var t = ((item && item.sp) || {})['Critical'] || '';
    return /per plus/i.test(t) ? t.replace(/\d+d\d+/, critOfItem(item)).replace(/\s*per plus/i, '') : t;
  }
  /* 시트 장비 칸의 입력 */
  function critField(ch, slot, item) {
    var own = critSet(ch, slot),
      auto = critOfItem(item);
    return (
      '<label class="gt-crit" title="치명타 때 더 굴릴 주사위. 비우면 마법 무기 · 도구의 치명타 글을 따라가요. 안 굴리려면 0"><small>치명타 추가</small><input type="text" data-crit="' +
      slot +
      '" value="' +
      esc(own) +
      '" placeholder="' +
      (auto === '0' ? '예: 2d6' : auto + ' (자동)') +
      '"></label>'
    );
  }
  document.addEventListener('change', function (ev) {
    var slot = ev.target.getAttribute && ev.target.getAttribute('data-crit');
    if (!cur || CRIT_SLOTS.indexOf(slot) < 0) return;
    var raw = ev.target.value.trim(),
      v = raw ? critText(raw) : '';
    if (v === null) {
      toast('주사위는 2d6 · 1d8+3 처럼 적어 주세요');
      ev.target.value = critSet(cur, slot);
      return;
    }
    var q = (cur.eq = cur.eq || {}),
      all = Object.assign({}, q.crit);
    if (v) all[slot] = v;
    else delete all[slot];
    if (Object.keys(all).length) q.crit = all;
    else delete q.crit;
    rebuild();
  });
