import Link from 'next/link';
import { cn } from '@/lib/utils';

const TABS = [{ href: '/admin/online', label: 'Online users' }, { href: '/admin/stats', label: 'Site stats' }, { href: '/admin/feedback', label: 'Feedback' }, { href: '/admin/experiments', label: 'Experiments' }, { href: '/admin/access', label: 'User access' }, { href: '/admin/badges', label: 'Custom badges' }, { href: '/admin/form', label: 'Wedesign form' }];

/** Keeps admin features available from each page of the console. */
export function AdminTabs({ current }: { current: string }) {
  return <nav className="fa-tabs fa-admin-tabs" aria-label="Admin pages">{TABS.map((tab) => <Link key={tab.href} href={tab.href} className={cn('fa-tab', current === tab.href && 'is-picked')} aria-current={current === tab.href ? 'page' : undefined}>{tab.label}</Link>)}</nav>;
}
