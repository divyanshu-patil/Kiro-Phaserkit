import {
  ReactIntegrationError,
  ReactIntegrationErrorCode,
} from './types.js';

export { ReactIntegrationError, ReactIntegrationErrorCode };

/**
 * Normalizes an unknown caught value into a typed ReactIntegrationError.
 * Preserves PhaserKitError details and error causes.
 */
export function normalizeError(
  cause: unknown,
  code: ReactIntegrationErrorCode = ReactIntegrationErrorCode.GAME_BOOT_FAILED,
  fallbackMessage = 'Phaser integration encountered an error',
): ReactIntegrationError {
  if (cause instanceof ReactIntegrationError) {
    return cause;
  }

  if (cause instanceof Error) {
    const details =
      'code' in cause && typeof (cause as { code?: unknown }).code === 'string'
        ? { originalCode: (cause as { code: string }).code }
        : undefined;

    return new ReactIntegrationError(
      code,
      cause.message || fallbackMessage,
      cause,
      details,
    );
  }

  return new ReactIntegrationError(
    code,
    typeof cause === 'string' ? cause : fallbackMessage,
    cause,
  );
}
