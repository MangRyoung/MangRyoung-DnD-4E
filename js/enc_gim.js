/* 조우 기믹 메모 → 맵툴 메모 토큰 (12-23 망령 「몹 토큰도 토큰이고 조우제작기에 저런 기믹 메모를 적어놓을 수 있어야겠다」)
 * 조우 메모의 [기믹 …] · [공개 기믹 …] 항목(enc_memo.js 가 읽음)을 맵툴 맵의 토큰 둘에 단추로 싣는다:
 *   「조우 기믹」      토큰 층 · 모두가 주인 — PL 도 누르는 단추. 맵툴의 「공개로 바꾸기」 가 단추를 옮겨 올 자리라 공개 메모가 없어도 놓는다
 *   「조우 기믹 (GM)」 GM 층 · 속성 gk_hid = 1 — GM 만 보는 단추
 * 단추 글은 Lib:4E 의 gk_show 한 줄 호출(자료 {t, s, c, ck} 를 base64 로)이다. 이 꼴을 바꾸면 Lib:4E 의 gk_show · gk_put 도 같이 본다. */
(function () {
  'use strict';
  var GROUP = '1-9. Special',
    PUBLIC = '조우 기믹',
    HIDDEN = '조우 기믹 (GM)';

  function memoButton(g) {
    var U = window.D4EMt,
      pay = U.packText({ t: g.t, s: g.s, c: 'stone', ck: g.ck });
    return {
      label: g.t,
      group: GROUP,
      color: g.pub ? 'default' : 'gray',
      font: g.pub ? 'default' : 'white',
      sort: '',
      command: '[h, macro("gk_show@Lib:4E"): "' + pay + '"]',
      tip: '<html>' + D4EUtil.esc(g.s).replace(/\n/g, '<br>') + '</html>'
    };
  }

  /* 토큰 그림: 느낌표 든 둥근 판. 공개는 상아 바탕, GM 것은 어두운 바탕 */
  function icon(pub) {
    return new Promise(function (ok) {
      var cv = document.createElement('canvas');
      cv.width = cv.height = 256;
      var x = cv.getContext('2d');
      x.fillStyle = pub ? '#f3ecdc' : '#3b342b';
      x.beginPath();
      x.arc(128, 128, 120, 0, 7);
      x.fill();
      x.lineWidth = 10;
      x.strokeStyle = '#8a6a3a';
      x.stroke();
      x.fillStyle = pub ? '#8a2b22' : '#e8d9b5';
      x.font = 'bold 170px sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('!', 128, 138);
      cv.toBlob(function (b) {
        b.arrayBuffer().then(function (ab) {
          ok({ bytes: new Uint8Array(ab), w: 256, h: 256 });
        });
      }, 'image/png');
    });
  }

  /* 몬스터 틀로 만든 토큰을 메모 토큰 꼴로: 공격 대상 창에 안 뜨게 속성 꼴 Basic · 시야 없음, 공개는 모두가 주인, GM 것은 GM 층 */
  function asMemoToken(xml, pub) {
    return xml
      .replace('<propertyType>Monster</propertyType>', '<propertyType>Basic</propertyType>')
      .replace('<hasSight>true</hasSight>', '<hasSight>false</hasSight>')
      .replace('<ownerType>0</ownerType>', '<ownerType>' + (pub ? 1 : 0) + '</ownerType>')
      .replace('<layer>TOKEN</layer>', '<layer>' + (pub ? 'TOKEN' : 'GM') + '</layer>');
  }

  async function memoPart(list, pub, o) {
    var U = window.D4EMt,
      img = await icon(pub),
      hash = U.md5(img.bytes),
      id = U.guid(),
      name = pub ? PUBLIC : HIDDEN,
      d = { name: name, label: '', props: pub ? {} : { gk_hid: '1' }, macros: list.map(memoButton), fresh: true };
    return {
      id: id,
      hash: hash,
      bytes: img.bytes,
      name: name,
      xml: asMemoToken(D4EMon.packTokenXml(d, img, hash, { id: id, x: o.x, y: o.y, z: o.z, size: 1 }), pub)
    };
  }

  /* 조우 메모 → 맵에 놓을 토큰 조각들. 기믹이 없으면 빈 목록. o = {x, y 공개 토큰 자리(GM 것은 그 한 칸 아래), cell, z} */
  async function parts(note, o) {
    var all = D4EEncMemo.gimmicks(note);
    if (!all.length) return [];
    var pick = function (pub) {
      return all.filter(function (g) {
        return g.pub === pub;
      });
    };
    return [await memoPart(pick(true), true, o), await memoPart(pick(false), false, { x: o.x, y: o.y + o.cell, z: o.z + 1 })];
  }

  window.D4EEncGim = { parts: parts };
})();
