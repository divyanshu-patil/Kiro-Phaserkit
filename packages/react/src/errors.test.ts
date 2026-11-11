import { describe, it, expect } from 'vitest';
import {
  normalizeError,
  ReactIntegrationError,
  ReactIntegrationErrorCode,
} from './errors.js';

describe('normalizeError', () => {
  it('returns ReactIntegrationError unchanged', () => {
    const err = new ReactIntegrationError(
      ReactIntegrationErrorCode.GAME_BOOT_FAILED,
      'Failed',
    );
    expect(normalizeError(err)).toBe(err);
  });

  it('wraps generic Error preserving message and cause', () => {
    const cause = new Error('original error');
    const result = normalizeError(cause, ReactIntegrationErrorCode.GAME_CONSTRUCTION_FAILED);

    expect(result).toBeInstanceOf(ReactIntegrationError);
    expect(result.code).toBe(ReactIntegrationErrorCode.GAME_CONSTRUCTION_FAILED);
    expect(result.message).toBe('original error');
    expect(result.cause).toBe(cause);
  });

  it('captures code property from cause into details', () => {
    const phaserKitError = Object.assign(new Error('Spawn in solid'), {
      code: 'SPAWN_IN_SOLID',
    });
    const result = normalizeError(phaserKitError);

    expect(result.details).toEqual({ originalCode: 'SPAWN_IN_SOLID' });
  });

  it('handles string causes', () => {
    const result = normalizeError('something went wrong');
    expect(result.message).toBe('something went wrong');
  });
});
