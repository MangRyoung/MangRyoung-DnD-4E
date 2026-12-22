/* 아르마만 맵툴로 보내기 (12-22 망령 「그걸 맵툴에 반영하는 것도 그렇고」): 시트를 통째로 다시 뽑지 않고, 팀 PC 토큰의 아르마 가방만 새로 맞춘다.
   글은 js/mt.js armaPasteText 가 만들고(파워 수치는 캐릭터마다 달라 PC 마다 한 벌), 맵툴의 「시트 불러오기」 창(Lib:4E sheet_see → ar_take)이 받는다 —
   새 아르마는 가방에 더하고, 내용이 바뀐 것은 바꾸고, 낀 것 · HP · 쓴 파워는 그대로 둔다 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  function boxOf() {
    var box = document.getElementById('armaSend');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'armaSend';
    box.className = 'mtbox';
    box.addEventListener('click', function (ev) {
      if (ev.target.getAttribute('data-as') === 'x' || ev.target === box) box.style.display = 'none';
    });
    document.body.appendChild(box);
    return box;
  }
  function html(teamName, body) {
    return (
      D4EArmaKind.term(
        '<div class="mtin" style="max-width:560px"><button class="mtx" data-as="x" aria-label="닫기">×</button><h3>아르마를 맵툴로 보내기</h3><p class="hint">「'
      ) +
      esc(teamName) +
      D4EArmaKind.term('」 팀 토큰의 아르마 가방만 새로 맞춰요. 낀 아르마 · HP · 쓴 파워는 그대로예요.</p>') +
      body +
      '</div>'
    );
  }
  function readyHtml(r) {
    return (
      '<p><b>' +
      esc(r.names.join(' · ')) +
      D4EArmaKind.term('</b><br><span class="hint">아르마 ') +
      r.count +
      '개씩 실려요</span></p><button data-as="copy">글 복사</button> <span class="hint" data-as-msg></span>' +
      '<ol class="as-steps"><li>「글 복사」를 눌러요.</li><li>맵툴에서 PC 토큰이 있는 맵을 열고, 캠페인 창의 「시트 불러오기」를 눌러요.</li><li>붙여 넣으면(Ctrl+V) 새로 생기는 것과 바뀌는 것이 보여요. 「적용」을 누르면 끝이에요.</li></ol>'
    );
  }
  function copy(box, text) {
    var msg = box.querySelector('[data-as-msg]');
    navigator.clipboard.writeText(text).then(
      function () {
        msg.textContent = '복사했어요 — 맵툴에 붙여 넣으세요';
      },
      function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        box.firstChild.appendChild(ta);
        ta.select();
        msg.textContent = '자동 복사가 막혀서 글을 아래에 띄웠어요. 직접 복사해 주세요.';
      }
    );
  }
  async function open(team) {
    var box = boxOf(),
      name = (D4EHouse.teams()[team] || {}).name || '';
    box.innerHTML = html(name, '<p class="hint">팀 시트를 읽는 중…</p>');
    box.style.display = 'flex';
    try {
      var r = await D4EMt.armaPasteText(team);
      box.innerHTML = html(name, r.names.length ? readyHtml(r) : '<p>이 팀에 올라온 시트가 없어요.</p>');
      if (r.names.length)
        box.querySelector('[data-as="copy"]').onclick = function () {
          copy(box, r.text);
        };
    } catch (err) {
      box.innerHTML = html(name, '<p class="bad">읽지 못했어요: ' + esc(err.message) + '</p>');
    }
  }
  window.D4EArmaSend = { open: open };
})();
