// A successful draw call can still leave an empty WebGL buffer on mobile.
// Each of our forms crosses the middle row. Read only that row at startup,
// never on the animation loop, before replacing the static image.
export function hasRenderedFrame(gl) {
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  if (!width || !height || gl.isContextLost()) return false;
  const row = new Uint8Array(width * 4);
  gl.readPixels(0, Math.floor(height / 2), width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
  for (let i = 0; i < row.length; i += 4) {
    if (row[i + 3] && row[i + 1] > 12) return true;
  }
  return false;
}

// Restoring a WebGL context invalidates shaders, buffers and textures.
// Recreate all of them and replace the old listeners, including pause.
export function mountScene(stage, create, options) {
  const canvas = stage.querySelector('canvas');
  let loop;
  function start() {
    try {
      const scene = create(canvas);
      if (scene) loop = animateScene(stage, canvas, scene, options);
    } catch { /* Leave the static image visible if initialization fails. */ }
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    loop?.stop();
  });
  canvas.addEventListener('webglcontextrestored', start);
  start();
}

// Observe the always-sized wrapper. A hidden canvas has no intersection
// and on a slow first layout may have no drawable size yet.
export function animateScene(stage, canvas, { gl, draw, resizeBuffer }, { minDensity = 1.35, onStop } = {}) {
  const holder = canvas.parentElement;
  const image = holder.querySelector('img');
  const button = stage.querySelector('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  let visible = true, paused = button.classList.contains('paused');
  let frame = 0, last = 0, time = 0, bufferSize = 0;
  let x = 0, y = 0, yaw = 0, pitch = 0, scroll = 0;

  function present() {
    if (signal.aborted || document.hidden || !bufferSize || canvas.hidden) return;
    image.hidden = true;
    button.hidden = reduced.matches;
  }

  function suspend() {
    cancelAnimationFrame(frame);
    image.hidden = false;
    canvas.hidden = button.hidden = true;
  }

  function paint(now) {
    if (signal.aborted || document.hidden || !visible) return;
    if (!last || now - last >= 1000 / 30 - 1) {
      if (!paused && !reduced.matches) {
        time += last ? Math.min(now - last, 60) / 1000 : 0;
        yaw += (x - yaw) * .09;
        pitch += (y - pitch) * .09;
        scroll = Math.min(1, window.scrollY / Math.max(1, stage.clientHeight));
      }
      last = now;
      try {
        if (reduced.matches) draw(0, 0, 0, 0);
        else draw(time, yaw, pitch, scroll);
        // OffscreenCanvas confirms the frame asynchronously in plasma.js.
        if (gl && !image.hidden) {
          if (!hasRenderedFrame(gl)) return stop();
          present();
        }
      } catch {
        return stop();
      }
    }
    if (!paused && !reduced.matches) frame = requestAnimationFrame(paint);
  }

  function update() {
    cancelAnimationFrame(frame);
    if (signal.aborted) return;
    if (document.hidden) return suspend();
    if (!visible) return;
    const density = Math.min(matchMedia('(pointer: coarse)').matches ? 2 : Infinity, Math.max(minDensity, devicePixelRatio));
    const size = Math.min(1200, Math.round(holder.clientWidth * density));
    if (!size) return suspend();
    canvas.hidden = false;
    button.hidden = reduced.matches || !image.hidden;
    if (bufferSize !== size) {
      bufferSize = size;
      if (resizeBuffer) resizeBuffer(size);
      else {
        canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
      }
    }
    last = 0;
    paint(performance.now());
  }

  const geometry = new ResizeObserver(update);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  geometry.observe(holder);
  visibility.observe(holder);
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches || paused) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    x = (event.clientX - rect.x) / rect.width - .5;
    y = (event.clientY - rect.y) / rect.height - .5;
  }, { signal });
  stage.addEventListener('pointerleave', () => { x = y = 0; }, { signal });
  button.addEventListener('click', () => {
    paused = !paused;
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Spela animationen' : 'Pausa animationen');
    update();
  }, { signal });
  reduced.addEventListener('change', update, { signal });
  document.addEventListener('visibilitychange', update, { signal });
  window.addEventListener('pagehide', suspend, { signal });
  window.addEventListener('pageshow', update, { signal });
  function stop() {
    if (signal.aborted) return;
    events.abort();
    geometry.disconnect();
    visibility.disconnect();
    suspend();
    onStop?.();
  }
  update();
  return { stop, present };
}

export function linkProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}
