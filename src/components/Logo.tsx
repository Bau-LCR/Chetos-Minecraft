/** Logotipo propio: cubo isométrico de 2×2 bloques. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logotipo de Chetos Minecraft">
      <polygon points="32,6 56,19.5 32,33 8,19.5" fill="#8bd16b" />
      <polygon points="8,19.5 32,33 32,59 8,45.5" fill="#4b9737" />
      <polygon points="56,19.5 32,33 32,59 56,45.5" fill="#2e6526" />
      <g fill="none" stroke="#0a0d0b" strokeOpacity=".45" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M20 12.75 44 26.25M44 12.75 20 26.25" />
        <path d="M8 32.5 32 46M32 46v13M20 26.25v26M44 26.25v26M56 32.5 32 46" />
      </g>
      <path d="M8 19.5 32 6l24 13.5" fill="none" stroke="#d3f5bf" strokeOpacity=".55" strokeWidth="1.2" />
    </svg>
  );
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="wordmark">
      <LogoMark size={size} />
      <span className="wordmark-text">
        <strong>Chetos</strong>
        <span>Minecraft</span>
      </span>
    </span>
  );
}

/** Ilustración de la pantalla de inicio: un pequeño relieve de bloques que se asienta al cargar. */
export function HeroBlocks() {
  const W = 46, H = 23, D = 27;
  const heights = [[1, 2, 2, 1], [2, 3, 2, 1], [1, 2, 2, 1], [1, 1, 1, 0]];
  const cubes: { gx: number; gy: number; gz: number; top: boolean; order: number }[] = [];
  heights.forEach((row, gy) => row.forEach((h, gx) => {
    for (let gz = 0; gz < h; gz++) cubes.push({ gx, gy, gz, top: gz === h - 1, order: gx + gy + gz });
  }));
  cubes.sort((a, b) => a.order - b.order || a.gz - b.gz);
  return (
    <svg className="hero-blocks" viewBox="-230 -150 460 330" aria-hidden="true">
      {cubes.map((c, i) => {
        const cx = (c.gx - c.gy) * W;
        const cy = (c.gx + c.gy) * H - c.gz * D - 40;
        const delay = `${(c.gx + c.gy) * 70 + c.gz * 90}ms`;
        return (
          <g key={i} className="hero-cube" style={{ animationDelay: delay }}>
            <polygon points={`${cx},${cy - H} ${cx + W},${cy} ${cx},${cy + H} ${cx - W},${cy}`} fill={c.top ? '#7fc760' : '#35453a'} stroke="#0a0d0b" strokeOpacity=".5" />
            <polygon points={`${cx - W},${cy} ${cx},${cy + H} ${cx},${cy + H + D} ${cx - W},${cy + D}`} fill="#2a3a2e" stroke="#0a0d0b" strokeOpacity=".5" />
            <polygon points={`${cx + W},${cy} ${cx},${cy + H} ${cx},${cy + H + D} ${cx + W},${cy + D}`} fill="#1d2a21" stroke="#0a0d0b" strokeOpacity=".5" />
          </g>
        );
      })}
    </svg>
  );
}
