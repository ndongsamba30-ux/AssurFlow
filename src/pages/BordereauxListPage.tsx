import React, { useEffect, useMemo, useState } from 'react';
import {
  BordereauCategoryBadge,
  BordereauNatureBadge,
  BordereauStatusBadge,
} from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import {
  BORDEREAU_CATEGORY_META,
  BORDEREAU_PERIOD_PRESETS,
  Bordereau,
  BordereauCategory,
  BordereauNature,
  BordereauStatus,
  buildAllAnomaliesForDashboard,
  CANONICAL_COMPANIES,
  CanonicalCompanyKey,
  collectAssignedSources,
  ContractDateReferenceRule,
  exportBordereauDetailedCsv,
  exportBordereauSyntheticCsv,
  getEffectiveBordereauData,
  normalizeCompanyKey,
  previewBordereauGeneration,
  validateBordereauPeriodDates,
} from '../utils/bordereaux';

type ListTab = 'liste' | 'a-verifier' | 'ventilation';

export const BordereauxListPage: React.FC = () => {
  const {
    bordereaux,
    contracts,
    clients,
    claims,
    currentAccounts,
    currentAccountOperations,
    accountReserves,
    navParams,
    navigate,
    generateProvisionalBordereau,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ListTab>(navParams.bordereauTab ?? 'liste');
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState<'all' | CanonicalCompanyKey>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BordereauCategory>('all');
  const [natureFilter, setNatureFilter] = useState<'all' | BordereauNature>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | BordereauStatus>('all');
  const [periodFilter, setPeriodFilter] = useState<string>('all');

  // Generation Modal State
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [genCompanyKey, setGenCompanyKey] = useState<CanonicalCompanyKey>('SUNU');
  const [genCategory, setGenCategory] = useState<BordereauCategory>('Émissions comptant');
  const [genPresetId, setGenPresetId] = useState<string>(BORDEREAU_PERIOD_PRESETS[0].id);
  const [genCustomStart, setGenCustomStart] = useState('01/11/2026');
  const [genCustomEnd, setGenCustomEnd] = useState('30/11/2026');
  const [genCustomLabel, setGenCustomLabel] = useState('Période personnalisée');
  const [genDateRule, setGenDateRule] = useState<ContractDateReferenceRule | ''>('');
  const [genObservations, setGenObservations] = useState('');
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (navParams.bordereauTab) {
      setActiveTab(navParams.bordereauTab);
    }
  }, [navParams.bordereauTab]);

  const activePeriod = useMemo(() => {
    if (genPresetId === 'custom') {
      return {
        label: genCustomLabel.trim() || `${genCustomStart} — ${genCustomEnd}`,
        periodStart: genCustomStart.trim(),
        periodEnd: genCustomEnd.trim(),
      };
    }
    const preset =
      BORDEREAU_PERIOD_PRESETS.find((p) => p.id === genPresetId) ??
      BORDEREAU_PERIOD_PRESETS[0];
    return {
      label: preset.label,
      periodStart: preset.periodStart,
      periodEnd: preset.periodEnd,
    };
  }, [genPresetId, genCustomStart, genCustomEnd, genCustomLabel]);

  const dashboardDiagnostics = useMemo(
    () =>
      buildAllAnomaliesForDashboard({
        contracts,
        clients,
        claims,
        currentAccounts,
        currentAccountOperations,
        existingBordereaux: bordereaux,
        accountReserves,
      }),
    [
      contracts,
      clients,
      claims,
      currentAccounts,
      currentAccountOperations,
      bordereaux,
      accountReserves,
    ]
  );

  const assignedSources = useMemo(
    () => collectAssignedSources(bordereaux),
    [bordereaux]
  );

  const customDateValidation = useMemo(
    () =>
      genPresetId === 'custom'
        ? validateBordereauPeriodDates(
            activePeriod.periodStart,
            activePeriod.periodEnd
          )
        : { valid: true as const },
    [genPresetId, activePeriod.periodStart, activePeriod.periodEnd]
  );

  const previewResult = useMemo(() => {
    if (!genModalOpen) return null;
    if (genPresetId === 'custom' && !customDateValidation.valid) return null;
    const ruleForPreview: ContractDateReferenceRule =
      genDateRule === 'startDate' ? 'startDate' : 'subscriptionDate';
    return previewBordereauGeneration({
      companyKey: genCompanyKey,
      category: genCategory,
      periodLabel: activePeriod.label,
      periodStart: activePeriod.periodStart,
      periodEnd: activePeriod.periodEnd,
      dateReferenceRule: ruleForPreview,
      nature: 'Principal',
      contracts,
      clients,
      claims,
      currentAccounts,
      currentAccountOperations,
      existingBordereaux: bordereaux,
      accountReserves,
    });
  }, [
    genModalOpen,
    genPresetId,
    customDateValidation.valid,
    genCompanyKey,
    genCategory,
    activePeriod,
    genDateRule,
    contracts,
    clients,
    claims,
    currentAccounts,
    currentAccountOperations,
    bordereaux,
    accountReserves,
  ]);

  const filteredBordereaux = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bordereaux.filter((b) => {
      const matchQ =
        !q ||
        b.reference.toLowerCase().includes(q) ||
        b.companyLabel.toLowerCase().includes(q) ||
        b.periodLabel.toLowerCase().includes(q) ||
        b.observations.toLowerCase().includes(q);
      const matchCompany = companyFilter === 'all' || b.companyKey === companyFilter;
      const matchCategory = categoryFilter === 'all' || b.category === categoryFilter;
      const matchNature = natureFilter === 'all' || b.nature === natureFilter;
      const matchStatus = statusFilter === 'all' || b.status === statusFilter;
      const matchPeriod =
        periodFilter === 'all' || b.periodLabel === periodFilter;
      return (
        matchQ &&
        matchCompany &&
        matchCategory &&
        matchNature &&
        matchStatus &&
        matchPeriod
      );
    });
  }, [
    bordereaux,
    search,
    companyFilter,
    categoryFilter,
    natureFilter,
    statusFilter,
    periodFilter,
  ]);

  const validatedCount = bordereaux.filter((b) => b.status === 'Validé').length;
  const provisionalCount = bordereaux.filter((b) => b.status === 'Provisoire').length;

  const openGeneratorModal = (presetCategory?: BordereauCategory) => {
    if (presetCategory) {
      setGenCategory(presetCategory);
    }
    setGenDateRule('');
    setGenError(null);
    setGenModalOpen(true);
  };

  const handleConfirmGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);

    if (genPresetId === 'custom' && !customDateValidation.valid) {
      setGenError(
        customDateValidation.error ??
          'Les dates de période personnalisée sont invalides (format JJ/MM/AAAA requis, début ≤ fin).'
      );
      return;
    }

    if (genCategory !== 'Règlements' && !genDateRule) {
      setGenError(
        'Veuillez choisir explicitement la règle de date contractuelle (Date de souscription ou Date d’effet) avant la génération.'
      );
      return;
    }

    const effectiveRule: ContractDateReferenceRule =
      genDateRule === 'startDate' ? 'startDate' : 'subscriptionDate';

    const { bordereau, reusedExisting } = generateProvisionalBordereau({
      companyKey: genCompanyKey,
      category: genCategory,
      periodLabel: activePeriod.label,
      periodStart: activePeriod.periodStart,
      periodEnd: activePeriod.periodEnd,
      dateReferenceRule: effectiveRule,
      observations: genObservations,
    });

    setGenModalOpen(false);
    setGenObservations('');
    showToast(
      reusedExisting
        ? `Bordereau provisoire existant actualisé : ${bordereau.reference}`
        : `Bordereau provisoire généré : ${bordereau.reference}`
    );
    navigate('bordereau-detail', { bordereauId: bordereau.id });
  };

  const resolveAccountForCompany = (companyKey: CanonicalCompanyKey) =>
    currentAccounts.find((a) => normalizeCompanyKey(a.company) === companyKey);

  const handleOpenAnomalySource = (
    sourceType: 'contract' | 'operation' | 'pair',
    sourceId: string,
    secondarySourceId: string | undefined,
    companyKey: CanonicalCompanyKey
  ) => {
    if (sourceType === 'contract' && sourceId.startsWith('ctr-')) {
      navigate('contracts', { contractId: sourceId });
      return;
    }
    if (secondarySourceId && secondarySourceId.startsWith('ctr-')) {
      navigate('contracts', { contractId: secondarySourceId });
      return;
    }
    const acc = resolveAccountForCompany(companyKey);
    if (acc) {
      navigate('current-account-detail', { accountId: acc.id });
    } else if (sourceId.startsWith('ctr-')) {
      navigate('contracts', { contractId: sourceId });
    } else {
      navigate('contracts');
    }
  };

  const getDateRuleLabel = (rule: Bordereau['dateReferenceRule']) => {
    if (rule === 'subscriptionDate') return 'Date de souscription';
    if (rule === 'startDate') return "Date d'effet";
    return "Date d'opération";
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Bordereaux
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-light-surface-container-low text-light-primary font-label text-label-sm">
              Article 559 Code CIMA
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Génération contrôlée par croisement Contrats &amp; Comptes courants, sans écriture comptable automatique.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openGeneratorModal()}
          className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 self-start lg:self-auto whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add_chart
          </span>
          <span>Générer un bordereau</span>
        </button>
      </section>

      {/* 4 KPI Cards */}
      <section
        aria-label="Indicateurs des bordereaux"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Bordereaux générés
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-primary shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                receipt_long
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {bordereaux.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1 tabular-nums">
              {validatedCount} validé(s) · {provisionalCount} provisoire(s)
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Sources déjà affectées
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                verified
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {assignedSources.contractMap.size + assignedSources.operationMap.size}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1 tabular-nums">
              {assignedSources.contractMap.size} contrat(s) · {assignedSources.operationMap.size} opération(s)
            </p>
          </div>
        </article>

        <button
          type="button"
          onClick={() => setActiveTab('a-verifier')}
          className="text-left h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2 hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-label text-label-md text-light-on-surface-variant">
              À vérifier
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-warning-container text-on-warning-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                warning
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-warning tabular-nums">
              {dashboardDiagnostics.anomalies.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Anomalies, conflits et éléments à qualifier
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ventilation')}
          className="text-left h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2 hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Ventilation financière requise
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-info-container text-on-info-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                account_balance
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-info tabular-nums">
              {dashboardDiagnostics.ventilationGaps.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Contrats historiques ou champs non vérifiés
            </p>
          </div>
        </button>
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
        <button
          type="button"
          onClick={() => setActiveTab('liste')}
          className={`px-4 py-2 rounded font-label text-label-md whitespace-nowrap transition-colors ${
            activeTab === 'liste'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
          }`}
        >
          Liste des bordereaux ({bordereaux.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('a-verifier')}
          className={`px-4 py-2 rounded font-label text-label-md whitespace-nowrap transition-colors ${
            activeTab === 'a-verifier'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
          }`}
        >
          À vérifier ({dashboardDiagnostics.anomalies.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ventilation')}
          className={`px-4 py-2 rounded font-label text-label-md whitespace-nowrap transition-colors ${
            activeTab === 'ventilation'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
          }`}
        >
          Ventilation financière requise ({dashboardDiagnostics.ventilationGaps.length})
        </button>
      </div>

      {/* TAB 1: Liste des bordereaux */}
      {activeTab === 'liste' && (
        <>
          {/* Filters */}
          <section
            aria-label="Filtres des bordereaux"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-gutter-sm"
          >
            <label className="relative flex items-center lg:col-span-2">
              <span className="sr-only">Rechercher un bordereau</span>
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
                placeholder="Référence, compagnie, période..."
                className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none"
              />
            </label>

            <select
              aria-label="Filtrer par compagnie"
              value={companyFilter}
              onChange={(e) =>
                setCompanyFilter(e.target.value as 'all' | CanonicalCompanyKey)
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="all">Toutes compagnies</option>
              {CANONICAL_COMPANIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.displayName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | BordereauCategory)
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="all">Toutes catégories</option>
              {BORDEREAU_CATEGORY_META.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.key}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par nature"
              value={natureFilter}
              onChange={(e) =>
                setNatureFilter(e.target.value as 'all' | BordereauNature)
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="all">Toutes natures</option>
              <option value="Principal">Principal</option>
              <option value="Complémentaire">Complémentaire</option>
              <option value="Rectificatif">Rectificatif</option>
            </select>

            <select
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | BordereauStatus)
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="all">Tous statuts</option>
              <option value="Provisoire">Provisoire</option>
              <option value="Validé">Validé</option>
              <option value="Annulé">Annulé</option>
            </select>
          </section>

          {/* Table or Empty State */}
          <section
            aria-label="Tableau des bordereaux"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
          >
            {filteredBordereaux.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1160px] text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface border-b border-light-outline-variant">
                      <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                        Référence / Nature
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Compagnie
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Catégorie CIMA
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Période &amp; Règle
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Contenu
                      </th>
                      <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                        Totaux séparés (FCFA)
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
                    {filteredBordereaux.map((brd) => {
                      const eff = getEffectiveBordereauData(brd);
                      const isPartialTotals = Boolean(
                        eff.totals.hasPartialContractTotals ||
                          (eff.totals.hasUnventilatedOperations &&
                            eff.lines.some(
                              (l) =>
                                !l.isContractReferenceOnly &&
                                (l.netPremiumFcfa == null ||
                                  l.ttcPremiumFcfa == null ||
                                  l.commissionCalculatedFcfa == null)
                            ))
                      );
                      return (
                        <tr
                          key={brd.id}
                          className="hover:bg-light-surface-container-low transition-colors"
                        >
                          <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  navigate('bordereau-detail', { bordereauId: brd.id })
                                }
                                className="font-mono text-mono-md text-light-primary hover:underline text-left"
                              >
                                {brd.reference}
                              </button>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <BordereauNatureBadge nature={brd.nature} />
                                {brd.parentBordereauRef && (
                                  <span className="font-body text-body-sm text-light-on-surface-variant">
                                    → {brd.parentBordereauRef}
                                  </span>
                                )}
                                {brd.rectifiesBordereauRef && (
                                  <span className="font-body text-body-sm text-light-on-surface-variant">
                                    Rectifie {brd.rectifiesBordereauRef}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-gutter-md py-3.5">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-title text-title-sm text-light-on-surface">
                                {brd.companyLabel}
                              </span>
                              {!brd.hasAttachedCurrentAccount && (
                                <span className="font-body text-body-sm text-warning">
                                  Sans compte courant rattaché
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-gutter-md py-3.5">
                            <BordereauCategoryBadge category={brd.category} />
                          </td>
                          <td className="px-gutter-md py-3.5">
                            <div className="flex flex-col">
                              <span className="font-body text-body-md text-light-on-surface">
                                {brd.periodLabel}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                {getDateRuleLabel(brd.dateReferenceRule)}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface tabular-nums">
                            <div>{eff.totals.linesCount} ligne(s)</div>
                            <div className="text-light-on-surface-variant">
                              {eff.totals.contractsCount} contrat(s) · {eff.totals.operationsCount} op.
                            </div>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                            {eff.totals.totalTtcPremiumFcfa !== null && (
                              <div className="text-light-on-surface">
                                TTC : {formatFcfa(eff.totals.totalTtcPremiumFcfa)}
                              </div>
                            )}
                            {(eff.totals.totalCreditFcfa > 0 ||
                              eff.totals.totalDebitFcfa > 0) && (
                              <div className="text-body-sm text-light-on-surface-variant">
                                {eff.totals.totalCreditFcfa > 0
                                  ? `C: ${formatFcfa(eff.totals.totalCreditFcfa)}`
                                  : ''}
                                {eff.totals.totalCreditFcfa > 0 &&
                                eff.totals.totalDebitFcfa > 0
                                  ? ' · '
                                  : ''}
                                {eff.totals.totalDebitFcfa > 0
                                  ? `D: ${formatFcfa(eff.totals.totalDebitFcfa)}`
                                  : ''}
                              </div>
                            )}
                            {isPartialTotals && (
                              <div className="font-label text-label-sm text-warning mt-0.5">
                                Total partiel — lot non ventilé
                              </div>
                            )}
                            {eff.totals.totalTtcPremiumFcfa === null &&
                              eff.totals.totalCreditFcfa === 0 &&
                              eff.totals.totalDebitFcfa === 0 && (
                                <span className="text-light-on-surface-variant">—</span>
                              )}
                          </td>
                          <td className="px-gutter-md py-3.5">
                            <BordereauStatusBadge status={brd.status} />
                          </td>
                          <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  navigate('bordereau-detail', { bordereauId: brd.id })
                                }
                                className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                              >
                                Consulter
                              </button>
                              <button
                                type="button"
                                title="Exporter CSV synthétique"
                                onClick={() => {
                                  exportBordereauSyntheticCsv(brd);
                                  showToast(`CSV synthétique exporté : ${brd.reference}`);
                                }}
                                className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                                aria-label={`CSV synthétique ${brd.reference}`}
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  download
                                </span>
                              </button>
                              <button
                                type="button"
                                title="Exporter CSV détaillé"
                                onClick={() => {
                                  exportBordereauDetailedCsv(brd);
                                  showToast(`CSV détaillé exporté : ${brd.reference}`);
                                }}
                                className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                                aria-label={`CSV détaillé ${brd.reference}`}
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  table_view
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
            ) : (
              <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    receipt_long
                  </span>
                </span>
                <div className="max-w-lg">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {bordereaux.length === 0
                      ? 'Aucun bordereau généré pour le moment'
                      : 'Aucun bordereau ne correspond à ces filtres'}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                    {bordereaux.length === 0
                      ? 'Sélectionnez une compagnie, une catégorie CIMA et une période pour prévisualiser le croisement automatique entre contrats et comptes courants.'
                      : 'Modifiez vos filtres ou réinitialisez la recherche.'}
                  </p>
                </div>

                {bordereaux.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                    {BORDEREAU_CATEGORY_META.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => openGeneratorModal(cat.key)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                      >
                        <span className="material-symbols-outlined text-[16px] text-light-primary">
                          add
                        </span>
                        <span>{cat.key}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCompanyFilter('all');
                      setCategoryFilter('all');
                      setNatureFilter('all');
                      setStatusFilter('all');
                      setPeriodFilter('all');
                    }}
                    className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Réinitialiser les filtres
                  </button>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 2: À vérifier */}
      {activeTab === 'a-verifier' && (
        <section
          aria-label="Éléments à vérifier"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
        >
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Éléments à vérifier avant intégration en bordereau
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Contrats sans mode d&apos;émission qualifié, contrats suspendus ou expirés, opérations sans référence contrat ou écarts de rapprochement.
            </p>
          </div>

          {dashboardDiagnostics.anomalies.length === 0 ? (
            <div className="p-gutter-lg flex items-center gap-2 text-on-success-container bg-success-container/30">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <p className="font-body text-body-md">
                Aucune anomalie détectée sur le portefeuille.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {dashboardDiagnostics.anomalies.map((anom) => (
                <div
                  key={anom.id}
                  className="px-gutter-md lg:px-gutter-lg py-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-sm hover:bg-light-surface-container-low/50"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
                        {anom.label}
                      </span>
                      <span className="font-mono text-mono-md text-light-primary">
                        {anom.sourceRef}
                      </span>
                      {anom.secondarySourceRef && (
                        <span className="font-mono text-mono-md text-light-on-surface-variant">
                          ↔ {anom.secondarySourceRef}
                        </span>
                      )}
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        · {anom.companyLabel}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface">
                      {anom.reason}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Action recommandée : {anom.suggestedAction}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenAnomalySource(
                          anom.sourceType,
                          anom.sourceId,
                          anom.secondarySourceId,
                          anom.companyKey
                        )
                      }
                      className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap"
                    >
                      {anom.sourceType === 'contract'
                        ? 'Ouvrir le contrat'
                        : 'Ouvrir le compte courant'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Ventilation financière requise */}
      {activeTab === 'ventilation' && (
        <section
          aria-label="Contrats nécessitant une ventilation financière"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
        >
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Ventilation financière requise
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Les montants historiques sont conservés intacts sans conversion automatique. Complétez et vérifiez Prime nette, Accessoires, Prime TTC et Taux de commission avant intégration dans les bordereaux.
            </p>
          </div>

          {dashboardDiagnostics.ventilationGaps.length === 0 ? (
            <div className="p-gutter-lg flex items-center gap-2 text-on-success-container bg-success-container/30">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <p className="font-body text-body-md">
                Tous les contrats disposent d&apos;une ventilation financière vérifiée.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Contrat
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Client &amp; Compagnie
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Montant historique conservé
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Diagnostic de ventilation
                    </th>
                    <th className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {dashboardDiagnostics.ventilationGaps.map((gap) => (
                    <tr
                      key={gap.contractId}
                      className="hover:bg-light-surface-container-low/50"
                    >
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                        <div className="font-mono text-mono-md text-light-primary">
                          {gap.reference}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          Mode : {gap.emissionMode ?? 'Non renseigné'}
                        </div>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <div className="font-title text-title-sm text-light-on-surface">
                          {gap.clientName}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          {gap.company}
                        </div>
                      </td>
                      <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                        {formatFcfa(gap.historicalPremiumFcfa)}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <p className="font-body text-body-sm text-light-on-surface">
                          {gap.reason}
                        </p>
                        {gap.zeroFields.length > 0 && (
                          <p className="font-body text-body-sm text-light-secondary mt-0.5">
                            Champ(s) à 0 FCFA / 0 % (valides si vérifiés) :{' '}
                            {gap.zeroFields.join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('contracts', { contractId: gap.contractId })
                          }
                          className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90 whitespace-nowrap"
                        >
                          Compléter le contrat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modal: Générer un bordereau */}
      {genModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Générer un bordereau provisoire
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Prévisualisation en direct du croisement Contrats &amp; Comptes courants avant création.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGenModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleConfirmGenerate} className="p-gutter-lg flex flex-col gap-gutter-md">
              {genError && (
                <div
                  role="alert"
                  className="p-3 rounded border bg-light-error-container border-light-error/30 text-light-on-error-container font-body text-body-sm"
                >
                  {genError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Compagnie *
                  </span>
                  <select
                    value={genCompanyKey}
                    onChange={(e) =>
                      setGenCompanyKey(e.target.value as CanonicalCompanyKey)
                    }
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {CANONICAL_COMPANIES.map((c) => {
                      const hasAcc = Boolean(resolveAccountForCompany(c.key));
                      return (
                        <option key={c.key} value={c.key}>
                          {c.displayName}
                          {!hasAcc ? ' (Sans compte courant)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Catégorie du bordereau *
                  </span>
                  <select
                    value={genCategory}
                    onChange={(e) =>
                      setGenCategory(e.target.value as BordereauCategory)
                    }
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {BORDEREAU_CATEGORY_META.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.key}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Période *
                  </span>
                  <select
                    value={genPresetId}
                    onChange={(e) => {
                      setGenPresetId(e.target.value);
                      setGenError(null);
                    }}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {BORDEREAU_PERIOD_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">Période personnalisée...</option>
                  </select>
                </label>
              </div>

              {genPresetId === 'custom' && (
                <div className="flex flex-col gap-2 p-3 rounded bg-light-surface border border-light-outline-variant">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Libellé période
                      </span>
                      <input
                        type="text"
                        value={genCustomLabel}
                        onChange={(e) => setGenCustomLabel(e.target.value)}
                        className="px-3 py-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Début (JJ/MM/AAAA)
                      </span>
                      <input
                        type="text"
                        value={genCustomStart}
                        onChange={(e) => {
                          setGenCustomStart(e.target.value);
                          setGenError(null);
                        }}
                        placeholder="01/11/2026"
                        className={`px-3 py-1.5 bg-light-surface-container-lowest border rounded font-body text-body-sm tabular-nums ${
                          !customDateValidation.valid
                            ? 'border-light-error'
                            : 'border-light-outline-variant'
                        }`}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Fin (JJ/MM/AAAA)
                      </span>
                      <input
                        type="text"
                        value={genCustomEnd}
                        onChange={(e) => {
                          setGenCustomEnd(e.target.value);
                          setGenError(null);
                        }}
                        placeholder="30/11/2026"
                        className={`px-3 py-1.5 bg-light-surface-container-lowest border rounded font-body text-body-sm tabular-nums ${
                          !customDateValidation.valid
                            ? 'border-light-error'
                            : 'border-light-outline-variant'
                        }`}
                      />
                    </label>
                  </div>
                  {!customDateValidation.valid && (
                    <p
                      role="alert"
                      className="p-2 rounded border bg-light-error-container border-light-error/30 text-light-on-error-container font-body text-body-sm"
                    >
                      {customDateValidation.error}
                    </p>
                  )}
                </div>
              )}

              {/* Explicit Date Reference Rule Choice */}
              {genCategory !== 'Règlements' ? (
                <div className="p-gutter-md rounded border border-light-outline-variant bg-light-surface flex flex-col gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    Règle de date contractuelle (sélection explicite requise) *
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Les opérations liées à un mouvement financier utilisent leur date d&apos;opération. Pour les contrats sans opération rattachée, choisissez la date servant à filtrer la période :
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm mt-1">
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded border cursor-pointer ${
                        genDateRule === 'subscriptionDate'
                          ? 'border-light-primary bg-light-surface-container-lowest'
                          : 'border-light-outline-variant bg-light-surface-container-lowest/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="date-rule"
                        checked={genDateRule === 'subscriptionDate'}
                        onChange={() => setGenDateRule('subscriptionDate')}
                        className="mt-1 text-light-primary"
                      />
                      <div>
                        <span className="font-label text-label-md text-light-on-surface block">
                          Date de souscription
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Classe le contrat selon sa date de souscription.
                        </span>
                      </div>
                    </label>
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded border cursor-pointer ${
                        genDateRule === 'startDate'
                          ? 'border-light-primary bg-light-surface-container-lowest'
                          : 'border-light-outline-variant bg-light-surface-container-lowest/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="date-rule"
                        checked={genDateRule === 'startDate'}
                        onChange={() => setGenDateRule('startDate')}
                        className="mt-1 text-light-primary"
                      />
                      <div>
                        <span className="font-label text-label-md text-light-on-surface block">
                          Date d&apos;effet (prise d&apos;effet)
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Classe le contrat selon sa date de début de garantie.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded border border-light-outline-variant bg-light-surface">
                  <span className="font-label text-label-md text-light-on-surface">
                    Règle de période pour les Règlements :
                  </span>{' '}
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Date réelle des opérations enregistrées en compte courant (rubrique 6. Bordereaux des règlements).
                  </span>
                </div>
              )}

              {/* Company without current account notice */}
              {previewResult && !previewResult.hasAttachedCurrentAccount && (
                <div className="p-3 rounded border border-warning/40 bg-warning-container/40 text-on-warning-container font-body text-body-sm">
                  <strong>Sans compte courant rattaché :</strong> aucun compte courant n&apos;est ouvert pour {previewResult.companyLabel}. Le bordereau est généré uniquement à partir des contrats fiables (aucun compte courant ni mouvement fictif ne sera créé).
                </div>
              )}

              {/* Existing Provisional Notice */}
              {previewResult?.existingProvisionalForScope && (
                <div className="p-3 rounded border border-info/40 bg-info-container/40 text-on-info-container font-body text-body-sm">
                  Un bordereau provisoire existe déjà pour ce périmètre (
                  <strong>{previewResult.existingProvisionalForScope.reference}</strong>). Confirmer ouvrira et actualisera ce provisoire sans créer de doublon.
                </div>
              )}

              {/* Preview Summary */}
              {previewResult ? (
                <div className="border border-light-outline-variant rounded-md overflow-hidden">
                  <div className="px-4 py-2.5 bg-light-surface border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                    <span className="font-headline text-title-sm text-light-on-surface">
                      Aperçu du périmètre ({activePeriod.label})
                    </span>
                    <div className="flex flex-wrap items-center gap-3 font-label text-label-sm tabular-nums">
                      <span className="text-success">
                        {previewResult.lines.length} ligne(s) éligible(s)
                      </span>
                      <span className="text-warning">
                        {previewResult.anomalies.length} à vérifier
                      </span>
                      <span className="text-info">
                        {previewResult.ventilationGaps.length} ventilation(s) requise(s)
                      </span>
                      <span className="text-light-on-surface-variant">
                        {previewResult.alreadyAssignedItems.length} déjà affectée(s)
                      </span>
                    </div>
                  </div>

                  {previewResult.lines.length > 0 ? (
                    <div className="max-h-56 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                            <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                              Ligne / Réf.
                            </th>
                            <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                              État
                            </th>
                            <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                              Prime TTC
                            </th>
                            <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                              Débit / Crédit CC
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                          {previewResult.lines.map((ln) => (
                            <tr key={ln.id}>
                              <td className="px-3 py-2">
                                <div className="font-title text-title-sm text-light-on-surface">
                                  {ln.label}
                                </div>
                                <div className="text-light-on-surface-variant">
                                  {ln.clientLabel}
                                  {ln.isGlobalUnventilated && (
                                    <span className="ml-1.5 text-warning font-label">
                                      · Montant global non ventilé
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-light-on-surface-variant">
                                {ln.emissionState === 'mouvement_enregistre'
                                  ? 'Mouvement enregistré'
                                  : ln.emissionState === 'mouvement_en_attente'
                                    ? 'Mouvement en attente'
                                    : ln.emissionState === 'reglement'
                                      ? 'Règlement'
                                      : 'Émission enregistrée'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {ln.ttcPremiumFcfa != null
                                  ? formatFcfa(ln.ttcPremiumFcfa)
                                  : ln.isGlobalUnventilated
                                    ? 'Non ventilé'
                                    : '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {ln.creditFcfa > 0
                                  ? `C: ${formatFcfa(ln.creditFcfa)}`
                                  : ln.debitFcfa > 0
                                    ? `D: ${formatFcfa(ln.debitFcfa)}`
                                    : 'En attente'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="p-4 font-body text-body-sm text-light-on-surface-variant">
                      Aucune ligne directement éligible sur ce périmètre (vous pouvez néanmoins générer le bordereau provisoire pour consulter et traiter les éléments « À vérifier » et « Ventilation financière requise »).
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-md border border-light-error/30 bg-light-error-container/40 text-light-on-error-container font-body text-body-sm">
                  Prévisualisation indisponible : veuillez saisir des dates valides au format JJ/MM/AAAA avec une date de début antérieure ou égale à la date de fin.
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Observations initiales (facultatif)
                </span>
                <input
                  type="text"
                  value={genObservations}
                  onChange={(e) => setGenObservations(e.target.value)}
                  placeholder="Note de contrôle pour la préparation du bordereau..."
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>

              <div className="flex flex-wrap justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setGenModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90"
                >
                  {previewResult?.existingProvisionalForScope
                    ? 'Ouvrir et actualiser le provisoire'
                    : 'Générer le bordereau provisoire'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
