export function mat4Identity(out) { out.fill(0); out[0] = out[5] = out[10] = out[15] = 1; return out; }
export function mat4Multiply(out, a, b) {
  var a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  for (var i = 0; i < 4; i++) {
    var b0=b[i*4],b1=b[i*4+1],b2=b[i*4+2],b3=b[i*4+3];
    out[i*4]=b0*a00+b1*a10+b2*a20+b3*a30; out[i*4+1]=b0*a01+b1*a11+b2*a21+b3*a31;
    out[i*4+2]=b0*a02+b1*a12+b2*a22+b3*a32; out[i*4+3]=b0*a03+b1*a13+b2*a23+b3*a33;
  }
  return out;
}
export function mat4Perspective(out, fovy, aspect, near, far) {
  var f = 1.0 / Math.tan(fovy / 2); out.fill(0); out[0] = f / aspect; out[5] = f; out[11] = -1;
  var nf = 1 / (near - far); out[10] = (far + near) * nf; out[14] = 2 * far * near * nf; return out;
}
export function mat4LookAt(out, ex, ey, ez, cx, cy, cz) {
  var zx=ex-cx, zy=ey-cy, zz=ez-cz, len=Math.hypot(zx,zy,zz)||1; zx/=len; zy/=len; zz/=len;
  var xx=zz, xy=0, xz=-zx; len=Math.hypot(xx,xy,xz)||1; xx/=len; xy/=len; xz/=len;
  var yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
  out[0]=xx; out[4]=xy; out[8]=xz; out[12]=-(xx*ex+xy*ey+xz*ez);
  out[1]=yx; out[5]=yy; out[9]=yz; out[13]=-(yx*ex+yy*ey+yz*ez);
  out[2]=zx; out[6]=zy; out[10]=zz; out[14]=-(zx*ex+zy*ey+zz*ez);
  out[3]=0; out[7]=0; out[11]=0; out[15]=1; return out;
}
function mat4TRS(out, tx, ty, tz, ry, sx, sy, sz, rx) {
  var cy = Math.cos(ry), syA = Math.sin(ry); mat4Identity(out);
  if (rx) {
    var cx = Math.cos(rx), sxA = Math.sin(rx);
    out[0]=cy*sx; out[1]=sxA*syA*sx; out[2]=-cx*syA*sx; out[5]=cx*sy; out[6]=sxA*sy;
    out[8]=syA*sz; out[9]=-sxA*cy*sz; out[10]=cx*cy*sz;
  } else { out[0]=cy*sx; out[2]=-syA*sx; out[5]=sy; out[8]=syA*sz; out[10]=cy*sz; }
  out[12]=tx; out[13]=ty; out[14]=tz; return out;
}
function mat3NormalFromMat4(out, m) {
  var a00=m[0],a01=m[1],a02=m[2],a10=m[4],a11=m[5],a12=m[6],a20=m[8],a21=m[9],a22=m[10];
  var b01=a22*a11-a12*a21, b11=-a22*a10+a12*a20, b21=a21*a10-a11*a20, det=a00*b01+a01*b11+a02*b21;
  if (Math.abs(det)<1e-8){ out[0]=out[4]=out[8]=1; out[1]=out[2]=out[3]=out[5]=out[6]=out[7]=0; return out; }
  det = 1/det;
  out[0]=b01*det; out[1]=(-a22*a01+a02*a21)*det; out[2]=(a12*a01-a02*a11)*det;
  out[3]=b11*det; out[4]=(a22*a00-a02*a20)*det; out[5]=(-a12*a00+a02*a10)*det;
  out[6]=b21*det; out[7]=(-a21*a00+a01*a20)*det; out[8]=(a11*a00-a01*a10)*det; return out;
}
export function hexToRgb(hex) {
  var v = parseInt((hex || "#38bdf8").slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}
export function zoneLocalToWorld(o, lx, lz) {
  var s = Math.sin(o.yaw), c = Math.cos(o.yaw);
  return { x: o.cx + lx * c + lz * s, z: o.cz - lx * s + lz * c };
}
function lerp3(a, b, t) { return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }

function buildBox(w, h, d, col) {
  var hw=w/2, hh=h/2, hd=d/2, r=col[0], g=col[1], b=col[2], data=[];
  var faces=[{n:[0,0,1],p:[[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]]},{n:[0,0,-1],p:[[hw,-hh,-hd],[-hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd]]},{n:[0,1,0],p:[[-hw,hh,hd],[hw,hh,hd],[hw,hh,-hd],[-hw,hh,-hd]]},{n:[0,-1,0],p:[[-hw,-hh,-hd],[hw,-hh,-hd],[hw,-hh,hd],[-hw,-hh,hd]]},{n:[1,0,0],p:[[hw,-hh,hd],[hw,-hh,-hd],[hw,hh,-hd],[hw,hh,hd]]},{n:[-1,0,0],p:[[-hw,-hh,-hd],[-hw,-hh,hd],[-hw,hh,hd],[-hw,hh,-hd]]}];
  for (var f=0; f<6; f++) for (var k=0; k<6; k++) { var v=faces[f].p[[0,1,2,0,2,3][k]]; data.push(v[0],v[1],v[2],faces[f].n[0],faces[f].n[1],faces[f].n[2],r,g,b); }
  return new Float32Array(data);
}

function buildCyl(rt, rb, h, segs, ct, cs) {
  var data=[], hy=h/2, dr=rb-rt, sl=Math.hypot(h,dr)||1, ny=dr/sl, nr=h/sl;
  function p(x,y,z,nx,ny2,nz,c){data.push(x,y,z,nx,ny2,nz,c[0],c[1],c[2]);}
  for (var i=0; i<segs; i++) {
    var a0=(i/segs)*Math.PI*2, a1=((i+1)/segs)*Math.PI*2, c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1);
    if (rt>0.001){p(0,hy,0,0,1,0,ct);p(c1*rt,hy,s1*rt,0,1,0,ct);p(c0*rt,hy,s0*rt,0,1,0,ct);}
    if (rb>0.001){p(0,-hy,0,0,-1,0,cs);p(c0*rb,-hy,s0*rb,0,-1,0,cs);p(c1*rb,-hy,s1*rb,0,-1,0,cs);}
    p(c0*rb,-hy,s0*rb,c0*nr,ny,s0*nr,cs);p(c0*rt,hy,s0*rt,c0*nr,ny,s0*nr,cs);p(c1*rt,hy,s1*rt,c1*nr,ny,s1*nr,cs);
    p(c0*rb,-hy,s0*rb,c0*nr,ny,s0*nr,cs);p(c1*rt,hy,s1*rt,c1*nr,ny,s1*nr,cs);p(c1*rb,-hy,s1*rb,c1*nr,ny,s1*nr,cs);
  }
  return new Float32Array(data);
}

