/* qrcode.js: a small QR code maker. Plain text in, inline SVG out. Error correction level M, versions 1 to 10. */
(function () {
  "use strict";

  /* Reed-Solomon error correction bytes per block, by version (level M) */
  var EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];

  /* Data blocks per version: [number of blocks, data bytes in each] */
  var BLOCKS = [
    null,
    [[1, 16]], [[1, 28]], [[1, 44]], [[2, 32]], [[2, 43]],
    [[4, 27]], [[4, 31]], [[2, 38], [2, 39]], [[3, 36], [2, 37]], [[4, 43], [1, 44]]
  ];

  /* Centre positions of the alignment patterns, by version */
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  function dataBytes(version) {
    return BLOCKS[version].reduce(function (sum, g) { return sum + g[0] * g[1]; }, 0);
  }

  /* ---------- Galois field maths for Reed-Solomon ---------- */
  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    var result = [], i, j;
    for (i = 0; i < degree - 1; i++) { result.push(0); }
    result.push(1);
    var root = 1;
    for (i = 0; i < degree; i++) {
      for (j = 0; j < result.length; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < result.length) { result[j] ^= result[j + 1]; }
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, i) { result[i] ^= gfMul(coef, factor); });
    });
    return result;
  }

  /* ---------- Text to bytes (UTF-8) ---------- */
  function toBytes(text) {
    return Array.prototype.slice.call(new TextEncoder().encode(text));
  }

  /* ---------- Build the data stream ---------- */
  function pickVersion(len) {
    for (var v = 1; v <= 10; v++) {
      var countBits = v < 10 ? 8 : 16;
      if (4 + countBits + len * 8 <= dataBytes(v) * 8) { return v; }
    }
    throw new Error("Text is too long for this QR code");
  }

  function makeCodewords(bytes, version) {
    var bits = [];
    function push(value, count) { for (var i = count - 1; i >= 0; i--) { bits.push((value >>> i) & 1); } }

    push(4, 4);                                  /* byte mode */
    push(bytes.length, version < 10 ? 8 : 16);   /* length */
    bytes.forEach(function (b) { push(b, 8); });

    var capacity = dataBytes(version) * 8;
    push(0, Math.min(4, capacity - bits.length)); /* terminator */
    push(0, (8 - bits.length % 8) % 8);           /* byte align */
    for (var pad = 0xEC; bits.length < capacity; pad ^= 0xEC ^ 0x11) { push(pad, 8); }

    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var j = 0; j < 8; j++) { byte = (byte << 1) | bits[i + j]; }
      data.push(byte);
    }

    /* split into blocks, add error correction, interleave */
    var ecLen = EC_PER_BLOCK[version], divisor = rsDivisor(ecLen), blocks = [], pos = 0;
    BLOCKS[version].forEach(function (g) {
      for (var b = 0; b < g[0]; b++) {
        var chunk = data.slice(pos, pos + g[1]);
        pos += g[1];
        blocks.push({ data: chunk, ec: rsRemainder(chunk, divisor) });
      }
    });

    var out = [], maxData = blocks[blocks.length - 1].data.length;
    for (var k = 0; k < maxData; k++) {
      blocks.forEach(function (blk) { if (k < blk.data.length) { out.push(blk.data[k]); } });
    }
    for (var e = 0; e < ecLen; e++) {
      blocks.forEach(function (blk) { out.push(blk.ec[e]); });
    }
    return out;
  }

  /* ---------- Draw the symbol ---------- */
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  function buildMatrix(codewords, version) {
    var size = 17 + 4 * version, m = [], fn = [], y, x;
    for (y = 0; y < size; y++) {
      m.push(new Array(size).fill(false));
      fn.push(new Array(size).fill(false));
    }

    function setFn(px, py, dark) { m[py][px] = dark; fn[py][px] = true; }

    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) { setFn(xx, yy, dist !== 2 && dist !== 4); }
        }
      }
    }

    function drawAlignment(cx, cy) {
      for (var dy = -2; dy <= 2; dy++) {
        for (var dx = -2; dx <= 2; dx++) { setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
      }
    }

    function drawFormat(mask) {
      var data = (0 << 3) | mask;              /* level M = 0 */
      var rem = data, i;
      for (i = 0; i < 10; i++) { rem = (rem << 1) ^ ((rem >>> 9) * 0x537); }
      var bits = ((data << 10) | rem) ^ 0x5412;
      for (i = 0; i <= 5; i++) { setFn(8, i, bit(bits, i)); }
      setFn(8, 7, bit(bits, 6));
      setFn(8, 8, bit(bits, 7));
      setFn(7, 8, bit(bits, 8));
      for (i = 9; i < 15; i++) { setFn(14 - i, 8, bit(bits, i)); }
      for (i = 0; i < 8; i++) { setFn(size - 1 - i, 8, bit(bits, i)); }
      for (i = 8; i < 15; i++) { setFn(8, size - 15 + i, bit(bits, i)); }
      setFn(8, size - 8, true);
    }

    function drawVersion() {
      if (version < 7) { return; }
      var rem = version, i;
      for (i = 0; i < 12; i++) { rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25); }
      var bits = (version << 12) | rem;
      for (i = 0; i < 18; i++) {
        var dark = bit(bits, i), a = size - 11 + i % 3, b = Math.floor(i / 3);
        setFn(a, b, dark);
        setFn(b, a, dark);
      }
    }

    /* function patterns */
    for (var i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    drawFinder(3, 3); drawFinder(size - 4, 3); drawFinder(3, size - 4);
    var pos = ALIGN[version], n = pos.length;
    for (var a = 0; a < n; a++) {
      for (var b = 0; b < n; b++) {
        if (!((a === 0 && b === 0) || (a === 0 && b === n - 1) || (a === n - 1 && b === 0))) { drawAlignment(pos[a], pos[b]); }
      }
    }
    drawFormat(0);
    drawVersion();

    /* data bits in the zigzag order */
    var idx = 0, total = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) { right = 5; }
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          x = right - j;
          y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
          if (!fn[y][x] && idx < total) {
            m[y][x] = bit(codewords[idx >>> 3], 7 - (idx & 7));
            idx++;
          }
        }
      }
    }

    function applyMask(mask) {
      for (var yy = 0; yy < size; yy++) {
        for (var xx = 0; xx < size; xx++) {
          var invert;
          switch (mask) {
            case 0: invert = (xx + yy) % 2 === 0; break;
            case 1: invert = yy % 2 === 0; break;
            case 2: invert = xx % 3 === 0; break;
            case 3: invert = (xx + yy) % 3 === 0; break;
            case 4: invert = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
            case 5: invert = xx * yy % 2 + xx * yy % 3 === 0; break;
            case 6: invert = (xx * yy % 2 + xx * yy % 3) % 2 === 0; break;
            default: invert = ((xx + yy) % 2 + xx * yy % 3) % 2 === 0;
          }
          if (!fn[yy][xx] && invert) { m[yy][xx] = !m[yy][xx]; }
        }
      }
    }

    function penalty() {
      var score = 0, r, c, k, dark = 0;
      var finder = [true, false, true, true, true, false, true, false, false, false, false];
      var finderRev = finder.slice().reverse();

      function lineScore(get) {
        var s = 0, run = 1, t;
        for (t = 1; t < size; t++) {
          if (get(t) === get(t - 1)) { run++; if (run === 5) { s += 3; } else if (run > 5) { s += 1; } }
          else { run = 1; }
        }
        for (t = 0; t + 11 <= size; t++) {
          var okA = true, okB = true;
          for (k = 0; k < 11; k++) {
            if (get(t + k) !== finder[k]) { okA = false; }
            if (get(t + k) !== finderRev[k]) { okB = false; }
          }
          if (okA) { s += 40; }
          if (okB) { s += 40; }
        }
        return s;
      }

      for (r = 0; r < size; r++) { score += lineScore(function (t) { return m[r][t]; }); }
      for (c = 0; c < size; c++) { score += lineScore(function (t) { return m[t][c]; }); }
      for (r = 0; r < size; r++) {
        for (c = 0; c < size; c++) {
          if (m[r][c]) { dark++; }
          if (r + 1 < size && c + 1 < size && m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) { score += 3; }
        }
      }
      var totalCells = size * size;
      score += (Math.ceil(Math.abs(dark * 20 - totalCells * 10) / totalCells) - 1) * 10;
      return score;
    }

    var best = 0, bestScore = Infinity;
    for (var mask = 0; mask < 8; mask++) {
      applyMask(mask);
      drawFormat(mask);
      var s = penalty();
      if (s < bestScore) { bestScore = s; best = mask; }
      applyMask(mask);
    }
    applyMask(best);
    drawFormat(best);
    return m;
  }

  function matrix(text) {
    var bytes = toBytes(String(text));
    var version = pickVersion(bytes.length);
    return buildMatrix(makeCodewords(bytes, version), version);
  }

  /* ---------- Inline SVG ---------- */
  function svg(text, label) {
    var m = matrix(text), n = m.length, quiet = 4, d = [], x, y, start;
    for (y = 0; y < n; y++) {
      x = 0;
      while (x < n) {
        if (m[y][x]) {
          start = x;
          while (x < n && m[y][x]) { x++; }
          d.push("M" + (start + quiet) + " " + (y + quiet) + "h" + (x - start) + "v1h-" + (x - start) + "z");
        } else { x++; }
      }
    }
    var full = n + quiet * 2;
    return '<svg viewBox="0 0 ' + full + " " + full + '" shape-rendering="crispEdges" role="img" aria-label="' + (label || "QR code") + '">' +
      '<rect width="' + full + '" height="' + full + '" fill="#FFFFFF"/><path d="' + d.join("") + '" fill="#000000"/></svg>';
  }

  window.QR = { svg: svg, matrix: matrix };
})();
