import React, { useState } from 'react';
import { ClaimStatusBadge, RenewalStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { parseFrDateStrict } from '../utils/productionExport';

export const DashboardPage: React.FC = () => {
  const { clients, contracts, claims, activities, navigate, getClientName } = useApp();
  const [period, setPeriod] = useState('today');

  const refDate = parseFrDateStrict('02/12/2026')!;
  const newClientsInPeriod = clients.filter((c) => {
    const dt = parseFrDateStrict(c.createdAt);
    if (!dt) return false;
    const diffDays = Math.round((refDate.getTime() - dt.getTime()) / 86400000);
    if (period === 'today') return diffDays === 0;
    if (period === '30d') return diffDays >= 0 && diffDays <= 30;
    return diffDays >= 0 && diffDays <= 90;
  }).length;

  const activeContractsList = contracts.filter(
    (c) => c.status === 'Actif' || c.status === 'À renouveler'
  );
  const activePortfolioPct =
    contracts.length > 0
      ? Math.round((activeContractsList.length / contracts.length) * 100)
      : 0;

  const upcomingRenewalsList = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 30
  );
  const urgentRenewalsCount = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 7
  ).length;

  const activeClaimsList = claims.filter(
    (c) => c.status !== 'Indemnisé' && c.status !== 'Refusé' && c.status !== 'Clôturé'
  );
  const insurerWaitingCount = activeClaimsList.filter(
    (c) => c.status === "En attente de l'assureur"
  ).length;
  const pendingDocsDisplay = claims.filter(
    (c) => c.status === 'En attente de pièces'
  ).length;

  const totalClientsDisplay = clients.length;
  const activeContractsDisplay = activeContractsList.length;
  const upcomingRenewalsDisplay = upcomingRenewalsList.length;
  const activeClaimsDisplay = activeClaimsList.length;

  const upcomingContracts = upcomingRenewalsList
    .slice()
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 5);

  const recentClaims = claims.slice(0, 3);

  const activityToneClass = (tone: string) => {
    switch (tone) {
      case 'success':
        return 'bg-success-container text-on-success-container';
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      case 'info':
        return 'bg-info-container text-on-info-container';
      case 'secondary':
        return 'bg-light-secondary-container text-light-on-secondary-container';
      default:
        return 'bg-light-surface-container-low text-light-primary';
    }
  };

  return (
    <>
      {/* Page Header & Quick Actions */}
      <section className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Tableau de bord
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Voici un aperçu de votre activité aujourd&apos;hui.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {/* Period selector */}
          <label className="inline-flex items-center">
            <span className="sr-only">Sélectionner une période</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="today">Aujourd&apos;hui · 02/12/2026</option>
              <option value="30d">30 derniers jours</option>
              <option value="quarter">Ce trimestre</option>
            </select>
          </label>

          {/* 3 Primary Quick Actions */}
          <button
            type="button"
            onClick={() => navigate('client-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span>Ajouter un client</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('contract-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-secondary text-light-on-secondary rounded font-label text-label-lg transition-colors hover:bg-brand-teal whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              note_add
            </span>
            <span>Ajouter un contrat</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('claim-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg transition-colors hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span
              className="material-symbols-outlined text-[18px] text-warning"
              aria-hidden="true"
            >
              report_problem
            </span>
            <span>Déclarer un sinistre</span>
          </button>
        </div>
      </section>

      {/* 5 Primary KPI Cards */}
      <section
        aria-label="Indicateurs principaux"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-gutter-md items-stretch"
      >
        <article
          onClick={() => navigate('clients')}
          className="cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/50 rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total clients
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-primary shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                group
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {totalClientsDisplay}
            </p>
            <p className="font-label text-label-md text-success mt-1">
              +{newClientsInPeriod}{' '}
              {period === 'today'
                ? "aujourd'hui"
                : period === '30d'
                  ? 'sur 30 jours'
                  : 'ce trimestre'}
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('contracts')}
          className="cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/50 rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats actifs
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                description
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {activeContractsDisplay}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {activePortfolioPct} % du portefeuille ({contracts.length} au total)
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('renewals')}
          className="cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/50 rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Échéances proches
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-warning-container text-on-warning-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_upcoming
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {upcomingRenewalsDisplay}
            </p>
            <p className="font-label text-label-md text-light-error mt-1 tabular-nums">
              {urgentRenewalsCount} urgent{urgentRenewalsCount > 1 ? 's' : ''} (J-7)
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('claims')}
          className="cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/50 rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Sinistres en cours
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-info-container text-on-info-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                pending_actions
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {activeClaimsDisplay}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {insurerWaitingCount} chez l&apos;assureur
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate('claims')}
          className="cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/50 rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Pièces attendues
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-error-container text-light-on-error-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                folder_off
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {pendingDocsDisplay}
            </p>
            <p className="font-label text-label-md text-warning mt-1">
              Action client requise
            </p>
          </div>
        </article>
      </section>

      {/* Section: Prochaines échéances */}
      <section
        aria-labelledby="section-echeances-title"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h2
              id="section-echeances-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Prochaines échéances
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Contrats arrivant à expiration dans les 30 prochains jours
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('renewals')}
            className="inline-flex items-center gap-1 font-label text-label-lg text-light-secondary hover:underline self-start sm:self-auto"
          >
            <span>Voir toutes les échéances</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="bg-light-surface border-b border-light-outline-variant">
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Client
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Référence contrat
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Compagnie
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Date d&apos;échéance
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Jours restants
                </th>
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  Statut de relance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {upcomingContracts.map((ct) => {
                const isUrgent = ct.daysRemaining <= 7;
                const isMid = ct.daysRemaining > 7 && ct.daysRemaining <= 15;
                return (
                  <tr
                    key={ct.id}
                    onClick={() => navigate('renewals')}
                    className="hover:bg-light-surface-container-low transition-colors cursor-pointer"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                      {getClientName(ct.clientId)}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                      {ct.reference}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                      {ct.company}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {ct.endDate}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      {isUrgent ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md tabular-nums">
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-light-error shrink-0"
                            aria-hidden="true"
                          />
                          <span>{ct.daysRemaining} jours</span>
                        </span>
                      ) : isMid ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md tabular-nums">
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-warning shrink-0"
                            aria-hidden="true"
                          />
                          <span>{ct.daysRemaining} jours</span>
                        </span>
                      ) : (
                        <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                          {ct.daysRemaining} jours
                        </span>
                      )}
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                      <RenewalStatusBadge status={ct.renewalStatus} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Lower Two-Column Grid: Derniers sinistres + Activité récente */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Derniers sinistres (7 cols) */}
        <section
          aria-labelledby="section-sinistres-title"
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col"
        >
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div>
              <h2
                id="section-sinistres-title"
                className="font-headline text-title-lg text-light-on-surface"
              >
                Derniers sinistres
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Dossiers récemment enregistrés ou mis à jour
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('claims')}
              className="inline-flex items-center gap-1 font-label text-label-lg text-light-secondary hover:underline whitespace-nowrap"
            >
              <span>Tous les sinistres</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Référence
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Client
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Date
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Statut
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {recentClaims.map((cl) => (
                  <tr
                    key={cl.id}
                    onClick={() => navigate('claim-detail', { claimId: cl.id })}
                    className="hover:bg-light-surface-container-low transition-colors cursor-pointer"
                  >
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface">
                      {cl.reference}
                    </td>
                    <td className="px-gutter-md py-3.5 font-title text-title-sm text-light-on-surface">
                      {getClientName(cl.clientId)}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {cl.type}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {cl.incidentDate}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <ClaimStatusBadge status={cl.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Activité récente (5 cols) */}
        <section
          aria-labelledby="section-activite-title"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div>
            <h2
              id="section-activite-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Activité récente
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Dernières opérations du cabinet
            </p>
          </div>

          <ul className="flex flex-col divide-y divide-light-outline-variant">
            {activities.slice(0, 5).map((act) => (
              <li key={act.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                <span
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-full shrink-0 mt-0.5 ${activityToneClass(
                    act.tone
                  )}`}
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    {act.icon}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-body text-body-md text-light-on-surface text-pretty">
                    {act.title}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {act.meta}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
};
