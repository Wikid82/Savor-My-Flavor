import { describe, it, expect } from 'vitest';
import { menuItemSchema } from './config';

describe('menuItemSchema', () => {
  it('accepts a valid item', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: 'Entrees' })).not.toThrow();
  });
  it('accepts an optional subcategory', () => {
    expect(menuItemSchema.parse({ name: 'Gyro', price: 15, category: 'Flavor of the Day', subcategory: 'Greek' }).subcategory).toBe('Greek');
    expect(menuItemSchema.parse({ name: 'Gyro', price: 15, category: 'Flavor of the Day' }).subcategory).toBeUndefined();
  });
  it('defaults isNew to false and accepts true', () => {
    expect(menuItemSchema.parse({ name: 'Gyro', price: 15, category: 'Staples' }).isNew).toBe(false);
    expect(menuItemSchema.parse({ name: 'Gyro', price: 15, category: 'Staples', isNew: true }).isNew).toBe(true);
  });
  it('defaults enabled to true', () => {
    expect(menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: 'Entrees' }).enabled).toBe(true);
  });
  it('accepts enabled: false', () => {
    expect(menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: 'Entrees', enabled: false }).enabled).toBe(false);
  });
  it('rejects a negative price', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: -1, category: 'Entrees' })).toThrow();
  });
  it('rejects an empty category', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: '' })).toThrow();
  });
});
