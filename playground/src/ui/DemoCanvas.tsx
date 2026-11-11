// The only place the docs mount Phaser. Lazy-loaded so the landing page and text pages ship no engine code.
import * as Phaser from 'phaser';
import { useCallback, useMemo } from 'react';
import { PhaserGame, type PhaserGameHandle, type PhaserGameProps } from '@phaserkit/react';

export interface DemoCanvasProps {
  scene: Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
  width: number; height: number; gravity: number;
  bridge?: PhaserGameProps['bridge'];
  onReady?: (h: PhaserGameHandle) => void;
}

export default function DemoCanvas({ scene, width, height, gravity, bridge, onReady }: DemoCanvasProps) {
  const config = useMemo<Phaser.Types.Core.GameConfig>(() => ({
    type: Phaser.AUTO, width, height, backgroundColor: '#161a26', pixelArt: true, banner: false, audio: { noAudio: true },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: gravity } } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [scene],
  }), [scene, width, height, gravity]);
  // PhaserGame resizes the game to its container; keep the fixed-size world fully visible by zooming each scene's camera to fit.
  const ready = useCallback((h: PhaserGameHandle) => {
    const fit = () => h.game.scene.getScenes(true).forEach((s) => {
      const cam = s.cameras.main;
      const z = Math.min(h.game.scale.width / width, h.game.scale.height / height);
      if (Math.abs(cam.zoom - z) > 0.001) { cam.setZoom(z); }
      cam.centerOn(width / 2, height / 2);
    });
    h.game.events.on('prerender', fit);
    onReady?.(h);
  }, [width, height, onReady]);
  return <PhaserGame config={config} bridge={bridge} onReady={ready} />;
}
