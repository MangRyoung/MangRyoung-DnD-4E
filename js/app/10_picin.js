  /* ── 조각 10_picin.js — 「토큰 · 초상 · 스탠딩 · 컷신」 탭 위의 받은 그림 · 한 번에 따기 ── */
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
  var PIC_SLOTS = PIC_MAIN.concat(PIC_FORMS);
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
