/* 맵툴 가방에 실을 아르마 — 팀(캠페인)별 설정 (12-22 망령 「아르마 DB 전체가 저절로 실리게 — 차후를 위해서 캠페인 별로 분리 설정할 수 있게」)
   팀 문서(dnd4e_cfg · team_…)의 armaPack = { m, ids }.  m: all = 그 세팅의 아르마 DB 전체(기본) · pick = 고른 것(ids)만 · none = 시트에서 끼거나 가방에 넣은 것만.
   시트에서 낀 것 · 가방 것은 어느 쪽이든 늘 실린다. 화면은 데이터 탭 아르마 DB 위의 한 줄(GM), 읽는 곳은 js/app/11_arma.js 의 armaMtBag */
(function () {
  var esc = D4EUtil.esc;
  var MODES = [
    ['all', D4EArmaKind.term('세팅의 아르마 전체')],
    ['pick', '고른 것만'],
    ['none', '시트 가방에 있는 것만']
  ];
  var KEY = 'd4e_arma_pack_team';
  var team = localStorage.getItem(KEY) || '';

  function ruleOf(id) {
    var r = (D4EHouse.teams()[id] || {}).armaPack || {};
    return { m: r.m || 'all', ids: r.ids || [] };
  }
  function filter(teamId, list) {
    var r = ruleOf(teamId);
    if (r.m === 'all') return list;
    if (r.m === 'none') return [];
    return list.filter(function (e) {
      return r.ids.indexOf(e.id) >= 0;
    });
  }
  function teamIds() {
    var T = D4EHouse.teams();
    return Object.keys(T).sort(function (a, b) {
      return T[a].name < T[b].name ? -1 : 1;
    });
  }
  /* 지금 설정을 보는 팀 — 고른 적이 없거나 지워졌으면 첫 팀 */
  function teamNow() {
    var ids = teamIds();
    return ids.indexOf(team) >= 0 ? team : ids[0] || '';
  }
  function setTeam(id) {
    team = id;
    localStorage.setItem(KEY, id);
  }
  function options(list, val) {
    return list
      .map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      })
      .join('');
  }
  function barHtml() {
    var id = teamNow();
    if (!id) return '';
    var T = D4EHouse.teams(),
      r = ruleOf(id),
      names = teamIds().map(function (k) {
        return [k, T[k].name];
      });
    return (
      D4EArmaKind.term('<b>맵툴 가방에 실을 아르마</b><select id="adbTeam" title="팀(캠페인)마다 따로 정해요">') +
      options(names, id) +
      '</select><select id="adbPack">' +
      options(MODES, r.m) +
      '</select>' +
      (r.m === 'pick'
        ? '<button class="mini ghost" data-adb="packAll">보이는 것 모두 싣기</button><button class="mini ghost" data-adb="packNone">보이는 것 모두 빼기</button><span class="hint">' +
          r.ids.length +
          '개 고름 — 목록의 네모를 눌러 골라요</span>'
        : '<span class="hint">시트에서 낀 것 · 가방 것은 늘 실려요</span>') +
      D4EArmaKind.term('<button class="mini" data-adb="send" title="이 팀 토큰의 아르마 가방만 새로 맞추는 글을 만들어요">맵툴로 보내기</button>')
    );
  }
  /* 목록 줄의 고르기 네모 — 「고른 것만」 일 때만 */
  function boxHtml(armaId) {
    var r = ruleOf(teamNow());
    if (!teamNow() || r.m !== 'pick') return '';
    var on = r.ids.indexOf(armaId) >= 0;
    return '<input type="checkbox" class="adb-pk" data-adb-pack="' + esc(armaId) + '" title="맵툴 가방에 싣기"' + (on ? ' checked' : '') + '>';
  }
  async function save(rule) {
    if (!D4EApp.canGM('팀')) return;
    var id = teamNow();
    await D4EHouse.saveTeam(id, { armaPack: rule });
  }
  function setMode(m) {
    return save({ m: m, ids: ruleOf(teamNow()).ids });
  }
  function toggle(armaIds, on) {
    var ids = ruleOf(teamNow()).ids.filter(function (x) {
      return armaIds.indexOf(x) < 0;
    });
    return save({ m: 'pick', ids: on ? ids.concat(armaIds) : ids });
  }
  /* 새로 등록한 아르마: 보고 있는 팀이 「고른 것만」이면 거기에 더한다 */
  async function addNew(armaIds) {
    if (teamNow() && ruleOf(teamNow()).m === 'pick') await toggle(armaIds, true);
  }
  window.D4EArmaPack = {
    teamNow: teamNow,
    addNew: addNew,
    filter: filter,
    ruleOf: ruleOf,
    barHtml: barHtml,
    boxHtml: boxHtml,
    setTeam: setTeam,
    setMode: setMode,
    toggle: toggle
  };
})();
