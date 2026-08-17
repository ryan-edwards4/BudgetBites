import { describe, it, expect } from 'vitest';
import { isNetworkError } from './api';

describe('isNetworkError', () => {
  it('recognizes Chrome/Edge fetch failure wording', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
  });

  it('recognizes Firefox fetch failure wording', () => {
    expect(isNetworkError(new TypeError('NetworkError when attempting to fetch resource.'))).toBe(true);
  });

  it('recognizes Safari fetch failure wording', () => {
    expect(isNetworkError(new TypeError('Load failed'))).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(isNetworkError(new TypeError('LOAD FAILED'))).toBe(true);
  });

  it('does not treat a plain Error as a network error, even with matching text', () => {
    // Must be a TypeError specifically — a handler-thrown Error with similar
    // wording (e.g. a parsed API error message) should not be misclassified.
    expect(isNetworkError(new Error('Load failed'))).toBe(false);
  });

  it('does not treat an unrelated TypeError as a network error', () => {
    expect(isNetworkError(new TypeError("Cannot read properties of undefined (reading 'foo')"))).toBe(false);
  });

  it('handles non-Error inputs without throwing', () => {
    expect(isNetworkError(null)).toBe(false);
    expect(isNetworkError(undefined)).toBe(false);
    expect(isNetworkError('Failed to fetch')).toBe(false);
  });
});
