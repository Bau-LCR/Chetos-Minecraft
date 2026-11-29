/** Lector mínimo de ZIP (directorio central + lectura de entradas pequeñas) para validar archivos en el navegador. */

export class ZipError extends Error {}

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
  isDir: boolean;
}

const u16 = (v: DataView, o: number) => v.getUint16(o, true);
const u32 = (v: DataView, o: number) => v.getUint32(o, true);

export async function readZipEntries(blob: Blob): Promise<ZipEntry[]> {
  if (blob.size < 22) throw new ZipError('El archivo es demasiado pequeño para ser un ZIP.');
  const tailSize = Math.min(blob.size, 22 + 0xffff);
  const tail = new DataView(await blob.slice(blob.size - tailSize).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError('No es un ZIP válido (no se encontró el directorio central).');
  const total = u16(tail, eocd + 10);
  const cdSize = u32(tail, eocd + 12);
  const cdOffset = u32(tail, eocd + 16);
  if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff)
    throw new ZipError('ZIP64 no soportado en el análisis local; la API validará el archivo.');
  if (cdOffset + cdSize > blob.size) throw new ZipError('El directorio central está dañado.');

  const cd = new DataView(await blob.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const decoder = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];
  let p = 0;
  while (p + 46 <= cd.byteLength) {
    if (u32(cd, p) !== 0x02014b50) throw new ZipError('El directorio central está dañado.');
    const nameLen = u16(cd, p + 28);
    const extraLen = u16(cd, p + 30);
    const commentLen = u16(cd, p + 32);
    const name = decoder.decode(new Uint8Array(cd.buffer, p + 46, nameLen));
    entries.push({
      name,
      method: u16(cd, p + 10),
      compressedSize: u32(cd, p + 20),
      size: u32(cd, p + 24),
      localOffset: u32(cd, p + 42),
      isDir: name.endsWith('/'),
    });
    p += 46 + nameLen + extraLen + commentLen;
    if (entries.length > 500_000) throw new ZipError('El ZIP contiene demasiadas entradas.');
  }
  return entries;
}

export async function readZipEntryBytes(blob: Blob, e: ZipEntry, maxBytes = 1_000_000): Promise<Uint8Array> {
  if (e.size > maxBytes) throw new ZipError(`La entrada ${e.name} es demasiado grande para analizarla aquí.`);
  const head = new DataView(await blob.slice(e.localOffset, e.localOffset + 30).arrayBuffer());
  if (head.byteLength < 30 || u32(head, 0) !== 0x04034b50) throw new ZipError('Cabecera local inválida.');
  const start = e.localOffset + 30 + u16(head, 26) + u16(head, 28);
  const raw = blob.slice(start, start + e.compressedSize);
  if (e.method === 0) return new Uint8Array(await raw.arrayBuffer());
  if (e.method === 8) {
    if (typeof DecompressionStream === 'undefined') throw new ZipError('Este navegador no soporta DecompressionStream.');
    const stream = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const out = new Uint8Array(await new Response(stream).arrayBuffer());
    if (out.byteLength > maxBytes) throw new ZipError(`La entrada ${e.name} se descomprime a un tamaño excesivo.`);
    return out;
  }
  throw new ZipError(`Método de compresión ${e.method} no soportado.`);
}

export async function readZipEntryText(blob: Blob, e: ZipEntry, maxBytes?: number): Promise<string> {
  return new TextDecoder('utf-8').decode(await readZipEntryBytes(blob, e, maxBytes));
}

/** Detecta rutas peligrosas (zip-slip): absolutas, con "..", con "\" o con unidad de disco. */
export function isUnsafeEntryName(name: string): boolean {
  return name.startsWith('/') || name.includes('\\') || /^[a-zA-Z]:/.test(name) || name.split('/').includes('..');
}
