  /* ── 조각 20_from_notes.js — 세션 노트에서 들어오기 ── */
  /* ---------- 세션 노트에서 들어오기 ----------
     12-16 망령 「세션 노트 4판 버전도 만들자. 이건 제작기랑 연동되도록」: 노트(mangketmon-notes · js/d4_ui.js)가 쓰는 주소
       ?sheet=<시트 id>&embed=1        그 시트만 액자 안에 보여 준다(머리 · 탭 없이)
       ?sheet=<시트 id>[&edit=1]       팀 시트에서 그 시트를 펴거나, 바로 고치기로 연다
       ?newch=1&team=<팀 id>&set=<세팅 id>&name=     그 팀의 새 시트를 만들어 만들기 화면으로 연다 */
  function fromNotes() {
    var q = new URLSearchParams(location.search),
      id = q.get('sheet'),
      embed = q.get('embed') === '1';
    if (!id && !q.get('newch')) return false;
    if (!embed) history.replaceState(null, '', location.pathname);
    if (id) openNoteSheet(id, embed, q.get('edit') === '1');
    else newNoteChar(q.get('team') || '', q.get('name') || '', q.get('set') || '');
    return true;
  }
  async function openNoteSheet(id, embed, edit) {
    var box = $('teamSheet');
    var say = function (t) {
      box.hidden = false;
      box.innerHTML = '<p class="hint">' + esc(t) + '</p>';
    };
    if (embed) {
      document.body.classList.add('embed');
      ['edit', 'house', 'data', 'req', 'mon'].forEach(function (t) {
        $('tab-' + t).hidden = true;
      });
      $('tab-team').hidden = false;
      say('시트를 펴는 중이에요.');
    } else tab('team');
    var row;
    try {
      row = await D4EShare.get(id);
    } catch (e) {
      return say('시트를 읽지 못했어요: ' + e.message);
    }
    if (!row) return say('이 시트가 제작기에 없어요. 지워졌거나 다른 시트로 바뀌었어요.');
    var hidden = row.data && row.data.priv && !teamCanEdit(row);
    if (hidden) return say('주인이 아직 팀에 올리지 않은 시트예요.');
    if (edit && teamCanEdit(row)) return teamEditSheet(row);
    await Promise.all([loadShTr(), loadTrPack()]);
    teamOpenSheet(row);
    if (embed) embedFit(id);
  }
  /* 액자: 고치기 · 닫기는 노트 쪽 단추가 맡고, 높이가 바뀔 때마다 노트에 알린다 */
  function embedFit(id) {
    ['edit', 'close'].forEach(function (k) {
      var b = $('teamSheet').querySelector('[data-ts=' + k + ']');
      if (b) b.remove();
    });
    var tell = function () {
      parent.postMessage({ d4e: 'size', id: id, h: Math.ceil($('teamSheet').getBoundingClientRect().height) + 24 }, location.origin);
    };
    new ResizeObserver(tell).observe($('teamSheet'));
    tell();
  }
  function newNoteChar(team, name, set) {
    cur = newChar();
    if (name) cur.name = name;
    if (D4EHouse.teams()[team]) cur.team = team;
    if (D4EHouse.sets()[set]) cur.set = set;
    saveChars();
    tab('edit');
    toast(
      ME.hash
        ? '새 시트를 만들었어요. 다 짜면 「팀에 올리기」를 눌러 주세요 — 세션 노트에서 고를 수 있게 돼요'
        : '새 시트를 만들었어요. 먼저 「서명하기」를 하고 「팀에 올리기」를 눌러야 세션 노트에 떠요'
    );
  }

