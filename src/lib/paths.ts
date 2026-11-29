/** Utilidades de rutas relativas al directorio de datos del servidor. La API debe volver a validar todo. */

export type PathResult = { ok: true; path: string } | { ok: false; reason: string };

export function sanitizeRelPath(input: string): PathResult {
  const raw = input.trim();
  if (raw.includes('\\')) return { ok: false, reason: 'No se permiten barras invertidas.' };
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(raw)) return { ok: false, reason: 'La ruta contiene caracteres de control.' };
  const parts: string[] = [];
  for (const seg of raw.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') return { ok: false, reason: 'No se permite salir del directorio del servidor (..).' };
    if (seg.length > 255) return { ok: false, reason: 'Un nombre es demasiado largo.' };
    if (seg.includes(':')) return { ok: false, reason: 'No se permiten ":" en rutas.' };
    parts.push(seg);
  }
  return { ok: true, path: parts.join('/') };
}

export function validateFileName(name: string): string | null {
  const n = name.trim();
  if (!n) return 'El nombre no puede estar vacío.';
  if (n.length > 255) return 'El nombre es demasiado largo.';
  if (n === '.' || n === '..') return 'Nombre no permitido.';
  if (/[/\\:*?"<>|]/.test(n)) return 'El nombre no puede contener / \\ : * ? " < > |';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(n)) return 'El nombre contiene caracteres de control.';
  return null;
}

export const joinPath = (base: string, name: string) => (base ? `${base}/${name}` : name);

export const parentPath = (p: string) => p.split('/').slice(0, -1).join('/');

const TEXT_EXT = ['properties', 'txt', 'json', 'json5', 'yml', 'yaml', 'toml', 'cfg', 'conf', 'ini', 'log', 'md', 'mcmeta', 'xml', 'sh', 'bat'];

export function isEditableTextFile(name: string): boolean {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  return TEXT_EXT.includes(ext);
}

export const MAX_EDIT_BYTES = 512 * 1024;
