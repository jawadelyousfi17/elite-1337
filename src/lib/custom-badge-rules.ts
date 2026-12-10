import { z } from 'zod';

const badgeIcon = z.enum(['star', 'trophy', 'shield', 'heart']);
export const BADGE_ICONS: Record<z.infer<typeof badgeIcon>, string> = {
  star: 'Star',
  trophy: 'Trophy',
  shield: 'Shield',
  heart: 'Heart',
};

const login = z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{2,40}$/);

const customBadgeSchema = z.object({
  label: z.string().trim().min(1).max(24).regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u),
  icon: badgeIcon,
  color: z.string().toLowerCase().regex(/^#[a-f0-9]{6}$/),
});
export type CustomBadge = z.infer<typeof customBadgeSchema>;

export const badgeAssignmentSchema = customBadgeSchema.extend({ login });
export const badgeRemovalSchema = z.object({ login, badgeKey: z.string().min(1).max(72) });
