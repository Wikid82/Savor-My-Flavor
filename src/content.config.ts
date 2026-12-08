import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { menuItemSchema, scheduleEntrySchema } from './content/config';

const menu = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/menu' }),
  schema: menuItemSchema,
});

const schedule = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/schedule' }),
  schema: scheduleEntrySchema,
});

export const collections = { menu, schedule };
