// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    ignores: ['dist/**', 'dist-demo/**', 'out-tsc/**', '.angular/**', 'node_modules/**'],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Public API of the library: selectors (`calendar`, `monthview`…) and `onXxx` outputs are
      // used by every consumer, renaming them would be a breaking change.
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/no-output-on-prefix': 'off',
      // Targets of the upcoming migration phases (standalone, inject(), typed API): reported as
      // warnings so they stay visible without blocking the build.
      '@angular-eslint/prefer-standalone': 'warn',
      '@angular-eslint/prefer-inject': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    // Existing debt in the library sources, kept visible as warnings until the phase that rewrites
    // the code concerned: OnPush (phase 3), `const me = this` / unused args (phase 5).
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      '@angular-eslint/prefer-on-push-component-change-detection': 'warn',
      '@typescript-eslint/no-this-alias': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      'prefer-const': 'warn',
      'no-cond-assign': 'warn',
      'no-useless-assignment': 'warn',
    },
  },
  {
    files: ['projects/demo/**/*.ts'],
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
  {
    // Existing template debt in the library (default event templates use clickable divs).
    files: ['src/**/*.html'],
    rules: {
      '@angular-eslint/template/eqeqeq': 'warn',
      '@angular-eslint/template/click-events-have-key-events': 'warn',
      '@angular-eslint/template/interactive-supports-focus': 'warn',
    },
  },
]);
