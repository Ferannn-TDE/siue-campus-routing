'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Github, Info, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '@/lib/useTheme';
import { useDialog } from '@/lib/useDialog';

const REPO_URL = 'https://github.com/Ferannn-TDE/siue-campus-routing';

export default function TopBar() {
  const [showInfo, setShowInfo] = useState(false);
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <header className="h-14 shrink-0 border-b border-line bg-surface">
      <div className="h-full px-4 flex items-center gap-6">
        <Link href="/" aria-label="SIUE Campus Routing, home" className="flex items-center gap-2.5 rounded-md">
          <RouteGlyph />
          <span className="font-semibold tracking-tight hidden sm:inline">SIUE Campus Routing</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-1 text-sm">
          {[
            { href: '/', label: 'Map' },
            { href: '/insights', label: 'Insights' },
          ].map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`px-2.5 py-1 rounded-md ${active ? 'bg-paper text-ink font-medium' : 'text-muted hover:text-ink'}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
          <IconButton label="About this project" onClick={() => setShowInfo(true)}>
            <Info size={18} />
          </IconButton>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Source code on GitHub"
            className="p-2 rounded-md text-muted hover:text-ink hover:bg-paper"
          >
            <Github size={18} />
          </a>
        </div>
      </div>

      {showInfo && <AboutDialog onClose={() => setShowInfo(false)} />}
    </header>
  );
}

/** Two stops joined by a route: the product in one glyph. */
function RouteGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <path d="M5 17 C 9 17, 9 5, 17 5" fill="none" stroke="var(--route)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="5" cy="17" r="3" fill="var(--ink)" />
      <rect x="14" y="2" width="6" height="6" rx="1.5" fill="var(--route)" />
    </svg>
  );
}

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="p-2 rounded-md text-muted hover:text-ink hover:bg-paper"
    >
      {children}
    </button>
  );
}

function AboutDialog({ onClose }: { onClose: () => void }) {
  const { ref, close } = useDialog<HTMLDivElement>(onClose);
  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/40 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="bg-surface text-ink rounded-xl max-w-md w-full p-6 shadow-xl border border-line"
      >
        <div className="flex items-start justify-between mb-3">
          <h2 id="about-title" className="text-lg font-semibold">About this project</h2>
          <button type="button" onClick={close} aria-label="Close" autoFocus className="p-1 -m-1 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 text-sm text-muted leading-relaxed">
          <p>
            The SIUE campus is modelled as a weighted graph: 57 buildings are nodes, and edges are
            straight-line walking distances between nearby buildings. Dijkstra answers one route at a
            time; Floyd-Warshall computes every route at once.
          </p>
          <p>
            Team project by Frank Wember, Oluwaferanmi Odedairo, and Shayne Tieman at Southern
            Illinois University Edwardsville.
          </p>
        </div>
      </div>
    </div>
  );
}
