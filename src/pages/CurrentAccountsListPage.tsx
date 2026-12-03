import React, { useMemo, useState } from 'react';
import { CurrentAccountStatusBadge } from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import {
  BalanceSituation,
  CurrentAccount,
  CurrentAccountStatus,
  ReconciliationStatus,
} from '../types';
import {
  AccountSummaryMetrics,
  computeAccountSummary,
  downloadCsvFile,
} from '../utils/currentAccounts';

interface AccountRowData {
  account: CurrentAccount;
  summary: AccountSummaryMetrics;
}

export const CurrentAccountsListPage: React.FC = () => {
  const {
    currentAccounts,
    currentAccountOperations,
    navigate,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CurrentAccountStatus>('all');
  const [balanceFilter, setBalanceFilter] = useState<'all' | BalanceSituation>('all');
  const [reconFilter, setReconFilter] = useState<'all' | ReconciliationStatus>('all');

  const accountRows = useMemo<AccountRowData[]>(() => {
    return currentAccounts.map((account) => {
      const ops = currentAccountOperations.filter((op) => op.accountId === account.id);
      return {
        account,
        summary: computeAccountSummary(ops),
      };
    });
  }, [currentAccounts, currentAccountOperations]);

  const kpis = useMemo(() => {
    let totalOps = 0;
    let totalDueToInsurers = 0;
    let dueToCount = 0;
    let totalDueFromInsurers = 0;
    let dueFromCount = 0;
    let pendingReconCount = 0;
    let discrepancyCount = 0;

    accountRows.forEach(({ account, summary }) => {
      totalOps += summary.operationsCount;
      if (summary.situation === 'Dû à la compagnie') {
        totalDueToInsurers += summary.netBalanceAbs;
        dueToCount += 1;
      } else if (summary.situation === 'Dû par la compagnie') {
        totalDueFromInsurers += summary.netBalanceAbs;
        dueFromCount += 1;
      }
      if (account.reconciliationStatus !== 'Rapproché') {
        pendingReconCount += 1;
      }
      if (account.status === 'Écart constaté' || account.reconciliationStatus === 'Écart à examiner') {
        discrepancyCount += 1;
      }
    });

    return {
      totalCompanies: currentAccounts.length,
      totalOps,
      totalDueToInsurers,
      dueToCount,
      totalDueFromInsurers,
      dueFromCount,
      pendingReconCount,
      discrepancyCount,
    };
  }, [accountRows, currentAccounts.length]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accountRows.filter(({ account, summary }) => {
      const matchesQuery =
        !q ||
        account.company.toLowerCase().includes(q) ||
        account.accountNumber.toLowerCase().includes(q);
      const matchesPeriod =
        periodFilter === 'all' ||
        (periodFilter === 'month' && account.periodLabel === 'Novembre 2026') ||
        (periodFilter === 'quarter' && account.quarter === 'T4 2026') ||
        (periodFilter === 'year' && account.year === '2026');
      const matchesStatus = statusFilter === 'all' || account.status === statusFilter;
      const matchesBalance =
        balanceFilter === 'all' || summary.situation === balanceFilter;
      const matchesRecon =
        reconFilter === 'all' || account.reconciliationStatus === reconFilter;

      return (
        matchesQuery &&
        matchesPeriod &&
        matchesStatus &&
        matchesBalance &&
        matchesRecon
      );
    });
  }, [accountRows, query, periodFilter, statusFilter, balanceFilter, reconFilter]);

  const resetFilters = () => {
    setQuery('');
    setPeriodFilter('all');
    setStatusFilter('all');
    setBalanceFilter('all');
    setReconFilter('all');
  };

  const handleExportAccount = ({ account, summary }: AccountRowData) => {
    const ops = currentAccountOperations.filter((op) => op.accountId === account.id);
    const rows: string[][] = [
      ['Compagnie', 'Numéro de compte', 'Période', 'Rubrique CIMA', 'Pièce', 'Date', 'Libellé', 'Débit (FCFA)', 'Crédit (FCFA)', 'Observations'],
      ...ops.map((op) => [
        account.company,
        account.accountNumber,
        account.periodLabel,
        op.rubrique,
        op.pieceNumber,
        op.date,
        op.label,
        String(op.debitFcfa),
        String(op.creditFcfa),
        op.observations,
      ]),
      [
        account.company,
        account.accountNumber,
        account.periodLabel,
        'TOTAL / SOLDE EXIGIBLE',
        '',
        account.periodEnd,
        summary.situation,
        String(summary.totalDebit),
        String(summary.totalCredit),
        `${summary.netBalanceAbs} FCFA (${summary.directionLetter})`,
      ],
    ];
    downloadCsvFile(`compte_courant_${account.accountNumber.toLowerCase()}.csv`, rows);
    showToast(`Export CSV généré pour ${account.company}.`);
  };

  const defaultTargetAccountId =
    filteredRows[0]?.account.id ?? currentAccounts[0]?.id ?? 'cc-sunu';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Comptes courants
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-light-primary font-label text-label-sm whitespace-nowrap">
              Article 559 Code CIMA
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Suivez les opérations financières et les soldes de vos compagnies partenaires.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() =>
              navigate('current-account-reconciliation', {
                accountId: defaultTargetAccountId,
              })
            }
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              compare_arrows
            </span>
            <span>Voir les rapprochements</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('current-account-detail', {
                accountId: defaultTargetAccountId,
                focusNewOperation: true,
              })
            }
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Nouvelle opération</span>
          </button>
        </div>
      </section>

      {/* 5 KPI Cards */}
      <section
        aria-label="Indicateurs des comptes courants"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Compagnies partenaires
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {kpis.totalCompanies}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Comptes actifs · Saisie manuelle
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Opérations du mois
          </span>
          <p className="font-headline text-display-md-mobile text-light-primary tabular-nums">
            {kpis.totalOps}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Novembre 2026
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total dû aux compagnies
          </span>
          <p className="font-headline text-headline-md text-warning tabular-nums">
            {formatFcfa(kpis.totalDueToInsurers)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Soldes créditeurs ({kpis.dueToCount} compte{kpis.dueToCount > 1 ? 's' : ''})
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total dû par les compagnies
          </span>
          <p className="font-headline text-headline-md text-light-secondary tabular-nums">
            {formatFcfa(kpis.totalDueFromInsurers)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Soldes débiteurs ({kpis.dueFromCount} compte{kpis.dueFromCount > 1 ? 's' : ''})
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            En attente de rapprochement
          </span>
          <p className="font-headline text-display-md-mobile text-light-error tabular-nums">
            {kpis.pendingReconCount}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Dont {kpis.discrepancyCount} écart{kpis.discrepancyCount > 1 ? 's' : ''} constaté
            {kpis.discrepancyCount > 1 ? 's' : ''}
          </span>
        </article>
      </section>

      {/* Search & Filters */}
      <section
        aria-label="Filtres des comptes courants"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm"
      >
        <label className="relative flex items-center">
          <span className="sr-only">Rechercher par compagnie</span>
          <span
            className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une compagnie..."
            className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
        </label>

        <select
          aria-label="Période"
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes périodes</option>
          <option value="month">Mois : Novembre 2026</option>
          <option value="quarter">Trimestre : T4 2026</option>
          <option value="year">Année : 2026</option>
        </select>

        <select
          aria-label="Statut du compte"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CurrentAccountStatus)}
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous statuts</option>
          <option value="À jour">À jour</option>
          <option value="En attente de rapprochement">En attente de rapprochement</option>
          <option value="Écart constaté">Écart constaté</option>
          <option value="En attente de validation">En attente de validation</option>
          <option value="Validé">Validé</option>
        </select>

        <select
          aria-label="Situation du solde"
          value={balanceFilter}
          onChange={(e) => setBalanceFilter(e.target.value as 'all' | BalanceSituation)}
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes situations</option>
          <option value="Dû à la compagnie">Dû à la compagnie</option>
          <option value="Dû par la compagnie">Dû par la compagnie</option>
          <option value="Solde nul">Solde nul</option>
        </select>

        <select
          aria-label="État du rapprochement"
          value={reconFilter}
          onChange={(e) =>
            setReconFilter(e.target.value as 'all' | ReconciliationStatus)
          }
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous rapprochements</option>
          <option value="Rapproché">Rapproché</option>
          <option value="À rapprocher">À rapprocher</option>
          <option value="Écart à examiner">Écart à examiner</option>
        </select>
      </section>

      {/* Accounts Table */}
      <section
        aria-label="Tableau des comptes courants"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left border-collapse">
            <thead>
              <tr className="bg-light-surface border-b border-light-outline-variant">
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Compagnie d&apos;assurance
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Période
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Opérations
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Total débit
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Total crédit
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Solde
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Situation
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Dernière MÀJ
                </th>
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredRows.map((row) => {
                const { account, summary } = row;
                const balanceTone =
                  summary.situation === 'Dû à la compagnie'
                    ? 'text-warning'
                    : summary.situation === 'Dû par la compagnie'
                      ? 'text-light-secondary'
                      : 'text-light-on-surface';

                return (
                  <tr
                    key={account.id}
                    className="hover:bg-light-surface-container-low transition-colors"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          navigate('current-account-detail', { accountId: account.id })
                        }
                        className="flex flex-col text-left group"
                      >
                        <span className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary group-hover:underline">
                          {account.company}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Compte N° {account.accountNumber}
                        </span>
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {account.periodLabel}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums">
                      {summary.operationsCount}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatFcfa(summary.totalDebit)}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatFcfa(summary.totalCredit)}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right whitespace-nowrap">
                      <div className="flex flex-col items-end">
                        <span className={`font-mono text-mono-md font-semibold tabular-nums ${balanceTone}`}>
                          {formatFcfa(summary.netBalanceAbs)}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {summary.situation}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 whitespace-nowrap">
                      <CurrentAccountStatusBadge status={account.status} />
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {account.lastUpdated}
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('current-account-detail', { accountId: account.id })
                          }
                          className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap"
                        >
                          Consulter
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('current-account-detail', {
                              accountId: account.id,
                              focusNewOperation: true,
                            })
                          }
                          title="Ajouter une opération"
                          aria-label={`Ajouter une opération pour ${account.company}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            add
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('current-account-reconciliation', {
                              accountId: account.id,
                            })
                          }
                          title="Effectuer un rapprochement"
                          aria-label={`Rapprocher ${account.company}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-secondary hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            compare_arrows
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportAccount(row)}
                          title="Exporter le compte"
                          aria-label={`Exporter ${account.company}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            download
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Empty State */}
        {filteredRows.length === 0 && (
          <div className="p-gutter-xl text-center flex flex-col items-center justify-center gap-gutter-sm border-t border-light-outline-variant">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                account_balance_wallet
              </span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucune opération enregistrée
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md text-pretty">
              Aucun compte courant ne correspond aux filtres sélectionnés, ou votre cabinet
              n&apos;a pas encore saisi d&apos;opérations pour cette période.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm mt-2">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Réinitialiser les filtres
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate('current-account-detail', {
                    accountId: currentAccounts[0]?.id ?? 'cc-sunu',
                    focusNewOperation: true,
                  })
                }
                className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span>Enregistrer une opération</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
