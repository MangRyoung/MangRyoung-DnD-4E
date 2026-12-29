/* 몬스터 출처 거르기(12-22 망령 「MM3 + MV 따로 걸어서 두개가 동시에 나오는걸 못 봐요」): 책을 여러 개 켜면 그중 하나에라도 실린 몬스터가 모두 나온다.
 * 12-30: 만든 몬스터는 캠페인(조우의 맨 위 폴더)별로도 거른다 — 열쇠 '@f:<폴더 id>'
 * 「몬스터 목록」과 「조우 판」의 몬스터 올리기가 같이 쓴다. 한 몬스터의 출처는 「Dun166, DunAnnual」처럼 여럿일 수 있다 */
(function () {
  'use strict';
  var esc = D4EUtil.esc,
    lc = D4EUtil.lc;
  /* 규칙서 · 몬스터 책: [자료집의 약자, 풀이]. 여기 없는 책은 「모험 · 그 밖」으로 간다 */
  var BOOKS = [
    ['MM', '몬스터 매뉴얼 (Monster Manual)'],
    ['MM2', '몬스터 매뉴얼 2 (Monster Manual 2)'],
    ['MM3', '몬스터 매뉴얼 3 (Monster Manual 3)'],
    ['MV', '몬스터 볼트 (Monster Vault)'],
    ['MV:TttNV', '몬스터 볼트: 넨티르 골짜기의 위협 (Threats to the Nentir Vale)'],
    ['DMG', '던전 마스터 가이드 (Dungeon Master’s Guide)'],
    ['DMG2', '던전 마스터 가이드 2 (Dungeon Master’s Guide 2)'],
    ['DMK', '던전 마스터 키트 (Dungeon Master’s Kit)'],
    ['DSCC', '다크 선 크리처 카탈로그 (Dark Sun Creature Catalog)'],
    ['MotP', 'Manual of the Planes'],
    ['TPA', 'The Plane Above'],
    ['TPB', 'The Plane Below'],
    ['Underdark', 'Underdark'],
    ['Demonomicon', 'Demonomicon'],
    ['Open Grave', 'Open Grave'],
    ['Draco: Chromatic', 'Draconomicon: Chromatic Dragons'],
    ['Draco: Metallic', 'Draconomicon: Metallic Dragons'],
    ['The Book of Vile Darkness', 'The Book of Vile Darkness']
  ];
  /* 한 번에 여럿을 켜는 묶음: 열쇠 → [이름, 풀이, 출처가 여기 드는지] */
  var SETS = {
    '@mine': ['만든 것', '직접 만들거나 불러온 몬스터'],
    '@pack': ['자료집 전체', '책을 가리지 않고 자료집의 모든 몬스터'],
    '@Dun': ['던전 잡지 전체', 'Dungeon 잡지 모든 호. 한 호만 볼 때는 위 칸에 Dun170 처럼 적어요', /^Dun(\d|Annual)/],
    '@Dra': ['드래곤 잡지 전체', 'Dragon 잡지 모든 호. 한 호만 볼 때는 위 칸에 Dra370 처럼 적어요', /^Dra(\d|Annual)/]
  };
  function isIssue(book) {
    return SETS['@Dun'][2].test(book) || SETS['@Dra'][2].test(book);
  }
  var CAMP = '@f:';
  function campOf(key) {
    return D4EEncFold.tops().filter(function (f) {
      return CAMP + f.id === key;
    })[0];
  }
  function booksOf(m) {
    if (!m._pack) return [];
    return String(m.src || '')
      .split(/\s*[,;]\s*/)
      .filter(Boolean);
  }
  function inSet(m, key) {
    if (key === '@mine') return !m._pack;
    if (key === '@pack') return !!m._pack;
    if (key.indexOf(CAMP) === 0) return !m._pack && CAMP + D4EEncFold.topOf(m.fold) === key;
    return booksOf(m).some(function (b) {
      return SETS[key] ? SETS[key][2].test(b) : b === key;
    });
  }
  function nameOf(key) {
    var camp = campOf(key);
    return camp ? camp.n : SETS[key] ? SETS[key][0] : key;
  }
  function titleOf(key) {
    if (SETS[key]) return SETS[key][1];
    if (campOf(key)) return '이 캠페인에 넣어 둔 만든 몬스터';
    var b = BOOKS.filter(function (x) {
      return x[0] === key;
    })[0];
    return b ? b[1] : key;
  }
  /* 검색 칸에 「MM3, MV」처럼 적은 것: 쉼표로 나눈 말이 모두 책 약자일 때만 책으로 본다(이름에 쉼표가 든 몬스터가 있어서) */
  function typedBooks(text, known) {
    var parts = lc(text)
      .split(/\s*[,+]\s*/)
      .filter(Boolean);
    if (parts.length < 2) return null;
    var hit = parts.map(function (p) {
      return known.filter(function (b) {
        return lc(b) === p;
      })[0];
    });
    return hit.every(Boolean) ? hit : null;
  }

  /* 거르개 하나. all() = 지금 있는 몬스터 전부, changed() = 고른 것이 바뀌었을 때 부를 함수 */
  function create(all, changed) {
    var on = [],
      open = false,
      find = '',
      count = {},
      countedOf = -1;

    /* 책마다 몇 마리인지 — 자료집을 다 읽거나 몬스터를 만들면 다시 센다 */
    function counts() {
      var L = all();
      if (countedOf === L.length) return count;
      countedOf = L.length;
      count = {};
      L.forEach(function (m) {
        booksOf(m).forEach(function (b) {
          count[b] = (count[b] || 0) + 1;
        });
      });
      Object.keys(SETS).forEach(function (k) {
        count[k] = L.filter(function (m) {
          return inSet(m, k);
        }).length;
      });
      return count;
    }
    function books() {
      return Object.keys(counts()).filter(function (k) {
        return !SETS[k] && k.indexOf(CAMP) !== 0;
      });
    }
    /* 캠페인마다 몇 마리인지 — 몬스터를 다른 캠페인으로 옮기면 바뀌므로 그릴 때마다 센다 */
    function campKeys() {
      return D4EEncFold.tops().map(function (f) {
        var key = CAMP + f.id;
        counts()[key] = all().filter(function (m) {
          return inSet(m, key);
        }).length;
        return key;
      });
    }
    function groups() {
      var camps = campKeys(),
        has = counts(),
        main = BOOKS.map(function (b) {
          return b[0];
        });
      var rest = books().filter(function (b) {
        return main.indexOf(b) < 0;
      });
      var plain = function (b) {
        return !isIssue(b);
      };
      var issue = find ? rest.filter(isIssue) : [];
      return [
        ['내 것 · 자료집', ['@mine'].concat(camps, '@pack')],
        ['규칙서 · 몬스터 책', main],
        ['모험 · 그 밖', rest.filter(plain).sort()],
        ['잡지', ['@Dun', '@Dra'].concat(issue.sort())]
      ].map(function (g) {
        return [
          g[0],
          g[1].filter(function (k) {
            return on.indexOf(k) >= 0 || (has[k] && lc(nameOf(k) + ' ' + titleOf(k)).indexOf(lc(find)) >= 0);
          })
        ];
      });
    }
    function chip(key) {
      var is = on.indexOf(key) >= 0;
      return (
        '<button type="button" class="tchip' +
        (is ? ' on' : '') +
        '" data-ms="' +
        esc(key) +
        '" aria-pressed="' +
        is +
        '" title="' +
        esc(titleOf(key)) +
        '">' +
        esc(nameOf(key)) +
        ' <small>' +
        (counts()[key] || 0) +
        '</small></button>'
      );
    }
    function chipsHtml() {
      var h = groups()
        .filter(function (g) {
          return g[1].length;
        })
        .map(function (g) {
          return '<div class="ms-g"><b>' + g[0] + '</b><div>' + g[1].map(chip).join('') + '</div></div>';
        })
        .join('');
      return h || '<p class="hint">그런 책이 없어요.</p>';
    }
    function label() {
      if (!on.length) return '출처 전체';
      return '출처 ' + on.slice(0, 3).map(nameOf).join(' + ') + (on.length > 3 ? ' 외 ' + (on.length - 3) : '');
    }
    function headHtml() {
      return (
        '<button type="button" class="ms-btn' +
        (on.length ? ' on' : '') +
        '" data-ms-open aria-expanded="' +
        open +
        '" title="책을 여러 개 골라 같이 볼 수 있어요">' +
        esc(label()) +
        ' <i>' +
        (open ? '▴' : '▾') +
        '</i></button>' +
        (on.length ? '<button type="button" class="mini ghost" data-ms-clear title="고른 출처를 모두 꺼요">모두 끄기</button>' : '')
      );
    }
    function panelHtml() {
      return (
        '<input type="text" data-ms-find placeholder="책 찾기 (MM3, 몬스터 볼트, Dun170 …)" value="' +
        esc(find) +
        '"><div class="ms-list">' +
        chipsHtml() +
        '</div>'
      );
    }
    function redraw(box) {
      box.querySelector('.ms-head').innerHTML = headHtml();
      var p = box.querySelector('.ms-panel');
      p.hidden = !open;
      if (open && !p.firstChild) p.innerHTML = panelHtml();
      else if (open) p.querySelector('.ms-list').innerHTML = chipsHtml();
      else p.innerHTML = '';
    }
    function toggle(key) {
      var i = on.indexOf(key);
      if (i >= 0) on.splice(i, 1);
      else on.push(key);
    }
    function onClick(box, ev) {
      var t = ev.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-ms-open')) {
        open = !open;
        find = '';
        redraw(box);
        return;
      }
      if (t.hasAttribute('data-ms-clear')) on = [];
      else toggle(t.getAttribute('data-ms'));
      redraw(box);
      changed();
    }
    /* box 에 단추와 펼침 칸을 그린다. 화면을 통째로 다시 그리는 곳(조우 판)은 그때마다 새 box 로 부른다 */
    function draw(box) {
      if (!box) return;
      box.innerHTML = '<span class="ms-head"></span><div class="ms-panel" hidden></div>';
      redraw(box);
      box.onclick = function (ev) {
        onClick(box, ev);
      };
      box.oninput = function (ev) {
        if (!ev.target.hasAttribute('data-ms-find')) return;
        find = ev.target.value.trim();
        box.querySelector('.ms-list').innerHTML = chipsHtml();
      };
    }
    return {
      draw: draw,
      pass: function (m) {
        return (
          !on.length ||
          on.some(function (k) {
            return inSet(m, k);
          })
        );
      },
      /* 검색 글이 책 약자 여럿이면 그 책들에 실렸는지 보는 함수, 아니면 null */
      typed: function (text) {
        var hit = typedBooks(text, books());
        return (
          hit &&
          function (m) {
            return hit.some(function (k) {
              return inSet(m, k);
            });
          }
        );
      }
    };
  }
  window.D4EMonSrc = { create: create };
})();
