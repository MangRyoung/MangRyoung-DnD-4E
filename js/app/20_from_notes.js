  /* ── 조각 20_from_notes.js — 세션 노트에서 들어오기 ── */
  /* ---------- 세션 노트에서 들어오기 ----------
     12-16 망령 「세션 노트 4판 버전도 만들자. 이건 제작기랑 연동되도록」 · 「세션 노트에서 캐릭터 시트나 조우 판 수정도 가능한거겠지?」
     노트(mangketmon-notes · js/d4_*.js)가 쓰는 주소. &embed=1 이면 머리 · 탭 없이 그 화면만(노트 안의 액자), 없으면 보통 새 탭.
       ?sheet=<시트 id>                 그 시트 보기 · &edit=1 이면 바로 고치기
       ?newch=1&team=&set=&name=        그 팀의 새 시트
       ?enc=<조우 id>                   조우 판 · ?newenc=1&fold=&name=&plv=&pn= 새 조우
       ?mon=<몬스터 id>[&edit=1]        몬스터 · ?newmon=1 새 몬스터
       ?arma=<아르마 id>|new[&set=]     아르마 고치기 · 새 아르마(GM, 12-19) — 저장하면 kind dnd4e_house
     저장하면 js/share.js 가 노트에 알리고({d4e:'saved'|'deleted', kind, id}), 닫기 전에 노트가 D4ENotes 로 안 저장한 것을 묻는다. */
  var FROM_NOTES = new URLSearchParams(location.search);
  function noteJob(q) {
    var embed = q.get('embed') === '1',
      edit = q.get('edit') === '1';
    if (q.get('sheet'))
      return function () {
        openNoteSheet(q.get('sheet'), embed, edit);
      };
    if (q.get('newch'))
      return function () {
        newNoteChar(q.get('team') || '', q.get('name') || '', q.get('set') || '');
      };
    if (q.get('arma'))
      return function () {
        openNoteArma(q.get('arma'), q.get('set') || '');
      };
    if (q.get('mon') || q.get('newmon') || (embed && (q.get('enc') || q.get('newenc'))))
      return function () {
        openGmTool(q, edit);
      };
    return null;
  }
  function fromNotes() {
    var q = FROM_NOTES,
      embed = q.get('embed') === '1';
    var job = noteJob(q);
    if (embed) tellNotes({ d4e: 'ready' });
    /* 미리 띄워 둔 창(?warm=1&embed=1)은 노트가 {d4n:'open'} 을 보낼 때까지 아무 화면도 펴지 않는다 */
    if (embed && q.get('warm') === '1') {
      document.body.classList.add('embed');
      return true;
    }
    if (!job) return false;
    if (embed) document.body.classList.add('embed');
    else history.replaceState(null, '', location.pathname);
    job();
    return true;
  }
  function tellNotes(m) {
    if (parent !== window) parent.postMessage(m, location.origin);
  }
  /* 12-18 망령 「제작기를 불러오면서 로딩이 생겨버리잖아」 · 「함께 개선해」: 노트가 4판 탭에서 이 제작기를 미리 한 번 띄워 두고,
     고치기를 누르면 {d4n:'open', q:'?sheet=…&edit=1'} 만 보낸다 → 새로 부르지 않고 그 화면을 편 뒤 {d4e:'opened'} 로 답한다 */
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (e.origin !== location.origin || e.source !== parent || !m || m.d4n !== 'open') return;
    var q = new URLSearchParams(String(m.q || '').replace(/^\?/, '') + '&embed=1');
    var job = noteJob(q);
    if (!job) return;
    clearForNotes();
    job();
    tellNotes({ d4e: 'opened', q: m.q });
  });
  /* 앞 일이 남긴 것(보기 액자 표시 · 한 장 요약 · 아르마 창 · 시트 상자)을 걷는다 */
  function clearForNotes() {
    document.body.classList.remove('embed-view', 'op-open');
    ['onePage', 'armaEd', 'armaBox'].forEach(function (id) {
      var el = $(id);
      if (el) el.style.display = 'none';
    });
    var ts = $('teamSheet');
    ts.hidden = true;
    ts.innerHTML = '';
  }
  /* 조우 판 · 몬스터는 GM 만 */
  function openGmTool(q, edit) {
    var isEnc = q.get('enc') || q.get('newenc');
    tab('mon');
    if (!D4EMon.gm()) {
      $('monNote').hidden = false;
      $('monNote').textContent = '제작기에 GM 으로 서명한 브라우저에서만 열 수 있어요.';
      return;
    }
    if (!isEnc)
      return D4EMon.load().then(function () {
        D4EMon.openFor(q.get('mon'), edit);
      });
    D4EEnc.openFor(q.get('enc'), {
      name: q.get('name') || '새 조우',
      fold: q.get('fold') || '',
      plv: +q.get('plv') || 10,
      pn: +q.get('pn') || 4
    });
  }
  async function openNoteSheet(id, embed, edit) {
    var box = $('teamSheet');
    var say = function (t) {
      box.hidden = false;
      box.innerHTML = '<p class="hint">' + esc(t) + '</p>';
    };
    if (embed) {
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
    if (edit) {
      if (teamCanEdit(row)) return teamEditSheet(row);
      return say('이 시트는 주인이나 GM 만 고칠 수 있어요. 제작기에 서명한 브라우저인지 확인해 주세요.');
    }
    await Promise.all([loadShTr(), loadTrPack()]);
    teamOpenSheet(row);
    if (embed) embedFit(id);
  }
  /* 보기 액자: 고치기 · 닫기는 노트 쪽 단추가 맡고, 높이가 바뀔 때마다 노트에 알린다 */
  function embedFit(id) {
    document.body.classList.add('embed-view');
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
        : '새 시트를 만들었어요. 위의 「서명하기」를 먼저 하면 저절로 저장돼요. 다 짜면 「팀에 올리기」를 눌러 주세요'
    );
  }
  /* 노트가 액자를 닫기 전에 부른다. 내 시트는 여기서 바로 올리고, 남은 것이 있으면 그 글을 돌려준다 */
  window.D4ENotes = {
    async unsaved() {
      if (window.D4EEnc && D4EEnc.dirty()) return '조우 판에 저장하지 않은 것이 있어요.';
      if (window.D4EMon && D4EMon.editing()) return '고치던 몬스터를 아직 저장하지 않았어요.';
      if ($('tab-edit').hidden || !cur || !chUnsaved(cur)) return '';
      if (ME.hash && !cur.foreign) await pushCur();
      if (!chUnsaved(cur)) return '';
      if (cur.foreign) return '고친 것을 아직 「팀에 올리기」로 올리지 않았어요.';
      return '아직 제작기에 올라가지 않았어요. 이 브라우저의 제작기에는 남아 있어요.';
    }
  };

