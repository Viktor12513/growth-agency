// One animation loop per visible scene. Still frames also work on resize.
export function animateScene(stage, canvas, gl, draw, fallback, { minDensity = 1.35, resizeBuffer } = {}) {
  const button = stage.querySelector('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, paused = false;
  let frame = 0, last = 0, time = 0;
  let x = 0, y = 0, yaw = 0, pitch = 0, scroll = 0;

  function paint(now) {
    if (!last || now - last >= 1000 / 30 - 1) {
      time += last ? Math.min(now - last, 60) / 1000 : 0;
      last = now;
      yaw += (x - yaw) * .09;
      pitch += (y - pitch) * .09;
      scroll = Math.min(1, window.scrollY / stage.clientHeight);
      draw(time, yaw, pitch, scroll);
    }
    frame = requestAnimationFrame(paint);
  }

  function update() {
    cancelAnimationFrame(frame);
    last = 0;
    button.hidden = reduced.matches;
    if (reduced.matches) draw(0, 0, 0, 0);
    else if (visible && !paused && !document.hidden) paint(performance.now());
  }

  let bufferSize = 0;
  function resize() {
    // Keep fine detail while avoiding a 3x or 4x drawing buffer on phones.
    const density = Math.min(matchMedia('(pointer: coarse)').matches ? 2 : Infinity, Math.max(minDensity, devicePixelRatio));
    const size = Math.min(1200, Math.round(canvas.parentElement.clientWidth * density));
    if (size === 0 || bufferSize === size) return;
    bufferSize = size;
    if (resizeBuffer) resizeBuffer(size);
    else {
      canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
    if (reduced.matches) draw(0, 0, 0, 0);
    else draw(time, yaw, pitch, scroll);
  }
  resize();
  const geometry = new ResizeObserver(resize);
  geometry.observe(canvas.parentElement);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  visibility.observe(canvas);
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches || paused) return;
    const rect = stage.getBoundingClientRect();
    x = (event.clientX - rect.x) / rect.width - .5;
    y = (event.clientY - rect.y) / rect.height - .5;
  });
  stage.addEventListener('pointerleave', () => { x = y = 0; });
  button.addEventListener('click', () => {
    paused = !paused;
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Spela animationen' : 'Pausa animationen');
    update();
  });
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  function stop() {
    cancelAnimationFrame(frame);
    geometry.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', update);
    reduced.removeEventListener('change', update);
    button.hidden = canvas.hidden = true;
    fallback();
  }
  canvas.addEventListener('webglcontextlost', stop, { once: true });
  return stop;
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
