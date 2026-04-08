module.exports = [
  {
    linterOptions: {
      reportUnusedDisableDirectives: false,
    },
    ignores: [
      '**/node_modules/**',
      '**/data/**',
      '**/development/templates/**',
      '**/product/templates/**',
      '**/scripts/diagnostics/health-dashboard/**',
      '**/development/scripts/branch-manager.js',
    ],
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
    },
    rules: {},
  },
  {
    files: ['**/*.esm.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {},
  },
];