function buildWaterPlane(size, segs) {
  var data = [], half = size / 2, step = size / segs;
  for (var x = 0; x < segs; x++) for (var z = 0; z < segs; z++) {
    var x0 = -half + x * step, x1 = x0 + step, z0 = -half + z * step, z1 = z0 + step;
    var pts = [[x0,z0],[x0,z1],[x1,z1],[x0,z0],[x1,z1],[x1,z0]];
    for (var i = 0; i < 6; i++) data.push(pts[i][0], 0, pts[i][1], 0, 1, 0, 0.10, 0.36, 0.56);
  }
  return new Float32Array(data);
}

export function createRenderer(glCanvas, hudCanvas, ECO, CMB, WLD) {
  var gl = glCanvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
  var hudCtx = hudCanvas.getContext("2d");

  var MAX_P = WLD.maxParticles || 180;
  var particles = [];
  for (var pi = 0; pi < MAX_P; pi++) particles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.6, sz: 0.18, r: 1, g: 1, b: 1 });
  var pCursor = 0;

  function spawnParticles(x, y, z, colHex, count, spd, quality) {
    var budget = quality === "low" ? Math.max(1, Math.floor((count || 6) * 0.35)) : (count || 6);
    var rgb = hexToRgb(colHex);
    for (var i = 0; i < budget; i++) {
      var p = particles[pCursor];
      pCursor = (pCursor + 1) % MAX_P;
      var a = Math.random() * Math.PI * 2, s = (0.4 + Math.random() * 0.8) * (spd || 3.5);
      p.active = true; p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * s; p.vy = 1.5 + Math.random() * 3.0; p.vz = Math.sin(a) * s;
      p.age = 0; p.life = 0.35 + Math.random() * 0.35; p.sz = 0.12 + Math.random() * 0.12;
      p.r = rgb[0]; p.g = rgb[1]; p.b = rgb[2];
    }
  }

  var state = null;
  if (gl) {
    var vsSrc = "#version 300 es\nprecision highp float;layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec3 aColor;uniform mat4 uViewProj;uniform mat4 uModel;uniform mat3 uNormalMat;uniform vec3 uTint;uniform float uWaterMode;uniform float uTime;out vec3 vNormal;out vec3 vWorldPos;out vec3 vColor;void main(){vec3 pos=aPos;vec3 nrm=aNormal;if(uWaterMode>0.5){float w=sin(pos.x*0.18+uTime*1.6)*0.22+cos(pos.z*0.21-uTime*1.3)*0.18;pos.y+=w;nrm=normalize(vec3(-cos(pos.x*0.18+uTime*1.6)*0.04,1.0,sin(pos.z*0.21-uTime*1.3)*0.04));}vec4 wp=uModel*vec4(pos,1.0);vWorldPos=wp.xyz;vNormal=normalize(uNormalMat*nrm);vColor=aColor*uTint;gl_Position=uViewProj*wp;}";
    var fsSrc = "#version 300 es\nprecision highp float;in vec3 vNormal;in vec3 vWorldPos;in vec3 vColor;uniform vec3 uSunDir;uniform vec3 uSunCol;uniform vec3 uAmbLow;uniform vec3 uAmbHigh;uniform vec3 uCamPos;uniform float uIsGround;uniform float uGridOn;uniform float uWaterMode;uniform float uTime;uniform vec3 uSkyColor;out vec4 outColor;void main(){vec3 N=normalize(vNormal);vec3 L=normalize(uSunDir);float diff=max(dot(N,L),0.0);vec3 amb=mix(uAmbLow,uAmbHigh,0.5+0.5*N.y);vec3 base=vColor;if(uWaterMode>0.5){vec3 V=normalize(uCamPos-vWorldPos);vec3 H=normalize(L+V);float spec=pow(max(dot(N,H),0.0),32.0)*0.65;float d0=length(vWorldPos.xz);float foam=smoothstep(0.55,0.0,abs(d0-23.2-sin(uTime*2.0+vWorldPos.x*0.4)*0.35));base=mix(base,vec3(0.86,0.95,1.0),foam*0.75);vec3 lit=base*(amb+diff*uSunCol*0.6)+uSunCol*spec;float fog=clamp((length(uCamPos-vWorldPos)-55.0)/95.0,0.0,0.92);outColor=vec4(mix(lit,uSkyColor,fog),0.92);return;}if(uIsGround>0.5&&N.y>0.75&&uGridOn>0.5){vec2 c=vWorldPos.xz*0.5;vec2 fw=max(fwidth(c),vec2(0.0005));vec2 g=abs(fract(c-0.5)-0.5)/fw;base=mix(base,base*1.12,(1.0-min(min(g.x,g.y),1.0))*0.28);}vec3 lit=base*(amb+diff*uSunCol*0.78);float fog=clamp((length(uCamPos-vWorldPos)-55.0)/90.0,0.0,0.88);outColor=vec4(mix(lit,uSkyColor,fog),1.0);}";

    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);

    function mesh(verts) {
      var vao = gl.createVertexArray(), vbo = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
      gl.bindVertexArray(null); return { vao: vao, count: verts.length / 9 };
    }

    state = {
      prog: prog,
      uViewProj: gl.getUniformLocation(prog, "uViewProj"), uModel: gl.getUniformLocation(prog, "uModel"),
      uNormalMat: gl.getUniformLocation(prog, "uNormalMat"), uTint: gl.getUniformLocation(prog, "uTint"),
      uSunDir: gl.getUniformLocation(prog, "uSunDir"), uSunCol: gl.getUniformLocation(prog, "uSunCol"),
      uAmbLow: gl.getUniformLocation(prog, "uAmbLow"), uAmbHigh: gl.getUniformLocation(prog, "uAmbHigh"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"), uIsGround: gl.getUniformLocation(prog, "uIsGround"),
      uGridOn: gl.getUniformLocation(prog, "uGridOn"), uWaterMode: gl.getUniformLocation(prog, "uWaterMode"),
      uTime: gl.getUniformLocation(prog, "uTime"), uSkyColor: gl.getUniformLocation(prog, "uSkyColor"),
      m: {
        islandTop: mesh(buildCyl(22.0, 21.8, 1.4, 24, [0.34, 0.68, 0.41], [0.27, 0.50, 0.31])),
        islandRock: mesh(buildCyl(21.6, 8.5, 6.2, 16, [0.36, 0.33, 0.38], [0.28, 0.26, 0.32])),
        arenaDisc: mesh(buildCyl(1.0, 0.98, 1.2, 24, [1, 1, 1], [0.30, 0.33, 0.40])),
        plaza: mesh(buildCyl(6.0, 6.1, 0.14, 24, [0.58, 0.63, 0.70], [0.42, 0.47, 0.54])),
        pillar: mesh(buildCyl(1.0, 1.05, 3.2, 10, [0.65, 0.68, 0.72], [0.45, 0.48, 0.53])),
        pylon: mesh(buildCyl(0.25, 0.65, 2.4, 6, [0.7, 0.9, 1.0], [0.3, 0.5, 0.8])),
        crystal: mesh(buildCyl(0.05, 0.6, 1.6, 6, [0.5, 0.9, 1.0], [0.3, 0.7, 0.95])),
        box: mesh(buildBox(1, 1, 1, [1, 1, 1])),
        shadow: mesh(buildCyl(0.58, 0.58, 0.04, 14, [0.06, 0.08, 0.12], [0.06, 0.08, 0.12])),
        ring: mesh(buildCyl(0.76, 0.76, 0.03, 18, [0.35, 0.85, 1.0], [0.35, 0.85, 1.0])),
        water: mesh(buildWaterPlane(240, 28)),
      },
    };
  }

  var mProj = new Float32Array(16), mView = new Float32Array(16), mVP = new Float32Array(16), mMod = new Float32Array(16), mNrm = new Float32Array(9);

  function draw(meshObj, tx, ty, tz, ry, sx, sy, sz, tint, isG, rx) {
    mat4TRS(mMod, tx, ty, tz, ry || 0, sx || 1, sy || 1, sz || 1, rx || 0);
    mat3NormalFromMat4(mNrm, mMod);
    gl.uniformMatrix4fv(state.uModel, false, mMod);
    gl.uniformMatrix3fv(state.uNormalMat, false, mNrm);
    gl.uniform3fv(state.uTint, tint || [1, 1, 1]);
    gl.uniform1f(state.uIsGround, isG ? 1.0 : 0.0);
    gl.bindVertexArray(meshObj.vao);
    gl.drawArrays(gl.TRIANGLES, 0, meshObj.count);
  }

  function project(wx, wy, wz, cssW, cssH) {
    var m = mVP, cx = m[0]*wx+m[4]*wy+m[8]*wz+m[12], cy = m[1]*wx+m[5]*wy+m[9]*wz+m[13], cz = m[2]*wx+m[6]*wy+m[10]*wz+m[14], cw = m[3]*wx+m[7]*wy+m[11]*wz+m[15];
    if (cw <= 0.05) return null;
    var nz = cz / cw; if (nz < -1 || nz > 1) return null;
    return { x: ((cx / cw) * 0.5 + 0.5) * cssW, y: (1 - ((cy / cw) * 0.5 + 0.5)) * cssH, depth: cw };
  }

  function getEnvironment(worldId, dayMode, timeSec) {
    if (worldId === "astral") {
      return {
        sky: [0.04, 0.02, 0.12], sunDir: [0.4, 0.7, 0.5], sunCol: [0.65, 0.55, 0.95],
        ambLow: [0.16, 0.12, 0.28], ambHigh: [0.35, 0.28, 0.62], waterTint: [0.28, 0.18, 0.58],
      };
    }
    var phase = dayMode === "day" ? 0.25 : dayMode === "sunset" ? 0.52 : dayMode === "night" ? 0.85 : ((timeSec / WLD.dayCycleDurationSec) % 1.0);
    var daySky = [0.14, 0.30, 0.52], sunSky = [0.46, 0.24, 0.30], nightSky = [0.04, 0.07, 0.16];
    var sky, sunCol, ambLow, ambHigh;
    if (phase < 0.45) {
      sky = daySky; sunCol = [1.0, 0.96, 0.88]; ambLow = [0.26, 0.31, 0.42]; ambHigh = [0.48, 0.60, 0.76];
    } else if (phase < 0.62) {
      var t = (phase - 0.45) / 0.17;
      sky = lerp3(daySky, sunSky, t); sunCol = lerp3([1.0, 0.96, 0.88], [1.0, 0.58, 0.32], t);
      ambLow = lerp3([0.26, 0.31, 0.42], [0.24, 0.16, 0.26], t); ambHigh = lerp3([0.48, 0.60, 0.76], [0.52, 0.34, 0.38], t);
    } else if (phase < 0.80) {
      var t2 = (phase - 0.62) / 0.18;
      sky = lerp3(sunSky, nightSky, t2); sunCol = lerp3([1.0, 0.58, 0.32], [0.40, 0.50, 0.82], t2);
      ambLow = lerp3([0.24, 0.16, 0.26], [0.14, 0.18, 0.30], t2); ambHigh = lerp3([0.52, 0.34, 0.38], [0.24, 0.30, 0.48], t2);
    } else {
      var t3 = (phase - 0.80) / 0.20;
      sky = lerp3(nightSky, daySky, t3); sunCol = lerp3([0.40, 0.50, 0.82], [1.0, 0.96, 0.88], t3);
      ambLow = lerp3([0.14, 0.18, 0.30], [0.26, 0.31, 0.42], t3); ambHigh = lerp3([0.24, 0.30, 0.48], [0.48, 0.60, 0.76], t3);
    }
    var sa = phase * Math.PI * 2;
    return { sky: sky, sunDir: [Math.cos(sa) * 0.7, 0.55 + Math.abs(Math.sin(sa)) * 0.4, 0.42], sunCol: sunCol, ambLow: ambLow, ambHigh: ambHigh, waterTint: [1, 1, 1] };
  }

  function drawChar(p, isLocal, timeSec, shadowMode, sunDir) {
    var rgb = hexToRgb(p.color), spd = isLocal ? Math.hypot(p.vx, p.vz) : p.speed;
    var swing = spd > 0.25 ? Math.sin(p.walkPhase) * 0.55 : 0, bob = spd > 0.25 ? Math.abs(Math.sin(p.walkPhase)) * 0.08 : Math.sin(timeSec * 2.5) * 0.02;
    if (shadowMode === "blob") draw(state.m.shadow, p.x, 0.03, p.z, 0, 1, 1, 1, [1, 1, 1], false);
    else if (shadowMode === "sharp") draw(state.m.shadow, p.x - sunDir[0] * 0.45, 0.03, p.z - sunDir[2] * 0.45, 0, 1.15, 1, 1.35, [0.7, 0.7, 0.7], false);
    if (isLocal) draw(state.m.ring, p.x, 0.02, p.z, 0, 1, 1, 1, hexToRgb(CMB.classes[p.classId]?.color || "#38bdf8"), false);
    var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    draw(state.m.box, p.x + cy * 0.16, 0.32 + bob * 0.5, p.z - sy * 0.16, p.yaw, 0.24, 0.62, 0.26, [0.22, 0.27, 0.36], false, swing);
    draw(state.m.box, p.x - cy * 0.16, 0.32 + bob * 0.5, p.z + sy * 0.16, p.yaw, 0.24, 0.62, 0.26, [0.22, 0.27, 0.36], false, -swing);
    draw(state.m.box, p.x, 0.94 + bob, p.z, p.yaw, 0.64, 0.72, 0.40, rgb, false);
    draw(state.m.box, p.x, 1.56 + bob, p.z, p.yaw, 0.52, 0.50, 0.50, [0.96, 0.84, 0.74], false);
    draw(state.m.box, p.x + sy * 0.23, 1.58 + bob, p.z + cy * 0.23, p.yaw, 0.38, 0.16, 0.10, [0.12, 0.18, 0.28], false);
  }

  function render(ctxData) {
    var timeSec = ctxData.timeSec, dt = ctxData.dt, cssW = ctxData.cssW, cssH = ctxData.cssH;
    var lp = ctxData.localPlayer, cam = ctxData.cam, prefs = ctxData.prefs;
    var worldId = lp.worldId || "skyhaven";
    var env = getEnvironment(worldId, prefs.dayNight, timeSec);

    for (var pi = 0; pi < MAX_P; pi++) {
      var pt = particles[pi];
      if (!pt.active) continue;
      pt.age += dt;
      if (pt.age >= pt.life) { pt.active = false; continue; }
      pt.vy -= 9.5 * dt;
      pt.x += pt.vx * dt; pt.y = Math.max(0.05, pt.y + pt.vy * dt); pt.z += pt.vz * dt;
    }

    var camX = cam.targetX + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
    var camY = 1.0 + Math.sin(cam.pitch) * cam.dist;
    var camZ = cam.targetZ + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;

    hudCtx.clearRect(0, 0, cssW, cssH);
    if (!state) return project;

    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    gl.clearColor(env.sky[0], env.sky[1], env.sky[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    mat4Perspective(mProj, Math.PI / 4, cssW / Math.max(1, cssH), 0.3, 220.0);
    mat4LookAt(mView, camX, camY, camZ, cam.targetX, 0.9, cam.targetZ);
    mat4Multiply(mVP, mProj, mView);

    gl.useProgram(state.prog);
    gl.uniformMatrix4fv(state.uViewProj, false, mVP);
    gl.uniform3fv(state.uSunDir, env.sunDir);
    gl.uniform3fv(state.uSunCol, env.sunCol);
    gl.uniform3fv(state.uAmbLow, env.ambLow);
    gl.uniform3fv(state.uAmbHigh, env.ambHigh);
    gl.uniform3f(state.uCamPos, camX, camY, camZ);
    gl.uniform3fv(state.uSkyColor, env.sky);
    gl.uniform1f(state.uGridOn, prefs.quality === "low" ? 0.0 : 1.0);
    gl.uniform1f(state.uTime, timeSec);
    gl.uniform1f(state.uWaterMode, 0.0);

    if (worldId === "skyhaven") {
      draw(state.m.islandTop, 0, -0.7, 0, 0, 1, 1, 1, [1, 1, 1], true);
      draw(state.m.islandRock, 0, -4.5, 0, 0, 1, 1, 1, [1, 1, 1], false);
      draw(state.m.plaza, 0, 0.02, 0, 0, 1, 1, 1, [1, 1, 1], false);
      draw(state.m.crystal, 0, 1.8 + Math.sin(timeSec * 2) * 0.14, 0, timeSec * 0.9, 1, 1, 1, [1, 1, 1], false);

      for (var z of ctxData.zonesMap.values()) {
        var org = window.getZoneOrigin(ECO, z.slot), oCol = hexToRgb(z.ownerColor);
        var st = window.computeZoneStats(ECO, z, Math.max(1, ctxData.zonesMap.size));
        draw(state.m.box, org.cx, 0.04, org.cz, org.yaw, 6.8, 0.08, 8.6, [0.22, 0.27, 0.35], false);
        var trim = zoneLocalToWorld(org, 0, 4.22);
        draw(state.m.box, trim.x, 0.06, trim.z, org.yaw, 6.8, 0.12, 0.18, oCol, false);
        var cw = zoneLocalToWorld(org, 0, -0.1);
        draw(state.m.box, cw.x, 0.14, cw.z, org.yaw, 1.35, 0.14, ECO.conveyorLength + 0.4, [0.13, 0.16, 0.22], false);
        var sp = (timeSec * st.conveyorSpeed * 0.9) % 1;
        for (var b = 0; b < 6; b++) { var bw = zoneLocalToWorld(org, 0, -3.3 + ((b + sp) / 6) * ECO.conveyorLength); draw(state.m.box, bw.x, 0.22, bw.z, org.yaw, 1.1, 0.03, 0.16, [0.3, 0.38, 0.48], false); }
        for (var s = 0; s < ECO.droppers.maxSlots; s++) {
          var pc = ECO.droppers.slotLocalPos[s], dw = zoneLocalToWorld(org, pc.lx, pc.lz), tr = z.droppers[s] || 0;
          if (tr <= 0) draw(state.m.box, dw.x, 0.10, dw.z, org.yaw, 0.95, 0.06, 0.95, [0.15, 0.19, 0.26], false);
          else draw(state.m.box, dw.x, 0.1 + (0.8 + tr * 0.22) / 2, dw.z, org.yaw, 0.95, 0.8 + tr * 0.22, 0.95, hexToRgb(ECO.droppers.tiers[tr - 1].color), false);
        }
        for (var ii = 0; ii < z.items.length; ii++) {
          var it = z.items[ii], iw = zoneLocalToWorld(org, 0, -3.2 + Math.min(1, Math.max(0, it[2])) * ECO.conveyorLength);
          draw(state.m.box, iw.x, 0.39, iw.z, org.yaw + timeSec * 1.4, 0.34, 0.34, 0.34, hexToRgb(ECO.droppers.tiers[(it[1] || 1) - 1].color), false);
        }
        var chw = zoneLocalToWorld(org, 0, 3.35);
        draw(state.m.box, chw.x, 0.42, chw.z, org.yaw, 1.5, 0.68, 1.1, [0.58, 0.36, 0.16], false);
        draw(state.m.box, chw.x, 0.80, chw.z, org.yaw, 1.56, 0.14, 1.16, [0.95, 0.76, 0.22], false);
        if (z.wallLvl > 0) {
          var wh = 0.45 + z.wallLvl * 0.24, wc = z.wallLvl >= 4 ? [0.28, 0.68, 0.94] : [0.50, 0.56, 0.66];
          var lW = zoneLocalToWorld(org, -3.25, 0), rW = zoneLocalToWorld(org, 3.25, 0), bW = zoneLocalToWorld(org, 0, -4.15);
          draw(state.m.box, lW.x, wh/2, lW.z, org.yaw, 0.28, wh, 8.3, wc, false);
          draw(state.m.box, rW.x, wh/2, rW.z, org.yaw, 0.28, wh, 8.3, wc, false);
          draw(state.m.box, bW.x, wh/2, bW.z, org.yaw, 6.7, wh, 0.28, wc, false);
        }
        if (z.turretLvl > 0) {
          var tcs = z.turretLvl >= 3 ? [[-2.9, 3.6], [2.9, 3.6]] : [[-2.9, 3.6]];
          for (var tc = 0; tc < tcs.length; tc++) {
            var tw = zoneLocalToWorld(org, tcs[tc][0], tcs[tc][1]);
            draw(state.m.box, tw.x, 0.55, tw.z, org.yaw, 0.62, 1.0, 0.62, [0.35, 0.40, 0.48], false);
            draw(state.m.box, tw.x, 1.20, tw.z, org.yaw + Math.sin(timeSec * 1.4 + tc) * 0.75, 0.46, 0.36, 0.72, [0.92, 0.32, 0.32], false);
          }
        }
      }

      for (var aid in CMB.arenas) {
        var ac = CMB.arenas[aid], aRgb = hexToRgb(ac.color);
        draw(state.m.arenaDisc, ac.cx, -0.6, ac.cz, 0, ac.radius, 1, ac.radius, aRgb, true);
        var pCol = ac.portalHubPos;
        draw(state.m.ring, pCol.x, 0.05, pCol.z, timeSec, 1.3, 1, 1.3, aRgb, false);
        for (var pi2 = 0; pi2 < ac.pillars.length; pi2++) {
          var pl = ac.pillars[pi2];
          draw(state.m.pillar, ac.cx + pl.lx, 1.6, ac.cz + pl.lz, 0, pl.r, 1, pl.r, [1, 1, 1], false);
        }
        var aSt = ctxData.combatArenas[aid];
        for (var pyi = 0; pyi < ac.pylons.length; pyi++) {
          var pyc = ac.pylons[pyi], pyOff = aSt && aSt.pylons && aSt.pylons[pyi] && aSt.pylons[pyi].off;
          draw(state.m.pylon, ac.cx + pyc.lx, 1.2, ac.cz + pyc.lz, timeSec * (pyOff ? 0 : 1.2), 1, 1, 1, pyOff ? [0.25, 0.28, 0.35] : aRgb, false);
        }
      }
    } else {
      var w2a = WLD.astral;
      draw(state.m.arenaDisc, 0, -0.6, 0, 0, w2a.sanctuaryRadius, 1, w2a.sanctuaryRadius, [0.26, 0.20, 0.48], true);
      draw(state.m.crystal, 0, 2.0 + Math.sin(timeSec * 2) * 0.2, 0, timeSec * 1.1, 1.3, 1.3, 1.3, [0.85, 0.45, 1.0], false);
      draw(state.m.arenaDisc, w2a.arenaCenter.x, -0.6, w2a.arenaCenter.z, 0, w2a.arenaRadius, 1, w2a.arenaRadius, [0.36, 0.14, 0.34], true);
      draw(state.m.box, 0, -0.1, -19.2, 0, 3.0, 0.22, 6.2, [0.42, 0.24, 0.65], false);
      for (var ri = 0; ri < 3; ri++) {
        var ra = -0.8 + ri * 0.8, rx = Math.sin(ra) * 8.5, rz = Math.cos(ra) * 8.5;
        var rLvl = lp.w2 ? (lp.w2.runes[ri] || 0) : 0;
        draw(state.m.pylon, rx, 1.2, rz, timeSec * 0.8, 0.9, 0.7 + rLvl * 0.18, 0.9, rLvl > 0 ? hexToRgb(w2a.runes[ri].color) : [0.2, 0.2, 0.3], false);
      }
      for (var au = 0; au < 5; au++) {
        var ax = -28 + au * 14 + Math.sin(timeSec * 0.4 + au) * 4;
        var az = -22 + Math.cos(timeSec * 0.35 + au * 1.3) * 12;
        draw(state.m.box, ax, 22 + Math.sin(timeSec + au) * 1.5, az, 0.3 + au * 0.2, 16, 0.4, 2.2, au % 2 === 0 ? [0.25, 0.95, 0.75] : [0.65, 0.35, 0.95], false);
      }
    }

    for (var arId in ctxData.combatArenas) {
      var isW2Ar = arId === "eclipse";
      if ((worldId === "astral" && !isW2Ar) || (worldId === "skyhaven" && isW2Ar)) continue;
      var ast = ctxData.combatArenas[arId];
      for (var ei = 0; ei < (ast.enemies || []).length; ei++) {
        var en = ast.enemies[ei], sc = en.boss ? (en.giga ? 2.2 : 1.75) : (en.r * 1.45);
        var eCol = en.stun ? [0.4, 0.9, 1.0] : en.giga ? (en.phase === "awakening" ? [1.0, 0.9, 1.0] : en.phase === 2 ? [1.0, 0.22, 0.42] : [0.68, 0.25, 0.95]) : hexToRgb((CMB.mobs[en.kind]?.color) || "#f43f5e");
        if (prefs.shadowMode !== "off") draw(state.m.shadow, en.x, 0.03, en.z, 0, sc, 1, sc, [1, 1, 1], false);
        draw(state.m.box, en.x, sc * 0.58, en.z, en.yaw, sc * 0.85, sc * 1.15, sc * 0.85, eCol, false);
        if (en.kind === "shielder") {
          var sx = en.x + Math.sin(en.yaw) * 0.65, sz = en.z + Math.cos(en.yaw) * 0.65;
          draw(state.m.box, sx, 0.75, sz, en.yaw, 0.95, 1.0, 0.16, [0.75, 0.82, 0.92], false);
        }
        if (en.elem) {
          draw(state.m.crystal, en.x, sc * 1.45, en.z, timeSec * 3, 0.35, 0.35, 0.35, hexToRgb(CMB.classes[en.elem].color), false);
        }
      }
      for (var pri = 0; pri < (ast.projs || []).length; pri++) {
        var pr = ast.projs[pri];
        draw(state.m.box, pr[0], 0.75, pr[1], timeSec * 4, 0.42, 0.42, 0.42, hexToRgb(pr[2]), false);
      }
      for (var ti = 0; ti < (ast.telegraphs || []).length; ti++) {
        var tl = ast.telegraphs[ti], tCol = hexToRgb(tl.col || "#f43f5e");
        if (tl.shape === "circle") {
          draw(state.m.ring, tl.x, 0.05, tl.z, 0, tl.r * 1.32, 1, tl.r * 1.32, tCol, false);
          draw(state.m.ring, tl.x, 0.06, tl.z, 0, tl.r * 1.32 * tl.prog, 1, tl.r * 1.32 * tl.prog, [1, 0.85, 0.85], false);
        } else if (tl.shape === "donut") {
          draw(state.m.ring, tl.x, 0.05, tl.z, 0, tl.r * 1.32, 1, tl.r * 1.32, tCol, false);
          draw(state.m.ring, tl.x, 0.06, tl.z, 0, tl.ir * 1.32, 1, tl.ir * 1.32, [0.2, 0.95, 0.5], false);
        } else if (tl.shape === "line") {
          var mx = tl.x + tl.dx * (tl.len * 0.5), mz = tl.z + tl.dz * (tl.len * 0.5), ry = Math.atan2(tl.dx, tl.dz);
          draw(state.m.box, mx, 0.05, mz, ry, tl.w * 2, 0.04, tl.len, tCol, false);
        } else if (tl.shape === "cone") {
          var cx = tl.x + tl.dx * (tl.r * 0.5), cz = tl.z + tl.dz * (tl.r * 0.5), cry = Math.atan2(tl.dx, tl.dz);
          draw(state.m.box, cx, 0.05, cz, cry, tl.r * Math.sin(tl.ang) * 1.5, 0.04, tl.r, tCol, false);
        }
      }
    }

    var remFx = [];
    for (var fi = 0; fi < ctxData.visualFx.length; fi++) {
      var fx = ctxData.visualFx[fi]; fx.age += dt;
      if (fx.age < 0.35) {
        var fCol = hexToRgb(fx.color || "#38bdf8");
        if (fx.type === "ring") draw(state.m.ring, fx.x, 0.09, fx.z, 0, fx.r * (0.5 + fx.age * 2), 1, fx.r * (0.5 + fx.age * 2), fCol, false);
        else if (fx.type === "cast") {
          var pLerp = fx.age / 0.35;
          draw(state.m.box, fx.x + (fx.tx - fx.x) * pLerp, 0.85, fx.z + (fx.tz - fx.z) * pLerp, timeSec * 8, 0.45, 0.45, 0.45, fCol, false);
        }
        remFx.push(fx);
      }
    }
    ctxData.visualFx.length = 0; Array.prototype.push.apply(ctxData.visualFx, remFx);

    for (var pIdx = 0; pIdx < MAX_P; pIdx++) {
      var pt2 = particles[pIdx];
      if (!pt2.active) continue;
      var sc2 = pt2.sz * (1 - pt2.age / pt2.life);
      draw(state.m.box, pt2.x, pt2.y, pt2.z, timeSec * 3, sc2, sc2, sc2, [pt2.r, pt2.g, pt2.b], false);
    }

    drawChar(lp, true, timeSec, prefs.shadowMode, env.sunDir);
    for (var rp of ctxData.remotePlayers.values()) {
      if ((rp.worldId || "skyhaven") === worldId) drawChar(rp, false, timeSec, prefs.shadowMode, env.sunDir);
    }

    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(state.uWaterMode, 1.0);
    draw(state.m.water, 0, -5.4, 0, 0, 1, 1, 1, env.waterTint, false);
    gl.disable(gl.BLEND);

    var labels = [];
    if (worldId === "skyhaven") {
      for (var zz of ctxData.zonesMap.values()) {
        var org2 = window.getZoneOrigin(ECO, zz.slot), chW = window.zoneLocalToWorld(org2, 0, 3.35);
        var cp = project(chW.x, 1.55, chW.z, cssW, cssH);
        if (cp) labels.push({ x: cp.x, y: cp.y, d: cp.depth, text: "Сундук $" + Math.floor(zz.chestCash), col: zz.ownerColor });
      }
      for (var aid2 in CMB.arenas) {
        var ac2 = CMB.arenas[aid2], pp = project(ac2.portalHubPos.x, 0.9, ac2.portalHubPos.z, cssW, cssH);
        if (pp && Math.hypot(lp.x, lp.z) < 16) labels.push({ x: pp.x, y: pp.y, d: pp.depth, text: ac2.name, col: ac2.color });
      }
    }
    for (var arId2 in ctxData.combatArenas) {
      var isW2A = arId2 === "eclipse";
      if ((worldId === "astral" && !isW2A) || (worldId === "skyhaven" && isW2A)) continue;
      var ast2 = ctxData.combatArenas[arId2];
      for (var ei2 = 0; ei2 < (ast2.enemies || []).length; ei2++) {
        var e2 = ast2.enemies[ei2], ep = project(e2.x, e2.boss ? 3.5 : 2.1, e2.z, cssW, cssH);
        if (ep) labels.push({ x: ep.x, y: ep.y, d: ep.depth, text: e2.name + " " + e2.hp + "/" + e2.maxHp, col: e2.boss ? "#f43f5e" : "#fca5a5" });
      }
    }
    var lpp = project(lp.x, 2.25, lp.z, cssW, cssH);
    if (lpp) labels.push({ x: lpp.x, y: lpp.y, d: lpp.depth, text: lp.name + " (Вы)", col: lp.color });
    for (var rpl of ctxData.remotePlayers.values()) {
      if ((rpl.worldId || "skyhaven") !== worldId) continue;
      var rpp = project(rpl.x, 2.25, rpl.z, cssW, cssH);
      if (rpp) labels.push({ x: rpp.x, y: rpp.y, d: rpp.depth, text: rpl.name, col: rpl.color });
    }

    labels.sort(function (a, b) { return b.d - a.d; });
    hudCtx.font = "600 12px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    hudCtx.textAlign = "center"; hudCtx.textBaseline = "middle";
    for (var li = 0; li < labels.length; li++) {
      var lb = labels[li], w = hudCtx.measureText(lb.text).width + 14;
      hudCtx.fillStyle = "rgba(15, 23, 42, 0.78)";
      hudCtx.beginPath();
      if (hudCtx.roundRect) hudCtx.roundRect(lb.x - w / 2, lb.y - 11, w, 22, 7);
      else hudCtx.rect(lb.x - w / 2, lb.y - 11, w, 22);
      hudCtx.fill();
      hudCtx.strokeStyle = lb.col; hudCtx.lineWidth = 1.25; hudCtx.stroke();
      hudCtx.fillStyle = "#f8fafc"; hudCtx.fillText(lb.text, lb.x, lb.y + 0.5);
    }

    return project;
  }

  return { render: render, spawnParticles: spawnParticles };
}

