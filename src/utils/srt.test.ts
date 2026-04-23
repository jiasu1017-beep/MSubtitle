import { describe, it, expect } from 'vitest';
import { buildSrt } from './srt';

describe('buildSrt', () => {
  it('builds empty SRT for empty segments', () => {
    expect(buildSrt([])).toBe('');
  });

  it('builds single segment correctly', () => {
    const segments = [{
      id: '1',
      start: 0,
      end: 1,
      sourceText: 'Hello',
      translatedText: '你好',
    }];
    expect(buildSrt(segments)).toBe('1\n00:00:00,000 --> 00:00:01,000\n你好');
  });

  it('uses sourceText when translatedText is empty', () => {
    const segments = [{
      id: '1',
      start: 0,
      end: 1,
      sourceText: 'Hello',
      translatedText: '',
    }];
    expect(buildSrt(segments)).toBe('1\n00:00:00,000 --> 00:00:01,000\nHello');
  });

  it('builds multiple segments with correct numbering', () => {
    const segments = [
      { id: '1', start: 0, end: 1, sourceText: 'A', translatedText: 'X' },
      { id: '2', start: 1, end: 2, sourceText: 'B', translatedText: 'Y' },
    ];
    const result = buildSrt(segments);
    expect(result).toContain('1\n');
    expect(result).toContain('2\n');
    expect(result).not.toContain('3\n');
  });

  it('trims whitespace from text', () => {
    const segments = [{
      id: '1',
      start: 0,
      end: 1,
      sourceText: '  Hello  ',
      translatedText: '  你好  ',
    }];
    expect(buildSrt(segments)).toBe('1\n00:00:00,000 --> 00:00:01,000\n你好');
  });
});