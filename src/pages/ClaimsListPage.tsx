import React, { useMemo, useState } from 'react';
import { ClaimStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { ClaimStatus, ClaimType, InsuranceCompany } from '../types';
import { parseFrDateStrict } from '../utils/productionExport';
import { getFilterableCompanyNames } from '../utils/referentials';

export const ClaimsListPage: React.FC = () => {
  const { claims, insuranceCompanies, navigate, getClientName } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ClaimType>('all');
  const [companyFilter, setCompanyFilter] = useState<'all' | InsuranceCompany>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ClaimStatus>('all');
  const [periodFilter, setPeriodFilter] = useState('all');

  const filterableCompanies = useMemo(
    () =>
      getFilterableCompanyNames(
        insuranceCompanies,
        claims.map((c) => c.company)
      ),
    [insuranceCompanies, claims]
  );

  const totalClaims = claims.length;
  const declaredCount = claims.filter((c) => c.status === 'Déclaré').length;
  const inProgressCount = claims.filter((c) => c.status === 'En cours').length;
  const waitingDocsCount = claims.filter((c) => c.status === 'En attente de pièces').length;
  const waitingInsurerCount = claims.filter(
    (c) => c.status === "En attente de l'assureur"
  ).length;
  const closedCount = claims.filter(
    (c) => c.status === 'Indemnisé' || c.status === 'Clôturé'
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims.filter((cl) => {
      const clientName = getClientName(cl.clientId).toLowerCase();
      const matchQ =
        !q ||
        cl.reference.toLowerCase().includes(q) ||
        clientName.includes(q) ||
        cl.contractRef.toLowerCase().includes(q);
      const matchT = typeFilter === 'all' || cl.type === typeFilter;
      const matchC = companyFilter === 'all' || cl.company === companyFilter;
      const matchS = statusFilter === 'all' || cl.status === statusFilter;
      let matchP = periodFilter === 'all';
      if (!matchP) {
        const dt = parseFrDateStrict(cl.incidentDate);
        if (dt) {
          const year = dt.getUTCFullYear();
          const month = dt.getUTCMonth() + 1;
          if (periodFilter === 'month') {
            matchP = year === 2026 && month === 12;
          } else if (periodFilter === 'quarter') {
            matchP = year === 2026 && month >= 10 && month <= 12;
          } else if (periodFilter === 'year') {
            matchP = year === 2026;
          }
        }
      }
      return matchQ && matchT && matchC && matchS && matchP;
    });
  }, [claims, search, typeFilter, companyFilter, statusFilter, periodFilter, getClientName]);

  return (
    <>
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Sinistres</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Centralisez et suivez les dossiers de sinistres de vos clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm self-start sm:self-auto">
          <button
            type="button"
            onClick={() => navigate('data-import', { importTarget: 'claims' })}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload_file
            </span>
            <span>Importer Excel</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('claim-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Nouveau sinistre</span>
          </button>
        </div>
      </section>

      {/* 6 KPI Cards */}
      <section
        aria-label="Indicateurs des sinistres"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total des sinistres
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {totalClaims}
          </p>
        </article>
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Dossiers déclarés
          </span>
          <p className="font-headline text-display-md-mobile text-light-primary tabular-nums">
            {declaredCount}
          </p>
        </article>
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            En cours
          </span>
          <p className="font-headline text-display-md-mobile text-info tabular-nums">
            {inProgressCount}
          </p>
        </article>
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            En attente de pièces
          </span>
          <p className="font-headline text-display-md-mobile text-warning tabular-nums">
            {waitingDocsCount}
          </p>
        </article>
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            En attente assureur
          </span>
          <p className="font-headline text-display-md-mobile text-light-secondary tabular-nums">
            {waitingInsurerCount}
          </p>
        </article>
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Dossiers clôturés
          </span>
          <p className="font-headline text-display-md-mobile text-success tabular-nums">
            {closedCount}
          </p>
        </article>
      </section>

      {/* Search & Filters */}
      <section
        aria-label="Filtres des sinistres"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm"
      >
        <label className="relative flex items-center">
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
            className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
        </label>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | ClaimType)}
          aria-label="Type de sinistre"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous types</option>
          <option value="Accident automobile">Accident automobile</option>
          <option value="Dégât des eaux">Dégât des eaux</option>
          <option value="Vol">Vol</option>
          <option value="Sinistre santé">Sinistre santé</option>
          <option value="Incendie">Incendie</option>
          <option value="Accident corporel">Accident corporel</option>
          <option value="Autre">Autre</option>
        </select>

        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value as 'all' | InsuranceCompany)}
          aria-label="Compagnie"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes compagnies</option>
          {filterableCompanies.map((comp) => (
            <option key={comp} value={comp}>
              {comp}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ClaimStatus)}
          aria-label="Statut"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous statuts</option>
          <option value="Déclaré">Déclaré</option>
          <option value="En cours">En cours</option>
          <option value="En attente de pièces">En attente de pièces</option>
          <option value="En attente de l'assureur">En attente de l&apos;assureur</option>
          <option value="Indemnisé">Indemnisé</option>
          <option value="Refusé">Refusé</option>
          <option value="Clôturé">Clôturé</option>
        </select>

        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          aria-label="Période"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes périodes</option>
          <option value="month">Ce mois</option>
          <option value="quarter">Ce trimestre</option>
          <option value="year">Cette année</option>
        </select>
      </section>

      {/* Claims Table */}
      <section
        aria-label="Tableau des sinistres"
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
                    Type de sinistre
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Contrat associé
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Compagnie
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Date sinistre
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Statut
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Dernière MÀJ
                  </th>
                  <th className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((cl) => (
                  <tr key={cl.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface">
                      <button
                        type="button"
                        onClick={() => navigate('claim-detail', { claimId: cl.id })}
                        className="hover:text-light-primary hover:underline"
                      >
                        {cl.reference}
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 font-title text-title-sm text-light-on-surface">
                      {getClientName(cl.clientId)}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {cl.type}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                      {cl.contractRef}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                      {cl.company}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {cl.incidentDate}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <ClaimStatusBadge status={cl.status} />
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {cl.lastUpdated}
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => navigate('claim-detail', { claimId: cl.id })}
                          className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          Consulter
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('claim-update', { claimId: cl.id })}
                          aria-label={`Modifier le dossier ${cl.reference}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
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
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary">
              <span className="material-symbols-outlined text-[24px]">search_off</span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucun sinistre trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Ajustez vos filtres pour retrouver vos dossiers de sinistres.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setCompanyFilter('all');
                setStatusFilter('all');
                setPeriodFilter('all');
              }}
              className="mt-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </section>
    </>
  );
};
