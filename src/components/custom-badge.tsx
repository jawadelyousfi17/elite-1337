import { Heart, ShieldCheck, Star, Trophy } from '@/components/icons';
import { badgeTextColor } from '@/lib/custom-badge-color';
import type { CustomBadge as Badge } from '@/lib/custom-badge-rules';

const icons = { heart: Heart, shield: ShieldCheck, star: Star, trophy: Trophy };

/** Gives admin-assigned recognition the same compact treatment as built-in badges. */
export function CustomBadge({ badge }: { badge: Badge }) {
  const Icon = icons[badge.icon];
  return <span className="cb-badge" style={{ backgroundColor: badge.color, color: badgeTextColor(badge.color) }}><Icon size={12} weight="bold"/>{badge.label}</span>;
}
