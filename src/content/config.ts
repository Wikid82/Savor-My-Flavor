import { z } from 'astro/zod';

export const menuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  category: z.string().min(1),
  image: z.string().optional(),
  // Lets the owner hide an item without deleting it (seasonal/occasional items).
  enabled: z.boolean().default(true),
});
