/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'unit',
      preset: 'jest-expo',
      // Reanimated's documented Jest setup: load its web implementation in tests.
      resolver: 'react-native-reanimated/jest/resolver',
      testMatch: ['<rootDir>/tests/unit/**/*.test.ts?(x)', '<rootDir>/src/**/*.test.ts?(x)'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/unit.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
    },
    {
      // Web-only components (*.web.tsx) rendered with react-dom in jsdom.
      displayName: 'web',
      preset: 'jest-expo/web',
      resolver: 'react-native-reanimated/jest/resolver',
      testMatch: ['<rootDir>/tests/web/**/*.test.ts?(x)'],
      setupFiles: ['<rootDir>/tests/setup/match-media.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/unit.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
    },
    {
      // Shared Edge Function modules (supabase/functions/_shared), tested in Node.
      displayName: 'functions',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/tests/functions/**/*.test.ts'],
    },
    {
      // Runs against the local Supabase stack (`npx supabase start`).
      displayName: 'integration',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
      testTimeout: 30000,
    },
  ],
};
