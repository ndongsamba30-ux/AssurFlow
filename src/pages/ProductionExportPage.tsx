import React, { useEffect, useMemo, useState } from 'react';
import { formatFcfa, useApp } from '../context/AppContext';
import {
  buildProductionExportPreview,
  exportProductionExcel,
  FRENCH_MONTHS,
  getMonthDateRange,
  getQuarterDateRange,
  getYearDateRange,
  ProductionPeriodMode,
} from '../utils/productionExport';
import {
  getCompatibleInsuranceTypes,
  getFilterableCompanyNames,
} from '../utils/referentials';
import { normalizeAccountCompanyKey } from '../utils/currentAccounts';

export const ProductionExportPage: React.FC = () => {
  const {
    contracts,
    clients,
    cabinet,
    insuranceCompanies,
    insuranceTypes,
    navigate,
    showToast,
  } = useApp();

  const [periodMode, setPeriodMode] = useState<ProductionPeriodMode>('annual');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(12);
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(4);
  const [customStart, setCustomStart] = useState('01/01/2026');
  const [customEnd, setCustomEnd] = useState('31/12/2026');

  const [companyFilter, setCompanyFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'contracts' | 'companies'>('contracts');
  const [isExporting, setIsExporting] = useState(false);

  const availableCompanies = useMemo(
    () =>
      getFilterableCompanyNames(
        insuranceCompanies,
        contracts.map((c) => c.company)
      ),
    [insuranceCompanies, contracts]
  );

  const availableTypes = useMemo(() => {
    const compatible = getCompatibleInsuranceTypes(
      insuranceTypes,
      insuranceCompanies,
      companyFilter === 'ALL' ? null : companyFilter,
      { includeInactive: true }
    );
    const names = new Set(compatible.map((t) => t.name));
    contracts
      .filter(
        (ct) =>
          companyFilter === 'ALL' ||
          normalizeAccountCompanyKey(ct.company) ===
            normalizeAccountCompanyKey(companyFilter)
      )
      .forEach((ct) => {
        if (ct.type) names.add(ct.type);
      });
    return Array.from(names);
  }, [insuranceTypes, insuranceCompanies, contracts, companyFilter]);

  useEffect(() => {
    if (typeFilter !== 'ALL' && !availableTypes.includes(typeFilter)) {
      setTypeFilter('ALL');
    }
  }, [availableTypes, typeFilter]);

  const effectiveRange = useMemo(() => {
    if (periodMode === 'monthly') {
      return getMonthDateRange(selectedYear, selectedMonth);
    }
    if (periodMode === 'quarterly') {
      return getQuarterDateRange(selectedYear, selectedQuarter);
    }
    if (periodMode === 'annual') {
      return getYearDateRange(selectedYear);
    }
    return {
      start: customStart,
      end: customEnd,
      label: `${customStart} au ${customEnd}`,
    };
  }, [
    periodMode,
    selectedYear,
    selectedMonth,
    selectedQuarter,
    customStart,
    customEnd,
  ]);

  const preview = useMemo(
    () =>
      buildProductionExportPreview({
        contracts,
        clients,
        startDate: effectiveRange.start,
        endDate: effectiveRange.end,
        periodLabel: effectiveRange.label,
        companyFilter,
        typeFilter,
      }),
    [contracts, clients, effectiveRange, companyFilter, typeFilter]
  );

  const handleExportExcel = async () => {
    if (!preview.validPeriod) {
      showToast(preview.periodError ?? 'Période invalide.');
      return;
    }
    if (preview.rows.length === 0) {
      showToast('Aucun contrat ne correspond aux critères sélectionnés.');
      return;
    }
    try {
      setIsExporting(true);
      const filename = await exportProductionExcel(preview, cabinet.name);
      showToast(`Export Excel généré : ${filename}`);
    } catch {
      showToast("Erreur lors de la génération du fichier Excel (.xlsx).");
    } finally {
      setIsExporting(false);
    }
  };

  const yearOptions = [2024, 2025, 2026, 2027, 2028];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Bordereaux
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-light-primary font-label text-label-sm whitespace-nowrap">
              Sélection par date d&apos;effet · Excel multi-onglets (.xlsx)
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Prévisualisez et exportez les bordereaux de production du cabinet par période,
            compagnie d&apos;assurance et branche, sans double comptage ni imputation comptable automatique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('contracts')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              description
            </span>
            <span>Voir les contrats</span>
          </button>

          <button
            type="button"
            disabled={!preview.validPeriod || preview.rows.length === 0 || isExporting}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 disabled:opacity-50 disabled:cursor-not-allowed font-label text-label-lg whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              table_view
            </span>
            <span>{isExporting ? 'Génération...' : 'Exporter en Excel (.xlsx)'}</span>
          </button>
        </div>
      </section>

      {/* Filter & Period Parameters */}
      <section
        aria-label="Critères des bordereaux"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Paramètres de sélection
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Les contrats sont retenus exclusivement selon leur{' '}
              <strong>date d&apos;effet</strong> comprise dans la période choisie.
            </p>
          </div>
          <span className="font-mono text-mono-md text-light-primary tabular-nums">
            {effectiveRange.start} → {effectiveRange.end}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {/* Type de période */}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Type de période
            </span>
            <select
              aria-label="Type de période"
              value={periodMode}
              onChange={(e) => setPeriodMode(e.target.value as ProductionPeriodMode)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            >
              <option value="monthly">Mensuelle</option>
              <option value="quarterly">Trimestrielle</option>
              <option value="annual">Annuelle</option>
              <option value="custom">Personnalisée (début / fin)</option>
            </select>
          </label>

          {/* Sélecteur dynamique de période */}
          {periodMode === 'monthly' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Mois</span>
                <select
                  aria-label="Mois"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  {FRENCH_MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Année</span>
                <select
                  aria-label="Année"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {periodMode === 'quarterly' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Trimestre
                </span>
                <select
                  aria-label="Trimestre"
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value={1}>T1 (Janvier – Mars)</option>
                  <option value={2}>T2 (Avril – Juin)</option>
                  <option value={3}>T3 (Juillet – Septembre)</option>
                  <option value={4}>T4 (Octobre – Décembre)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Année</span>
                <select
                  aria-label="Année"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {periodMode === 'annual' && (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Année</span>
              <select
                aria-label="Année"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          )}

          {periodMode === 'custom' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Date de début (JJ/MM/AAAA)
                </span>
                <input
                  type="text"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  placeholder="01/01/2026"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Date de fin (JJ/MM/AAAA)
                </span>
                <input
                  type="text"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  placeholder="31/12/2026"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>
            </>
          )}

          {/* Compagnie */}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Compagnie d&apos;assurance
            </span>
            <select
              aria-label="Compagnie d'assurance"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            >
              <option value="ALL">Toutes les compagnies</option>
              {availableCompanies.map((cName) => (
                <option key={cName} value={cName}>
                  {cName}
                </option>
              ))}
            </select>
          </label>

          {/* Type d'assurance (optionnel) */}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Type d&apos;assurance (optionnel)
            </span>
            <select
              aria-label="Type d'assurance"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            >
              <option value="ALL">Tous les types</option>
              {availableTypes.map((tName) => (
                <option key={tName} value={tName}>
                  {tName}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!preview.validPeriod && preview.periodError && (
          <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
            {preview.periodError}
          </div>
        )}
      </section>

      {/* 5 Reliable KPI Cards */}
      <section
        aria-label="Synthèse du bordereau filtré"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Contrats retenus
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {preview.rows.length}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {preview.completeCount} complet(s) · {preview.incompleteCount} à ventiler
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Prime HT (fiable)
          </span>
          <p className="font-headline text-title-lg text-light-primary tabular-nums">
            {formatFcfa(preview.totalNetPremiumFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Hors contrats incomplets
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Accessoires
          </span>
          <p className="font-headline text-title-lg text-light-on-surface tabular-nums">
            {formatFcfa(preview.totalAccessoriesFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Distinction stricte conservée
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Commission
          </span>
          <p className="font-headline text-title-lg text-light-secondary tabular-nums">
            {formatFcfa(preview.totalCommissionFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            (Prime nette × Taux) + Accessoires
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Prime TTC (fiable)
          </span>
          <p className="font-headline text-title-lg text-light-on-surface tabular-nums">
            {formatFcfa(preview.totalTtcPremiumFcfa)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Valeurs compagnies vérifiées
          </span>
        </article>
      </section>

      {/* Alert for historical incomplete contracts */}
      {preview.incompleteCount > 0 && (
        <section className="p-gutter-md rounded-md border border-warning/40 bg-warning-container/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
              aria-hidden="true"
            >
              warning
            </span>
            <p className="font-body text-body-sm text-on-warning-container">
              <strong>{preview.incompleteCount} contrat(s) historique(s) incomplet(s)</strong>{' '}
              figurent dans cette période sans ventilation complète (Prime HT, Accessoires,
              Prime TTC ou Taux). Leur prime historique n&apos;est jamais recalculée
              arbitrairement : ils sont signalés dans l&apos;export et exclus des totaux fiables.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('contracts')}
            className="px-3 py-1.5 rounded border border-warning/40 bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface whitespace-nowrap self-start sm:self-auto"
          >
            Compléter dans Contrats
          </button>
        </section>
      )}

      {/* Preview Table / Company Summary Switcher */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
        <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aperçu avant export ({preview.rows.length} contrat
              {preview.rows.length > 1 ? 's' : ''})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Classeur Excel généré avec 3 onglets : Bordereau global, Synthèse par compagnie
              et Détail des contrats.
            </p>
          </div>

          <div className="inline-flex rounded border border-light-outline-variant overflow-hidden self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('contracts')}
              className={`px-3 py-1.5 font-label text-label-md ${
                viewMode === 'contracts'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Bordereau global
            </button>
            <button
              type="button"
              onClick={() => setViewMode('companies')}
              className={`px-3 py-1.5 font-label text-label-md border-l border-light-outline-variant ${
                viewMode === 'companies'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Synthèse par compagnie ({preview.companySummaries.length})
            </button>
          </div>
        </div>

        {preview.rows.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[40px] text-light-outline">
              table_rows
            </span>
            <p className="font-title text-title-md text-light-on-surface">
              Aucun contrat trouvé sur cette période d&apos;effet
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Ajustez la période, la compagnie ou le type d&apos;assurance pour prévisualiser
              les données à exporter.
            </p>
          </div>
        ) : viewMode === 'contracts' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1220px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    ASSURÉ
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    POL
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    N° POLICE
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    DATE D&apos;EFFET
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    DATE D&apos;ÉCHÉANCE
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    PRIME HT
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    ACCESSOIRES
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    COMMISSION
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    PRIME TTC
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    ASSUREUR
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {preview.rows.map((r) => (
                  <tr
                    key={r.contractId}
                    className={
                      r.isFinanciallyComplete
                        ? 'hover:bg-light-surface-container-low'
                        : 'bg-warning-container/25 hover:bg-warning-container/40'
                    }
                  >
                    <td className="px-gutter-md py-3 font-title text-title-sm text-light-on-surface">
                      <div className="flex flex-col">
                        <span>{r.insuredName}</span>
                        {!r.isFinanciallyComplete && (
                          <span className="font-label text-label-sm text-warning">
                            Historique incomplet (à ventiler)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface-variant">
                      {r.policyType}
                    </td>
                    <td className="px-gutter-md py-3 font-mono text-mono-md text-light-primary whitespace-nowrap">
                      {r.policyNumber}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md tabular-nums whitespace-nowrap">
                      {r.effectiveDate}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md tabular-nums whitespace-nowrap">
                      {r.expiryDate}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {r.netPremiumFcfa != null ? formatFcfa(r.netPremiumFcfa) : '—'}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {r.accessoriesFcfa != null ? formatFcfa(r.accessoriesFcfa) : '—'}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-light-secondary tabular-nums whitespace-nowrap">
                      {r.commissionFcfa != null ? formatFcfa(r.commissionFcfa) : '—'}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {r.ttcPremiumFcfa != null ? formatFcfa(r.ttcPremiumFcfa) : '—'}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {r.insurerName}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-light-surface border-t-2 border-light-primary/30 font-semibold">
                  <td colSpan={5} className="px-gutter-md py-3.5 font-title text-title-sm text-light-primary">
                    TOTAL FIABLE ({preview.completeCount} contrat
                    {preview.completeCount > 1 ? 's' : ''} complet
                    {preview.completeCount > 1 ? 's' : ''})
                  </td>
                  <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                    {formatFcfa(preview.totalNetPremiumFcfa)}
                  </td>
                  <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                    {formatFcfa(preview.totalAccessoriesFcfa)}
                  </td>
                  <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-secondary tabular-nums whitespace-nowrap">
                    {formatFcfa(preview.totalCommissionFcfa)}
                  </td>
                  <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                    {formatFcfa(preview.totalTtcPremiumFcfa)}
                  </td>
                  <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant">
                    {companyFilter === 'ALL' ? 'Toutes compagnies' : companyFilter}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-lg py-3 font-label text-label-sm text-light-on-surface-variant">
                    ASSUREUR
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    CONTRATS COMPLETS
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    INCOMPLETS (EXCL.)
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    TOTAL PRIME HT
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    TOTAL ACCESSOIRES
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    TOTAL COMMISSION
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    TOTAL PRIME TTC
                  </th>
                  <th className="px-gutter-lg py-3 text-right font-label text-label-sm text-light-on-surface-variant">
                    COMM. / HT (%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {preview.companySummaries.map((s) => (
                  <tr key={s.insurerName} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                      {s.insurerName}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                      {s.completeContracts}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums text-warning">
                      {s.incompleteContracts}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {formatFcfa(s.totalNetPremiumFcfa)}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {formatFcfa(s.totalAccessoriesFcfa)}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-secondary tabular-nums whitespace-nowrap">
                      {formatFcfa(s.totalCommissionFcfa)}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                      {formatFcfa(s.totalTtcPremiumFcfa)}
                    </td>
                    <td className="px-gutter-lg py-3.5 text-right font-mono text-mono-md tabular-nums">
                      {s.effectiveRatePercent != null
                        ? `${s.effectiveRatePercent.toFixed(2).replace('.', ',')} %`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
