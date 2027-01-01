  /* ── 조각 10_picin.js — 「포트레이트」 탭 위의 받은 그림 · 한 번에 따기 ── */
  /* 12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」: 업로더의 「받은 그림」 · 「토큰 · 초상 · 스탠딩 한 번에」 를 그림 탭에. 보관함 · 자르기 창은 js/pic_in.js */
  var PIC_MAIN = [
    ['tok', '토큰'],
    ['face', '초상'],
    ['stand', '스탠딩'],
    ['cut', '컷신']
  ];
  var PIC_FORMS = D4EForms.KEYS.map(function (k, i) {
    return [k, '폼 ' + (i + 1)];
  });
  var PIC_SLOTS = PIC_MAIN.concat(PIC_FORMS, [['port', '포트']]);
  function picSlotName(kind) {
    var slot = PIC_SLOTS.filter(function (s) {
      return s[0] === kind;
    })[0];
    return slot ? slot[1] : '그림';
  }
  /* 그림 파일을 지금 연 캐릭터의 그 칸에. 다 넣고 화면을 다시 그린 뒤에 끝난다 */
  function picPut(kind, file) {
    return new Promise(function (ok) {
      if (kind === 'tok') window.D4EImg.setTok(file, ok);
      else if (kind === 'port') window.D4EImg.setPort(file, ok);
      else window.D4EImg.set(kind, file, ok);
    });
  }
  function picDone(keys) {
    if (keys.length) toast(keys.map(picSlotName).join(' · ') + '에 넣었어요');
  }
  async function picCutSet() {
    var who = cur,
      put = [];
    try {
      var got = await D4EPicIn.cutSet(cur.stand || cur.port || cur.tok || '');
      for (var i = 0; i < got.length && cur === who; i++) {
        await picPut(got[i].key, got[i].file);
        put.push(got[i].key);
      }
      picDone(put);
    } catch (e) {
      toast(e.message, true);
    }
  }
  /* 12-25 망령 「UI / 기능 / 조작 모두 재검토해서 개선」: 그림 칸마다 끌어다 놓기 · Ctrl+V (업로더처럼). root = 그림 칸이 든 상자 */
  function picWireDrops(root) {
    [].forEach.call(root.querySelectorAll('div[data-imgpick],div[data-formpick]'), function (zone) {
      var kind = zone.getAttribute('data-imgpick') || zone.getAttribute('data-formpick');
      D4EPicIn.dropZone(zone, function (file) {
        picPut(kind, file).then(function () {
          picDone([kind]);
        });
      });
    });
  }
  function picInBox() {
    var el = document.createElement('div');
    el.innerHTML =
      '<div class="hbpick picin-bar"><button class="mini" data-picset>✂ 그림 하나로 토큰 · 초상 · 스탠딩 한 번에</button>' +
      '<p class="hint">칸에 그림 파일을 끌어다 놓거나, 칸에 마우스를 올리고 <b>Ctrl+V</b> 로 붙여 넣어도 돼요. 업로더 · 포트레이트 따기에서 「웹툴로 보내기」 한 그림은 여기에 「받은 그림」으로 떠요.</p></div>';
    el.querySelector('[data-picset]').onclick = picCutSet;
    el.appendChild(D4EPicIn.strip({ slots: PIC_MAIN, more: PIC_FORMS, put: picPut, done: picDone, drag: true, shown: picInShown }));
    return el;
  }
  /* 12-25 망령 「여기를 클릭하면 그냥 생 파일 올리게 하는게 아니라 저 기능 ui랑 연동되는 뭐가 나와야지」: 시트 머리의 포트 · 토큰을 누르면 뜨는 작은 창.
   * 잘라서 넣기 · 받은 그림 · 파일 그대로 · 포트레이트 탭으로 가기. kind = 'port' | 'tok' */
  var PIC_MENU = [
    ['cut', '✂ 잘라서 넣기', '포트레이트 따기 창에서 자르고 바로 넣어요'],
    ['file', '파일 그대로 넣기', ''],
    ['tab', '포트레이트 탭 열기', '토큰 · 초상 · 스탠딩 · 컷신 · 폼을 한곳에서']
  ];
  function picMenuClose() {
    var old = document.querySelector('.picmenu');
    if (old) old.remove();
    document.removeEventListener('pointerdown', picMenuAway, true);
    document.removeEventListener('keydown', picMenuKey);
  }
  function picMenuAway(ev) {
    if (!ev.target.closest('.picmenu')) picMenuClose();
  }
  function picMenuKey(ev) {
    if (ev.key === 'Escape') picMenuClose();
  }
  function picMenuDo(act, kind) {
    picMenuClose();
    if (act === 'cut') cutImg(kind);
    if (act === 'file') $(kind === 'tok' ? 'tokFile' : 'portFile').click();
    if (act === 'tab') openPicTab();
  }
  /* 뜨는 메뉴를 anchor 아래에 놓는다(그림 메뉴 · 패시브 메뉴가 같이 쓴다). 바깥을 누르거나 Esc 면 닫힌다 */
  function popOpen(box, anchor) {
    var at = anchor.getBoundingClientRect();
    document.body.appendChild(box);
    box.style.top = Math.min(window.scrollY + at.bottom + 6, window.scrollY + window.innerHeight - box.offsetHeight - 8) + 'px';
    box.style.left =
      Math.max(8, Math.min(window.scrollX + at.left, window.scrollX + document.documentElement.clientWidth - box.offsetWidth - 8)) + 'px';
    document.addEventListener('pointerdown', picMenuAway, true);
    document.addEventListener('keydown', picMenuKey);
    box.querySelector('button').focus();
  }
  function picMenu(kind, anchor) {
    picMenuClose();
    var box = document.createElement('div');
    box.className = 'picmenu';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', picSlotName(kind) + ' 그림 넣기');
    box.innerHTML =
      '<b>' +
      esc(picSlotName(kind)) +
      ' 그림 넣기</b>' +
      PIC_MENU.map(function (m) {
        return '<button class="mini" data-picdo="' + m[0] + '">' + esc(m[1]) + (m[2] ? '<small>' + esc(m[2]) + '</small>' : '') + '</button>';
      }).join('');
    box.onclick = function (ev) {
      var b = ev.target.closest('[data-picdo]');
      if (b) picMenuDo(b.getAttribute('data-picdo'), kind);
    };
    box.appendChild(
      D4EPicIn.strip({
        slots: [[kind, '여기에']],
        put: picPut,
        done: function (keys) {
          picMenuClose();
          picDone(keys);
        }
      })
    );
    popOpen(box, anchor);
  }
  function openPicTab() {
    picInJump = true;
    buildTab = 'img';
    localStorage.setItem('d4e_btab', buildTab);
    $('selects').closest('details').open = true;
    renderSelects();
  }
  /* 12-25 망령 「탭 만들어서 그냥 포트 따고 bgm 올리고 할 수 있는 곳도 있어야 할거 아냐」: 「업로더」 탭.
   * 웹툴 저장소의 업로더 장(포트레이트 따기 · BGM · 파일 올리기 · 받은 것)을 그대로 띄운다 — 세션 노트의 업로더 탭과 같은 장. 처음 열 때 한 번만 부른다 */
  var UP_PAGE = '/oremas/cutter/index.html?tool=d4e&v=202701011840ib';
  function openUpTab() {
    if (!$('upFrame').getAttribute('src')) $('upFrame').src = UP_PAGE;
  }
  /* ?inbox=1 로 들어왔으면 받은 그림 줄이 보이는 자리로 한 번 내려간다 */
  var picInJump = false;
  function picInShown(el) {
    if (!picInJump) return;
    picInJump = false;
    el.scrollIntoView({ block: 'center' });
  }
  function openPicIn() {
    picInJump = true;
    buildTab = 'img';
    $('selects').closest('details').open = true; /* 좁은 화면에서는 「고르기」가 접혀 있다 */
    tab('edit'); /* 주소 인자로 온 일은 첫 화면을 스스로 편다(20_req_start) */
  }
