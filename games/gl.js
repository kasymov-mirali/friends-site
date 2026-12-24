// ============================================================
// Маленький 3D-движок для игр (WebGL2): шутер Славы и торты Иры.
//
//   const R = GL3(canvas)                      или null, если 3D не работает
//   const geo = R.geo().add(P.box(1,1,1), { at: [0,1,0], color: "#ff0000" })
//   const mesh = R.mesh(geo, 40)               до 40 копий за кадр
//   mesh.put(M.make([x,y,z], [rx,ry,rz], s))   поставить копию
//   R.render({ eye, view, proj, sun, ... , items: [mesh] })
//
// Свет: солнце с тенями, небо и земля, до 8 лампочек. Блеск и свечение
// задаются у каждой детали: gloss 0…1, glow 0…1.
// ============================================================
(function () {
  "use strict";

  // ---------- Матрицы (по столбцам, как любит OpenGL) ----------
  const M = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
      return o;
    },
    // сдвиг, поворот (сначала z, потом x, потом y), масштаб
    make(p, r, s) {
      const o = new Float32Array(16), q = r || [0, 0, 0], k = s === undefined ? [1, 1, 1] : typeof s === "number" ? [s, s, s] : s;
      const cx = Math.cos(q[0]), sx = Math.sin(q[0]), cy = Math.cos(q[1]), sy = Math.sin(q[1]), cz = Math.cos(q[2]), sz = Math.sin(q[2]);
      o[0] = (cy * cz + sy * sx * sz) * k[0]; o[1] = cx * sz * k[0]; o[2] = (-sy * cz + cy * sx * sz) * k[0];
      o[4] = (-cy * sz + sy * sx * cz) * k[1]; o[5] = cx * cz * k[1]; o[6] = (sy * sz + cy * sx * cz) * k[1];
      o[8] = sy * cx * k[2]; o[9] = -sx * k[2]; o[10] = cy * cx * k[2];
      o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1;
      return o;
    },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f); return o; },
    ortho(w, h, n, f) { const o = new Float32Array(16); o[0] = 1 / w; o[5] = 1 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
    look(e, a, u) {
      let zx = e[0] - a[0], zy = e[1] - a[1], zz = e[2] - a[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      u = u || [0, 1, 0]; let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
    },
    // обратная для вида камеры (поворот + сдвиг)
    invView(v) { return new Float32Array([v[0], v[4], v[8], 0, v[1], v[5], v[9], 0, v[2], v[6], v[10], 0, -(v[0] * v[12] + v[1] * v[13] + v[2] * v[14]), -(v[4] * v[12] + v[5] * v[13] + v[6] * v[14]), -(v[8] * v[12] + v[9] * v[13] + v[10] * v[14]), 1]); },
    point(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
    // точка мира → экран (0…1), третье число — расстояние вперёд
    project(vp, p) { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return [((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w) * 0.5 + 0.5, 0.5 - ((vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w) * 0.5, w]; }
  };

  // ---------- Простые формы: {p: точки, n: нормали, i: треугольники} ----------
  const P = {
    // коробка со скруглёнными рёбрами (r = 0 — острые)
    box(w, h, d, r, seg) {
      const o = { p: [], n: [], i: [] }, S = r ? seg || 2 : 1, H = [w / 2, h / 2, d / 2];
      r = Math.min(r || 0, H[0], H[1], H[2]);
      [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]].forEach((f) => {
        const base = o.p.length / 3, line = (u) => { if (!r) return [-1, 1]; const a = []; for (let i = 0; i <= S; i++) a.push(-1 + (r / H[f[u]]) * (i / S)); for (let i = S; i >= 0; i--) a.push(1 - (r / H[f[u]]) * (i / S)); return a; };
        const U = line(0), V = line(1), nu = U.length;
        V.forEach((v) => U.forEach((u) => {
          const q = [0, 0, 0]; q[f[0]] = u * H[f[0]]; q[f[1]] = v * H[f[1]]; q[f[2]] = f[3] * H[f[2]];
          const n = [0, 0, 0]; n[f[2]] = f[3];
          if (r) { const c = q.map((x, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, x))), e = q.map((x, k) => x - c[k]), l = Math.hypot(e[0], e[1], e[2]) || 1; for (let k = 0; k < 3; k++) { n[k] = e[k] / l; q[k] = c[k] + n[k] * r; } }
          o.p.push(q[0], q[1], q[2]); o.n.push(n[0], n[1], n[2]);
        }));
        for (let y = 0; y < V.length - 1; y++) for (let x = 0; x < nu - 1; x++) { const a = base + y * nu + x, b = a + 1, c = a + nu, e = c + 1; if (f[3] > 0) o.i.push(a, b, e, a, e, c); else o.i.push(a, e, b, a, c, e); }
      });
      return o;
    },
    // тело вращения: профиль [[радиус, высота], …] снизу вверх; острые углы — точка дважды
    lathe(pr, seg, arc) {
      const o = { p: [], n: [], i: [] }, A = arc || Math.PI * 2, L = pr.length, nn = [];
      for (let k = 0; k < L; k++) { // нормаль профиля: среднее соседних отрезков, у двойных точек — своя
        const c = pr[k], same = (q) => q && Math.abs(q[0] - c[0]) < 1e-6 && Math.abs(q[1] - c[1]) < 1e-6; let x = 0, y = 0;
        const a = pr[k - 1], b = pr[k + 1]; if (a && !same(a)) { const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; x += (c[1] - a[1]) / l; y -= (c[0] - a[0]) / l; } if (b && !same(b)) { const l = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1; x += (b[1] - c[1]) / l; y -= (b[0] - c[0]) / l; }
        const l = Math.hypot(x, y) || 1; nn.push([x / l, y / l]);
      }
      for (let s = 0; s <= seg; s++) { const a = (s / seg) * A, ca = Math.cos(a), sa = Math.sin(a); for (let k = 0; k < L; k++) { o.p.push(ca * pr[k][0], pr[k][1], sa * pr[k][0]); o.n.push(ca * nn[k][0], nn[k][1], sa * nn[k][0]); } }
      for (let s = 0; s < seg; s++) for (let k = 0; k < L - 1; k++) { const a = s * L + k, b = a + 1, c = a + L, e = c + 1; o.i.push(a, b, e, a, e, c); }
      return o;
    },
    ball(r, seg, rings) { const pr = []; rings = rings || 10; for (let k = 0; k <= rings; k++) { const a = -Math.PI / 2 + (k / rings) * Math.PI; pr.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r]); } return P.lathe(pr, seg || 16); },
    cyl(r0, r1, h, seg) { const pr = [[0, 0], [r0, 0], [r0, 0], [r1, h]]; if (r1 > 0.0001) pr.push([r1, h], [0, h]); return P.lathe(pr, seg || 14); },
    cone(r, h, seg) { return P.cyl(r, 0, h, seg); },
    torus(R, r, seg, ring, arc) { const o = { p: [], n: [], i: [] }, A = arc || Math.PI * 2; ring = ring || 8; for (let s = 0; s <= seg; s++) { const a = (s / seg) * A; for (let k = 0; k <= ring; k++) { const b = (k / ring) * Math.PI * 2, c = Math.cos(b); o.p.push(Math.cos(a) * (R + r * c), Math.sin(b) * r, Math.sin(a) * (R + r * c)); o.n.push(Math.cos(a) * c, Math.sin(b), Math.sin(a) * c); } } for (let s = 0; s < seg; s++) for (let k = 0; k < ring; k++) { const a = s * (ring + 1) + k, b = a + 1, c = a + ring + 1, e = c + 1; o.i.push(a, b, e, a, e, c); } return o; },
    // трубка вдоль точек; r — число или функция от 0…1
    tube(pts, r, ring) {
      const o = { p: [], n: [], i: [] }, L = pts.length; ring = ring || 7; let up = [0, 1, 0];
      for (let k = 0; k < L; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(L - 1, k + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d = d.map((x) => x / l);
        if (Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) > 0.96) up = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
        let x = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; l = Math.hypot(x[0], x[1], x[2]) || 1; x = x.map((q) => q / l); const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]]; up = y;
        const q = typeof r === "function" ? r(k / (L - 1)) : r;
        for (let s = 0; s <= ring; s++) { const w = (s / ring) * Math.PI * 2, c = Math.cos(w), e = Math.sin(w), n = [x[0] * c + y[0] * e, x[1] * c + y[1] * e, x[2] * c + y[2] * e]; o.p.push(pts[k][0] + n[0] * q, pts[k][1] + n[1] * q, pts[k][2] + n[2] * q); o.n.push(n[0], n[1], n[2]); }
      }
      for (let k = 0; k < L - 1; k++) for (let s = 0; s < ring; s++) { const a = k * (ring + 1) + s, b = a + 1, c = a + ring + 1, e = c + 1; o.i.push(a, b, e, a, e, c); }
      return o;
    },
    // сетка на земле с высотой h(x, z)
    ground(size, n, h) { const o = { p: [], n: [], i: [] }, s = size / n, e = 0.05; for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) { const X = x * s - size / 2, Z = z * s - size / 2, a = h(X, Z), dx = (h(X + e, Z) - a) / e, dz = (h(X, Z + e) - a) / e, l = Math.hypot(dx, 1, dz); o.p.push(X, a, Z); o.n.push(-dx / l, 1 / l, -dz / l); } for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = z * (n + 1) + x, b = a + 1, c = a + n + 1, d = c + 1; o.i.push(a, c, b, b, c, d); } return o; },
    disc(r, seg) { return P.lathe([[r, 0], [0, 0]], seg || 24); },
    // гранёная копия: у каждого треугольника своя нормаль (ёлки, крыши, лёд, камни)
    flat(s) {
      const o = { p: [], n: [], i: [] };
      for (let k = 0; k < s.i.length; k += 3) {
        const v = [0, 1, 2].map((j) => { const q = s.i[k + j] * 3; return [s.p[q], s.p[q + 1], s.p[q + 2]]; }), a = v[1].map((x, j) => x - v[0][j]), b = v[2].map((x, j) => x - v[0][j]);
        let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-9) continue; n = n.map((x) => x / l);
        const q = s.i[k] * 3, w = s.i[k + 1] * 3; if (n[0] * (s.n[q] + s.n[w]) + n[1] * (s.n[q + 1] + s.n[w + 1]) + n[2] * (s.n[q + 2] + s.n[w + 2]) < 0) n = n.map((x) => -x);
        v.forEach((x) => { o.i.push(o.p.length / 3); o.p.push(x[0], x[1], x[2]); o.n.push(n[0], n[1], n[2]); });
      }
      return o;
    },
    // объёмная звезда: n лучей, k — глубина впадин, d — толщина
    star(r, k, n, d) { const o = { p: [0, 0, d, 0, 0, -d], n: [0, 0, 1, 0, 0, -1], i: [] }, N = n * 2; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * k : r; o.p.push(Math.cos(a) * q, Math.sin(a) * q, 0); o.n.push(Math.cos(a), Math.sin(a), 0); } for (let i = 0; i < N; i++) { const a = 2 + i, b = 2 + ((i + 1) % N); o.i.push(0, a, b, 1, b, a); } return P.flat(o); }
  };
  const rgb = (c) => (Array.isArray(c) ? c : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);

  // ---------- Собираем деталь из форм ----------
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    // o: at, rot, scale, m (готовая матрица), color ("#rrggbb" или fn(x,y,z,nx,ny,nz)), gloss, glow, ao (темнее у земли)
    add(s, o) {
      o = o || {};
      const m = o.m ? (o.at || o.rot || o.scale ? M.mul(o.m, M.make(o.at || [0, 0, 0], o.rot, o.scale)) : o.m) : M.make(o.at || [0, 0, 0], o.rot, o.scale), base = this.p.length / 3, k = [0, 4, 8].map((q) => m[q] * m[q] + m[q + 1] * m[q + 1] + m[q + 2] * m[q + 2] || 1);
      const fn = typeof o.color === "function" ? o.color : null, col = fn ? null : rgb(o.color || "#ffffff"), gl = Math.round((o.gloss || 0) * 127), gw = Math.round((o.glow || 0) * 255);
      for (let q = 0; q < s.p.length; q += 3) {
        const x = s.p[q], y = s.p[q + 1], z = s.p[q + 2], a = s.n[q] / k[0], b = s.n[q + 1] / k[1], c = s.n[q + 2] / k[2];
        const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
        let nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        this.p.push(X, Y, Z); this.n.push(nx * 127, ny * 127, nz * 127, gl);
        const v = fn ? rgb(fn(X, Y, Z, nx, ny, nz)) : col, d = o.ao ? 1 - o.ao * Math.max(0, 1 - Y / 0.7) : 1;
        this.c.push(v[0] * d, v[1] * d, v[2] * d, gw);
      }
      for (const t of s.i) this.i.push(t + base);
      return this;
    }
  }

  // ---------- Шейдеры ----------
  const HEAD = "#version 300 es\nprecision highp float;precision highp int;\n";
  const VS_IN = "layout(location=0) in vec3 p;layout(location=1) in vec4 n;layout(location=2) in vec4 c;layout(location=3) in vec4 m0;layout(location=4) in vec4 m1;layout(location=5) in vec4 m2;layout(location=6) in vec4 tint;\n";
  const VS = HEAD + VS_IN + `uniform mat4 VP,SH;out vec3 W,N,Q;out vec4 C,S;out float G,F;
void main(){vec4 q=vec4(p,1.);Q=p;W=vec3(dot(m0,q),dot(m1,q),dot(m2,q));
vec3 a=vec3(m0.x,m1.x,m2.x),b=vec3(m0.y,m1.y,m2.y),d=vec3(m0.z,m1.z,m2.z);vec3 k=n.xyz/max(vec3(dot(a,a),dot(b,b),dot(d,d)),1e-9);
N=normalize(a*k.x+b*k.y+d*k.z);C=vec4(c.rgb*tint.rgb,c.a);G=max(n.w,0.);F=tint.a;S=SH*vec4(W+N*.035,1.);gl_Position=VP*vec4(W,1.);}`;
  const FS = HEAD + `in vec3 W,N,Q;in vec4 C,S;in float G,F;uniform sampler2D tx;uniform vec4 tw;uniform vec3 eye,sunD,sunC,skyC,gndC,fogC,flashC;uniform float fogK,expo,wrap,alpha;uniform int nL;uniform vec4 Lp[8],Lc[8];uniform highp sampler2DShadow sh;out vec4 o;
float shadow(){vec3 q=S.xyz/S.w*.5+.5;if(q.x<.002||q.y<.002||q.x>.998||q.y>.998||q.z>1.)return 1.;float d=1.3/float(textureSize(sh,0).x);q.z-=.0009;
return (texture(sh,q)*2.+texture(sh,q+vec3(d,d*.4,0))+texture(sh,q+vec3(-d*.4,d,0))+texture(sh,q+vec3(-d,-d*.4,0))+texture(sh,q+vec3(d*.4,-d,0)))/6.;}
void main(){vec3 n=normalize(N),v=normalize(eye-W),b=C.rgb*C.rgb;if(!gl_FrontFacing)n=-n;
// картинка, обёрнутая вокруг оси y
if(tw.x>0.){float u=.5-(atan(Q.z,Q.x)-1.5707963)/6.2831853,a=fract(u),e=fract(u+.5)-.5;vec3 k=texture(tx,vec2(fwidth(a)<=fwidth(e)+1e-5?a:e,1.-(Q.y-tw.y)/tw.z)).rgb;b=k*k;}
float nl=dot(n,sunD),d=max((nl+wrap)/(1.+wrap),0.),s=d>0.?shadow():0.;
vec3 L=mix(gndC,skyC,n.y*.5+.5)+sunC*d*s,h=normalize(sunD+v);
vec3 sp=sunC*pow(max(dot(n,h),0.),mix(10.,220.,G))*G*s*step(0.,nl)*mix(.5,4.,G);
for(int i=0;i<nL;i++){vec3 l=Lp[i].xyz-W;float r=length(l),a=max(1.-r/Lp[i].w,0.);if(a<=0.)continue;a*=a;l/=r;L+=Lc[i].rgb*a*max(dot(n,l)*.78+.22,0.);sp+=Lc[i].rgb*a*G*pow(max(dot(n,normalize(l+v)),0.),mix(8.,140.,G))*1.6;}
float fr=pow(1.-max(dot(n,v),0.),4.);sp+=skyC*fr*(.16+G*.95);
vec3 rf=reflect(-v,n);float me=smoothstep(.93,.99,G);sp+=G*G*mix(gndC,skyC*1.6,smoothstep(-.2,.7,rf.y))*mix(.06+fr*.55,1.15,me);sp=mix(sp,sp*(b*1.7+.05),me);
vec3 c=b*L*(1.-.45*me)+sp+b*C.a*3.4;c=mix(c,flashC,F);
if(fogK>0.){float f=1.-exp(-pow(length(eye-W)*fogK,1.7));c=mix(c,fogC,f);}
c*=expo;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.)*alpha;}`;
  const VSH = HEAD + VS_IN + "uniform mat4 SH;void main(){vec4 q=vec4(p,1.);gl_Position=SH*vec4(dot(m0,q),dot(m1,q),dot(m2,q),1.);}";
  const FSH = HEAD + "void main(){}";
  const VP2 = HEAD + "layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 VP;uniform float H;out vec4 C;void main(){gl_Position=VP*vec4(a.xyz,1.);gl_PointSize=clamp(a.w*H/gl_Position.w,1.,420.);C=b;}";
  // альфа меньше нуля — светящаяся частица (складывается), больше — обычная
  const FP2 = HEAD + "in vec4 C;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float a=abs(C.a)*(C.a<0.?pow(1.-r,2.):smoothstep(1.,.25,r));o=vec4(C.rgb*a,C.a<0.?0.:a);}";
  const VSK = HEAD + "out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,.9999,1.);}";

  window.GL3 = function (canvas, opt) {
    opt = opt || {};
    const gl = canvas.getContext("webgl2", { antialias: opt.aa !== false, alpha: !!opt.alpha, premultipliedAlpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.keep });
    if (!gl) return null;
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach((s) => { const h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
      gl.linkProgram(p);
      const u = {}; return { p, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) };
    };
    const main = prog(VS, FS), shad = prog(VSH, FSH), dots = prog(VP2, FP2), sky = opt.sky ? prog(VSK, HEAD + "in vec2 q;uniform mat4 iVP;uniform vec3 eye;uniform float T;out vec4 o;\n" + opt.sky) : null, empty = gl.createVertexArray();

    // карта теней
    const SZ = opt.shadow || 1536, dt = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // картинка с обычного холста, обёрнутая вокруг детали: mesh.tex = { t, y: где низ, h: высота }
    const none = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); gl.activeTexture(gl.TEXTURE0);
    function texture() { const t = gl.createTexture(), an = gl.getExtension("EXT_texture_filter_anisotropic"); return { t, set(c) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1])); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.activeTexture(gl.TEXTURE0); } }; }

    function mesh(geo, max, o) {
      o = o || {}; max = max || 1;
      const nv = geo.p.length / 3, buf = new ArrayBuffer(nv * 20), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf);
      for (let k = 0; k < nv; k++) { f[k * 5] = geo.p[k * 3]; f[k * 5 + 1] = geo.p[k * 3 + 1]; f[k * 5 + 2] = geo.p[k * 3 + 2]; for (let j = 0; j < 4; j++) { b[k * 20 + 12 + j] = Math.round(geo.n[k * 4 + j]); u[k * 20 + 16 + j] = Math.max(0, Math.min(255, Math.round(geo.c[k * 4 + j]))); } }
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), xb = gl.createBuffer(), big = nv > 65535; gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(geo.i) : new Uint16Array(geo.i), gl.STATIC_DRAW);
      const inst = new Float32Array(max * 16); gl.bindBuffer(gl.ARRAY_BUFFER, xb); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
      for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(3 + k, 1); }
      gl.bindVertexArray(null);
      const m = {
        n: 0, cast: o.cast !== false, count: geo.i.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, vao, dirty: true, still: !!o.still, alpha: o.alpha || 1,
        clear() { m.n = 0; m.dirty = true; return m; },
        // tint: [r, g, b, вспышка 0…1]
        put(a, t) { if (m.n >= max) return m; const k = m.n++ * 16; inst[k] = a[0]; inst[k + 1] = a[4]; inst[k + 2] = a[8]; inst[k + 3] = a[12]; inst[k + 4] = a[1]; inst[k + 5] = a[5]; inst[k + 6] = a[9]; inst[k + 7] = a[13]; inst[k + 8] = a[2]; inst[k + 9] = a[6]; inst[k + 10] = a[10]; inst[k + 11] = a[14]; if (t) { inst[k + 12] = t[0]; inst[k + 13] = t[1]; inst[k + 14] = t[2]; inst[k + 15] = t[3] || 0; } else { inst[k + 12] = inst[k + 13] = inst[k + 14] = 1; inst[k + 15] = 0; } m.dirty = true; return m; },
        draw() { if (!m.n) return; if (m.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, xb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, m.n * 16); m.dirty = false; } gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.n); },
        free() { gl.deleteBuffer(vb); gl.deleteBuffer(ib); gl.deleteBuffer(xb); gl.deleteVertexArray(vao); }
      };
      if (max === 1 && o.at !== false) m.put(o.m || M.make([0, 0, 0]));
      return m;
    }

    // частицы: снег, искры, пыль
    function particles(max) {
      const a = new Float32Array(max * 8), vao = gl.createVertexArray(), vb = gl.createBuffer(); let n = 0;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); [0, 1].forEach((k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); }); gl.bindVertexArray(null);
      return { clear() { n = 0; }, put(x, y, z, s, r, g, b, al) { if (n >= max) return; const k = n++ * 8; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = s; a[k + 4] = r; a[k + 5] = g; a[k + 6] = b; a[k + 7] = al; }, draw(vp, h) { if (!n) return; gl.useProgram(dots.p); gl.uniformMatrix4fv(dots.u("VP"), false, vp); gl.uniform1f(dots.u("H"), h); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 8); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, n); }, get n() { return n; } };
    }

    const inv4 = (m) => { const a = Array.from(m), o = new Float32Array(16), b = []; const s = (i, j) => a[i] * a[j]; b[0] = s(0, 5) - s(1, 4); b[1] = s(0, 6) - s(2, 4); b[2] = s(0, 7) - s(3, 4); b[3] = s(1, 6) - s(2, 5); b[4] = s(1, 7) - s(3, 5); b[5] = s(2, 7) - s(3, 6); b[6] = s(8, 13) - s(9, 12); b[7] = s(8, 14) - s(10, 12); b[8] = s(8, 15) - s(11, 12); b[9] = s(9, 14) - s(10, 13); b[10] = s(9, 15) - s(11, 13); b[11] = s(10, 15) - s(11, 14); const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]); o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; };

    const R = {
      gl, M, P, mesh, particles, texture, geo: () => new Geo(), inv4,
      // f: eye, view, proj, sunDir, sunColor, sky, ground, fog, fogK, expo, wrap, lights [{p, c, r}],
      //    items, parts, center и area тени, front — предметы поверх всего (оружие), frontProj, t, clear
      render(f) {
        const W = canvas.width, H = canvas.height, l = Math.hypot(...f.sunDir), D = f.sunDir.map((x) => x / l), c = f.center || [0, 0, 0], A = f.area || 20, dist = f.sunDist || A * 2.4;
        const SH = M.mul(M.ortho(A, A, 0.1, dist * 2), M.look([c[0] + D[0] * dist, c[1] + D[1] * dist, c[2] + D[2] * dist], c, Math.abs(D[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]));
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE);
        // тени
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(shad.p); gl.uniformMatrix4fv(shad.u("SH"), false, SH); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
        for (const m of f.items) if (m.cast) m.draw();
        gl.disable(gl.POLYGON_OFFSET_FILL);
        // сцена
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const cl = f.clear || [0, 0, 0, 1]; gl.clearColor(cl[0], cl[1], cl[2], cl[3]); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const VP = M.mul(f.proj, f.view); R.vp = VP;
        gl.useProgram(main.p); const u = main.u, v3 = (n, v) => gl.uniform3f(u(n), v[0], v[1], v[2]);
        gl.uniformMatrix4fv(u("VP"), false, VP); gl.uniformMatrix4fv(u("SH"), false, SH); v3("eye", f.eye); v3("sunD", D); v3("sunC", f.sunColor); v3("skyC", f.sky); v3("gndC", f.ground); v3("fogC", f.fog || [0, 0, 0]); v3("flashC", f.flash || [1.6, 1.8, 2.2]); gl.uniform1f(u("fogK"), f.fogK || 0); gl.uniform1f(u("expo"), f.expo || 1); gl.uniform1f(u("wrap"), f.wrap || 0); gl.uniform1f(u("alpha"), 1);
        const ls = (f.lights || []).slice(0, 8), lp = new Float32Array(32), lc = new Float32Array(32); ls.forEach((q, i) => { lp.set([q.p[0], q.p[1], q.p[2], q.r], i * 4); lc.set([q.c[0], q.c[1], q.c[2], 0], i * 4); }); gl.uniform1i(u("nL"), ls.length); gl.uniform4fv(u("Lp"), lp); gl.uniform4fv(u("Lc"), lc);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dt); gl.uniform1i(u("sh"), 0); gl.uniform1i(u("tx"), 1); gl.uniform4f(u("tw"), 0, 0, 1, 0);
        for (const m of f.items) if (m.alpha === 1) { if (m.tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.tex.t.t); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(u("tw"), 1, m.tex.y, m.tex.h, 0); } m.draw(); if (m.tex) gl.uniform4f(u("tw"), 0, 0, 1, 0); }
        if (sky && !f.nosky) { gl.useProgram(sky.p); gl.depthFunc(gl.LEQUAL); gl.uniformMatrix4fv(sky.u("iVP"), false, inv4(VP)); gl.uniform3f(sky.u("eye"), f.eye[0], f.eye[1], f.eye[2]); gl.uniform1f(sky.u("T"), f.t || 0); { const k = sky.u("sft"); if (k) gl.uniform2f(k, f.shift ? f.shift[0] : 0, f.shift ? f.shift[1] : 0); } gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); }
        // полупрозрачное и частицы
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.useProgram(main.p); for (const m of f.items) if (m.alpha < 1 && m.n) { gl.uniform1f(u("alpha"), m.alpha); m.draw(); } gl.uniform1f(u("alpha"), 1);
        if (f.parts) f.parts.draw(VP, H * f.proj[5] * 0.5);
        gl.depthMask(true); gl.disable(gl.BLEND);
        if (f.front && f.front.length) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(main.p); gl.uniformMatrix4fv(u("VP"), false, M.mul(f.frontProj || f.proj, f.view)); gl.uniform1f(u("fogK"), 0); for (const m of f.front) m.draw(); if (f.frontParts) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); f.frontParts.draw(M.mul(f.frontProj || f.proj, f.view), H * (f.frontProj || f.proj)[5] * 0.5); gl.disable(gl.BLEND); } }
        gl.bindVertexArray(null);
      },
      free() { const e = gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); }
    };
    return R;
  };
  window.GL3.M = M; window.GL3.P = P;
})();
