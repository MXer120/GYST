// Creates a multi-size ICO with modern white bg + black G
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

function createBitmap(size) {
  const pixels = Buffer.alloc(size * size * 4)
  const cx = size / 2, cy = size / 2
  const r = size * 0.22 // corner radius
  const pad = size * 0.02 // slight inset for anti-alias edge

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4

      // Rounded rect with smooth edge (SDF-based anti-alias)
      const dx = Math.max(0, Math.abs(x - cx) - (cx - r))
      const dy = Math.max(0, Math.abs(y - cy) - (cy - r))
      const dist = Math.sqrt(dx * dx + dy * dy) - r
      const edgeAlpha = Math.max(0, Math.min(1, 0.5 - dist))

      if (edgeAlpha <= 0) {
        pixels[idx] = pixels[idx + 1] = pixels[idx + 2] = pixels[idx + 3] = 0
        continue
      }

      // Background: white
      let cr = 255, cg = 255, cb = 255

      // Draw "G" using SDF approach for smooth edges
      const scale = size * 0.34
      const nx = (x - cx) / scale
      const ny = (y - cy) / scale

      // G = thick arc (gap at upper-right) + horizontal bar from center to right at midline
      const ringDist = Math.sqrt(nx * nx + ny * ny)
      const outerR = 1.0
      const innerR = 0.56
      const strokeW = (outerR - innerR) / 2
      const ringCenter = (outerR + innerR) / 2
      const ringSDF = Math.abs(ringDist - ringCenter) - strokeW

      const angle = Math.atan2(ny, nx) * 180 / Math.PI
      // Gap: from -55 to +10 degrees (upper-right quadrant)
      const inGap = angle > -55 && angle < 10

      // Horizontal bar: from center to outer right, at y=0
      const barHalfH = strokeW
      const barCenterX = outerR / 2
      const barHalfW = outerR / 2
      const bdx = Math.abs(nx - barCenterX) - barHalfW
      const bdy = Math.abs(ny) - barHalfH
      const barOutside = Math.sqrt(Math.max(bdx, 0) ** 2 + Math.max(bdy, 0) ** 2)
      const barInside = Math.min(Math.max(bdx, bdy), 0)
      const barSDF = barOutside + barInside

      // Combine: ring (minus gap) union bar
      let gSDF = 999
      if (!inGap) gSDF = Math.min(gSDF, ringSDF)
      gSDF = Math.min(gSDF, barSDF)

      // Anti-aliased edge (1.5px smooth) — gSDF < 0 means inside
      const aaWidth = 1.5 / scale
      const gAlpha = Math.max(0, Math.min(1, -gSDF / aaWidth + 0.5))

      if (gAlpha > 0) {
        // Blend dark charcoal G (#1a1a1a) onto white bg
        const t = gAlpha
        const gColor = 26
        cr = Math.round(255 * (1 - t) + gColor * t)
        cg = Math.round(255 * (1 - t) + gColor * t)
        cb = Math.round(255 * (1 - t) + gColor * t)
      }

      const alpha = Math.round(edgeAlpha * 255)
      pixels[idx] = cr
      pixels[idx + 1] = cg
      pixels[idx + 2] = cb
      pixels[idx + 3] = alpha
    }
  }
  return pixels
}

// Create a minimal valid PNG from RGBA pixels
function createPNG(pixels, size) {
  // PNG filter: prepend 0 (None filter) to each row
  const rawData = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    rawData[y * (size * 4 + 1)] = 0 // filter byte
    pixels.copy(rawData, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }

  const compressed = zlib.deflateSync(rawData)

  const chunks = []

  // Signature
  chunks.push(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))

  // IHDR
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8  // bit depth
  ihdr[9] = 6  // color type (RGBA)
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace
  chunks.push(makeChunk('IHDR', ihdr))

  // IDAT
  chunks.push(makeChunk('IDAT', compressed))

  // IEND
  chunks.push(makeChunk('IEND', Buffer.alloc(0)))

  return Buffer.concat(chunks)
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeB = Buffer.from(type, 'ascii')
  const crcData = Buffer.concat([typeB, data])

  // CRC32
  let crc = 0xFFFFFFFF
  for (let i = 0; i < crcData.length; i++) {
    crc ^= crcData[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0)
    }
  }
  crc ^= 0xFFFFFFFF
  const crcB = Buffer.alloc(4)
  crcB.writeUInt32BE(crc >>> 0, 0)

  return Buffer.concat([len, typeB, data, crcB])
}

function createIco(sizes) {
  // For ICO, embed PNGs for all sizes (better quality, simpler)
  const images = sizes.map(size => {
    const pixels = createBitmap(size)
    const png = createPNG(pixels, size)
    return { size, data: png }
  })

  // ICO header
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)

  let offset = 6 + images.length * 16
  const entries = []
  for (const img of images) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 0)
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(img.data.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += img.data.length
    entries.push(entry)
  }

  return Buffer.concat([header, ...entries, ...images.map(i => i.data)])
}

const ico = createIco([16, 24, 32, 48, 64, 128, 256])
fs.writeFileSync(path.join(__dirname, 'icon.ico'), ico)

// Also save a 256px PNG for reference
const pixels256 = createBitmap(256)
const png256 = createPNG(pixels256, 256)
fs.writeFileSync(path.join(__dirname, 'icon.png'), png256)

console.log('icon.ico + icon.png created (white bg, black G)')
