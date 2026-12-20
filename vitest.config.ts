import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
  test: {
    // docker/calendar is its own package with its own dependencies (node-ical);
    // run its tests with `npm test` inside that folder.
    exclude: [...configDefaults.exclude, 'docker/calendar/**'],
  },
});
