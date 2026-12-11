import React, { useMemo, useState } from 'react';
import { formatFcfa, useApp } from '../context/AppContext';
import { ClaimStatus } from '../types';
import { parseFrDateStrict } from '../utils/productionExport';

type PeriodKey = 'week' | 'month' | 'quarter' | 'year' | 'custom';

const PERIOD_LABELS: Record<PeriodKey, string> = {
  week: 'Cette semaine',
  month: 'Ce mois',
  quarter: 'Ce trimestre',
  year: 'Cette année',
  custom: 'Période personnalisée',
};

const BRANCH_COLORS = [
  'bg-light-primary',
  'bg-light-secondary',
  'bg-info',
  'bg-warning',
  'bg-brand-teal',
  'bg-light-outline',
];

function isDateInRange(dateStr: string, start: Date | null, end: Date | null): boolean {
  if (!start || !end) return false;
  const dt = parseFrDateStrict(dateStr);
  if (!dt) return false;
  const ts = dt.getTime();
  return ts >= start.getTime() && ts <= end.getTime();
}

export const ReportsPage: React.FC = () => {
  const { clients, contracts, claims, navigate, showToast } = useApp();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [startDate, setStartDate] = useState('01/11/2026');
  const [endDate, setEndDate] = useState('02/12/2026');

  const periodRange = useMemo(() => {
    switch (period) {
      case 'week':
        return {
          start: parseFrDateStrict('25/11/2026'),
          end: parseFrDateStrict('02/12/2026'),
          subtitle: 'cette semaine',
        };
      case 'quarter':
        return {
          start: parseFrDateStrict('01/10/2026'),
          end: parseFrDateStrict('02/12/2026'),
          subtitle: 'ce trimestre',
        };
      case 'year':
        return {
          start: parseFrDateStrict('01/01/2026'),
          end: parseFrDateStrict('31/12/2026'),
          subtitle: 'cette année',
        };
      case 'custom':
        return {
          start: parseFrDateStrict(startDate),
          end: parseFrDateStrict(endDate),
          subtitle: `${startDate} – ${endDate}`,
        };
      case 'month':
      default:
        return {
          start: parseFrDateStrict('02/11/2026'),
          end: parseFrDateStrict('02/12/2026'),
          subtitle: 'sur 30 jours',
        };
    }
  }, [period, startDate, endDate]);

  const totalClients = clients.length;
  const newClientsInPeriod = useMemo(
    () =>
      clients.filter((c) => isDateInRange(c.createdAt, periodRange.start, periodRange.end)).length,
    [clients, periodRange]
  );

  const activeContractsList = useMemo(
    () => contracts.filter((c) => c.status === 'Actif' || c.status === 'À renouveler'),
    [contracts]
  );
  const activeContracts = activeContractsList.length;
  const newContractsInPeriod = useMemo(
    () =>
      contracts.filter((c) => isDateInRange(c.startDate, periodRange.start, periodRange.end)).length,
    [contracts, periodRange]
  );

  const renewalsCount = useMemo(
    () =>
      contracts.filter(
        (c) =>
          c.status !== 'Suspendu' &&
          c.daysRemaining >= 0 &&
          c.daysRemaining <= 30 &&
          c.renewalStatus !== 'Renouvelé'
      ).length,
    [contracts]
  );

  const claimsInPeriod = useMemo(
    () => claims.filter((c) => isDateInRange(c.declaredDate, periodRange.start, periodRange.end)),
    [claims, periodRange]
  );
  const totalClaims = claimsInPeriod.length;
  const closedClaims = claimsInPeriod.filter(
    (c) => c.status === 'Indemnisé' || c.status === 'Clôturé'
  ).length;

  const periodGrowthText =
    period === 'custom'
      ? `+${newClientsInPeriod} (${startDate} – ${endDate})`
      : `+${newClientsInPeriod} ${periodRange.subtitle}`;

  // Graphique 1: Évolution réelle du portefeuille clients (Juil..Déc 2026)
  const { clientSeries, clientAxisTicks } = useMemo(() => {
    const months = [
      { label: 'Juil', cutoff: parseFrDateStrict('31/07/2026')! },
      { label: 'Août', cutoff: parseFrDateStrict('31/08/2026')! },
      { label: 'Sept', cutoff: parseFrDateStrict('30/09/2026')! },
      { label: 'Oct', cutoff: parseFrDateStrict('31/10/2026')! },
      { label: 'Nov', cutoff: parseFrDateStrict('30/11/2026')! },
      { label: 'Déc', cutoff: parseFrDateStrict('31/12/2026')! },
    ];
    const counts = months.map((m) => ({
      label: m.label,
      value: clients.filter((c) => {
        const dt = parseFrDateStrict(c.createdAt);
        return dt ? dt.getTime() <= m.cutoff.getTime() : false;
      }).length,
    }));
    const rawMin = Math.min(...counts.map((c) => c.value));
    const rawMax = Math.max(...counts.map((c) => c.value));
    const scaleMin = Math.max(0, rawMin - 1);
    const scaleMax = Math.max(scaleMin + 4, rawMax + 1);
    const span = scaleMax - scaleMin;
    const xCoords = [70, 158, 246, 334, 422, 510];
    const series = counts.map((pt, i) => ({
      ...pt,
      x: xCoords[i],
      y: Math.round(180 - ((pt.value - scaleMin) / span) * 145),
    }));
    const ticks = [
      Math.round(scaleMax),
      Math.round(scaleMin + (span * 2) / 3),
      Math.round(scaleMin + span / 3),
      Math.round(scaleMin),
    ];
    return { clientSeries: series, clientAxisTicks: ticks };
  }, [clients]);

  const polylinePoints = clientSeries.map((p) => `${p.x},${p.y}`).join(' ');

  // Graphique 2: Répartition réelle des contrats actifs par branche
  const contractBranches = useMemo(() => {
    if (activeContractsList.length === 0) return [];
    const countsByType = new Map<string, number>();
    activeContractsList.forEach((ct) => {
      countsByType.set(ct.type, (countsByType.get(ct.type) ?? 0) + 1);
    });
    const sorted = Array.from(countsByType.entries()).sort((a, b) => b[1] - a[1]);
    const topFive = sorted.slice(0, 5).map(([label, count], idx) => ({
      label,
      count,
      color: BRANCH_COLORS[idx] ?? 'bg-light-primary',
    }));
    if (sorted.length > 5) {
      const otherCount = sorted.slice(5).reduce((acc, [, count]) => acc + count, 0);
      topFive.push({ label: 'Autres', count: otherCount, color: BRANCH_COLORS[5] });
    }
    const sum = activeContractsList.length;
    return topFive.map((item) => ({
      ...item,
      pct: Math.round((item.count / sum) * 100),
    }));
  }, [activeContractsList]);

  // Graphique 3: Échéances réelles par mois (Déc 2026 – Mai 2027, hors Suspendu)
  const renewalBars = useMemo(() => {
    const slots = [
      { month: 'Déc', year: 2026, m: 12, fill: '#B45309', x: 55, bold: true },
      { month: 'Jan', year: 2027, m: 1, fill: '#0F2547', x: 122, bold: false },
      { month: 'Fév', year: 2027, m: 2, fill: '#0F2547', x: 189, bold: false },
      { month: 'Mar', year: 2027, m: 3, fill: '#0F2547', x: 256, bold: false },
      { month: 'Avr', year: 2027, m: 4, fill: '#006A61', x: 323, bold: false },
      { month: 'Mai', year: 2027, m: 5, fill: '#006A61', x: 390, bold: false },
    ];
    const withValues = slots.map((slot) => ({
      ...slot,
      value: contracts.filter((ct) => {
        if (ct.status === 'Suspendu') return false;
        const dt = parseFrDateStrict(ct.endDate);
        return dt ? dt.getUTCFullYear() === slot.year && dt.getUTCMonth() + 1 === slot.m : false;
      }).length,
    }));
    const maxVal = Math.max(1, ...withValues.map((b) => b.value));
    return withValues.map((b) => ({
      ...b,
      height: b.value === 0 ? 4 : Math.max(18, Math.round((b.value / maxVal) * 130)),
    }));
  }, [contracts]);

  // Graphique 4: Répartition des sinistres de la période par statut
  const claimStatusBreakdown = useMemo(() => {
    const countFor = (status: ClaimStatus) =>
      claimsInPeriod.filter((c) => c.status === status).length;
    return [
      { label: 'Déclaré', dot: 'bg-light-primary', value: countFor('Déclaré') },
      { label: 'En cours', dot: 'bg-info', value: countFor('En cours') },
      {
        label: 'En attente de pièces',
        dot: 'bg-warning',
        value: countFor('En attente de pièces'),
      },
      {
        label: 'En attente assureur',
        dot: 'bg-light-secondary',
        value: countFor("En attente de l'assureur"),
      },
      { label: 'Indemnisé', dot: 'bg-success', value: countFor('Indemnisé') },
      { label: 'Refusé', dot: 'bg-light-error', value: countFor('Refusé') },
      { label: 'Clôturé', dot: 'bg-light-outline', value: countFor('Clôturé'), full: true },
    ];
  }, [claimsInPeriod]);

  // Graphique 5: Évolution mensuelle réelle des sinistres (Juil..Déc 2026)
  const claimsEvolution = useMemo(() => {
    const slots = [
      { month: 'Juil', m: 7, x: 48, bold: false },
      { month: 'Août', m: 8, x: 118, bold: false },
      { month: 'Sept', m: 9, x: 188, bold: false },
      { month: 'Oct', m: 10, x: 258, bold: false },
      { month: 'Nov', m: 11, x: 328, bold: false },
      { month: 'Déc', m: 12, x: 398, bold: true },
    ];
    const counts = slots.map((slot) => {
      const regCount = claims.filter((c) => {
        const dt = parseFrDateStrict(c.declaredDate);
        return dt ? dt.getUTCFullYear() === 2026 && dt.getUTCMonth() + 1 === slot.m : false;
      }).length;
      const closedCount = claims.filter((c) => {
        if (c.status !== 'Indemnisé' && c.status !== 'Clôturé') return false;
        const dt = parseFrDateStrict(c.lastUpdated);
        return dt ? dt.getUTCFullYear() === 2026 && dt.getUTCMonth() + 1 === slot.m : false;
      }).length;
      return { ...slot, regCount, closedCount };
    });
    const maxEvo = Math.max(1, ...counts.flatMap((c) => [c.regCount, c.closedCount]));
    return counts.map((c) => ({
      ...c,
      regH: c.regCount === 0 ? 4 : Math.max(14, Math.round((c.regCount / maxEvo) * 120)),
      closedH: c.closedCount === 0 ? 4 : Math.max(14, Math.round((c.closedCount / maxEvo) * 120)),
    }));
  }, [claims]);

  const latestClient = clients[0];
  const latestContract = contracts[0];
  const latestClaim = claims[0];
  const latestClosedClaim = claims.find(
    (c) => c.status === 'Indemnisé' || c.status === 'Clôturé'
  );

  const handlePrint = () => {
    showToast('Préparation de l’impression du rapport...');
    window.print();
  };

  const handleExportCsv = () => {
    const rows = [
      ['Indicateur', 'Valeur', 'Période'],
      ['Total des clients', String(totalClients), PERIOD_LABELS[period]],
      ['Nouveaux clients sur la période', String(newClientsInPeriod), PERIOD_LABELS[period]],
      ['Contrats actifs', String(activeContracts), PERIOD_LABELS[period]],
      ['Nouveaux contrats sur la période', String(newContractsInPeriod), PERIOD_LABELS[period]],
      ['Contrats à renouveler (30j)', String(renewalsCount), PERIOD_LABELS[period]],
      ['Sinistres déclarés sur la période', String(totalClaims), PERIOD_LABELS[period]],
      ['Sinistres clôturés sur la période', String(closedClaims), PERIOD_LABELS[period]],
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${v}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rapport-assurflow-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Rapport exporté (${PERIOD_LABELS[period]}).`);
  };

  return (
    <>
      {/* Header & Actions */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Rapports et statistiques
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Analysez votre portefeuille et suivez les performances de votre activité.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            aria-label="Période du rapport"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
          >
            <option value="week">Cette semaine</option>
            <option value="month">Ce mois</option>
            <option value="quarter">Ce trimestre</option>
            <option value="year">Cette année</option>
            <option value="custom">Période personnalisée</option>
          </select>

          <button
            type="button"
            onClick={() =>
              showToast(`Données filtrées sur la période : ${PERIOD_LABELS[period]}.`)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              filter_list
            </span>
            <span>Filtrer par période</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              print
            </span>
            <span>Imprimer le rapport</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              download
            </span>
            <span>Exporter le rapport</span>
          </button>
        </div>
      </section>

      {/* Custom period row */}
      {period === 'custom' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-wrap items-end gap-gutter-md">
          <div className="flex flex-col gap-1">
            <label htmlFor="date-start" className="font-label text-label-md text-light-on-surface">
              Date de début
            </label>
            <input
              id="date-start"
              type="text"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="date-end" className="font-label text-label-md text-light-on-surface">
              Date de fin
            </label>
            <input
              id="date-end"
              type="text"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              showToast(`Période personnalisée appliquée : ${startDate} – ${endDate}.`)
            }
            className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md"
          >
            Appliquer
          </button>
        </section>
      )}

      {/* 5 Main KPI Cards */}
      <section
        aria-label="Indicateurs principaux"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total des clients
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {totalClients}
          </p>
          <span className="font-body text-body-sm text-light-secondary">
            {periodGrowthText}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Contrats actifs
          </span>
          <p className="font-headline text-display-md-mobile text-light-primary tabular-nums">
            {activeContracts}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            +{newContractsInPeriod} effet(s) {periodRange.subtitle}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Contrats à renouveler
          </span>
          <p className="font-headline text-display-md-mobile text-warning tabular-nums">
            {renewalsCount}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Échéance sous 30 jours
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Sinistres déclarés
          </span>
          <p className="font-headline text-display-md-mobile text-info tabular-nums">
            {totalClaims}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {claims.length} dossier{claims.length > 1 ? 's' : ''} au total
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Sinistres clôturés
          </span>
          <p className="font-headline text-display-md-mobile text-success tabular-nums">
            {closedClaims}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Soldés sur la période
          </span>
        </article>
      </section>

      {/* Row 1: Graphique 1 (Évolution des clients) & Graphique 2 (Répartition des contrats) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Évolution des clients
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cumul des clients enregistrés de juillet à décembre 2026 ({PERIOD_LABELS[period]})
              </p>
            </div>
            <span className="font-mono text-mono-md text-light-secondary tabular-nums">
              {clientSeries[0]?.value ?? 0} → {totalClients}
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 560 220"
              className="w-full min-w-[440px] h-52"
              role="img"
              aria-label="Courbe d'évolution du nombre de clients de juillet à décembre 2026"
            >
              <line x1="40" y1="30" x2="540" y2="30" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="40" y1="80" x2="540" y2="80" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="40" y1="130" x2="540" y2="130" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="40" y1="180" x2="540" y2="180" stroke="#C5C6CF" />

              <text x="10" y="34" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                {clientAxisTicks[0]}
              </text>
              <text x="10" y="84" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                {clientAxisTicks[1]}
              </text>
              <text x="10" y="134" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                {clientAxisTicks[2]}
              </text>
              <text x="10" y="184" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                {clientAxisTicks[3]}
              </text>

              <polyline
                fill="none"
                stroke="#0F2547"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />

              {clientSeries.map((pt, idx) => {
                const isLast = idx === clientSeries.length - 1;
                return (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLast ? 5.5 : 4.5}
                      fill={isLast ? '#006A61' : '#0F2547'}
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 12}
                      textAnchor="middle"
                      fill={isLast ? '#006A61' : '#0B1C30'}
                      fontSize="11"
                      fontWeight={isLast ? '700' : '600'}
                      fontFamily="Source Code Pro"
                    >
                      {pt.value}
                    </text>
                    <text
                      x={pt.x}
                      y="202"
                      textAnchor="middle"
                      fill={isLast ? '#0B1C30' : '#44474E'}
                      fontSize="11"
                      fontWeight={isLast ? '600' : '400'}
                      fontFamily="Instrument Sans"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Répartition des contrats
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {activeContracts} contrats actifs par branche
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {contractBranches.length > 0 ? (
              contractBranches.map((branch) => (
                <div key={branch.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface">
                      {branch.label}
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {branch.count} ({branch.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container-low overflow-hidden">
                    <div
                      className={`h-full ${branch.color} rounded-full`}
                      style={{ width: `${branch.pct}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Aucun contrat actif enregistré.
              </p>
            )}
          </div>
        </article>
      </section>

      {/* Row 2: Graphique 3 (Suivi des échéances) & Graphique 4 (Répartition des sinistres) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Suivi des échéances
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Contrats arrivant à échéance par mois
            </p>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 480 210"
              className="w-full min-w-[380px] h-48"
              role="img"
              aria-label="Nombre de contrats à renouveler par mois"
            >
              <line x1="36" y1="30" x2="460" y2="30" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="36" y1="80" x2="460" y2="80" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="36" y1="130" x2="460" y2="130" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="36" y1="175" x2="460" y2="175" stroke="#C5C6CF" />

              {renewalBars.map((bar) => {
                const y = 175 - bar.height;
                return (
                  <g key={bar.month}>
                    <rect x={bar.x} y={y} width="38" height={bar.height} rx="4" fill={bar.fill} />
                    <text
                      x={bar.x + 19}
                      y={y - 8}
                      textAnchor="middle"
                      fill="#0B1C30"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Source Code Pro"
                    >
                      {bar.value}
                    </text>
                    <text
                      x={bar.x + 19}
                      y="196"
                      textAnchor="middle"
                      fill={bar.bold ? '#0B1C30' : '#44474E'}
                      fontSize="11"
                      fontWeight={bar.bold ? '600' : '400'}
                      fontFamily="Instrument Sans"
                    >
                      {bar.month}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </article>

        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Répartition des sinistres
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {totalClaims} dossier{totalClaims > 1 ? 's' : ''} sur la période ({PERIOD_LABELS[period]})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3">
            {claimStatusBreakdown.map((item) => (
              <div
                key={item.label}
                className={`flex items-center justify-between py-1.5 ${
                  item.full ? 'sm:col-span-2' : 'border-b border-light-outline-variant'
                }`}
              >
                <span className="inline-flex items-center gap-2 font-body text-body-md text-light-on-surface">
                  <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                  {item.label}
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Row 3: Graphique 5 (Évolution des sinistres) & Activité récente */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Évolution des sinistres
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Dossiers enregistrés vs clôturés
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-primary" />
                Enregistrés
              </span>
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-success" />
                Clôturés
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 480 200"
              className="w-full min-w-[380px] h-44"
              role="img"
              aria-label="Évolution mensuelle des sinistres enregistrés et clôturés"
            >
              <line x1="30" y1="30" x2="460" y2="30" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="30" y1="95" x2="460" y2="95" stroke="#E1E2EB" strokeDasharray="4 4" />
              <line x1="30" y1="165" x2="460" y2="165" stroke="#C5C6CF" />

              {claimsEvolution.map((col) => (
                <g key={col.month}>
                  <rect
                    x={col.x}
                    y={165 - col.regH}
                    width="16"
                    height={col.regH}
                    rx="2"
                    fill="#0F2547"
                  />
                  {col.regCount > 0 && (
                    <text
                      x={col.x + 8}
                      y={165 - col.regH - 6}
                      textAnchor="middle"
                      fill="#0F2547"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="Source Code Pro"
                    >
                      {col.regCount}
                    </text>
                  )}
                  <rect
                    x={col.x + 20}
                    y={165 - col.closedH}
                    width="16"
                    height={col.closedH}
                    rx="2"
                    fill="#15803D"
                  />
                  {col.closedCount > 0 && (
                    <text
                      x={col.x + 28}
                      y={165 - col.closedH - 6}
                      textAnchor="middle"
                      fill="#15803D"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="Source Code Pro"
                    >
                      {col.closedCount}
                    </text>
                  )}
                  <text
                    x={col.x + 18}
                    y="186"
                    textAnchor="middle"
                    fill={col.bold ? '#0B1C30' : '#44474E'}
                    fontSize="11"
                    fontWeight={col.bold ? '600' : '400'}
                    fontFamily="Instrument Sans"
                  >
                    {col.month}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </article>

        {/* Activité récente */}
        <article className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Activité récente
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Derniers mouvements enregistrés dans le cabinet
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <button
              type="button"
              disabled={!latestClient}
              onClick={() =>
                latestClient && navigate('client-detail', { clientId: latestClient.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low disabled:opacity-60 disabled:cursor-default"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux clients
              </span>
              <p className="font-title text-title-sm text-light-on-surface mt-1">
                {latestClient?.name ?? 'Aucun client'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {latestClient ? `Ajouté le ${latestClient.createdAt}` : '—'}
              </p>
            </button>

            <button
              type="button"
              disabled={!latestContract}
              onClick={() =>
                latestContract
                  ? navigate('contracts', { contractId: latestContract.id })
                  : navigate('contracts')
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low disabled:opacity-60 disabled:cursor-default"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux contrats
              </span>
              <p className="font-mono text-mono-md text-light-primary mt-1">
                {latestContract?.reference ?? 'Aucun contrat'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {latestContract
                  ? `Prime : ${formatFcfa(latestContract.ttcPremiumFcfa ?? latestContract.premiumFcfa)}`
                  : '—'}
              </p>
            </button>

            <button
              type="button"
              disabled={!latestClaim}
              onClick={() =>
                latestClaim && navigate('claim-detail', { claimId: latestClaim.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low disabled:opacity-60 disabled:cursor-default"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux sinistres
              </span>
              <p className="font-mono text-mono-md text-warning mt-1">
                {latestClaim?.reference ?? 'Aucun sinistre'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {latestClaim ? `Déclaré le ${latestClaim.declaredDate}` : '—'}
              </p>
            </button>

            <button
              type="button"
              disabled={!latestClosedClaim}
              onClick={() =>
                latestClosedClaim &&
                navigate('claim-detail', { claimId: latestClosedClaim.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low disabled:opacity-60 disabled:cursor-default"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Dernières clôtures
              </span>
              <p className="font-mono text-mono-md text-success mt-1">
                {latestClosedClaim?.reference ?? 'Aucune clôture'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {latestClosedClaim ? `Clôturé le ${latestClosedClaim.lastUpdated}` : '—'}
              </p>
            </button>
          </div>
        </article>
      </section>
    </>
  );
};
