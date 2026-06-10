"""Generate PWA icons without external deps (minimal PNG)."""
import struct, zlib, os

def png(size, path):
    r, g, b = 0x0f, 0x0f, 0x14
    accent = (0x7c, 0x5c, 0xff)
    cx, cy, rad = size // 2, size // 2, int(size * 0.28)
    rows = []
    for y in range(size):
        row = b'\x00'
        for x in range(size):
            dx, dy = x - cx, y - cy
            dist = (dx * dx + dy * dy) ** 0.5
            corner = size * 0.18
            in_round = (x > corner and x < size - corner) or (y > corner and y < size - corner) or dist < rad
            if dist < rad * 0.55:
                row += bytes(accent)
            elif in_round and dist < rad:
                row += bytes([0x1a, 0x1a, 0x24])
            elif dist < rad + size * 0.02:
                row += bytes(accent)
            else:
                row += bytes([r, g, b])
        rows.append(row)
    raw = b''.join(rows)
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(data)

base = os.path.join(os.path.dirname(__file__), '..', 'icons')
png(192, os.path.join(base, 'icon-192.png'))
png(512, os.path.join(base, 'icon-512.png'))
print('Icons created')
