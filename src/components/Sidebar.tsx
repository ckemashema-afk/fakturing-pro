import React from 'react';
import {
  FileText,
  FilePlus2,
  Users,
  Package,
  Settings,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export type NavSection = 'documents' | 'editor' | 'clients' | 'catalog' | 'settings';

interface SidebarProps {
  activeSection: NavSection;
  isCreatingNew?: boolean;
  onNavigate: (section: NavSection) => void;
  onCreateNew: () => void;
  docCounts: { all: number; ponuda: number; predracun: number; racun: number };
  clientsCount: number;
  catalogCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  isCreatingNew = false,
  onNavigate,
  onCreateNew,
  docCounts,
  clientsCount,
  catalogCount,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    meta?: string;
    action?: () => void;
  }> = [
    {
      id: 'documents',
      label: 'Dokumenti',
      icon: <FileText className="w-4 h-4 shrink-0" />,
      meta: String(docCounts.all),
    },
    {
      id: 'editor',
      label: 'Nov dokument',
      icon: <FilePlus2 className="w-4 h-4 shrink-0" />,
      action: onCreateNew,
    },
    {
      id: 'clients',
      label: 'Stranke',
      icon: <Users className="w-4 h-4 shrink-0" />,
      meta: String(clientsCount),
    },
    {
      id: 'catalog',
      label: 'Katalog postavk',
      icon: <Package className="w-4 h-4 shrink-0" />,
      meta: String(catalogCount),
    },
    {
      id: 'settings',
      label: 'Nastavitve s.p. / podjetja',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#F8FAFC] dark:bg-[#161920] border-r border-slate-200 dark:border-slate-800 w-[240px] px-3 py-4 overflow-y-auto">
      <div>
        <div className="flex items-center justify-between px-2.5 pb-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt=""
              className="w-7 h-7 rounded-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              FakturaPro
            </span>
          </div>
          <button
            type="button"
            aria-label="Zapri meni"
            onClick={onCloseMobile}
            className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Glavna navigacija" className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              item.id === 'editor'
                ? activeSection === 'editor' && isCreatingNew
                : item.id === 'documents'
                  ? activeSection === 'documents' || (activeSection === 'editor' && !isCreatingNew)
                  : activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.action) {
                    item.action();
                  } else {
                    onNavigate(item.id);
                  }
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#0067C0]/10 text-[#0067C0] dark:bg-[#0067C0]/20 dark:text-[#60A5FA]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.meta !== undefined && (
                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800 px-2.5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pregled po vrstah
          </p>
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center justify-between">
              <span>Ponudbe</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">{docCounts.ponuda}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Predračuni</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">{docCounts.predracun}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Računi</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">{docCounts.racun}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2 pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Svetla tema' : 'Temna tema'}</span>
          </span>
          <span className="text-[11px] text-slate-400">{isDark ? 'Vklj.' : 'Izklj.'}</span>
        </button>

        <PWAInstallButton />
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:block lg:sticky lg:top-0 lg:h-screen shrink-0">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
