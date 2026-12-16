import js from '@eslint/js'
import ts from 'typescript-eslint'
export default ts.config({ ignores: ['dist', 'public'] }, js.configs.recommended, ...ts.configs.recommended, {
  files: ['**/*.mjs'],
  languageOptions: {
    globals: {
      console: 'readonly',
      Buffer: 'readonly',
      process: 'readonly',
      fetch: 'readonly',
      URL: 'readonly',
    },
  },
})
