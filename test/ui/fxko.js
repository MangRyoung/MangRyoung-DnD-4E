/* 한글 구문 추천기(js/fx_ko.js · 12-21): 효과 글 → 구문 줄. 표를 고치면 여기 기대값과 맞는지 본다. node test/ui/fxko.js
 * [글, 파워 단추 줄들, 패시브 줄들(없으면 안 봄)] */
const H = require('./h');
/* 01-01: 속성을 여럿 적는 여러 꼴 — [구문, 패시브인지, 읽은 속성] */
const TWO = [
  ['피해 5 화염, 광휘', false, '화염,광휘'],
  ['지속피해 5 화염·광휘', false, '화염,광휘'],
  ['상시: 저항 5 화염과 광휘', true, '화염,광휘'],
  ['상시: 취약 5 화염/광휘', true, '화염,광휘'],
  ['피해 5 화염', false, '화염']
];
/* 몬스터 공격 글 — [글, 주사위 뒤 속성] */
const TWO_MON = [
  ['근접 1; +11 vs. AC; 2d6 + 4 화염, 광휘 피해.', '화염,광휘'],
  ['근접 1; +11 vs. AC; 2d6 + 4 화염 피해.', '화염'],
  ['근접 1; +11 vs. AC; 2d8 + 2 피해, 넘어진 대상에게는 추가 피해.', '']
];
const CASES = [
  ['3칸 순보합니다.', ['시프트 3 자신']],
  ['5칸 순간이동합니다.', ['순간이동 5 자신']],
  ['자신은 원기를 소모하고 HP를 3d6+3만큼 추가로 회복합니다.', ['회복 서지+3d6+3 자신']],
  ['자신은 원기를 소모하고 내성 굴림 가능한 효과에 대하여 내성 굴림을 굴립니다.', ['회복 서지 자신', '내성굴림']],
  ['원기를 소모합니다. 자신이 반죽을 만큼 피해를 받고, 자신의 다음 차례 종료시까지 입은 피해에 원기값만큼을 더한 만큼 임시 HP를 얻습니다.', ['피해전환 자신']],
  ['인접한 아군 하나는 원기를 소모하고 HP를 회복합니다.', ['회복 서지 대상']],
  ['인접한 아군 하나는 자신의 다음 차례 종료시까지 AC에 +2 보너스를 받습니다.', ['보정 AC+2 대상 내다음턴끝']],
  ['자신과 5칸 내 아군은 자신의 다음 차례 종료시까지 피해에 +2 보너스를 받습니다.', ['보정 피해+2 자신 내다음턴끝', '메모 아군에게도 같은 효과 — 대상을 골라 한 번 더 걸어 주세요']],
  ['자신의 다음 차례 시작까지 모든 방어에 +2 보너스를 받습니다.', ['보정 모든방어+2 자신 내다음턴시작']],
  ['공격 하나에 대하여 AC와 반사 방어에 +4 아르마 보너스를 받습니다.', ['막기 AC+4,반사+4']],
  ['대상은 지속 독 피해 5를 받습니다(내성 종료).', ['지속피해 5 독']],
  /* 01-01 망령 「피해 유형을 두 가지를 넣으면(화염, 광휘 피해 등) 피해 자동화가 안되는 오류」 */
  ['대상은 지속 화염, 광휘 피해 5를 받습니다(내성 종료).', ['지속피해 5 화염,광휘']],
  ['대상은 자신의 다음 차례 종료시까지 화염과 광휘 피해에 취약 5를 얻습니다.', ['기타 취약 5 화염,광휘 대상 내다음턴끝']],
  ['대상은 감속 상태가 되고 지속 냉기 피해 5를 받습니다(내성 종료 양쪽).', ['상태 감속 내성', '지속피해 5 냉기']],
  ['자신의 다음 차례 종료시까지 근접 공격에 지속 화염 피해 5(내성 종료)를 추가합니다.', []],
  ['대상은 자신의 다음 차례 종료시까지 모든 피해에 취약 5를 얻습니다.', ['기타 취약 5 대상 내다음턴끝']],
  ['대상에게 조우가 끝날 때까지 표식을 겁니다.', ['상태 마크 조우']],
  ['대상을 약화시킵니다(내성 종료).', ['상태 약화 대상 내성']],
  ['대상을 3칸 끌어당깁니다.', ['당기기 3']],
  ['근접 폭발 2 범위 내의 모든 적을 2칸 밀어내고 넘어뜨립니다.', ['밀기 2', '넘어뜨리기']],
  ['자신의 다음 차례 종료시까지 이동력 +2.', ['기타 이동 +2 자신 내다음턴끝']],
  ['자신의 다음 차례 종료시까지 투명 상태가 됩니다.', ['상태 투명 자신 내다음턴끝']],
  ['임시 HP를 10 얻습니다.', ['임시HP 10 자신']],
  /* 01-02 망령 「은폐 -2, 투명 -5 명중 벌점을 자동으로」: 은폐와 엄폐를 갈라 읽는다 */
  ['자신의 다음 차례 종료시까지 은폐를 얻습니다.', ['기타 은폐 자신 내다음턴끝']],
  ['자신의 다음 차례 종료시까지 완전 엄폐를 얻습니다.', ['기타 완전 엄폐 자신 내다음턴끝']],
  /* 01-01 망령 「CA 자동화도 좀 할 수 있었으면 좋겠는데」 · 「아군 모두에게 전투 우위도 있어」 */
  ['대상은 내 다음 차례가 끝날 때까지 나에게 전투 우위를 내준다.', ['전투우위 나에게 내다음턴끝']],
  ['대상은 내 다음 차례가 끝날 때까지 전투 우위를 허용한다.', ['상태 전투불리 내다음턴끝']],
  ['그 적은 나와 내 아군에게 전투 우위를 내준다(내성 종료).', ['전투우위 아군에게 내성']],
  ['내 다음 차례가 끝날 때까지 대상에게 전투 우위를 얻는다.', ['전투우위 나에게 내다음턴끝']],
  ['자신과 모든 아군은 자신의 다음 차례 종료시까지 전투 우위를 얻습니다.', ['전투우위 얻기 아군모두 내다음턴끝']],
  ['자신은 다음 공격에 전투 우위를 얻습니다.', ['전투우위 얻기 한번']],
  ['이 공격에 대해 대상은 나에게 전투 우위를 내준다.', ['전투우위 이공격']],
  ['나에게 전투 우위를 내주는 적을 명중시키면 그 적은 추가 피해를 받는다.', []],
  ['대상에게 전투 우위를 얻고 있으면 추가 피해를 입힌다.', []],
  ['간략 행동 하나를 얻습니다.', []],
  ['HP가 가득찬 적을 공격했을 때 피해에 +8 아르마 보너스를 받습니다.', null, ['상시: 보정 피해+8 대상만피']],
  ['반죽은 적을 공격했을 때 피해에 +4 아르마 보너스를 받습니다.', null, ['상시: 보정 피해+4 대상혈흔']],
  ['반죽음 상태일 때 명중에 +1 보너스를 받습니다.', null, ['상시: 보정 명중+1 자신혈흔']],
  /* 01-02 망령 「상대가 블러디드일 때 날 칠 때 … 모든 디펜스」 · 「부상 상태인 상대에 대하여」 */
  ['반죽음 상태인 상대가 나를 공격할 때 모든 방어에 +1 보너스를 받습니다.', null, ['상시: 보정 모든방어+1 대상혈흔']],
  ['상대가 반죽음일 때 나를 공격하면 모든 방어에 +1 보너스를 받습니다.', null, ['상시: 보정 모든방어+1 대상혈흔']],
  ['부상 상태인 상대에 대하여 피해에 +2 보너스를 받습니다.', null, ['상시: 보정 피해+2 대상혈흔']],
  ['You gain a +1 bonus to all defenses against attacks by bloodied enemies.', null, ['상시: 보정 모든방어+1 대상혈흔']],
  ['기회 공격에 대하여 AC에 +2 보너스를 받습니다.', null, ['상시: 보정 AC+2 기회공격']],
  ['AC에 +1 보너스를 받습니다.', null, []],
  ['돌격할 때 명중에 +1 아르마 보너스를 받습니다.', null, ['상시: 보정 명중+1 돌격']],
  ['이 영약을 마시면 조우 종료시까지 자신이 반죽음인 동안 명중에 +1 비술 보너스를 받습니다.', null, ['보정 명중+1 자신혈흔 자신 조우']],
  ['피해에 +4 아르마 보너스.', null, []],
  ['자신의 근접(원거리) 파워가 명중한 뒤. 대상을 2(1)칸 밀어냅니다.', null, ['상시: 강화 근접 | 명중: 밀기 2', '상시: 강화 원거리 | 명중: 밀기 1']]
];
/* 01-02 망령 「이런거 4판 쪽 모든 파워의 추천기 조합 단추에 반영은 되었고?」 · 「몬스터쪽이랑 조우 제작기도」: 자리마다 같은 조건을 읽는지
 * [자리, 글, 나와야 할 줄] — 영어 파워 · 몬스터 공격 · 몬스터 특성 · 사냥 부위 · 기믹 */
