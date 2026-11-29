import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { DEFAULT_DRAFT, draftFromProperties, escapeProp, parseProperties, serializeServerProperties, validateDraft, hasErrors } from './draft';
import { sanitizeRelPath, validateFileName } from './paths';
import { readZipEntries } from './zip';
import { analyzeExtension, analyzeWorld, checkExtensionCompat } from './analyze';

/** Construye un ZIP con entradas almacenadas (método 0) o comprimidas (método 8). */
function makeZip(files: Record<string, string>, deflate = false): File {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (n: number) => [n & 255, (n >> 8) & 255];
  const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const [name, content] of Object.entries(files)) {
    const nameB = enc.encode(name);
    const raw = enc.encode(content);
    const data = deflate && raw.length ? new Uint8Array(deflateRawSync(raw)) : raw;
    const method = deflate && raw.length ? 8 : 0;
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(method), ...u16(0), ...u16(0), ...u32(0), ...u32(data.length), ...u32(raw.length), ...u16(nameB.length), ...u16(0), ...nameB, ...data]);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(method), ...u16(0), ...u16(0), ...u32(0), ...u32(data.length), ...u32(raw.length), ...u16(nameB.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...nameB]));
    chunks.push(local);
    offset += local.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  return new File([...chunks, ...central, eocd] as BlobPart[], 'test.zip');
}

describe('server.properties', () => {
  it('escapa caracteres no ASCII y § del MOTD', () => {
    expect(escapeProp('Hola ñ §a')).toBe('Hola \\u00f1 \\u00a7a');
    const text = serializeServerProperties({ ...DEFAULT_DRAFT, motd: '&aVerde' });
    expect(text).toContain('motd=\\u00a7aVerde');
    expect(text).not.toContain('Verde&');
  });
  it('hace ida y vuelta sin perder valores', () => {
    const d = { ...DEFAULT_DRAFT, maxPlayers: 7, pvp: false, motd: '&6Ñandú', levelSeed: '12345' };
    const parsed = parseProperties(serializeServerProperties(d));
    const back = draftFromProperties(DEFAULT_DRAFT, parsed);
    expect(back.draft.maxPlayers).toBe(7);
    expect(back.draft.pvp).toBe(false);
    expect(back.draft.motd).toBe('&6Ñandú');
    expect(back.draft.levelSeed).toBe('12345');
    expect(back.skipped).toEqual([]);
  });
  it('ignora valores inválidos al importar', () => {
    const r = draftFromProperties(DEFAULT_DRAFT, { difficulty: 'imposible', 'max-players': 'abc', pvp: 'maybe' });
    expect(r.applied).toEqual([]);
    expect(r.skipped.length).toBe(3);
  });
});

describe('validación', () => {
  it('acepta el borrador por defecto sin errores', () => {
    expect(hasErrors(validateDraft(DEFAULT_DRAFT))).toBe(false);
  });
  it('rechaza nombres de mundo con rutas', () => {
    expect(hasErrors(validateDraft({ ...DEFAULT_DRAFT, levelName: '../etc' }))).toBe(true);
  });
  it('exige url si el resource pack es obligatorio y advierte de online-mode', () => {
    const issues = validateDraft({ ...DEFAULT_DRAFT, resourcePackRequired: true, onlineMode: false });
    expect(issues.some((i) => i.field === 'resourcePackUrl' && i.level === 'error')).toBe(true);
    expect(issues.some((i) => i.field === 'onlineMode' && i.level === 'warn')).toBe(true);
  });
  it('limita los intentos de recuperación a 1-5', () => {
    const d = { ...DEFAULT_DRAFT, recovery: { autoRecover: true, maxAttempts: 99, cooldownMinutes: 1 } };
    expect(hasErrors(validateDraft(d))).toBe(true);
  });
});

describe('rutas', () => {
  it('normaliza y rechaza escapes del directorio', () => {
    expect(sanitizeRelPath('/plugins//Essentials/./config.yml')).toEqual({ ok: true, path: 'plugins/Essentials/config.yml' });
    expect(sanitizeRelPath('../etc/passwd').ok).toBe(false);
    expect(sanitizeRelPath('a/../../b').ok).toBe(false);
    expect(sanitizeRelPath('C:\\Windows').ok).toBe(false);
  });
  it('valida nombres de archivo', () => {
    expect(validateFileName('server.properties')).toBeNull();
    expect(validateFileName('a/b')).not.toBeNull();
    expect(validateFileName('..')).not.toBeNull();
  });
});

describe('zip y análisis', () => {
  it('lista entradas de un ZIP', async () => {
    const entries = await readZipEntries(makeZip({ 'a.txt': 'hola', 'dir/': '' }));
    expect(entries.map((e) => e.name)).toEqual(['a.txt', 'dir/']);
    expect(entries[1].isDir).toBe(true);
  });
  it('lee fabric.mod.json comprimido y valida compatibilidad', async () => {
    const json = JSON.stringify({ id: 'ejemplo', name: 'Ejemplo', version: '1.2.3', environment: '*', depends: { fabricloader: '*', minecraft: '1.21', 'fabric-api': '*' } });
    const file = new File([await makeZip({ 'fabric.mod.json': json }, true).arrayBuffer()], 'ejemplo.jar');
    const a = await analyzeExtension(file);
    expect(a.kind).toBe('mod');
    expect(a.loaders).toEqual(['fabric']);
    expect(a.version).toBe('1.2.3');
    expect(a.deps).toEqual([{ id: 'fabric-api', required: true }]);
    expect(checkExtensionCompat(a, 'fabric').some((c) => c.level === 'ok')).toBe(true);
    expect(checkExtensionCompat(a, 'paper').some((c) => c.level === 'error')).toBe(true);
    expect(checkExtensionCompat(a, 'quilt').some((c) => c.level === 'warn')).toBe(true);
  });
  it('reconoce plugin.yml', async () => {
    const yml = 'name: MiPlugin\nversion: 2.0\nmain: a.B\napi-version: 1.21\ndepend: [Vault, Foo]\n';
    const a = await analyzeExtension(new File([await makeZip({ 'plugin.yml': yml }).arrayBuffer()], 'p.jar'));
    expect(a.kind).toBe('plugin');
    expect(a.name).toBe('MiPlugin');
    expect(a.deps.map((d) => d.id)).toEqual(['Vault', 'Foo']);
    expect(checkExtensionCompat(a, 'paper')[0].level).toBe('ok');
    expect(checkExtensionCompat(a, 'fabric')[0].level).toBe('error');
  });
  it('rechaza zip-slip y archivos sin metadatos', async () => {
    const a = await analyzeExtension(new File([await makeZip({ '../evil.txt': 'x' }).arrayBuffer()], 'x.jar'));
    expect(a.errors.some((e) => e.includes('peligrosa'))).toBe(true);
    expect(a.kind).toBe('unknown');
  });
  it('analiza un mundo', async () => {
    const zip = makeZip({ 'MiMundo/level.dat': 'x', 'MiMundo/region/r.0.0.mca': 'x', 'MiMundo/DIM-1/': '' });
    const w = await analyzeWorld(new File([await zip.arrayBuffer()], 'mundo.zip'));
    expect(w.ok).toBe(true);
    expect(w.rootFolder).toBe('MiMundo');
    expect(w.hasRegion).toBe(true);
    expect(w.hasNether).toBe(true);
    const bad = await analyzeWorld(new File([await makeZip({ 'otro.txt': 'x' }).arrayBuffer()], 'mundo.zip'));
    expect(bad.ok).toBe(false);
  });
});
