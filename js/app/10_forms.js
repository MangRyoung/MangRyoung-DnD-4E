  /* ── 조각 10_forms.js — 「토큰 · 초상 · 스탠딩 · 컷신」 탭 아래의 폼(모습 바꾸기) 칸 ── */
  /* 12-23 망령 「시트에서 넣어두고 첨부 못 시켜?」 · 「특정 컨디션을 조건으로 바꾸는 기능」: 폼 그림 셋 + 이름 + 저절로 바뀔 조건. 자료 모양은 js/forms.js */
  function formSlotHtml(k, i, m) {
    var v = cur[k] || '',
      w = m.w[i] || '',
      isFx = w.indexOf('fx:') === 0;
    return (
      '<div style="flex:1 1 200px;max-width:300px;padding:12px;border:1px solid #8884;border-radius:12px"><b>폼 ' +
      (i + 1) +
      '</b>' +
      '<div data-formpick="' +
      k +
      '" title="눌러서 고르기" style="margin:8px 0;height:180px;display:flex;align-items:center;justify-content:center;border:1px dashed #8886;border-radius:10px;cursor:pointer;background:repeating-conic-gradient(#8882 0% 25%, transparent 0% 50%) 50% / 16px 16px">' +
      (v
        ? '<img src="' + esc(v) + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain">'
        : '<span class="hint">눌러서 그림 고르기</span>') +
      '</div>' +
      '<input data-formname="' +
      i +
      '" placeholder="폼 이름 (예: 간략 모드)" value="' +
      esc(m.n[i] || '') +
      '" style="width:100%;margin-bottom:6px">' +
      '<label class="hint" style="display:block">저절로 바뀌는 조건</label>' +
      '<select data-formwhen="' +
      i +
      '" style="width:100%">' +
      D4EForms.WHEN.map(function (o) {
        var on = o[0] === 'fx:' ? isFx : o[0] === w;
        return '<option value="' + o[0] + '"' + (on ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') +
      '</select>' +
      (isFx
        ? '<input data-formfx="' +
          i +
          '" placeholder="효과 이름에 든 글 (예: 격분)" value="' +
          esc(w.slice(3)) +
          '" style="width:100%;margin-top:6px">'
        : '') +
      '<div style="margin-top:8px"><button class="mini ghost" data-formcut="' +
      k +
      '">✂ 자르기</button>' +
      (v ? ' <button class="mini ghost" data-formdel="' + k + '">그림 지우기</button>' : '') +
      '</div>' +
      '</div>'
    );
  }
  function formPut(field, i, v) {
    var m = D4EForms.meta(cur);
    if (field === 'base') m.base = v;
    else m[field][i] = v;
    cur.forms = m;
    saveChars();
  }
  function formBox() {
    var el = document.createElement('div'),
      m = D4EForms.meta(cur);
    el.className = 'hbpick';
    el.innerHTML =
      '<div class="hbcat">폼 (모습 바꾸기) <span class="hint">' +
      D4EForms.list(cur).length +
      '</span></div>' +
      '<p class="hint">모습이 여럿인 캐릭터의 토큰 그림을 넣어 두는 칸이에요. 맵툴에서 「폼 바꾸기」 단추를 누를 때마다 토큰 그림이 차례로 바뀌고, 조건을 골라 두면 그 상태가 되었을 때 저절로 바뀌어요(위 칸부터 먼저 따져요). 토큰 파일을 받을 때 「폼 보관 토큰」도 같이 받아 맵에 놓아 주세요.</p>' +
      '<label class="hint">위의 토큰 그림(평소 모습)의 이름 <input data-formbase placeholder="기본 (예: 연장 모드)" value="' +
      esc(m.base) +
      '" style="width:220px;margin-left:6px"></label>' +
      '<div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:10px">' +
      D4EForms.KEYS.map(function (k, i) {
        return formSlotHtml(k, i, m);
      }).join('') +
      '</div>';
    el.onclick = function (ev) {
      var dl = ev.target.closest('[data-formdel]'),
        ct = ev.target.closest('[data-formcut]'),
        pk = ev.target.closest('[data-formpick]');
      if (ct) return cutImg(ct.getAttribute('data-formcut'));
      if (dl) return window.D4EImg.del(dl.getAttribute('data-formdel'), saveChars);
      if (!pk) return;
      var f = document.createElement('input');
      f.type = 'file';
      f.accept = 'image/*';
      f.onchange = function () {
        window.D4EImg.set(pk.getAttribute('data-formpick'), f.files[0], saveChars);
      };
      f.click();
    };
    el.onchange = function (ev) {
      var t = ev.target;
      if (t.hasAttribute('data-formbase')) formPut('base', 0, t.value);
      else if (t.hasAttribute('data-formname')) formPut('n', +t.getAttribute('data-formname'), t.value);
      else if (t.hasAttribute('data-formfx')) formPut('w', +t.getAttribute('data-formfx'), 'fx:' + t.value.trim());
      else if (t.hasAttribute('data-formwhen')) {
        formPut('w', +t.getAttribute('data-formwhen'), t.value);
        renderSelects();
      }
    };
    return el;
  }
