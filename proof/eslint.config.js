// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/*', 'coverage/*', 'website/*'],
  },
  {
    // Text with caps for the phone's text size: see src/components/Text.tsx.
    files: ['src/**/*.tsx', 'src/**/*.ts'],
    ignores: ['src/components/Text.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message: "Use Text from '@/components/Text': it caps the phone's text size where layouts are fixed.",
            },
          ],
        },
      ],
    },
  },
]);
