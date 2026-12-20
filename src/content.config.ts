import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { menuItemSchema } from './content/config';

const menu = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/menu' }),
  schema: menuItemSchema,
});

export const collections = { menu };
