import { animateScene } from './motion.js';

const stage = document.querySelector('.stage');
const canvas = stage.querySelector('canvas');
const image = stage.querySelector('img');

// Keep the photo in place until the first frame is drawn.
function showGlass(target) {
  target.hidden = false;
  image.hidden = true;
}

async function renderLocally() {
  const { createGlass } = await import('./glass-renderer.js');
  // A transferred canvas cannot be reused for a main-thread context.
  const local = canvas.cloneNode(false);
  canvas.replaceWith(local);
  const scene = createGlass(local, image);
  if (!scene) return;
  animateScene(stage, local, scene.gl, scene.draw, () => { image.hidden = false; }, { minDensity: 1 });
  showGlass(local);
}

async function renderInWorker() {
  const bitmap = await createImageBitmap(image);
  let worker, stop;
  try {
    worker = new Worker(new URL('./glass.worker.js', import.meta.url), { type: 'module' });
    const target = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: target, bitmap }, [target, bitmap]);
  } catch (error) {
    bitmap.close();
    worker?.terminate();
    throw error;
  }

  // A slow GPU should never accumulate a queue of outdated pointer positions.
  let busy = false, pending = null, size;
  function draw(...view) {
    if (busy) {
      pending = view;
      return;
    }
    busy = true;
    worker.postMessage({ size, view });
  }
  function failed() {
    if (stop) stop();
    else {
      worker.terminate();
      renderLocally().catch(() => { image.hidden = false; });
    }
  }
  worker.onerror = failed;
  worker.onmessage = ({ data }) => {
    if (data === 'ready') {
      stop = animateScene(stage, canvas, null, draw, () => {
        worker.terminate();
        image.hidden = false;
      }, { minDensity: 1, resizeBuffer: value => { size = value; } });
    } else if (data === 'drawn') {
      if (canvas.hidden) showGlass(canvas);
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
  await image.decode();
  if (canvas.transferControlToOffscreen && window.Worker && window.createImageBitmap) {
    try {
      await renderInWorker();
      return;
    } catch { /* Continue with the same renderer on the main thread. */ }
  }
  await renderLocally();
}

start().catch(() => { image.hidden = false; });
