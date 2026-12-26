'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  FileBarChart2,
  FileSearch,
  History,
  LayoutDashboard,
  Link2,
  Menu,
  Puzzle,
  Redo2,
  ScanSearch,
  Settings,
  Shield,
  Undo2,
  X,
} from 'lucide-react';
import { useNavigationHistory } from '@/components/NavigationHistoryProvider';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/scan', label: 'Scan Message', icon: ScanSearch },
  { href: '/results', label: 'Analysis Results', icon: FileSearch, matchPrefix: '/results' },
  { href: '/history', label: 'History', icon: History },
  { href: '/url-analysis', label: 'URL Analysis', icon: Link2 },
  { href: '/extension', label: 'Browser Extension', icon: Puzzle },
  { href: '/reports', label: 'Security Reports', icon: FileBarChart2 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { canUndo, canRedo, undoLabel, redoLabel, undo, redo } = useNavigationHistory();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft' && canUndo) {
        event.preventDefault();
        undo();
      } else if (event.key === 'ArrowRight' && canRedo) {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, undo, redo]);

  const isActive = (item: NavItem) => {
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.matchPrefix}/`);
    }
    return pathname === item.href;
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0A101D] border-r border-[#1A263C]">
        <div className="h-16 px-6 flex items-center border-b border-[#1A263C]">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-50 font-semibold tracking-tight text-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
            style={{ fontFamily: 'var(--font-plus-jakarta)' }}
          >
            <Shield className="w-5 h-5 text-blue-500 shrink-0" aria-hidden="true" />
            <span>InvoiceShield</span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  active
                    ? 'bg-blue-600/15 text-blue-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#111A2C]',
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-blue-400' : 'text-slate-500')} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1A263C]">
          <Link
            href="/"
            className="block px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors rounded-md hover:bg-[#111A2C]"
          >
            Return to overview page
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/70"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-64 max-w-[82vw] bg-[#0A101D] border-r border-[#1A263C] flex flex-col z-10"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-[#1A263C]">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 text-slate-50 font-semibold tracking-tight text-base whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-plus-jakarta)' }}
                >
                  <Shield className="w-5 h-5 text-blue-500 shrink-0" />
                  <span>InvoiceShield</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-slate-400 hover:text-slate-100 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px]',
                        active
                          ? 'bg-blue-600/15 text-blue-400'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-[#111A2C]',
                      )}
                    >
                      <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-blue-400' : 'text-slate-500')} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-[#1A263C]">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 text-xs text-slate-400 hover:text-slate-100 rounded-md hover:bg-[#111A2C]"
                >
                  Return to overview page
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#070B14]/90 backdrop-blur-md border-b border-[#1A263C] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-md hover:bg-[#121C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">{breadcrumb}</p>
              )}
              <h1
                className="text-base sm:text-lg font-semibold text-slate-100 truncate tracking-tight"
                style={{ fontFamily: 'var(--font-plus-jakarta)' }}
              >
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="inline-flex items-center rounded-lg bg-[#0D1422] border border-[#1E2B42] overflow-hidden shrink-0"
              role="group"
              aria-label="Page navigation history"
            >
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                aria-label={undoLabel ? `Undo: back to ${undoLabel}` : 'Undo navigation'}
                title={canUndo ? `Undo: back to ${undoLabel} (Alt+Left)` : 'No previous page to undo to'}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] min-w-[36px] text-xs font-medium border-r border-[#1E2B42] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500',
                  canUndo
                    ? 'text-slate-200 hover:text-white hover:bg-[#162033] cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed',
                )}
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                aria-label={redoLabel ? `Redo: forward to ${redoLabel}` : 'Redo navigation'}
                title={canRedo ? `Redo: forward to ${redoLabel} (Alt+Right)` : 'No next page to redo to'}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] min-w-[36px] text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500',
                  canRedo
                    ? 'text-slate-200 hover:text-white hover:bg-[#162033] cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed',
                )}
              >
                <Redo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>
            {actions}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto">
          <motion.div
            key={pathname}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
