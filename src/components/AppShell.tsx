import { BookOpen, CalendarDays, HardDrive, House, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Page } from '../hooks/useRoute';

const NAV = [
  { page: 'home', href: '#/', label: 'Home', icon: House },
  { page: 'calendar', href: '#/calendar', label: 'Calendar', icon: CalendarDays },
  { page: 'wins', href: '#/wins', label: 'All Wins', icon: BookOpen },
  { page: 'recap', href: '#/recap', label: 'Recap', icon: Sparkles },
] as const;

const Brand = () => (
  <a href="#/" className="flex min-h-11 items-center gap-2.5 text-lg font-bold tracking-tight">
    <img src="/favicon.svg" alt="" className="size-7" />
    Tiny Wins
  </a>
);

export function AppShell({ page, children }: { page: Page; children: ReactNode }) {
  const current = (target: Page) => (page === target ? ('page' as const) : undefined);
  const sideLink =
    'text-soft hover:bg-tint hover:text-ink aria-[current=page]:bg-tint aria-[current=page]:text-ink flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold';

  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        onClick={(event) => {
          // Keep the hash router's URL intact.
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>

      <aside className="border-line sticky top-0 hidden h-dvh w-56 shrink-0 flex-col overflow-y-auto border-r px-4 py-6 md:flex">
        <div className="px-2">
          <Brand />
          <p className="text-soft mt-1 text-xs">Little things count.</p>
        </div>
        <nav aria-label="Main" className="mt-8 flex flex-1 flex-col gap-1">
          {NAV.map(({ page: target, href, label, icon: Icon }) => (
            <a key={target} href={href} aria-current={current(target)} className={sideLink}>
              <Icon size={18} aria-hidden />
              {label}
            </a>
          ))}
          <a href="#/data" aria-current={current('data')} className={`${sideLink} mt-auto`}>
            <HardDrive size={18} aria-hidden />
            Your data
          </a>
        </nav>
      </aside>

      <header className="flex items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] md:hidden">
        <Brand />
        <a
          href="#/data"
          aria-current={current('data')}
          aria-label="Your data"
          title="Your data"
          className="icon-btn aria-[current=page]:bg-tint aria-[current=page]:text-ink"
        >
          <HardDrive size={19} aria-hidden />
        </a>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-2xl min-w-0 px-5 pt-6 pb-32 outline-none sm:px-8 md:pt-14 md:pb-20"
      >
        {children}
      </main>

      <nav
        aria-label="Main"
        className="border-line bg-surface fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map(({ page: target, href, label, icon: Icon }) => (
          <a
            key={target}
            href={href}
            aria-current={current(target)}
            className="text-soft aria-[current=page]:text-moss flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold"
          >
            <span className={`rounded-full px-4 py-0.5 ${page === target ? 'bg-tint' : ''}`}>
              <Icon size={20} aria-hidden />
            </span>
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
