/* 안 쓰는 이름 · 덮어쓰는 선언 찾기 — npx eslint@9 js (코드 지침은 CLAUDE.md) */
/* 선언 없이 쓰는 이름 잡기(12-16: 정리하다 선언만 지운 done 때문에 장비 파워 있는 PC 의 내보내기가 이틀 멈춰 있었다).
 * 파일끼리 주고받는 D4E… 와 브라우저 이름은 여기 적는다. 새 파일을 만들면 그 이름도 더한다 */
const names = (s) => Object.fromEntries(s.split(' ').map((n) => [n, 'readonly']));
const OURS = names(
  'OM_DC D4EShare D4EHouse D4EUtil D4EPicIn D4EFx D4EApp D4EEnc D4EMonPw D4E_MONKO D4EMon D4EMonSrc D4EMonPic D4EMonShot D4EData D4EMonFx D4EDex D4EMt D4EPresence D4EMarks D4EStat D4EEncMemo D4EEncGim D4EEncGimEd D4EMonMt D4ECrop D4ENotes D4EArma D4EArmaAtk D4EArmaGrant D4EFxBuild D4EArmaDb D4EArmaKind D4EArmaCard D4EArmaPack D4EArmaQuick D4EArmaSend D4EFxKo D4EFxCond D4EFxBlood D4EFxSum D4ESumUi D4EFxZone D4EForms D4EWild D4EWildIcon D4EWildUi D4EEncFold D4EEncSee'
);
const WEB = names(
  'Blob Buffer ClipboardEvent CompressionStream DOMParser DataTransfer DecompressionStream File FileReader Image ResizeObserver Response TextEncoder URL URLSearchParams __dirname alert atob btoa cancelAnimationFrame clearTimeout confirm console crypto document fetch getComputedStyle history indexedDB innerWidth localStorage location module navigator parent process prompt requestAnimationFrame require setInterval setTimeout window'
);
module.exports = [
  { ignores: ['js/app/**', 'js/mt_tpl.js', 'js/mon_tpl.js', 'js/mon_ko.js', 'js/mon_ko_w.js', 'data/**', 'test/ui/shots/**'] },
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: Object.assign({}, OURS, WEB) },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }],
      'no-redeclare': 'warn',
      'no-dupe-keys': 'warn',
      'no-func-assign': 'warn',
      'no-unreachable': 'warn'
    }
  }
];
