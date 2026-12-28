module.exports = {
  root: true,
  env: { browser: true, es2020: true, node: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', 'node_modules'],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '18.2' } },
  plugins: ['react-refresh'],
  rules: {
    'react/prop-types': 'off',
    // React 18 meneruskan atribut huruf kecil ini ke DOM; versi camelCase memicu peringatan.
    'react/no-unknown-property': ['error', { ignore: ['fetchpriority'] }],
    // Hanya petunjuk HMR saat dev. Proyek ini sengaja menaruh hook/konstanta bersama provider & komponennya.
    'react-refresh/only-export-components': 'off',
  },
}
