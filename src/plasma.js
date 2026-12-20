import { animateScene, linkProgram } from './motion.js';

// The glass is a relief mesh. The broad lobes define its volume, finer
// surface detail comes from the low-resolution mip levels of the artwork.
const vertex = `#version 300 es
uniform sampler2D glass;
uniform vec3 view;
out vec2 uv;
out vec3 position;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID % 6];
  int cell = gl_VertexID / 6;
  uv = vec2(cell % 144 + corner % 2, cell / 144 + corner / 2) / 144.;
  vec2 p = (uv - .5) * vec2(2., -2.);
  vec2 axis = vec2(p.x + p.y, p.x - p.y) * .707;
  float lobe = 1. - smoothstep(.0, .66, length(vec2(abs(axis.x) - .62, axis.y)));
  float relief = textureLod(glass, uv, 6.).g;
  vec3 v = vec3(p, lobe * .21 + relief * .13 + .09 * sin(axis.x * 4.));
  float a = view.x, b = view.y;
  v.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * v.xz;
  v.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * v.yz;
  position = v;
  gl_Position = vec4(v.xy * .88, -v.z, 1. - v.z * .10);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D glass;
uniform vec3 view;
in vec2 uv;
in vec3 position;
out vec4 color;
void main() {
  vec3 base = texture(glass, uv).rgb;
  vec3 normal = normalize(cross(dFdx(position), dFdy(position)));
  vec3 light = normalize(vec3(sin(view.z) * .55, .4 * cos(view.z), 1.));
  float glint = pow(max(dot(normal, light), .0), 42.);
  color = vec4(base * (.96 + .09 * dot(normal, light)) +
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
  const view = gl.getUniformLocation(program, 'view');
  function draw(time, yaw, pitch, scroll) {
    const phase = time * .58;
    gl.uniform3f(view, yaw * .47 + .09 * Math.sin(phase) + scroll * .32, pitch * .4 + .1 * Math.cos(phase * .68), phase);
    gl.drawArrays(gl.TRIANGLES, 0, 144 * 144 * 6);
  }
  canvas.hidden = false;
  image.hidden = true;
  animateScene(stage, canvas, gl, draw, () => { image.hidden = false; });
}
illuminate().catch(() => { image.hidden = false; canvas.hidden = true; });