const PLACES = [
  ['ko', '자신의 다음 차례 종료시까지 반죽음 상태인 상대의 공격에 대하여 모든 방어에 +1 보너스를 받습니다.', '보정 모든방어+1 대상혈흔 자신 내다음턴끝'],
  ['ko', '자신의 다음 차례 종료시까지 부상 상태인 적에 대한 명중에 +2 보너스를 받습니다.', '보정 명중+2 대상혈흔 자신 내다음턴끝'],
  ['ko', '조우 종료시까지 원거리 공격에 대하여 AC에 +2 보너스를 받습니다.', '보정 AC+2 원거리 자신 조우'],
  ['ko', '반죽은 적을 명중시키면 자신의 다음 차례 종료시까지 모든 방어에 +2 보너스를 받습니다.', '보정 모든방어+2 자신 내다음턴끝'],
  ['en', 'Until the end of your next turn, you gain a +2 bonus to all defenses against bloodied enemies.', '효과: 보정 모든방어+2 대상혈흔 자신'],
  ['en', 'Until the end of your next turn, you gain a +4 bonus to AC against opportunity attacks.', '효과: 보정 AC+4 기회공격 자신'],
  ['mon', '근접 1; +11 vs. AC; 2d6 + 4 피해.\n효과: 자신의 다음 턴 끝까지 반죽음 상태인 적의 공격에 대해 모든 방어에 +2 보너스를 받는다.', '효과: 보정 모든방어+2 대상혈흔 자신 내다음턴끝'],
  ['monEn', 'Melee 1; +11 vs. AC; 2d6 + 4 damage. Effect: Until the end of its next turn, the test wolf gains a +2 bonus to all defenses against bloodied enemies.', '효과: 보정 모든방어+2 대상혈흔 자신'],
  ['trait', '반죽음 상태인 상대가 공격할 때 모든 방어에 +1 보너스를 받는다.', '상시: 보정 모든방어+1 대상혈흔'],
  ['trait', 'The test wolf gains a +2 bonus to all defenses against bloodied enemies.', '상시: 보정 모든방어+2 대상혈흔'],
  ['on', '반죽음 상태인 상대의 공격에 대해 모든 방어 +2', '상시: 보정 모든방어+2 대상혈흔'],
  ['gim', '조우 종료시까지 반죽음 상태인 상대의 공격에 대하여 모든 방어에 +1 보너스를 받습니다.', '보정 모든방어+1 대상혈흔 자신 조우'],
  ['ko', '대상이 반죽음 상태라면 1d6의 추가 피해를 줍니다.', '보정 피해+1d6 이공격 대상혈흔'],
  ['en', 'If the target is bloodied, the target is also dazed until the end of your next turn.', '효과: 상태 멍함 대상혈흔'],
  ['trait', 'While bloodied, the test wolf gains regeneration 5.', '상시: 재생 5 자신혈흔']
];
/* 01-02 망령 「반죽음류(blooded) 들도 보고」: [구문, 다시 쓴 줄, 맵툴 줄에서 볼 것] — 짝은 Lib:4E bl_ok · pm_mods · ps_all · tr_kill */
const BLOODIED = [
  ['상태 멍함 내성 상대반죽음', '상태 멍함 내성 대상혈흔', { k: 'fx', if: 'tb', end: 'save' }],
  ['임시HP 5 자신 자신안혈흔', '임시HP 5 자신안혈흔', { k: 'thp', to: 's', if: 'nsb' }],
  ['보정 피해+1d6+건강 이공격 대상혈흔', '보정 피해+1d6+건강 대상혈흔 이공격', { k: 'pma', c: 'tb', dd: '1d6+3' }],
  ['상시: 재생 5 자신혈흔', '상시: 재생 5 자신혈흔', { k: 'ps', ps: 'regen', cx: 'sb' }],
  ['적반죽음: 임시HP 5 자신', '적반죽음: 임시HP 5', { w: 'k', k: 'thp', to: 's' }]
];
/* 조합 단추: [고를 것, 나와야 할 줄] */
const BUILD = [
  [{ act: 'mod', modK: '피해', modN: '0', modD: '1d6', cnd: '대상혈흔', dur: '이공격' }, '보정 피해+1d6 대상혈흔 이공격'],
  [{ act: 'prone', hpc: '대상혈흔' }, '넘어뜨리기 대상혈흔'],
  [{ act: 'regen', regN: '5', hpa: '자신혈흔' }, '상시: 재생 5 자신혈흔'],
  [{ when: '적반죽음', act: 'thp', expr: '5', to: '자신' }, '적반죽음: 임시HP 5 자신']
];
/* 전투 우위 구문 — [구문, 다시 쓴 줄, 맵툴 줄에서 볼 것] */
const ADV = [
  ['전투우위 나에게', '전투우위 나에게', { k: 'fx', to: 't', fl: 'caMe', end: 'eot', x: '' }],
  ['전투우위 아군에게 한번 내성', '전투우위 아군에게 한번 내성', { k: 'fx', to: 't', fl: 'caAl', end: 'save', x: '1' }],
  ['전투우위 모두에게', '상태 전투불리', { k: 'fx', to: 't', st: 'Disadvantage' }],
  ['전투우위 얻기 아군모두 조우', '전투우위 얻기 아군모두 조우', { k: 'fx', to: 's', fl: 'caGet', al: 1, end: 'enc' }],
  ['전투우위 이공격', '효과: 전투우위 이공격', { k: 'caa', w: 'e', to: 's' }],
  ['상시: 전투우위 대상혈흔', '상시: 전투우위 대상혈흔', { k: 'pm', w: 'p', c: 'tb', cag: 1, hit: 0 }],
  ['상시: 보정 모든방어+1 상대혈흔', '상시: 보정 모든방어+1 대상혈흔', { k: 'pm', c: 'tb', AC: 1, Will: 1, lab: '반죽음 상태인 상대가 칠 때 모든 방어 +1' }],
  ['상시: 전투우위', '상시: 전투우위', { k: 'pm', c: '', cag: 1 }]
];
(async () => {
  const t = await H.start({});
  const p = t.page;
  await p.waitForFunction(() => window.D4EFxKo && window.D4EMonFx && window.D4EFx, null, { timeout: 60000 });
  const got = await p.evaluate((cases) => cases.map((c) => [D4EFxKo.lines(c[0]), D4EFxKo.passive(c[0])]), CASES);
  const bad = [];
  const adv = await p.evaluate(
    (rows) =>
      rows.map((r) => {
        const o = D4EFx.parse(r[0], true);
        return o.errs.length ? [o.errs[0].msg] : [D4EFx.str(o.ops, true), D4EFx.compile(o.ops, {})[0]];
      }),
    ADV
  );
  ADV.forEach((r, i) => {
    const row = adv[i][1] || {};
    if (adv[i][0] !== r[1] || Object.keys(r[2]).some((k) => row[k] !== r[2][k])) bad.push({ 전투우위: r[0], 나옴: adv[i] });
  });
  const places = await p.evaluate(
    (rows) =>
      rows.map(([at, text]) => {
        const mon = { n: '시험 늑대', n_en: 'Test Wolf', lv: 5 };
        if (at === 'en') return D4EFx.suggest({ Attack: 'x', Effect: text }, true);
        if (at === 'mon') return D4EMonFx.suggest(mon, { k: 'm', n: '물기', t: text, tk: text });
        if (at === 'monEn') return D4EMonFx.suggest(mon, { k: 'm', n: 'Bite', t: text, t_en: text });
        if (at === 'trait') return D4EMonFx.suggest(mon, { k: '', n: '버릇', t: text });
        if (at === 'on') return D4EFxKo.hunt(text, 'on');
        return at === 'gim' ? D4EFxKo.lines(text, { loose: true }) : D4EFxKo.lines(text);
      }),
    PLACES
  );
  PLACES.forEach((r, i) => {
    if (!places[i].includes(r[2])) bad.push({ 자리: r[0], 글: r[1], 기대: r[2], 나옴: places[i] });
  });
  const blood = await p.evaluate(
    (rows) =>
      rows.map((r) => {
        const o = D4EFx.parse(r[0], true);
        return o.errs.length ? [o.errs[0].msg, {}] : [D4EFx.str(o.ops, true), D4EFx.compile(o.ops, { con: 3 })[0]];
      }),
    BLOODIED
  );
  BLOODIED.forEach((r, i) => {
    const row = blood[i][1] || {};
    if (blood[i][0] !== r[1] || Object.keys(r[2]).some((k) => row[k] !== r[2][k])) bad.push({ 반죽음: r[0], 나옴: blood[i] });
  });
  const built = await p.evaluate(
    (rows) =>
      rows.map(([pick]) => {
        const box = document.createElement('div');
        box.innerHTML = D4EFxBuild.html('t1', 'pas');
        Object.keys(pick).forEach((k) => (box.querySelector('[data-fb="' + k + '"]').value = pick[k]));
        const line = D4EFxBuild.lineOf(box.firstChild);
        return [line, D4EFx.parse(line, false).errs];
      }),
    BUILD
  );
  BUILD.forEach((r, i) => {
    if (built[i][0] !== r[1] || built[i][1].length) bad.push({ 조합: r[1], 나옴: built[i] });
  });
  CASES.forEach((c, i) => {
    if (c[1] && JSON.stringify(c[1]) !== JSON.stringify(got[i][0])) bad.push({ 글: c[0], 기대: c[1], 나옴: got[i][0] });
    if (c[2] && JSON.stringify(c[2]) !== JSON.stringify(got[i][1])) bad.push({ 글: c[0], 패시브기대: c[2], 나옴: got[i][1] });
  });
  const two = await p.evaluate(
    ([lines, mons]) => [
      lines.map((c) => {
        const r = D4EFx.parse(c[0], c[1]);
        return r.errs.length ? r.errs[0].msg : r.ops[0].ty;
      }),
      mons.map((c) => {
        const a = D4EMon.parsePw({ k: 'A', n: '시험', act: '표준', use: '무제한', t: c[0] });
        return [a.dice, D4EFx.joinTypes(a.dtype.replace(/피해\.?$/, '').trim()), D4EMon.pwSplit({ t: c[0] }).dice];
      })
    ],
    [TWO, TWO_MON]
  );
  TWO.forEach((c, i) => {
    if (two[0][i] !== c[2]) bad.push({ 글: c[0], 기대: c[2], 나옴: two[0][i] });
  });
  TWO_MON.forEach((c, i) => {
    const g = two[1][i];
    if (!/^2d/.test(g[0]) || !/^2d/.test(g[2]) || g[1] !== c[1]) bad.push({ 글: c[0], 기대: c[1], 나옴: g });
  });
  const out = await p.evaluate(() => ({
    /* 한글로 적은 홈브류 공격 파워: 칸마다 때가 붙는다 */
    power: D4EFxKo.power({ Hit: '2d6 피해를 주고 대상을 2칸 밀어냅니다.', Miss: '절반의 피해.', Effect: '자신은 2칸 순보합니다.' }, true),
    loose: D4EFxKo.passive('AC와 Ref +1. 저항 5.', { loose: true }),
    tpl: D4EFxKo.templates.reduce((n, g) => n + g[1].length, 0),
    tplBad: [].concat(...D4EFxKo.templates.map((g) => g[1])).filter((x) => !/상태이름|ID_/.test(x[1]) && D4EFx.parse(x[1], false).errs.length).map((x) => x[1])
  }));
  console.log(JSON.stringify({ cases: CASES.length + TWO.length + TWO_MON.length, bad, ...out }, null, 1));
  console.log('errors', t.errors.concat(bad.length ? ['기대와 다른 추천 ' + bad.length + '개'] : []));
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
