/* 안 쓰는 이름 · 덮어쓰는 선언 찾기 — npx eslint@9 js (코드 지침은 CLAUDE.md) */
module.exports = [
  { ignores: ['js/app/**', 'js/mt_tpl.js', 'js/mon_tpl.js', 'js/mon_ko.js', 'js/mon_ko_w.js', 'data/**', 'test/ui/shots/**'] },
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script' },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }],
      'no-redeclare': 'warn',
      'no-dupe-keys': 'warn',
      'no-func-assign': 'warn',
      'no-unreachable': 'warn'
    }
  }
];
