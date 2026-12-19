import { describe, expect, it } from 'vitest';
import { isChristmasDay, isHolidaySeason } from './seasonal';

describe('isChristmasDay', () => {
  it('returns false before Christmas Day (e.g. December 10 and December 24)', () => {
    expect(isChristmasDay(new Date(2026, 11, 10, 12, 0))).toBe(false);
    expect(isChristmasDay(new Date(2026, 11, 24, 23, 59))).toBe(false);
  });

  it('returns true only on December 25', () => {
    expect(isChristmasDay(new Date(2026, 11, 25, 0, 0))).toBe(true);
    expect(isChristmasDay(new Date(2026, 11, 25, 18, 30))).toBe(true);
  });

  it('returns false after Christmas Day', () => {
    expect(isChristmasDay(new Date(2026, 11, 26, 0, 0))).toBe(false);
  });
});

describe('isHolidaySeason', () => {
  it('is active throughout December and early January', () => {
    expect(isHolidaySeason(new Date(2026, 11, 10))).toBe(true);
    expect(isHolidaySeason(new Date(2026, 11, 25))).toBe(true);
    expect(isHolidaySeason(new Date(2027, 0, 2))).toBe(true);
  });

  it('is inactive outside the holiday season', () => {
    expect(isHolidaySeason(new Date(2026, 10, 30))).toBe(false);
    expect(isHolidaySeason(new Date(2027, 0, 3))).toBe(false);
  });
});