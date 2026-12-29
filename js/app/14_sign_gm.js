  /* ── 조각 14_sign_gm.js — 서명 · GM ── */
  /* ---------- 서명 · GM ----------
   * 망켓몬 제작기와 같은 방식: 이름 + 비밀구. 비밀구의 해시가 「자리」를 구별한다(비밀구 자체는 이 브라우저에만 남는다).
   * GM 은 공유 DB 의 gm 문서에 해시가 등록된 서명. GM 이 한 명도 없으면 누구나 세팅 · 하우스룰을 고칠 수 있다.
   * 화면에서 막는 것이라 DB 자체를 잠그는 것은 아니다.
   * 12-29 망령 「그 4판제작기」(디스코드 로그인): 로그인했으면 계정에 붙은 서명을 쓴다. 처음이면 이 브라우저의 비밀구를 계정에 붙여 시트 주인 · GM 이 이어진다. */
  var ME = { name: '', hash: '', gm: false, acct: false };
  async function sha256hex(t) {
    var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return Array.prototype.map
      .call(new Uint8Array(b), function (x) {
        return x.toString(16).padStart(2, '0');
      })
      .join('');
  }
  function localSign() {
    try {
      return JSON.parse(localStorage.getItem('d4e_sign') || 'null') || {};
    } catch (e) {
      return {};
    }
  }
  function setSign(sign, acct) {
    ME.name = sign.name || '';
    ME.hash = sign.hash;
    ME.acct = acct;
    refreshSign();
    noteSign();
  }
  /* 기억해 둔 서명으로 바로 시작하고, 서버에 물어 달라졌을 때만 바꿔 끼운다. fresh 면 서버의 답까지 기다린다 */
  async function loadSign(fresh) {
    var o = localSign(),
      kept = window.OM_DC && OM_DC.signNow('d4e');
    if (kept) setSign(kept, true);
    else if (o.secret) setSign({ name: o.name, hash: (await sha256hex('d4e:' + o.secret)).slice(0, 24) }, false);
    else setSign({ name: localStorage.getItem('d4e_me') || '', hash: '' }, false);
    if (!window.OM_DC) return;
    var asked = OM_DC.sign('d4e', o.secret, o.name).then(function (got) {
      if (!got || (got.hash === ME.hash && got.name === ME.name && ME.acct)) return;
      setSign(got, true);
      if (!$('tab-team').hidden) renderTeam();
      if (db) syncDown(true);
    });
    if (fresh) await asked;
  }
  /* 서명 명부: 서명한 사람이 사이트를 열면 공유 DB(kind = dnd4e_sig)에 「해시 → 이름」 한 줄을 남긴다. GM 을 올릴 때 접속해 있지 않은 서명도 고를 수 있게.
   * 비밀 문구는 남기지 않는다(시트의 ownerHash 와 같은 해시뿐). 같은 이름 · 같은 날이면 다시 쓰지 않는다. */
  var SIG_KIND = 'dnd4e_sig';
  async function noteSign() {
    if (!ME.hash || !D4EShare.ready() || (window.OM_DC && !(await OM_DC.canWrite()))) return;
    var day = new Date().toISOString().slice(0, 10),
      key = ME.hash + '|' + ME.name + '|' + day;
    if (localStorage.getItem('d4e_signote') === key) return;
    D4EShare.put(ME.hash, { name: ME.name || '이름 없음', at: Date.now() }, SIG_KIND).then(
      function () {
        localStorage.setItem('d4e_signote', key);
      },
      function () {}
    );
  }
  function refreshSign() {
    var g = D4EHouse.gm();
    ME.gm = !!(ME.hash && g.hashes.indexOf(ME.hash) >= 0);
    $('me').value = ME.name;
    localStorage.setItem('d4e_me', ME.name);
    $('signBtn').textContent = ME.hash ? ME.name + (ME.gm ? ' · GM' : '') : '서명하기';
    $('signBtn').className = ME.hash ? 'ghost' : '';
    $('signBtn2').hidden = !!ME.hash;
    document.body.classList.toggle('is-gm', ME.gm || !g.hashes.length);
    if (window.D4EPresence) D4EPresence.refresh();
    if (!$('tab-house').hidden) renderGm();
  }
  /* 홈브류의 분류 · 단계 · 대상 캐릭터 */
  var HB_ORDER = ['공격', '생존', '활용'],
    hbEditing = '';
  function hbInfo(e) {
    var sp = e.sp || {};
    return {
      cat: String(sp['분류'] || '').trim(),
      step: String(sp['단계'] || '').trim(),
      who: String(sp['대상 캐릭터'] || '')
        .split(',')
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean)
    };
  }
  function hbFor(e, name) {
    var w = hbInfo(e).who;
    return !w.length || w.map(lc).indexOf(lc(String(name || '').trim())) >= 0;
  }
  function hbGroups(list) {
    var g = {},
      keys = [];
    list.forEach(function (e) {
      var c = hbInfo(e).cat || '그 밖';
      if (!g[c]) {
        g[c] = [];
        keys.push(c);
      }
      g[c].push(e);
    });
    keys.sort(function (a, b) {
      var x = HB_ORDER.indexOf(a),
        y = HB_ORDER.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1);
    });
    return keys.map(function (k) {
      return [
        k,
        g[k].sort(function (a, b) {
          return hbInfo(a).step.localeCompare(hbInfo(b).step, 'ko', { numeric: true }) || (a.n < b.n ? -1 : 1);
        })
      ];
    });
  }
  var hbStep = function (e) {
    var st = hbInfo(e).step;
    return st ? '<i class="hbs">' + esc(st) + '</i>' : '';
  };
