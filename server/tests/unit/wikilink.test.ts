import { describe, expect, it } from 'vitest';
import { extractWikiLinks } from '../../src/utils/wikilink.js';

describe('extractWikiLinks', () => {
  it('extracts simple [[Title]] and [[Title|Alias]] links', () => {
    const content = 'See [[Design Notes]] and [[Architecture|arch doc]] for details.';
    expect(extractWikiLinks(content)).toEqual(['Design Notes', 'Architecture']);
  });

  it('trims whitespace and discards empty or whitespace-only targets', () => {
    const content = 'Ignore [[]], [[   ]], [[ | alias]], and keep [[  Valid Note  ]].';
    expect(extractWikiLinks(content)).toEqual(['Valid Note']);
  });

  it('deduplicates targets case-insensitively while preserving first-seen casing', () => {
    const content = 'First [[API Contract]], later [[api contract|Contract]] and [[API CONTRACT]].';
    expect(extractWikiLinks(content)).toEqual(['API Contract']);
  });

  it('ignores multi-line brackets', () => {
    const content = 'Not a link:\n[[Line one\nLine two]]\nReal: [[Single Line]]';
    expect(extractWikiLinks(content)).toEqual(['Single Line']);
  });
});
