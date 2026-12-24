  /* ── 조각 10_picin.js — 「토큰 · 초상 · 스탠딩 · 컷신」 탭 위의 받은 그림 · 한 번에 따기 ── */
  /* 12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」: 업로더의 「받은 그림」 · 「토큰 · 초상 · 스탠딩 한 번에」 를 그림 탭에. 보관함 · 자르기 창은 js/pic_in.js */
  var PIC_SLOTS = [
    ['tok', '토큰'],
    ['face', '초상'],
    ['stand', '스탠딩'],
    ['cut', '컷신']
  ].concat(
    D4EForms.KEYS.map(function (k, i) {
      return [k, '폼 ' + (i + 1)];
    })
  );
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
  async function picCutSet() {
    var who = cur;
    try {
      var got = await D4EPicIn.cutSet(cur.stand || cur.port || cur.tok || '');
      for (var i = 0; i < got.length && cur === who; i++) await picPut(got[i].key, got[i].file);
    } catch (e) {
      toast(e.message, true);
    }
  }
  function picInBox() {
    var el = document.createElement('div');
    el.innerHTML =
      '<div class="hbpick"><button class="mini" data-picset>✂ 그림 하나로 토큰 · 초상 · 스탠딩 한 번에 따기</button> <span class="hint">자르기 창 오른쪽 「자주 쓰는 설정」에서 체크한 모양대로 세 칸에 한꺼번에 들어가요.</span></div>';
    el.querySelector('[data-picset]').onclick = picCutSet;
    el.appendChild(D4EPicIn.strip({ slots: PIC_SLOTS, put: picPut, shown: picInShown }));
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
    if (res) renderSelects();
  }
