import React from 'react';
import { BrandLogo } from './BrandLogo';

export type PreviewTabId =
  | 'dashboard'
  | 'clients'
  | 'contracts'
  | 'claims'
  | 'current-accounts';

const SIDEBAR_ITEMS: { id: PreviewTabId | 'renewals' | 'documents' | 'reports' | 'settings'; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: 'dashboard' },
  { id: 'clients', label: 'Clients', icon: 'group' },
  { id: 'contracts', label: 'Contrats', icon: 'description' },
  { id: 'renewals', label: 'Échéances', icon: 'event_upcoming' },
  { id: 'claims', label: 'Sinistres', icon: 'report_problem' },
  { id: 'current-accounts', label: 'Comptes courants', icon: 'account_balance_wallet' },
  { id: 'documents', label: 'Documents', icon: 'folder_open' },
  { id: 'reports', label: 'Rapports', icon: 'bar_chart' },
  { id: 'settings', label: 'Paramètres', icon: 'settings' },
];

interface AssurFlowPreviewFrameProps {
  activeTab: PreviewTabId;
  compact?: boolean;
  onSelectTab?: (tab: PreviewTabId) => void;
}

export const AssurFlowPreviewFrame: React.FC<AssurFlowPreviewFrameProps> = ({
  activeTab,
  compact = false,
  onSelectTab,
}) => {
  const interactiveTabs: PreviewTabId[] = [
    'dashboard',
    'clients',
    'contracts',
    'claims',
    'current-accounts',
  ];

  const isClickable = (id: string): id is PreviewTabId =>
    Boolean(onSelectTab) && interactiveTabs.includes(id as PreviewTabId);

  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
      {/* Top Workspace Title Strip */}
      <div className="px-4 py-2.5 bg-light-surface border-b border-light-outline-variant flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
          <span className="font-headline text-title-sm text-light-primary whitespace-nowrap">
            AssurFlow
          </span>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap truncate">
          Cabinet Teranga Assurances · Dakar Plateau
        </span>
      </div>

      {/* App Shell Frame */}
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[360px]">
        {/* Mini Sidebar */}
        <aside
          aria-label="Menu aperçu"
          className="hidden md:flex md:col-span-4 lg:col-span-3 bg-light-surface-container-lowest border-r border-light-outline-variant p-2.5 flex-col justify-between gap-3"
        >
          <div className="flex flex-col gap-0.5">
            {SIDEBAR_ITEMS.map((item) => {
              const active = item.id === activeTab;
              const targetTab = isClickable(item.id) ? item.id : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!targetTab}
                  onClick={() => {
                    if (targetTab && onSelectTab) onSelectTab(targetTab);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left font-label text-label-sm transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : targetTab
                        ? 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface cursor-pointer'
                        : 'text-light-on-surface-variant/80 cursor-default'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-2 rounded bg-light-surface border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-on-surface truncate">
              Teranga Assurances
            </p>
            <p className="font-body text-[11px] text-light-on-surface-variant truncate">
              Espace démonstration
            </p>
          </div>
        </aside>

        {/* Main Screen Preview */}
        <div
          className={`md:col-span-8 lg:col-span-9 bg-light-surface p-3.5 sm:p-4 flex flex-col gap-3 ${
            compact ? '' : 'min-h-[380px]'
          }`}
        >
          {activeTab === 'dashboard' && <DashboardScreenPreview compact={compact} />}
          {activeTab === 'clients' && <ClientsScreenPreview />}
          {activeTab === 'contracts' && <ContractsScreenPreview />}
          {activeTab === 'claims' && <ClaimsScreenPreview />}
          {activeTab === 'current-accounts' && <CurrentAccountsScreenPreview />}
        </div>
      </div>
    </div>
  );
};

const DashboardScreenPreview: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-headline text-title-md text-light-on-surface">
          Tableau de bord
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Aperçu de l&apos;activité du cabinet
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap">
          + Client
        </span>
        <span className="px-2.5 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap">
          + Contrat
        </span>
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5">
        <span className="font-label text-label-sm text-light-on-surface-variant block">
          Total clients
        </span>
        <span className="font-headline text-title-lg text-light-on-surface tabular-nums">
          148
        </span>
      </div>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5">
        <span className="font-label text-label-sm text-light-on-surface-variant block">
          Contrats actifs
        </span>
        <span className="font-headline text-title-lg text-light-on-surface tabular-nums">
          312
        </span>
      </div>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5">
        <span className="font-label text-label-sm text-light-on-surface-variant block">
          Échéances proches
        </span>
        <span className="font-headline text-title-lg text-warning tabular-nums">
          18
        </span>
      </div>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5">
        <span className="font-label text-label-sm text-light-on-surface-variant block">
          Sinistres en cours
        </span>
        <span className="font-headline text-title-lg text-info tabular-nums">
          11
        </span>
      </div>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
      <div className="px-3 py-2 border-b border-light-outline-variant flex items-center justify-between">
        <span className="font-title text-title-sm text-light-on-surface">
          Prochaines échéances
        </span>
        <span className="font-label text-label-sm text-light-secondary">
          30 prochains jours
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="px-3 py-1.5 whitespace-nowrap">Client</th>
              <th className="px-3 py-1.5 whitespace-nowrap">Compagnie</th>
              <th className="px-3 py-1.5 whitespace-nowrap">Échéance</th>
              <th className="px-3 py-1.5 whitespace-nowrap">Relance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Ibrahima Fall
              </td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                SUNU Assurances
              </td>
              <td className="px-3 py-2 tabular-nums whitespace-nowrap">06/12/2026</td>
              <td className="px-3 py-2 text-warning font-medium whitespace-nowrap">
                À relancer
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Aminata Ndiaye
              </td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                AXA Sénégal
              </td>
              <td className="px-3 py-2 tabular-nums whitespace-nowrap">11/12/2026</td>
              <td className="px-3 py-2 text-info font-medium whitespace-nowrap">
                Relance préparée
              </td>
            </tr>
            {!compact && (
              <tr>
                <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                  Mamadou Diop
                </td>
                <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                  NSIA Assurances
                </td>
                <td className="px-3 py-2 tabular-nums whitespace-nowrap">18/12/2026</td>
                <td className="px-3 py-2 text-success font-medium whitespace-nowrap">
                  Relancé
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  </>
);

const ClientsScreenPreview: React.FC = () => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-headline text-title-md text-light-on-surface">
          Gestion des clients
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Particuliers, entreprises et historique complet des assurés
        </p>
      </div>
      <span className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap">
        + Nouveau client
      </span>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5 flex flex-wrap items-center gap-2">
      <span className="font-body text-body-sm text-light-outline flex-1 min-w-[140px]">
        Rechercher par nom, téléphone ou e-mail...
      </span>
      <span className="font-label text-label-sm text-light-on-surface-variant px-2 py-1 rounded bg-light-surface border border-light-outline-variant">
        Tous types
      </span>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="px-3 py-2 whitespace-nowrap">Assuré</th>
              <th className="px-3 py-2 whitespace-nowrap">Catégorie</th>
              <th className="px-3 py-2 whitespace-nowrap">Localisation</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Contrats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Ibrahima Fall
              </td>
              <td className="px-3 py-2 text-light-primary whitespace-nowrap">Particulier</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Almadies, Dakar
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">2</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Teranga Logistique SARL
              </td>
              <td className="px-3 py-2 text-info whitespace-nowrap">Entreprise</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Plateau, Dakar
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">4</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Aminata Ndiaye
              </td>
              <td className="px-3 py-2 text-light-primary whitespace-nowrap">Particulier</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Mermoz, Dakar
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">1</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                Ousmane Sarr
              </td>
              <td className="px-3 py-2 text-light-primary whitespace-nowrap">Particulier</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Sacré-Cœur, Dakar
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">2</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </>
);

const ContractsScreenPreview: React.FC = () => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-headline text-title-md text-light-on-surface">
          Gestion des contrats
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Polices enregistrées, compagnies partenaires et primes en FCFA
        </p>
      </div>
      <span className="px-2.5 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap">
        + Ajouter un contrat
      </span>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="px-3 py-2 whitespace-nowrap">Référence</th>
              <th className="px-3 py-2 whitespace-nowrap">Compagnie</th>
              <th className="px-3 py-2 whitespace-nowrap">Branche</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Prime annuelle</th>
              <th className="px-3 py-2 whitespace-nowrap">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                SN-AUTO-2026-032
              </td>
              <td className="px-3 py-2 whitespace-nowrap">SUNU Assurances</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Automobile
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                385 000 FCFA
              </td>
              <td className="px-3 py-2 text-warning font-medium whitespace-nowrap">
                À renouveler
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                AXA-HAB-2026-052
              </td>
              <td className="px-3 py-2 whitespace-nowrap">AXA Sénégal</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Habitation
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                245 000 FCFA
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">Actif</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                NSIA-MRP-2025-048
              </td>
              <td className="px-3 py-2 whitespace-nowrap">NSIA Assurances</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Multirisque pro
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                1 450 000 FCFA
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">Actif</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                ASK-RC-2026-019
              </td>
              <td className="px-3 py-2 whitespace-nowrap">Askia Assurances</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Responsabilité civile
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                620 000 FCFA
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">Actif</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </>
);

const ClaimsScreenPreview: React.FC = () => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-headline text-title-md text-light-on-surface">
          Gestion des sinistres
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Déclaration, pièces attendues et suivi des relances assureurs
        </p>
      </div>
      <span className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap">
        + Déclarer un sinistre
      </span>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="px-3 py-2 whitespace-nowrap">Dossier</th>
              <th className="px-3 py-2 whitespace-nowrap">Assuré</th>
              <th className="px-3 py-2 whitespace-nowrap">Nature</th>
              <th className="px-3 py-2 whitespace-nowrap">Statut</th>
              <th className="px-3 py-2 whitespace-nowrap">Prochaine relance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                SIN-2026-034
              </td>
              <td className="px-3 py-2 font-medium whitespace-nowrap">Ibrahima Fall</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Accident automobile
              </td>
              <td className="px-3 py-2 text-warning font-medium whitespace-nowrap">
                En attente de pièces
              </td>
              <td className="px-3 py-2 tabular-nums whitespace-nowrap">05/12/2026</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                SIN-2026-036
              </td>
              <td className="px-3 py-2 font-medium whitespace-nowrap">Ousmane Sarr</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Vol
              </td>
              <td className="px-3 py-2 text-info font-medium whitespace-nowrap">
                En attente assureur
              </td>
              <td className="px-3 py-2 tabular-nums whitespace-nowrap">08/12/2026</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-mono text-light-on-surface whitespace-nowrap">
                SIN-2026-029
              </td>
              <td className="px-3 py-2 font-medium whitespace-nowrap">Aminata Ndiaye</td>
              <td className="px-3 py-2 text-light-on-surface-variant whitespace-nowrap">
                Dégât des eaux
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">
                Indemnisé
              </td>
              <td className="px-3 py-2 tabular-nums whitespace-nowrap">—</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </>
);

const CurrentAccountsScreenPreview: React.FC = () => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-headline text-title-md text-light-on-surface">
          Comptes courants · Article 559 Code CIMA
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Tenue par compagnie, rapprochement des relevés et validation trimestrielle
        </p>
      </div>
      <span className="px-2.5 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap">
        Rapprochement
      </span>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="px-3 py-2 whitespace-nowrap">Compagnie</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Débit</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Crédit</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Solde</th>
              <th className="px-3 py-2 whitespace-nowrap">Rapprochement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                SUNU Assurances
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                3 420 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                8 950 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-warning font-medium whitespace-nowrap">
                5 530 000 (C)
              </td>
              <td className="px-3 py-2 text-warning font-medium whitespace-nowrap">
                À rapprocher
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                AXA Assurances
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                6 180 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                4 820 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-light-secondary font-medium whitespace-nowrap">
                1 360 000 (D)
              </td>
              <td className="px-3 py-2 text-light-error font-medium whitespace-nowrap">
                Écart à examiner
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                NSIA Assurances
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                2 150 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                5 640 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-warning font-medium whitespace-nowrap">
                3 490 000 (C)
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">
                Rapproché
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-light-on-surface whitespace-nowrap">
                ASKIA Assurances
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                1 840 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                1 840 000 FCFA
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                0 FCFA
              </td>
              <td className="px-3 py-2 text-success font-medium whitespace-nowrap">
                Validé T4
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </>
);
