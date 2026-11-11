// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { normalizeConfig } from './normalize-config.js';

describe('normalizeConfig', () => {
  it('does not mutate the caller config object', () => {
    const original = {
      width: 400,
      height: 300,
      scale: { mode: 1 },
    };
    const container = document.createElement('div');

    const result = normalizeConfig(original, container);

    expect(result).not.toBe(original);
    expect(result.scale).not.toBe(original.scale);
    expect(original.scale.mode).toBe(1);
    expect((original as { parent?: unknown }).parent).toBeUndefined();
  });

  it('resolves factory functions', () => {
    const container = document.createElement('div');
    const factory = () => ({ width: 500, height: 400 });

    const result = normalizeConfig(factory, container);

    expect(result.width).toBe(500);
    expect(result.parent).toBe(container);
  });

  it('binds parent and scale.parent to container', () => {
    const container = document.createElement('div');
    const result = normalizeConfig({}, container);

    expect(result.parent).toBe(container);
    expect(result.scale?.parent).toBe(container);
  });

  it('defaults scale mode to RESIZE (3) when omitted', () => {
    const container = document.createElement('div');
    const result = normalizeConfig({}, container);

    expect(result.scale?.mode).toBe(3);
  });

  it('preserves explicit scale mode if provided', () => {
    const container = document.createElement('div');
    const result = normalizeConfig({ scale: { mode: 2 } }, container);

    expect(result.scale?.mode).toBe(2);
  });
});
