(() => {
  const scenes = new WeakMap();
  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    uniform mat4 uViewProjection;
    varying vec3 vNormal;
    varying vec3 vColor;
    void main() {
      gl_Position = uViewProjection * vec4(aPosition, 1.0);
      vNormal = aNormal;
      vColor = aColor;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vColor;
    void main() {
      vec3 light = normalize(vec3(-0.45, 0.85, 0.55));
      float diffuse = max(dot(normalize(vNormal), light), 0.0);
      gl_FragColor = vec4(vColor * (0.46 + diffuse * 0.72), 1.0);
    }
  `;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const vec = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = a => {
    const length = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / length, a[1] / length, a[2] / length];
  };
  const color = hex => {
    const value = hex.replace('#', '');
    return [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16) / 255);
  };
  const seeded = value => {
    const sample = Math.sin((value + 17) * 127.1) * 43758.5453;
    return sample - Math.floor(sample);
  };
  const mat4Multiply = (a, b) => {
    const out = new Float32Array(16);
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        out[column * 4 + row] =
          a[row] * b[column * 4] +
          a[4 + row] * b[column * 4 + 1] +
          a[8 + row] * b[column * 4 + 2] +
          a[12 + row] * b[column * 4 + 3];
      }
    }
    return out;
  };
  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2);
    const range = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (near + far) * range, -1,
      0, 0, near * far * 2 * range, 0
    ]);
  };
  const lookAt = (eye, target, up) => {
    const z = normalize(sub(eye, target));
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ]);
  };
  const transformPoint = (matrix, point) => {
    const [x, y, z] = point;
    const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    return [
      (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w,
      (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w,
      (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) / w,
      w
    ];
  };

  function makeProgram(gl) {
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(message || '3D shader compilation failed');
      }
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(message || '3D shader link failed');
    }
    return program;
  }

  function triangle(out, a, b, c, tint, faceNormal) {
    const normal = faceNormal || normalize(cross(sub(b, a), sub(c, a)));
    [a, b, c].forEach(point => out.push(
      point[0], point[1], point[2],
      normal[0], normal[1], normal[2],
      tint[0], tint[1], tint[2]
    ));
  }

  function quad(out, a, b, c, d, tint, normal) {
    triangle(out, a, b, c, tint, normal);
    triangle(out, a, c, d, tint, normal);
  }

  function box(out, x, y, z, width, height, depth, tint) {
    const x0 = x - width / 2, x1 = x + width / 2;
    const y0 = y, y1 = y + height;
    const z0 = z - depth / 2, z1 = z + depth / 2;
    quad(out, vec(x0, y0, z0), vec(x0, y1, z0), vec(x1, y1, z0), vec(x1, y0, z0), tint, vec(0, 0, -1));
    quad(out, vec(x1, y0, z1), vec(x1, y1, z1), vec(x0, y1, z1), vec(x0, y0, z1), tint, vec(0, 0, 1));
    quad(out, vec(x0, y0, z1), vec(x0, y1, z1), vec(x0, y1, z0), vec(x0, y0, z0), tint, vec(-1, 0, 0));
    quad(out, vec(x1, y0, z0), vec(x1, y1, z0), vec(x1, y1, z1), vec(x1, y0, z1), tint, vec(1, 0, 0));
    quad(out, vec(x0, y1, z0), vec(x0, y1, z1), vec(x1, y1, z1), vec(x1, y1, z0), tint, vec(0, 1, 0));
    quad(out, vec(x0, y0, z1), vec(x0, y0, z0), vec(x1, y0, z0), vec(x1, y0, z1), tint, vec(0, -1, 0));
  }

  function cylinder(out, x, y, z, radius, height, tint, sides = 24) {
    for (let index = 0; index < sides; index++) {
      const a = index / sides * Math.PI * 2;
      const b = (index + 1) / sides * Math.PI * 2;
      const p0 = vec(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
      const p1 = vec(x + Math.cos(b) * radius, y, z + Math.sin(b) * radius);
      const p2 = vec(p1[0], y + height, p1[2]);
      const p3 = vec(p0[0], y + height, p0[2]);
      const n = normalize(vec(Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)));
      quad(out, p0, p1, p2, p3, tint, n);
      triangle(out, vec(x, y + height, z), p3, p2, tint, vec(0, 1, 0));
      triangle(out, vec(x, y, z), p1, p0, tint, vec(0, -1, 0));
    }
  }

  function sphere(out, center, radius, tint, slices = 10, stacks = 7) {
    const point = (lat, lon) => vec(
      center[0] + radius * Math.cos(lat) * Math.cos(lon),
      center[1] + radius * Math.sin(lat),
      center[2] + radius * Math.cos(lat) * Math.sin(lon)
    );
    for (let row = 0; row < stacks; row++) {
      const lat0 = -Math.PI / 2 + row / stacks * Math.PI;
      const lat1 = -Math.PI / 2 + (row + 1) / stacks * Math.PI;
      for (let column = 0; column < slices; column++) {
        const lon0 = column / slices * Math.PI * 2;
        const lon1 = (column + 1) / slices * Math.PI * 2;
        const p00 = point(lat0, lon0), p01 = point(lat0, lon1);
        const p10 = point(lat1, lon0), p11 = point(lat1, lon1);
        const smooth = p => normalize(sub(p, center));
        [[p00, p10, p11], [p00, p11, p01]].forEach(face => {
          face.forEach(p => {
            const n = smooth(p);
            out.push(p[0], p[1], p[2], n[0], n[1], n[2], tint[0], tint[1], tint[2]);
          });
        });
      }
    }
  }

  function cone(out, x, y, z, radius, height, tint, sides = 8) {
    const top = vec(x, y + height, z);
    for (let index = 0; index < sides; index++) {
      const a = index / sides * Math.PI * 2;
      const b = (index + 1) / sides * Math.PI * 2;
      const p0 = vec(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
      const p1 = vec(x + Math.cos(b) * radius, y, z + Math.sin(b) * radius);
      triangle(out, p0, p1, top, tint);
    }
  }

  function tube(out, start, end, radius, tint, sides = 6) {
    const direction = normalize(sub(end, start));
    const reference = Math.abs(direction[1]) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0);
    const u = normalize(cross(direction, reference));
    const v = normalize(cross(direction, u));
    for (let index = 0; index < sides; index++) {
      const a = index / sides * Math.PI * 2;
      const b = (index + 1) / sides * Math.PI * 2;
      const offsetA = add(scale(u, Math.cos(a) * radius), scale(v, Math.sin(a) * radius));
      const offsetB = add(scale(u, Math.cos(b) * radius), scale(v, Math.sin(b) * radius));
      quad(out, add(start, offsetA), add(start, offsetB), add(end, offsetB), add(end, offsetA), tint);
    }
    sphere(out, start, radius, tint, 6, 4);
    sphere(out, end, radius, tint, 6, 4);
  }

  function disk(out, x, y, z, radius, tint, sides = 48) {
    for (let index = 0; index < sides; index++) {
      const a = index / sides * Math.PI * 2;
      const b = (index + 1) / sides * Math.PI * 2;
      triangle(out, vec(x, y, z), vec(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius), vec(x + Math.cos(b) * radius, y, z + Math.sin(b) * radius), tint, vec(0, 1, 0));
    }
  }

  function addFloatingIsland(out) {
    const segments = 72;
    const rings = 5;
    const edge = angle => 8.85 + Math.sin(angle * 3 + 0.4) * 0.28 + Math.cos(angle * 5 - 0.8) * 0.18 + Math.sin(angle * 9) * 0.07;
    const topRings = [];
    for (let ring = 1; ring <= rings; ring++) {
      const points = [];
      const portion = ring / rings;
      for (let index = 0; index < segments; index++) {
        const angle = index / segments * Math.PI * 2;
        const radius = edge(angle) * portion;
        points.push(vec(Math.cos(angle) * radius, 0.02, Math.sin(angle) * radius));
      }
      topRings.push(points);
    }

    topRings.forEach((points, ringIndex) => {
      points.forEach((point, index) => {
        const next = points[(index + 1) % segments];
        const tint = color('#4b654b');
        if (ringIndex === 0) {
          triangle(out, vec(0, 0.02, 0), point, next, tint, vec(0, 1, 0));
          return;
        }
        const inner = topRings[ringIndex - 1];
        const innerPoint = inner[index], innerNext = inner[(index + 1) % segments];
        quad(out, innerPoint, point, next, innerNext, tint, vec(0, 1, 0));
      });
    });

    for (let index = 0; index < segments; index++) {
      const a = index / segments * Math.PI * 2;
      const b = (index + 1) / segments * Math.PI * 2;
      const radiusA = edge(a), radiusB = edge(b);
      const topA = vec(Math.cos(a) * radiusA, 0.02, Math.sin(a) * radiusA);
      const topB = vec(Math.cos(b) * radiusB, 0.02, Math.sin(b) * radiusB);
      const middleA = vec(Math.cos(a) * (radiusA + 0.32), -0.34, Math.sin(a) * (radiusA + 0.32));
      const middleB = vec(Math.cos(b) * (radiusB + 0.32), -0.34, Math.sin(b) * (radiusB + 0.32));
      const bottomA = vec(Math.cos(a) * radiusA * 0.82, -1.12, Math.sin(a) * radiusA * 0.82);
      const bottomB = vec(Math.cos(b) * radiusB * 0.82, -1.12, Math.sin(b) * radiusB * 0.82);
      quad(out, topA, topB, middleB, middleA, color('#63715b'));
      quad(out, middleA, middleB, bottomB, bottomA, color(index % 4 === 0 ? '#3d4b4d' : '#485153'));
    }
  }

  function grassPatch(out, x, z, width, depth, tint, seed) {
    const points = [];
    for (let index = 0; index < 8; index++) {
      const angle = index / 8 * Math.PI * 2;
      const radius = 0.76 + seeded(seed + index) * 0.3;
      points.push(vec(
        x + Math.cos(angle) * width * radius,
        0.034,
        z + Math.sin(angle) * depth * radius
      ));
    }
    for (let index = 0; index < points.length; index++) {
      triangle(out, vec(x, 0.034, z), points[index], points[(index + 1) % points.length], tint, vec(0, 1, 0));
    }
  }

  function addRoad(out, points, width, tint) {
    points.forEach((point, index) => {
      if (index === points.length - 1) return;
      const next = points[index + 1];
      const direction = normalize(vec(next[0] - point[0], 0, next[1] - point[1]));
      const side = vec(-direction[2] * width / 2, 0, direction[0] * width / 2);
      quad(
        out,
        vec(point[0] + side[0], 0.045, point[1] + side[2]),
        vec(point[0] - side[0], 0.045, point[1] - side[2]),
        vec(next[0] - side[0], 0.045, next[1] - side[2]),
        vec(next[0] + side[0], 0.045, next[1] + side[2]),
        tint,
        vec(0, 1, 0)
      );
    });
  }

  function addHouse(out, home) {
    const local = [];
    const wall = color(home.color || '#cbd8e8');
    const roof = color(home.roof || '#7487a8');
    box(local, 0, 0.12, 0, 1.9, 0.16, 1.65, color('#716b58'));
    box(local, 0, 0.28, 0, 1.55, 1.42, 1.32, wall);
    box(local, 0, 1.62, 0, 1.72, 0.12, 1.48, color('#e2d9c5'));
    const front = -0.67;
    const bright = color('#8fe7ff');
    box(local, 0, 0.29, front - 0.02, 0.42, 0.83, 0.07, color('#34445d'));
    box(local, 0, 0.31, front - 0.065, 0.32, 0.73, 0.035, color('#71839d'));
    [-0.48, 0.48].forEach(offset => {
      box(local, offset, 0.95, front - 0.04, 0.32, 0.34, 0.07, color('#334760'));
      box(local, offset, 0.98, front - 0.085, 0.23, 0.25, 0.035, bright);
      box(local, offset, 0.97, front - 0.11, 0.025, 0.25, 0.018, color('#d8e6e9'));
      box(local, offset, 0.97, front - 0.11, 0.23, 0.025, 0.018, color('#d8e6e9'));
    });
    const halfWidth = 0.82, halfDepth = 0.72;
    const eave = 1.7, peak = 2.45;
    const frontLeft = vec(-halfWidth, eave, -halfDepth);
    const frontPeak = vec(0, peak, -halfDepth);
    const frontRight = vec(halfWidth, eave, -halfDepth);
    const backLeft = vec(-halfWidth, eave, halfDepth);
    const backPeak = vec(0, peak, halfDepth);
    const backRight = vec(halfWidth, eave, halfDepth);
    triangle(local, frontLeft, frontPeak, frontRight, wall);
    triangle(local, backRight, backPeak, backLeft, wall);
    quad(local, frontLeft, frontPeak, backPeak, backLeft, roof);
    quad(local, frontPeak, frontRight, backRight, backPeak, color('#a39779'));
    box(local, 0, 0.28, -1.02, 0.9, 0.1, 0.5, color('#978c75'));
    box(local, 0, 0.28, -1.24, 0.72, 0.08, 0.25, color('#b6a98d'));
    box(local, 0.47, 1.88, 0.2, 0.27, 0.85, 0.3, color('#42516a'));
    box(local, 0.47, 2.73, 0.2, 0.27, 0.12, 0.3, color('#c2d7ff'));
    cylinder(local, 0, 0.17, 0, 0.19, 0.025, color('#c7d7fa'), 12);

    const yaw = Math.atan2(home.x, home.z);
    const cosine = Math.cos(yaw), sine = Math.sin(yaw);
    for (let index = 0; index < local.length; index += 9) {
      const x = local[index], z = local[index + 2];
      const nx = local[index + 3], nz = local[index + 5];
      out.push(
        home.x + cosine * x + sine * z, local[index + 1], home.z - sine * x + cosine * z,
        cosine * nx + sine * nz, local[index + 4], -sine * nx + cosine * nz,
        local[index + 6], local[index + 7], local[index + 8]
      );
    }
  }

  function createStaticGeometry(homes) {
    const out = [];
    addFloatingIsland(out);

    for (let index = 0; index < 16; index++) {
      const angle = seeded(index + 41) * Math.PI * 2;
      const radius = 7.05 + seeded(index + 83) * 1.15;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (homes.some(home => Math.hypot(home.x - x, home.z - z) < 1.8)) continue;
      const trunkHeight = 0.95 + seeded(index + 101) * 0.42;
      const canopyRadius = 0.52 + seeded(index + 127) * 0.28;
      const canopyHeight = 1.45 + seeded(index + 151) * 0.65;
      const canopy = color(['#58785c', '#66835e', '#4f725c'][index % 3]);
      const trunk = color(index % 2 ? '#725c48' : '#80684f');
      cylinder(out, x, 0.02, z, 0.075 + seeded(index + 177) * 0.025, trunkHeight, trunk, 9);
      if (index % 3 === 0) {
        const crownY = trunkHeight + canopyHeight * 0.48;
        const branchLength = canopyRadius * 0.9;
        for (let branch = 0; branch < 4; branch++) {
          const angle = branch * Math.PI / 2 + seeded(index + branch) * 0.35;
          tube(out, vec(x, trunkHeight * 0.72, z), vec(x + Math.cos(angle) * branchLength, crownY - 0.28, z + Math.sin(angle) * branchLength), 0.035, trunk, 5);
        }
        sphere(out, vec(x, crownY, z), canopyRadius * 0.82, canopy, 11, 7);
        for (let cluster = 0; cluster < 4; cluster++) {
          const angle = cluster * Math.PI / 2 + index * 0.7;
          const tint = color(cluster % 2 ? '#78926a' : '#64825e');
          sphere(out, vec(x + Math.cos(angle) * canopyRadius * 0.58, crownY - 0.08 + seeded(index + cluster * 4) * 0.35, z + Math.sin(angle) * canopyRadius * 0.58), canopyRadius * (0.48 + seeded(index + cluster * 8) * 0.12), tint, 9, 6);
        }
      } else {
        for (let tier = 0; tier < 3; tier++) {
          const base = trunkHeight + tier * canopyHeight * 0.24;
          const radius = canopyRadius * (1 - tier * 0.23);
          cone(out, x, base, z, radius, canopyHeight * 0.58, color(tier === 1 ? '#668565' : '#54765d'), 10);
        }
      }
    }

    for (let index = 0; index < 14; index++) {
      const angle = seeded(index + 203) * Math.PI * 2;
      const radius = 3.2 + seeded(index + 229) * 4.2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (homes.some(home => Math.hypot(home.x - x, home.z - z) < 1.45)) continue;
      grassPatch(out, x, z, 0.24 + seeded(index + 251) * 0.2, 0.2 + seeded(index + 269) * 0.18, color(index % 2 ? '#55704e' : '#4b684d'), index * 17);
      for (let bloom = 0; bloom < 3; bloom++) {
        const bx = x + (seeded(index * 7 + bloom) - 0.5) * 0.34;
        const bz = z + (seeded(index * 9 + bloom + 1) - 0.5) * 0.34;
        sphere(out, vec(bx, 0.09, bz), 0.035, color(['#d0b9a2', '#a8bfd0', '#c4b0cd'][bloom]), 6, 4);
      }
    }

    const nightSky = color('#a8c7e9');
    for (let index = 0; index < 55; index++) {
      const x = Math.sin(index * 47.17) * 16;
      const y = 5 + (index % 7) * 1.2;
      const z = Math.cos(index * 23.71) * 16;
      sphere(out, vec(x, y, z), index % 5 === 0 ? 0.055 : 0.028, nightSky, 5, 3);
    }
    homes.forEach(home => {
      const direction = normalize(vec(home.x, 0, home.z));
      const startX = direction[0] * 2.8;
      const startZ = direction[2] * 2.8;
      const controlX = direction[0] * 4.2 + direction[2] * 0.45;
      const controlZ = direction[2] * 4.2 - direction[0] * 0.45;
      const endX = home.x - direction[0] * 1.05;
      const endZ = home.z - direction[2] * 1.05;
      const points = [];
      for (let index = 0; index <= 16; index++) {
        const t = index / 16;
        const inverse = 1 - t;
        const px = inverse * inverse * startX + 2 * inverse * t * controlX + t * t * endX;
        const pz = inverse * inverse * startZ + 2 * inverse * t * controlZ + t * t * endZ;
        points.push([px, pz]);
      }
      addRoad(out, points, 0.48, color('#877d68'));
      addRoad(out, points, 0.08, color('#a99d7d'));
      addHouse(out, home);
      if (home.id !== 'me') {
        const yardX = home.x - direction[0] * 1.8;
        const yardZ = home.z - direction[2] * 1.8;
        cylinder(out, yardX, 0.04, yardZ, 0.055, 0.82, color('#765f49'), 8);
        sphere(out, vec(yardX, 0.88, yardZ), 0.27, color('#59775b'), 9, 6);
        sphere(out, vec(yardX - 0.17, 0.92, yardZ + 0.11), 0.2, color('#6b8964'), 8, 5);
        sphere(out, vec(yardX + 0.16, 0.95, yardZ - 0.1), 0.21, color('#78936a'), 8, 5);
      }
    });
    return out;
  }

  function flatPoint(base, basis, x, y, depth = 0) {
    return vec(
      base[0] + basis.right[0] * x + basis.normal[0] * depth,
      base[1] + y,
      base[2] + basis.right[2] * x + basis.normal[2] * depth
    );
  }

  function flatLine(out, base, basis, from, to, width, tint) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const px = -dy / length * width / 2, py = dx / length * width / 2;
    quad(
      out,
      flatPoint(base, basis, from[0] + px, from[1] + py, from[2] || 0),
      flatPoint(base, basis, to[0] + px, to[1] + py, to[2] || 0),
      flatPoint(base, basis, to[0] - px, to[1] - py, to[2] || 0),
      flatPoint(base, basis, from[0] - px, from[1] - py, from[2] || 0),
      tint,
      basis.normal
    );
  }

  function flatCircle(out, base, basis, x, y, radius, tint, depth = 0, segments = 16) {
    const center = flatPoint(base, basis, x, y, depth);
    for (let index = 0; index < segments; index++) {
      const a = index / segments * Math.PI * 2;
      const b = (index + 1) / segments * Math.PI * 2;
      triangle(
        out,
        center,
        flatPoint(base, basis, x + Math.cos(a) * radius, y + Math.sin(a) * radius, depth),
        flatPoint(base, basis, x + Math.cos(b) * radius, y + Math.sin(b) * radius, depth),
        tint,
        basis.normal
      );
    }
  }

  function drawFlatNeuron(out, base, basis, size, phase, walking) {
    const step = walking ? Math.sin(phase) : 0;
    const bob = walking ? Math.abs(step) * 0.045 * size : 0;
    const sway = walking ? step * 0.045 * size : 0;
    const centerY = 0.57 * size + bob;
    const outline = color('#25324b');
    const core = color('#cbd9f5');
    const limbs = color('#aabce8');
    const tips = color('#f4f6ff');
    const armSwing = walking ? Math.cos(phase) * 0.045 * size : 0;

    flatLine(out, base, basis, [-0.105 * size, centerY + 0.17 * size], [-0.145 * size, centerY + 0.29 * size], 0.055 * size, limbs);
    flatLine(out, base, basis, [0.105 * size, centerY + 0.17 * size], [0.145 * size, centerY + 0.29 * size], 0.055 * size, limbs);
    flatCircle(out, base, basis, -0.145 * size, centerY + 0.29 * size, 0.032 * size, tips);
    flatCircle(out, base, basis, 0.145 * size, centerY + 0.29 * size, 0.032 * size, tips);

    flatLine(out, base, basis, [-0.19 * size, centerY + 0.015 * size], [-0.37 * size, centerY - 0.025 * size + armSwing], 0.065 * size, limbs);
    flatLine(out, base, basis, [0.19 * size, centerY + 0.015 * size], [0.37 * size, centerY - 0.025 * size - armSwing], 0.065 * size, limbs);
    flatCircle(out, base, basis, -0.37 * size, centerY - 0.025 * size + armSwing, 0.04 * size, tips);
    flatCircle(out, base, basis, 0.37 * size, centerY - 0.025 * size - armSwing, 0.04 * size, tips);

    const leftFootX = -0.12 * size + step * 0.13 * size;
    const rightFootX = 0.12 * size - step * 0.13 * size;
    const depthStep = walking ? Math.cos(phase) * 0.09 * size : 0;
    flatLine(out, base, basis, [-0.105 * size, centerY - 0.2 * size], [leftFootX, 0.025 * size, depthStep], 0.07 * size, limbs);
    flatLine(out, base, basis, [0.105 * size, centerY - 0.2 * size], [rightFootX, 0.025 * size, -depthStep], 0.07 * size, limbs);
    flatCircle(out, base, basis, leftFootX, 0.025 * size, 0.045 * size, tips, depthStep);
    flatCircle(out, base, basis, rightFootX, 0.025 * size, 0.045 * size, tips, -depthStep);

    flatCircle(out, base, basis, sway, centerY, 0.245 * size, outline, 0.004 * size, 20);
    flatCircle(out, base, basis, sway, centerY, 0.205 * size, core, 0.008 * size, 20);
    flatCircle(out, base, basis, sway - 0.055 * size, centerY + 0.075 * size, 0.025 * size, tips, 0.012 * size, 8);
  }

  function createPlayerGeometry(player, yaw, homes) {
    const out = [];
    const basis = {
      right: vec(Math.cos(yaw), 0, -Math.sin(yaw)),
      normal: vec(-Math.sin(yaw), 0, -Math.cos(yaw))
    };
    homes.filter(home => home.id !== 'me').forEach(home => {
      const direction = normalize(vec(home.x, 0, home.z));
      drawFlatNeuron(out, vec(home.x - direction[0] * 1.8, 0.02, home.z - direction[2] * 1.8), basis, 0.85, 0, false);
    });
    if (player.target) sphere(out, vec(player.target[0], 0.15, player.target[2]), 0.14, color('#d8f6df'), 8, 5);
    return out;
  }

  function createScene(map, config) {
    const root = document.createElement('div');
    root.className = 'village-3d-scene';
    root.dataset.rendererVersion = 'first-person-v8';
    const canvas = document.createElement('canvas');
    canvas.className = 'village-3d-canvas';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '바닥 클릭 이동, 클릭한 채 드래그해 시점 회전, 방향키 또는 WASD 이동');
    const labels = document.createElement('div');
    labels.className = 'village-3d-labels';
    const playerHud = document.createElement('div');
    playerHud.className = 'village-3d-player-hud';
    playerHud.setAttribute('aria-label', '내 뉴런 캐릭터');
    playerHud.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M37 33 32 19m31 14 5-14" fill="none" stroke="#bce9e2" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="17" r="3" fill="#c6f4e8"/><circle cx="68" cy="17" r="3" fill="#c6f4e8"/><path d="M32 54 18 61m50-7 14 7" fill="none" stroke="#a9d8d1" stroke-width="6" stroke-linecap="round"/><path class="walk-leg-left" d="M42 70 37 86" fill="none" stroke="#d7e6fb" stroke-width="7" stroke-linecap="round"/><path class="walk-leg-right" d="M58 70 63 86" fill="none" stroke="#d7e6fb" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="49" r="22" fill="#5c7896" stroke="#24364a" stroke-width="5"/><circle cx="44" cy="42" r="3" fill="#f3f8ff"/></svg>';
    const hint = document.createElement('div');
    hint.className = 'village-3d-hint';
    hint.textContent = '클릭: 이동 · 클릭한 채 드래그: 시점 · 방향키: 이동/방향 전환 · WASD: 이동';
    root.append(canvas, labels, playerHud, hint);
    map.append(root);

    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) {
      root.classList.add('village-3d-error');
      hint.textContent = '이 브라우저에서는 WebGL 3D를 사용할 수 없어요.';
      return { update: () => {}, destroy: () => root.remove() };
    }
    root.classList.add('village-3d-ready');

    let program, staticBuffer, playerBuffer, staticCount = 0, playerCount = 0;
    try {
      program = makeProgram(gl);
      staticBuffer = gl.createBuffer();
      playerBuffer = gl.createBuffer();
    } catch (error) {
      root.classList.add('village-3d-error');
      hint.textContent = '3D 마을을 준비하지 못했어요.';
      console.error('Unable to initialize the friend village 3D scene:', error);
      return { update: () => {}, destroy: () => root.remove() };
    }

    const locations = {
      position: gl.getAttribLocation(program, 'aPosition'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      color: gl.getAttribLocation(program, 'aColor'),
      viewProjection: gl.getUniformLocation(program, 'uViewProjection')
    };
    const camera = { yaw: 0, pitch: -0.24, fov: 1.48 };
    const player = { x: 0, z: 0, target: null, start: null, begun: 0, duration: 0, homeId: null };
    let homes = [];
    let viewProjection = null;
    let pointer = null;
    const pressedKeys = new Set();
    const arrowKeys = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
    let arrowMovementYaw = null;
    let resizeObserver = null;
    let animationFrame = 0;
    let previousFrameTime = 0;
    let destroyed = false;

    const upload = (buffer, data, usage) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), usage);
    };

    const setData = nextHomes => {
      const visitors = nextHomes.filter(home => home.id !== 'me');
      let visitorIndex = 0;
      homes = nextHomes.map(home => {
        const angle = home.id === 'me'
          ? -Math.PI / 2
          : Math.PI / 3 + (visitorIndex++ / Math.max(1, visitors.length - 1)) * Math.PI / 3;
        const radius = home.id === 'me' ? 5.2 : 5.6;
        return { ...home, x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
      });
      const own = homes.find(home => home.id === 'me') || homes[0];
      if (own && !player.target) {
        player.x = own.x;
        player.z = own.z + 1.25;
      }
      const geometry = createStaticGeometry(homes);
      upload(staticBuffer, geometry, gl.STATIC_DRAW);
      staticCount = geometry.length / 9;
      renderLabels();
    };

    const renderLabels = () => {
      labels.replaceChildren();
      homes.forEach(home => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'village-3d-label';
        button.textContent = home.name + (home.id === 'me' ? ' · 나' : '');
        button.setAttribute('aria-label', home.name + '의 집으로 뉴런 이동');
        button.title = home.thought || home.name;
        button.addEventListener('click', event => {
          event.stopPropagation();
          travelTo(home);
        });
        labels.append(button);
        home.label = button;
      });
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(root.clientWidth * ratio));
      const height = Math.max(1, Math.floor(root.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const updateCamera = () => {
      const eye = vec(player.x, 1.56, player.z);
      const forward = vec(
        Math.sin(camera.yaw) * Math.cos(camera.pitch),
        Math.sin(camera.pitch),
        Math.cos(camera.yaw) * Math.cos(camera.pitch)
      );
      const projection = perspective(camera.fov, canvas.width / Math.max(1, canvas.height), 0.1, 100);
      viewProjection = mat4Multiply(projection, lookAt(eye, add(eye, forward), vec(0, 1, 0)));
    };

    const project = point => {
      const clip = transformPoint(viewProjection, point);
      return {
        x: (clip[0] * 0.5 + 0.5) * root.clientWidth,
        y: (1 - (clip[1] * 0.5 + 0.5)) * root.clientHeight,
        visible: clip[3] > 0 && clip[2] > -1 && clip[2] < 1
      };
    };

    const drawBuffer = (buffer, count) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const stride = 9 * Float32Array.BYTES_PER_ELEMENT;
      gl.enableVertexAttribArray(locations.position);
      gl.vertexAttribPointer(locations.position, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(locations.normal);
      gl.vertexAttribPointer(locations.normal, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
      gl.enableVertexAttribArray(locations.color);
      gl.vertexAttribPointer(locations.color, 3, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    };

    const travelTo = home => {
      if (home.id === 'me') {
        config.onArrive(home.id);
        return;
      }
      const direction = normalize(vec(home.x, 0, home.z));
      player.start = vec(player.x, 0, player.z);
      player.target = vec(home.x - direction[0] * 1.65, 0, home.z - direction[2] * 1.65);
      player.begun = performance.now();
      player.duration = clamp(Math.hypot(player.target[0] - player.x, player.target[2] - player.z) * 220, 650, 2600);
      player.homeId = home.id;
      camera.yaw = Math.atan2(home.x - player.target[0], home.z - player.target[2]);
      camera.pitch = -0.14;
      canvas.classList.add('is-walking');
      playerHud.dataset.walking = 'true';
    };

    const groundPoint = (clientX, clientY) => {
      const rect = root.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
      const forward = vec(
        Math.sin(camera.yaw) * Math.cos(camera.pitch),
        Math.sin(camera.pitch),
        Math.cos(camera.yaw) * Math.cos(camera.pitch)
      );
      const right = vec(-Math.cos(camera.yaw), 0, Math.sin(camera.yaw));
      const up = normalize(cross(right, forward));
      const spread = Math.tan(camera.fov / 2);
      const ray = normalize(add(forward, add(
        scale(right, nx * spread * rect.width / Math.max(1, rect.height)),
        scale(up, ny * spread)
      )));
      if (ray[1] >= -0.015) return null;
      const distance = (0.05 - 1.56) / ray[1];
      if (distance <= 0) return null;
      const point = add(vec(player.x, 1.56, player.z), scale(ray, distance));
      if (Math.hypot(point[0], point[2]) > 8.35) return null;
      return point;
    };

    const moveToPoint = point => {
      player.start = vec(player.x, 0, player.z);
      player.target = vec(point[0], 0, point[2]);
      camera.yaw = Math.atan2(point[0] - player.x, point[2] - player.z);
      player.begun = performance.now();
      player.duration = clamp(Math.hypot(player.target[0] - player.x, player.target[2] - player.z) * 220, 450, 3200);
      player.homeId = homes
        .filter(home => home.id !== 'me')
        .map(home => {
          const direction = normalize(vec(home.x, 0, home.z));
          const entranceX = home.x - direction[0] * 1.65;
          const entranceZ = home.z - direction[2] * 1.65;
          const entranceDistance = Math.hypot(point[0] - entranceX, point[2] - entranceZ);
          const houseDistance = Math.hypot(point[0] - home.x, point[2] - home.z);
          return { id: home.id, distance: Math.min(entranceDistance, houseDistance) };
        })
        .filter(home => home.distance <= 1.8)
        .sort((a, b) => a.distance - b.distance)[0]?.id || null;
      canvas.classList.add('is-walking');
      playerHud.dataset.walking = 'true';
    };

    const pickHome = (clientX, clientY) => {
      const rect = root.getBoundingClientRect();
      const x = clientX - rect.left, y = clientY - rect.top;
      return homes
        .map(home => ({ home, point: project(vec(home.x, 2.45, home.z)) }))
        .map(item => ({ ...item, distance: Math.hypot(item.point.x - x, item.point.y - y) }))
        .filter(item => item.point.visible && item.distance < 48)
        .sort((a, b) => a.distance - b.distance)[0]?.home;
    };

    const onPointerDown = event => {
      event.stopPropagation();
      if (event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: camera.yaw, pitch: camera.pitch, moved: false };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add('is-dragging');
    };
    const onPointerMove = event => {
      event.stopPropagation();
      if (pointer && pointer.id === event.pointerId) {
        const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
        if (Math.hypot(dx, dy) > 3) pointer.moved = true;
        camera.yaw = pointer.yaw + dx * 0.006;
        camera.pitch = clamp(pointer.pitch + dy * 0.0045, -1.05, 0.55);
        return;
      }
      const home = pickHome(event.clientX, event.clientY);
      canvas.classList.toggle('is-pointing', !!home || !!groundPoint(event.clientX, event.clientY));
    };
    const onPointerUp = event => {
      event.stopPropagation();
      if (!pointer || pointer.id !== event.pointerId) return;
      const moved = pointer.moved;
      pointer = null;
      canvas.classList.remove('is-dragging');
      if (!moved) {
        const home = pickHome(event.clientX, event.clientY);
        if (home) travelTo(home);
        else {
          const point = groundPoint(event.clientX, event.clientY);
          if (point) moveToPoint(point);
        }
      }
    };
    const onWheel = event => {
      event.preventDefault();
      event.stopPropagation();
      camera.fov = clamp(camera.fov + Math.sign(event.deltaY) * 0.06, 0.65, 1.58);
    };
    const movementKeys = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);
    const onKeyDown = event => {
      const key = event.key.toLowerCase();
      if (document.activeElement !== canvas || !movementKeys.has(key)) return;
      event.preventDefault();
      if (arrowKeys.has(key) && arrowMovementYaw === null) arrowMovementYaw = camera.yaw;
      pressedKeys.add(key);
    };
    const onKeyUp = event => {
      const key = event.key.toLowerCase();
      if (!movementKeys.has(key)) return;
      pressedKeys.delete(key);
      if (arrowKeys.has(key) && ![...arrowKeys].some(arrowKey => pressedKeys.has(arrowKey))) arrowMovementYaw = null;
      if (document.activeElement === canvas) event.preventDefault();
    };
    const onBlur = () => {
      pressedKeys.clear();
      arrowMovementYaw = null;
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('blur', onBlur);
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);

    const frame = now => {
      if (destroyed) return;
      resize();
      const elapsed = previousFrameTime ? Math.min((now - previousFrameTime) / 1000, 0.05) : 0;
      previousFrameTime = now;
      const forwardAmount = Number(pressedKeys.has('arrowup') || pressedKeys.has('w'))
        - Number(pressedKeys.has('arrowdown') || pressedKeys.has('s'));
      const sideAmount = Number(pressedKeys.has('arrowright') || pressedKeys.has('d'))
        - Number(pressedKeys.has('arrowleft') || pressedKeys.has('a'));
      const hasKeyboardMovement = forwardAmount !== 0 || sideAmount !== 0;
      if (hasKeyboardMovement) {
        player.target = null;
        player.homeId = null;
        const hasArrowMovement = [...arrowKeys].some(key => pressedKeys.has(key));
        const movementYaw = hasArrowMovement && arrowMovementYaw !== null ? arrowMovementYaw : camera.yaw;
        const forward = vec(Math.sin(movementYaw), 0, Math.cos(movementYaw));
        const right = vec(-Math.cos(movementYaw), 0, Math.sin(movementYaw));
        const movement = normalize(add(scale(forward, forwardAmount), scale(right, sideAmount)));
        if (hasArrowMovement && !pointer) {
          const targetYaw = Math.atan2(movement[0], movement[2]);
          const yawDifference = Math.atan2(Math.sin(targetYaw - camera.yaw), Math.cos(targetYaw - camera.yaw));
          camera.yaw += yawDifference * Math.min(1, elapsed * 8);
        }
        let nextX = player.x + movement[0] * 2.8 * elapsed;
        let nextZ = player.z + movement[2] * 2.8 * elapsed;
        const radius = Math.hypot(nextX, nextZ);
        if (radius > 8.3) {
          nextX *= 8.3 / radius;
          nextZ *= 8.3 / radius;
        }
        player.x = nextX;
        player.z = nextZ;
        canvas.classList.add('is-walking');
        playerHud.dataset.walking = 'true';
      } else if (player.target) {
        const progress = clamp((now - player.begun) / player.duration, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        player.x = player.start[0] + (player.target[0] - player.start[0]) * eased;
        player.z = player.start[2] + (player.target[2] - player.start[2]) * eased;
        if (progress === 1) {
          const arrivedAt = player.homeId;
          player.target = null;
          player.homeId = null;
          canvas.classList.remove('is-walking');
          playerHud.dataset.walking = 'false';
          if (arrivedAt) config.onArrive(arrivedAt);
        }
      } else {
        canvas.classList.remove('is-walking');
        playerHud.dataset.walking = 'false';
      }
      updateCamera();
      gl.clearColor(0.035, 0.055, 0.09, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(program);
      gl.uniformMatrix4fv(locations.viewProjection, false, viewProjection);
      drawBuffer(staticBuffer, staticCount);
      const movingVertices = createPlayerGeometry(player, camera.yaw, homes);
      upload(playerBuffer, movingVertices, gl.DYNAMIC_DRAW);
      playerCount = movingVertices.length / 9;
      drawBuffer(playerBuffer, playerCount);
      homes.forEach(home => {
        const point = project(vec(home.x, 3.1, home.z));
        home.label.hidden = !point.visible || point.x < -70 || point.x > root.clientWidth + 70 || point.y < -50 || point.y > root.clientHeight + 50;
        if (!home.label.hidden) {
          home.label.style.left = point.x + 'px';
          home.label.style.top = point.y + 'px';
        }
      });
      animationFrame = requestAnimationFrame(frame);
    };
    setData(config.homes);
    resize();
    animationFrame = requestAnimationFrame(frame);

    return {
      update(nextConfig) {
        config = nextConfig;
        setData(nextConfig.homes);
      },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(animationFrame);
        resizeObserver?.disconnect();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('keydown', onKeyDown);
        canvas.removeEventListener('keyup', onKeyUp);
        canvas.removeEventListener('blur', onBlur);
        gl.deleteBuffer(staticBuffer);
        gl.deleteBuffer(playerBuffer);
        gl.deleteProgram(program);
        root.remove();
      }
    };
  }

  window.renderFriendVillage3D = (map, config) => {
    let scene = scenes.get(map);
    if (!scene) {
      scene = createScene(map, config);
      scenes.set(map, scene);
    } else {
      scene.update(config);
    }
  };

  window.destroyFriendVillage3D = map => {
    const scene = scenes.get(map);
    if (scene) {
      scene.destroy();
      scenes.delete(map);
    }
  };

  window.renderFriendVillage?.();
})();
