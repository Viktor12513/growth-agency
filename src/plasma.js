import { animateScene, mountScene } from './motion.js';

const stage = document.querySelector('.stage');
const canvas = stage.querySelector('canvas');
const image = stage.querySelector('.glass img');

async function renderLocally() {
  const { createGlass } = await import('./glass-renderer.js');
  // A transferred canvas cannot be reused for a main-thread context.
  const local = canvas.cloneNode(false);
  canvas.replaceWith(local);
  mountScene(stage, target => createGlass(target, image), { minDensity: 1 });
}

async function renderInWorker() {
  const bitmap = await createImageBitmap(image);
  let worker, loop;
  try {
    worker = new Worker(new URL('./glass.worker.js', import.meta.url), { type: 'module' });
    const target = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: target, bitmap }, [target, bitmap]);
  } catch (error) {
    bitmap.close();
    worker?.terminate();
    throw error;
  }

  // Some mobile browsers expose OffscreenCanvas but never return a frame.
  // Limit waiting at startup and on resume, without timing every animation frame.
  let timeout = setTimeout(failed, 5000);
  let stopped = false, busy = false, pending = null, size, sentSize;
  function failed() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    worker.terminate();
    loop?.stop();
    renderLocally().catch(() => { image.hidden = false; });
  }

  function draw(...view) {
    if (stopped) return;
    const verify = !image.hidden;
    if (verify && !timeout) timeout = setTimeout(failed, 5000);
    if (busy) {
      pending = view;
      return;
    }
    busy = true;
    sentSize = size;
    worker.postMessage({ size, view, verify });
  }

  worker.onerror = worker.onmessageerror = failed;
  worker.onmessage = ({ data }) => {
    if (stopped) return;
    if (timeout) {
      clearTimeout(timeout);
      timeout = 0;
    }
    if (data === 'ready') {
      try {
        loop = animateScene(stage, canvas, {
          draw, resizeBuffer: value => { size = value; },
        }, { minDensity: 1, onStop: failed });
      } catch { failed(); }
    } else if (data === 'drawn') {
      if (sentSize === size && !image.hidden) loop.present();
      busy = false;
      if (pending) {
        const view = pending;
        pending = null;
        draw(...view);
      }
    } else failed();
  };
}

async function start() {
  try {
    await image.decode();
  } catch {
    // The responsive source can change or fail while the phone rotates.
    // Retry once with a different file, also used as the WebGL texture.
    if (!image.naturalWidth) {
      const small = '/images/plasma-glass-768.webp';
      if (!image.currentSrc.endsWith(small)) image.src = small;
      image.removeAttribute('srcset');
      await image.decode();
    }
  }
  if (canvas.transferControlToOffscreen && window.Worker && window.createImageBitmap) {
    try {
      await renderInWorker();
      return;
    } catch { /* Continue with the same renderer on the main thread. */ }
  }
  await renderLocally();
}

start().catch(() => { image.hidden = false; });
