/* 받은 그림 · 포트레이트 따기 잇기 (12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」).
 * 드롭박스 업로더의 포트레이트 따기가 「웹툴로 보내기」로 보낸 그림은 이 브라우저의 보관함(웹툴 저장소 /oremas/js/inbox.js · OM_INBOX)에 사흘 동안 남는다.
 * 같은 사이트(mangryoung.github.io)라 여기서도 그대로 꺼내 쓴다 — 보관함 코드는 웹툴 것을 불러 쓰고 여기 다시 만들지 않는다.
 *   D4EPicIn.cutter()            웹툴의 포트레이트 따기 띄우는 줄(OM_CUTTER)을 불러온다
 *   D4EPicIn.cutSet(src)         그림 하나로 토큰 · 초상 · 스탠딩을 한 번에 따서 [{key, file}] 로
 *   D4EPicIn.strip({slots, more, put, done, drag}) 「받은 그림」 줄. slots = [[칸 열쇠, 이름]] 은 단추로, more 는 「다른 칸」 목록으로 · put(칸 열쇠, File) 은 그 칸에 넣는다(Promise 여도 된다)
 *                                · done([칸 열쇠]) 는 다 넣은 뒤 · drag 를 켜면 그림을 dropZone 칸으로 끌어다 놓을 수 있다. 받은 것이 없으면 안 보인다
 *   D4EPicIn.dropZone(칸, onFile)  그 칸에 그림 파일 · 받은 그림을 끌어다 놓거나, 마우스를 올리고 Ctrl+V 로 붙여 넣으면 onFile(File) (12-25 망령 「UI / 기능 / 조작 모두 재검토」) */
