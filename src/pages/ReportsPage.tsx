import React, { useMemo, useState } from 'react';
import { formatFcfa, useApp } from '../context/AppContext';
import { SEED_CLAIMS, SEED_CLIENTS, SEED_CONTRACTS } from '../data/seedData';

type PeriodKey = 'week' | 'month' | 'quarter' | 'year' | 'custom';

const PERIOD_LABELS: Record<PeriodKey, string> = {
  week: 'Cette semaine',
  month: 'Ce mois',
  quarter: 'Ce trimestre',
  year: 'Cette année',
  custom: 'Période personnalisée',
};

export const ReportsPage: React.FC = () => {
  const { clients, contracts, claims, navigate, showToast } = useApp();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [startDate, setStartDate] = useState('01/11/2026');
  const [endDate, setEndDate] = useState('02/12/2026');

  const clientDelta = clients.length - SEED_CLIENTS.length;
  const contractDelta = contracts.length - SEED_CONTRACTS.length;
  const claimDelta = claims.length - SEED_CLAIMS.length;
  const closedClaimDelta =
    claims.filter((c) => c.status === 'Indemnisé' || c.status === 'Clôturé').length -
    SEED_CLAIMS.filter((c) => c.status === 'Indemnisé' || c.status === 'Clôturé').length;
  const renewalDelta =
    contracts.filter(
      (c) => (c.status === 'À renouveler' || c.daysRemaining <= 30) && c.renewalStatus !== 'Renouvelé'
    ).length -
    SEED_CONTRACTS.filter(
      (c) => (c.status === 'À renouveler' || c.daysRemaining <= 30) && c.renewalStatus !== 'Renouvelé'
    ).length;

  const periodFactor = useMemo(() => {
    switch (period) {
      case 'week':
        return { clientGrowth: `+${2 + clientDelta} cette semaine`, scale: 0.35 };
      case 'quarter':
        return { clientGrowth: `+${21 + clientDelta} ce trimestre`, scale: 1.4 };
      case 'year':
        return { clientGrowth: `+${54 + clientDelta} cette année`, scale: 2.1 };
      case 'custom':
        return { clientGrowth: `${startDate} – ${endDate}`, scale: 1.0 };
      case 'month':
      default:
        return { clientGrowth: `+${6 + clientDelta} ce mois-ci`, scale: 1.0 };
    }
  }, [period, clientDelta, startDate, endDate]);

  const totalClients = 184 + clientDelta;
  const activeContracts = 246 + contractDelta;
  const renewalsCount = Math.max(0, 18 + renewalDelta);
  const totalClaims = 42 + claimDelta;
  const closedClaims = 16 + closedClaimDelta;

  // Graphique 1: Client evolution points reacting to latest totalClients
  const clientSeries = useMemo(() => {
    const base = [
      { label: 'Juil', value: 148 },
      { label: 'Août', value: 156 },
      { label: 'Sept', value: 163 },
      { label: 'Oct', value: 171 },
      { label: 'Nov', value: 178 },
      { label: 'Déc', value: totalClients },
    ];
    const xCoords = [70, 158, 246, 334, 422, 510];
    return base.map((pt, i) => {
      const clampedVal = Math.min(200, Math.max(130, pt.value));
      const y = Math.round(180 - ((clampedVal - 130) / 60) * 150);
      return { ...pt, x: xCoords[i], y };
    });
  }, [totalClients]);

  const polylinePoints = clientSeries.map((p) => `${p.x},${p.y}`).join(' ');

  // Graphique 2: Contract distribution by branch
  const contractBranches = useMemo(() => {
    const autoDelta =
      contracts.filter((c) => c.type === 'Automobile').length -
      SEED_CONTRACTS.filter((c) => c.type === 'Automobile').length;
    const santeDelta =
      contracts.filter((c) => c.type === 'Santé').length -
      SEED_CONTRACTS.filter((c) => c.type === 'Santé').length;
    const habDelta =
      contracts.filter((c) => c.type === 'Habitation').length -
      SEED_CONTRACTS.filter((c) => c.type === 'Habitation').length;
    const mrpDelta =
      contracts.filter((c) => c.type === 'Multirisque pro').length -
      SEED_CONTRACTS.filter((c) => c.type === 'Multirisque pro').length;
    const rcDelta =
      contracts.filter((c) => c.type === 'Responsabilité civile').length -
      SEED_CONTRACTS.filter((c) => c.type === 'Responsabilité civile').length;
    const namedBranches = new Set([
      'Automobile',
      'Santé',
      'Habitation',
      'Multirisque pro',
      'Responsabilité civile',
    ]);
    const otherDelta =
      contracts.filter((c) => !namedBranches.has(c.type)).length -
      SEED_CONTRACTS.filter((c) => !namedBranches.has(c.type)).length;

    const raw = [
      { label: 'Automobile', count: Math.max(0, 98 + autoDelta), color: 'bg-light-primary' },
      { label: 'Santé', count: Math.max(0, 52 + santeDelta), color: 'bg-light-secondary' },
      { label: 'Habitation', count: Math.max(0, 38 + habDelta), color: 'bg-info' },
      {
        label: 'Multirisque professionnelle',
        count: Math.max(0, 29 + mrpDelta),
        color: 'bg-warning',
      },
      { label: 'Responsabilité civile', count: Math.max(0, 19 + rcDelta), color: 'bg-brand-teal' },
      { label: 'Autres', count: Math.max(0, 10 + otherDelta), color: 'bg-light-outline' },
    ];
    const sum = raw.reduce((acc, r) => acc + r.count, 0) || 1;
    return raw.map((r) => ({ ...r, pct: Math.round((r.count / sum) * 100) }));
  }, [contracts]);

  // Graphique 3: Renewals by month
  const renewalBars = useMemo(
    () => [
      { month: 'Déc', value: renewalsCount, fill: '#B45309', x: 55, bold: true },
      { month: 'Jan', value: 24, fill: '#0F2547', x: 122, bold: false },
      { month: 'Fév', value: 15, fill: '#0F2547', x: 189, bold: false },
      { month: 'Mar', value: 21, fill: '#0F2547', x: 256, bold: false },
      { month: 'Avr', value: 12, fill: '#006A61', x: 323, bold: false },
      { month: 'Mai', value: 19, fill: '#006A61', x: 390, bold: false },
    ],
    [renewalsCount]
  );

  // Graphique 4: Claims by status
  const claimStatusBreakdown = useMemo(() => {
    const countFor = (
      base: number,
      status: (typeof SEED_CLAIMS)[number]['status']
    ) =>
      Math.max(
        0,
        base +
          claims.filter((c) => c.status === status).length -
          SEED_CLAIMS.filter((c) => c.status === status).length
      );
    return [
      { label: 'Déclaré', dot: 'bg-light-primary', value: countFor(4, 'Déclaré') },
      { label: 'En cours', dot: 'bg-info', value: countFor(9, 'En cours') },
      {
        label: 'En attente de pièces',
        dot: 'bg-warning',
        value: countFor(4, 'En attente de pièces'),
      },
      {
        label: 'En attente assureur',
        dot: 'bg-light-secondary',
        value: countFor(5, "En attente de l'assureur"),
      },
      { label: 'Indemnisé', dot: 'bg-success', value: countFor(3, 'Indemnisé') },
      { label: 'Refusé', dot: 'bg-light-error', value: countFor(1, 'Refusé') },
      { label: 'Clôturé', dot: 'bg-light-outline', value: countFor(16, 'Clôturé'), full: true },
    ];
  }, [claims]);

  // Graphique 5: Claims evolution (Enregistrés vs Clôturés)
  const claimsEvolution = [
    { month: 'Juil', x: 48, regH: 70, closedH: 50, bold: false },
    { month: 'Août', x: 118, regH: 90, closedH: 60, bold: false },
    { month: 'Sept', x: 188, regH: 80, closedH: 70, bold: false },
    { month: 'Oct', x: 258, regH: 100, closedH: 70, bold: false },
    { month: 'Nov', x: 328, regH: 80, closedH: 60, bold: false },
    {
      month: 'Déc',
      x: 398,
      regH: Math.min(125, 60 + Math.max(0, claimDelta) * 10),
      closedH: Math.min(125, 40 + Math.max(0, closedClaimDelta) * 10),
      bold: true,
    },
  ];

  const latestClient = clients[0];
  const latestContract = contracts[0];
  const latestClaim = claims[0];
  const latestClosedClaim =
    claims.find((c) => c.status === 'Indemnisé' || c.status === 'Clôturé') ?? claims[0];

  const handlePrint = () => {
    showToast('Préparation de l’impression du rapport...');
    window.print();
  };

  const handleExportCsv = () => {
    const rows = [
      ['Indicateur', 'Valeur', 'Période'],
      ['Total des clients', String(totalClients), PERIOD_LABELS[period]],
      ['Contrats actifs', String(activeContracts), PERIOD_LABELS[period]],
      ['Contrats à renouveler', String(renewalsCount), PERIOD_LABELS[period]],
      ['Sinistres enregistrés', String(totalClaims), PERIOD_LABELS[period]],
      ['Sinistres clôturés', String(closedClaims), PERIOD_LABELS[period]],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(';')).join('\n');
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
            {periodFactor.clientGrowth}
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
            Toutes branches confondues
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
            Sinistres enregistrés
          </span>
          <p className="font-headline text-display-md-mobile text-info tabular-nums">
            {totalClaims}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Portefeuille actif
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
            Dossiers soldés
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
                Nombre total de clients suivis sur les 6 derniers mois ({PERIOD_LABELS[period]})
              </p>
            </div>
            <span className="font-mono text-mono-md text-light-secondary tabular-nums">
              148 → {totalClients}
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
                190
              </text>
              <text x="10" y="84" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                170
              </text>
              <text x="10" y="134" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                150
              </text>
              <text x="10" y="184" fill="#44474E" fontSize="11" fontFamily="Instrument Sans">
                130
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
            {contractBranches.map((branch) => (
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
            ))}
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
                const height = Math.min(140, Math.max(20, bar.value * 5));
                const y = 175 - height;
                return (
                  <g key={bar.month}>
                    <rect x={bar.x} y={y} width="38" height={height} rx="4" fill={bar.fill} />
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
              {totalClaims} dossiers de sinistres par statut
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
                  <rect
                    x={col.x + 20}
                    y={165 - col.closedH}
                    width="16"
                    height={col.closedH}
                    rx="2"
                    fill="#15803D"
                  />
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
              onClick={() =>
                latestClient && navigate('client-detail', { clientId: latestClient.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux clients
              </span>
              <p className="font-title text-title-sm text-light-on-surface mt-1">
                {latestClient?.name ?? 'Fatou Sow'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Ajouté le {latestClient?.createdAt ?? '01/12/2026'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate('contracts')}
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux contrats
              </span>
              <p className="font-mono text-mono-md text-light-primary mt-1">
                {latestContract?.reference ?? 'AXA-AUTO-2026-009'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Prime :{' '}
                {latestContract ? formatFcfa(latestContract.premiumFcfa) : '485 000 FCFA'}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                latestClaim && navigate('claim-detail', { claimId: latestClaim.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nouveaux sinistres
              </span>
              <p className="font-mono text-mono-md text-warning mt-1">
                {latestClaim?.reference ?? 'SIN-2026-041'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Déclaré le {latestClaim?.declaredDate ?? '01/12/2026'}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                latestClosedClaim &&
                navigate('claim-detail', { claimId: latestClosedClaim.id })
              }
              className="p-3 rounded bg-light-surface border border-light-outline-variant text-left hover:bg-light-surface-container-low"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Dernières clôtures
              </span>
              <p className="font-mono text-mono-md text-success mt-1">
                {latestClosedClaim?.reference ?? 'SIN-2026-028'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Clôturé le {latestClosedClaim?.lastUpdated ?? '27/11/2026'}
              </p>
            </button>
          </div>
        </article>
      </section>
    </>
  );
};
