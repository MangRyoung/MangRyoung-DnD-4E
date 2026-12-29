  /* ── 조각 20_from_notes.js — 세션 노트에서 들어오기 ── */
  /* ---------- 세션 노트에서 들어오기 ----------
     12-16 망령 「세션 노트 4판 버전도 만들자. 이건 제작기랑 연동되도록」 · 「세션 노트에서 캐릭터 시트나 조우 판 수정도 가능한거겠지?」
     노트(mangketmon-notes · js/d4_*.js)가 쓰는 주소. &embed=1 이면 머리 · 탭 없이 그 화면만(노트 안의 액자), 없으면 보통 새 탭.
       ?sheet=<시트 id>                 그 시트 보기 · &edit=1 이면 바로 고치기
       ?newch=1&team=&set=&name=        그 팀의 새 시트
       ?enc=<조우 id>                   조우 판 · ?newenc=1&fold=&name=&plv=&pn= 새 조우
       ?inbox=1                        받은 그림 넣기(웹툴 보내기 창의 「4판 제작기」 단추 · 12-25) — 내 캐릭터의 그림 탭을 편다
       ?mon=<몬스터 id>[&edit=1]        몬스터 · ?newmon=1 새 몬스터
       ?arma=<아르마 id>|new|quick|kinds[&set=] 아르마 고치기 · 새 아르마 · 여러 개 등록 · 분류 고치기(GM, 12-19 · 12-22) — 저장하면 kind dnd4e_house
     저장하면 js/share.js 가 노트에 알리고({d4e:'saved'|'deleted', kind, id}), 닫기 전에 노트가 D4ENotes 로 안 저장한 것을 묻는다.
     창 없이 부르는 일: D4ENotes.arma(시트 id, 할 일) — 노트가 자기 화면에서 아르마를 끼고 뺀다(아래 noteArma) */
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
        if (embed) hideTabs();
        openNoteArma(q.get('arma'), q.get('set') || '');
      };
    if (q.get('inbox')) return openPicIn;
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
    ['onePage', 'armaEd', 'armaBox', 'armaQuick', 'armaKind'].forEach(function (id) {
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
    if (!isEnc) D4EEnc.showList();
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
  /* 액자에서 탭 화면을 모두 걷는다 */
  function hideTabs() {
    ['edit', 'house', 'data', 'req', 'mon', 'team'].forEach(function (t) {
      $('tab-' + t).hidden = true;
    });
  }
  async function openNoteSheet(id, embed, edit) {
    var box = $('teamSheet');
    var say = function (t) {
      box.hidden = false;
      box.innerHTML = '<p class="hint">' + esc(t) + '</p>';
    };
    if (embed) {
      hideTabs();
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
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 노트는 자기 화면에서 아르마를 끼고 빼고, 계산(수치 · 요약)과 저장만 숨겨 둔 이 제작기가 한다.
     x 가 없으면 지금 모양만, 있으면 ARMA_OPS 의 일을 하고 올린 뒤 {can 고칠 수 있나, model 아르마 칸, sum 새 요약}.
     trusted = 노트가 그 자리 주인 · GM 인지 확인함(노트는 이야기 칸도 같은 권한으로 바로 쓴다) — 아니면 이 브라우저의 제작기 서명으로 본다 */
  async function noteArma(id, x, trusted) {
    for (var i = 0; i < 120 && !db; i++) await new Promise(sleepTick);
    if (!db) throw new Error('룰 데이터를 아직 못 읽었어요');
    var row = await D4EShare.get(id);
    if (!row) throw new Error('이 시트가 제작기에 없어요');
    var can = !!trusted || teamCanEdit(row),
      d = row.data || {};
    if (x) {
      if (!can) throw new Error('이 시트는 주인이나 GM 만 고칠 수 있어요. 제작기에 서명한 브라우저인지 확인해 주세요.');
      d.eq = JSON.parse(JSON.stringify(d.eq || {}));
      var err = armaOp(teamBuilt(row).ch, x);
      if (err) throw new Error(err);
      d.equip = equipIds(d.eq);
      var bb = teamBuilt(row);
      d.sum = summary(bb.ch, bb.r);
      d.at = Date.now();
      await D4EShare.put(id, d);
      noteArmaLocal(id, d);
    }
    return { can: can, model: armaModel(teamBuilt(row).ch, trusted), sum: d.sum };
  }
  function sleepTick(ok) {
    setTimeout(ok, 500);
  }
  /* 이 브라우저에 같은 시트가 있으면 맞춰 둔다 — 그대로 두면 다음 저장이 옛 아르마로 덮는다 */
  function noteArmaLocal(id, d) {
    var c = chars[id];
    if (!c) return;
    var clean = !chUnsaved(c);
    c.eq = JSON.parse(JSON.stringify(d.eq));
    c.equip = d.equip.slice();
    if (clean && c.foreign) markForeign(c, d.at);
    else if (clean) c.mt = c.sy = d.at;
    SNAP[id] = sig(c);
    saveRaw();
    if (c === cur) rebuild();
  }
  /* 노트가 액자를 닫기 전에 부른다. 내 시트는 여기서 바로 올리고, 남은 것이 있으면 그 글을 돌려준다 */
  window.D4ENotes = {
    arma: noteArma,
    /* 노트 자기 화면의 상자에 아르마 고치는 칸을 그린다 — 칸 · 검사 · 그림 올리기 · 저장은 js/arma.js 하나(D4EArma.mount) */
    armaEdit: function (box, el, opts) {
      D4EArma.mount(box, el, opts);
    },
    armaDrop: function (id) {
      return D4EHouse.dropEl(id);
    },
    /* 12-22 분류: 노트의 아르마 DB 거르기도 제작기와 같은 규칙으로 → {n 이름, c 색} */
    armaKind: function (el) {
      var k = D4EArma.kindOf(el);
      return { n: k, c: D4EArma.kindColor(k) };
    },
    armaKinds: function () {
      return D4EArmaKind.list();
    },
    /* 12-19 망령 「아르마 ui 디자인도 이거보단 더 개선하고」: 노트 자료 탭의 아르마 한 장도 제작기와 같은 카드로 */
    armaCard: function (doc, el, o) {
      D4EArma.useCss(doc);
      return D4EArmaCard.html(el, o);
    },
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

