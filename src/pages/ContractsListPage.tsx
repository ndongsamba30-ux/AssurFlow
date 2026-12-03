import React, { useMemo, useState } from 'react';
import { ContractStatusBadge } from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import { SEED_CONTRACTS } from '../data/seedData';
import { Contract, ContractStatus, ContractType, InsuranceCompany } from '../types';

export const ContractsListPage: React.FC = () => {
  const {
    contracts,
    navParams,
    navigate,
    getClientName,
    updateContract,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState<'all' | InsuranceCompany>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ContractType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContractStatus>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | '30j' | '60j' | 'expired'>('all');
  const [pageIdx, setPageIdx] = useState(1);

  const [consultContract, setConsultContract] = useState<Contract | null>(() =>
    navParams.contractId
      ? contracts.find((c) => c.id === navParams.contractId) ?? null
      : null
  );
  const [editContract, setEditContract] = useState<Contract | null>(null);
  const [editStatus, setEditStatus] = useState<ContractStatus>('Actif');
  const [editPremium, setEditPremium] = useState('');
  const [editEndDate, setEditEndDate] = useState('');

  const delta = contracts.length - SEED_CONTRACTS.length;
  const totalCount = 330 + delta;
  const activeCount = 312 + delta;
  const upcomingCount =
    14 + contracts.filter((c) => c.daysRemaining >= 0 && c.daysRemaining <= 30).length;
  const expiredCount = 11 + contracts.filter((c) => c.status === 'Expiré').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((ct) => {
      const clientName = getClientName(ct.clientId).toLowerCase();
      const matchQ =
        !q ||
        ct.reference.toLowerCase().includes(q) ||
        clientName.includes(q) ||
        ct.company.toLowerCase().includes(q);
      const matchC = companyFilter === 'all' || ct.company === companyFilter;
      const matchT = typeFilter === 'all' || ct.type === typeFilter;
      const matchS = statusFilter === 'all' || ct.status === statusFilter;
      const matchP =
        periodFilter === 'all' ||
        (periodFilter === '30j' && ct.daysRemaining >= 0 && ct.daysRemaining <= 30) ||
        (periodFilter === '60j' && ct.daysRemaining >= 0 && ct.daysRemaining <= 60) ||
        (periodFilter === 'expired' && (ct.status === 'Expiré' || ct.daysRemaining < 0));
      return matchQ && matchC && matchT && matchS && matchP;
    });
  }, [
    contracts,
    search,
    companyFilter,
    typeFilter,
    statusFilter,
    periodFilter,
    getClientName,
  ]);

  const resetFilters = () => {
    setSearch('');
    setCompanyFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setPeriodFilter('all');
  };

  const openEdit = (ct: Contract) => {
    setEditContract(ct);
    setEditStatus(ct.status);
    setEditPremium(String(ct.premiumFcfa));
    setEditEndDate(ct.endDate);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContract) return;
    const numeric = Number(editPremium.replace(/\s+/g, '')) || editContract.premiumFcfa;
    updateContract(editContract.id, {
      status: editStatus,
      premiumFcfa: numeric,
      endDate: editEndDate.trim() || editContract.endDate,
    });
    showToast(`Contrat ${editContract.reference} mis à jour.`);
    setEditContract(null);
  };

  return (
    <>
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Contrats</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Retrouvez et gérez l&apos;ensemble des contrats de votre portefeuille.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('contract-new')}
          className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 self-start sm:self-auto whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Ajouter un contrat</span>
        </button>
      </section>

      {/* 4 KPI Cards */}
      <section
        aria-label="Indicateurs des contrats"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total des contrats
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-primary shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                folder_copy
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {totalCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Toutes compagnies confondues
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats actifs
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                verified
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {activeCount}
            </p>
            <p className="font-label text-label-md text-success mt-1">
              En cours de validité
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Échéances prochaines
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-warning-container text-on-warning-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_upcoming
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {upcomingCount}
            </p>
            <p className="font-label text-label-md text-warning mt-1">
              Dans les 30 prochains jours
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats expirés
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-error-container text-light-on-error-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_busy
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {expiredCount}
            </p>
            <p className="font-label text-label-md text-light-error mt-1">À régulariser</p>
          </div>
        </article>
      </section>

      {/* Search & Filters Toolbar */}
      <section
        aria-label="Recherche et filtres des contrats"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
          <label className="relative flex items-center sm:col-span-2 lg:col-span-1">
            <span className="sr-only">Rechercher par référence ou client</span>
            <span
              className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Référence ou client..."
              className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value as 'all' | InsuranceCompany)}
            aria-label="Compagnie d'assurance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Toutes compagnies</option>
            <option value="AXA Sénégal">AXA Sénégal</option>
            <option value="NSIA Assurances">NSIA Assurances</option>
            <option value="SUNU Assurances">SUNU Assurances</option>
            <option value="Allianz Sénégal">Allianz Sénégal</option>
            <option value="Sonam">Sonam</option>
            <option value="Askia Assurances">Askia Assurances</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ContractType)}
            aria-label="Type d'assurance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Tous types</option>
            <option value="Automobile">Automobile</option>
            <option value="Santé">Santé</option>
            <option value="Habitation">Habitation</option>
            <option value="Multirisque pro">Multirisque pro</option>
            <option value="Responsabilité civile">Responsabilité civile</option>
            <option value="Autre">Autre</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ContractStatus)}
            aria-label="Statut"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Tous statuts</option>
            <option value="Actif">Actif</option>
            <option value="À renouveler">À renouveler</option>
            <option value="Expiré">Expiré</option>
            <option value="Suspendu">Suspendu</option>
          </select>

          <select
            value={periodFilter}
            onChange={(e) =>
              setPeriodFilter(e.target.value as 'all' | '30j' | '60j' | 'expired')
            }
            aria-label="Période d'échéance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Toutes échéances</option>
            <option value="30j">Dans les 30 jours</option>
            <option value="60j">Dans les 60 jours</option>
            <option value="expired">Expirés</option>
          </select>
        </div>
      </section>

      {/* Contracts Table */}
      <section
        aria-label="Tableau des contrats"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Référence
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Client
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Compagnie
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Type
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Date début
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Échéance
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Prime (FCFA)
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Statut
                  </th>
                  <th className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((ct) => (
                  <tr
                    key={ct.id}
                    className="hover:bg-light-surface-container-low transition-colors"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface">
                      {ct.reference}
                    </td>
                    <td className="px-gutter-md py-3.5 font-title text-title-sm text-light-on-surface">
                      <button
                        type="button"
                        onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                        className="hover:text-light-primary hover:underline text-left"
                      >
                        {getClientName(ct.clientId)}
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                      {ct.company}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {ct.type}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {ct.startDate}
                    </td>
                    <td
                      className={`px-gutter-md py-3.5 font-body text-body-md tabular-nums ${
                        ct.status === 'Expiré'
                          ? 'text-light-error'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {ct.endDate}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {formatFcfa(ct.premiumFcfa)}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <ContractStatusBadge status={ct.status} />
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => setConsultContract(ct)}
                          className="inline-flex items-center px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          Consulter
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(ct)}
                          aria-label={`Modifier le contrat ${ct.reference}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                          aria-label={`Voir la fiche de ${getClientName(ct.clientId)}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            person
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-gutter-lg py-section text-center flex flex-col items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary mx-auto">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                search_off
              </span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucun contrat trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              Aucun contrat ne correspond à vos critères actuels.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-gutter-md lg:px-gutter-lg py-3 border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Page {pageIdx} sur 55
          </span>
          <div className="inline-flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={pageIdx <= 1}
              onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-md ${
                pageIdx <= 1
                  ? 'bg-light-surface-variant text-light-on-surface-variant cursor-not-allowed'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Précédent
            </button>
            <button
              type="button"
              onClick={() => setPageIdx((p) => Math.min(55, p + 1))}
              className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
            >
              Suivant
            </button>
          </div>
        </div>
      </section>

      {/* Consult Contract Modal */}
      {consultContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {consultContract.reference}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {getClientName(consultContract.clientId)} · {consultContract.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConsultContract(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                <div className="px-4 py-2.5 flex justify-between">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Type</dt>
                  <dd className="font-body text-body-md text-light-on-surface">{consultContract.type}</dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Période</dt>
                  <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                    {consultContract.startDate} → {consultContract.endDate}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Prime annuelle</dt>
                  <dd className="font-title text-title-sm text-light-on-surface tabular-nums">
                    {formatFcfa(consultContract.premiumFcfa)}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Paiement</dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {consultContract.paymentMethod ?? 'Virement bancaire'}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Garanties / Détails</dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {consultContract.additionalInfo || 'Conditions standard'}
                  </dd>
                </div>
              </dl>
              <div className="flex justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    const cid = consultContract.clientId;
                    setConsultContract(null);
                    navigate('client-detail', { clientId: cid });
                  }}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
                >
                  Fiche client
                </button>
                <button
                  type="button"
                  onClick={() => setConsultContract(null)}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Contract Modal */}
      {editContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Modifier {editContract.reference}
              </h2>
              <button
                type="button"
                onClick={() => setEditContract(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Statut</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ContractStatus)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="Actif">Actif</option>
                  <option value="À renouveler">À renouveler</option>
                  <option value="Expiré">Expiré</option>
                  <option value="Suspendu">Suspendu</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Date d&apos;échéance
                </span>
                <input
                  type="text"
                  value={editEndDate}
                  onChange={(e) => setEditEndDate(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Montant de la prime (FCFA)
                </span>
                <input
                  type="text"
                  value={editPremium}
                  onChange={(e) => setEditPremium(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setEditContract(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
