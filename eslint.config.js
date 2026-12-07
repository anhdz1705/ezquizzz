import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores([
    'dist/**',
    'node_modules/**',
    '**/node_modules/**',
    'server/node_modules/**',
    '.edge-profile/**',
    'server/uploads/**',
    '*.out',
    '*.err',
  ]),
  {
    files: ['src/**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
        varsIgnorePattern: '^[A-Z_]',
      }],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true, allowExportNames: ['useAuth'] }],
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  // ── Boundary kiến trúc FE (ARCH-025). Giới hạn thật thà: chỉ bắt được đường
  // dẫn '@/...' — relative-path escape phải chặn bằng review. Flat config: block
  // sau GHI ĐÈ rule của block trước, nên block theo role lặp lại pattern chung.
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/app/*', '@/pages/*', '@/widgets/*', '@/features/*'],
          message: 'shared là tầng đáy — không được import app/pages/widgets/features.',
        }],
      }],
    },
  },
  {
    files: ['src/widgets/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/app/*', '@/pages/*'],
          message: 'widgets không được import app/pages.',
        }],
      }],
    },
  },
  {
    files: ['src/features/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/app/*', '@/pages/*', '@/widgets/*'],
          message: 'features không được import app/pages/widgets.',
        }],
      }],
    },
  },
  {
    files: ['src/features/student/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['@/app/*', '@/pages/*', '@/widgets/*'], message: 'features không được import app/pages/widgets.' },
          { group: ['@/features/teacher/*', '@/features/admin/*'], message: 'Cấm import chéo role (student ↛ teacher/admin).' },
        ],
      }],
    },
  },
  {
    files: ['src/features/teacher/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['@/app/*', '@/pages/*', '@/widgets/*'], message: 'features không được import app/pages/widgets.' },
          { group: ['@/features/student/*', '@/features/admin/*'], message: 'Cấm import chéo role (teacher ↛ student/admin).' },
        ],
      }],
    },
  },
  {
    files: ['src/features/admin/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['@/app/*', '@/pages/*', '@/widgets/*'], message: 'features không được import app/pages/widgets.' },
          { group: ['@/features/student/*', '@/features/teacher/*'], message: 'Cấm import chéo role (admin ↛ student/teacher).' },
        ],
      }],
    },
  },
  {
    files: ['server/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.commonjs,
      },
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
    },
    rules: {
      'no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
    },
  },
  // ── Boundary kiến trúc BE (ARCH-025) — CommonJS nên dùng no-restricted-modules.
  {
    files: ['server/src/modules/**/*.js'],
    rules: {
      'no-restricted-modules': ['error', { patterns: ['**/http/**'] }],
    },
  },
  {
    files: ['server/src/http/portals/**/*.js'],
    rules: {
      'no-restricted-modules': ['error', {
        patterns: ['**/*.service', '**/*.service.js', '**/*.repository*', '**/infrastructure/**'],
      }],
    },
  },
  {
    files: ['*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      'no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
    },
  },
])
