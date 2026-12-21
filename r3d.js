// RAVN : le R du logo en volume, en métal poli, dans un studio noir avec de la poussière dans la lumière.
// WebGL seul, sans bibliothèque. Une scène par bloc [data-r3d] ; le R se place dans l'élément [data-r3d-slot].
// Sans WebGL, ou si le contexte se perd, l'image du logo reste à sa place.
(() => {
  if (typeof RAVN_R === 'undefined') return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let px = 0, py = 0;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX / innerWidth * 2 - 1;
    py = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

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
  const ease = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);

  const R_VS = `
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
  const R_FS = `
precision highp float;
uniform vec3 eye; uniform sampler2D tex; uniform float flip; uniform float floorY; uniform float sweep;
varying vec3 wp; varying vec3 wn; varying vec2 uv; varying float fz; varying float h;
float sq(float x){ return x * x; }
// studio photo : sol noir, plafond blanc, deux boîtes à lumière et une ligne d'horizon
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
  // la flaque de lumière sous le R
  const F_VS = `
attribute vec2 q; uniform mat4 VP; uniform float floorY; varying vec2 v;
void main(){ v = q; gl_Position = VP * vec4(q.x, floorY, q.y, 1.0); }`;
  const F_FS = `
precision mediump float; varying vec2 v; uniform float k;
void main(){
  float a = exp(-(v.x * v.x * 0.55 + v.y * v.y * 2.2)) * 0.11 + exp(-(v.x * v.x * 0.06 + v.y * v.y * 0.5)) * 0.035;
  a *= k;
  gl_FragColor = vec4(vec3(a), a);
}`;
  // poussière : des grains qui montent lentement, nets au niveau du R, flous devant et derrière
  const D_VS = `
attribute vec4 a; uniform mat4 VP; uniform float t; uniform float ps; uniform float k;
varying float al;
void main(){
  float sc = (4.4 - a.z) / 4.4;
  vec3 p = a.xyz;
  p.y = mod(a.y + t * (0.035 + 0.05 * a.w), 6.0 * sc) - 2.4 * sc;
  p.x += sin(t * 0.21 + a.w * 31.0) * 0.18;
  p.z += cos(t * 0.17 + a.w * 17.0) * 0.12;
  vec4 c = VP * vec4(p, 1.0);
  gl_Position = c;
  float blur = abs(c.w - 4.4);
  gl_PointSize = clamp((0.006 + 0.008 * a.w) * ps / max(c.w, 0.3) * (1.0 + blur * 1.1), 1.0, 48.0);
  float edge = smoothstep(-2.4 * sc, -1.6 * sc, p.y) * (1.0 - smoothstep(3.0 * sc, 3.6 * sc, p.y));
  al = k * (0.16 + 0.3 * a.w) / (1.0 + blur * blur * 0.9) * edge;
}`;
  const D_FS = `
precision mediump float; varying float al;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = al * (1.0 - smoothstep(0.15, 1.0, r));
  gl_FragColor = vec4(vec3(a), a);
}`;

  for (const box of document.querySelectorAll('[data-r3d]')) scene(box);

  function scene(box) {
    const slot = box.querySelector('[data-r3d-slot]') || box;
    const hero = box.dataset.r3d === 'hero';
    const cv = document.createElement('canvas');
    cv.className = 'gl';
    cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return;
    const prog = (vsrc, fsrc) => {
      const mk = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const vs = mk(gl.VERTEX_SHADER, vsrc), fs = mk(gl.FRAGMENT_SHADER, fsrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    const uni = (p, names) => { const u = {}; for (const k of names) u[k] = gl.getUniformLocation(p, k); return u; };

    // le R
    const pr = prog(R_VS, R_FS);
    if (!pr) return;
    const UR = uni(pr, ['M', 'VP', 'flip', 'floorY', 'eye', 'tex', 'sweep']);
    const rBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rBuf);
    gl.bufferData(gl.ARRAY_BUFFER, RAVN_R, gl.STATIC_DRAW);
    const rCount = RAVN_R.length / 8;
    const rLoc = ['p', 'n', 't'].map(k => gl.getAttribLocation(pr, k));

    // le sol
    const pf = prog(F_VS, F_FS);
    const UF = pf ? uni(pf, ['VP', 'floorY', 'k']) : null;
    const fBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-7, -6, 7, -6, -7, 3, 7, 3]), gl.STATIC_DRAW);
    const fLoc = pf ? gl.getAttribLocation(pf, 'q') : -1;

    // la poussière, seulement dans la grande scène du haut
    let pd = null, UD = null, dBuf = null, dLoc = -1, dCount = 0;
    if (hero) {
      pd = prog(D_VS, D_FS);
      if (pd) {
        UD = uni(pd, ['VP', 't', 'ps', 'k']);
        dLoc = gl.getAttribLocation(pd, 'a');
        dCount = 650;
        const d = new Float32Array(dCount * 4);
        let s = 7;
        const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        for (let i = 0; i < dCount; i++) {
          const z = -7 + rnd() * 9.6, sc = (4.4 - z) / 4.4;
          d[i * 4] = (rnd() * 2 - 1) * 6.5 * sc;
          d[i * 4 + 1] = rnd() * 6 * sc;
          d[i * 4 + 2] = z;
          d[i * 4 + 3] = rnd();
        }
        dBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, dBuf);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      }
    }

    // texture du R : un pixel gris le temps que le logo arrive
    const tx = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 205, 255]));
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    const FLOOR = -0.47;
    let W = 0, H = 0, slotP = null, S = null, ps = 0;
    const size = () => {
      const b = box.getBoundingClientRect(), r = slot.getBoundingClientRect();
      // assez de pixels pour un écran 2K ou 4K, sans dépasser ce qu'une carte graphique modeste dessine 240 fois par seconde
      let d = Math.min(window.devicePixelRatio || 1, 2);
      const area = Math.max(1, b.width * b.height);
      if (area * d * d > 8.4e6) d = Math.sqrt(8.4e6 / area);
      W = Math.max(1, Math.round(b.width * d));
      H = Math.max(1, Math.round(b.height * d));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      gl.viewport(0, 0, W, H);
      // cadrage : le R et son reflet tiennent dans l'emplacement prévu, où qu'il soit dans le bloc
      const bw = Math.max(1, b.width), bh = Math.max(1, b.height);
      const sw = Math.max(1, r.width), sh = Math.max(1, r.height);
      const asp = sw / sh;
      const half = Math.max(0.9, 1.75 / asp);
      slotP = persp(2 * Math.atan(half / 4.41), asp, 0.1, 40);
      const sx = sw / bw, sy = sh / bh;
      const cx = ((r.left - b.left + sw / 2) / bw) * 2 - 1;
      const cy = 1 - ((r.top - b.top + sh / 2) / bh) * 2;
      S = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, cx, cy, 0, 1]);
      ps = slotP[5] * sy * H;
    };

    let yaw = 0, pitch = 0, camX = 0, lift = 0, seen = false, t0 = 0, last = 0, raf = 0, started = false;
    const progress = () => {
      if (!hero) return 0;
      const r = box.getBoundingClientRect();
      return Math.min(Math.max(-r.top / Math.max(1, r.height), 0), 1);
    };

    const draw = now => {
      raf = 0;
      if (!S) return;
      if (!t0) t0 = now;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const still = calm.matches;
      const t = still ? 0 : (now - t0) / 1000;
      // lissage indépendant de la fréquence de l'écran : même mouvement à 60, 144 ou 240 Hz
      const k = still ? 1 : 1 - Math.exp(-dt * 3.4);
      const sp = progress();
      const intro = still ? 1 : ease(t / 1.8);
      const ty = still ? -0.36 : -0.36 + 0.22 * Math.sin(t * 0.42) + px * 0.32 + sp * 1.2;
      const tp = still ? 0.1 : 0.1 + 0.05 * Math.sin(t * 0.61) + py * 0.12;
      yaw += (ty - yaw) * k;
      pitch += (tp - pitch) * k;
      camX += ((still ? 0 : px * 0.22) - camX) * k;
      lift += (sp - lift) * (still ? 1 : 1 - Math.exp(-dt * 8));

      const eye = [camX, 0.32 + lift * 0.7, 4.4];
      const VP = mul(S, mul(slotP, look(eye, [camX * 0.3, -0.12 + lift * 0.45, 0])));
      const M = model(yaw - (1 - intro) * 1.9, pitch, -0.02, 0.06 + (still ? 0 : Math.sin(t * 0.9) * 0.025), 0.86 + 0.14 * intro);

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      if (pf) {
        gl.useProgram(pf);
        gl.depthMask(false);
        gl.bindBuffer(gl.ARRAY_BUFFER, fBuf);
        gl.enableVertexAttribArray(fLoc);
        gl.vertexAttribPointer(fLoc, 2, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(UF.VP, false, VP);
        gl.uniform1f(UF.floorY, FLOOR);
        gl.uniform1f(UF.k, intro);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disableVertexAttribArray(fLoc);
        gl.depthMask(true);
      }

      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, rBuf);
      [3, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(rLoc[i]); gl.vertexAttribPointer(rLoc[i], n, gl.FLOAT, false, 32, [0, 3, 6][i] * 4); });
      gl.uniform3fv(UR.eye, eye);
      gl.uniform1f(UR.floorY, FLOOR);
      gl.uniform1i(UR.tex, 0);
      gl.uniformMatrix4fv(UR.VP, false, VP);
      gl.uniformMatrix4fv(UR.M, false, M);
      gl.uniform1f(UR.sweep, still ? -2 : -0.6 + t * 1.1);
      gl.uniform1f(UR.flip, -1);
      gl.drawArrays(gl.TRIANGLES, 0, rCount);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(UR.flip, 1);
      gl.drawArrays(gl.TRIANGLES, 0, rCount);
      rLoc.forEach(l => gl.disableVertexAttribArray(l));

      if (pd) {
        gl.useProgram(pd);
        gl.depthMask(false);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindBuffer(gl.ARRAY_BUFFER, dBuf);
        gl.enableVertexAttribArray(dLoc);
        gl.vertexAttribPointer(dLoc, 4, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(UD.VP, false, VP);
        gl.uniform1f(UD.t, t + 4);
        gl.uniform1f(UD.ps, ps);
        gl.uniform1f(UD.k, still ? 0.8 : ease(t / 2.4) * 0.8);
        gl.drawArrays(gl.POINTS, 0, dCount);
        gl.disableVertexAttribArray(dLoc);
        gl.depthMask(true);
      }

      if (!still && seen && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const go = () => {
      if (raf || !seen || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(draw);
    };

    const logo = new Image();
    logo.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
      go();
    };
    logo.src = box.dataset.tex || 'img/marque.png';

    new ResizeObserver(() => { size(); go(); }).observe(box);
    // chaque R fait son entrée la première fois qu'on le voit
    new IntersectionObserver(es => {
      seen = es[0].isIntersecting;
      if (seen && !started) { started = true; t0 = 0; }
      go();
    }).observe(box);
    document.addEventListener('visibilitychange', go);
    calm.addEventListener('change', go);
    // sans animation, le R se redessine quand on fait défiler (il suit la page)
    addEventListener('scroll', go, { passive: true });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); box.classList.remove('on'); cv.remove(); });

    box.prepend(cv);
    size();
    box.classList.add('on');
  }
})();
