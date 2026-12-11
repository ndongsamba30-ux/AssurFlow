import React, { useMemo, useState } from 'react';
import { CurrentAccountStatusBadge } from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import { CurrentAccountStatus } from '../types';
import {
  AccountStatementModel,
  buildAccountStatementModel,
  DEFAULT_STATEMENT_PERIOD_SCOPE,
  resolveStatementPeriod,
  StatementPeriodMode,
  StatementPeriodScope,
} from '../utils/currentAccounts';
import { exportCurrentAccountExcel } from '../utils/currentAccountsExcel';
import { FRENCH_MONTHS } from '../utils/productionExport';
import { getFilterableCompanyNames, getSelectableCompanies } from '../utils/referentials';

export const CurrentAccountsListPage: React.FC = () => {
  const {
    currentAccounts,
    currentAccountOperations,
    contracts,
    clients,
    insuranceCompanies,
    cabinet,
    navigate,
    openCurrentAccountForCompany,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [periodScope, setPeriodScope] = useState<StatementPeriodScope>(
    DEFAULT_STATEMENT_PERIOD_SCOPE
  );
  const [statusFilter, setStatusFilter] = useState<'all' | CurrentAccountStatus>('all');

  // Modal "Ouvrir un compte courant"
  const [openModal, setOpenModal] = useState(false);
  const [newAccCompany, setNewAccCompany] = useState('');
  const [newAccPeriodLabel, setNewAccPeriodLabel] = useState('Exercice 2026');
  const [newAccStart, setNewAccStart] = useState('01/01/2026');
  const [newAccEnd, setNewAccEnd] = useState('31/12/2026');
  const [newAccQuarter, setNewAccQuarter] = useState('T4 2026');
  const [newAccYear, setNewAccYear] = useState('2026');
  const [newAccRep, setNewAccRep] = useState('');
  const [newAccError, setNewAccError] = useState<string | null>(null);

  const filterableCompanies = useMemo(
    () =>
      getFilterableCompanyNames(
        insuranceCompanies,
        currentAccounts.map((a) => a.company ?? '')
      ),
    [insuranceCompanies, currentAccounts]
  );

  const selectableCompanies = useMemo(
    () => getSelectableCompanies(insuranceCompanies),
    [insuranceCompanies]
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>([2025, 2026, 2027]);
    contracts.forEach((ct) => {
      const y = Number((ct.startDate ?? '').split('/')[2]);
      if (Number.isInteger(y) && y >= 2000) years.add(y);
    });
    currentAccountOperations.forEach((op) => {
      const y = Number((op.date ?? '').split('/')[2]);
      if (Number.isInteger(y) && y >= 2000) years.add(y);
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [contracts, currentAccountOperations]);

  const resolvedPeriod = useMemo(
    () => resolveStatementPeriod(periodScope),
    [periodScope]
  );

  const accountModels = useMemo<AccountStatementModel[]>(() => {
    return currentAccounts.map((account) =>
      buildAccountStatementModel({
        account,
        contracts,
        operations: currentAccountOperations,
        clients,
        periodScope,
      })
    );
  }, [currentAccounts, contracts, currentAccountOperations, clients, periodScope]);

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accountModels.filter((model) => {
      const { account } = model;
      const matchesQuery =
        !q ||
        (account.company ?? '').toLowerCase().includes(q) ||
        (account.accountNumber ?? '').toLowerCase().includes(q);
      const matchesCompany =
        companyFilter === 'all' || account.company === companyFilter;
      const matchesStatus = statusFilter === 'all' || account.status === statusFilter;
      return matchesQuery && matchesCompany && matchesStatus;
    });
  }, [accountModels, query, companyFilter, statusFilter]);

  const kpis = useMemo(() => {
    let emissionsDebitFcfa = 0;
    let emissionsCreditFcfa = 0;
    let fundsDebitFcfa = 0;
    let fundsCreditFcfa = 0;
    let completeCashCount = 0;
    let incompleteOrUnqualifiedCount = 0;

    filteredModels.forEach((m) => {
      emissionsDebitFcfa += m.emissionsCashDebitFcfa;
      emissionsCreditFcfa += m.emissionsCashCreditFcfa;
      fundsDebitFcfa += m.fundsMovementDebitFcfa;
      fundsCreditFcfa += m.fundsMovementCreditFcfa;
      completeCashCount += m.cashContractsCompleteCount;
      incompleteOrUnqualifiedCount +=
        m.cashContractsIncompleteCount +
        m.termContractsIncompleteCount +
        m.unqualifiedContracts.length;
    });

    return {
      totalCompanies: filteredModels.length,
      emissionsDebitFcfa,
      emissionsCreditFcfa,
      fundsDebitFcfa,
      fundsCreditFcfa,
      completeCashCount,
      incompleteOrUnqualifiedCount,
    };
  }, [filteredModels]);

  const resetFilters = () => {
    setQuery('');
    setCompanyFilter('all');
    setPeriodScope(DEFAULT_STATEMENT_PERIOD_SCOPE);
    setStatusFilter('all');
  };

  const handleOpenAccountModal = () => {
    const existingSet = new Set(
      currentAccounts.map((a) => (a.company ?? '').trim().toLowerCase())
    );
    const firstWithoutAccount = selectableCompanies.find(
      (c) => !existingSet.has(c.name.trim().toLowerCase())
    );
    setNewAccCompany(firstWithoutAccount?.name ?? selectableCompanies[0]?.name ?? '');
    setNewAccError(null);
    setOpenModal(true);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const res = openCurrentAccountForCompany({
      companyName: newAccCompany,
      periodLabel: newAccPeriodLabel,
      periodStart: newAccStart,
      periodEnd: newAccEnd,
      quarter: newAccQuarter,
      year: newAccYear,
      companyRepresentative: newAccRep,
    });
    if (!res.ok) {
      setNewAccError(res.error);
      return;
    }
    setOpenModal(false);
    showToast(`Compte courant ouvert pour ${res.account.company}.`);
    navigate('current-account-detail', {
      accountId: res.account.id,
      statementPeriod: periodScope,
    });
  };

  const handleExportAccount = async (model: AccountStatementModel) => {
    if (!model.period.valid) {
      showToast(model.period.error ?? 'Période invalide.');
      return;
    }
    const filename = await exportCurrentAccountExcel({
      statement: model,
      cabinetName: cabinet.name,
    });
    showToast(`Export Excel (.xlsx) généré : ${filename}`);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Comptes courants
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Modèle 10 rubriques (Mensuel, Trimestriel, Annuel) alimenté par les contrats ou par saisie manuelle libre.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleOpenAccountModal}
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_business
            </span>
            <span>Ouvrir un compte</span>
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
            Compagnies suivies
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {kpis.totalCompanies}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Période : {resolvedPeriod.badgeLabel}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Émissions comptant (Débit)
          </span>
          <p className="font-headline text-headline-md text-light-primary tabular-nums">
            {formatFcfa(kpis.emissionsDebitFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Commissions · {kpis.completeCashCount} contrat(s) comptant
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Émissions comptant (Crédit)
          </span>
          <p className="font-headline text-headline-md text-light-secondary tabular-nums">
            {formatFcfa(kpis.emissionsCreditFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Primes TTC (date d&apos;effet)
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Mouvement des fonds
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {formatFcfa(kpis.fundsDebitFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Crédit (comm.) : {formatFcfa(kpis.fundsCreditFcfa)}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Contrats à compléter / qualifier
          </span>
          <p
            className={`font-headline text-display-md-mobile tabular-nums ${
              kpis.incompleteOrUnqualifiedCount > 0
                ? 'text-warning'
                : 'text-light-on-surface'
            }`}
          >
            {kpis.incompleteOrUnqualifiedCount}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {kpis.incompleteOrUnqualifiedCount > 0
              ? 'Exclus des calculs (données manquantes)'
              : 'Aucune anomalie sur la période'}
          </span>
        </article>
      </section>

      {/* Search & Period Filters */}
      <section
        aria-label="Filtres des comptes courants"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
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
              placeholder="Rechercher une compagnie ou N° compte..."
              className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <select
            aria-label="Compagnie"
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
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
            aria-label="Type de période"
            value={periodScope.mode}
            onChange={(e) =>
              setPeriodScope((prev) => ({
                ...prev,
                mode: e.target.value as StatementPeriodMode,
              }))
            }
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
          >
            <option value="year">Annuel (Exercice complet)</option>
            <option value="quarter">Trimestriel</option>
            <option value="month">Mensuel</option>
            <option value="custom">Période personnalisée</option>
            <option value="all">Toutes périodes</option>
          </select>

          <div className="flex items-center gap-gutter-xs">
            {periodScope.mode === 'month' && (
              <select
                aria-label="Mois"
                value={periodScope.month}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    month: Number(e.target.value),
                  }))
                }
                className="flex-1 px-2.5 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                {FRENCH_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}

            {periodScope.mode === 'quarter' && (
              <select
                aria-label="Trimestre"
                value={periodScope.quarter}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                  }))
                }
                className="flex-1 px-2.5 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                <option value={1}>T1 (Jan — Mar)</option>
                <option value={2}>T2 (Avr — Juin)</option>
                <option value={3}>T3 (Juil — Sep)</option>
                <option value={4}>T4 (Oct — Déc)</option>
              </select>
            )}

            {(periodScope.mode === 'month' ||
              periodScope.mode === 'quarter' ||
              periodScope.mode === 'year') && (
              <select
                aria-label="Exercice (année)"
                value={periodScope.year}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    year: Number(e.target.value),
                  }))
                }
                className="flex-1 px-2.5 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface tabular-nums"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}

            {periodScope.mode === 'all' && (
              <span className="font-body text-body-sm text-light-on-surface-variant px-2">
                Cumul de toutes les dates d&apos;effet
              </span>
            )}
          </div>
        </div>

        {periodScope.mode === 'custom' && (
          <div className="flex flex-wrap items-center gap-gutter-sm pt-2 border-t border-light-outline-variant">
            <label className="flex items-center gap-2 font-label text-label-md text-light-on-surface">
              <span>Du :</span>
              <input
                type="text"
                value={periodScope.customStart}
                onChange={(e) =>
                  setPeriodScope((prev) => ({ ...prev, customStart: e.target.value }))
                }
                placeholder="JJ/MM/AAAA"
                className="w-32 px-2.5 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2 font-label text-label-md text-light-on-surface">
              <span>Au :</span>
              <input
                type="text"
                value={periodScope.customEnd}
                onChange={(e) =>
                  setPeriodScope((prev) => ({ ...prev, customEnd: e.target.value }))
                }
                placeholder="JJ/MM/AAAA"
                className="w-32 px-2.5 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
              />
            </label>
            {!resolvedPeriod.valid && (
              <span className="font-body text-body-sm text-light-error">
                {resolvedPeriod.error}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <select
            aria-label="Statut du compte"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CurrentAccountStatus)}
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
          >
            <option value="all">Tous statuts</option>
            <option value="À jour">À jour</option>
            <option value="En attente de validation">En attente de validation</option>
            <option value="Validé">Validé</option>
          </select>
        </div>
      </section>

      {/* Accounts Table */}
      <section
        aria-label="Tableau des comptes courants par compagnie"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1140px] text-left border-collapse">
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
                  Période sélectionnée
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Contrats rattachés
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Émissions comptant (D / C)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Mouvement des fonds (D / C)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Solde dû (Ligne 10)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Statut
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
              {filteredModels.map((model) => {
                const { account, period } = model;
                const warningCount =
                  model.cashContractsIncompleteCount +
                  model.termContractsIncompleteCount +
                  model.unqualifiedContracts.length;

                return (
                  <tr
                    key={account.id}
                    className="hover:bg-light-surface-container-low transition-colors"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          navigate('current-account-detail', {
                            accountId: account.id,
                            statementPeriod: periodScope,
                          })
                        }
                        className="flex flex-col text-left group"
                      >
                        <span className="font-title text-title-sm text-light-on-surface group-hover:text-light-primary group-hover:underline">
                          {account.company}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {account.accountNumber}
                          {account.isAutoCreated ? ' · Ouverture automatique' : ''}
                        </span>
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">
                          {period.badgeLabel}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {period.dateRangeText}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-body text-body-sm text-light-on-surface tabular-nums">
                          {model.cashContractsCompleteCount} comptant · {model.termContractsCount} à terme
                        </span>
                        {warningCount > 0 && (
                          <span className="font-label text-label-sm text-warning">
                            {warningCount} contrat(s) incomplet(s) / à qualifier
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 text-right whitespace-nowrap">
                      <div className="flex flex-col items-end font-mono text-mono-md tabular-nums">
                        <span className="text-light-primary">
                          D : {formatFcfa(model.emissionsCashDebitFcfa)}
                        </span>
                        <span className="text-light-secondary">
                          C : {formatFcfa(model.emissionsCashCreditFcfa)}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 text-right whitespace-nowrap">
                      <div className="flex flex-col items-end font-mono text-mono-md tabular-nums">
                        <span className="text-light-on-surface">
                          D : {formatFcfa(model.fundsMovementDebitFcfa)}
                        </span>
                        <span className="text-light-on-surface-variant">
                          C : {formatFcfa(model.fundsMovementCreditFcfa)}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 whitespace-nowrap">
                      <div className="flex flex-col font-mono text-mono-md tabular-nums">
                        <span
                          className={`font-semibold ${
                            model.balanceDirection === 'D'
                              ? 'text-light-primary'
                              : model.balanceDirection === 'C'
                                ? 'text-warning'
                                : 'text-success'
                          }`}
                        >
                          {formatFcfa(model.netBalanceAbs)}
                          {model.balanceDirection !== 'N'
                            ? ` (${model.balanceDirection})`
                            : ''}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {model.balanceSituation}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 whitespace-nowrap">
                      <CurrentAccountStatusBadge status={account.status} />
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('current-account-detail', {
                              accountId: account.id,
                              statementPeriod: periodScope,
                            })
                          }
                          className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap"
                        >
                          Consulter
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportAccount(model)}
                          title="Exporter le relevé Excel"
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
        {filteredModels.length === 0 && (
          <div className="p-gutter-xl text-center flex flex-col items-center justify-center gap-gutter-sm border-t border-light-outline-variant">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                account_balance_wallet
              </span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucun compte courant trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md text-pretty">
              Aucune compagnie ne correspond aux filtres sélectionnés.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </section>

      {/* Modal : Ouvrir un compte courant */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Ouvrir un compte courant
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Structure à 10 rubriques conforme à l&apos;article 559 du Code CIMA.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="px-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
                L&apos;ouverture d&apos;un compte courant rattache automatiquement les contrats de la compagnie sans générer d&apos;écriture financière fictive.
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Compagnie d&apos;assurance *
                </span>
                <select
                  required
                  value={newAccCompany}
                  onChange={(e) => setNewAccCompany(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  {selectableCompanies.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Libellé de période *
                  </span>
                  <input
                    type="text"
                    required
                    value={newAccPeriodLabel}
                    onChange={(e) => setNewAccPeriodLabel(e.target.value)}
                    placeholder="Ex. Exercice 2026"
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Trimestre / Année
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newAccQuarter}
                      onChange={(e) => setNewAccQuarter(e.target.value)}
                      placeholder="T4 2026"
                      className="px-2.5 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
                    />
                    <input
                      type="text"
                      value={newAccYear}
                      onChange={(e) => setNewAccYear(e.target.value)}
                      placeholder="2026"
                      className="px-2.5 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
                    />
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Début période (JJ/MM/AAAA)
                  </span>
                  <input
                    type="text"
                    value={newAccStart}
                    onChange={(e) => setNewAccStart(e.target.value)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Fin période (JJ/MM/AAAA)
                  </span>
                  <input
                    type="text"
                    value={newAccEnd}
                    onChange={(e) => setNewAccEnd(e.target.value)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Interlocuteur compagnie (facultatif)
                </span>
                <input
                  type="text"
                  value={newAccRep}
                  onChange={(e) => setNewAccRep(e.target.value)}
                  placeholder="Ex. Service Comptabilité / Courtage"
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
                />
              </label>

              {newAccError && (
                <p className="px-3 py-2 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {newAccError}
                </p>
              )}

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90"
                >
                  Créer le compte courant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
