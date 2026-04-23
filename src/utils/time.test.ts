import { describe, it, expect } from 'vitest';
import { formatTimestamp } from './time';

describe('formatTimestamp', () => {
  it('formats zero correctly', () => {
    expect(formatTimestamp(0)).toBe('00:00:00,000');
  });

  it('formats seconds correctly', () => {
    expect(formatTimestamp(5.5)).toBe('00:00:05,500');
  });

  it('formats minutes correctly', () => {
    expect(formatTimestamp(65)).toBe('00:01:05,000');
  });

  it('formats hours correctly', () => {
    expect(formatTimestamp(3661)).toBe('01:01:01,000');
  });

  it('handles negative values by treating as zero', () => {
    expect(formatTimestamp(-10)).toBe('00:00:00,000');
  });

  it('rounds milliseconds correctly', () => {
    expect(formatTimestamp(1.234)).toBe('00:00:01,234');
  });
});