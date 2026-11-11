import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../examples/react-example/dist');

// Simple static server for the built react-example Vite bundle
function createStaticServer(): Promise<{ server: http.Server; url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const mimeTypes: Record<string, string> = {
      '.html': 'text/html',
      '.js': 'application/javascript',
      '.css': 'text/css',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.svg': 'image/svg+xml',
      '.json': 'application/json',
    };

    const server = http.createServer((req, res) => {
      const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
      let pathname = parsedUrl.pathname;
      if (pathname === '/') pathname = '/index.html';

      const filePath = path.join(distDir, pathname);
      fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
          // SPA fallback to index.html
          const fallbackPath = path.join(distDir, 'index.html');
          fs.readFile(fallbackPath, (readErr, content) => {
            if (readErr) {
              res.writeHead(404);
              res.end('Not found');
            } else {
              res.writeHead(200, { 'Content-Type': 'text/html' });
              res.end(content);
            }
          });
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        fs.createReadStream(filePath).pipe(res);
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as { port: number };
      const url = `http://127.0.0.1:${address.port}`;
      resolve({
        server,
        url,
        close: () => new Promise((res) => server.close(() => res())),
      });
    });
  });
}

async function runBrowserAudit() {
  console.log('🚀 Starting Browser Integration Audit with Playwright & Real Chrome...');
  const { url, close } = await createStaticServer();
  console.log(`📡 Static server running at ${url}`);

  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    console.log(`[Browser Console ${msg.type()}]`, msg.text());
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  try {
    // 1. Navigate to example application
    console.log('1️⃣ Navigating to React application...');
    await page.goto(url, { waitUntil: 'networkidle' });

    // 2. Canvas creation and Strict Mode verification
    console.log('2️⃣ Verifying canvas creation & Strict Mode double-mount...');
    await page.waitForSelector('canvas', { timeout: 10000 });
    const canvasCount = await page.locator('canvas').count();
    if (canvasCount !== 1) {
      throw new Error(`Expected exactly 1 canvas, found ${canvasCount}`);
    }
    console.log('   ✓ Exactly 1 canvas created (no duplicates under React Strict Mode)');

    // 3. Snapshot and boundary communication verification
    console.log('3️⃣ Verifying bridge snapshot publishing & React HUD update...');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="status-val"]');
      return el && el.textContent === 'running';
    }, { timeout: 10000 });

    const initialColor = await page.locator('[data-testid="color-val"]').textContent();
    console.log(`   ✓ Scene running, initial snapshot color: ${initialColor}`);

    // 4. Interaction: send command from React into Phaser Scene
    console.log('4️⃣ Testing React UI interaction: Send "Green" color command...');
    await page.click('[data-testid="btn-green"]');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="color-val"]');
      return el && el.textContent === '#48bb78';
    }, { timeout: 5000 });
    console.log('   ✓ Phaser Scene received command, updated state, and published snapshot (#48bb78)');

    console.log('   Testing Pulse command...');
    await page.click('[data-testid="btn-pulse"]');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="pulse-val"]');
      return el && el.textContent === '1';
    }, { timeout: 5000 });
    console.log('   ✓ Pulse command received and snapshot pulseCount incremented to 1');

    // 5. Responsive resizing
    console.log('5️⃣ Testing responsive resizing...');
    const initialCanvasBox = await page.locator('canvas').boundingBox();
    if (!initialCanvasBox) throw new Error('Canvas bounding box missing');
    console.log(`   Initial canvas size: ${Math.round(initialCanvasBox.width)}x${Math.round(initialCanvasBox.height)}`);

    // Change container height slider to 600px using Playwright fill
    await page.locator('[data-testid="height-slider"]').fill('600');

    // Wait for Phaser scale manager to resize canvas to 600px
    await page.waitForFunction(() => {
      const canvas = document.querySelector('canvas');
      return canvas && canvas.height === 600;
    }, { timeout: 5000 });

    const resizedCanvasBox = await page.locator('canvas').boundingBox();
    console.log(`   Resized canvas dimensions: ${Math.round(resizedCanvasBox!.width)}x${Math.round(resizedCanvasBox!.height)} (canvas.height: 600)`);
    const canvasCountAfterResize = await page.locator('canvas').count();
    if (canvasCountAfterResize !== 1) {
      throw new Error(`Expected 1 canvas after resize, found ${canvasCountAfterResize}`);
    }
    console.log('   ✓ Responsive resize verified: Scale manager adjusted canvas.height to 600 without duplicate canvases');

    // 6. Destruction and Unmount
    console.log('6️⃣ Testing game destruction upon unmount...');
    await page.click('[data-testid="mount-btn"]');
    await page.waitForSelector('[data-testid="unmounted-msg"]', { timeout: 5000 });

    const canvasCountAfterUnmount = await page.locator('canvas').count();
    if (canvasCountAfterUnmount !== 0) {
      throw new Error(`Expected 0 canvases after unmount, found ${canvasCountAfterUnmount}`);
    }
    console.log('   ✓ Canvas completely removed from DOM, game destroyed');

    // 7. Remount without Leaks
    console.log('7️⃣ Testing remounting (fresh game instance lifecycle)...');
    await page.click('[data-testid="mount-btn"]');
    await page.waitForSelector('canvas', { timeout: 5000 });

    const canvasCountAfterRemount = await page.locator('canvas').count();
    if (canvasCountAfterRemount !== 1) {
      throw new Error(`Expected exactly 1 canvas on remount, found ${canvasCountAfterRemount}`);
    }

    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="status-val"]');
      return el && el.textContent === 'running';
    }, { timeout: 5000 });

    // Send a command to the remounted game
    await page.click('[data-testid="btn-purple"]');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="color-val"]');
      return el && el.textContent === '#9f7aea';
    }, { timeout: 5000 });
    console.log('   ✓ Remounted game functioning normally, received purple command (#9f7aea)');

    if (consoleErrors.length > 0) {
      console.warn('⚠️ Console errors during test:', consoleErrors);
    } else {
      console.log('   ✓ Clean browser run: 0 console errors or unhandled exceptions');
    }

    console.log('\n🎉 ALL REAL BROWSER INTEGRATION CHECKS PASSED SUCCESSFULLY!');
  } finally {
    await browser.close();
    await close();
  }
}

runBrowserAudit().catch((err) => {
  console.error('❌ Browser Integration Audit Failed:', err);
  process.exit(1);
});
