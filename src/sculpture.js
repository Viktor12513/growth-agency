import { animateScene, linkProgram } from './motion.js';

// Sweep a rounded glass profile around a closed 3D curve. The rings have
// independent centres and planes, the knot and wave pass over and under.
const vertex = `#version 300 es
precision highp float;
uniform vec4 view;
uniform int shape;
out vec3 normal;
out vec3 position;
out vec2 path;
const float tau = 6.283185307;

mat2 turn(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}
vec3 curve(float t, float ring) {
  if (shape == 0) {
    float r = .50 + .182 * cos(3. * t);
    return vec3(r * cos(2. * t), r * sin(2. * t), .221 * sin(3. * t));
  }
  if (shape == 1) {
    vec3 p = vec3(.587 * cos(t), .728 * sin(t), 0.);
    p.xz = turn(.79 + ring * .15) * p.xz;
    p.xz += ring * vec2(.192, .096);
    return p;
  }
  if (shape == 2) return vec3(.705 * cos(t), .355 * sin(2. * t), .27 * sin(t));
  float r = .536 + .053 * sin(3. * t);
  return vec3(r * cos(t), r * sin(t), .24 * cos(3. * t));
}

vec3 point(float t, float s, float ring) {
  vec3 c = curve(t, ring);
  vec3 tangent = normalize(curve(t + .002, ring) - curve(t - .002, ring));
  vec3 side = normalize(cross(tangent, vec3(0.,0.,1.)));
  vec3 up = cross(tangent, side);
  float bend = .58 * sin(3. * t + view.w * .58) + t;
  float twist = shape == 3 ? 2. * t + .18 * sin(view.w) : bend;
  vec2 width = vec2(.16, .113);
  if (shape == 1) width = vec2(.08, .052);
  if (shape == 2) width = vec2(.165, .111);
  if (shape == 3) width = vec2(.242, .068);
  float ridge = 1. + .029 * cos(5. * s + 3. * t);
  vec2 profile = turn(twist) * (width * vec2(cos(s), sin(s)) * ridge);
  return c + side * profile.x + up * profile.y;
}
vec3 rotate(vec3 p) {
  p.yz = turn(view.y) * p.yz;
  p.xz = turn(view.x) * p.xz;
  p.xy = turn(view.z) * p.xy;
  return p;
}
void main() {
  float t = float(gl_VertexID / 64) * tau / 240.;
  float s = float(gl_VertexID % 64) * tau / 64.;
  float ring = float(gl_InstanceID - 1);
  vec3 p = point(t, s, ring);
  vec3 u = point(t+.002, s, ring) - point(t-.002, s, ring);
  vec3 v = point(t, s+.002, ring) - point(t, s-.002, ring);
  normal = rotate(normalize(cross(v,u)));
  position = rotate(p);
  path = vec2(t,s);
  gl_Position = vec4(position.xy, -position.z * .72, 1. - .13 * position.z);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec4 view;
in vec3 normal;
in vec3 position;
in vec2 path;
out vec4 color;

float strip(float x, float size, float feather) {
  return 1. - smoothstep(size, size + feather, abs(x));
}
// Softboxes in a dark studio, with a warm strip light on one side.
vec3 studio(vec3 d) {
  float tilt = .19 * sin(view.w * .61);
  float a = d.y - (.38+tilt) * d.x;
  float b = d.x + .33 * d.y;
  vec3 value = vec3(.006,.026,.02);
  value += vec3(.24,.57,.45) * smoothstep(.02,.94,a);
  value += vec3(.84,1.,.94) * strip(a-.66,.048,.095);
  value += vec3(.42,.75,.66) * strip(a-.42,.007,.024);
  value += vec3(1.,.823,.543) * (strip(b+.73,.02,.034)+.28*strip(b+.68,.09,.19));
  value += vec3(.69,1.,.85) * strip(b-.68,.042,.14) * smoothstep(-.8,.65,d.z);
  value += vec3(.22,.62,.49) * strip(a+.83,.018,.13);
  return value;
}
void main() {
  vec3 eye = normalize(vec3(0.,0.,5.) - position);
  vec3 n = normalize(normal);
  if (dot(n,eye) < 0.) n = -n;
  float facing = dot(n,eye);
  float fresnel = pow(1. - facing, 3.);
  vec3 r = reflect(-eye,n);
  vec3 through = refract(-eye,n,.69);
  vec3 inside = reflect(through,normalize(n + .42*position));
  float flow = path.y * 4. + path.x * 5. + view.w * .38;
  float vein = pow(.5+.5*cos(flow), 7.);
  float filament = strip(sin(path.y*3.+path.x*2.+.24*sin(view.w)),.023,.024);
  vec3 green = vec3(.016,.143,.098) * (.38 + .47 * facing + vein * .25);
  vec3 glass = green + studio(inside) * vec3(.145,.39,.29) * (.64 + vein*.68);
  glass += studio(r) * (.37 + .61*fresnel);
  glass += vec3(.15,.55,.42) * filament * (.12 + .45 * max(r.y,0.));
  glass += vec3(.98,.87,.66) * pow(1.-facing,5.) * .71;
  float light = dot(inside,normalize(vec3(.44,.8,.39)));
  float caustic = abs(sin(9.*light + 1.4*sin(flow) + 2.8*r.y));
  glass += vec3(.68,1.,.86) * strip(caustic, .015,.17) * pow(max(light,0.),3.) * .63;
  glass += vec3(.99,.78,.53) * strip(dot(r,vec3(-.72,.57,.34))-.35,.012,.038) * .65;
  glass *= .78 + .23*position.z;
  glass += pow(max(0.,dot(r, normalize(vec3(.32,.68,.44)))),72.) * vec3(1.3,1.1,.85);
  float highlight = smoothstep(.34,1.,glass.g);
  glass = mix(glass,vec3(glass.g)*vec3(1.,.98,.93),.62*highlight);
  color = vec4(pow(glass,vec3(.9)), 1.);
}`;

const gallery = document.querySelector('.gallery');
const canvas = gallery.querySelector('canvas');
const shapes = ['knot','orbit','wave','ribbon'];
const shape = shapes.indexOf(gallery.dataset.shape);
const fallback = () => gallery.querySelector('.sculpture').classList.add('still');

function start() {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return fallback();
  const program = linkProgram(gl, vertex, fragment);
  if (!program) return fallback();

  const indices = new Uint16Array(240 * 64 * 6);
  for (let i = 0; i < 240 * 64; i++) {
    const next = i % 64 === 63 ? i - 63 : i + 1;
    indices.set([i,next,i+64, next,next+64,i+64], i*6);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform1i(gl.getUniformLocation(program, 'shape'), shape);
  const view = gl.getUniformLocation(program, 'view');
  const angle = [-.52, -.65, .42, -.14][shape];
  function draw(time, yaw, pitch, scroll) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(view,
      .26 * Math.sin(time * .57) + yaw * .8 + scroll * .55,
      .13 + .24 * Math.sin(time * .39) + pitch * .78,
      angle + .16 * Math.sin(time * .34) - scroll * .48, time);
    gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, shape === 1 ? 3 : 1);
  }
  animateScene(gallery, canvas, gl, draw, fallback);
}

try { start(); } catch { fallback(); }
