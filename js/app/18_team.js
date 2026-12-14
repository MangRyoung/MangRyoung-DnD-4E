  /* ── 조각 18_team.js — 팀 ── */
  /* ---------- 팀 ---------- */
  var teamView = localStorage.getItem('d4e_team') || '';
  function teamOptions(sel, val, withNone) {
    var T = D4EHouse.teams();
    sel.innerHTML = withNone ? '<option value="">(팀 없음)</option>' : '';
    Object.keys(T)
      .sort(function (a, b) {
        return T[a].name < T[b].name ? -1 : 1;
      })
      .forEach(function (id) {
        var o = document.createElement('option');
        o.value = id;
        o.textContent = T[id].name;
        if (id === val) o.selected = true;
        sel.appendChild(o);
      });
  }
  async function teamEdit(id) {
    if (!canGM('팀')) return;
    var T = D4EHouse.teams(),
      name = prompt(id ? '팀 이름 바꾸기' : '새 팀 이름', id ? T[id].name : '');
    if (!name || !name.trim()) return;
    id = id || 'team_' + Date.now().toString(36);
    try {
      await D4EShare.put(id, { name: name.trim(), at: Date.now() }, D4EHouse.CFG);
      T[id] = { name: name.trim() };
      teamView = id;
      localStorage.setItem('d4e_team', id);
      renderTeam();
      teamOptions($('chTeam'), cur.team || '', true);
    } catch (e) {
      alert('저장하지 못했어요: ' + e.message);
    }
  }
  async function teamDel(id) {
    if (!canGM('팀')) return;
    var T = D4EHouse.teams();
    if (!confirm('팀 「' + T[id].name + '」을 지울까요? 시트는 남고 「팀 없음」으로 보여요.')) return;
    try {
      await D4EShare.del(id, D4EHouse.CFG);
      delete T[id];
      teamView = '';
      renderTeam();
      teamOptions($('chTeam'), cur.team || '', true);
    } catch (e) {
      alert(e.message);
    }
  }

