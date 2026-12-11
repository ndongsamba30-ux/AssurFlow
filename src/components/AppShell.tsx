import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PageId } from '../types';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: PageId;
  matchPages: PageId[];
  label: string;
  icon: string;
  badgeType?: 'renewals' | 'claims';
}[] = [
  {
    id: 'dashboard',
    matchPages: ['dashboard'],
    label: 'Tableau de bord',
    icon: 'dashboard',
  },
  {
    id: 'clients',
    matchPages: ['clients', 'client-new', 'client-detail'],
    label: 'Clients',
    icon: 'group',
  },
  {
    id: 'contracts',
    matchPages: ['contracts', 'contract-new'],
    label: 'Contrats',
    icon: 'description',
  },
  {
    id: 'renewals',
    matchPages: ['renewals'],
    label: 'Échéances',
    icon: 'event_upcoming',
    badgeType: 'renewals',
  },
  {
    id: 'claims',
    matchPages: ['claims', 'claim-new', 'claim-detail', 'claim-update'],
    label: 'Sinistres',
    icon: 'report_problem',
    badgeType: 'claims',
  },
  {
    id: 'current-accounts',
    matchPages: ['current-accounts', 'current-account-detail'],
    label: 'Comptes courants',
    icon: 'account_balance_wallet',
  },
  {
    id: 'production-export',
    matchPages: ['production-export', 'bordereaux'],
    label: 'Bordereaux',
    icon: 'table_view',
  },
  {
    id: 'data-import',
    matchPages: ['data-import'],
    label: 'Import Excel',
    icon: 'upload_file',
  },
  {
    id: 'documents',
    matchPages: ['documents'],
    label: 'Documents',
    icon: 'folder_open',
  },
  {
    id: 'reports',
    matchPages: ['reports'],
    label: 'Rapports',
    icon: 'bar_chart',
  },
  {
    id: 'settings',
    matchPages: ['settings'],
    label: 'Paramètres',
    icon: 'settings',
  },
];

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    page,
    navigate,
    logout,
    clients,
    contracts,
    claims,
    cabinet,
    profile,
    collaborators,
    notifications,
    markAllNotificationsRead,
    toastMessage,
    dismissToast,
  } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const initials = `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase();
  const activeCollaboratorsCount = collaborators.filter((c) => c.active).length;
  const unreadNotifs = notifications.filter((n) => n.unread).length;

  // Compteurs réels basés sur le portefeuille actif
  const renewalsCount = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 30
  ).length;
  const activeClaimsCount = claims.filter(
    (c) => c.status !== 'Indemnisé' && c.status !== 'Refusé' && c.status !== 'Clôturé'
  ).length;

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return { clients: [], contracts: [], claims: [] };
    return {
      clients: clients
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q)
        )
        .slice(0, 3),
      contracts: contracts
        .filter(
          (ct) =>
            ct.reference.toLowerCase().includes(q) ||
            ct.company.toLowerCase().includes(q) ||
            ct.type.toLowerCase().includes(q)
        )
        .slice(0, 3),
      claims: claims
        .filter(
          (cl) =>
            cl.reference.toLowerCase().includes(q) ||
            cl.type.toLowerCase().includes(q) ||
            cl.company.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [globalQuery, clients, contracts, claims]);

  const hasSearchResults =
    searchResults.clients.length > 0 ||
    searchResults.contracts.length > 0 ||
    searchResults.claims.length > 0;

  return (
    <div className="min-h-screen flex bg-light-surface">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-light-on-surface/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Permanent Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between transform transition-transform duration-200 ease-out lg:translate-x-0 lg:static shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Logo */}
          <div className="h-16 px-gutter-md flex items-center justify-between border-b border-light-outline-variant">
            <button
              type="button"
              onClick={() => {
                navigate('dashboard');
                setSidebarOpen(false);
              }}
              className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
            >
              <BrandLogo size="sm" />
              <span className="font-headline text-title-lg text-light-primary">AssurFlow</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              aria-label="Fermer le menu"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Navigation principale" className="p-gutter-md flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = item.matchPages.includes(page);
              const badgeValue =
                item.badgeType === 'renewals'
                  ? renewalsCount
                  : item.badgeType === 'claims'
                    ? activeClaimsCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    navigate(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-150 ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {badgeValue !== null && (
                    <span
                      className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                        item.badgeType === 'renewals'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Cabinet Context */}
        <div className="p-gutter-md border-t border-light-outline-variant">
          <div className="p-3 rounded bg-light-surface border border-light-outline-variant">
            <p className="font-title text-title-sm text-light-on-surface">{cabinet.shortName}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5 tabular-nums">
              {cabinet.city} Plateau · {activeCollaboratorsCount} collaborateur
              {activeCollaboratorsCount > 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm flex-1 max-w-md relative">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
              aria-label="Ouvrir le menu"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>

            <label className="relative flex items-center w-full">
              <span className="sr-only">Recherche globale</span>
              <span
                className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Rechercher un client, contrat ou sinistre..."
                className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            {/* Live Global Search Dropdown */}
            {searchFocused && globalQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden">
                {!hasSearchResults ? (
                  <p className="p-3 font-body text-body-sm text-light-on-surface-variant">
                    Aucun résultat pour « {globalQuery} ».
                  </p>
                ) : (
                  <div className="divide-y divide-light-outline-variant max-h-80 overflow-y-auto">
                    {searchResults.clients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={() => {
                          navigate('client-detail', { clientId: c.id });
                          setGlobalQuery('');
                        }}
                        className="w-full px-3 py-2.5 text-left hover:bg-light-surface-container-low flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-title text-title-sm text-light-on-surface">{c.name}</p>
                          <p className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                            {c.phone}
                          </p>
                        </div>
                        <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-light-surface-container-low text-light-primary">
                          Client
                        </span>
                      </button>
                    ))}
                    {searchResults.contracts.map((ct) => (
                      <button
                        key={ct.id}
                        type="button"
                        onMouseDown={() => {
                          navigate('contracts', { contractId: ct.id });
                          setGlobalQuery('');
                        }}
                        className="w-full px-3 py-2.5 text-left hover:bg-light-surface-container-low flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-mono text-mono-md text-light-on-surface">
                            {ct.reference}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {ct.company} · {ct.type}
                          </p>
                        </div>
                        <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-info-container text-on-info-container">
                          Contrat
                        </span>
                      </button>
                    ))}
                    {searchResults.claims.map((cl) => (
                      <button
                        key={cl.id}
                        type="button"
                        onMouseDown={() => {
                          navigate('claim-detail', { claimId: cl.id });
                          setGlobalQuery('');
                        }}
                        className="w-full px-3 py-2.5 text-left hover:bg-light-surface-container-low flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-mono text-mono-md text-light-on-surface">
                            {cl.reference}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {cl.type} · {cl.company}
                          </p>
                        </div>
                        <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                          Sinistre
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-low text-light-primary font-label text-label-md whitespace-nowrap">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                business
              </span>
              {cabinet.name}
            </span>

            {/* Help Button */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Aide"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                help
              </span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications (${unreadNotifs} non lues)`}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  notifications
                </span>
                {unreadNotifs > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-light-error text-light-on-error font-label text-label-sm tabular-nums"
                  >
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between">
                    <span className="font-headline text-title-sm text-light-on-surface">
                      Notifications
                    </span>
                    {unreadNotifs > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="font-label text-label-md text-light-secondary hover:underline"
                      >
                        Tout marquer lu
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(
                            n.targetPage,
                            n.targetPage === 'claim-detail' ? { claimId: 'clm-1' } : {}
                          );
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-light-surface-container-low flex items-start gap-2.5 ${
                          n.unread ? 'bg-light-surface-container-low/40' : ''
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            n.unread ? 'bg-light-error' : 'bg-light-outline-variant'
                          }`}
                        />
                        <div>
                          <p className="font-title text-title-sm text-light-on-surface">{n.title}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                            {n.detail}
                          </p>
                          <p className="font-body text-body-sm text-light-outline mt-1">{n.time}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low transition-colors"
              >
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-primary text-light-on-primary font-label text-label-md">
                  {initials}
                </span>
                <span className="hidden sm:flex flex-col items-start text-left">
                  <span className="font-label text-label-md text-light-on-surface leading-tight whitespace-nowrap">
                    {profile.firstName} {profile.lastName}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant leading-tight">
                    {profile.roleLabel}
                  </span>
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('settings', { initialTab: 'profil' });
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">person</span>
                    Mon profil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('settings', { initialTab: 'cabinet' });
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">settings</span>
                    Paramètres du cabinet
                  </button>
                  <div className="my-1 border-t border-light-outline-variant" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-error hover:bg-light-error-container/50 flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    Se déconnecter
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-gutter-md py-gutter-lg lg:px-gutter-lg flex flex-col gap-gutter-lg">
          {toastMessage && (
            <div
              role="status"
              className="flex items-center justify-between gap-gutter-md p-gutter-md rounded-md border border-success bg-success-container text-on-success-container"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-label-lg">{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Fermer la notification"
                className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-on-success-container/10"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Aide rapide — AssurFlow
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Retrouvez les principales fonctionnalités pour piloter votre cabinet au quotidien :
              </p>
              <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface">
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-light-primary mt-0.5">
                    group
                  </span>
                  <span>
                    <strong>Clients & Contrats :</strong> centralisez fiches particuliers/entreprises, polices et primes en FCFA.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-light-secondary mt-0.5">
                    chat
                  </span>
                  <span>
                    <strong>Échéances WhatsApp :</strong> préparez vos messages de relance et ouvrez WhatsApp en un clic.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-warning mt-0.5">
                    report_problem
                  </span>
                  <span>
                    <strong>Sinistres :</strong> suivez les statuts, pièces justificatives et relances compagnies.
                  </span>
                </li>
              </ul>
              <div className="flex justify-end pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setHelpOpen(false)}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Compris
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
