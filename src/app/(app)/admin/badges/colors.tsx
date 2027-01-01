'use client';

import { useState } from 'react';
import { Check } from '@/components/icons';
import { DEFAULT_BADGE_COLOR, badgeTextColor } from '@/lib/custom-badge-color';

const palette = {
  Mint: DEFAULT_BADGE_COLOR, Champagne: '#edcf91', 'Rose gold': '#e7aaa0',
  Pearl: '#efeae0', Amethyst: '#c4abed', Sapphire: '#31528a', Emerald: '#12634f', Burgundy: '#822f49',
};

/** Keeps presets and custom shades in sync with the submitted hex color. */
export function BadgeColors({ initial = DEFAULT_BADGE_COLOR, onChange }: { initial?: string; onChange: (color: string) => void }) {
  const [color, setColor] = useState(initial);
  function select(hex: string) { setColor(hex); onChange(hex); }
  return <div className="cb-colors" role="group" aria-label="Badge color">
    {Object.entries(palette).map(([name, hex]) => <button key={name} type="button" title={name}
      aria-label={name} aria-pressed={color === hex} style={{ backgroundColor: hex, color: badgeTextColor(hex) }}
      onClick={() => select(hex)}>{color === hex && <Check size={16}/>}</button>)}
    <input type="color" name="color" aria-label="Custom color" title="Custom color" value={color} onChange={event => select(event.target.value)}/>
  </div>;
}
