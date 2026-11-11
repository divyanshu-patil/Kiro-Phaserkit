import { useMemo, useState } from 'react';
import { PhaserGame } from '@phaserkit/react';
import * as Phaser from 'phaser';
import { useGameCommand, useGameEvent, useGameSnapshot } from '@phaserkit/react';
import { createBridge } from './bridge';
import { createScene } from './scene';

// React owns the shell (buttons, readouts); Phaser owns the canvas and the loop.
export function App() {
  const bridge = useMemo(createBridge, []);
  const snapshot = useGameSnapshot(bridge);
  const send = useGameCommand(bridge);
  const [last, setLast] = useState('none');
  useGameEvent(bridge, 'door', (e) => setLast(e.open ? 'door opened' : 'door closed'));
  const config = useMemo<Phaser.Types.Core.GameConfig>(() => ({
    type: Phaser.AUTO, width: 480, height: 288, backgroundColor: '#161a26', pixelArt: true,
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 900 } } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [createScene(bridge)],
  }), [bridge]);
  return (
    <div>
      <div style={{ aspectRatio: '480 / 288' }}><PhaserGame config={config} bridge={bridge} /></div>
      <p>Crates: {snapshot?.crates ?? 0} | powered: {String(snapshot?.powered)} | last event: {last}</p>
      <button type="button" onClick={() => send({ type: 'drop' })}>Drop crate</button>{' '}
      <button type="button" onClick={() => send({ type: 'clear' })}>Clear</button>
    </div>
  );
}
