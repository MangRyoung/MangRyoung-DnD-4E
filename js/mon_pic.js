/* 몬스터 그림 한 벌 — 토큰 모양(둥글게 · 네모 · 스탠디)과 스탠딩.
 * 01-01 망령 「4판 제작기 몹/조우에 이미지 넣을때 네모나게 할 수 있는 버튼도 · 지금은 둥글게만 나오잖아 · 스탠디로도 넣을 수 있게 하고 이것저것 다 개선」
 * 몬스터 문서의 칸:
 *   img       둥근 · 네모 토큰이 같이 쓰는 정사각 그림 (예전부터 있던 칸)
 *   imgSd     스탠디 그림 (투명한 정사각, 테두리 없이 그대로 나간다)
 *   imgShape  'round' | 'square' | 'standee' — 없으면 둥글게(예전 몬스터가 보이던 그대로)
 *   imgFull   스탠딩(전신) — 맵툴 토큰의 스탠딩 자리로 나간다
 * 고치기 화면(mon.js)과 조우 판(enc.js)이 같은 칸(panelHtml)과 같은 처리(click · take)를 쓴다. 얻은 그림은 patch = { 칸: 값 } 으로 돌려주고 apply 로 넣는다. */
(function () {
  'use strict';
  var U = window.D4EUtil,
    esc = U.esc;
  var SHAPES = [
    ['round', '둥글게'],
    ['square', '네모'],
    ['standee', '스탠디']
  ];
  var TOKEN_SIZE = 384;
  var FULL_SIDE = 640;
  var SHAPE_KEY = 'd4e_picshape'; /* 마지막으로 고른 모양 — 그림이 없던 몬스터에 처음 넣을 때 그 모양으로 시작 */
  var originals = new WeakMap(); /* 몬스터 → 넣을 때 쓴 원본 그림. 저장하지 않고, 다시 맞추기 · 스탠디 따기가 줄인 그림 대신 쓴다 */

  /* ---------- 읽기 ---------- */
  function shapeOf(m) {
    if (m.imgSd && (m.imgShape === 'standee' || !m.img)) return 'standee';
    return m.imgShape === 'square' ? 'square' : 'round';
  }
  function srcOf(m) {
    return (shapeOf(m) === 'standee' ? m.imgSd : m.img) || '';
  }
  function imgTag(m, cls) {
    var src = srcOf(m);
    return src ? '<img class="' + cls + ' sh-' + shapeOf(m) + '" src="' + esc(src) + '" alt="" draggable="false">' : '';
  }
  /* 조우 판 위 토큰의 배경. 스탠디는 뒤를 칠하지 않는다 */
  function boardBg(m, color) {
    var src = srcOf(m);
    if (!src) return color;
    return shapeOf(m) === 'standee' ? 'url(' + src + ') center/contain no-repeat' : 'url(' + src + ') center/cover ' + color;
  }

  /* ---------- 그림 다루기 ---------- */
  function load(src) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () {
        ok(im);
      };
      im.onerror = function () {
        no(new Error('그림을 읽지 못했어요.'));
      };
      im.src = src;
    });
  }
  function canvasOf(w, h) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    return cv;
  }
  /* 공유 DB 문서에 담기므로 작게. webp 를 못 만드는 브라우저(사파리)는 투명한 곳이 남게 png 로 */
  function encode(cv) {
    var url = cv.toDataURL('image/webp', 0.86);
    return url.indexOf('data:image/webp') === 0 ? url : cv.toDataURL('image/png');
  }
  /* 긴 변을 side 안으로 줄인다(키우지는 않음) */
  function shrink(im, side) {
    var k = Math.min(1, side / Math.max(im.width, im.height)),
      cv = canvasOf(im.width * k, im.height * k),
      x = cv.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(im, 0, 0, cv.width, cv.height);
    return cv;
  }
  /* 투명한 정사각 안에 전체가 보이게 */
  function squared(im) {
    var small = shrink(im, TOKEN_SIZE),
      side = Math.max(small.width, small.height),
      cv = canvasOf(side, side);
    cv.getContext('2d').drawImage(small, (side - small.width) / 2, (side - small.height) / 2);
    return cv;
  }

  /* ---------- 넣기 ---------- */
  function cancelled() {
    var e = new Error('');
    e.cancel = true;
    return e;
  }
  function startShape(m) {
    return m.imgShape || (srcOf(m) ? shapeOf(m) : localStorage.getItem(SHAPE_KEY)) || 'round';
  }
  function patchOf(shape, url) {
    localStorage.setItem(SHAPE_KEY, shape);
    return shape === 'standee' ? { imgShape: shape, imgSd: url } : { imgShape: shape, img: url };
  }
  /* 맞추기 창을 열어 모양과 자리를 고른다 */
  async function fit(m, im, shape) {
    originals.set(m, im);
    var got = await D4ECrop.open(im, { shape: shape, size: TOKEN_SIZE });
    if (!got) throw cancelled();
    return got.frame ? cut(m, 'standee') : patchOf(got.shape, got.url);
  }
  function put(m, file) {
    return D4EMon.loadImg(file).then(function (im) {
      return fit(m, im, startShape(m));
    });
  }
  function original(m) {
    var im = originals.get(m);
    return im ? im.src : m.imgFull || m.img || m.imgSd || '';
  }
  async function cutter(label, src, shape) {
    var got = await (await D4EPicIn.cutter()).open({ label: label, src: src, shape: shape });
    if (!got.length) throw cancelled();
    return got[0];
  }
  /* 포트레이트 따기(배경 지우기 · 스탠디 액자)로. 거기서 이미 맞춘 그림이라 다시 묻지 않는다 */
  async function cut(m, shape) {
    return ready(m, await cutter('몬스터 그림', original(m), shape === 'standee' ? 'stand' : 'square'), shape);
  }
  /* 이미 맞춰 온 그림(따기 창 · 받은 그림 · 토큰 파일)을 묻지 않고 그 모양의 칸에 */
  async function ready(m, file, shape) {
    var im = await D4EMon.loadImg(file);
    return shape === 'standee' ? patchOf(shape, encode(squared(im))) : patchOf(shape, D4EMon.cropAuto(im, TOKEN_SIZE));
  }
  async function full(file) {
    return { imgFull: encode(shrink(await D4EMon.loadImg(file), FULL_SIDE)) };
  }
  /* 둥글게 ↔ 네모는 같은 그림이라 바로. 스탠디는 그림이 따로라, 없으면 지금 그림으로 맞추기 창을 연다 */
  async function reshape(m, shape) {
    var key = shape === 'standee' ? 'imgSd' : 'img';
    if (m[key] || !original(m)) return { imgShape: shape };
    return fit(m, await load(original(m)), shape);
  }
  function apply(m, patch) {
    Object.keys(patch).forEach(function (k) {
      if (patch[k] == null) delete m[k];
      else m[k] = patch[k];
    });
  }
  /* 끌어다 놓기 · 붙여넣기: 스탠딩 칸 위면 스탠딩으로, 그 밖에는 토큰 그림으로 */
  function take(m, file, el) {
    return el && el.closest && el.closest('[data-mpicfull]') ? full(file) : put(m, file);
  }
  /* 「받은 그림」 줄의 칸 */
  var IN_SLOTS = [
    ['tok', '토큰 그림'],
    ['stand', '스탠딩']
  ];
  function putReceived(m, key, file) {
    return key === 'stand' ? full(file) : ready(m, file, startShape(m));
  }
  /* 맵툴 토큰 파일에서 읽은 그림. files = { tok, full } (없으면 null) */
  async function fromToken(m, files) {
    if (files.tok && !srcOf(m)) {
      var im = await D4EMon.loadImg(files.tok);
      if (m.imgShape === 'standee') m.imgSd = encode(squared(im));
      else m.img = D4EMon.cropAuto(im, TOKEN_SIZE);
    }
    if (files.full && !m.imgFull) apply(m, await full(files.full));
  }

  /* ---------- 화면 ---------- */
  function button(act, label, title, ghost) {
    return (
      '<button type="button" class="mini' + (ghost ? ' ghost' : '') + '" data-mpic="' + act + '" title="' + esc(title) + '">' + label + '</button>'
    );
  }
  function shapeSeg(m) {
    var now = m.imgShape || shapeOf(m);
    return (
      '<div class="mpic-seg" role="group" aria-label="토큰 모양">' +
      SHAPES.map(function (s) {
        return (
          '<button type="button" data-mpic="shape.' +
          s[0] +
          '" aria-pressed="' +
          (s[0] === now) +
          '"><i class="mpic-i ' +
          s[0] +
          '" aria-hidden="true"></i>' +
          s[1] +
          '</button>'
        );
      }).join('') +
      '</div>'
    );
  }
  function tokenSlot(m) {
    var src = srcOf(m);
    return (
      '<div class="mf-imgbox sh-' +
      (m.imgShape || shapeOf(m)) +
      (src ? '' : ' none') +
      '" data-mpic="file" title="눌러서 그림 고르기 · 파일을 여기로 끌어다 놓아도 돼요">' +
      (src ? '<img src="' + esc(src) + '" alt="토큰 그림">' : '<span>그림</span>') +
      '</div>'
    );
  }
  function fullSlot(m) {
    return (
      '<div class="mpic-full" data-mpicfull><div class="mpic-fullbox' +
      (m.imgFull ? '' : ' none') +
      '" data-mpic="full" title="스탠딩(전신) 그림 — 눌러서 고르거나 끌어다 놓아요">' +
      (m.imgFull ? '<img src="' + esc(m.imgFull) + '" alt="스탠딩 그림">' : '<span>스탠딩</span>') +
      '</div><div class="mpic-btns">' +
      button('fullcut', '✂', '포트레이트 따기로 배경을 지워 스탠딩으로 넣어요', true) +
      (m.imgFull ? button('fulldel', '빼기', '스탠딩 그림 빼기', true) : '') +
      '</div></div>'
    );
  }
  /* all 이면(조우 판) 「모두 이 모양으로」 단추까지 */
  function panelHtml(m, all) {
    var has = !!srcOf(m);
    return (
      '<div class="mpic">' +
      tokenSlot(m) +
      '<div class="mpic-body"><div class="mpic-btns">' +
      shapeSeg(m) +
      (all ? button('all', '모두 이 모양으로', '이 조우의 모든 몬스터를 같은 모양으로(스탠디는 스탠디 그림이 있는 것만)', true) : '') +
      '</div><div class="mpic-btns">' +
      button('file', has ? '그림 바꾸기' : '그림 넣기', '파일에서 고르고, 모양과 보일 곳을 맞춰요') +
      (has ? button('refit', '다시 맞추기', '보일 곳과 크기를 다시 맞춰요', true) : '') +
      button('cut', '✂ 따기', '포트레이트 따기를 열어 배경을 지우거나 스탠디 액자를 씌워요', true) +
      button('url', '주소로', '그림 주소(https://…)를 적어 넣어요', true) +
      (has ? button('del', '빼기', '지금 모양의 그림 빼기', true) : '') +
      '</div><p class="hint">파일을 끌어다 놓거나 <b>Ctrl+V</b> 로 붙여 넣어도 돼요. 스탠딩 칸 위에서 하면 스탠딩으로 들어가요.</p></div>' +
      fullSlot(m) +
      '</div>'
    );
  }

  /* ---------- 누르기 ---------- */
  function chooseFile() {
    return new Promise(function (ok, no) {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.hidden = true;
      inp.addEventListener('change', function () {
        inp.remove();
        ok(inp.files[0]);
      });
      inp.addEventListener('cancel', function () {
        inp.remove();
        no(cancelled());
      });
      document.body.appendChild(inp);
      inp.click();
    });
  }
  function dropPatch(m) {
    return shapeOf(m) === 'standee' ? { imgSd: null, imgShape: null } : { img: null };
  }
  var ACTS = {
    file: async function (m) {
      return put(m, await chooseFile());
    },
    refit: async function (m) {
      var old = originals.get(m);
      return fit(m, old || (await load(srcOf(m))), m.imgShape || shapeOf(m));
    },
    cut: function (m) {
      return cut(m, startShape(m));
    },
    url: async function (m) {
      var url = (prompt('그림 주소를 적어 주세요 (https://…)', '') || '').trim();
      if (!url) throw cancelled();
      return put(m, await D4EMon.urlFile(url));
    },
    del: async function (m) {
      originals.delete(m);
      return dropPatch(m);
    },
    full: async function () {
      return full(await chooseFile());
    },
    fullcut: async function (m) {
      return full(await cutter('스탠딩', m.imgFull || original(m), 'fit'));
    },
    fulldel: async function () {
      return { imgFull: null };
    }
  };
  /* 칸의 단추를 눌렀으면 처리하고 true. give(patch) 가 몬스터에 넣고 다시 그린다 · all(shape) 은 조우 판의 「모두 이 모양으로」 */
  function click(ev, m, give, all) {
    var b = ev.target.closest('[data-mpic]');
    if (!b) return false;
    var act = b.getAttribute('data-mpic');
    if (act === 'all') {
      all(m.imgShape || shapeOf(m));
      return true;
    }
    var run = act.indexOf('shape.') === 0 ? reshape(m, act.slice(6)) : ACTS[act](m);
    run.then(give).catch(D4EMon.imgFail);
    return true;
  }

  /* ---------- 맵툴 토큰 그림 ---------- */
  function outline(x, shape, n, inset) {
    x.beginPath();
    if (shape === 'square') x.rect(inset, inset, n - inset * 2, n - inset * 2);
    else x.arc(n / 2, n / 2, n / 2 - inset, 0, 7);
  }
  function drawLetter(x, m, n) {
    x.fillStyle = '#fff';
    x.font = 'bold ' + Math.round(n * 0.47) + 'px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(
      String(m.n || '?')
        .trim()
        .charAt(0),
      n / 2,
      n * 0.53
    );
  }
  function drawFramed(x, m, im, n) {
    var shape = shapeOf(m);
    x.save();
    outline(x, shape, n, n / 64);
    x.clip();
    x.fillStyle = D4EMon.ROLE_COL[m.role] || '#555';
    x.fillRect(0, 0, n, n);
    if (im) {
      var s = Math.min(im.width, im.height);
      x.drawImage(im, (im.width - s) / 2, 0, s, s, 0, 0, n, n);
    } else drawLetter(x, m, n);
    x.restore();
    x.lineWidth = n * 0.039;
    x.strokeStyle = m.tier === 'Solo' ? '#d4af37' : m.tier === 'Elite' ? '#c0c0c0' : '#222';
    outline(x, shape, n, n * 0.0274);
    x.stroke();
  }
  /* 고른 모양대로: 둥글게 · 네모는 등급 색 테두리, 스탠디는 그림 그대로, 그림이 없으면 역할 색에 이름 첫 글자 */
  async function tokenPng(m) {
    var im = srcOf(m) ? await load(srcOf(m)).catch(function () {}) : null,
      n = im ? Math.max(256, Math.min(512, im.width, im.height)) : 256,
      cv = canvasOf(n, n),
      x = cv.getContext('2d');
    x.imageSmoothingQuality = 'high';
    if (im && shapeOf(m) === 'standee') x.drawImage(im, 0, 0, n, n);
    else drawFramed(x, m, im, n);
    var blob = await new Promise(function (ok) {
      cv.toBlob(ok, 'image/png');
    });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w: n, h: n };
  }
  /* 토큰의 스탠딩 자리에 실을 그림 { hash, bytes } (없으면 null) */
  async function fullAsset(m) {
    var bytes = m.imgFull ? await D4EMt.pngOf(m.imgFull) : null;
    return bytes ? { hash: D4EMt.md5(bytes), bytes: bytes } : null;
  }

  window.D4EMonPic = {
    SLOTS: IN_SLOTS,
    shapeOf: shapeOf,
    srcOf: srcOf,
    imgTag: imgTag,
    boardBg: boardBg,
    outline: outline,
    apply: apply,
    take: take,
    putReceived: putReceived,
    fromToken: fromToken,
    panelHtml: panelHtml,
    click: click,
    tokenPng: tokenPng,
    fullAsset: fullAsset
  };
})();
