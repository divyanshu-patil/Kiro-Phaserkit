// Setup canvas 2d context and requestAnimationFrame for jsdom before Phaser loads

if (typeof window !== 'undefined') {
  window.focus = () => {};
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = (cb: FrameRequestCallback) =>
      setTimeout(() => cb(performance.now()), 16) as unknown as number;
    window.cancelAnimationFrame = (id: number) => clearTimeout(id);
  }

  const dummyContext = {
    fillRect: () => {},
    clearRect: () => {},
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: () => {},
    createImageData: () => ({ data: new Uint8ClampedArray() }),
    setTransform: () => {},
    drawImage: () => {},
    save: () => {},
    fillText: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    arc: () => {},
    fill: () => {},
    measureText: () => ({ width: 0 }),
    transform: () => {},
    rect: () => {},
    clip: () => {},
  };

  HTMLCanvasElement.prototype.getContext = function (type: string) {
    if (type === '2d') {
      return dummyContext as unknown as CanvasRenderingContext2D;
    }
    return null;
  } as typeof HTMLCanvasElement.prototype.getContext;

  // In JSDOM, Image elements don't trigger onload for data URIs
  const originalSrcDescriptor = Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    'src',
  );
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    set(value: string) {
      if (originalSrcDescriptor?.set) {
        originalSrcDescriptor.set.call(this, value);
      }
      setTimeout(() => {
        if (typeof this.onload === 'function') {
          this.onload(new Event('load'));
        }
      }, 0);
    },
    get() {
      return originalSrcDescriptor?.get ? originalSrcDescriptor.get.call(this) : '';
    },
    configurable: true,
  });
}
