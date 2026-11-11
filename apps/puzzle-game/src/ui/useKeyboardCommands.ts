import * as React from 'react';
import type { Dir } from 'phaserkit/grid';
import type { CryptCommand } from '../game/bridge.js';

export interface UseKeyboardCommandsOptions {
  sendCommand: (cmd: CryptCommand) => void;
  enabled?: boolean;
}

export function useKeyboardCommands({
  sendCommand,
  enabled = true,
}: UseKeyboardCommandsOptions): void {
  React.useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Do not capture if user is typing into an input or textarea
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      let dir: Dir | undefined;

      switch (event.code) {
        case 'ArrowUp':
        case 'KeyW':
          dir = 'U';
          break;
        case 'ArrowDown':
        case 'KeyS':
          dir = 'D';
          break;
        case 'ArrowLeft':
        case 'KeyA':
          dir = 'L';
          break;
        case 'ArrowRight':
        case 'KeyD':
          dir = 'R';
          break;
        case 'KeyZ':
          event.preventDefault();
          sendCommand({ type: 'undo' });
          return;
        case 'KeyR':
          event.preventDefault();
          sendCommand({ type: 'restart' });
          return;
      }

      if (dir) {
        event.preventDefault();
        sendCommand({ type: 'move', dir });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sendCommand, enabled]);
}
