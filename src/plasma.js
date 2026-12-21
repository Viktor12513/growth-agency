import { animateScene, linkProgram } from './motion.js';

// The glass is a relief mesh. The broad lobes define its volume, finer
// surface detail comes from the low-resolution mip levels of the artwork.
const cells = 144;
const vertex = `#version 300 es
const int stride = ${cells + 1};
uniform sampler2D glass;
uniform vec4 rotation;
out vec2 uv;
out vec3 position;
void main() {
  uv = vec2(gl_VertexID % stride, gl_VertexID / stride) / float(stride - 1);
  vec2 p = (uv - .5) * vec2(2., -2.);
  vec2 axis = vec2(p.x + p.y, p.x - p.y) * .707;
  float lobe = 1. - smoothstep(.0, .66, length(vec2(abs(axis.x) - .62, axis.y)));
  // Sample the same broad relief across all responsive texture sizes.
  float lod = 6. + log2(float(textureSize(glass, 0).x) / 1254.);
  float relief = textureLod(glass, uv, lod).g;
  vec3 v = vec3(p, lobe * .21 + relief * .13 + .09 * sin(axis.x * 4.));
  v.xz = mat2(rotation.xy, -rotation.y, rotation.x) * v.xz;
  v.yz = mat2(rotation.zw, -rotation.w, rotation.z) * v.yz;
  position = v;
  gl_Position = vec4(v.xy * .88, -v.z, 1. - v.z * .10);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D glass;
uniform vec3 light;
in vec2 uv;
in vec3 position;
out vec4 color;
void main() {
  // Keep the fine glass highlights when the browser scales down the texture.
  vec3 base = texture(glass, uv, -.4).rgb;
  vec3 normal = normalize(cross(dFdx(position), dFdy(position)));
  float brightness = dot(normal, light);
  float glint = pow(max(brightness, .0), 42.);
  color = vec4(base * (.96 + .09 * brightness) +
               vec3(1., .88, .66) * glint * base.g * .38, 1.);
}`;

const stage = document.querySelector('.stage');
const canvas = stage.querySelector('canvas');
const image = stage.querySelector('img');
async function illuminate() {
  await image.decode();
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return;
  const program = linkProgram(gl, vertex, fragment);
  if (!program) return;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Preserve the original diagonals. A strip reuses each edge and 0xffff
  // restarts the primitive at the top of the next column in WebGL 2.
  const stride = cells + 1;
  const indices = new Uint16Array(cells * (stride * 2 + 1));
  let i = 0;
  for (let x = 0; x < cells; x++) {
    for (let y = 0; y <= cells; y++) {
      indices[i++] = y * stride + x;
      indices[i++] = y * stride + x + 1;
    }
    indices[i++] = 0xffff;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const rotation = gl.getUniformLocation(program, 'rotation');
  const light = gl.getUniformLocation(program, 'light');
  function draw(time, yaw, pitch, scroll) {
    const phase = time * .58;
    const a = yaw * .47 + .09 * Math.sin(phase) + scroll * .32;
    const b = pitch * .4 + .1 * Math.cos(phase * .68);
    const lx = Math.sin(phase) * .55, ly = Math.cos(phase) * .4;
    const length = Math.hypot(lx, ly, 1);
    gl.uniform4f(rotation, Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b));
    gl.uniform3f(light, lx / length, ly / length, 1 / length);
    gl.drawElements(gl.TRIANGLE_STRIP, indices.length, gl.UNSIGNED_SHORT, 0);
  }
  canvas.hidden = false;
  image.hidden = true;
  animateScene(stage, canvas, gl, draw, () => { image.hidden = false; }, { minDensity: 1 });
}
illuminate().catch(() => { image.hidden = false; canvas.hidden = true; });
