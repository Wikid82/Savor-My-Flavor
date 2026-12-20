import { describe, it, expect } from 'vitest';
import { menuItemSchema, scheduleEntrySchema } from './config';

describe('menuItemSchema', () => {
  it('accepts a valid item', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: 'Entrees' })).not.toThrow();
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

describe('scheduleEntrySchema', () => {
  it('accepts a valid entry', () => {
    expect(() => scheduleEntrySchema.parse({
      day: 'Monday', startTime: '11:00', endTime: '14:00',
      locationName: 'Downtown Plaza', address: '123 Main St',
    })).not.toThrow();
  });
  it('rejects an invalid day', () => {
    expect(() => scheduleEntrySchema.parse({
      day: 'Someday', startTime: '11:00', endTime: '14:00',
      locationName: 'Downtown Plaza', address: '123 Main St',
    })).toThrow();
  });
});