(function () {
  'use strict';
  var U = window.D4EUtil,
    esc = U.esc;
  var CUTTER_JS = '/oremas/js/cutter.js?v=202612250730up';
  var INBOX_JS = '/oremas/js/inbox.js?v=202611281300ib';
  /* 업로더 「한 번에 저장」 이 붙이는 이름 꼬리 → 칸 열쇠 */
  var TAILS = [
    [/[_ ]*토큰$/, 'tok'],
    [/[_ ]*초상$/, 'face'],
    [/[_ ]*스탠딩$/, 'stand'],
    [/[_ ]*컷신$/, 'cut']
  ];
  var loading = {};
  var dragging = null; /* 끌고 있는 받은 그림 */
  var hover = null; /* 마우스가 올라가 있는 칸 {el, onFile} — 붙여넣기를 받는다 */

  /* 같은 사이트의 다른 도구 스크립트를 한 번만 부른다. 못 불러오면(인터넷 · 로컬에서 열었을 때) null */
  function lib(src, name) {
    if (window[name]) return Promise.resolve(window[name]);
    if (!loading[src])
      loading[src] = new Promise(function (ok) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = function () {
          ok(window[name] || null);
        };
        s.onerror = function () {
          delete loading[src];
          ok(null);
        };
        document.head.appendChild(s);
      });
    return loading[src];
  }
  function cutter() {
    return lib(CUTTER_JS, 'OM_CUTTER').then(function (c) {
      if (!c) throw new Error('자르기 화면을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
      return c;
    });
  }
  function inbox() {
    return lib(INBOX_JS, 'OM_INBOX');
  }

  function guess(title) {
    var hit = TAILS.filter(function (t) {
      return t[0].test(String(title || '').replace(/\.\w+$/, ''));
    })[0];
    return hit ? hit[1] : '';
  }
  function fileOf(pic) {
    var type = pic.blob.type || 'image/png';
    return new File([pic.blob], pic.title + '.' + type.split('/')[1], { type: type });
  }

  /* 12-25 망령 「스탠디도 넣어둔거지? 프레임」: ✂ 토큰 자르기처럼 스탠디 모양으로 시작 — 토큰은 보이는 스탠디 프레임 그대로 온다 */
  async function cutSet(src) {
    var c = await cutter();
    var got = await c.open({ label: '토큰 · 초상 · 스탠딩', src: src || '', set: true, shape: 'stand' });
    return got
      .map(function (f) {
        return { key: guess(f.name), file: f };
      })
      .filter(function (x) {
        return x.key;
      });
  }

  function cardHtml(pic, i, opt) {
    var want = guess(pic.title),
      more = opt.more || [];
    return (
      '<div class="picin-card" data-pic="' +
      i +
      '"><img alt="" ' +
      (opt.drag ? 'draggable="true" title="넣을 칸으로 끌어다 놓아도 돼요" ' : 'draggable="false" ') +
      'src="' +
      esc(pic.view) +
      '"><div><b>' +
      esc(pic.title) +
      '</b><div class="picin-to">' +
      opt.slots
        .map(function (s) {
          return '<button class="mini' + (s[0] === want ? '' : ' ghost') + '" data-picput="' + esc(s[0]) + '">' + esc(s[1]) + '</button>';
        })
        .join('') +
      (more.length
        ? '<select class="mini" data-picmore aria-label="다른 칸에 넣기"><option value="">다른 칸…</option>' +
          more
            .map(function (s) {
              return '<option value="' + esc(s[0]) + '">' + esc(s[1]) + '</option>';
            })
            .join('') +
          '</select>'
        : '') +
      '<button class="mini ghost picin-x" data-picdrop title="이 그림은 보관함에서 빼기" aria-label="이 그림은 보관함에서 빼기">✕</button></div></div></div>'
    );
  }
  function stripHtml(pics, opt) {
    var named = pics.filter(function (p) {
      return guess(p.title);
    }).length;
    return (
      '<div class="hbcat">받은 그림 <span class="hint">' +
      pics.length +
      '</span>' +
      (named > 1
        ? ' <button class="mini" data-picall title="이름이 _토큰 · _초상 · _스탠딩 으로 끝나는 그림을 제 칸에">이름대로 한 번에 넣기</button>'
        : '') +
      '</div><p class="hint">업로더 · 포트레이트 따기에서 보낸 그림이에요(사흘 동안 남아요). 넣을 칸 이름을 눌러요' +
      (opt.drag ? '. 그림을 아래 칸으로 끌어다 놓아도 돼요.' : '.') +
      '</p><div class="picin-list">' +
      pics
        .map(function (p, i) {
          return cardHtml(p, i, opt);
        })
        .join('') +
      '</div>'
    );
  }

  /* 칸 하나가 그림을 받는 세 길: 파일 끌어다 놓기 · 받은 그림 끌어다 놓기 · 마우스를 올리고 Ctrl+V */
  function takeDragged() {
    var pic = dragging;
    dragging = null;
    return inbox()
      .then(function (box) {
        return box.remove(pic.id);
      })
      .then(function () {
        return fileOf(pic);
      });
  }
  function dropZone(el, onFile) {
    el.addEventListener('dragover', function (ev) {
      if (!dragging && [].indexOf.call(ev.dataTransfer.types, 'Files') < 0) return;
      ev.preventDefault();
      el.classList.add('picin-over');
    });
    el.addEventListener('dragleave', function () {
      el.classList.remove('picin-over');
    });
    el.addEventListener('drop', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      el.classList.remove('picin-over');
      if (dragging) return takeDragged().then(onFile);
      var f = ev.dataTransfer.files[0];
      if (f) onFile(f);
    });
    el.addEventListener('mouseenter', function () {
      hover = { el: el, onFile: onFile };
    });
    el.addEventListener('mouseleave', function () {
      if (hover && hover.el === el) hover = null;
    });
  }
  document.addEventListener('paste', function (ev) {
    if (!hover || !hover.el.isConnected || /^(INPUT|TEXTAREA)$/.test(ev.target.tagName || '')) return;
    var items = [].slice.call((ev.clipboardData && ev.clipboardData.items) || []);
    var it = items.filter(function (x) {
      return x.kind === 'file' && /^image\//.test(x.type);
    })[0];
    if (!it) return;
    ev.preventDefault();
    hover.onFile(it.getAsFile());
  });

  function strip(opt) {
    var el = document.createElement('div'),
      pics = [],
      busy = false;
    el.className = 'hbpick picin';
    el.hidden = true;
    async function give(list) {
      if (busy) return;
      busy = true;
      var box = await inbox();
      try {
        for (var i = 0; i < list.length; i++) {
          await box.remove(list[i].pic.id); /* 넣고 나면 화면이 새로 그려지므로 먼저 뺀다 */
          await opt.put(list[i].key, fileOf(list[i].pic));
        }
      } finally {
        busy = false;
      }
      if (opt.done)
        opt.done(
          list.map(function (x) {
            return x.key;
          })
        );
      if (el.isConnected) load();
    }
    el.onchange = function (ev) {
      var card = ev.target.closest('[data-pic]');
      if (card && ev.target.hasAttribute('data-picmore') && ev.target.value)
        give([{ key: ev.target.value, pic: pics[+card.getAttribute('data-pic')] }]);
    };
    el.addEventListener('dragstart', function (ev) {
      var card = ev.target.closest('[data-pic]');
      dragging = card ? pics[+card.getAttribute('data-pic')] : null;
      if (dragging) ev.dataTransfer.setData('text/plain', dragging.title);
    });
    el.addEventListener('dragend', function () {
      dragging = null;
    });
    el.onclick = function (ev) {
      var card = ev.target.closest('[data-pic]'),
        pic = card && pics[+card.getAttribute('data-pic')],
        to = ev.target.closest('[data-picput]');
      if (ev.target.closest('[data-picall]'))
        return give(
          pics
            .map(function (p) {
              return { key: guess(p.title), pic: p };
            })
            .filter(function (x) {
              return x.key;
            })
        );
      if (!pic) return;
      if (to) return give([{ key: to.getAttribute('data-picput'), pic: pic }]);
      if (ev.target.closest('[data-picdrop]'))
        inbox()
          .then(function (box) {
            return box.remove(pic.id);
          })
          .then(load);
    };
    async function load() {
      var box = await inbox();
      var now = box ? await box.list('image').catch(function () {}) : [];
      pics.forEach(function (p) {
        URL.revokeObjectURL(p.view);
      });
      pics = (now || []).map(function (x) {
        return { id: x.id, title: x.title, blob: x.blob, view: URL.createObjectURL(x.blob) };
      });
      el.hidden = !pics.length;
      el.innerHTML = pics.length ? stripHtml(pics, opt) : '';
      if (pics.length && opt.shown) opt.shown(el);
    }
    load();
    return el;
  }

  window.D4EPicIn = { cutter: cutter, cutSet: cutSet, strip: strip, dropZone: dropZone };
})();
