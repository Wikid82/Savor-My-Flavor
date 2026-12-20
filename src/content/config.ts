import { z } from 'astro/zod';

export const menuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  category: z.string().min(1),
  // Optional heading inside a category (e.g. "Lent", "Greek", "Oktoberfest"
  // under Flavor of the Day). Items without one list first, ungrouped.
  subcategory: z.string().optional(),
  image: z.string().optional(),
  // Lets the owner hide an item without deleting it (seasonal/occasional items).
  enabled: z.boolean().default(true),
  // Shows a "New Item" ribbon on the menu card.
  isNew: z.boolean().default(false),
});
