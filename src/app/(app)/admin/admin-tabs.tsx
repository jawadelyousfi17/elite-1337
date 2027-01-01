import '@fontsource-variable/dm-sans';
import Link from 'next/link';
import { Mail, BarChart, ChatText, ChevronDown, ChevronRight, Heart, ShieldCheck, SlidersHorizontal, Sparkle, Users, Waves } from '@/components/icons';

const groups = [
  { title: 'Activity', links: [
    { href: '/admin/online', tone: 'blue', label: 'Online users', Icon: Waves },
    { href: '/admin/stats', tone: 'violet', label: 'Site stats', Icon: BarChart },
    { href: '/admin/inbox', tone: 'indigo', label: 'Inbox', Icon: Mail },
    { href: '/admin/feedback', tone: 'green', label: 'Feedback', Icon: ChatText },
  ] },
  { title: 'Management', links: [
    { href: '/admin/access', tone: 'indigo', label: 'User access', Icon: ShieldCheck },
    { href: '/admin/badges', tone: 'gold', label: 'Custom badges', Icon: Sparkle },
    { href: '/admin/experiments', tone: 'orange', label: 'Experiments', Icon: SlidersHorizontal },
    { href: '/admin/form', tone: 'rose', label: 'Wedesign form', Icon: Heart },
  ] },
];

/** Keeps the current section visible when the mobile menu is closed. */
export function AdminTabs({ current, preview = false }: { current: string; preview?: boolean }) {
  const active = groups.flatMap(group => group.links).find(link => link.href === current);
  const Icon = active?.Icon ?? Users;
  return <nav className="ad-nav" aria-label="Admin pages">
    <div key={current}>
      <input id="ad-toggle" type="checkbox" aria-controls="ad-links" aria-label="Show admin pages"/>
      <label htmlFor="ad-toggle"><span className="ad-tile" data-tone={active?.tone}><Icon size={17}/></span>{active?.label}<ChevronDown size={16}/></label>
      <div id="ad-links" className="ad-links">
        {groups.map(group => <div key={group.title}>
          <strong>{group.title}</strong>
          {group.links.map(({ href, label, Icon, tone }) => <Link key={href} href={preview ? href + '?preview=1' : href}
            className="pl-chip is-mint" data-active={current === href || undefined}
            aria-current={current === href ? 'page' : undefined}>
            <span className="ad-tile" data-tone={tone}><Icon size={17} weight="bold"/></span>
            {label}<ChevronRight size={12}/>
          </Link>)}
        </div>)}
      </div>
    </div>
  </nav>;
}
