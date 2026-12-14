  /* ── 조각 15_bio.js — 설정 · 백스토리 ── */
  /* ---------- 설정 · 백스토리 (ch.bio) ---------- */
  var BIO = [
    ['tag', '한 줄 소개', 1, '이 캐릭터를 한 줄로'],
    ['look', '외모', 3, '생김새, 차림, 눈에 띄는 점'],
    ['pers', '성격 · 말투', 3, '어떤 사람인지, 버릇, 말버릇'],
    ['story', '백스토리', 8, '어디서 와서 왜 여기 있는지'],
    ['goal', '목표 · 인연', 3, '바라는 것, 아는 사람, 빚진 것'],
    ['note', '메모', 3, '그 밖에 적어 둘 것']
  ];
  function bioHtml(ch) {
    var b = ch.bio || {},
      mine = ch === cur,
      has = BIO.some(function (f) {
        return b[f[0]];
      });
    if (!mine && !has) return '';
    var body = mine
      ? '<div class="bio ed">' +
        BIO.map(function (f) {
          return (
            '<label><b>' +
            f[1] +
            '</b>' +
            (f[2] === 1
              ? '<input type="text" data-bio="' + f[0] + '" value="' + esc(b[f[0]] || '') + '" placeholder="' + f[3] + '">'
              : '<textarea data-bio="' + f[0] + '" rows="' + f[2] + '" placeholder="' + f[3] + '">' + esc(b[f[0]] || '') + '</textarea>') +
            '</label>'
          );
        }).join('') +
        '</div>'
      : '<div class="bio">' +
        BIO.filter(function (f) {
          return b[f[0]];
        })
          .map(function (f) {
            return '<div><b>' + f[1] + '</b><p>' + esc(b[f[0]]).replace(/\n/g, '<br>') + '</p></div>';
          })
          .join('') +
        '</div>';
    return sec(
      'bio',
      '설정 · 백스토리' +
        (b.tag ? ' <span class="hint">' + esc(b.tag) + '</span>' : mine && !has ? ' <span class="hint">아직 비어 있어요</span>' : ''),
      body,
      mine ? has : true
    );
  }
