import type { SoftwareId } from '../types';

export type ModEcosystem = 'none' | 'fabric' | 'quilt' | 'forge' | 'neoforge';
export type BrowserCatalog = 'mojang' | 'fabric' | 'quilt';

export interface SoftwareDef {
  id: SoftwareId;
  name: string;
  family: 'Vanilla' | 'Plugins' | 'Mods';
  tagline: string;
  description: string;
  mods: ModEcosystem;
  plugins: boolean;
  /** Categoría/loader usada por Modrinth para filtrar. */
  loaderTag?: string;
  requirements: string[];
  notes: string[];
  website: string;
  /** "browser": el navegador puede consultar un catálogo oficial público. "backend": lo resuelve la API de administración. */
  catalog: { kind: 'browser'; source: BrowserCatalog } | { kind: 'backend' };
}

/**
 * Registro de softwares de servidor. Para añadir uno nuevo:
 *  1) añade su id a `SoftwareId` (src/types), 2) añade una entrada aquí, 3) implementa su instalación en la API.
 */
export const SOFTWARE: SoftwareDef[] = [
  {
    id: 'vanilla', name: 'Vanilla', family: 'Vanilla',
    tagline: 'El servidor oficial de Mojang, sin cambios.',
    description: 'Comportamiento idéntico al juego base. No admite mods ni plugins. La opción más estable y la que primero recibe cada versión.',
    mods: 'none', plugins: false,
    requirements: ['Java acorde a la versión de Minecraft', 'Rendimiento básico: sin optimizaciones adicionales'],
    notes: ['Ideal para jugar sin extras.'],
    website: 'https://www.minecraft.net/en-us/download/server',
    catalog: { kind: 'browser', source: 'mojang' },
  },
  {
    id: 'paper', name: 'Paper', family: 'Plugins',
    tagline: 'Servidor optimizado con soporte de plugins.',
    description: 'Fork de Spigot con mejoras de rendimiento y correcciones. Ejecuta plugins (Bukkit/Spigot/Paper). No ejecuta mods de Fabric ni de Forge.',
    mods: 'none', plugins: true, loaderTag: 'paper',
    requirements: ['Java acorde a la versión de Minecraft', 'Configuración extra en paper-global.yml y paper-world-defaults.yml'],
    notes: ['Recomendado para servidores con amigos que quieren plugins y buen rendimiento.', 'Algunos plugins solo soportan ciertas versiones.'],
    website: 'https://papermc.io',
    catalog: { kind: 'backend' },
  },
  {
    id: 'purpur', name: 'Purpur', family: 'Plugins',
    tagline: 'Fork de Paper con más opciones de jugabilidad.',
    description: 'Basado en Paper, añade muchas opciones de configuración. Compatible con los plugins de Paper. No admite mods.',
    mods: 'none', plugins: true, loaderTag: 'purpur',
    requirements: ['Java acorde a la versión de Minecraft', 'Configuración adicional en purpur.yml'],
    notes: ['La disponibilidad de versiones puede ir por detrás de Paper.'],
    website: 'https://purpurmc.org',
    catalog: { kind: 'backend' },
  },
  {
    id: 'fabric', name: 'Fabric', family: 'Mods',
    tagline: 'Cargador de mods ligero y moderno.',
    description: 'Ejecuta mods de Fabric (casi siempre junto a Fabric API). No ejecuta plugins de Bukkit/Paper de forma nativa.',
    mods: 'fabric', plugins: false, loaderTag: 'fabric',
    requirements: ['Java acorde a la versión', 'Normalmente Fabric API como mod base', 'Cada mod debe coincidir con la versión de Minecraft'],
    notes: ['Los mods de Forge/NeoForge no son compatibles.'],
    website: 'https://fabricmc.net',
    catalog: { kind: 'browser', source: 'fabric' },
  },
  {
    id: 'quilt', name: 'Quilt', family: 'Mods',
    tagline: 'Cargador de mods derivado de Fabric.',
    description: 'Ejecuta mods de Quilt y, en muchos casos, mods de Fabric. La compatibilidad con Fabric no está garantizada para cada mod.',
    mods: 'quilt', plugins: false, loaderTag: 'quilt',
    requirements: ['Java acorde a la versión', 'Quilted Fabric API para muchos mods'],
    notes: ['Comunidad y catálogo de mods más pequeños que Fabric.'],
    website: 'https://quiltmc.org',
    catalog: { kind: 'browser', source: 'quilt' },
  },
  {
    id: 'forge', name: 'Forge', family: 'Mods',
    tagline: 'Plataforma clásica de mods.',
    description: 'Ejecuta mods de Forge. Enorme catálogo histórico, sobre todo en versiones antiguas. No ejecuta plugins de Bukkit/Paper.',
    mods: 'forge', plugins: false, loaderTag: 'forge',
    requirements: ['Java acorde a la versión', 'Más RAM que Vanilla, según los mods'],
    notes: ['Los mods de NeoForge y Fabric no son compatibles.'],
    website: 'https://files.minecraftforge.net',
    catalog: { kind: 'backend' },
  },
  {
    id: 'neoforge', name: 'NeoForge', family: 'Mods',
    tagline: 'Continuación moderna de Forge.',
    description: 'Ejecuta mods de NeoForge. Desde 1.20.2 se separó de Forge y los mods no son intercambiables en general.',
    mods: 'neoforge', plugins: false, loaderTag: 'neoforge',
    requirements: ['Java acorde a la versión', 'Más RAM que Vanilla, según los mods'],
    notes: ['Comprueba que cada mod declare soporte NeoForge.'],
    website: 'https://neoforged.net',
    catalog: { kind: 'backend' },
  },
];

export const getSoftware = (id: SoftwareId): SoftwareDef => SOFTWARE.find((s) => s.id === id) ?? SOFTWARE[0];

/** Pista orientativa de Java. Para versiones que no conoce, remite al catálogo oficial en lugar de adivinar. */
export function javaHint(mcVersion: string): string {
  const m = /^1\.(\d+)(?:\.(\d+))?$/.exec(mcVersion);
  if (!m) return 'Consulta la versión de Java requerida en la ficha oficial de esa versión.';
  const minor = Number(m[1]);
  const patch = Number(m[2] ?? 0);
  if (minor >= 21 || (minor === 20 && patch >= 5)) return 'Java 21 o superior';
  if (minor >= 18) return 'Java 17 o superior';
  if (minor === 17) return 'Java 16 o superior';
  return 'Java 8 (o superior, según el software)';
}
