import type * as Phaser from 'phaser';

export interface ResizeOptions {
  minWidth?: number;
  minHeight?: number;
  debounceMs?: number;
}

export interface ResizeController {
  disconnect(): void;
  applyNow(): void;
  updateOptions(options: ResizeOptions): void;
}

/**
 * Attaches a ResizeObserver to a container element and updates the Phaser Scale Manager.
 *
 * Enforces:
 * - Positive integer clamping with minWidth/minHeight honor.
 * - Skips zero or negative dimensions (hidden/detached container).
 * - Feedback loop prevention via lastAppliedSize comparison.
 * - Coalesced updates via requestAnimationFrame or debounce.
 * - Full cleanup on disconnect.
 */
export function setupResponsiveResize(
  container: HTMLElement,
  game: Phaser.Game,
  options: ResizeOptions = {},
): ResizeController {
  let minWidth = Math.max(0, options.minWidth ?? 0);
  let minHeight = Math.max(0, options.minHeight ?? 0);
  let debounceMs = Math.max(0, options.debounceMs ?? 0);

  let lastAppliedWidth = -1;
  let lastAppliedHeight = -1;
  let timerId: ReturnType<typeof setTimeout> | undefined;
  let rafId: number | undefined;
  let disconnected = false;

  const measureAndApply = (): void => {
    if (disconnected) return;
    if (!game || !game.scale) return;

    let measuredWidth = 0;
    let measuredHeight = 0;

    if (typeof container.getBoundingClientRect === 'function') {
      const rect = container.getBoundingClientRect();
      measuredWidth = rect.width;
      measuredHeight = rect.height;
    } else {
      measuredWidth = container.clientWidth;
      measuredHeight = container.clientHeight;
    }

    // Skip zero or negative dimensions (container is hidden or detached)
    if (measuredWidth <= 0 || measuredHeight <= 0) {
      return;
    }

    const width = Math.max(minWidth, Math.floor(measuredWidth));
    const height = Math.max(minHeight, Math.floor(measuredHeight));

    if (width === lastAppliedWidth && height === lastAppliedHeight) {
      return;
    }

    lastAppliedWidth = width;
    lastAppliedHeight = height;

    try {
      if (typeof (game.scale as unknown as { setParentSize?: (w: number, h: number) => void }).setParentSize === 'function') {
        (game.scale as unknown as { setParentSize: (w: number, h: number) => void }).setParentSize(width, height);
      }
      game.scale.resize(width, height);
    } catch {
      // Ignored if game is currently destroying
    }
  };

  const scheduleUpdate = (): void => {
    if (disconnected) return;

    if (debounceMs > 0) {
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
      timerId = setTimeout(measureAndApply, debounceMs);
    } else if (typeof requestAnimationFrame === 'function') {
      if (rafId !== undefined) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(measureAndApply);
    } else {
      measureAndApply();
    }
  };

  let observer: ResizeObserver | undefined;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      scheduleUpdate();
    });
    observer.observe(container);
  }

  // Initial measurement
  scheduleUpdate();

  return {
    applyNow: measureAndApply,
    updateOptions: (newOptions: ResizeOptions): void => {
      if (disconnected) return;
      if (newOptions.minWidth !== undefined) {
        minWidth = Math.max(0, newOptions.minWidth);
      }
      if (newOptions.minHeight !== undefined) {
        minHeight = Math.max(0, newOptions.minHeight);
      }
      if (newOptions.debounceMs !== undefined) {
        debounceMs = Math.max(0, newOptions.debounceMs);
      }
      scheduleUpdate();
    },
    disconnect: (): void => {
      disconnected = true;
      if (timerId !== undefined) {
        clearTimeout(timerId);
        timerId = undefined;
      }
      if (rafId !== undefined && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = undefined;
      }
      if (observer) {
        observer.disconnect();
        observer = undefined;
      }
    },
  };
}
