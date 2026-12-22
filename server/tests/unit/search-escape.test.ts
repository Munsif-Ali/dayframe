import { describe, expect, it } from 'vitest';
import { escapeFtsQuery } from '../../src/services/search.service.js';

describe('escapeFtsQuery', () => {
  it('wraps tokens in quotes with prefix wildcard', () => {
    expect(escapeFtsQuery('hello world')).toBe('"hello"* "world"*');
  });

  it('safely escapes punctuation like C++, foo:bar, and (test)', () => {
    expect(escapeFtsQuery('C++ foo:bar (test)')).toBe('"C++"* "foo:bar"* "(test)"*');
  });

  it('strips double quotes and returns empty string for blank input', () => {
    expect(escapeFtsQuery('   ')).toBe('');
    expect(escapeFtsQuery('"hello" "world"')).toBe('"hello"* "world"*');
  });
});
