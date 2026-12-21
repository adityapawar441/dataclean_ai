import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'

export default [
  { ignores: ['**/dist/**', '**/coverage/**', '**/tmp/**'] },
  {
    files: ['**/*.{js,jsx,mjs}'],
    ...js.configs.recommended,
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['client/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: { 'react/jsx-uses-vars': 'error' },
  },
  {
    files: ['server/**/*.{js,mjs}', 'client/vite.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['server/tests/**/*.test.js'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['shared/**/*.mjs'],
    languageOptions: { globals: { TextDecoder: 'readonly' } },
  },
  {
    files: ['server/tests/smoke.mjs'],
    languageOptions: { globals: { document: 'readonly', innerWidth: 'readonly' } },
  },
]
