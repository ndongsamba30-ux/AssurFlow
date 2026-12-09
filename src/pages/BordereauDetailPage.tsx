import React, { useEffect, useMemo, useState } from 'react';
import {
  BordereauCategoryBadge,
  BordereauNatureBadge,
  BordereauStatusBadge,
  ReserveStatusBadge,
} from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import {
  Bordereau,
  BordereauEmissionState,
  BordereauLine,
  buildGroupedBordereauLines,
  exportBordereauDetailedCsv,
  exportBordereauSyntheticCsv,
  getEffectiveBordereauData,
} from '../utils/bordereaux';

type DetailViewMode = 'detaillee' | 'regroupee';
type DetailTab = 'lignes' | 'a-verifier' | 'ventilation' | 'reserves';

export const BordereauDetailPage: React.FC = () => {
  const {
    bordereaux,
    cabinet,
    navParams,
    navigate,
    refreshProvisionalBordereau,
    validateBordereau,
    cancelProvisionalBordereau,
    createComplementaryBordereau,
    createRectifyingBordereau,
    updateBordereauObservations,
    showToast,
  } = useApp();

  const bordereau = useMemo<Bordereau | undefined>(() => {
    if (navParams.bordereauId) {
      return bordereaux.find((b) => b.id === navParams.bordereauId) ?? bordereaux[0];
    }
    return bordereaux[0];
  }, [bordereaux, navParams.bordereauId]);

  const [viewMode, setViewMode] = useState<DetailViewMode>('detaillee');
  const [activeTab, setActiveTab] = useState<DetailTab>('lignes');
  const [expandedRowIds, setExpandedRowIds] = useState<Record<string, boolean>>({});
  const [obsDraft, setObsDraft] = useState<string | null>(null);

  // Lifecycle modals
  const [validateModalOpen, setValidateModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rectifyModalOpen, setRectifyModalOpen] = useState(false);
  const [rectifyReason, setRectifyReason] = useState('');

  // Réinitialiser le brouillon d'observations à chaque changement de bordereau consulté
  useEffect(() => {
    setObsDraft(null);
    setExpandedRowIds({});
  }, [bordereau?.id]);

  const effective = useMemo(
    () => (bordereau ? getEffectiveBordereauData(bordereau) : null),
    [bordereau]
  );

  const displayedLines: BordereauLine[] = useMemo(() => {
    if (!bordereau || !effective) return [];
    if (viewMode === 'regroupee') {
      return buildGroupedBordereauLines(effective.lines, bordereau.periodLabel);
    }
    return effective.lines;
  }, [bordereau, effective, viewMode]);

  const childBordereaux = useMemo(() => {
    if (!bordereau) return [];
    return bordereaux.filter(
      (b) =>
        b.parentBordereauId === bordereau.id ||
        b.rectifiesBordereauId === bordereau.id
    );
  }, [bordereaux, bordereau]);

  if (!bordereau || !effective) {
    return (
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-headline text-headline-md text-light-on-surface">
          Aucun bordereau sélectionné
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Retournez à la liste des bordereaux pour en consulter ou en générer un nouveau.
        </p>
        <button
          type="button"
          onClick={() => navigate('bordereaux')}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
        >
          Retour aux bordereaux
        </button>
      </section>
    );
  }

  const isProvisional = bordereau.status === 'Provisoire';
  const isValidated = bordereau.status === 'Validé';
  const isPartialContractTotals = Boolean(
    effective.totals.hasPartialContractTotals ||
      (effective.totals.hasUnventilatedOperations &&
        effective.lines.some(
          (l) =>
            !l.isContractReferenceOnly &&
            (l.netPremiumFcfa == null ||
              l.ttcPremiumFcfa == null ||
              l.commissionCalculatedFcfa == null)
        ))
  );
  const hasInformativeReferences = effective.lines.some(
    (l) => l.isContractReferenceOnly
  );

  const toggleExpand = (lineId: string) => {
    setExpandedRowIds((prev) => ({ ...prev, [lineId]: !prev[lineId] }));
  };

  const formatStateBadge = (state: BordereauEmissionState) => {
    switch (state) {
      case 'mouvement_enregistre':
        return {
          label: 'Mouvement financier enregistré',
          cls: 'bg-success-container text-on-success-container',
        };
      case 'mouvement_en_attente':
        return {
          label: 'Mouvement financier en attente',
          cls: 'bg-warning-container text-on-warning-container',
        };
      case 'reglement':
        return {
          label: 'Règlement enregistré',
          cls: 'bg-info-container text-on-info-container',
        };
      case 'emission_enregistree':
      default:
        return {
          label: 'Émission contractuelle enregistrée',
          cls: 'bg-light-surface-container-low text-light-primary',
        };
    }
  };

  const getDateRuleLabel = (rule: Bordereau['dateReferenceRule']) => {
    if (rule === 'subscriptionDate') return 'Date de souscription';
    if (rule === 'startDate') return "Date d'effet (prise d'effet)";
    return "Date d'opération du compte courant";
  };

  const handleRefresh = () => {
    const updated = refreshProvisionalBordereau(bordereau.id);
    if (updated) {
      showToast(`Bordereau ${updated.reference} actualisé depuis les données sources.`);
    }
  };

  const handleConfirmValidate = () => {
    const res = validateBordereau(bordereau.id);
    setValidateModalOpen(false);
    if (res) {
      showToast(
        `Bordereau ${res.reference} validé et figé (aucune écriture comptable générée).`
      );
    }
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cancelProvisionalBordereau(bordereau.id, cancelReason);
    setCancelModalOpen(false);
    setCancelReason('');
    if (res) {
      showToast(`Bordereau provisoire ${res.reference} annulé. Sources libérées.`);
    }
  };

  const handleCreateComplementary = () => {
    const comp = createComplementaryBordereau(bordereau.id);
    if (comp) {
      showToast(`Bordereau complémentaire créé : ${comp.reference}`);
      navigate('bordereau-detail', { bordereauId: comp.id });
    }
  };

  const handleConfirmRectify = (e: React.FormEvent) => {
    e.preventDefault();
    const rect = createRectifyingBordereau(bordereau.id, rectifyReason);
    setRectifyModalOpen(false);
    setRectifyReason('');
    if (rect) {
      showToast(`Bordereau rectificatif créé : ${rect.reference}`);
      navigate('bordereau-detail', { bordereauId: rect.id });
    }
  };

  const handlePrintPdf = () => {
    showToast(`Préparation de l'impression A4 pour ${bordereau.reference}...`);
    window.setTimeout(() => window.print(), 180);
  };

  const currentObs = obsDraft !== null ? obsDraft : bordereau.observations;

  return (
    <>
      {/* SCREEN UI (hidden during @media print) */}
      <div className="flex flex-col gap-gutter-lg no-print">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('bordereaux')}
            className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Retour aux bordereaux</span>
          </button>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {bordereau.hasAttachedCurrentAccount && bordereau.accountId ? (
              <button
                type="button"
                onClick={() =>
                  navigate('current-account-detail', { accountId: bordereau.accountId })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  account_balance_wallet
                </span>
                <span>Compte courant {bordereau.companyLabel}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-warning-container text-on-warning-container font-label text-label-md">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  info
                </span>
                <span>Sans compte courant rattaché</span>
              </span>
            )}
          </div>
        </div>

        {/* Header & Actions */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-headline-lg text-light-on-surface">
                  {bordereau.reference}
                </h1>
                <BordereauStatusBadge status={bordereau.status} />
                <BordereauNatureBadge nature={bordereau.nature} />
                <BordereauCategoryBadge category={bordereau.category} />
              </div>

              <p className="font-title text-title-md text-light-on-surface">
                {bordereau.companyLabel} · {bordereau.periodLabel}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-light-on-surface-variant">
                <span>Règle de date : {getDateRuleLabel(bordereau.dateReferenceRule)}</span>
                <span>Créé le {bordereau.createdAt} par {bordereau.createdBy}</span>
                {bordereau.validatedAt && (
                  <span className="text-success font-label">
                    Validé le {bordereau.validatedAt} par {bordereau.validatedBy} (périmètre figé)
                  </span>
                )}
                {bordereau.cancelledAt && (
                  <span className="text-light-error font-label">
                    Annulé le {bordereau.cancelledAt} — {bordereau.cancellationReason}
                  </span>
                )}
              </div>

              {(bordereau.contractPeriodLabel || bordereau.accountingPeriodLabel) && (
                <div className="flex flex-wrap items-center gap-3 font-body text-body-sm text-light-on-surface-variant">
                  {bordereau.contractPeriodLabel && (
                    <span>Période contractuelle : {bordereau.contractPeriodLabel}</span>
                  )}
                  {bordereau.accountingPeriodLabel && (
                    <span>Période comptable : {bordereau.accountingPeriodLabel}</span>
                  )}
                </div>
              )}

              {(bordereau.parentBordereauId || bordereau.rectifiesBordereauId) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {bordereau.parentBordereauId && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('bordereau-detail', {
                          bordereauId: bordereau.parentBordereauId,
                        })
                      }
                      className="font-label text-label-md text-light-primary hover:underline"
                    >
                      Bordereau parent : {bordereau.parentBordereauRef}
                    </button>
                  )}
                  {bordereau.rectifiesBordereauId && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('bordereau-detail', {
                          bordereauId: bordereau.rectifiesBordereauId,
                        })
                      }
                      className="font-label text-label-md text-light-secondary hover:underline"
                    >
                      Rectifie : {bordereau.rectifiesBordereauRef} (
                      {bordereau.rectificationReason})
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
              {isProvisional && (
                <>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">refresh</span>
                    <span>Actualiser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-error/40 bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/30 font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">cancel</span>
                    <span>Annuler</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setValidateModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    <span>Valider</span>
                  </button>
                </>
              )}

              {isValidated && (
                <>
                  <button
                    type="button"
                    onClick={handleCreateComplementary}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">post_add</span>
                    <span>Créer complémentaire</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRectifyModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-secondary text-light-on-secondary hover:bg-brand-teal font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit_note</span>
                    <span>Créer rectificatif</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  exportBordereauSyntheticCsv(bordereau);
                  showToast(`CSV synthétique téléchargé : ${bordereau.reference}`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                <span>CSV synthétique</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  exportBordereauDetailedCsv(bordereau);
                  showToast(`CSV détaillé téléchargé : ${bordereau.reference}`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]">table_view</span>
                <span>CSV détaillé</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                <span>Imprimer / PDF</span>
              </button>
            </div>
          </div>

          {childBordereaux.length > 0 && (
            <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Bordereaux liés :
              </span>
              {childBordereaux.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => navigate('bordereau-detail', { bordereauId: ch.id })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface font-mono text-label-sm text-light-primary hover:bg-light-surface-container-low"
                >
                  <span>{ch.reference}</span>
                  <span>({ch.status})</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Separated Financial Summary (3 Distinct Blocks — Decision 2B & 2E) */}
        <section
          aria-label="Synthèse financière séparée"
          className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-stretch"
        >
          {/* Block 1: Primes contractuelles */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-sm text-light-on-surface">
                1. Primes contractuelles
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                {effective.totals.contractsCount} contrat(s)
              </span>
            </div>
            <dl className="flex flex-col gap-1.5 font-body text-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Total Prime nette</dt>
                <dd className="font-mono text-light-on-surface tabular-nums">
                  {effective.totals.totalNetPremiumFcfa !== null
                    ? formatFcfa(effective.totals.totalNetPremiumFcfa)
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Total Accessoires</dt>
                <dd className="font-mono text-light-on-surface tabular-nums">
                  {effective.totals.totalAccessoriesFcfa !== null
                    ? formatFcfa(effective.totals.totalAccessoriesFcfa)
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-light-outline-variant font-label">
                <dt className="text-light-on-surface">Total Prime TTC</dt>
                <dd className="font-mono text-light-primary tabular-nums">
                  {effective.totals.totalTtcPremiumFcfa !== null
                    ? formatFcfa(effective.totals.totalTtcPremiumFcfa)
                    : '—'}
                </dd>
              </div>
            </dl>
            {(isPartialContractTotals || hasInformativeReferences) && (
              <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-1">
                {isPartialContractTotals && (
                  <p className="font-label text-label-sm text-warning">
                    Total partiel — lot non ventilé (données contractuelles incomplètes)
                  </p>
                )}
                {hasInformativeReferences && (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Références contractuelles d&apos;origine exclues des totaux du rectificatif.
                  </p>
                )}
              </div>
            )}
          </article>

          {/* Block 2: 4 Notions strictement distinctes de commissions */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-sm text-light-on-surface">
                2. Commissions (distinction stricte)
              </h2>
              <span className="font-label text-label-sm text-light-secondary">
                4 notions séparées
              </span>
            </div>
            <dl className="flex flex-col gap-1.5 font-body text-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Commission calculée</dt>
                <dd className="font-mono text-light-primary tabular-nums">
                  {effective.totals.totalCommissionCalculatedFcfa !== null
                    ? formatFcfa(effective.totals.totalCommissionCalculatedFcfa)
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">
                  Constatée en compte courant
                </dt>
                <dd className="font-mono text-light-on-surface tabular-nums">
                  {effective.totals.totalCommissionAccountEntryFcfa !== null
                    ? formatFcfa(effective.totals.totalCommissionAccountEntryFcfa)
                    : 'Non constatée'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Commission due</dt>
                <dd className="font-label text-light-on-surface-variant">
                  {effective.totals.totalCommissionDueFcfa !== null
                    ? formatFcfa(effective.totals.totalCommissionDueFcfa)
                    : 'Non déterminé'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Commission encaissée</dt>
                <dd className="font-label text-light-on-surface-variant">
                  {effective.totals.totalCommissionCollectedFcfa !== null
                    ? formatFcfa(effective.totals.totalCommissionCollectedFcfa)
                    : 'Non confirmé'}
                </dd>
              </div>
            </dl>
            {isPartialContractTotals && (
              <p className="pt-2 border-t border-light-outline-variant font-label text-label-sm text-warning">
                Total partiel — lot non ventilé (commissions calculées incomplètes)
              </p>
            )}
          </article>

          {/* Block 3: Mouvements réels en compte courant */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-sm text-light-on-surface">
                3. Mouvements compte courant
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                {effective.totals.operationsCount} opération(s)
              </span>
            </div>
            <dl className="flex flex-col gap-1.5 font-body text-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Débit réel enregistré</dt>
                <dd className="font-mono text-light-on-surface tabular-nums">
                  {formatFcfa(effective.totals.totalDebitFcfa)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-light-on-surface-variant">Crédit réel enregistré</dt>
                <dd className="font-mono text-light-on-surface tabular-nums">
                  {formatFcfa(effective.totals.totalCreditFcfa)}
                </dd>
              </div>
            </dl>
            <p className="font-body text-body-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant">
              {isPartialContractTotals
                ? 'Total partiel — lot non ventilé : mouvement global réel conservé sans répartition ni total contractuel complet.'
                : effective.totals.hasUnventilatedOperations
                  ? 'Contient au moins une opération globale non ventilée (montant non réparti).'
                  : 'Aucune écriture comptable générée automatiquement par le bordereau.'}
            </p>
          </article>
        </section>

        {/* Sub-Tabs & View Mode Toggle */}
        <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setActiveTab('lignes')}
              className={`px-3.5 py-2 rounded font-label text-label-md whitespace-nowrap ${
                activeTab === 'lignes'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              Lignes du bordereau ({effective.lines.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('a-verifier')}
              className={`px-3.5 py-2 rounded font-label text-label-md whitespace-nowrap ${
                activeTab === 'a-verifier'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              À vérifier ({effective.anomalies.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ventilation')}
              className={`px-3.5 py-2 rounded font-label text-label-md whitespace-nowrap ${
                activeTab === 'ventilation'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              Ventilation requise ({effective.ventilationGaps.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reserves')}
              className={`px-3.5 py-2 rounded font-label text-label-md whitespace-nowrap ${
                activeTab === 'reserves'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              Réserves &amp; Observations ({effective.reservesSummary.length})
            </button>
          </div>

          {activeTab === 'lignes' && (
            <div
              role="group"
              aria-label="Mode d'affichage des lignes"
              className="inline-flex rounded border border-light-outline-variant bg-light-surface-container-lowest p-0.5 self-start sm:self-auto"
            >
              <button
                type="button"
                onClick={() => setViewMode('detaillee')}
                className={`px-3 py-1 rounded font-label text-label-md whitespace-nowrap ${
                  viewMode === 'detaillee'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Vue détaillée
              </button>
              <button
                type="button"
                onClick={() => setViewMode('regroupee')}
                className={`px-3 py-1 rounded font-label text-label-md whitespace-nowrap ${
                  viewMode === 'regroupee'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Vue regroupée
              </button>
            </div>
          )}
        </section>

        {/* TAB: Lignes */}
        {activeTab === 'lignes' && (
          <section
            aria-label="Lignes du bordereau"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
          >
            {displayedLines.length === 0 ? (
              <div className="p-gutter-xl text-center">
                <p className="font-title text-title-md text-light-on-surface">
                  Aucune ligne éligible dans ce bordereau
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  Consultez les onglets « À vérifier » et « Ventilation requise » pour lever les blocages, puis cliquez sur « Actualiser ».
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1260px] text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface border-b border-light-outline-variant">
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Libellé / Références
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        État / Pièce
                      </th>
                      <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                        Dates
                      </th>
                      <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                        Nette / Accessoires / TTC
                      </th>
                      <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                        Commissions (Calculée / CC / Due / Enc.)
                      </th>
                      <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                        Débit / Crédit CC
                      </th>
                      <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                        Traçabilité
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {displayedLines.map((line) => {
                      const stateMeta = formatStateBadge(line.emissionState);
                      const hasBreakdown = line.contractBreakdown.length > 0;
                      const isExpanded = Boolean(expandedRowIds[line.id]);

                      return (
                        <React.Fragment key={line.id}>
                          <tr className="hover:bg-light-surface-container-low/50 align-top">
                            <td className="px-gutter-md py-3.5">
                              <div className="flex flex-col gap-1">
                                <span className="font-title text-title-sm text-light-on-surface">
                                  {line.label}
                                </span>
                                <span className="font-body text-body-sm text-light-on-surface-variant">
                                  {line.clientLabel}
                                  {line.emissionMode ? ` · ${line.emissionMode}` : ''}
                                </span>
                                {line.isGlobalUnventilated && (
                                  <span className="inline-flex items-center self-start px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
                                    Montant global non ventilé
                                  </span>
                                )}
                                {line.isContractReferenceOnly && (
                                  <span className="inline-flex items-center self-start px-2 py-0.5 rounded bg-info-container text-on-info-container font-label text-label-sm">
                                    Référence informative (exclue des totaux)
                                  </span>
                                )}
                                {line.contractReferenceNotice && (
                                  <span className="font-body text-body-sm text-info">
                                    {line.contractReferenceNotice}
                                  </span>
                                )}
                                {line.observations && (
                                  <span className="font-body text-body-sm text-light-on-surface-variant">
                                    {line.observations}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-gutter-md py-3.5">
                              <div className="flex flex-col gap-1">
                                <span
                                  className={`inline-flex items-center self-start px-2 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${stateMeta.cls}`}
                                >
                                  {stateMeta.label}
                                </span>
                                {line.pieceNumbers.length > 0 && (
                                  <span className="font-mono text-mono-md text-light-primary">
                                    Pièce : {line.pieceNumbers.join(', ')}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-gutter-md py-3.5 font-body text-body-sm tabular-nums">
                              {line.contractDate && (
                                <div>Contrat : {line.contractDate}</div>
                              )}
                              {line.operationDate && (
                                <div className="text-light-on-surface-variant">
                                  Opération : {line.operationDate}
                                </div>
                              )}
                            </td>

                            <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                              <div>
                                Nette :{' '}
                                {line.isContractReferenceOnly
                                  ? 'Exclue (réf.)'
                                  : line.netPremiumFcfa != null
                                    ? formatFcfa(line.netPremiumFcfa)
                                    : line.isGlobalUnventilated
                                      ? 'Non ventilé'
                                      : '—'}
                              </div>
                              <div className="text-light-on-surface-variant">
                                Acc. :{' '}
                                {line.isContractReferenceOnly
                                  ? 'Exclue (réf.)'
                                  : line.accessoriesFcfa != null
                                    ? formatFcfa(line.accessoriesFcfa)
                                    : line.isGlobalUnventilated
                                      ? 'Non ventilé'
                                      : '—'}
                              </div>
                              <div className="text-light-primary font-semibold">
                                TTC :{' '}
                                {line.isContractReferenceOnly
                                  ? 'Exclue (réf.)'
                                  : line.ttcPremiumFcfa != null
                                    ? formatFcfa(line.ttcPremiumFcfa)
                                    : line.isGlobalUnventilated
                                      ? 'Non ventilé'
                                      : '—'}
                              </div>
                            </td>

                            <td className="px-gutter-md py-3.5 text-right font-body text-body-sm tabular-nums">
                              <div>
                                Calculée :{' '}
                                <span className="font-mono text-light-primary">
                                  {line.isContractReferenceOnly
                                    ? 'Exclue (réf.)'
                                    : line.commissionCalculatedFcfa != null
                                      ? formatFcfa(line.commissionCalculatedFcfa)
                                      : line.isGlobalUnventilated
                                        ? 'Non ventilée'
                                        : '—'}
                                </span>
                              </div>
                              <div className="text-light-on-surface-variant">
                                Constatée CC :{' '}
                                {line.commissionAccountEntryFcfa != null
                                  ? line.commissionAccountEntryStatus === 'non_ventile'
                                    ? `${formatFcfa(line.commissionAccountEntryFcfa)} (non ventilé)`
                                    : formatFcfa(line.commissionAccountEntryFcfa)
                                  : 'Non constatée'}
                              </div>
                              <div className="text-light-on-surface-variant">
                                Due :{' '}
                                {line.commissionDueFcfa != null
                                  ? formatFcfa(line.commissionDueFcfa)
                                  : 'Non déterminé'}
                              </div>
                              <div className="text-light-on-surface-variant">
                                Encaissée :{' '}
                                {line.commissionCollectedFcfa != null
                                  ? formatFcfa(line.commissionCollectedFcfa)
                                  : 'Non confirmé'}
                              </div>
                            </td>

                            <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                              <div>D : {line.debitFcfa > 0 ? formatFcfa(line.debitFcfa) : '—'}</div>
                              <div>C : {line.creditFcfa > 0 ? formatFcfa(line.creditFcfa) : '—'}</div>
                            </td>

                            <td className="px-gutter-md py-3.5 text-right">
                              <div className="flex flex-col items-end gap-1">
                                {line.contractIds.length === 1 && !hasBreakdown && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate('contracts', { contractId: line.contractIds[0] })
                                    }
                                    className="font-label text-label-sm text-light-primary hover:underline"
                                  >
                                    Voir contrat
                                  </button>
                                )}
                                {hasBreakdown && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(line.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm"
                                  >
                                    <span>
                                      {isExpanded
                                        ? 'Masquer détail'
                                        : `Détail (${line.contractBreakdown.length})`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {isExpanded && hasBreakdown && (
                            <tr className="bg-light-surface-container-low/40">
                              <td colSpan={7} className="px-gutter-lg py-3">
                                <div className="border border-light-outline-variant rounded bg-light-surface-container-lowest overflow-hidden">
                                  <div className="px-3 py-2 bg-light-surface border-b border-light-outline-variant flex items-center justify-between gap-2">
                                    <span className="font-label text-label-sm text-light-on-surface">
                                      Traçabilité individuelle des contrats ({line.contractBreakdown.length})
                                    </span>
                                    {line.isGlobalUnventilated && (
                                      <span className="font-body text-body-sm text-warning">
                                        Opération globale non répartie entre polices
                                      </span>
                                    )}
                                  </div>
                                  <table className="w-full text-left border-collapse font-body text-body-sm">
                                    <thead>
                                      <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                                        <th className="px-3 py-1.5 font-label">Contrat</th>
                                        <th className="px-3 py-1.5 font-label">Client</th>
                                        <th className="px-3 py-1.5 font-label">Branche / Mode</th>
                                        <th className="px-3 py-1.5 font-label">Date</th>
                                        <th className="px-3 py-1.5 text-right font-label">Prime nette</th>
                                        <th className="px-3 py-1.5 text-right font-label">TTC</th>
                                        <th className="px-3 py-1.5 text-right font-label">Comm. calculée</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-light-outline-variant">
                                      {line.contractBreakdown.map((item) => (
                                        <tr key={item.contractId}>
                                          <td className="px-3 py-1.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  navigate('contracts', {
                                                    contractId: item.contractId,
                                                  })
                                                }
                                                className="font-mono text-light-primary hover:underline"
                                              >
                                                {item.reference}
                                              </button>
                                              {item.isInformativeOnly && (
                                                <span className="px-1.5 py-0.5 rounded bg-info-container text-on-info-container font-label text-[11px]">
                                                  Réf. informative
                                                  {item.informativeBordereauRef
                                                    ? ` (${item.informativeBordereauRef})`
                                                    : ''}
                                                </span>
                                              )}
                                              {item.isUnventilatedGlobal && (
                                                <span className="px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-[11px]">
                                                  Lot global non ventilé
                                                </span>
                                              )}
                                            </div>
                                          </td>
                                          <td className="px-3 py-1.5">{item.clientName}</td>
                                          <td className="px-3 py-1.5">
                                            {item.contractType} · {item.emissionMode ?? '—'}
                                          </td>
                                          <td className="px-3 py-1.5 tabular-nums">
                                            {item.contractDate}
                                          </td>
                                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                                            {item.netPremiumFcfa != null
                                              ? formatFcfa(item.netPremiumFcfa)
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                                            {item.ttcPremiumFcfa != null
                                              ? formatFcfa(item.ttcPremiumFcfa)
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                                            {item.commissionCalculatedFcfa != null
                                              ? formatFcfa(item.commissionCalculatedFcfa)
                                              : '—'}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB: À vérifier */}
        {activeTab === 'a-verifier' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
            {effective.anomalies.length === 0 ? (
              <div className="p-gutter-lg text-body-md text-light-on-surface-variant">
                Aucune anomalie signalée sur ce bordereau.
              </div>
            ) : (
              effective.anomalies.map((anom) => (
                <div
                  key={anom.id}
                  className="p-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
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
                    </div>
                    <p className="font-body text-body-md text-light-on-surface">
                      {anom.reason}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {anom.suggestedAction}
                    </p>
                  </div>
                  {anom.sourceId.startsWith('ctr-') && (
                    <button
                      type="button"
                      onClick={() => navigate('contracts', { contractId: anom.sourceId })}
                      className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface font-label text-label-md text-light-primary self-start sm:self-center"
                    >
                      Ouvrir le contrat
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB: Ventilation requise */}
        {activeTab === 'ventilation' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
            {effective.ventilationGaps.length === 0 ? (
              <div className="p-gutter-lg text-body-md text-light-on-surface-variant">
                Aucun contrat en attente de ventilation financière sur ce périmètre.
              </div>
            ) : (
              effective.ventilationGaps.map((gap) => (
                <div
                  key={gap.contractId}
                  className="p-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="font-mono text-mono-md text-light-primary">
                      {gap.reference} · {gap.clientName}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                      Montant historique conservé : {formatFcfa(gap.historicalPremiumFcfa)} ·{' '}
                      {gap.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('contracts', { contractId: gap.contractId })}
                    className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md self-start sm:self-center"
                  >
                    Compléter le contrat
                  </button>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB: Réserves & Observations */}
        {activeTab === 'reserves' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Observations du bordereau
              </h2>
              <textarea
                rows={4}
                disabled={!isProvisional}
                value={currentObs}
                onChange={(e) => setObsDraft(e.target.value)}
                placeholder="Observations de contrôle, réserves ou précisions de transmission..."
                className="w-full px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface disabled:opacity-70"
              />
              {isProvisional ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      updateBordereauObservations(bordereau.id, currentObs);
                      setObsDraft(null);
                      showToast('Observations enregistrées.');
                    }}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
                  >
                    Enregistrer les observations
                  </button>
                </div>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Bordereau {bordereau.status.toLowerCase()} : observations verrouillées.
                </p>
              )}
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Réserves du compte courant rattaché
              </h2>
              {effective.reservesSummary.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Aucune réserve ouverte rattachée au compte courant.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {effective.reservesSummary.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded border border-light-outline-variant bg-light-surface flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-mono text-mono-md text-light-primary">
                          {r.operationRef} · {formatFcfa(r.amountFcfa)}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface">
                          {r.nature}
                        </p>
                      </div>
                      <ReserveStatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* DEDICATED A4 PRINT LAYOUT (hidden on screen, visible only when printing) */}
      <div className="print-only text-light-on-surface">
        <div className="border-b-2 border-light-primary pb-4 mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg">{cabinet.name}</h1>
            <p className="font-body text-body-sm">
              {cabinet.address} · {cabinet.city} · Tél. {cabinet.phone} · {cabinet.email}
            </p>
          </div>
          <div className="text-right">
            <div className="inline-block px-3 py-1 border-2 border-light-primary font-headline text-title-md uppercase">
              {bordereau.status}
            </div>
            <p className="font-mono text-mono-md mt-1">{bordereau.reference}</p>
          </div>
        </div>

        <div className="mb-4 p-3 border border-light-outline-variant rounded">
          <div className="grid grid-cols-2 gap-2 font-body text-body-sm">
            <div>
              <strong>Catégorie :</strong> {bordereau.category} ({bordereau.nature})
            </div>
            <div>
              <strong>Compagnie :</strong> {bordereau.companyLabel}{' '}
              {!bordereau.hasAttachedCurrentAccount && '(Sans compte courant rattaché)'}
            </div>
            <div>
              <strong>Période :</strong> {bordereau.periodLabel} ({bordereau.periodStart} —{' '}
              {bordereau.periodEnd})
            </div>
            <div>
              <strong>Règle de date :</strong> {getDateRuleLabel(bordereau.dateReferenceRule)}
            </div>
            {bordereau.contractPeriodLabel && (
              <div>
                <strong>Période contractuelle :</strong> {bordereau.contractPeriodLabel}
              </div>
            )}
            {bordereau.accountingPeriodLabel && (
              <div>
                <strong>Période comptable :</strong> {bordereau.accountingPeriodLabel}
              </div>
            )}
          </div>
        </div>

        <table className="w-full text-left border-collapse border border-light-outline-variant mb-4 text-body-sm">
          <thead>
            <tr className="bg-light-surface border-b border-light-outline-variant">
              <th className="p-2 border-r border-light-outline-variant">Contrat / Libellé</th>
              <th className="p-2 border-r border-light-outline-variant">Client</th>
              <th className="p-2 border-r border-light-outline-variant">Pièce / Date</th>
              <th className="p-2 border-r border-light-outline-variant text-right">Prime nette</th>
              <th className="p-2 border-r border-light-outline-variant text-right">Accessoires</th>
              <th className="p-2 border-r border-light-outline-variant text-right">Prime TTC</th>
              <th className="p-2 border-r border-light-outline-variant text-right">Comm. calculée</th>
              <th className="p-2 text-right">Débit / Crédit CC</th>
            </tr>
          </thead>
          <tbody>
            {effective.lines.map((line) => {
              const showPrintBreakdown =
                line.contractBreakdown.length > 0 &&
                (line.isGlobalUnventilated ||
                  line.lineKind === 'grouped' ||
                  line.isContractReferenceOnly ||
                  line.contractBreakdown.length > 1);
              return (
                <React.Fragment key={line.id}>
                  <tr className="border-b border-light-outline-variant">
                    <td className="p-2 border-r border-light-outline-variant">
                      <div>{line.label}</div>
                      {line.isGlobalUnventilated && (
                        <div className="font-semibold">Montant global non ventilé</div>
                      )}
                      {line.isContractReferenceOnly && (
                        <div className="font-semibold">
                          Référence informative — exclue des totaux du rectificatif
                        </div>
                      )}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant">
                      {line.clientLabel}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant tabular-nums">
                      {line.pieceNumbers.join(', ') || 'En attente'}
                      {line.operationDate
                        ? ` (${line.operationDate})`
                        : line.contractDate
                          ? ` (${line.contractDate})`
                          : ''}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant text-right tabular-nums">
                      {line.isContractReferenceOnly
                        ? 'Exclue (réf.)'
                        : line.netPremiumFcfa != null
                          ? formatFcfa(line.netPremiumFcfa)
                          : line.isGlobalUnventilated
                            ? 'Non ventilé'
                            : '—'}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant text-right tabular-nums">
                      {line.isContractReferenceOnly
                        ? 'Exclue (réf.)'
                        : line.accessoriesFcfa != null
                          ? formatFcfa(line.accessoriesFcfa)
                          : line.isGlobalUnventilated
                            ? 'Non ventilé'
                            : '—'}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant text-right tabular-nums">
                      {line.isContractReferenceOnly
                        ? 'Exclue (réf.)'
                        : line.ttcPremiumFcfa != null
                          ? formatFcfa(line.ttcPremiumFcfa)
                          : line.isGlobalUnventilated
                            ? 'Non ventilé'
                            : '—'}
                    </td>
                    <td className="p-2 border-r border-light-outline-variant text-right tabular-nums">
                      {line.isContractReferenceOnly
                        ? 'Exclue (réf.)'
                        : line.commissionCalculatedFcfa != null
                          ? formatFcfa(line.commissionCalculatedFcfa)
                          : line.isGlobalUnventilated
                            ? 'Non ventilée'
                            : '—'}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      D: {formatFcfa(line.debitFcfa)} / C: {formatFcfa(line.creditFcfa)}
                    </td>
                  </tr>
                  {showPrintBreakdown && (
                    <tr className="border-b border-light-outline-variant bg-light-surface/40">
                      <td colSpan={8} className="p-2">
                        <div className="text-[11px] font-semibold mb-1">
                          Sous-détail des contrats rattachés ({line.contractBreakdown.length})
                          {line.isGlobalUnventilated
                            ? ' — Montant global non ventilé (aucune répartition du mouvement CC entre polices)'
                            : line.isContractReferenceOnly
                              ? ' — Références contractuelles d’origine informatives (exclues des totaux du rectificatif)'
                              : ''}
                        </div>
                        <table className="w-full text-left border-collapse border border-light-outline-variant text-[11px]">
                          <thead>
                            <tr className="bg-light-surface border-b border-light-outline-variant">
                              <th className="p-1 border-r border-light-outline-variant">Contrat</th>
                              <th className="p-1 border-r border-light-outline-variant">Client</th>
                              <th className="p-1 border-r border-light-outline-variant">Branche / Mode</th>
                              <th className="p-1 border-r border-light-outline-variant">Date</th>
                              <th className="p-1 border-r border-light-outline-variant text-right">Prime nette</th>
                              <th className="p-1 border-r border-light-outline-variant text-right">Accessoires</th>
                              <th className="p-1 border-r border-light-outline-variant text-right">Prime TTC</th>
                              <th className="p-1 border-r border-light-outline-variant text-right">Comm. calculée</th>
                              <th className="p-1">Statut / Ventilation</th>
                            </tr>
                          </thead>
                          <tbody>
                            {line.contractBreakdown.map((item) => (
                              <tr
                                key={`${line.id}-print-${item.contractId}`}
                                className="border-b border-light-outline-variant last:border-b-0"
                              >
                                <td className="p-1 border-r border-light-outline-variant font-mono">
                                  {item.reference}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant">
                                  {item.clientName}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant">
                                  {item.contractType} · {item.emissionMode ?? '—'}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant tabular-nums">
                                  {item.contractDate}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant text-right tabular-nums">
                                  {item.netPremiumFcfa != null
                                    ? formatFcfa(item.netPremiumFcfa)
                                    : '—'}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant text-right tabular-nums">
                                  {item.accessoriesFcfa != null
                                    ? formatFcfa(item.accessoriesFcfa)
                                    : '—'}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant text-right tabular-nums">
                                  {item.ttcPremiumFcfa != null
                                    ? formatFcfa(item.ttcPremiumFcfa)
                                    : '—'}
                                </td>
                                <td className="p-1 border-r border-light-outline-variant text-right tabular-nums">
                                  {item.commissionCalculatedFcfa != null
                                    ? formatFcfa(item.commissionCalculatedFcfa)
                                    : '—'}
                                </td>
                                <td className="p-1">
                                  {item.isInformativeOnly
                                    ? `Réf. informative${item.informativeBordereauRef ? ` (${item.informativeBordereauRef})` : ''} — exclue des totaux`
                                    : item.isUnventilatedGlobal
                                      ? 'Lot global non ventilé'
                                      : 'Ventilé'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        <div className="border border-light-outline-variant p-3 rounded mb-4 text-body-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="font-headline text-title-sm">Totaux séparés (Article 559 Code CIMA)</h2>
            {isPartialContractTotals && (
              <span className="font-semibold">
                Total partiel — lot non ventilé (données contractuelles incomplètes)
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 tabular-nums">
            <div>Total Prime nette : {effective.totals.totalNetPremiumFcfa !== null ? formatFcfa(effective.totals.totalNetPremiumFcfa) : '—'}</div>
            <div>Total Accessoires : {effective.totals.totalAccessoriesFcfa !== null ? formatFcfa(effective.totals.totalAccessoriesFcfa) : '—'}</div>
            <div>Total Prime TTC : {effective.totals.totalTtcPremiumFcfa !== null ? formatFcfa(effective.totals.totalTtcPremiumFcfa) : '—'}</div>
            <div>Commission calculée : {effective.totals.totalCommissionCalculatedFcfa !== null ? formatFcfa(effective.totals.totalCommissionCalculatedFcfa) : '—'}</div>
            <div>Commission constatée CC : {effective.totals.totalCommissionAccountEntryFcfa !== null ? formatFcfa(effective.totals.totalCommissionAccountEntryFcfa) : 'Non constatée'}</div>
            <div>
              Commission due :{' '}
              {effective.totals.totalCommissionDueFcfa !== null
                ? formatFcfa(effective.totals.totalCommissionDueFcfa)
                : 'Non déterminé'}{' '}
              · Encaissée :{' '}
              {effective.totals.totalCommissionCollectedFcfa !== null
                ? formatFcfa(effective.totals.totalCommissionCollectedFcfa)
                : 'Non confirmé'}
            </div>
            <div>Total Débit réel CC : {formatFcfa(effective.totals.totalDebitFcfa)}</div>
            <div>Total Crédit réel CC : {formatFcfa(effective.totals.totalCreditFcfa)}</div>
          </div>
          {hasInformativeReferences && (
            <p className="mt-2 text-[11px]">
              Note rectificatif : les primes et commissions calculées des polices d&apos;origine restent informatives et sont exclues des totaux pour éviter tout double comptage.
            </p>
          )}
        </div>

        <div className="text-body-sm flex justify-between gap-4 border-t border-light-outline-variant pt-3">
          <div>
            <p>
              <strong>Observations :</strong> {bordereau.observations || 'Aucune'}
            </p>
            <p>
              <strong>Exclusions / Contrôles :</strong> {effective.anomalies.length} à vérifier ·{' '}
              {effective.ventilationGaps.length} ventilation(s) requise(s) ·{' '}
              {effective.reservesSummary.length} réserve(s) ouverte(s)
            </p>
          </div>
          <div className="text-right">
            {bordereau.validatedAt ? (
              <p>
                Validé le {bordereau.validatedAt} par {bordereau.validatedBy}
              </p>
            ) : (
              <p>Document provisoire non encore validé</p>
            )}
          </div>
        </div>
      </div>

      {/* Modal: Confirmer Validation */}
      {validateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md no-print">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Valider définitivement {bordereau.reference} ?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              La validation fige le périmètre et capture un cliché immuable des lignes et totaux. Elle ne crée aucune écriture comptable automatique dans les comptes courants.
            </p>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setValidateModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmValidate}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Confirmer la validation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Annuler Provisoire */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md no-print">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Annuler le bordereau provisoire
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Le bordereau {bordereau.reference} sera conservé dans l&apos;historique au statut « Annulé » et ses contrats/opérations redeviendront disponibles.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Motif d&apos;annulation *
              </span>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex. Erreur de période ou sélection incomplète"
                className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
              >
                Fermer
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-label-lg"
              >
                Confirmer l&apos;annulation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Créer Rectificatif */}
      {rectifyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md no-print">
          <form
            onSubmit={handleConfirmRectify}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Créer un bordereau rectificatif
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Le bordereau validé {bordereau.reference} restera strictement immuable. Un nouveau bordereau rectificatif provisoire sera créé pour tracer les écritures correctives.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Motif de rectification *
              </span>
              <input
                type="text"
                required
                value={rectifyReason}
                onChange={(e) => setRectifyReason(e.target.value)}
                placeholder="Ex. Intégration écriture rectificative RECT-..."
                className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setRectifyModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg"
              >
                Créer le rectificatif
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
