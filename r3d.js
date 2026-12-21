// RAVN : le R du logo en volume, en métal poli, posé au-dessus d'un sol qui le reflète.
// WebGL seul, sans bibliothèque. Sans WebGL, ou si le contexte se perd, l'image du logo reste à sa place.
(() => {
  const box = document.getElementById('r3d');
  if (!box || typeof RAVN_R === 'undefined') return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return;

  const VS = `
attribute vec3 p; attribute vec3 n; attribute vec2 t;
uniform mat4 M; uniform mat4 VP; uniform float flip; uniform float floorY;
varying vec3 wp; varying vec3 wn; varying vec2 uv; varying float fz; varying float h;
void main(){
  vec4 w = M * vec4(p, 1.0);
  vec3 nn = (M * vec4(n, 0.0)).xyz;
  if (flip < 0.0) { w.y = 2.0 * floorY - w.y; nn.y = -nn.y; }
  wp = w.xyz; wn = nn; uv = t; fz = n.z; h = w.y;
  gl_Position = VP * w;
}`;
  const FS = `
precision highp float;
uniform vec3 eye; uniform sampler2D tex; uniform float flip; uniform float floorY; uniform float sweep;
varying vec3 wp; varying vec3 wn; varying vec2 uv; varying float fz; varying float h;
float sq(float x){ return x * x; }
// studio de photo : sol noir, plafond blanc, deux boîtes à lumière et une ligne d'horizon
vec3 env(vec3 r){
  float y = r.y;
  vec3 c = mix(vec3(0.015), vec3(0.13), smoothstep(-0.5, 0.7, y));
  c += smoothstep(0.5, 0.82, y) * 1.05;
  c += exp(-sq((r.x - 0.62) * 6.0)) * smoothstep(-0.25, 0.45, y) * 1.25;
  c += exp(-sq((r.x + 0.78) * 4.5)) * smoothstep(0.05, 0.6, y) * 0.55;
  c += exp(-sq((y - 0.1) * 20.0)) * 0.45;
  return c;
}
void main(){
  vec3 N = normalize(wn);
  vec3 V = normalize(eye - wp);
  vec3 R = reflect(-V, N);
  vec3 E = env(R);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  float spec = pow(max(dot(R, normalize(vec3(0.38, 0.5, 1.0))), 0.0), 14.0);
  vec3 col = E * 0.9 + fres * 0.45 + spec * 0.5;
  // faces : le dégradé de métal du logo, éclairé par le studio, avec un reflet qui glisse quand le R tourne
  float face = smoothstep(0.96, 0.995, abs(fz));
  vec3 base = texture2D(tex, uv).rgb;
  vec3 fc = base * (0.58 + 0.5 * E) + spec * 0.8;
  fc += exp(-sq((uv.x * 0.9 + uv.y * 0.45 - sweep) * 5.0)) * 0.5;
  col = mix(col, fc, face);
  col = 1.0 - exp(-col * 1.5);
  float a = 1.0;
  if (flip < 0.0) a = 0.16 * (1.0 - smoothstep(0.0, 0.55, floorY - h));
  gl_FragColor = vec4(col * a, a);
}`;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const pg = gl.createProgram();
  gl.attachShader(pg, vs);
  gl.attachShader(pg, fs);
  gl.linkProgram(pg);
  if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return;
  gl.useProgram(pg);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, RAVN_R, gl.STATIC_DRAW);
  const count = RAVN_R.length / 8;
  const attr = (name, size, off) => {
    const l = gl.getAttribLocation(pg, name);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, 32, off * 4);
  };
  attr('p', 3, 0);
  attr('n', 3, 3);
  attr('t', 2, 6);
  const U = {};
  for (const k of ['M', 'VP', 'flip', 'floorY', 'eye', 'tex', 'sweep']) U[k] = gl.getUniformLocation(pg, k);

  // texture : un pixel gris le temps que le logo arrive
  const tx = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 205, 255]));
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const logo = new Image();
  logo.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
    need = true;
  };
  logo.src = box.dataset.tex || 'img/marque.png';
  gl.uniform1i(U.tex, 0);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  // petites matrices 4×4, colonne par colonne
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  };
  const persp = (fov, asp, n, f) => {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  };
  const look = (e, c) => {
    let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]];
    const zl = Math.hypot(...z); z = z.map(v => v / zl);
    let x = [z[2], 0, -z[0]];
    const xl = Math.hypot(...x); x = x.map(v => v / xl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  };
  const model = (yaw, pitch, roll, ty, s) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const Ry = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
    const Rx = new Float32Array([1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1]);
    const Rz = new Float32Array([cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const m = mul(mul(Ry, Rx), Rz);
    for (let i = 0; i < 12; i++) m[i] *= s;
    m[13] = ty;
    return m;
  };

  const EYE = [0, 0.32, 4.4];
  const FLOOR = -0.47;
  gl.uniform3fv(U.eye, EYE);
  gl.uniform1f(U.floorY, FLOOR);
  let W = 0, H = 0, VP = null;
  const size = () => {
    const r = box.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width * d));
    H = Math.max(1, Math.round(r.height * d));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
    const asp = W / H;
    // cadrage : le R et son reflet tiennent dans la boîte, qu'elle soit large ou haute
    const half = Math.max(0.9, 1.75 / asp);
    const fov = 2 * Math.atan(half / 4.41);
    VP = mul(persp(fov, asp, 0.1, 30), look(EYE, [0, -0.12, 0]));
    need = true;
  };

  // mouvement : une entrée qui pivote une fois, puis un balancement lent ; la souris oriente le R
  let px = 0, py = 0, yaw = 0, pitch = 0, need = true, seen = true, t0 = 0, raf = 0;
  const ease = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX / innerWidth * 2 - 1;
    py = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  const draw = now => {
    raf = 0;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    const still = calm.matches;
    const intro = still ? 1 : ease(t / 1.8);
    const ty = still ? -0.36 : -0.36 + 0.24 * Math.sin(t * 0.42) + px * 0.32;
    const tp = still ? 0.1 : 0.1 + 0.05 * Math.sin(t * 0.61) + py * 0.14;
    yaw += (ty - yaw) * (still ? 1 : 0.055);
    pitch += (tp - pitch) * (still ? 1 : 0.055);
    const y = yaw - (1 - intro) * 1.9;
    const bob = still ? 0 : Math.sin(t * 0.9) * 0.025;
    const M = model(y, pitch, -0.02, 0.06 + bob, 0.86 + 0.14 * intro);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.VP, false, VP);
    gl.uniformMatrix4fv(U.M, false, M);
    gl.uniform1f(U.sweep, still ? -2 : -0.6 + t * 1.1);
    gl.uniform1f(U.flip, -1);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.flip, 1);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    need = false;
    if (!still && seen && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const go = () => { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(draw); };

  new ResizeObserver(() => { size(); go(); }).observe(box);
  new IntersectionObserver(es => { seen = es[0].isIntersecting; go(); }).observe(box);
  document.addEventListener('visibilitychange', go);
  calm.addEventListener('change', go);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); box.classList.remove('on'); cv.remove(); });

  box.append(cv);
  size();
  box.classList.add('on');
  go();
})();
