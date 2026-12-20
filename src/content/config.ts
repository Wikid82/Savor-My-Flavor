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

export const scheduleEntrySchema = z.object({
  day: z.enum(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']),
  startTime: z.string(),
  endTime: z.string(),
  locationName: z.string().min(1),
  address: z.string().min(1),
});
