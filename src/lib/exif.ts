/** Minimal EXIF reader: returns DateTimeOriginal (camera capture time) from a JPEG, if present. */
export async function exifCaptureTime(file: Blob): Promise<string | undefined> {
  try {
    if (!/jpe?g/i.test(file.type)) return;
    const buf = new DataView(await file.slice(0, 128 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return;
    let off = 2;
    while (off + 4 < buf.byteLength) {
      const marker = buf.getUint16(off);
      const len = buf.getUint16(off + 2);
      if (marker === 0xffe1 && buf.getUint32(off + 4) === 0x45786966) return readTiff(buf, off + 10);
      if ((marker & 0xff00) !== 0xff00) return;
      off += 2 + len;
    }
  } catch { /* ignore malformed EXIF */ }
}

function readTiff(v: DataView, start: number): string | undefined {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o: number) => v.getUint16(start + o, le);
  const u32 = (o: number) => v.getUint32(start + o, le);
  const ascii = (o: number, n: number) => { let s = ""; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(start + o + i)); return s; };
  const findTag = (ifd: number, tag: number) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === tag) return { count: u32(e + 4), value: u32(e + 8) };
    }
  };
  const ifd0 = u32(4);
  const exifPtr = findTag(ifd0, 0x8769);
  const dt = (exifPtr && findTag(exifPtr.value, 0x9003)) || findTag(ifd0, 0x0132);
  if (!dt) return;
  const s = ascii(dt.value, dt.count); // "YYYY:MM:DD HH:MM:SS" camera-local time
  const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`; // local wall time, interpreted in Pacific by caller
}
