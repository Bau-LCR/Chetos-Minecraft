import { Fragment } from 'react';

const COLORS: Record<string, string> = {
  '0': '#000000', '1': '#0000aa', '2': '#00aa00', '3': '#00aaaa', '4': '#aa0000', '5': '#aa00aa', '6': '#ffaa00', '7': '#aaaaaa',
  '8': '#555555', '9': '#5555ff', a: '#55ff55', b: '#55ffff', c: '#ff5555', d: '#ff55ff', e: '#ffff55', f: '#ffffff',
};

/** Vista previa del MOTD: acepta "&" o "§" como prefijo de código de formato. */
export function MotdPreview({ text }: { text: string }) {
  const parts = text.replace(/§/g, '&').split(/(&[0-9a-fk-orA-FK-OR])/);
  let color = '#aaaaaa';
  let bold = false, italic = false, underline = false, strike = false;
  return (
    <div className="motd-preview" aria-label="Vista previa del MOTD">
      {parts.map((p, i) => {
        const m = /^&([0-9a-fk-orA-FK-OR])$/.exec(p);
        if (m) {
          const c = m[1].toLowerCase();
          if (COLORS[c]) { color = COLORS[c]; bold = italic = underline = strike = false; }
          else if (c === 'l') bold = true;
          else if (c === 'o') italic = true;
          else if (c === 'n') underline = true;
          else if (c === 'm') strike = true;
          else if (c === 'r') { color = '#aaaaaa'; bold = italic = underline = strike = false; }
          return <Fragment key={i} />;
        }
        return p ? (
          <span key={i} style={{ color, fontWeight: bold ? 700 : 400, fontStyle: italic ? 'italic' : 'normal', textDecoration: `${underline ? 'underline' : ''} ${strike ? 'line-through' : ''}`.trim() || 'none' }}>{p}</span>
        ) : null;
      })}
    </div>
  );
}
