import { createGlass } from './glass-renderer.js';
import { hasRenderedFrame } from './motion.js';

let renderer;
self.onmessage = ({ data }) => {
  if (data.canvas) {
    const { canvas, bitmap } = data;
    canvas.addEventListener('webglcontextlost', () => self.postMessage('lost'), { once: true });
    renderer = createGlass(canvas, bitmap);
    bitmap.close();
    self.postMessage(renderer ? 'ready' : 'unsupported');
    return;
  }
  const { gl, draw } = renderer;
  const { size, view } = data;
  const resized = gl.canvas.width !== size || gl.canvas.height !== size;
  if (resized) {
    gl.canvas.width = gl.canvas.height = size;
    gl.viewport(0, 0, size, size);
  }
  draw(...view);
  if (gl.isContextLost() || ((resized || data.verify) && !hasRenderedFrame(gl))) {
    self.postMessage('lost');
    return;
  }
  self.postMessage('drawn');
};
