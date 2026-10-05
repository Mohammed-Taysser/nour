// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const OFFLINE = 'Nour is offline-only: the app must not make network requests. Put new data in the data pipeline (scripts/data).';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'data/*'],
  },
  {
    // The app itself never touches the network (scripts/ may).
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: OFFLINE },
        { name: 'XMLHttpRequest', message: OFFLINE },
        { name: 'WebSocket', message: OFFLINE },
      ],
      'no-restricted-imports': ['error', { paths: [{ name: 'axios', message: OFFLINE }] }],
    },
  },
]);
