import { animateScene, linkProgram } from './motion.js';

// A glass immersion of the Klein bottle. The neck goes through the wall,
// folds into the base and joins the first ring in the opposite direction.
const sides = 112;
const rings = [];
function ring(x, y, radius, nx = 1, ny = 0) {
  rings.push({ x, y, radius, nx, ny });
}

function sweep(a, b, c, d, steps, horizontal = false) {
  for (let i = 0; i < steps; i++) {
    const t = i / steps, u = 1 - t;
    const at = k => a[k]*u**3 + 3*b[k]*t*u**2 + 3*c[k]*t*t*u + d[k]*t**3;
    const tangent = k => (b[k]-a[k])*u**2 + 2*(c[k]-b[k])*u*t + (d[k]-c[k])*t*t;
    const dx = tangent(0), dy = tangent(1), len = Math.hypot(dx, dy);
    ring(at(0), at(1), at(2), horizontal ? 1 : dy/len, horizontal ? 0 : -dx/len);
  }
}

function surface() {
  const lip = [-.10,-.555,.47];
  const shoulder = [-.26,.085,.24];
  const neck = [-.36,.34,.113];
  const top = [.052,.738,.113];
  const bend = [.53,.327,.113];
  const inside = [.167,-.074,.119];
  sweep(lip, [-.10,-.26,.47], [-.16,-.095,.359], shoulder, 48, true);
  sweep(shoulder, [-.321,.195,.167], [-.36,.224,.113], neck, 28, true);
  const body = rings.length;
  sweep(neck, [-.36,.599,.113], [-.162,.738,.113], top, 36);
  sweep(top, [.33,.738,.113], [.53,.601,.113], bend, 36);
  sweep(bend, [.53,.076,.113], [.341,.012,.114], inside, 40);
  sweep(inside, [.016,-.15,.123], [-.10,-.257,.13], [-.10,-.555,.13], 36);
  for (let i = 0; i <= 48; i++) {
    const t = Math.PI*i/48;
    ring(-.1, -.555 - .17*Math.sin(t), .30 - .17*Math.cos(t), -1, 0);
  }

  const vertices = new Float32Array(rings.length * sides * 6);
  const indices = new Uint16Array((rings.length - 1) * sides * 6);
  const point = (r, c, s) => [r.x + c*r.nx*r.radius, r.y + c*r.ny*r.radius, s*r.radius];
  for (const [i, row] of rings.entries()) {
    for (let j = 0; j < sides; j++) {
      const t = 2*Math.PI*j/sides, c = Math.cos(t), s = Math.sin(t);
      const a = i ? point(rings[i-1], c, s) : point(rings.at(-2), -c, s);
      const b = i === rings.length-1 ? point(rings[1], -c, s) : point(rings[i+1], c, s);
      const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2];
      const index = i*sides+j, next = i*sides + (j+1)%sides;
      vertices.set([...point(row,c,s), y*c+z*s*row.ny, -x*c-z*s*row.nx, s*(y*row.nx-x*row.ny)], index*6);
      if (i < rings.length-1) {
        indices.set([index,index+sides,next, next,index+sides,next+sides],index*6);
      }
    }
  }
  return { vertices, indices, body: body*sides*6 };
}

const vertex = `#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
uniform vec4 view;
out vec3 position;
out vec3 normal;
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 rotate(vec3 a) {
  a.xz = turn(view.x)*a.xz;
  a.yz = turn(view.y)*a.yz;
  a.xy = turn(view.z)*a.xy;
  return a;
}
void main() {
  position = rotate(p);
  normal = rotate(normalize(n));
  gl_Position = vec4(position.xy * 1.035,-position.z*.6,1.-.11*position.z);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec4 view;
in vec3 position;
in vec3 normal;
out vec4 color;
float band(float x, float width, float feather) {
  return 1. - smoothstep(width,width+feather,abs(x));
}
vec3 environment(vec3 d) {
  float a = d.x+.27*d.y+.05*sin(.45*view.w);
  float b = d.y-.19*d.x;
  vec3 light = vec3(.035,.12,.085) * (.8+.6*d.y);
  light += vec3(.52,1.,.88)*band(a-.52,.044,.18);
  light += vec3(.93,1.,.97)*band(a-.63,.014,.032);
  light += vec3(1.,.81,.54)*band(a+.68,.018,.064);
  light += vec3(.97,.88,.71)*band(b-.86,.055,.12);
  light += vec3(.47,.96,.8)*band(b+.75,.022,.13);
  light += vec3(.70,1.,.92)*band(b+.29,.012,.04)*band(a-.05,.05,.49);
  return light;
}
void main() {
  vec3 eye = normalize(vec3(0.,0.,6.)-position);
  vec3 n = normalize(normal);
  if (dot(n,eye) < 0.) n = -n;
  float fresnel = pow(1.-dot(n,eye),3.);
  vec3 reflected = reflect(-eye,n);
  vec3 through = refract(-eye,n,.69);
  vec3 inner = reflect(through,normalize(n+.55*position));
  float rim = pow(1.-dot(n,eye),8.);
  float light = dot(reflected,normalize(vec3(.4,.8,.46)));
  float strength = gl_FrontFacing ? .75 : .36;
  vec3 sheen = environment(reflected)*(.44+.48*fresnel);
  sheen += environment(inner)*vec3(.13,.33,.23);
  sheen += 1.8*vec3(1.,.94,.76)*pow(max(light,0.),92.);
  sheen += vec3(1.,.83,.56)*(.72*rim+.18*fresnel);
  sheen += vec3(1.,.8,.47)*band(dot(reflected,vec3(-.72,.57,.34))-.35,.012,.04)*.55;
  float alpha = min(1.,.17 + .53*fresnel + .61*sheen.g);
  vec3 glass = vec3(.022,.115,.084)*alpha + sheen*strength;
  float shine = smoothstep(.29,.92,glass.g);
  glass = mix(glass,vec3(glass.g)*vec3(1.,.98,.93),.65*shine);
  color = vec4(min(glass,vec3(alpha)),alpha);
}`;

const gallery = document.querySelector('[data-shape="klein"]');
const canvas = gallery.querySelector('canvas');
const fallback = () => { canvas.hidden = true; gallery.querySelector('img').hidden = false; };
function start() {
  const gl = canvas.getContext('webgl2', { alpha:true, antialias:true });
  if (!gl) return fallback();
  const program = linkProgram(gl,vertex,fragment);
  if (!program) return fallback();

  const { vertices, indices, body } = surface();
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for (let i=0; i<2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.CULL_FACE);
  const view = gl.getUniformLocation(program, 'view');
  function layer(side,start,end) {
    gl.cullFace(side);
    gl.drawElements(gl.TRIANGLES,end-start,gl.UNSIGNED_SHORT,start*2);
  }
  function draw(time,yaw,pitch,scroll) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(view,.26+.36*Math.sin(time*.49)+yaw*.84, .19+.13*Math.cos(time*.44)+pitch*.41,
      -.23+.08*Math.sin(time*.37)+scroll*.23,time);
    // Composite the far wall, the returning tube, then the near wall.
    layer(gl.FRONT,0,body);
    layer(gl.FRONT,body,indices.length);
    layer(gl.BACK,body,indices.length);
    layer(gl.BACK,0,body);
  }
  canvas.hidden = false;
  gallery.querySelector('img').hidden = true;
  animateScene(gallery,canvas,gl,draw,fallback);
}
try { start(); } catch { fallback(); }
