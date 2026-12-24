// ============================================================
// Настоящая 3D-ёлка (WebGL2, без сторонних библиотек).
//
//  - ветки растут ярусами, как у живой ели: ветка → веточки → хвоя;
//  - огоньки гирлянды по-настоящему подсвечивают хвою и снег рядом;
//  - шары друзей стеклянные: картинка внутри, снег на дне, блики сверху;
//  - на ветках лежит снег: задел или встряхнул — осыпается, потом нападает снова;
//  - ёлку можно крутить; верхушка и игрушки качаются по инерции.
//
// Разметку поверх ёлки (ссылки с именами, подарки, кнопки) делает js/home.js.
// window.Tree3D(настройки) → управление ёлкой. Если 3D недоступно (live === false),
// остаётся только раскладка шаров — страница кладёт её поверх картинки assets/tree.webp.
// ============================================================
(function () {
  "use strict";

  // ---------- Мелочи ----------
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // «случайные» числа, одинаковые при каждой загрузке — ёлка всегда та же самая
  function rng(s) {
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // цвет #rrggbb → [r, g, b]; lin — в «линейном» свете, для расчёта освещения
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (h) => rgb(h).map((c) => Math.pow(c, 2.2));

  // ---------- Размеры ёлки (ось Y — вверх, земля — ноль) ----------
  const H = 3.3, Y0 = 0.42, R0 = 1.22;  // верхушка, нижние ветки, радиус внизу
  const prof = (y) => R0 * Math.pow(clamp(1 - (y - Y0) / (H - Y0), 0, 1), 0.9) + 0.03;

  // ============================================================
  // Шейдеры
  // ============================================================
  const FRAME = `
layout(std140) uniform F {
  mat4 uVP;
  vec4 uEyeT;   // камера, время
  vec4 uRotS;   // cos и sin поворота ёлки, размах веток, размах игрушек
  vec4 uBendS;  // наклон верхушки x и z, снег на ветках, пикселей в единице
  vec4 uGrp;    // яркость четырёх групп огоньков
  vec4 uBrush;  // где задели ёлку и как сильно
  vec4 uPush;   // в какую сторону толкнули, дрожь
  vec4 uRight;  // правый вектор камеры
  vec4 uUp;     // верхний вектор камеры
};
vec3 rotY(vec3 p){ return vec3(p.x*uRotS.x + p.z*uRotS.y, p.y, p.z*uRotS.x - p.x*uRotS.y); }
vec3 bend(vec3 p){ float k = p.y*p.y*.10; return p + vec3(uBendS.x*k, 0., uBendS.y*k); }
`;
  const VS = "#version 300 es\nprecision highp float;\n" + FRAME;
  const FS = "#version 300 es\nprecision highp float;\n" + FRAME + `
out vec4 o;
const vec3 KEY = normalize(vec3(.46,.62,.64));    // основной тёплый свет
const vec3 KEYC = vec3(.84,.73,.58);
const vec3 MOON = normalize(vec3(-.70,.42,-.42)); // луна сзади
const vec3 SKYC = vec3(.09,.14,.34), GNDC = vec3(.09,.08,.13);
vec3 tone(vec3 c){ c = max(c, 0.); c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.), vec3(.4545)); }
float h11(float n){ return fract(sin(n)*43758.5453); }
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
`;
  // окружение: ночное небо, снег и размытые огни — отражается в шариках
  const ENV = `
uniform sampler2D uEnv;
vec3 env(vec3 d, float lod){
  vec2 uv = vec2(atan(d.z, d.x)*.15915494 + .5, acos(clamp(d.y,-1.,1.))*.31830989);
  vec3 c = textureLod(uEnv, uv, lod).rgb;
  return c*c*(.55 + 2.9*c);
}
`;
  // свет огоньков, посчитанный заранее для каждой веточки/игрушки (4 группы мигания)
  const LIT_IN = (n) => `
layout(location=${n}) in vec3 iL0;
layout(location=${n + 1}) in vec3 iL1;
layout(location=${n + 2}) in vec3 iL2;
layout(location=${n + 3}) in vec3 iL3;
vec3 bulbs(){ return (iL0*iL0*uGrp.x + iL1*iL1*uGrp.y + iL2*iL2*uGrp.z + iL3*iL3*uGrp.w)*4.; }
`;

  const SH = {};

  // ---------- Веточка с хвоей ----------
  // Каждая — полоска, всегда повёрнутая к зрителю, плюс «розетка» иголок с торца
  SH.twig = [VS + LIT_IN(4) + `
layout(location=0) in vec3 aC;   // поперёк −1..1, вдоль 0..1, 0 — сбоку / 1 — с торца
layout(location=1) in vec3 iPos;
layout(location=2) in vec4 iDir; // направление × длина, полуширина
layout(location=3) in vec4 iMis; // вариант рисунка, оттенок, снег, затенение
out vec2 vUV; out vec2 vU; out vec3 vS; out vec3 vF; out vec3 vO; out vec4 vM; out vec3 vL; out float vA; out float vAx;
void main(){
  float len = length(iDir.xyz);
  float ph = dot(iPos, vec3(7.3,5.1,3.7));
  vec3 a = rotY(iPos), dd = rotY(iDir.xyz);
  // дыхание ветра и толчок от руки
  vec3 mid = a + dd*.6 - uBrush.xyz;
  float br = uBrush.w*exp(-dot(mid,mid)*16.);
  float am = uRotS.z + abs(br)*.10 + uPush.w*.05;
  dd += vec3(sin(uEyeT.w*1.3+ph), .7*sin(uEyeT.w*1.9+ph*1.7), cos(uEyeT.w*1.1+ph))*am*len;
  dd += uPush.xyz*br*len;
  dd += vec3(sin(uEyeT.w*23.+ph*9.), sin(uEyeT.w*27.+ph*5.), cos(uEyeT.w*25.+ph*7.))*uPush.w*.05*len;
  vec3 wa = bend(a);
  vec3 e = normalize(uEyeT.xyz - (wa + dd*.5));
  vec3 d = normalize(dd);
  float along = abs(dot(d, e));
  vec3 w; vec3 s; vec3 f;
  if (aC.z < .5) {
    s = normalize(cross(d, e) + vec3(1e-5));
    f = cross(s, d);
    w = wa + dd*aC.y + s*aC.x*iDir.w;
    w.y -= aC.y*aC.y*len*.10;
    vA = 1. - smoothstep(.86, .985, along);
    vUV = vec2((iMis.x + .5 + aC.x*.485)*.25, 1. - aC.y);
    vU = aC.xy;
    vAx = 1. - abs(d.y);
  } else {
    s = normalize(cross(vec3(0.,1.,0.), e)); f = e;
    vec3 u = cross(e, s);
    vec2 q = vec2(aC.x, aC.y*2.-1.);
    w = wa + dd*.66 + (s*q.x + u*q.y)*iDir.w*1.02;
    vA = smoothstep(.50, .84, along);
    vUV = vec2((3. + .5 + q.x*.485)*.25, (.25 - q.y*.2425) + (iMis.x > .5 ? .5 : 0.));
    s = u; vU = vec2(q.y, .75);
    vAx = 1.;
  }
  vS = s; vF = f; vM = iMis;
  vO = rotY(normalize(vec3(iPos.x, .42*length(iPos.xz) + .10, iPos.z)));
  vL = bulbs();
  gl_Position = uVP*vec4(w, 1.);
}`, FS + `
in vec2 vUV; in vec2 vU; in vec3 vS; in vec3 vF; in vec3 vO; in vec4 vM; in vec3 vL; in float vA; in float vAx;
uniform sampler2D uTwig;
uniform vec2 uCut; // размер картинки; 1 — сглаживание силами видеокарты есть
void main(){
  vec4 t = texture(uTwig, vUV, -.6);
  vec2 px = vUV*vec2(1024.,512.), dx = dFdx(px), dy = dFdy(px);
  float lod = .5*log2(max(dot(dx,dx), dot(dy,dy)) + 1e-4);
  float na = t.g*(1. + max(0., lod)*.16);           // чтобы хвоя не «таяла» вдали
  float up = vU.x*vS.y;                             // выше оси веточки — снег лежит, ниже — нет
  float sf = t.b*.62 + up*1.05 + uBendS.z*vM.z*(.45+.55*vAx) - 1.36 + (t.r-.45)*.42;
  float snow = smoothstep(.0, .16, sf)*smoothstep(.05, .30, t.b)*step(.02, vM.z);
  float a = max(na, snow)*vA;
  a = clamp((a - .46)/max(fwidth(a), .02) + .5, 0., 1.);
  if (uCut.y < .5) { if (a < .5) discard; a = 1.; }
  if (a < .06) discard;

  float u = vU.x;
  vec3 n = normalize(vS*u*.85 + vF*sqrt(max(0., 1.-u*u*.72)) + vO*.95);
  float kd = .5 + .5*dot(n, KEY); kd *= kd;
  float md = max(0., dot(n, MOON));
  vec3 sky = mix(GNDC, SKYC, n.y*.5+.5);
  float ao = vM.w;
  vec3 lit = (KEYC*kd*1.05 + sky*.85)*ao + vec3(.25,.42,1.)*md*.75*ao;

  // хвоя: тёмная в глубине, светлая на молодых кончиках
  float l = t.r;
  vec3 c = mix(vec3(.004,.028,.014), vec3(.060,.270,.075), l*l*1.2);
  c = mix(c, vec3(.15,.43,.11), smoothstep(.50,1.,vU.y)*l*.60);
  c *= mix(vec3(.72,.95,1.25), vec3(1.35,1.08,.70), vM.y);
  c = mix(c, vec3(.085,.045,.024), t.a);
  vec3 col = c*lit*1.02 + c*vL*3.0 + vL*(.008 + .070*l*l)*(.4+.6*ao);
  vec3 hh = normalize(KEY + normalize(vF));
  col += vec3(.9,1.,.85)*pow(max(dot(n,hh),0.),22.)*.05*ao*l;

  // снег: голубоватый в тени, тёплый на свету, ловит цвет лампочек
  vec3 sc = vec3(.80,.88,1.)*(lit*.98 + .05) + vL*.80;
  sc *= mix(vec3(.62,.72,.92), vec3(1.), smoothstep(.0,.55,sf));
  col = mix(col, sc, snow);
  o = vec4(tone(col), a);
}`];

  // ---------- Твёрдые предметы: игрушки, колпачки, подарки, звезда, ствол ----------
  SH.solid = [VS + LIT_IN(8) + `
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec2 aT;
layout(location=3) in vec4 iP;   // точка подвеса, размах качания
layout(location=4) in vec4 iS;   // размеры, на сколько ниже подвеса центр
layout(location=5) in vec4 iQ;   // поворот
layout(location=6) in vec4 iC;   // цвет, материал
layout(location=7) in vec4 iE;   // второй цвет, рисунок
out vec3 vW; out vec3 vN; out vec3 vP; out vec3 vO; out vec4 vC; out vec4 vE; out vec3 vL; out vec2 vT;
vec3 qr(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  vec3 p = qr(iQ, aP*iS.xyz); p.y -= iS.w;
  vec3 n = qr(iQ, aN/iS.xyz);
  float ph = dot(iP.xyz, vec3(9.1,4.7,6.3));
  vec3 bp = rotY(iP.xyz) - uBrush.xyz;
  float br = uBrush.w*exp(-dot(bp,bp)*14.);
  vec2 sw = vec2(sin(uEyeT.w*1.5+ph), cos(uEyeT.w*1.25+ph*1.4))*(uRotS.w + uPush.w*.35) + uBendS.xy*.55;
  sw += (uPush.xz*2.6 + vec2(sin(uEyeT.w*11.+ph), cos(uEyeT.w*9.+ph))*.5)*br;
  vec3 r = rotY(p); r.xz += sw*iP.w*(-p.y);
  vec3 w = bend(rotY(iP.xyz)) + r;
  vW = w; vN = rotY(n); vP = aP; vC = iC; vE = iE; vT = aT;
  vO = rotY(normalize(vec3(iP.x, .25, iP.z)));
  vL = bulbs();
  gl_Position = uVP*vec4(w, 1.);
}`, FS + ENV + `
in vec3 vW; in vec3 vN; in vec3 vP; in vec3 vO; in vec4 vC; in vec4 vE; in vec3 vL; in vec2 vT;
void main(){
  vec3 N = normalize(vN), V = normalize(uEyeT.xyz - vW), R = reflect(-V, N), hh = normalize(KEY + V);
  float nv = max(dot(N,V), 0.), fr = pow(1.-nv, 5.);
  float kd = .5 + .5*dot(N,KEY); kd *= kd;
  float md = max(0., dot(N,MOON));
  vec3 lit = KEYC*kd + mix(GNDC,SKYC,N.y*.5+.5) + vec3(.25,.42,1.)*md*.6;
  vec3 c = vC.rgb, col; int ty = int(vC.w + .5);
  // в сторону ствола в шарике отражается сама ёлка — темнее и зеленее
  float tr = smoothstep(-.05,.75, dot(R,-vO));
  if (ty == 0) {                                    // зеркальный шар
    vec3 e = mix(env(R, 1.6), vec3(.02,.10,.035) + vL*.35, tr*.72);
    col = c*(e*1.75 + lit*.30 + vL*.75) + e*fr*.8 + vec3(1.,.96,.88)*pow(max(dot(N,hh),0.),260.)*3.;
  } else if (ty == 1) {                             // атласный
    vec3 e = mix(env(R, 5.2), vec3(.02,.09,.03), tr*.6);
    col = c*(lit*.72 + e*.8 + vL*.9) + vec3(1.,.96,.9)*pow(max(dot(N,hh),0.),26.)*.32 + e*fr*.6;
  } else if (ty == 2) {                             // в блёстках
    vec3 g = floor(vP*38.); vec3 rn = vec3(h31(g), h31(g+7.1), h31(g+3.7)) - .5;
    float sp = pow(max(dot(normalize(N + rn*1.5), hh),0.), 34.);
    sp += pow(max(dot(normalize(N + rn.yzx*1.7), normalize(reflect(-V,N)+KEY.zxy)),0.),30.)*.7;
    col = c*(lit*.62 + vL*.9)*(.55+.6*h31(g+1.3)) + (c*.55+.45)*sp*2.6 + c*fr*.5;
  } else if (ty == 3) {                             // расписной, как советские игрушки
    float an = atan(vP.z, vP.x)*.15915494, y = vP.y;
    float zz = abs(fract(an*9.) - .5)*2.;
    float b1 = 1.-smoothstep(.035,.055, abs(y - (zz-.5)*.26));
    float b2 = 1.-smoothstep(.020,.032, abs(abs(y) - .36));
    vec2 dt = vec2(fract(an*18.) - .5, (abs(y) - .52)*3.2);
    float b3 = 1.-smoothstep(.16,.22, length(dt));
    float m = max(b1, max(b2, b3));
    vec3 e = mix(env(R, 2.2), vec3(.02,.10,.035), tr*.7);
    vec3 g = floor(vP*46.);
    float sp = pow(h31(g + floor(R*5.)), 14.);
    vec3 base = c*(e*1.45 + lit*.38 + vL*.75);
    vec3 paint = vE.rgb*(lit*.85 + vL*.7) + sp*1.4;
    col = mix(base, paint, m) + e*fr*.7 + vec3(1.,.96,.88)*pow(max(dot(N,hh),0.),190.)*2.2;
  } else if (ty == 4) {                             // золото: колпачки, бантики-металл
    vec3 e = env(R, 2.6);
    col = c*(e*1.8 + lit*.55 + vL*.6) + pow(max(dot(N,hh),0.),60.)*.9*c;
  } else if (ty == 5) {                             // обёрточная бумага
    vec2 q = abs(N.y) > .7 ? vP.xz : (abs(vN.x) > abs(vN.z) ? vP.zy : vP.xy);
    int pt = int(vE.w + .5); float m = 0.;
    if (pt == 0) { vec2 f = fract(q*4.5) - .5; m = 1.-smoothstep(.17,.21,length(f)); }
    else if (pt == 1) { m = smoothstep(.47,.53, abs(fract((q.x+q.y)*3.2)-.5)*2.); }
    else if (pt == 2) { vec2 f = fract(q*3.2) - .5; float r = length(f), a = atan(f.y,f.x);
      m = (1.-smoothstep(.02,.045,abs(sin(a*3.))*r))*(1.-smoothstep(.28,.33,r)); }
    else if (pt == 3) { vec2 f = abs(fract(q*2.6)-.5); m = 1.-smoothstep(.025,.05, min(f.x,f.y)); }
    vec3 b = mix(c, vE.rgb, m);
    col = b*(lit*.92 + vL*.9) + vec3(1.)*pow(max(dot(N,hh),0.),40.)*.14 + b*fr*.3;
    col *= mix(.45, 1., smoothstep(0.,.35, vW.y));
  } else if (ty == 6) {                             // атласная лента
    float an = pow(max(0., 1.-abs(dot(R, vec3(.2,.3,.93)) - .55)), 6.);
    col = c*(lit*.85 + vL*.9) + (c*.6+.4)*an*.55 + c*fr*.5;
  } else if (ty == 7) {                             // звезда светится сама
    vec3 e = env(R, 1.8);
    float pl = .85 + .15*sin(uEyeT.w*2.1);
    col = c*(lit*1.25 + e*.75) + vec3(1.,.42,.05)*(.12+.42*pow(nv,4.))*pl + vec3(1.,.9,.6)*pow(max(dot(N,hh),0.),20.)*1.2;
  } else if (ty == 8) {                             // кора
    float an = atan(vP.z, vP.x);
    float b = .5+.5*sin(an*16. + sin(vW.y*14.+an*3.)*1.8);
    b *= .6+.4*h31(floor(vec3(an*9., vW.y*26., 1.)));
    col = mix(vec3(.035,.018,.010), vec3(.17,.090,.048), b)*(lit*.75 + vL*.8)*mix(.30,1.,smoothstep(.62,.05,vW.y));
  } else if (ty == 10) {                            // стеклянная сосулька
    vec3 e = env(R, .8), e2 = env(refract(-V,N,.75), 2.);
    col = mix(e2*c*1.2 + c*.10*lit, e*1.6, clamp(fr*1.1+.10,0.,1.)) + vL*c*.55 + pow(max(dot(N,hh),0.),220.)*3.;
  } else {                                          // тёмная глубина за ветками
    col = vec3(.004,.016,.009)*(1.+lit) + vL*vec3(.010,.022,.012);
  }
  o = vec4(tone(col), 1.);
}`];

  // ---------- Стеклянный шар друга: картинка внутри, снег на дне ----------
  SH.glass = [VS + `
layout(location=0) in vec3 aP;
layout(location=3) in vec4 iP;   // центр (уже в мире), радиус
layout(location=4) in vec3 iR;   // право картинки
layout(location=5) in vec3 iU;   // верх картинки
layout(location=6) in vec4 iBg;  // цвет внутри, номер картинки
layout(location=7) in vec4 iAc;  // цвет друга, наведение
layout(location=8) in vec3 iLt;  // свет огоньков рядом
out vec3 vW; out vec3 vN; flat out vec3 vR; flat out vec3 vUp; flat out vec4 vBg; flat out vec4 vAc; flat out vec3 vLt; flat out vec3 vOut;
void main(){
  vec3 w = iP.xyz + aP*iP.w;
  vW = w; vN = aP; vR = iR; vUp = iU; vBg = iBg; vAc = iAc; vLt = iLt;
  vOut = normalize(vec3(iP.x, .0, iP.z) + vec3(0.,1e-4,0.));
  gl_Position = uVP*vec4(w, 1.);
}`, FS + ENV + `
in vec3 vW; in vec3 vN; flat in vec3 vR; flat in vec3 vUp; flat in vec4 vBg; flat in vec4 vAc; flat in vec3 vLt; flat in vec3 vOut;
uniform sampler2D uArt;
uniform vec2 uGrid; // сколько картинок в ряду и рядов
void main(){
  vec3 N = normalize(vN), V = normalize(uEyeT.xyz - vW);
  vec3 Fz = cross(vR, vUp);
  vec3 n = vec3(dot(N,vR), dot(N,vUp), dot(N,Fz));
  vec3 v = vec3(dot(V,vR), dot(V,vUp), dot(V,Fz));
  float nv = max(dot(N,V), 0.);
  vec3 d = refract(-v, n, .84);                    // луч преломился в стекле
  float tb = -2.*dot(n, d);                        // до задней стенки
  vec3 q = n + d*tb;
  vec3 bg = vBg.rgb, ac = vAc.rgb;

  // задняя стенка: цвет друга, светлее к центру
  float gl = smoothstep(1.05, .0, length(q.xy - vec2(.0,-.12)));
  vec3 c = mix(bg*.55, bg + ac*.42, gl*gl);
  c += ac*.10*smoothstep(.2,-.9,q.y);

  // картинка стоит посередине шара
  float tp = (.02 - n.z)/min(d.z, -1e-3);
  vec2 p = n.xy + d.xy*tp;
  vec2 uv = vec2(p.x, -p.y - .02)/1.62 + .5;
  float in1 = step(0., tp)*step(abs(uv.x-.5), .495)*step(abs(uv.y-.5), .495);
  vec2 cell = vec2(mod(vBg.w, uGrid.x), floor(vBg.w/uGrid.x + .001));
  vec4 art = texture(uArt, (cell + clamp(uv, .008, .992))/uGrid)*in1;

  // сугроб на дне и медленные снежинки внутри
  float fy = -.70 + .035*sin(p.x*5.+vBg.w) ;
  float tf = (fy - n.y)/min(d.y, -1e-3);
  float isF = step(n.y + d.y*tb, fy)*step(d.y, -1e-3);
  vec3 fp = n + d*tf;
  c = mix(c, art.rgb/max(art.a,.004), art.a);
  float nearF = isF*step(tf, tp + (1.-in1)*9.);
  vec3 sn = mix(vec3(.62,.72,.95), vec3(1.), smoothstep(-.8,.5,fp.z)) ;
  sn = mix(sn, ac + .35, .16);
  c = mix(c, sn, max(nearF, isF*(1.-art.a)));
  float fl = 0.;
  for (int i=0; i<7; i++) {
    float k = float(i)*1.73 + vBg.w*3.1, tt = uEyeT.w*(.10+.03*h11(k));
    float yy = 1.5*fract(h11(k+2.) - tt) - .72;
    float rr = sqrt(max(0., .72 - yy*yy))*h11(k+5.);
    vec3 s = vec3(cos(k*2.4+tt*3.), 0., sin(k*2.4+tt*3.))*rr + vec3(0.,yy,0.);
    vec3 m = s - n; float tt2 = dot(m, d);
    float ds = length(m - d*tt2);
    fl += smoothstep(.030,.010, ds)*step(0.,tt2);
  }
  c = mix(c, vec3(1.), min(fl,1.)*.9);
  c *= 1. - .42*pow(1.-nv, 1.8);

  // стекло: отражения, блики, цветная кромка
  vec3 R = reflect(-V, N), hh = normalize(KEY + V);
  float fr = pow(1.-nv, 4.5);
  float tr = smoothstep(0.,.8, dot(R,-vOut));
  vec3 e = mix(env(R, 2.2), vec3(.02,.10,.04), tr*.8);
  vec3 re = e*fr*1.25;
  // блик-дуга слева сверху и мягкий отсвет на макушке, как у стеклянного пузыря
  float rr = length(n.xy), ga = dot(n.xy/max(rr,.001), vec2(-.622,.783));
  re += vec3(1.,.97,.90)*smoothstep(.70,.80,rr)*smoothstep(.935,.875,rr)*smoothstep(.74,.985,ga)*.85;
  re += vec3(.8,.9,1.)*smoothstep(.35,.95,n.y)*(1.-nv)*.10;
  // свет, прошедший сквозь стекло, собирается в отсвет справа снизу
  re += (ac*.7+.3)*pow(max(dot(n, normalize(vec3(.62,-.58,.42))),0.), 14.)*.50;
  re += ac*ac*pow(1.-nv, 2.6)*(1.25 + vAc.w*1.4);
  re += vLt*pow(1.-nv, 1.6)*.55;
  re += vec3(1.,.97,.92)*pow(max(dot(N,hh),0.), 700.)*3.;
  vec3 rs = tone(max(re - .010, 0.));
  c = clamp(c, 0., 1.);
  o = vec4(c + rs*(1.-c), 1.);
}`];

  // ---------- Лампочки и золотые бусы: маленькие круглые, рисуем «обманкой» ----------
  SH.bead = [VS + `
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iP;   // место, радиус
layout(location=2) in vec4 iC;   // цвет, 0 — бусина / 1..4 — лампочка группы
out vec2 vQ; flat out vec4 vC; flat out float vB; out vec3 vW;
void main(){
  vec3 a = rotY(iP.xyz);
  vec3 bp = a - uBrush.xyz;
  float br = uBrush.w*exp(-dot(bp,bp)*16.);
  a += uPush.xyz*br*.12;
  vec3 w = bend(a);
  int g = int(iC.w + .5);
  vB = g == 0 ? 0. : uGrp[g-1];
  float hgt = g == 0 ? 1. : 1.55;
  float an = g == 0 ? 0. : sin(dot(iP.xyz, vec3(31.,17.,23.)))*.6;
  vec2 q = vec2(aC.x, aC.y*hgt); q = mat2(cos(an),sin(an),-sin(an),cos(an))*q;
  w += (uRight.xyz*q.x + uUp.xyz*q.y)*iP.w;
  vQ = aC; vC = iC; vW = w;
  gl_Position = uVP*vec4(w, 1.);
}`, FS + ENV + `
in vec2 vQ; flat in vec4 vC; flat in float vB; in vec3 vW;
uniform vec2 uCut;
void main(){
  float r = length(vQ);
  float a = clamp((1.-r)/max(fwidth(r),.001) + .5, 0., 1.);
  if (a < .06 || (uCut.y < .5 && a < .5)) discard;
  vec3 V = normalize(uEyeT.xyz - vW);
  vec3 N = normalize(uRight.xyz*vQ.x + uUp.xyz*vQ.y + V*sqrt(max(0.,1.-r*r)));
  vec3 col;
  if (vC.w < .5) {
    vec3 R = reflect(-V,N);
    float kd = .5+.5*dot(N,KEY);
    col = vC.rgb*(env(R,3.)*2.2 + KEYC*kd*kd*.75 + .10) + pow(max(dot(N,normalize(KEY+V)),0.),50.)*1.1;
  } else {
    float hot = 1.-smoothstep(0.,.72, length(vQ*vec2(1.,.8) - vec2(0.,-.1)));
    col = vC.rgb*(.30 + 2.6*vB) + vec3(1.,.92,.80)*hot*hot*(.12 + 2.2*vB);
    col += pow(max(dot(N,normalize(KEY+V)),0.),70.)*.8;
  }
  o = vec4(tone(col), a);
}`];

  // ---------- Сияние: ореолы лампочек, искорки, лучи звезды ----------
  SH.glow = [VS + `
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iP;   // место, размер
layout(location=2) in vec4 iC;   // цвет, тип: 1..4 — лампочка, 5 — искорка, 6 — ореол, 7 — лучи
layout(location=3) in vec2 iX;   // фаза, сдвиг к зрителю
out vec2 vQ; flat out vec4 vC; out float vTop;
void main(){
  int ty = int(iC.w + .5);
  vec3 w = ty == 6 ? iP.xyz : bend(rotY(iP.xyz));
  float s = iP.w, k = 1.;
  if (ty <= 4) k = uGrp[ty-1]*(.88 + .12*sin(uEyeT.w*7. + iX.x*40.));
  if (ty == 5) { float p = max(0., sin(uEyeT.w*(.7+iX.x*.9) + iX.x*57.)); p *= p; p *= p; p *= p; k = p*p*(1.+uPush.w); s *= .35 + .75*p; }
  w += normalize(uEyeT.xyz - w)*iX.y;
  vQ = aC; vC = vec4(iC.rgb*k, iC.w);
  w += (uRight.xyz*aC.x + uUp.xyz*aC.y)*s;
  gl_Position = k < .004 ? vec4(2.,2.,2.,1.) : uVP*vec4(w, 1.);
  vTop = gl_Position.y/gl_Position.w;
}`, FS + `
in vec2 vQ; flat in vec4 vC; in float vTop;
void main(){
  float r = length(vQ), f = max(0., 1.-r); int ty = int(vC.w + .5); float i;
  if (ty <= 4) i = f*f*f*.46 + exp(-r*r*46.)*.60;
  else if (ty == 5) { vec2 q = abs(vQ); i = f*f*(exp(-q.x*26.)+exp(-q.y*26.))*.95 + exp(-r*r*70.); }
  else if (ty == 6) i = f*f*f;
  else {
    float a = atan(vQ.y, vQ.x), t = uEyeT.w;
    float ray = pow(.5+.5*sin(a*6. + t*.23), 5.)*.55 + pow(.5+.5*sin(a*10. - t*.31), 7.)*.45;
    i = f*f*(.16 + .55*ray*smoothstep(0.,.18,r)) + exp(-r*r*30.)*.75;
  }
  o = vec4(vC.rgb*i*(1.-smoothstep(.86, 1., vTop)), 0.); // у верхнего края холста сияние гаснет
}`];

  // ---------- Мишура («дождик»): тонкие блестящие полоски ----------
  SH.strip = [VS + `
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iP;   // место, случайное число
layout(location=2) in vec4 iD;   // направление × длина, цвет
out vec3 vC;
const vec3 KEY2 = normalize(vec3(.46,.62,.64));
void main(){
  vec3 a = rotY(iP.xyz), d = rotY(iD.xyz);
  float t = uEyeT.w, ph = iP.w*50.;
  d += vec3(sin(t*1.7+ph), 0., cos(t*1.4+ph))*length(d)*(.10 + uPush.w*.4);
  vec3 bp = a - uBrush.xyz; d += uPush.xyz*uBrush.w*exp(-dot(bp,bp)*14.)*.10;
  vec3 w0 = bend(a), e = normalize(uEyeT.xyz - w0);
  vec3 s = normalize(cross(d, e) + vec3(1e-5));
  vec3 w = w0 + d*aC.y + s*aC.x*max(.0026, .62/uBendS.w)*(1.-.55*aC.y);
  vec3 n = normalize(cross(d, vec3(sin(ph*3.), cos(ph*5.), sin(ph*7.))));
  float g = abs(dot(n, normalize(KEY2 + e)));
  g = pow(g, 9.)*2.4 + pow(abs(dot(n, e)), 3.)*.42 + .13;
  vec3 c = iD.w < .5 ? vec3(1.,.66,.16) : iD.w < 1.5 ? vec3(.82,.90,1.) : vec3(1.,.10,.16);
  vC = c*g*(.45 + .55*smoothstep(-.35,.35, dot(rotY(vec3(iP.x,0.,iP.z)), vec3(0.,0.,1.))));
  gl_Position = uVP*vec4(w, 1.);
}`, FS + `
in vec3 vC;
void main(){ o = vec4(tone(vC), 1.); }`];

  // ---------- Сугроб под ёлкой ----------
  SH.ground = [VS + LIT_IN(1) + `
layout(location=0) in vec3 aP;
out vec3 vP; out vec3 vL; out float vX;
void main(){ vP = aP; vL = bulbs(); gl_Position = uVP*vec4(rotY(aP), 1.); vX = gl_Position.x/gl_Position.w; }`, FS + `
in vec3 vP; in vec3 vL; in float vX;
uniform vec4 uGifts[8]; // подарки: место, размер — под ними тень
void main(){
  float r = length(vP.xz);
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.y < 0.) n = -n;
  float g = h31(floor(vP*260.)), g2 = h31(floor(vP*90.));
  float ao = mix(.30, 1., smoothstep(.10, 1.25, r));
  for (int i=0;i<8;i++) { vec2 q = vP.xz - uGifts[i].xz; float s = uGifts[i].w; ao *= 1. - .55*exp(-dot(q,q)/(s*s*.55+1e-4))*step(.001,s); }
  float kd = .5 + .5*dot(n, KEY);
  vec3 lit = KEYC*kd*kd*.62 + SKYC*1.05;
  vec3 c = vec3(.80,.88,1.)*lit*ao*(.94+.06*g2) + vL*.95;
  c += step(.9965, g)*(.7 + .6*sin(uEyeT.w*2. + g2*40.))*1.3;
  float a = smoothstep(1.98, 1.18, r + .05*sin(atan(vP.z,vP.x)*5.));
  a *= smoothstep(0., uBendS.w*.26, gl_FragCoord.y); // у краёв холста снег растворяется
  a *= 1. - smoothstep(.62, .98, abs(vX));
  o = vec4(tone(c)*a, a);
}`];

  // ---------- Снегопад вокруг ёлки и снег, осыпавшийся с веток ----------
  SH.snow = [VS + `
layout(location=0) in vec4 aS;   // случайные числа (снегопад) или место и размер (осыпь)
layout(location=1) in float aA;  // прозрачность осыпи; −1 — снегопад
out float vA; out float vSoft;
void main(){
  vec3 p; float s;
  float t = uEyeT.w;
  if (aA < 0.) {
    float z = aS.z*4.6 - 2.;
    float y = 4.6 - mod(aS.y*4.9 + t*(.22 + .20*aS.w), 4.9);
    p = vec3((aS.x-.5)*5.6 + sin(t*.5+aS.w*40.)*.16 + uBendS.x*.3, y, z);
    s = (.008 + .013*aS.w)*(z > 1.4 ? 1.5 : 1.);
    vA = (z > 1.4 ? .50 : .85)*smoothstep(-.25,.25,y);
    vSoft = z > 1.4 ? 1. : .35;
  } else { p = aS.xyz; s = aS.w; vA = aA; vSoft = .45; }
  gl_Position = uVP*vec4(p, 1.);
  vec2 q = abs(gl_Position.xy/gl_Position.w);
  vA *= smoothstep(1.,.86,q.x)*smoothstep(1.,.92,q.y);
  gl_PointSize = clamp(s*2.*uBendS.w*9./gl_Position.w, 1., 64.);
}`, FS + `
in float vA; in float vSoft;
void main(){
  float r = length(gl_PointCoord - .5)*2.;
  float a = (1.-smoothstep(1.-vSoft*.95-.05, 1., r))*vA;
  o = vec4(vec3(.93,.96,1.)*a, a);
}`];

  // ============================================================
  // Картинки, которые рисуем сами: хвоя и окружение
  // ============================================================
  function cv2d(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return [c, c.getContext("2d", { willReadFrequently: true })];
  }

  // 1024×512: три разные веточки по 256×512 и две «розетки» 256×256.
  // Каналы: яркость иголки, есть ли иголка, снежные комки, древесина
  function twigTexture(rand) {
    const W = 1024, HH = 512;
    const [, g] = cv2d(W, HH), [, s] = cv2d(W, HH);
    g.lineCap = "round";

    // одна иголка: клинышек с лёгким изгибом
    const needle = (x, y, dx, dy, w, l) => {
      const L = Math.hypot(dx, dy) || 1, px = -dy / L * w, py = dx / L * w;
      const v = Math.round(clamp(l, 0, 1) * 255);
      g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      const bx = (rand() - 0.5) * L * 0.16, by = (rand() - 0.5) * L * 0.16;
      g.beginPath();
      g.moveTo(x - px, y - py);
      g.quadraticCurveTo(x + dx * 0.55 + bx - px * 0.9, y + dy * 0.55 + by - py * 0.9, x + dx, y + dy);
      g.quadraticCurveTo(x + dx * 0.55 + bx + px * 0.9, y + dy * 0.55 + by + py * 0.9, x + px, y + py);
      g.fill();
    };
    // побег: ось от (x, y) в сторону ang длиной len, иголки вокруг неё
    const shoot = (x, y, ang, len, nl, n, w) => {
      const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
      const at = (t) => { const k = Math.sin(t * 2.6) * len * 0.02; return [x + ux * len * t + vx * k, y + uy * len * t + vy * k]; };
      const layer = (cnt, q0, q1, l0, l1, fw) => {
        for (let i = 0; i < cnt; i++) {
          const t = (i + rand()) / cnt, p = at(t);
          const side = i % 2 ? 1 : -1;
          const q = side * mix(q0, q1, rand());
          const taper = 0.72 + 0.28 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62);
          const L = nl * taper * (0.86 + rand() * 0.24);
          const f = fw * (0.8 + 0.5 * rand()) + t * 0.35;
          needle(p[0], p[1], (vx * q + ux * f) * L, (vy * q + uy * f) * L, w * (0.8 + rand() * 0.4), mix(l0, l1, rand()) * (0.82 + 0.3 * t));
        }
      };
      layer(Math.round(n * 0.9), 0.5, 1.0, 0.16, 0.34, 0.42);            // дальние, тёмные
      g.strokeStyle = "rgb(120,70,0)"; g.lineWidth = w * 1.7;             // стебель
      g.beginPath(); let p = at(0); g.moveTo(p[0], p[1]);
      for (let i = 1; i <= 8; i++) { p = at(i / 8 * 0.96); g.lineTo(p[0], p[1]); }
      g.stroke();
      layer(n, 0.55, 1.0, 0.40, 0.72, 0.40);                              // боковые
      layer(Math.round(n * 0.75), 0.05, 0.6, 0.62, 1.0, 0.50);            // ближние, светлые
      const e = at(1);
      for (let i = 0; i < 9; i++) {                                       // кисточка на конце
        const a = ang + (i - 4) * 0.20 + (rand() - 0.5) * 0.1;
        needle(e[0] - ux * 6, e[1] - uy * 6, Math.cos(a) * nl * 0.62, Math.sin(a) * nl * 0.62, w, 0.72 + rand() * 0.28);
      }
    };
    const up = -Math.PI / 2;
    const cell = (i, fn) => { g.save(); g.beginPath(); g.rect(i * 256 + 3, 0, 250, HH); g.clip(); fn(i * 256 + 128); g.restore(); };
    cell(0, (cx) => shoot(cx, 506, up, 430, 120, 62, 4.6));
    cell(1, (cx) => {
      shoot(cx, 506, up, 410, 94, 54, 4.4);
      shoot(cx, 400, up - 0.60, 150, 60, 24, 4.0);
      shoot(cx, 372, up + 0.60, 146, 60, 24, 4.0);
      shoot(cx, 262, up - 0.55, 112, 50, 18, 3.8);
      shoot(cx, 236, up + 0.55, 106, 50, 18, 3.8);
    });
    cell(2, (cx) => {
      shoot(cx, 506, up + 0.03, 420, 106, 58, 4.5);
      shoot(cx, 340, up + 0.50, 150, 62, 24, 4.0);
      shoot(cx, 300, up - 0.52, 146, 60, 24, 4.0);
    });
    // розетка: вид на веточку с торца
    for (let k = 0; k < 2; k++) {
      const cx = 768 + 128, cy = 128 + k * 256;
      g.save(); g.beginPath(); g.rect(771, k * 256 + 3, 250, 250); g.clip();
      [[64, 0.98, 0.18, 0.36], [58, 0.90, 0.40, 0.68], [40, 0.66, 0.62, 0.95], [20, 0.38, 0.8, 1]].forEach((r) => {
        for (let i = 0; i < r[0]; i++) {
          const a = (i + rand()) / r[0] * TAU, L = 118 * r[1] * (0.8 + rand() * 0.25), q = 8 + rand() * 14;
          needle(cx + Math.cos(a) * q, cy + Math.sin(a) * q, Math.cos(a) * (L - q), Math.sin(a) * (L - q), 5.0, mix(r[2], r[3], rand()));
        }
      });
      g.restore();
    }

    // снежные комки вдоль веточек
    const blob = (x, y, r, a) => {
      const gr = s.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255," + a + ")");
      gr.addColorStop(0.5, "rgba(255,255,255," + a * 0.72 + ")");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      s.fillStyle = gr;
      s.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let i = 0; i < 3; i++) {
      s.save(); s.beginPath(); s.rect(i * 256 + 4, 0, 248, HH); s.clip();
      for (let k = 0; k < 46; k++) {
        const t = k / 46, y = 500 - t * 440;
        blob(i * 256 + 128 + (rand() - 0.5) * 120 * (1 - t * 0.45), y, 26 + rand() * 40, 0.35 + rand() * 0.45);
      }
      s.restore();
    }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 22; i++) {
      const a = rand() * TAU, q = rand() * 62;
      blob(896 + Math.cos(a) * q, 128 + k * 256 + Math.sin(a) * q, 22 + rand() * 34, 0.35 + rand() * 0.4);
    }

    const a = g.getImageData(0, 0, W, HH).data, b = s.getImageData(0, 0, W, HH).data;
    const out = new Uint8Array(W * HH * 4);
    for (let i = 0; i < out.length; i += 4) {
      const al = a[i + 3];
      const wood = al ? clamp((a[i] - a[i + 2]) * 2.2, 0, 255) : 0;
      out[i] = al ? a[i] : 118;
      out[i + 1] = al;
      out[i + 2] = b[i + 3];
      out[i + 3] = wood;
    }
    return { w: W, h: HH, data: out };
  }

  // Окружение для отражений: небо, снег внизу, мягкие окна света и размытые огни
  function envCanvas(rand) {
    const [c, g] = cv2d(512, 256);
    let gr = g.createLinearGradient(0, 0, 0, 256);
    [[0, "#0b1436"], [0.30, "#22357e"], [0.44, "#5d58b8"], [0.50, "#b58ac0"], [0.54, "#a9b4de"], [0.70, "#5a69a6"], [1, "#222c5c"]].forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.globalCompositeOperation = "lighter";
    const spot = (x, y, r, col, a) => {
      for (const ox of [-512, 0, 512]) {
        const q = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
        q.addColorStop(0, col); q.addColorStop(0.55, col); q.addColorStop(1, "rgba(0,0,0,0)");
        g.globalAlpha = a; g.fillStyle = q; g.fillRect(x + ox - r, y - r, r * 2, r * 2);
      }
    };
    const cols = ["#ffb347", "#ff4d5e", "#ffd76a", "#4db8ff", "#5dff9b", "#ff6bd6", "#ffffff"];
    for (let i = 0; i < 90; i++) spot(rand() * 512, 78 + rand() * 96, 3 + rand() * 7, cols[Math.floor(rand() * cols.length)], 0.35 + rand() * 0.6);
    // крупные мягкие блики, как от люстры; направление на зрителя (+z) — это x = 384
    const oval = (x, y, rx, ry, a) => {
      for (const ox of [-512, 0, 512]) {
        g.save(); g.translate(x + ox, y); g.scale(1, ry / rx);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        q.addColorStop(0, "#fffaf0"); q.addColorStop(0.62, "#fff3dc"); q.addColorStop(1, "rgba(255,240,215,0)");
        g.globalAlpha = a; g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
      }
    };
    oval(338, 66, 30, 24, 1); oval(452, 92, 12, 26, 0.5);
    return c;
  }

  // ============================================================
  // Модели: каждая вершина — место, нормаль, развёртка (8 чисел)
  // ============================================================
  function sphere(seg, rings) {
    const v = [], ix = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, b = j / rings * Math.PI;
      const x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b);
      v.push(x, y, z, x, y, z, i / seg, j / rings);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return { v, ix };
  }
  // тело вращения по контуру [[радиус, высота], …] сверху вниз
  function lathe(pts, seg) {
    const v = [], ix = [], n = pts.length;
    for (let j = 0; j < n; j++) {
      const p = pts[Math.max(0, j - 1)], q = pts[Math.min(n - 1, j + 1)];
      let nr = -(q[1] - p[1]), ny = q[0] - p[0];
      const L = Math.hypot(nr, ny) || 1; nr /= L; ny /= L;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a);
        v.push(c * pts[j][0], pts[j][1], s * pts[j][0], c * nr, ny, s * nr, i / seg, j / (n - 1));
      }
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return { v, ix };
  }
  function torus(R, r, seg, sides, cy) {
    const v = [], ix = [];
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= sides; j++) {
      const a = i / seg * TAU, b = j / sides * TAU;
      const nx = Math.cos(a) * Math.cos(b), ny = Math.sin(a) * Math.cos(b), nz = Math.sin(b);
      v.push(Math.cos(a) * R + nx * r, cy + Math.sin(a) * R + ny * r, nz * r, nx, ny, nz, i / seg, j / sides);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return { v, ix };
  }
  function merge() {
    const v = [], ix = [];
    for (const m of arguments) { const o = v.length / 8; for (const x of m.v) v.push(x); for (const i of m.ix) ix.push(i + o); }
    return { v, ix };
  }
  // кубик: основание на нуле, высота 1
  function box() {
    const v = [], ix = [];
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((n) => {
      const u = n[1] ? [1, 0, 0] : [0, 1, 0];
      const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const o = v.length / 8;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => {
        const p = [0, 1, 2].map((k) => (n[k] + u[k] * c[0] + w[k] * c[1]) / 2);
        v.push(p[0], p[1] + 0.5, p[2], n[0], n[1], n[2], (c[0] + 1) / 2, (c[1] + 1) / 2);
      });
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return { v, ix };
  }
  // бант: две петли, узел и два хвостика
  function bow() {
    const parts = [];
    const ribbon = (pts, wd) => { // лента вдоль кривой, ширина — по z
      const v = [], ix = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)];
        let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
        const w = wd(i / (n - 1));
        for (const s of [1, -1]) for (const z of [-1, 1]) v.push(pts[i][0] + nx * 0.012 * s, pts[i][1] + ny * 0.012 * s, z * w + (pts[i][2] || 0), nx * s, ny * s, 0, z, i / n);
      }
      for (let i = 0; i < n - 1; i++) { const a = i * 4, b = a + 4; ix.push(a, a + 1, b, b, a + 1, b + 1, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3); }
      return { v, ix };
    };
    for (const s of [1, -1]) {
      const p = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI * 2, r = Math.sin(t / 2); p.push([s * (0.02 + 0.46 * r * r * (0.9 + 0.1 * Math.cos(t))), 0.05 + 0.24 * Math.sin(t) * r * 0.9 + 0.26 * r * r]); }
      parts.push(ribbon(p, (t) => 0.10 + 0.05 * Math.sin(t * Math.PI)));
      const q = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; q.push([s * (0.04 + 0.40 * t), 0.06 + 0.10 * Math.sin(t * 3) - 0.06 * t, 0.10 * t]); }
      parts.push(ribbon(q, (t) => 0.06 + 0.05 * t));
    }
    const k = sphere(10, 8); for (let i = 0; i < k.v.length; i += 8) { k.v[i] *= 0.09; k.v[i + 1] = k.v[i + 1] * 0.08 + 0.09; k.v[i + 2] *= 0.11; }
    parts.push(k);
    return merge.apply(null, parts);
  }
  // пятиконечная звезда с гранями
  function star() {
    const v = [], ix = [], P = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1; P.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
    for (const s of [1, -1]) for (let i = 0; i < 10; i++) {
      const a = [0, 0, 0.46 * s], b = P[i], c = P[(i + 1) % 10];
      const u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const L = Math.hypot(n[0], n[1], n[2]) * (n[2] * s < 0 ? -1 : 1); n = n.map((x) => x / L);
      const o = v.length / 8;
      for (const p of [a, b, c]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0);
      ix.push(o, o + 1, o + 2);
    }
    return { v, ix };
  }

  // ============================================================
  // Как растёт ёлка
  // ============================================================

  // Ряды шаров друзей: сверху меньше, снизу больше
  function friendSpots(n) {
    const rows = n <= 3 ? [n] : n <= 7 ? [3, n - 3] : n <= 12 ? [3, 4, n - 7] : n <= 15 ? [4, 5, n - 9] : [3, 4, 5, n - 12];
    const R = rows.length > 3 || rows[rows.length - 1] > 6 ? 0.19 : 0.228, out = [];
    rows.forEach((m, k) => {
      const f = rows.length > 1 ? k / (rows.length - 1) : 0.5;
      const y = mix(2.33, 0.93, f), sp = mix(62, 72, f);
      for (let i = 0; i < m; i++) {
        // равные промежутки на экране, а не по кругу: крайние шары не прячутся за соседями
        const a = m > 1 ? Math.asin(mix(-1, 1, i / (m - 1)) * Math.sin(sp * Math.PI / 180)) : 0;
        const yy = y + (i % 2 ? -0.085 : 0.03), r = prof(yy) + 0.125;
        out.push({ x: Math.sin(a) * r, y: yy, z: Math.cos(a) * r, r: R });
      }
    });
    return out;
  }

  // Спираль вокруг ёлки с провисанием; точки через равные промежутки
  function helix(turns, phase, sag, swags, off, step, y1, y2) {
    const raw = [];
    for (let i = 0; i <= 3000; i++) {
      const t = i / 3000, yy = mix(y1, y2, 1 - Math.pow(1 - t, 1.25)), a = phase + t * turns * TAU;
      const y = yy - sag * prof(yy) * (0.5 - 0.5 * Math.cos(a * swags)), r = prof(yy) + off;
      raw.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    const out = [raw[0]]; let acc = 0;
    for (let i = 1; i < raw.length; i++) {
      const p = raw[i], q = raw[i - 1];
      acc += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (acc >= step) { out.push(p); acc -= step; }
    }
    return out;
  }

  // Ветки ярусами → на каждой веточки. Запись: место, направление×длина, полуширина, рисунок, оттенок, снег, тень
  function growTwigs(rand, balls, density) {
    const out = [];
    const near = (x, y, z) => balls.some((b) => { const dx = x - b.x, dy = y - b.y, dz = z - b.z; return dx * dx + dy * dy + dz * dz < b.r * b.r * 1.30; });
    // снег лежит островками: одни ветки укрыты целиком, другие чистые
    const patch = (x, y, z) => 0.5 + 0.30 * Math.sin(x * 5.1 + y * 4.3 + 1) + 0.30 * Math.sin(z * 4.6 - y * 6.7 + x * 2.1);
    const add = (p, d, len, hw, s, dark, top) => {
      if (rand() > density && s < 0.93) return;
      const L = Math.hypot(d[0], d[1], d[2]); const k = len / L;
      const e = [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
      if (near(e[0], e[1], e[2]) || near((p[0] + e[0]) / 2, (p[1] + e[1]) / 2, (p[2] + e[2]) / 2)) return;
      const v = rand();
      out.push([p[0], p[1], p[2], d[0] * k, d[1] * k, d[2] * k, hw, v < 0.42 ? 0 : v < 0.72 ? 1 : 2, rand(),
        top > 0 && rand() < 0.88 ? sstep(0.22, 0.75, s) * top * (0.70 + 0.34 * rand()) : 0, clamp(mix(0.03, 1.08, Math.pow(s, 1.9)) * dark, 0.02, 1.1)]);
    };
    const branch = (y, phi, len, f, dark) => {
      const co = Math.sin(phi), si = Math.cos(phi);            // угол считаем от зрителя (+z)
      const k = Math.pow(f, 1.15);
      const a = mix(0.10, 0.80, k), b = mix(-0.46, -0.16, k), c = mix(0.17, 0.10, k);
      const yb = y - len * (a + b + c);
      const at = (s) => { const r = 0.03 + (len - 0.03) * s; return [co * r, yb + len * (a * s + b * s * s + c * s * s * s * s), si * r]; };
      const B = [si, 0, -co], tip = at(0.9);
      const sn = patch(tip[0], tip[1], tip[2]) + rand() * 0.45 > 0.66 ? 0.75 + 0.35 * rand() : 0;
      const step = 0.078 / len, bl = 0.62 + 0.38 * Math.min(1, len / 0.8);
      let n = 0;
      for (let s = Math.max(0.24, 0.16 / len); s < 0.985; s += step * (0.85 + rand() * 0.3), n++) {
        const p = at(s), q = at(s + 0.02);
        let T = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const TL = Math.hypot(T[0], T[1], T[2]); T = T.map((x) => x / TL);
        const U = [T[1] * B[2] - T[2] * B[1], T[2] * B[0] - T[0] * B[2], T[0] * B[1] - T[1] * B[0]];
        const us = U[1] < 0 ? -1 : 1;
        for (const side of [1, -1]) {
          const an = mix(1.12, 0.55, s) + (rand() - 0.5) * 0.25, up = (rand() - 0.42) * 0.50 * us;
          const d = [0, 1, 2].map((i) => T[i] * Math.cos(an) + B[i] * side * Math.sin(an) + U[i] * up);
          add(p, d, mix(0.33, 0.165, s) * bl * (0.8 + rand() * 0.4), 0.058 * (0.86 + rand() * 0.28), s, dark, 0.95 * sn);
        }
        if (n % 2 === 0) { // веточки вверх — объём
          const d = [0, 1, 2].map((i) => T[i] * 0.80 + U[i] * us * (0.45 + rand() * 0.3) + B[i] * (rand() - 0.5) * 0.7);
          add(p, d, mix(0.24, 0.15, s) * bl, 0.054, s, dark, 1.08 * sn);
        }
        if (n % 3 === 1) { // и немного вниз
          const d = [0, 1, 2].map((i) => T[i] * 0.85 - U[i] * us * (0.35 + rand() * 0.3) + B[i] * (rand() - 0.5) * 0.8);
          add(p, d, mix(0.22, 0.14, s) * bl, 0.052, s, dark * 0.50, 0);
        }
      }
      const p = at(0.93), q = at(1);
      add(p, [q[0] - p[0], q[1] - p[1] + 0.012, q[2] - p[2]], 0.20 * bl + 0.03, 0.058, 1, dark, sn);
    };
    const NL = 17;
    for (let l = 0; l < NL; l++) {
      const f = l / (NL - 1), y = Y0 + 0.02 + (H - 0.20 - Y0) * Math.pow(f, 0.95), R = prof(y);
      const n = Math.max(8, Math.round(5 + R * 10.5));
      for (let k = 0; k < n; k++) branch(y + (rand() - 0.5) * 0.03, l * 2.39996 + (k + (rand() - 0.5) * 0.35) / n * TAU, Math.max(0.10, R * (0.88 + rand() * 0.17) - 0.05), f, 1);
      // между ярусами — короткие ветки в глубине, чтобы не было дыр
      if (l < NL - 1) {
        const y2 = y + 0.075, R2 = prof(y2), m = Math.max(6, Math.round(n * 0.62));
        for (let k = 0; k < m; k++) branch(y2, l * 1.3 + (k + rand() * 0.5) / m * TAU, Math.max(0.09, R2 * (0.66 + rand() * 0.16)), f, 0.62);
      }
    }
    // верхушка
    for (let i = 0; i < 46; i++) {
      const y = H - 0.52 + i / 46 * 0.52, a = i * 2.39996, t = i / 46;
      add([0, y, 0], [Math.sin(a) * mix(0.85, 0.35, t), 0.75, Math.cos(a) * mix(0.85, 0.35, t)], mix(0.17, 0.11, t), 0.048, 0.95, 0.95, 0.8);
    }
    add([0, H - 0.05, 0], [0, 1, 0], 0.18, 0.05, 1, 1, 0);
    // под каждый большой шар — своя ветка, на конце которой он висит
    balls.forEach((b) => {
      const phi = Math.atan2(b.x, b.z), len = Math.hypot(b.x, b.z), y = b.y + b.r * 1.42 + 0.015, f = clamp((y - Y0) / (H - Y0), 0, 1);
      branch(y, phi, len + 0.02, f, 1);
      branch(y - 0.03, phi - 0.20, len * 0.86, f, 0.95);
      branch(y - 0.03, phi + 0.20, len * 0.86, f, 0.95);
    });
    return out;
  }

  // ============================================================
  // Сама ёлка
  // ============================================================
  window.Tree3D = function (opt) {
    const canvas = opt.canvas, friends = opt.friends;
    const phone = Math.min(window.innerWidth, window.innerHeight) < 700;
    const attr = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !opt.force };
    let gl = null;
    try { gl = canvas.getContext("webgl2", attr); } catch (e) {}

    // ---------- Расставляем всё по местам (один раз) ----------
    const rand = rng(2027);
    const balls = friendSpots(friends.length);
    // секретный шар сзади — его видно, если покрутить ёлку
    const secret = opt.secret ? { x: 0, y: 1.30, z: -(prof(1.30) + 0.125), r: 0.25 } : null;
    const allBalls = secret ? balls.concat(secret) : balls;
    const free = (x, y, z, r) => allBalls.every((b) => Math.hypot(x - b.x, y - b.y, z - b.z) > b.r + r);

    // огоньки
    const LAMPS = ["#ff2036", "#ffb300", "#19ff6a", "#1f86ff", "#ff2fd0", "#ff6a00", "#12e2ff"].map(lin);
    const lamps = helix(9, 0.4, 0.05, 4, 0.045, phone ? 0.165 : 0.142, Y0 + 0.03, H - 0.16)
      .filter((p) => free(p[0], p[1], p[2], 0.035))
      .map((p, i) => ({ x: p[0], y: p[1], z: p[2], g: i % 4, c: LAMPS[i % LAMPS.length] }));

    // свет огоньков в точке: 4 группы × цвет, упакованы в байты
    function bake(list) { // list: [x, y, z, сила]
      const out = new Uint8Array(list.length * 16), acc = new Float32Array(12);
      list.forEach((p, n) => {
        acc.fill(0);
        for (const l of lamps) {
          const dy = l.y - p[1]; if (dy > 0.62 || dy < -0.62) continue;
          const dx = l.x - p[0], dz = l.z - p[2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 0.30) continue;
          const k = (1.15 / (1 + d2 * 210) - 0.018) * p[3], o = l.g * 3;
          acc[o] += l.c[0] * k; acc[o + 1] += l.c[1] * k; acc[o + 2] += l.c[2] * k;
        }
        for (let g = 0; g < 4; g++) for (let c = 0; c < 3; c++) out[n * 16 + g * 4 + c] = Math.min(255, Math.sqrt(acc[g * 3 + c] / 4) * 255);
      });
      return out;
    }

    // веточки раскладываем по 12 секторам: ближние к зрителю рисуем первыми — видеокарте легче
    const SECT = 12;
    const twigs = gl ? growTwigs(rand, allBalls, phone ? 0.80 : 1) : [];
    const sect = Array.from({ length: SECT }, () => []);
    twigs.forEach((t) => { const a = Math.atan2(t[0] + t[3], t[2] + t[5]); sect[Math.floor((a / TAU + 1) * SECT) % SECT].push(t); });
    sect.forEach((s) => s.sort((a, b) => Math.hypot(b[0] + b[3], b[2] + b[5]) - Math.hypot(a[0] + a[3], a[2] + a[5])));
    const flat = [].concat.apply([], sect);
    const twigF = new Float32Array(flat.length * 11);
    flat.forEach((t, i) => twigF.set([t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10]], i * 11));
    const twigL = bake(flat.map((t) => [t[0] + t[3] * 0.7, t[1] + t[4] * 0.7, t[2] + t[5] * 0.7, 0.35 + 0.65 * Math.min(1, t[10])]));

    // игрушки
    const TOY = { red: "#e3101e", gold: "#ffab1a", silver: "#dfe7fb", blue: "#1d54e0", teal: "#0b9c7a", rose: "#ff7a6b", wine: "#a3123f" };
    const pick = (a) => a[Math.floor(rand() * a.length)];
    const PAL = ["red", "red", "red", "red", "gold", "gold", "gold", "gold", "silver", "silver", "blue", "teal", "rose", "wine"];
    const toys = [], drops = [];
    const want = phone ? 62 : 84;
    for (let i = 0; i < 6000 && toys.length < want; i++) {
      const y = Y0 + 0.06 + (H - 0.42 - Y0) * (1 - Math.sqrt(1 - rand() * 0.985)), a = rand() * TAU;
      const s = mix(0.086, 0.046, (y - Y0) / (H - Y0)) * (0.80 + rand() * 0.42), r = prof(y) + 0.012;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (!free(x, y, z, s + 0.045)) continue;
      if (toys.some((t) => Math.hypot(t.x - x, t.y - y, t.z - z) < (t.s + s) * 1.22 + 0.045)) continue;
      const q = rand();
      toys.push({ x, y, z, s, c: pick(PAL), ty: q < 0.44 ? 0 : q < 0.60 ? 1 : q < 0.78 ? 2 : 3, a: rand() * TAU });
    }
    for (let i = 0; i < 3000 && drops.length < (phone ? 18 : 26); i++) {
      const y = Y0 + 0.10 + (H - 0.55 - Y0) * (1 - Math.sqrt(1 - rand() * 0.98)), a = rand() * TAU, r = prof(y) + 0.03;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (!free(x, y, z, 0.11) || toys.some((t) => Math.hypot(t.x - x, t.y - y, t.z - z) < t.s + 0.11) || drops.some((t) => Math.hypot(t.x - x, t.y - y, t.z - z) < 0.34)) continue;
      drops.push({ x, y, z, s: 0.105 + rand() * 0.05, a: rand() * TAU, ty: drops.length % 3 ? 10 : 0, c: drops.length % 3 ? pick(["#bfe4ff", "#ffffff", "#ffd9a0"]) : pick([TOY.gold, TOY.red]) });
    }

    // подарки (первые пять — спереди, их можно открыть)
    const GIFTS = [
      { a: -56, r: 0.98, s: [0.25, 0.20, 0.25], c: "#d9122b", e: "#ffffff", b: "#ffc42e", p: 0, t: 0.5 },
      { a: -27, r: 0.90, s: [0.31, 0.27, 0.29], c: "#1c49d8", e: "#dfe9ff", b: "#f2f5ff", p: 2, t: -0.3 },
      { a: 3, r: 1.02, s: [0.33, 0.21, 0.27], c: "#0f9d58", e: "#ffffff", b: "#ff2f45", p: 1, t: 0.12 },
      { a: 31, r: 0.91, s: [0.26, 0.30, 0.26], c: "#f3b01c", e: "#d9122b", b: "#d9122b", p: 3, t: 0.4 },
      { a: 58, r: 0.98, s: [0.24, 0.19, 0.24], c: "#a02be0", e: "#ffd9fb", b: "#7dffcf", p: 0, t: -0.5 },
      { a: 118, r: 0.86, s: [0.30, 0.25, 0.30], c: "#e8551c", e: "#ffffff", b: "#ffe08a", p: 1, t: 0.2 },
      { a: 180, r: 0.90, s: [0.34, 0.28, 0.30], c: "#d9122b", e: "#ffd86b", b: "#ffd86b", p: 2, t: 0 },
      { a: -118, r: 0.88, s: [0.27, 0.22, 0.27], c: "#0e9fb8", e: "#ffffff", b: "#ffffff", p: 3, t: -0.2 }
    ].map((g) => {
      const a = g.a * Math.PI / 180;
      return Object.assign(g, { x: Math.sin(a) * g.r, z: Math.cos(a) * g.r, y: mound(Math.sin(a) * g.r, Math.cos(a) * g.r) - 0.015, rot: a + g.t, lid: 0, lv: 0, spin: 0 });
    });
    function mound(x, z) {
      const r = Math.hypot(x, z), a = Math.atan2(x, z);
      return 0.075 * (1 - sstep(0.2, 1.9, r)) + 0.018 * Math.sin(a * 3 + 1) * sstep(0.3, 1, r) + 0.012 * Math.sin(x * 5 + z * 3);
    }

    // ---------- Видеокарта: программы, буферы, картинки ----------
    let P, B, tex, ubo, samples, ready = false, dead = false;
    const FD = new Float32Array(48);

    function program(src, name) {
      const p = gl.createProgram();
      [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => {
        const s = gl.createShader(t); gl.shaderSource(s, src[i]); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      return { p, name, u: {} };
    }
    function finish(o) {
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
        const logs = gl.getAttachedShaders(o.p).map((s) => gl.getShaderInfoLog(s)).join("\n");
        throw new Error("Ёлка: шейдер " + o.name + ": " + gl.getProgramInfoLog(o.p) + "\n" + logs);
      }
      const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i); if (a) o.u[a.name.replace("[0]", "")] = gl.getUniformLocation(o.p, a.name); }
      const b = gl.getUniformBlockIndex(o.p, "F");
      if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(o.p, b, 0);
    }
    const buf = (data, usage, target) => { const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW); return b; };
    // attrs: [номер, сколько чисел, тип, шаг, сдвиг, на экземпляр]
    function vao(list, index) {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      list.forEach((a) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, a.b);
        gl.enableVertexAttribArray(a.i);
        gl.vertexAttribPointer(a.i, a.n, a.u8 ? gl.UNSIGNED_BYTE : gl.FLOAT, !!a.u8, a.st || 0, a.o || 0);
        if (a.inst) gl.vertexAttribDivisor(a.i, 1);
      });
      if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bindVertexArray(null);
      return v;
    }
    const lightAttrs = (b, i, off) => [0, 1, 2, 3].map((k) => ({ b, i: i + k, n: 3, u8: 1, st: 16, o: (off || 0) * 16 + k * 4, inst: 1 }));

    // партия одинаковых предметов
    function batch(mesh, inst, lights, dyn) {
      const m = mesh.gl || (mesh.gl = { v: buf(new Float32Array(mesh.v)), i: buf(new Uint16Array(mesh.ix), null, gl.ELEMENT_ARRAY_BUFFER), n: mesh.ix.length });
      const ib = buf(inst, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW), lb = buf(lights, gl.STATIC_DRAW);
      return {
        v: vao([{ b: m.v, i: 0, n: 3, st: 32 }, { b: m.v, i: 1, n: 3, st: 32, o: 12 }, { b: m.v, i: 2, n: 2, st: 32, o: 24 }]
          .concat([0, 1, 2, 3, 4].map((k) => ({ b: ib, i: 3 + k, n: 4, st: 80, o: k * 16, inst: 1 })), lightAttrs(lb, 8)), m.i),
        n: m.n, c: inst.length / 20, ib, data: inst
      };
    }
    const qy = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];

    let meshes;
    function build() {
      const mr = rng(77);
      meshes = {
        ball: sphere(phone ? 22 : 30, phone ? 14 : 20), big: sphere(52, 34), box: box(), bow: bow(), star: star(),
        cap: merge(lathe([[0.001, 0.30], [0.17, 0.30], [0.25, 0.24], [0.27, 0.06], [0.30, 0.02], [0.27, -0.03]], 14), torus(0.115, 0.024, 14, 7, 0.40)),
        drop: lathe([[0.001, 1.0], [0.10, 0.98], [0.13, 0.90], [0.10, 0.82], [0.30, 0.66], [0.40, 0.48], [0.34, 0.28], [0.16, 0.08], [0.20, 0.0], [0.13, -0.10], [0.07, -0.45], [0.025, -0.85], [0.001, -1.0]], 14),
        trunk: lathe([[0.085, 0.75], [0.095, 0.45], [0.105, 0.2], [0.125, 0.04], [0.17, -0.05]], 16),
        core: lathe(Array.from({ length: 12 }, (_, i) => { const y = mix(H - 0.12, Y0 + 0.10, i / 11); return [i ? prof(y) * 0.44 : 0.001, y]; }).concat([[0.06, Y0 + 0.16]]), 22)
      };
      P = {}; for (const k in SH) P[k] = program(SH[k], k);
      B = {};

      // веточки: полоска + розетка
      const tq = buf(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0, -1, 0, 1, 1, 0, 1, -1, 1, 1, 1, 1, 1]));
      const ti = buf(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 6, 7, 8, 8, 7, 9]), null, gl.ELEMENT_ARRAY_BUFFER);
      const tf = buf(twigF), tl = buf(twigL);
      let off = 0;
      B.twig = sect.map((s) => {
        const o = off * 44, v = vao([{ b: tq, i: 0, n: 3 }, { b: tf, i: 1, n: 3, st: 44, o: o, inst: 1 }, { b: tf, i: 2, n: 4, st: 44, o: o + 12, inst: 1 }, { b: tf, i: 3, n: 4, st: 44, o: o + 28, inst: 1 }].concat(lightAttrs(tl, 4, off)), ti);
        off += s.length;
        return { v, c: s.length };
      });

      // игрушки, колпачки, сосульки
      const solid = (rows) => { const a = new Float32Array(rows.length * 20); rows.forEach((r, i) => a.set(r, i * 20)); return a; };
      const L = (rows, k) => bake(rows.map((r) => [r[0], r[1] - r[7], r[2], k || 1]));
      let rows = toys.map((t) => [t.x, t.y + t.s * 1.35, t.z, 1, t.s, t.s, t.s, t.s * 1.35].concat(qy(t.a), lin(TOY[t.c]), [t.ty], t.c === "silver" || t.c === "gold" ? lin("#d9122b") : [1, 0.95, 0.85], [0]));
      B.toys = batch(meshes.ball, solid(rows), L(rows, 0.9));
      rows = toys.map((t) => [t.x, t.y + t.s * 1.35, t.z, 1, t.s, t.s, t.s, t.s * 0.42].concat(qy(t.a), lin("#ffc247"), [4], [0, 0, 0, 0]));
      B.caps = batch(meshes.cap, solid(rows), L(rows, 0.8));
      rows = drops.map((t) => [t.x, t.y + t.s * 1.1, t.z, 1, t.s * 0.62, t.s, t.s * 0.62, t.s * 1.1].concat(qy(t.a), lin(t.c), [t.ty], [0, 0, 0, 0]));
      B.drops = batch(meshes.drop, solid(rows), L(rows, 1));

      // ствол и тёмная глубина
      rows = [[0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 8, 0, 0, 0, 0]];
      B.trunk = batch(meshes.trunk, solid(rows), L([[0, 0.4, 0.3, 0, 0, 0, 0, 0]], 1));
      rows = [[0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 9, 0, 0, 0, 0]];
      B.core = batch(meshes.core, solid(rows), new Uint8Array(16));

      // колпачки больших шаров, звезда, подарки — двигаются, поэтому обновляем каждый кадр
      B.fcaps = batch(meshes.cap, new Float32Array(allBalls.length * 20), L(allBalls.map((b) => [b.x, b.y + b.r, b.z, 0, 0, 0, 0, 0]), 0.8), true);
      B.star = batch(meshes.star, solid([[0, H + 0.24, 0, 0, 0.235, 0.235, 0.235, 0, 0, 0, 0, 1].concat(lin("#ffc02e"), [7], [0, 0, 0, 0])]), new Uint8Array(16));
      const gr = [], bl = [], gb = [], bb = [];
      GIFTS.forEach((g) => { for (let k = 0; k < 6; k++) { gr.push(new Array(20).fill(0)); gb.push([g.x, 0.25, g.z, 0, 0, 0, 0, 0]); } bl.push(new Array(20).fill(0)); bb.push([g.x, 0.35, g.z, 0, 0, 0, 0, 0]); });
      B.gifts = batch(meshes.box, solid(gr), L(gb, 0.9), true);
      B.bows = batch(meshes.bow, solid(bl), L(bb, 0.9), true);

      // большие стеклянные шары
      const bm = meshes.big, bv = buf(new Float32Array(bm.v)), bi = buf(new Uint16Array(bm.ix), null, gl.ELEMENT_ARRAY_BUFFER);
      const gd = new Float32Array(allBalls.length * 21), gb2 = buf(gd, gl.DYNAMIC_DRAW);
      B.glass = {
        data: gd, ib: gb2, n: bm.ix.length, c: allBalls.length,
        v: vao([{ b: bv, i: 0, n: 3, st: 32 }, { b: gb2, i: 3, n: 4, st: 84, inst: 1 }, { b: gb2, i: 4, n: 3, st: 84, o: 16, inst: 1 }, { b: gb2, i: 5, n: 3, st: 84, o: 28, inst: 1 },
          { b: gb2, i: 6, n: 4, st: 84, o: 40, inst: 1 }, { b: gb2, i: 7, n: 4, st: 84, o: 56, inst: 1 }, { b: gb2, i: 8, n: 3, st: 84, o: 72, inst: 1 }], bi)
      };

      // лампочки и бусы
      const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
      const bd = [];
      lamps.forEach((l) => bd.push(l.x, l.y, l.z, 0.0165, l.c[0], l.c[1], l.c[2], l.g + 1));
      const gold = lin("#ffb52a"), red = lin("#ff2438");
      helix(6.5, 2.2, 0.17, 3.5, 0.05, 0.030, Y0 + 0.16, H - 0.30).forEach((p, i) => {
        if (!free(p[0], p[1], p[2], 0.02)) return;
        const c = i % 9 === 0 ? red : gold;
        bd.push(p[0], p[1], p[2], i % 9 === 0 ? 0.0165 : 0.0115, c[0], c[1], c[2], 0);
      });
      const bb3 = buf(new Float32Array(bd));
      B.bead = { v: vao([{ b: quad, i: 0, n: 2 }, { b: bb3, i: 1, n: 4, st: 32, inst: 1 }, { b: bb3, i: 2, n: 4, st: 32, o: 16, inst: 1 }]), c: bd.length / 8 };

      // сияние
      const gw = [];
      lamps.forEach((l, i) => gw.push(l.x, l.y, l.z, 0.150 + 0.045 * mr(), l.c[0] * 0.9 + 0.03, l.c[1] * 0.9 + 0.03, l.c[2] * 0.9 + 0.03, l.g + 1, mr(), 0.075));
      for (let i = 0; i < 90; i++) {
        const y = mix(Y0, H, 1 - Math.sqrt(mr())), a = mr() * TAU, r = prof(y) + 0.03;
        gw.push(Math.sin(a) * r, y, Math.cos(a) * r, 0.055 + mr() * 0.06, 1, 0.93, 0.78, 5, mr(), 0.10);
      }
      gw.push(0, H + 0.24, 0, 1.05, 1, 0.66, 0.24, 7, 0, -0.13);
      gw.push(0, H + 0.24, 0, 0.55, 0.34, 0.21, 0.07, 7, 0, 0.17); // мягкий отсвет и на самой звезде
      const gwb = buf(new Float32Array(gw));
      const glowVao = (b) => vao([{ b: quad, i: 0, n: 2 }, { b, i: 1, n: 4, st: 40, inst: 1 }, { b, i: 2, n: 4, st: 40, o: 16, inst: 1 }, { b, i: 3, n: 2, st: 40, o: 32, inst: 1 }]);
      B.glow = { v: glowVao(gwb), c: gw.length / 10 };
      const hd = new Float32Array(allBalls.length * 10), hb = buf(hd, gl.DYNAMIC_DRAW); // цветные ореолы за шарами друзей
      B.halo = { v: glowVao(hb), c: allBalls.length, ib: hb, data: hd };

      // мишура: пушистая спираль
      const st = [];
      const path = helix(5.5, 0.9, 0.13, 3, 0.02, phone ? 0.0125 : 0.0085, Y0 + 0.30, H - 0.24);
      path.forEach((p, i) => {
        if (!free(p[0], p[1], p[2], 0.01)) return;
        const q = path[Math.min(path.length - 1, i + 1)], z = path[Math.max(0, i - 1)];
        let T = [q[0] - z[0], q[1] - z[1], q[2] - z[2]]; const l = Math.hypot(T[0], T[1], T[2]) || 1; T = T.map((x) => x / l);
        for (let k = 0; k < 4; k++) {
          let d = [mr() - 0.5, mr() - 0.5, mr() - 0.5]; const m = d[0] * T[0] + d[1] * T[1] + d[2] * T[2];
          d = d.map((x, j) => x - T[j] * m * 0.75); const dl = Math.hypot(d[0], d[1], d[2]) || 1, ln = 0.036 + mr() * 0.034;
          st.push(p[0], p[1], p[2], mr(), d[0] / dl * ln, d[1] / dl * ln - 0.006, d[2] / dl * ln, Math.floor(i / 90) % 2 ? 1 : 0);
        }
      });
      const sb = buf(new Float32Array(st)), sq = buf(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]));
      B.strip = { v: vao([{ b: sq, i: 0, n: 2 }, { b: sb, i: 1, n: 4, st: 32, inst: 1 }, { b: sb, i: 2, n: 4, st: 32, o: 16, inst: 1 }]), c: st.length / 8 };

      // сугроб
      const gv = [], gi = [], RG = 18, SG = 56;
      for (let j = 0; j <= RG; j++) for (let i = 0; i <= SG; i++) { const r = 2.0 * Math.pow(j / RG, 0.9), a = i / SG * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; gv.push(x, mound(x, z), z); }
      for (let j = 0; j < RG; j++) for (let i = 0; i < SG; i++) { const a = j * (SG + 1) + i, b = a + SG + 1; gi.push(a, b, a + 1, b, b + 1, a + 1); }
      const gl4 = []; for (let i = 0; i < gv.length; i += 3) gl4.push([gv[i], gv[i + 1] + 0.16, gv[i + 2], 1.5]);
      const gvb = buf(new Float32Array(gv)), glb = buf(bake(gl4)), gib = buf(new Uint16Array(gi), null, gl.ELEMENT_ARRAY_BUFFER);
      B.ground = { v: vao([{ b: gvb, i: 0, n: 3 }].concat([0, 1, 2, 3].map((k) => ({ b: glb, i: 1 + k, n: 3, u8: 1, st: 16, o: k * 4 }))), gib), n: gi.length };

      // снегопад и осыпь
      const nS = phone ? 170 : 300, sn = new Float32Array(nS * 5);
      for (let i = 0; i < nS; i++) sn.set([mr(), mr(), mr(), mr(), -1], i * 5);
      const snb = buf(sn);
      B.snow = { v: vao([{ b: snb, i: 0, n: 4, st: 20 }, { b: snb, i: 1, n: 1, st: 20, o: 16 }]), c: nS };
      const fd = new Float32Array(MAXF * 5), fb = buf(fd, gl.DYNAMIC_DRAW);
      B.fall = { v: vao([{ b: fb, i: 0, n: 4, st: 20 }, { b: fb, i: 1, n: 1, st: 20, o: 16 }]), ib: fb, data: fd };

      // картинки
      const tw = twigTexture(rng(5));
      const T2 = (fill, wrapS, aniso) => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); fill();
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS || gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const e = aniso && gl.getExtension("EXT_texture_filter_anisotropic");
        if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
        return t;
      };
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      tex = {
        twig: T2(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw.w, tw.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, tw.data), null, 4),
        env: T2(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, envCanvas(rng(11))), gl.REPEAT)
      };
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      tex.art = T2(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas));

      ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, FD.byteLength, gl.DYNAMIC_DRAW);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
      samples = gl.getParameter(gl.SAMPLES);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
    }

    // ---------- Картинки друзей внутри шаров ----------
    const GX = 4, GY = Math.ceil((friends.length + (secret ? 1 : 0)) / 4), TILE = 256;
    const [atlas, ag] = cv2d(GX * TILE, GY * TILE);
    let artDirty = false, artDone = false;
    function putArt(i, img, s) {
      const x = (i % GX) * TILE, y = Math.floor(i / GX) * TILE, m = TILE * (1 - s) / 2;
      ag.clearRect(x, y, TILE, TILE);
      ag.drawImage(img, x + m, y + m, TILE * s, TILE * s);
      artDirty = true; wake();
    }
    function loadArt() {
      const one = (i, src) => new Promise((ok) => {
        const img = new Image();
        img.onload = () => { try { putArt(i, img, 0.98); } catch (e) {} ok(); };
        img.onerror = ok; img.src = src;
      });
      // анимацию внутри картинки «проматываем» вперёд, чтобы взять красивый готовый кадр
      const calm = "<style>*{animation-delay:-7.3s!important;animation-play-state:paused!important}</style></svg>";
      let chain = Promise.resolve();
      friends.forEach((f, i) => {
        chain = chain.then(() => fetch(f.art).then((r) => r.text()).then((t) => {
          t = t.replace(/<svg /, '<svg width="512" height="512" ').replace(/<\/svg>\s*$/, calm);
          const u = URL.createObjectURL(new Blob([t], { type: "image/svg+xml" }));
          return one(i, u).then(() => URL.revokeObjectURL(u));
        }).catch(() => one(i, f.art)));
      });
      if (secret) chain = chain.then(() => one(friends.length, opt.secret));
      chain.then(() => { artDone = true; });
    }

    // ============================================================
    // Жизнь ёлки: поворот, качание, снег, огоньки
    // ============================================================
    const MAXF = 320;
    const S = {
      t: 0, ang: 0, vel: 0, idle: 9, bx: 0, bz: 0, vbx: 0, vbz: 0, shake: 0,
      snow: 1, px: 0, py: 0, cx: 0, cy: 0, zoom: 0, zt: 0, zi: -1, mode: 0, grp: [1, 1, 1, 1], gt: [1, 1, 1, 1],
      brush: [0, 0, 0], bw: 0, push: [0, 0, 0]
    };
    const sw = allBalls.map((b, i) => ({ x: 0, z: 0, vx: 0, vz: 0, h: 0, ht: 0, ph: i * 1.7, yaw: 0 }));
    const fall = []; // осыпающийся снег
    const hex = (h) => rgb(h);
    const look = allBalls.map((b, i) => {
      const f = friends[i];
      return f ? { bg: hex(f.colors[0]), ac: hex(f.colors[1]) } : { bg: [0.10, 0.12, 0.30], ac: [1, 0.82, 0.40] };
    });
    const ballLight = bake(allBalls.map((b) => [b.x, b.y, b.z, 1]));

    function dropSnow(n, x, y, z, spread) {
      for (let i = 0; i < n && fall.length < MAXF; i++) {
        let p;
        if (x == null) {
          const t = flat[Math.floor(Math.random() * flat.length)], c = Math.cos(S.ang), s = Math.sin(S.ang);
          const a = t[0] + t[3], b = t[2] + t[5];
          p = [a * c + b * s, t[1] + t[4], b * c - a * s];
        } else p = [x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.3) * spread * 0.6];
        fall.push({ x: p[0], y: p[1], z: p[2], vx: (Math.random() - 0.5) * 0.35, vy: -Math.random() * 0.2, vz: (Math.random() - 0.2) * 0.35, s: 0.006 + Math.random() * 0.015, a: 0.95, l: 0 });
      }
    }

    function update(dt) {
      S.t += dt;
      const t = S.t;
      const pv = S.vel;
      if (!S.drag) {
        S.idle += dt;
        S.vel *= Math.exp(-dt * 1.5);
        S.ang += S.vel * dt;
        // отпустили — плавно возвращается к зрителю и чуть поворачивается туда-сюда
        const k = sstep(2.2, 6, S.idle);
        if (k > 0) {
          const home = Math.round(S.ang / TAU) * TAU + (opt.calm ? 0 : 0.12 * Math.sin(t * 0.32));
          S.ang += (home - S.ang) * (1 - Math.exp(-dt * 0.95 * k));
        }
      }
      const acc = clamp((S.vel - pv) / Math.max(dt, 0.004), -60, 60);

      // верхушка гнётся по инерции
      const wind = opt.calm ? 0 : 0.045 * Math.sin(t * 0.7) + 0.03 * Math.sin(t * 1.9 + 1);
      const om = 90, dm = 5.5, jitter = S.shake * Math.sin(t * 31) * 26;
      S.vbx += ((wind * 0.5 - S.bx) * om - S.vbx * dm - acc * 0.55 + jitter) * dt;
      S.vbz += ((0.02 * Math.cos(t * 0.9) - S.bz) * om - S.vbz * dm + jitter * 0.6) * dt;
      S.bx = clamp(S.bx + S.vbx * dt, -0.55, 0.55); S.bz = clamp(S.bz + S.vbz * dt, -0.4, 0.4);
      S.shake *= Math.exp(-dt * 2.0); if (S.shake < 0.002) S.shake = 0;
      if (Math.abs(acc) > 26 && S.snow > 0.35) { S.snow = Math.max(0.3, S.snow - dt * 0.5); dropSnow(2); }
      S.snow += (1 - S.snow) * (1 - Math.exp(-dt * 0.055));

      // задетое место затухает, как пружинка
      S.bw *= Math.exp(-dt * 3.2); if (S.bw < 0.003) S.bw = 0;
      S.push = S.push.map((v) => v * Math.exp(-dt * 4.2));

      // шары друзей — маятники
      const ca = Math.cos(S.ang), sa = Math.sin(S.ang);
      allBalls.forEach((b, i) => {
        const w = sw[i], X = b.x * ca + b.z * sa, Z = b.z * ca - b.x * sa;
        const dx = X - S.brush[0], dy = b.y - S.brush[1], dz = Z - S.brush[2], br = S.bw * Math.exp(-(dx * dx + dy * dy + dz * dz) * 9);
        const fx = 0.10 * Math.sin(t * 1.05 + w.ph) - acc * Z * 0.10 + S.push[0] * br * 30 + S.shake * Math.sin(t * 17 + w.ph) * 9;
        const fz = 0.08 * Math.cos(t * 0.85 + w.ph * 1.3) + acc * X * 0.06 + S.push[2] * br * 20;
        w.vx += (fx * 1.6 - w.x * 34 - w.vx * 1.5) * dt; w.vz += (fz * 1.6 - w.z * 34 - w.vz * 1.5) * dt;
        w.x = clamp(w.x + w.vx * dt, -0.7, 0.7); w.z = clamp(w.z + w.vz * dt, -0.5, 0.5);
        w.h += (w.ht - w.h) * (1 - Math.exp(-dt * 11));
      });

      // подарки: крышка подпрыгивает и падает обратно
      GIFTS.forEach((g) => { if (g.lid > 0 || g.lv > 0) { g.lv -= 5.2 * dt; g.lid += g.lv * dt; g.spin += dt * g.lv * 0.9; if (g.lid <= 0) { g.lid = 0; if (g.lv < -0.7) { g.lv *= -0.28; g.lid = 0.001; } else { g.lv = 0; g.spin = 0; } } } });

      // огоньки
      const m = S.mode;
      for (let i = 0; i < 4; i++) {
        let v;
        if (opt.calm) v = 0.95;
        else if (m === 0) v = 0.78 + 0.34 * Math.sin(t * 1.25 + i * 1.5708) + 0.10 * Math.sin(t * 3.7 + i * 2.1);            // мягкое мерцание
        else if (m === 1) { const q = ((t * 0.85 + i / 4) % 1 + 1) % 1; v = 0.12 + 1.35 * Math.pow(Math.max(0, Math.cos((q - 0.5) * Math.PI)), 3); } // бегущие
        else if (m === 2) { if (t > (S.nx || 0)) { S.nx = t + 0.22 + Math.random() * 0.2; S.gt = [0, 1, 2, 3].map(() => (Math.random() < 0.5 ? 0.08 : 1.35)); } v = S.gt[i]; } // вспышки
        else v = 1.0;                                                                                                        // горят ровно
        S.grp[i] += (v - S.grp[i]) * (1 - Math.exp(-dt * (m === 2 ? 14 : 9)));
      }

      // осыпь
      for (let i = fall.length - 1; i >= 0; i--) {
        const p = fall[i]; p.l += dt;
        p.vy += (-1.5 - p.vy) * (1 - Math.exp(-dt * 1.6)); p.vx *= Math.exp(-dt * 0.9); p.vz *= Math.exp(-dt * 0.9);
        p.x += (p.vx + Math.sin(t * 3 + i) * 0.06) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.03) { p.y = 0.03; p.vy = 0; p.a -= dt * 1.5; } else if (p.l > 3) p.a -= dt;
        if (p.a <= 0) fall.splice(i, 1);
      }

      // камера чуть следует за курсором, при выборе друга — наезжает на его шар
      S.cx += (S.px - S.cx) * (1 - Math.exp(-dt * 2.6)); S.cy += (S.py - S.cy) * (1 - Math.exp(-dt * 2.6));
      S.zoom += (S.zt - S.zoom) * (1 - Math.exp(-dt * 5.2));
    }

    // ---------- Камера ----------
    const FOV = 0.44, VH = 4.34, VW = 2.98;
    const cam = { vp: new Float32Array(16), eye: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], ppu: 200 };
    let W = 1, HP = 1, cssW = 1, cssH = 1;
    function camera() {
      const asp = cssW / cssH, need = Math.max(VH, VW / asp), D = need / (2 * Math.tan(FOV / 2));
      const base = opt.bottom == null ? -0.30 : opt.bottom;
      let ty = base + need / 2, tx = 0, tz = 0, d = D;
      let ex = S.cx * 0.75, ey = ty + 0.62 + S.cy * 0.42;
      if (S.zi > -1 && S.zoom > 0.001) {
        const b = allBalls[S.zi], c = Math.cos(S.ang), s = Math.sin(S.ang), z = S.zoom;
        const X = b.x * c + b.z * s, Z = b.z * c - b.x * s;
        tx = X * z; ty = mix(ty, b.y, z); tz = Z * z; d = mix(D, b.r * 4.1 / Math.min(1, asp * 1.1), z * z * (3 - 2 * z));
        ex = mix(ex, X, z); ey = mix(ey, b.y + 0.03, z);
        d = Math.max(d, 0.7);
      }
      const e = [ex, ey, tz + d]; cam.eye = e;
      const f = [tx - e[0], ty - e[1], tz - e[2]]; const fl = Math.hypot(f[0], f[1], f[2]); f[0] /= fl; f[1] /= fl; f[2] /= fl;
      const r = [-f[2], 0, f[0]], rl = Math.hypot(r[0], r[2]); r[0] /= rl; r[2] /= rl;
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      cam.r = r; cam.u = u;
      const k = 1 / Math.tan(FOV / 2), n = 0.1, fr = 60, A = (fr + n) / (n - fr), Bz = 2 * fr * n / (n - fr);
      const dt3 = (a) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]);
      const kx = k / asp, m = cam.vp;
      m[0] = r[0] * kx; m[4] = r[1] * kx; m[8] = r[2] * kx; m[12] = dt3(r) * kx;
      m[1] = u[0] * k; m[5] = u[1] * k; m[9] = u[2] * k; m[13] = dt3(u) * k;
      m[2] = -f[0] * A; m[6] = -f[1] * A; m[10] = -f[2] * A; m[14] = -dt3(f) * A + Bz;
      m[3] = f[0]; m[7] = f[1]; m[11] = f[2]; m[15] = dt3(f);
      cam.ppu = HP / 2 * k / 9; // пикселей в единице на расстоянии 9
      cam.k = cssH / 2 * k;
    }
    // точка мира → пиксели страницы внутри холста, глубина
    function project(x, y, z) {
      const m = cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * cssW / 2 + cssW / 2, cssH / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * cssH / 2, w];
    }
    const bendX = (y) => S.bx * y * y * 0.10, bendZ = (y) => S.bz * y * y * 0.10;

    const spots = allBalls.map(() => [0, 0, 1, 0]); // где шары на экране: x, y, радиус, глубина — для подписей
    // большие шары: маятник + картинка всегда лицом к зрителю
    function pose() {
      const ca = Math.cos(S.ang), sa = Math.sin(S.ang), t = S.t;
      const G = B ? B.glass.data : null, C = B && B.fcaps.data, HL = B && B.halo.data, gold = [1, 0.54, 0.063];
      allBalls.forEach((b, i) => {
        const w = sw[i], r = b.r * (1 + 0.20 * w.h), arm = b.r * 1.42;
        const px = b.x * ca + b.z * sa, pz = b.z * ca - b.x * sa, py = b.y + arm;
        const X = px + bendX(py) + Math.sin(w.x) * arm, Z = pz + bendZ(py) + Math.sin(w.z) * arm + w.h * 0.10, Y = py - Math.cos(w.x) * Math.cos(w.z) * arm;
        // верх шара смотрит на крючок
        let U = [px + bendX(py) - X, py - Y, pz + bendZ(py) - (Z - w.h * 0.10)]; let l = Math.hypot(U[0], U[1], U[2]); U = U.map((v) => v / l);
        let F = [cam.eye[0] - X, (cam.eye[1] - Y) * 0.5, cam.eye[2] - Z];
        const a = 0.22 * Math.sin(t * 0.5 + w.ph) + w.vx * 0.10; F = [F[0] * Math.cos(a) + F[2] * Math.sin(a), F[1], F[2] * Math.cos(a) - F[0] * Math.sin(a)];
        let R = [U[1] * F[2] - U[2] * F[1], U[2] * F[0] - U[0] * F[2], U[0] * F[1] - U[1] * F[0]]; l = Math.hypot(R[0], R[1], R[2]); R = R.map((v) => v / l);
        const s = project(X, Y, Z), sp = spots[i];
        sp[0] = s[0]; sp[1] = s[1]; sp[2] = r * cam.k / s[2]; sp[3] = Z;
        if (!G) return;
        const k = look[i], o = i * 21, LB = i * 16;
        const li = [0, 1, 2].map((c) => { let s = 0; for (let g = 0; g < 4; g++) { const v = ballLight[LB + g * 4 + c] / 255; s += v * v * 4 * S.grp[g]; } return s; });
        G.set([X, Y, Z, r, R[0], R[1], R[2], U[0], U[1], U[2], k.bg[0], k.bg[1], k.bg[2], i, k.ac[0], k.ac[1], k.ac[2], w.h, li[0], li[1], li[2]], o);
        // колпачок: поворачиваем вместе с шаром
        const q = quat(U);
        C.set([0, 0, 0, 0, r, r, r, 0, q[0], q[1], q[2], q[3], gold[0], gold[1], gold[2], 4, 0, 0, 0, 0], i * 20);
        const c0 = [X + U[0] * r * 0.955 - bendX(Y), Y + U[1] * r * 0.955, Z + U[2] * r * 0.955 - bendZ(Y)];
        C[i * 20] = c0[0] * ca - c0[2] * sa; C[i * 20 + 1] = c0[1]; C[i * 20 + 2] = c0[2] * ca + c0[0] * sa;
        HL.set([X, Y, Z, r * (1.75 + w.h * 0.5), k.ac[0] * 0.42, k.ac[1] * 0.42, k.ac[2] * 0.42, 6, 0, -b.r * 0.9], i * 10);
      });
    }

    // ---------- Рисуем кадр ----------
    function draw() {
      camera();
      const ca = Math.cos(S.ang), sa = Math.sin(S.ang), t = S.t;
      FD.set(cam.vp, 0);
      FD.set([cam.eye[0], cam.eye[1], cam.eye[2], t, ca, sa, 0.018 + S.shake * 0.05, 0.030 + S.shake * 0.2, S.bx, S.bz, S.snow, cam.ppu * 9 / 9], 16);
      FD.set(S.grp, 28);
      FD.set([S.brush[0], S.brush[1], S.brush[2], S.bw, S.push[0], S.push[1], S.push[2], S.shake, cam.r[0], cam.r[1], cam.r[2], 0, cam.u[0], cam.u[1], cam.u[2], 0], 32);
      gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FD);

      if (artDirty) {
        artDirty = false;
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.bindTexture(gl.TEXTURE_2D, tex.art);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
      }

      pose();
      upload(B.glass); upload(B.fcaps); upload(B.halo);

      // подарки: коробка, лента крест-накрест, крышка со своей лентой, бант
      const D = B.gifts.data, BW = B.bows.data;
      GIFTS.forEach((g, i) => {
        const q = qy(g.rot), c = lin(g.c), e = lin(g.e), b = lin(g.b), s = g.s, bh = s[1] * 0.80, lh = s[1] * 0.22;
        const put = (k, dy, sx, sy, sz, col, ty, pt, qq) => D.set([g.x, g.y + dy, g.z, 0, sx, sy, sz, 0].concat(qq || q, col, [ty], e, [pt]), (i * 6 + k) * 20);
        const tl = Math.sin(g.spin * 2.2) * Math.min(1, g.lid * 3) * 0.6, ql = mulq(q, [Math.sin(tl / 2), 0, 0, Math.cos(tl / 2)]);
        const ly = bh + g.lid;
        put(0, 0, s[0], bh, s[2], c, 5, g.p); put(1, 0, s[0] * 0.17, bh * 1.002, s[2] * 1.03, b, 6, 0); put(2, 0, s[0] * 1.03, bh * 1.002, s[2] * 0.17, b, 6, 0);
        put(3, ly, s[0] * 1.09, lh, s[2] * 1.09, c, 5, g.p, ql); put(4, ly, s[0] * 0.17, lh * 1.04, s[2] * 1.125, b, 6, 0, ql); put(5, ly, s[0] * 1.125, lh * 1.04, s[2] * 0.17, b, 6, 0, ql);
        const bs = Math.min(s[0], s[2]) * 0.98;
        BW.set([g.x, g.y + ly + lh * 0.98, g.z, 0, bs, bs, bs, 0].concat(mulq(ql, qy(0.7)), b, [6, 0, 0, 0, 0]), i * 20);
      });
      upload(B.gifts); upload(B.bows);

      gl.viewport(0, 0, W, HP);
      gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      const use = (n) => { const p = P[n]; gl.useProgram(p.p); return p.u; };
      const bind = (u, unit, tx) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tx); if (u) gl.uniform1i(u, unit); };
      const msaa = samples > 1 ? 1 : 0;

      // 1. стеклянные шары и твёрдые предметы — они закрывают много хвои
      let u = use("glass"); bind(u.uEnv, 0, tex.env); bind(u.uArt, 1, tex.art); gl.uniform2f(u.uGrid, GX, GY);
      gl.bindVertexArray(B.glass.v); gl.drawElementsInstanced(gl.TRIANGLES, B.glass.n, gl.UNSIGNED_SHORT, 0, B.glass.c);
      u = use("solid"); bind(u.uEnv, 0, tex.env);
      for (const k of ["fcaps", "toys", "caps", "drops", "star", "gifts", "bows", "trunk", "core"]) { const b = B[k]; gl.bindVertexArray(b.v); gl.drawElementsInstanced(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0, b.c); }

      // 2. хвоя: сначала ближние сектора
      if (msaa) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      u = use("bead"); bind(u.uEnv, 0, tex.env); gl.uniform2f(u.uCut, 0, msaa);
      gl.bindVertexArray(B.bead.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.bead.c);
      u = use("twig"); bind(u.uTwig, 0, tex.twig); gl.uniform2f(u.uCut, 0, msaa);
      const front = -S.ang / TAU * SECT; // какой сектор смотрит на зрителя
      const c0 = Math.floor(((front % SECT) + SECT) % SECT);
      for (let i = 0; i < SECT; i++) {
        const k = i % 2 ? c0 + (i + 1) / 2 : c0 - i / 2, b = B.twig[((k % SECT) + SECT) % SECT];
        gl.bindVertexArray(b.v); gl.drawElementsInstanced(gl.TRIANGLES, 18, gl.UNSIGNED_SHORT, 0, b.c);
      }
      if (msaa) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

      // 3. мишура
      use("strip"); gl.bindVertexArray(B.strip.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.strip.c);

      // 4. полупрозрачное: сугроб, сияние, снег
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      u = use("ground");
      const gs = new Float32Array(32); GIFTS.forEach((g, i) => gs.set([g.x, 0, g.z, Math.max(g.s[0], g.s[2])], i * 4));
      gl.uniform4fv(u.uGifts, gs);
      gl.bindVertexArray(B.ground.v); gl.drawElements(gl.TRIANGLES, B.ground.n, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(false);
      use("glow");
      gl.bindVertexArray(B.halo.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.halo.c);
      gl.bindVertexArray(B.glow.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.glow.c);
      use("snow");
      if (!opt.calm) { gl.bindVertexArray(B.snow.v); gl.drawArrays(gl.POINTS, 0, B.snow.c); }
      if (fall.length) {
        const f = B.fall.data; fall.forEach((p, i) => f.set([p.x, p.y, p.z, p.s, clamp(p.a, 0, 1)], i * 5));
        gl.bindBuffer(gl.ARRAY_BUFFER, B.fall.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f, 0, fall.length * 5);
        gl.bindVertexArray(B.fall.v); gl.drawArrays(gl.POINTS, 0, fall.length);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
    }
    function upload(b) { gl.bindBuffer(gl.ARRAY_BUFFER, b.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data); }
    // поворот, который ставит ось Y вдоль u (с учётом поворота ёлки — его добавит шейдер)
    function quat(u) {
      const c = Math.cos(S.ang), s = Math.sin(S.ang), x = u[0] * c - u[2] * s, z = u[2] * c + u[0] * s, w = 1 + u[1], l = Math.hypot(z, x, w) || 1;
      return [z / l, 0, -x / l, w / l];
    }
    function mulq(a, b) {
      return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    }

    // ---------- Размер холста и автоподстройка качества ----------
    let q = 1; // множитель чёткости: на слабых устройствах сам снижается
    function resize() {
      cssW = Math.max(1, canvas.clientWidth); cssH = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.75);
      const lim = Math.sqrt((phone ? 1.5e6 : 2.6e6) / (cssW * cssH)); // не больше стольких пикселей
      const k = Math.min(dpr, lim) * q;
      const w = Math.round(cssW * k), h = Math.round(cssH * k);
      if (w !== W || h !== HP) { W = canvas.width = w; HP = canvas.height = h; }
    }
    let acc = 0, cnt = 0, calmF = 0;
    function govern(ms) {
      if (ms > 100) return;
      acc += ms; cnt++;
      if (cnt < 40) return;
      const avg = acc / cnt; acc = 0; cnt = 0;
      if (calmF++ < 1) return;                    // первые кадры не считаем: всё только загружается
      if (avg > 21.5 && q > 0.5) { q = Math.max(0.5, q * 0.84); resize(); calmF = 0; }
    }

    // ---------- Главный цикл: работает, только когда ёлку видно ----------
    let raf = 0, last = 0, seen = true, onScreen = true;
    function frame(now) {
      raf = 0;
      if (dead || !ready || !onScreen || document.hidden) { last = 0; return; }
      const ms = last ? now - last : 16.7; last = now;
      // после паузы не «прыгаем»; быстрые движения считаем мелкими шагами
      let dt = Math.min(0.05, ms / 1000); const n = Math.ceil(dt / 0.017);
      for (let i = 0; i < n; i++) update(dt / n);
      draw();
      if (opt.onFrame) opt.onFrame(spots, api);
      govern(ms);
      if (seen && (artDone || S.t > 3)) { seen = false; if (opt.onReady) opt.onReady(); }
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && ready && !dead) raf = requestAnimationFrame(frame); }
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { onScreen = e[e.length - 1].isIntersecting; if (onScreen) wake(); }, { rootMargin: "80px" }).observe(canvas);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    const onSize = () => { if (dead) still(); else { resize(); wake(); } };
    if ("ResizeObserver" in window) new ResizeObserver(onSize).observe(canvas); else window.addEventListener("resize", onSize);

    // видеокарта «отвалилась» (бывает на телефонах): показываем картинку, потом собираем ёлку заново
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; seen = true; if (opt.onLost) opt.onLost(); });
    canvas.addEventListener("webglcontextrestored", () => { start(); });

    // Программы собираются в фоне, чтобы страница не замирала
    function start() {
      try { build(); } catch (e) { fail(e); return; }
      const ext = gl.getExtension("KHR_parallel_shader_compile"), all = Object.keys(P).map((k) => P[k]);
      const poll = () => {
        if (gl.isContextLost()) return;
        if (ext && !all.every((p) => gl.getProgramParameter(p.p, ext.COMPLETION_STATUS_KHR))) { setTimeout(poll, 30); return; }
        try { all.forEach(finish); } catch (e) { fail(e); return; }
        resize(); ready = true; artDirty = true; wake();
      };
      poll();
    }
    function fail(e) { dead = true; api.live = false; if (window.console) console.error(e); if (opt.onLost) opt.onLost(); still(); }
    // без 3D: только раскладка — где на картинке чей шар
    function still() { resize(); camera(); pose(); if (opt.onFrame) opt.onFrame(spots, api); }

    // ============================================================
    // Управление снаружи
    // ============================================================
    // Где луч из точки экрана касается «поверхности» ёлки
    function hit(cx, cy) {
      const nx = cx / cssW * 2 - 1, ny = 1 - cy / cssH * 2, k = Math.tan(FOV / 2), e = cam.eye, r = cam.r, u = cam.u;
      const f = [cam.vp[3], cam.vp[7], cam.vp[11]], a = k * cssW / cssH;
      let d = [0, 1, 2].map((i) => f[i] + r[i] * nx * a + u[i] * ny * k); const l = Math.hypot(d[0], d[1], d[2]); d = d.map((v) => v / l);
      for (let t = e[2] - 1.6; t < e[2] + 1.4; t += 0.025) {
        const x = e[0] + d[0] * t, y = e[1] + d[1] * t, z = e[2] + d[2] * t;
        if (y > Y0 - 0.1 && y < H + 0.1 && Math.hypot(x, z) < prof(y) + 0.02) return { x, y, z };
      }
      return null;
    }
    const api = {
      live: true, state: S, gifts: GIFTS, balls: allBalls, project,
      // место подарка на экране (для кнопки поверх него)
      giftSpot(i) {
        const g = GIFTS[i], c = Math.cos(S.ang), s = Math.sin(S.ang), X = g.x * c + g.z * s, Z = g.z * c - g.x * s;
        const p = project(X, g.y + g.s[1] * 0.55, Z); return [p[0], p[1], Math.max(g.s[0], g.s[1]) * cam.k / p[2] * 0.72, Z];
      },
      starSpot() { const p = project(bendX(H + 0.24), H + 0.24, bendZ(H + 0.24)); return [p[0], p[1], 0.235 * cam.k / p[2]]; },
      openGift(i) { const g = GIFTS[i]; g.lv = 2.1; g.lid = Math.max(g.lid, 0.001); wake(); },
      hover(i, on) { if (sw[i]) { sw[i].ht = on ? 1 : 0; if (on) sw[i].vx += 0.9 * (Math.random() < 0.5 ? -1 : 1); wake(); } },
      pointer(x, y) { S.px = x; S.py = y; },
      // перетаскивание: dx — на сколько повернули
      dragStart() { S.drag = true; S.idle = 0; S.vel = 0; },
      drag(da, dt) { S.ang += da; S.vel = S.vel * 0.6 + (da / Math.max(dt, 0.008)) * 0.4; S.idle = 0; wake(); },
      dragEnd() { S.drag = false; S.idle = 0; S.vel = clamp(S.vel, -9, 9); },
      spin(v) { S.vel += v; S.idle = 0; wake(); },
      // провели рукой по веткам
      brush(cx, cy, vx, vy, k) {
        const p = hit(cx, cy); if (!p) return false;
        const a = Math.min(1, 1 - Math.exp(-k));
        S.brush = S.bw < 0.05 ? [p.x, p.y, p.z] : S.brush.map((v, i) => mix(v, [p.x, p.y, p.z][i], 0.5));
        S.bw = Math.min(1.2, S.bw + a);
        S.push = [clamp(S.push[0] + vx * 0.5, -1.1, 1.1), clamp(S.push[1] - vy * 0.35, -0.8, 0.8), clamp(S.push[2] - a * 0.12, -0.5, 0.5)];
        return p;
      },
      // есть ли в этой точке экрана ёлка
      at(cx, cy) { return hit(cx, cy); },
      // тронули ветку или попали снежком (vx — откуда прилетел)
      tap(cx, cy, vx) {
        const p = hit(cx, cy); if (!p) return null;
        S.brush = [p.x, p.y, p.z]; S.bw = 1.2; S.push = [vx ? clamp(vx * 0.05, -0.9, 0.9) : (Math.random() - 0.5) * 0.6, -0.55, -0.35];
        dropSnow(vx ? 40 : 26, p.x, p.y, p.z, 0.34); S.snow = Math.max(0.3, S.snow - 0.05); wake();
        return p;
      },
      // шар качнулся от удара
      knock(i, vx) { if (sw[i]) { sw[i].vx += clamp((vx || 1) * 0.25, -3.5, 3.5); wake(); } },
      shake() { S.shake = Math.min(1.4, S.shake + 1); S.snow = Math.max(0.12, S.snow - 0.55); dropSnow(170); wake(); },
      mode(m) { S.mode = m; S.nx = 0; wake(); return m; },
      zoom(i) { S.zi = i; S.zt = 1; if (sw[i]) sw[i].ht = 0; wake(); },
      unzoom() { S.zt = 0; S.zoom = 0; wake(); },
      info() { return { q, W, H: HP, samples, twigs: flat.length, lamps: lamps.length, toys: toys.length, strips: B && B.strip ? B.strip.c : 0, fall: fall.length }; }
    };
    if (!gl) { dead = true; api.live = false; still(); return api; }
    still(); // подписи сразу встают на места, ещё до первого кадра
    loadArt();
    start();
    return api;
  };
})();
