import js from '@eslint/js'

export default [
  { ignores: ['dist/**', 'coverage/**'] },
  js.configs.recommended,
  {
    languageOptions: {
      globals: { Buffer: 'readonly', structuredClone: 'readonly' },
    },
  },
]
