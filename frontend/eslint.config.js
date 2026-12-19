import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import ts from 'typescript-eslint'

export default defineConfig(js.configs.recommended, ts.configs.recommended, vue.configs['flat/essential'], {
  files: ['**/*.vue'],
  languageOptions: {
    globals: globals.browser,
    parserOptions: { parser: ts.parser },
  },
})
