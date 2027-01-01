import { Heart, ShieldCheck, Star, Trophy } from '@/components/icons';
import { badgeTextColor } from '@/lib/custom-badge-color';
import type { CustomBadge as Badge } from '@/lib/custom-badge-rules';

import '@fortawesome/fontawesome-free/css/solid.css';
import glyphs from '@/lib/badge-glyphs.json';

const icons = { heart: Heart, shield: ShieldCheck, star: Star, trophy: Trophy };

/** Gives admin-assigned recognition the same compact treatment as built-in badges. */
export function CustomBadge({ badge }: { badge: Badge }) {
  const Icon = Object.hasOwn(icons, badge.icon) ? icons[badge.icon as keyof typeof icons] : null;
  return <span className="cb-badge" style={{ backgroundColor: badge.color, color: badgeTextColor(badge.color) }}>{Icon ? <Icon size={12} weight="bold"/> : <span className="cb-glyph" aria-hidden="true">{glyphs[badge.icon as keyof typeof glyphs]}</span>}{badge.label}</span>;
}
