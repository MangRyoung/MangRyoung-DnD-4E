/* 조우 기믹 메모 → 맵툴 메모 토큰 (12-23 망령 「몹 토큰도 토큰이고 조우제작기에 저런 기믹 메모를 적어놓을 수 있어야겠다」)
 * 조우 메모의 [기믹 …] · [공개 기믹 …] 항목(enc_memo.js 가 읽음)을 맵툴 맵의 토큰 둘에 단추로 싣는다:
 *   「조우 기믹」      토큰 층 · 모두가 주인 — PL 도 누르는 단추. 맵툴의 「공개로 바꾸기」 가 단추를 옮겨 올 자리라 공개 메모가 없어도 놓는다
 *   「조우 기믹 (GM)」 GM 층 · 속성 gk_hid = 1 — GM 만 보는 단추
 * 단추 글은 Lib:4E 의 gk_show 한 줄 호출(자료 {t, s, c, ck, pw 발동} 를 base64 로)이다. 이 꼴을 바꾸면 Lib:4E 의 gk_show · gk_put 도 같이 본다. */
(function () {
  'use strict';
  var GROUP = '1-9. Special',
    PUBLIC = '조우 기믹',
    HIDDEN = '조우 기믹 (GM)';

  var VS_MT = { AC: 'AC', Fortitude: 'Fort', Reflex: 'Ref', Will: 'Will', '확정': '확정' };
  /* 12-23 망령 「이 기믹은 자동화 추천 … 훨씬 쓰기 편하게」: 공격 줄 · 자동화 구문이 있는 기믹은 「발동」 자료를 같이 싣는다.
   * Lib:4E 의 gk_fire 가 atk_core 에 그대로 넘기는 꼴(pw_use 가 만드는 것과 같은 칸) — 고정 명중이라 쓰는 토큰의 수치는 안 붙는다.
   * 주사위 없는 피해(「피해 5」)는 맵툴이 주사위가 있어야 굴리므로 1d1 + (N - 1) 로. lv = 구문의 식(레벨)에 넣을 일행 레벨 */
  function firePower(g, lv) {
    var a = g.atk,
      d = a && a.dmg ? D4EArmaAtk.parseDmg(a.dmg) : null,
      ops = D4EFx.compile(D4EFx.parse(g.fx.join('\n'), !!a).ops, { str: 0, con: 0, dex: 0, int: 0, wis: 0, cha: 0, lv: lv });
    if (!a && !ops.length) return null;
    var flat = d ? d.flat || 0 : 0,
      dice = !d ? '' : d.n ? d.n + 'd' + d.die : '1d1',
      plus = d && !d.n ? flat - 1 : flat;
    return {
      n: g.t,
      k: a ? D4EArmaAtk.typesKo(a) : '',
      kw: a ? D4EArmaAtk.typesKo(a) : '',
      u: 0,
      act: '',
      rng: a ? a.rng || '' : '',
      tgt: a ? a.tgt || '한 개체' : '',
      eff: a ? '' : g.s,
      hit: a && d ? '피해 ' + a.dmg : '',
      miss: a && a.half ? '피해 절반' : '',
      vs: a ? VS_MT[a.vs] : '',
      ab: a ? a.hit : 0,
      ah: 'fix',
      dx: dice + (dice && plus ? (plus > 0 ? '+' : '') + plus : ''),
      dm: 0,
      crit: '0',
      half: a && a.half ? 1 : 0,
      dty: a ? D4EArmaAtk.typesKo(a) : '',
      mob: 1,
      fx: ops,
      ft: ops.some(function (x) {
        return x.to === 't';
      })
        ? 1
        : 0
    };
  }

  function memoButton(g, lv) {
    var U = window.D4EMt,
      pw = firePower(g, lv),
      pay = U.packText(Object.assign({ t: g.t, s: g.s, c: 'stone', ck: g.ck }, pw ? { pw: pw } : {}));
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
      d = {
        name: name,
        label: '',
        props: pub ? {} : { gk_hid: '1' },
        macros: list.map(function (g) {
          return memoButton(g, o.lv);
        }),
        fresh: true
      };
    return {
      id: id,
      hash: hash,
      bytes: img.bytes,
      name: name,
      xml: asMemoToken(D4EMon.packTokenXml(d, img, hash, { id: id, x: o.x, y: o.y, z: o.z, size: 1 }), pub)
    };
  }

  /* 조우 메모 → 맵에 놓을 토큰 조각들. 기믹이 없으면 빈 목록. o = {x, y 공개 토큰 자리(GM 것은 그 한 칸 아래), cell, z, lv 일행 레벨} */
  async function parts(note, o) {
    var all = D4EEncMemo.gimmicks(note);
    if (!all.length) return [];
    var pick = function (pub) {
      return all.filter(function (g) {
        return g.pub === pub;
      });
    };
    return [await memoPart(pick(true), true, o), await memoPart(pick(false), false, { x: o.x, y: o.y + o.cell, z: o.z + 1, lv: o.lv })];
  }

  window.D4EEncGim = { parts: parts };
})();
