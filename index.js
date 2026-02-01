canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

let zOffset = 1.5;
let aspect = 1;
let baseVBO = null;
let renderedVBO = null;
let ibo = null;
let center = null;
let angle = 0;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  aspect = Math.min(canvas.width, canvas.height) / 2;
}

function clear() {
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function translate({x, y}) {
  return {
    x: canvas.width / 2 + x * aspect,
    y: canvas.height / 2 - y * aspect,
  };
}

function project({x, y, z}) {
  return {
    x: x/z,
    y: y/z
  };
}

function line(i1, i2) {
  const x1 = renderedVBO[i1];
  const y1 = renderedVBO[i1 + 1];
  const z1 = renderedVBO[i1 + 2];

  const x2 = renderedVBO[i2];
  const y2 = renderedVBO[i2 + 1];
  const z2 = renderedVBO[i2 + 2];

  let p1 = project({x: x1, y: y1, z: z1});
  let p2 = project({x: x2, y: y2, z: z2});

  p1 = translate(p1);
  p2 = translate(p2);

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
}


function findCenter(vbo) {
  let cx = 0, cy = 0, cz = 0;

  for (let i = 0; i < vbo.length; i += 3) {
    cx += vbo[i];
    cy += vbo[i + 1];
    cz += vbo[i + 2];
  }

  const count = vbo.length / 3;

  return {
    x: cx / count,
    y: cy / count,
    z: cz / count
  };
}


function paint() {
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1;

  for (let i = 0; i < ibo.length; i += 2) {
    line(
      ibo[i] * 3,
      ibo[i + 1] * 3
    );
  }
}

function normalizeVertices(vbo) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < vbo.length; i += 3) {
    const x = vbo[i];
    const y = vbo[i + 1];
    const z = vbo[i + 2];

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);

    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;

  const maxSize = Math.max(
    maxX - minX,
    maxY - minY,
    maxZ - minZ
  );

  const scale = 2 / maxSize;
  const out = new Float32Array(vbo.length);

  for (let i = 0; i < vbo.length; i += 3) {
    out[i] = (vbo[i] - cx) * scale;
    out[i + 1] = (vbo[i + 1] - cy) * scale;
    out[i + 2] = (vbo[i + 2] - cz) * scale + zOffset;
  }

  return out;
}

function parseOBJ(text) {
  const lines = text.split(/\r?\n/);
  const vbo = [];
  const ibo = [];

  for (const line of lines) {
    const l = line.trim();
    if (!l) continue;

    if (l.startsWith("v ")) {
      const parts = l.split(/\s+/).slice(1, 4);
      if (parts.length < 3) continue;

      const nums = parts.map(parseFloat);
      if (nums.some(n => isNaN(n))) continue;

      vbo.push(...nums);
    }

    else if (l.startsWith("f ")) {
      const parts = l.split(/\s+/).slice(1);
      if (parts.length < 3) continue;

      for (let i = 1; i < parts.length - 1; i++) {
        const a = parseInt(parts[0].split("/")[0], 10) - 1;
        const b = parseInt(parts[i].split("/")[0], 10) - 1;
        const c = parseInt(parts[i + 1].split("/")[0], 10) - 1;

        ibo.push(a, b, b, c, c, a);
      }
    }
  }

  return {
    vbo: new Float32Array(vbo),
    ibo: new Uint16Array(ibo)
  };
}

function rotateVBO(src, dst, center, rx, ry, rz) {
  const cx = center.x;
  const cy = center.y;
  const cz = center.z;

  const cosX = Math.cos(rx), sinX = Math.sin(rx);
  const cosY = Math.cos(ry), sinY = Math.sin(ry);
  const cosZ = Math.cos(rz), sinZ = Math.sin(rz);

  for (let i = 0; i < src.length; i += 3) {
    // center
    let x = src[i] - cx;
    let y = src[i + 1] - cy;
    let z = src[i + 2] - cz;

    // rotate X
    if (rx !== 0) {
      const y1 = y * cosX - z * sinX;
      const z1 = y * sinX + z * cosX;
      y = y1;
      z = z1;
    }

    // rotate Y
    if (ry !== 0) {
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      x = x1;
      z = z1;
    }

    // rotate Z
    if (rz !== 0) {
      const x1 = x * cosZ - y * sinZ;
      const y1 = x * sinZ + y * cosZ;
      x = x1;
      y = y1;
    }

    // un-center
    dst[i] = x + cx;
    dst[i + 1] = y + cy;
    dst[i + 2] = z + cz;
  }
}

function getCubeData(size) {
  const half = size / 2.0;

  const vbo = new Float32Array([
    -half,  half, 1,
    half,  half, 1,
    -half, -half, 1,
    half, -half, 1,
    -half,  half, 1 + size,
    half,  half, 1 + size,
    -half, -half, 1 + size,
    half, -half, 1 + size
  ]);

  const ibo = new Uint16Array([
    0, 1, 1, 3, 3, 2, 2, 0,
    4, 5, 5, 7, 7, 6, 6, 4,
    0, 4, 1, 5, 2, 6, 3, 7
  ])

  return {vbo, ibo}
}

function loadCube() {
  const cube = getCubeData(1.0);

  baseVBO = cube.vbo;
  renderedVBO = new Float32Array(baseVBO.length);
  ibo = cube.ibo;
  center = findCenter(cube.vbo);
}

document.getElementById("fileInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const text = reader.result;
    const obj = parseOBJ(text);

    baseVBO = normalizeVertices(obj.vbo);
    renderedVBO = new Float32Array(baseVBO.length);
    ibo = obj.ibo;
    center = findCenter(baseVBO);
  };
  reader.readAsText(file);
});

window.addEventListener("resize", resize);
resize();
clear();

let last = 0;

function loop(cur) {
  const dt = cur - last;
  last = cur;

  clear();

  angle += 0.5 * dt / 1000;

  if (baseVBO && renderedVBO && ibo && center) {
    rotateVBO(baseVBO, renderedVBO, center, 0, angle, 0);
    paint();
  }

  requestAnimationFrame(loop);
}

loadCube();
requestAnimationFrame(loop);
