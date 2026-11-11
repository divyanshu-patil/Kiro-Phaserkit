// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import * as ReactPkg from '@phaserkit/react';

describe('@phaserkit/react package consumption', () => {
  it('exports all public components, hooks, error classes, and utilities from root', () => {
    // Component
    expect(ReactPkg.PhaserGame).toBeDefined();
    expect(React.isValidElement(React.createElement(ReactPkg.PhaserGame, { config: {} }))).toBe(true);

    // Context & Hooks
    expect(typeof ReactPkg.usePhaserGame).toBe('function');
    expect(typeof ReactPkg.useGameSnapshot).toBe('function');
    expect(typeof ReactPkg.useGameEvent).toBe('function');
    expect(typeof ReactPkg.useGameEvents).toBe('function');
    expect(typeof ReactPkg.useGameCommand).toBe('function');
    expect(typeof ReactPkg.useGameCommands).toBe('function');
    expect(typeof ReactPkg.useSceneEvent).toBe('function');

    // Utilities & Configuration
    expect(typeof ReactPkg.normalizeConfig).toBe('function');
    expect(typeof ReactPkg.setupResponsiveResize).toBe('function');

    // Errors
    expect(ReactPkg.ReactIntegrationError).toBeDefined();
    expect(ReactPkg.ReactIntegrationErrorCode).toBeDefined();
    expect(ReactPkg.ReactIntegrationErrorCode.GAME_CONSTRUCTION_FAILED).toBe('GAME_CONSTRUCTION_FAILED');
  });

  it('allows instantiation of error types through public exports', () => {
    const err = new ReactPkg.ReactIntegrationError(
      ReactPkg.ReactIntegrationErrorCode.SCENE_NOT_FOUND,
      'Scene missing',
    );
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe('SCENE_NOT_FOUND');
    expect(err.message).toBe('Scene missing');
  });
});
