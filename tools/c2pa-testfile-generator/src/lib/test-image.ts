import { deflateSync } from 'node:zlib';

/**
 * Draws a simple landscape (sky, sun, two mountain ridges) as a PNG, so the
 * test files are recognisable in the verify webapp instead of a blank image.
 * Every scenario gets its own colour (`index` of `total`), which makes the
 * files easy to tell apart. Pure Node: no image library and no external
 * picture, so there are no licensing questions.
 */
export function createTestImage(
  fileName: string,
  index: number,
  total: number,
): File {
  const width = 480;
  const height = 320;
  const hue = (index * 360) / Math.max(total, 1);
  const pixels = drawLandscape(width, height, hue);
  return new File(
    [new Uint8Array(encodePng(width, height, pixels))],
    fileName,
    {
      type: 'image/png',
    },
  );
}

type Rgb = [number, number, number];

/** HSL (hue in degrees, saturation and lightness 0–1) to 8-bit RGB. */
const hsl = (hue: number, saturation: number, lightness: number): Rgb => {
  const h = (((hue % 360) + 360) % 360) / 360;
  const q =
    lightness < 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const channel = (t: number) => {
    const u = (t + 1) % 1;
    let value = p;
    if (u < 1 / 6) {
      value = p + (q - p) * 6 * u;
    } else if (u < 1 / 2) {
      value = q;
    } else if (u < 2 / 3) {
      value = p + (q - p) * (2 / 3 - u) * 6;
    }
    return Math.round(value * 255);
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
};

const mix = (a: Rgb, b: Rgb, amount: number): Rgb => {
  const t = Math.min(1, Math.max(0, amount));
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
};

/** RGB pixels, row by row, without filter bytes. */
function drawLandscape(width: number, height: number, hue: number): Uint8Array {
  const pixels = new Uint8Array(width * height * 3);
  const skyTop = hsl(hue, 0.55, 0.42);
  const skyHorizon = hsl(hue + 25, 0.6, 0.82);
  const sun = hsl(hue + 50, 0.9, 0.9);
  const backRidge = hsl(hue + 180, 0.25, 0.42);
  const frontRidge = hsl(hue + 190, 0.3, 0.24);
  const sunX = width * 0.72;
  const sunY = height * 0.32;
  const sunRadius = height * 0.1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const angle = (x / width) * Math.PI * 2;
      // Sky: vertical gradient towards a lighter horizon.
      let color = mix(skyTop, skyHorizon, y / (height * 0.7));
      // Sun with a soft, anti-aliased edge and a faint glow.
      const distance = Math.hypot(x - sunX, y - sunY);
      color = mix(color, sun, 0.35 * (1 - distance / (sunRadius * 2.5)));
      color = mix(color, sun, sunRadius - distance + 0.5);
      // Mountain ridges, each anti-aliased over one pixel.
      const back =
        height * 0.58 +
        height * 0.07 * Math.sin(angle * 1.3 + 0.6) +
        height * 0.03 * Math.sin(angle * 3.7);
      color = mix(color, backRidge, y - back + 0.5);
      const front =
        height * 0.74 +
        height * 0.05 * Math.sin(angle * 0.9 + 2.1) +
        height * 0.02 * Math.sin(angle * 5.3 + 1);
      color = mix(color, frontRidge, y - front + 0.5);

      pixels.set(color, (y * width + x) * 3);
    }
  }
  return pixels;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, data: Uint8Array): Buffer => {
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
};

/** Minimal 8-bit RGB PNG encoder, using the Sub filter for smaller files. */
function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const rowLength = width * 3;
  const filtered = new Uint8Array((rowLength + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (rowLength + 1);
    filtered[row] = 1; // Sub: each byte minus the byte of the pixel to its left
    for (let i = 0; i < rowLength; i++) {
      const current = pixels[y * rowLength + i];
      const left = i >= 3 ? pixels[y * rowLength + i - 3] : 0;
      filtered[row + 1 + i] = (current - left) & 0xff;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB
  // compression, filter method and interlace stay 0

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(filtered, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}
