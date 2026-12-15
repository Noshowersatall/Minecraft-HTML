// ===== Seeded gradient noise (original implementation of improved Perlin noise) =====
class Perlin {
  constructor(seed) {
    const r = RNG(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    this.ox = r() * 256; this.oy = r() * 256; this.oz = r() * 256;
  }
  noise2(x, y) {
    x += this.ox; y += this.oy;
    const xi = Math.floor(x), yi = Math.floor(y);
    const X = xi & 255, Y = yi & 255;
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const p = this.perm;
    const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
    const g = Perlin.g2;
    const x1 = lerp(g(aa, xf, yf), g(ba, xf - 1, yf), u);
    const x2 = lerp(g(ab, xf, yf - 1), g(bb, xf - 1, yf - 1), u);
    return lerp(x1, x2, v);
  }
  noise3(x, y, z) {
    x += this.ox; y += this.oy; z += this.oz;
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const X = xi & 255, Y = yi & 255, Z = zi & 255;
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const p = this.perm;
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const g = Perlin.g3;
    return lerp(
      lerp(lerp(g(p[AA], xf, yf, zf), g(p[BA], xf - 1, yf, zf), u),
        lerp(g(p[AB], xf, yf - 1, zf), g(p[BB], xf - 1, yf - 1, zf), u), v),
      lerp(lerp(g(p[AA + 1], xf, yf, zf - 1), g(p[BA + 1], xf - 1, yf, zf - 1), u),
        lerp(g(p[AB + 1], xf, yf - 1, zf - 1), g(p[BB + 1], xf - 1, yf - 1, zf - 1), u), v), w);
  }
  static g2(h, x, y) {
    switch (h & 7) {
      case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
      case 4: return x; case 5: return -x; case 6: return y; default: return -y;
    }
  }
  static g3(h, x, y, z) {
    const hh = h & 15;
    const u = hh < 8 ? x : y;
    const v = hh < 4 ? y : (hh === 12 || hh === 14 ? x : z);
    return ((hh & 1) ? -u : u) + ((hh & 2) ? -v : v);
  }
}

class Octaves {
  constructor(seed, octaves, persistence = 0.5, lacunarity = 2) {
    this.layers = [];
    for (let i = 0; i < octaves; i++) this.layers.push(new Perlin(hash32(seed, i, 77, 13)));
    this.persistence = persistence; this.lacunarity = lacunarity;
    let a = 1, sum = 0; for (let i = 0; i < octaves; i++) { sum += a; a *= persistence; }
    this.norm = 1 / sum;
  }
  n2(x, y) {
    let a = 1, f = 1, s = 0;
    for (let i = 0; i < this.layers.length; i++) { s += this.layers[i].noise2(x * f, y * f) * a; a *= this.persistence; f *= this.lacunarity; }
    return s * this.norm;
  }
  n3(x, y, z) {
    let a = 1, f = 1, s = 0;
    for (let i = 0; i < this.layers.length; i++) { s += this.layers[i].noise3(x * f, y * f, z * f) * a; a *= this.persistence; f *= this.lacunarity; }
    return s * this.norm;
  }
}
