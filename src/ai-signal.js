import { animateScene, linkProgram } from './motion.js';

// A trefoil seen in perspective. Each fine strand winds around the tangent
// of the same closed curve. Two moving highlights follow each strand.
const vertex = `
attribute vec3 coord;
uniform vec4 view;
varying vec3 light;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  float t = coord.x, strand = coord.y, time = view.x;
  vec3 curve = vec3(sin(t)+2.*sin(2.*t), cos(t)-2.*cos(2.*t), -sin(3.*t));
  vec3 tangent = normalize(vec3(cos(t)+4.*cos(2.*t), -sin(t)+4.*sin(2.*t), -3.*cos(3.*t)));
  vec3 normal = normalize(cross(tangent,vec3(0.,0.,1.)));
  vec3 axis = cross(tangent,normal);
  float twist = t * 2. + sin(t*3. + .19*time)*.54 + .12*time;
  float width = .54 + .17*sin(t*3. - .31*time);
  float angle = twist + strand * 6.2831853;
  float radius = width * (.76 + .25*sin(strand*12.56637 + .31*time) + .09*coord.z);
  vec3 n = cos(angle)*normal + sin(angle)*axis;
  vec3 p = curve + radius*n;
  mat2 pitch = turn(.20 + .19*sin(.23*time) + .40*view.z);
  mat2 yaw = turn(-.23 + .20*cos(.19*time) + .48*view.y);
  p.yz = pitch * p.yz;
  p.xz = yaw * p.xz;
  n.yz = pitch * n.yz;
  n.xz = yaw * n.xz;
  p.xy = turn(.24 + .18*sin(time*.12) + .36*view.w) * (p.xy-vec2(0.,.26));
  float perspective = 1. / (1. - .08*p.z);
  gl_Position = vec4(p.xy * perspective * .244, 0., 1.);
  float facing = .35 + .65*smoothstep(-.8, .9, n.z);
  float shine = pow(max(0., dot(n,normalize(vec3(.48,.72,.44)))),5.);
  float warm = smoothstep(-.58,.65,sin(angle + t + .1*time));
  float pulse = pow(.5+.5*cos(t*3. - time*1.35 + strand*2.),22.);
  vec3 tint = mix(vec3(.24,.74,.60),vec3(1.,.75,.41),warm);
  light = tint * (.40 + .36*coord.z + pulse*.67) + shine*vec3(.40,.37,.31);
  light *= facing * (.32+.74*smoothstep(-1.6,1.55,p.z));
  if (coord.z > .91) light *= 1.6;
  light *= smoothstep(.0,.012,t) * (1.-smoothstep(6.27,6.284,t));
}`;
const fragment = `
precision mediump float;
varying vec3 light;
void main() { gl_FragColor = vec4(light,1.); }`;

function initSignal() {
  const stage = document.querySelector('.ai-intro');
  const canvas = stage.querySelector('canvas');
  const still = stage.querySelector('img');
  const gl = canvas.getContext('webgl', { alpha:false, antialias:true, depth:false, powerPreference:'low-power' });
  if (!gl) return;
  const program = linkProgram(gl, vertex, fragment);
  if (!program) return;
  const strands = 102, steps = 400;
  const data = new Float32Array(strands * (steps + 1) * 3);
  let index = 0;
  for (let i=0; i<strands; i++) {
    const variation = ((i * 43) % 103) / 103;
    for (let j=0; j<=steps; j++) {
      data[index++] = 2*Math.PI*j/steps;
      data[index++] = i/strands;
      data[index++] = variation;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program,'coord');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
  const camera = gl.getUniformLocation(program,'view');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  canvas.hidden = false;
  still.hidden = true;
  animateScene(stage, canvas, gl, (time,x,y,scroll) => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(camera,time,x,y,scroll);
    gl.drawArrays(gl.LINE_STRIP,0,data.length / 3);
  }, () => { still.hidden = false; });
}
initSignal();
