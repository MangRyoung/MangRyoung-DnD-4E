/* 그림 자르기 창: 몬스터 그림을 넣을 때 어디를 토큰으로 쓸지 고른다(끌어서 옮기기 · 휠/막대로 크기).
 * 12-08 망령 「이미지 넣기도 쉬웠으면」: 가운데만 잘리던 것을 직접 맞추게. 결과는 정사각형 webp data URL. */
(function () {
  'use strict';
  var OUT = 256;
  var VIEW = 320;
  var ZOOM_MAX = 6;
  var state = null;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* 그림이 칸을 꽉 채우는 배율(짧은 변 기준)과 전체가 들어가는 배율(긴 변 기준) */
  function coverScale(im) {
    return VIEW / Math.min(im.width, im.height);
  }
  function containScale(im) {
    return VIEW / Math.max(im.width, im.height);
  }

  /* 그림이 칸 밖으로 달아나지 않게: 칸보다 크면 가장자리까지만, 작으면 가운데에 둔다 */
  function settle() {
    var w = state.im.width * state.scale;
    var h = state.im.height * state.scale;
    state.x = w >= VIEW ? clamp(state.x, VIEW - w, 0) : (VIEW - w) / 2;
    state.y = h >= VIEW ? clamp(state.y, VIEW - h, 0) : (VIEW - h) / 2;
  }

  function paint(cv, size) {
    var k = size / VIEW;
    var x = cv.getContext('2d');
    cv.width = cv.height = size;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, size, size);
    x.imageSmoothingQuality = 'high';
    x.drawImage(state.im, state.x * k, state.y * k, state.im.width * state.scale * k, state.im.height * state.scale * k);
  }

  function redraw() {
    settle();
    paint(state.cv, VIEW);
    state.range.value = String(Math.log(state.scale / state.min) / Math.log(ZOOM_MAX));
  }

  /* 칸 안의 한 점(px, py)이 그대로 있게 배율을 바꾼다 */
  function zoomTo(scale, px, py) {
    var next = clamp(scale, state.min, state.min * ZOOM_MAX);
    var ratio = next / state.scale;
    state.x = px - (px - state.x) * ratio;
    state.y = py - (py - state.y) * ratio;
    state.scale = next;
    redraw();
  }

  function place(mode) {
    state.scale = mode === 'all' ? containScale(state.im) : coverScale(state.im);
    state.x = (VIEW - state.im.width * state.scale) / 2;
    /* 세로로 긴 그림(전신)은 머리가 위에 있으므로 위쪽부터 */
    state.y = mode === 'top' ? 0 : (VIEW - state.im.height * state.scale) / 2;
    redraw();
  }

  function result() {
    var cv = document.createElement('canvas');
    paint(cv, OUT);
    var url = cv.toDataURL('image/webp', 0.86);
    return url.indexOf('data:image/webp') === 0 ? url : cv.toDataURL('image/jpeg', 0.86);
  }

  function close(value) {
    var s = state;
    if (!s) return;
    state = null;
    document.removeEventListener('keydown', s.onKey, true);
    s.box.remove();
    s.done(value);
  }

  function html() {
    return (
      '<div class="crop-box" role="dialog" aria-label="그림 자르기">' +
      '<b>토큰으로 쓸 곳을 맞춰 주세요</b>' +
      '<div class="crop-stage"><canvas width="' +
      VIEW +
      '" height="' +
      VIEW +
      '"></canvas><i class="crop-ring"></i></div>' +
      '<div class="crop-row"><span>작게</span><input type="range" min="0" max="1" step="0.005" value="0" aria-label="크기"><span>크게</span></div>' +
      '<div class="crop-row"><button class="mini ghost" data-crop="top">위쪽 맞춤</button><button class="mini ghost" data-crop="mid">가운데</button><button class="mini ghost" data-crop="all">전체 보이게</button></div>' +
      '<p class="hint">끌어서 옮기고, 휠이나 막대로 크기를 바꿔요. 동그라미 안이 맵툴 토큰에 보이는 곳이에요.</p>' +
      '<div class="crop-row end"><button class="ghost" data-crop="no">취소</button><button data-crop="ok">이대로 넣기</button></div>' +
      '</div>'
    );
  }

  function wire(box) {
    var stage = box.querySelector('.crop-stage');
    var grab = null;
    var point = function (ev) {
      var r = stage.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) * VIEW) / r.width, y: ((ev.clientY - r.top) * VIEW) / r.height, k: VIEW / r.width };
    };
    stage.addEventListener('pointerdown', function (ev) {
      grab = { sx: ev.clientX, sy: ev.clientY, x: state.x, y: state.y, k: point(ev).k };
      stage.setPointerCapture(ev.pointerId);
    });
    stage.addEventListener('pointermove', function (ev) {
      if (!grab) return;
      state.x = grab.x + (ev.clientX - grab.sx) * grab.k;
      state.y = grab.y + (ev.clientY - grab.sy) * grab.k;
      redraw();
    });
    stage.addEventListener('pointerup', function () {
      grab = null;
    });
    stage.addEventListener('pointercancel', function () {
      grab = null;
    });
    stage.addEventListener(
      'wheel',
      function (ev) {
        ev.preventDefault();
        var p = point(ev);
        zoomTo(state.scale * (ev.deltaY < 0 ? 1.1 : 1 / 1.1), p.x, p.y);
      },
      { passive: false }
    );
    state.range.addEventListener('input', function () {
      zoomTo(state.min * Math.pow(ZOOM_MAX, +state.range.value), VIEW / 2, VIEW / 2);
    });
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-crop]');
      if (ev.target === box) return close(null);
      if (!b) return;
      var k = b.getAttribute('data-crop');
      if (k === 'ok') close(result());
      else if (k === 'no') close(null);
      else place(k);
    });
  }

  /* 그림(Image)을 받아 자르기 창을 연다. 넣으면 data URL, 취소하면 null */
  function open(im) {
    if (state) close(null);
    return new Promise(function (done) {
      var box = document.createElement('div');
      box.className = 'crop-back';
      box.innerHTML = html();
      document.body.appendChild(box);
      state = {
        im: im,
        box: box,
        done: done,
        cv: box.querySelector('canvas'),
        range: box.querySelector('input[type=range]'),
        min: containScale(im),
        scale: 1,
        x: 0,
        y: 0
      };
      state.onKey = function (ev) {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          close(null);
        } else if (ev.key === 'Enter') {
          ev.preventDefault();
          close(result());
        }
      };
      document.addEventListener('keydown', state.onKey, true);
      wire(box);
      place(im.height > im.width * 1.15 ? 'top' : 'mid');
      box.querySelector('[data-crop="ok"]').focus();
    });
  }

  window.D4ECrop = { open: open };
})();
