const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['dist/**', 'node_modules/**', 'site/**', 'vendor/**', 'coverage/**'],
  },
  {
    rules: {
      'expo/no-dynamic-env-var': 'warn',
      'no-var': 'warn',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/static-components': 'off',
      'unicorn/no-break-in-nested-loop': 'off',
    },
  },
  {
    files: ['web/sw.js'],
    languageOptions: {
      globals: {
        __BUILD_ASSETS__: 'readonly',
      },
    },
  },
];
