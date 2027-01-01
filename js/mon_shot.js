/* 몬스터 스탯을 PNG 한 장으로: 보는 화면 · 조우 판의 「스탯 PNG」 와 조우 메뉴의 「몬스터 스탯 모두」 가 같이 쓴다.
 * 01-01 망령 「몹 스텟시트 png 이미지 한장으로 뽑는 기능 같은것도」: 스탯 카드(D4EMon.block)를 그대로 그려 미리 보기 창에 띄우고 받거나 복사한다.
 * 긴 카드는 두 단으로 나누고, 스탠딩 그림(imgFull)이 있으면 왼쪽에 세운다. 여럿이면 카드를 단에 나눠 담아 한 장으로 만든다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var KEEP = 'd4e_monshot';
  var CARD_W = 640;
  /* 이보다 길면 두 단으로 */
  var LONG = 1000;
  var ART_W = 220;
  var ART_H = 460;
  /* 고르는 칸 [열쇠, 이름, 그 내용이 있는 몬스터인가] */
  var OPTIONS = [
    [
      'art',
      '스탠딩 그림',
      function (m) {
        return !!m.imgFull;
      }
    ],
    [
      'fx',
      '자동화 줄',
      function (m) {
        return !!(m.pw || []).length;
      }
    ],
    [
      'note',
      '메모',
      function (m) {
        return !!m.note;
      }
    ]
  ];
  var state = null;

  function readKeep() {
    try {
      return Object.assign({ art: true, fx: true, note: true }, JSON.parse(localStorage.getItem(KEEP) || '{}'));
    } catch (e) {
      return { art: true, fx: true, note: true };
    }
  }

  /* 그리는 도구가 object-fit 을 모르므로 정사각이 아닌 그림은 미리 잘라(스탠디는 여백을 둬) 둔다 */
  function squareOff(im) {
    var w = im.naturalWidth;
    var h = im.naturalHeight;
    if (!w || w === h) return;
    var whole = im.classList.contains('sh-standee');
    var side = whole ? Math.max(w, h) : Math.min(w, h);
    var cv = document.createElement('canvas');
    cv.width = cv.height = side;
    cv.getContext('2d').drawImage(im, (side - w) / 2, (side - h) / 2);
    im.src = cv.toDataURL('image/png');
    return im.decode();
  }
  function fitArt(im) {
    var k = Math.min((ART_W - 20) / im.naturalWidth, ART_H / im.naturalHeight);
    im.style.width = im.naturalWidth * k + 'px';
    im.style.height = im.naturalHeight * k + 'px';
  }

  function cardHtml(m, set) {
    var one = Object.assign({}, m, set.note ? {} : { note: '' });
    var art = set.art && m.imgFull;
    return (
      '<div class="mshot-card r-' +
      esc(String(m.role || '').toLowerCase()) +
      '">' +
      (art ? '<div class="mshot-art"><img src="' + esc(m.imgFull) + '" alt=""></div>' : '') +
      D4EMon.block(one) +
      '</div>'
    );
  }

  /* 긴 카드를 두 단으로: 머리는 그대로 두고, 나머지 줄을 두 단의 높이가 가장 비슷해지는 곳에서 가른다 */
  function splitLong(card) {
    var block = card.querySelector('.mblock');
    if (block.offsetHeight <= LONG) return;
    var rows = [block.querySelector('.mb-b')].concat([].slice.call(block.querySelectorAll('.mb-pw')), block.querySelector('.mb-f'));
    var heights = rows.map(function (r) {
      return r.offsetHeight;
    });
    var total = heights.reduce(function (a, b) {
      return a + b;
    }, 0);
    var at = 0;
    var best = total;
    var left = 0;
    heights.slice(0, -1).forEach(function (h, i) {
      left += h;
      if (Math.max(left, total - left) < best) {
        best = Math.max(left, total - left);
        at = i + 1;
      }
    });
    var cols = document.createElement('div');
    cols.className = 'mshot-cols';
    [rows.slice(0, at), rows.slice(at)].forEach(function (part) {
      var col = document.createElement('div');
      part.forEach(function (r) {
        col.appendChild(r);
      });
      cols.appendChild(col);
    });
    block.querySelector('.mb-p').remove();
    block.appendChild(cols);
    block.classList.add('wide');
  }

  /* 여럿이면 가장 짧은 단에 차례로 담는다 */
  function pourColumns(sheet, cards) {
    var n = cards.length > 4 ? 3 : 2;
    var heights = cards.map(function (c) {
      return c.offsetHeight;
    });
    var cols = [];
    for (var i = 0; i < n; i++) cols.push({ el: document.createElement('div'), h: 0 });
    cards.forEach(function (c, k) {
      var low = cols.reduce(function (a, b) {
        return b.h < a.h ? b : a;
      });
      low.el.appendChild(c);
      low.h += heights[k];
    });
    sheet.classList.add('many');
    cols.forEach(function (c) {
      sheet.appendChild(c.el);
    });
  }

  async function buildSheet(list, set) {
    var sheet = document.createElement('div');
    sheet.className = 'mshot' + (set.fx ? '' : ' nofx');
    sheet.style.setProperty('--card-w', CARD_W + 'px');
    sheet.innerHTML = list
      .map(function (m) {
        return cardHtml(m, set);
      })
      .join('');
    document.body.appendChild(sheet);
    await Promise.all(
      [].map.call(sheet.querySelectorAll('img'), function (im) {
        return im.decode().catch(function () {});
      })
    );
    await Promise.all([].map.call(sheet.querySelectorAll('.mb-img'), squareOff));
    [].forEach.call(sheet.querySelectorAll('.mshot-art img'), fitArt);
    var cards = [].slice.call(sheet.children);
    if (cards.length > 1) pourColumns(sheet, cards);
    else splitLong(cards[0]);
    return sheet;
  }

  async function makePng(list, set) {
    var sheet = await buildSheet(list, set);
    try {
      return await D4EUtil.shootPng(sheet, { backgroundColor: null });
    } finally {
      sheet.remove();
    }
  }

  /* 미리 보기를 새로 그린다. 그리는 동안 칸을 또 바꾸면 나중 것만 남긴다 */
  async function redraw() {
    var mine = (state.turn = (state.turn || 0) + 1);
    var box = state.box;
    box.classList.add('busy');
    try {
      var blob = await makePng(state.list, state.set);
      if (!state || state.turn !== mine) return;
      state.blob = blob;
      var im = box.querySelector('.mshot-view img');
      URL.revokeObjectURL(im.src);
      im.src = URL.createObjectURL(blob);
      im.hidden = false;
      box.classList.remove('busy');
      say('');
    } catch (e) {
      if (state && state.turn === mine) say('그림을 만들지 못했어요: ' + e.message);
    }
  }
  function say(text) {
    state.box.querySelector('.mshot-msg').textContent = text;
  }

  function close() {
    if (!state) return;
    URL.revokeObjectURL(state.box.querySelector('.mshot-view img').src);
    state.box.remove();
    document.removeEventListener('keydown', onKey, true);
    state = null;
  }
  function onKey(ev) {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    close();
  }
  async function copy() {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': state.blob })]);
      say('복사했어요. 디스코드 같은 곳에 바로 붙여 넣으면 돼요.');
    } catch (e) {
      say('이 브라우저에서는 복사하지 못해요. 「PNG 받기」로 받아 주세요.');
    }
  }
  function onClick(ev) {
    if (ev.target === state.box) return close();
    var b = ev.target.closest('[data-mshot]');
    if (!b) return;
    var what = b.getAttribute('data-mshot');
    if (what === 'close') close();
    else if (what === 'copy') copy();
    else if (what === 'save') D4EUtil.download(state.blob, D4EUtil.safeName(state.name) + '.png');
  }
  function onChange(ev) {
    var k = ev.target.getAttribute('data-mshotset');
    if (!k) return;
    state.set[k] = ev.target.checked;
    localStorage.setItem(KEEP, JSON.stringify(state.set));
    redraw();
  }

  function optionsHtml(list, set) {
    return OPTIONS.filter(function (o) {
      return list.some(o[2]);
    })
      .map(function (o) {
        return '<label><input type="checkbox" data-mshotset="' + o[0] + '"' + (set[o[0]] ? ' checked' : '') + '> ' + o[1] + '</label>';
      })
      .join('');
  }
  /* list 는 보이는 그대로의 몬스터(번역을 마친 것), name 은 파일 이름 */
  function open(list, name) {
    if (!list.length) return Promise.resolve();
    close();
    var set = readKeep();
    var box = document.createElement('div');
    box.className = 'crop-back mshot-back busy';
    box.innerHTML =
      '<div class="crop-box mshot-box"><div class="crop-row"><b>' +
      esc(name) +
      '</b><span class="sp"></span>' +
      optionsHtml(list, set) +
      '</div><div class="mshot-view"><span>그리는 중…</span><img alt="스탯 그림 미리 보기" hidden></div>' +
      '<p class="hint mshot-msg" role="status"></p><div class="crop-row end"><button class="ghost" data-mshot="close">닫기</button>' +
      '<button class="ghost" data-mshot="copy">복사</button><button data-mshot="save">PNG 받기</button></div></div>';
    state = { list: list, name: name, set: set, box: box };
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(box);
    return redraw();
  }

  window.D4EMonShot = { open: open };
})();
