import React, { useEffect, useMemo, useState } from 'react';
import {
  DiscrepancyCategoryBadge,
  QuarterlyValidationStatusBadge,
  ReserveStatusBadge,
} from '../components/StatusBadge';
import { formatFcfa, formatToday, useApp } from '../context/AppContext';
import {
  AccountReserve,
  CimaRubrique,
  DiscrepancyCategory,
  QuarterlyValidation,
  QuarterlyValidationStatus,
  ReserveStatus,
} from '../types';
import {
  buildAccountStatementModel,
  CIMA_RUBRIQUE_META,
  computeStatementTotals,
  DEFAULT_STATEMENT_PERIOD_SCOPE,
  downloadCsvFile,
  StatementPeriodMode,
  StatementPeriodScope,
} from '../utils/currentAccounts';
import { FRENCH_MONTHS, isEffectiveDateInRange } from '../utils/productionExport';

type DiscrepancyTab =
  | 'open'
  | 'matched'
  | 'Absente du relevé'
  | 'Montant différent'
  | 'Pièce manquante';

export const CurrentAccountReconciliationPage: React.FC = () => {
  const {
    currentAccounts,
    currentAccountOperations,
    contracts,
    clients,
    insurerStatementLines,
    reconciliationDiscrepancies,
    accountReserves,
    quarterlyValidations,
    profile,
    navParams,
    navigate,
    updateDiscrepancy,
    addDiscrepancy,
    updateStatementLine,
    saveAccountReserve,
    saveQuarterlyValidation,
    updateAccountClosingDate,
    showToast,
  } = useApp();

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    navParams.accountId || currentAccounts[0]?.id || 'cc-sunu'
  );
  const [periodScope, setPeriodScope] = useState<StatementPeriodScope>(
    navParams.statementPeriod ?? DEFAULT_STATEMENT_PERIOD_SCOPE
  );
  const [closingDate, setClosingDate] = useState('31/12/2026');
  const [editingStatement, setEditingStatement] = useState(false);

  // Discrepancy tabs & inline comment drafts
  const [activeTab, setActiveTab] = useState<DiscrepancyTab>('open');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [newDiscOpen, setNewDiscOpen] = useState(false);
  const [newDiscPiece, setNewDiscPiece] = useState('');
  const [newDiscRubrique, setNewDiscRubrique] =
    useState<CimaRubrique>('Quittances en retour');
  const [newDiscCategory, setNewDiscCategory] =
    useState<DiscrepancyCategory>('Montant différent');
  const [newDiscAmount, setNewDiscAmount] = useState('');
  const [newDiscDesc, setNewDiscDesc] = useState('');
  const [newDiscComment, setNewDiscComment] = useState('');

  // Reserve form state
  const [editingReserveId, setEditingReserveId] = useState<string | undefined>(undefined);
  const [reserveNature, setReserveNature] = useState('');
  const [reserveAmount, setReserveAmount] = useState('');
  const [reserveOperationRef, setReserveOperationRef] = useState('');
  const [reserveCabinetComment, setReserveCabinetComment] = useState('');
  const [reserveCompanyResponse, setReserveCompanyResponse] = useState('');
  const [reserveAttachment, setReserveAttachment] = useState('');
  const [reserveStatus, setReserveStatus] = useState<ReserveStatus>('Réserve émise');

  // Quarterly validation form state
  const [valQuarter, setValQuarter] = useState('T4 2026');
  const [valTransmissionDate, setValTransmissionDate] = useState('');
  const [valValidationDate, setValValidationDate] = useState('');
  const [valCabinetRep, setValCabinetRep] = useState('');
  const [valCompanyRep, setValCompanyRep] = useState('');
  const [valStatus, setValStatus] =
    useState<QuarterlyValidationStatus>('En attente de validation');
  const [valObservations, setValObservations] = useState('');
  const [valCabinetVisa, setValCabinetVisa] = useState(true);
  const [valCompanyVisa, setValCompanyVisa] = useState(false);

  // Quarterly Dossier Modal
  const [dossierModalOpen, setDossierModalOpen] = useState(false);

  useEffect(() => {
    if (navParams.accountId && navParams.accountId !== selectedAccountId) {
      setSelectedAccountId(navParams.accountId);
    }
    if (navParams.statementPeriod) {
      setPeriodScope(navParams.statementPeriod);
    }
  }, [navParams.accountId, navParams.statementPeriod]);

  const account = useMemo(
    () =>
      currentAccounts.find((a) => a.id === selectedAccountId) ?? currentAccounts[0],
    [currentAccounts, selectedAccountId]
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>([2025, 2026, 2027]);
    contracts.forEach((ct) => {
      const y = Number(ct.startDate.split('/')[2]);
      if (Number.isInteger(y) && y >= 2000) years.add(y);
    });
    currentAccountOperations.forEach((op) => {
      const y = Number(op.date.split('/')[2]);
      if (Number.isInteger(y) && y >= 2000) years.add(y);
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [contracts, currentAccountOperations]);

  const statement = useMemo(() => {
    if (!account) return null;
    return buildAccountStatementModel({
      account,
      contracts,
      operations: currentAccountOperations,
      clients,
      periodScope,
    });
  }, [account, contracts, currentAccountOperations, clients, periodScope]);

  const accountOps = useMemo(
    () => currentAccountOperations.filter((op) => op.accountId === account?.id),
    [currentAccountOperations, account?.id]
  );

  const statementLines = useMemo(
    () => insurerStatementLines.filter((l) => l.accountId === account?.id),
    [insurerStatementLines, account?.id]
  );

  const statementTotals = useMemo(
    () => computeStatementTotals(statementLines),
    [statementLines]
  );

  const accountDiscrepancies = useMemo(
    () => reconciliationDiscrepancies.filter((d) => d.accountId === account?.id),
    [reconciliationDiscrepancies, account?.id]
  );

  const accountReservesList = useMemo(
    () => accountReserves.filter((r) => r.accountId === account?.id),
    [accountReserves, account?.id]
  );

  const currentValidation = useMemo(
    () => quarterlyValidations.find((v) => v.accountId === account?.id),
    [quarterlyValidations, account?.id]
  );

  // Sync forms when switching account
  useEffect(() => {
    if (!account) return;
    setClosingDate(account.closingDate);

    // Sync reserve form to first active reserve or blank
    const firstRes = accountReservesList[0];
    if (firstRes) {
      setEditingReserveId(firstRes.id);
      setReserveNature(firstRes.nature);
      setReserveAmount(String(firstRes.amountFcfa));
      setReserveOperationRef(firstRes.operationRef);
      setReserveCabinetComment(firstRes.cabinetComment);
      setReserveCompanyResponse(firstRes.companyResponse);
      setReserveAttachment(firstRes.attachmentName ?? '');
      setReserveStatus(firstRes.status);
    } else {
      setEditingReserveId(undefined);
      setReserveNature('');
      setReserveAmount('');
      setReserveOperationRef('');
      setReserveCabinetComment('');
      setReserveCompanyResponse('');
      setReserveAttachment('');
      setReserveStatus('Réserve émise');
    }

    // Sync quarterly validation form
    if (currentValidation) {
      setValQuarter(currentValidation.quarter);
      setValTransmissionDate(currentValidation.transmissionDate);
      setValValidationDate(currentValidation.validationDate);
      setValCabinetRep(currentValidation.cabinetRepresentative);
      setValCompanyRep(currentValidation.companyRepresentative);
      setValStatus(currentValidation.status);
      setValObservations(currentValidation.observations);
      setValCabinetVisa(currentValidation.cabinetVisa);
      setValCompanyVisa(currentValidation.companyVisa);
    } else {
      setValQuarter(account.quarter);
      setValTransmissionDate(formatToday());
      setValValidationDate('');
      setValCabinetRep(`${profile.firstName} ${profile.lastName}`);
      setValCompanyRep(account.companyRepresentative);
      setValStatus('En préparation');
      setValObservations('');
      setValCabinetVisa(false);
      setValCompanyVisa(false);
    }
  }, [account?.id]);

  if (!account || !statement) return null;

  const rubricRows = statement.rows.filter(
    (r) => r.rowKey !== 'SOLDE_DU_COMPAGNIE'
  );
  const statementNetDiff = Math.abs(
    statement.signedCreditMinusDebit - statementTotals.signedCreditMinusDebit
  );

  const openDiscrepancies = accountDiscrepancies.filter((d) => !d.resolved);
  const openDiscrepanciesTotal = openDiscrepancies.reduce(
    (sum, d) => sum + d.amountFcfa,
    0
  );
  const comparableRubricDiffCount = rubricRows.filter((row) => {
    if (row.debitFcfa === null || row.creditFcfa === null) return false;
    const st = statementLines.find((l) => l.rubrique === row.rowKey);
    if (!st) return false;
    return st.debitFcfa !== row.debitFcfa || st.creditFcfa !== row.creditFcfa;
  }).length;

  const absenteCount = openDiscrepancies.filter(
    (d) => d.category === 'Absente du relevé'
  ).length;
  const diffCount = openDiscrepancies.filter(
    (d) => d.category === 'Montant différent'
  ).length;
  const missingPieceCount = openDiscrepancies.filter(
    (d) => d.category === 'Pièce manquante'
  ).length;

  const matchedOperations = accountOps.filter((op) => {
    if (!op.reconciled) return false;
    if (!statement.period.valid || statement.period.mode === 'all') return true;
    return isEffectiveDateInRange(
      op.date,
      statement.period.start,
      statement.period.end
    );
  });

  const filteredDiscrepancies = accountDiscrepancies.filter((d) => {
    if (activeTab === 'open') return !d.resolved;
    if (activeTab === 'matched') return false;
    return !d.resolved && d.category === activeTab;
  });

  const activeReservesCount = accountReservesList.filter(
    (r) => r.status !== 'Résolue'
  ).length;

  const handleSaveDiscrepancyComment = (id: string, fallback: string) => {
    const nextComment = commentDrafts[id] ?? fallback;
    updateDiscrepancy(id, { comment: nextComment });
    showToast('Commentaire explicatif enregistré.');
  };

  const handleCreateReserveFromDiscrepancy = (
    pieceNumber: string,
    amountFcfa: number,
    description: string
  ) => {
    setEditingReserveId(undefined);
    setReserveNature(description);
    setReserveAmount(String(amountFcfa));
    setReserveOperationRef(pieceNumber);
    setReserveCabinetComment(
      `Réserve conservée en annexe sur la pièce ${pieceNumber} (${formatFcfa(amountFcfa)}).`
    );
    setReserveCompanyResponse('');
    setReserveAttachment('');
    setReserveStatus('Réserve émise');
    document
      .getElementById('gestion-reserves')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Réserve pré-remplie pour la pièce ${pieceNumber}.`);
  };

  const handleAddDiscrepancy = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(newDiscAmount.replace(/\s+/g, '') || '0');
    if (!newDiscPiece.trim() || !newDiscDesc.trim() || amount <= 0) {
      showToast('Veuillez renseigner la pièce, un montant positif et une description.');
      return;
    }
    addDiscrepancy({
      accountId: account.id,
      pieceNumber: newDiscPiece.trim(),
      rubrique: newDiscRubrique,
      category: newDiscCategory,
      amountFcfa: Math.round(amount),
      description: newDiscDesc.trim(),
      comment: newDiscComment.trim(),
      resolved: false,
    });
    setNewDiscOpen(false);
    setNewDiscPiece('');
    setNewDiscAmount('');
    setNewDiscDesc('');
    setNewDiscComment('');
    showToast('Nouvel écart signalé et ajouté à la liste de rapprochement.');
  };

  const handleSaveReserve = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmount = parseFloat(reserveAmount.replace(/\s+/g, '') || '0');
    if (!reserveNature.trim() || Number.isNaN(cleanAmount) || cleanAmount < 0) {
      showToast('Veuillez indiquer la nature du désaccord et un montant valide.');
      return;
    }
    const saved = saveAccountReserve({
      id: editingReserveId,
      accountId: account.id,
      nature: reserveNature.trim(),
      amountFcfa: Math.round(cleanAmount),
      operationRef: reserveOperationRef.trim(),
      cabinetComment: reserveCabinetComment.trim(),
      companyResponse: reserveCompanyResponse.trim(),
      attachmentName: reserveAttachment || undefined,
      status: reserveStatus,
    });
    setEditingReserveId(saved.id);
    showToast(`Réserve enregistrée dans l'annexe (${saved.status}).`);
  };

  const handleStartNewReserve = () => {
    setEditingReserveId(undefined);
    setReserveNature('');
    setReserveAmount('');
    setReserveOperationRef('');
    setReserveCabinetComment('');
    setReserveCompanyResponse('');
    setReserveAttachment('');
    setReserveStatus('À examiner');
  };

  const loadReserveIntoForm = (res: AccountReserve) => {
    setEditingReserveId(res.id);
    setReserveNature(res.nature);
    setReserveAmount(String(res.amountFcfa));
    setReserveOperationRef(res.operationRef);
    setReserveCabinetComment(res.cabinetComment);
    setReserveCompanyResponse(res.companyResponse);
    setReserveAttachment(res.attachmentName ?? '');
    setReserveStatus(res.status);
  };

  const handleSaveValidation = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: QuarterlyValidation = {
      id: currentValidation?.id ?? `val-${account.id}-${valQuarter.toLowerCase()}`,
      accountId: account.id,
      quarter: valQuarter,
      company: account.company,
      transmissionDate: valTransmissionDate,
      validationDate: valValidationDate,
      cabinetRepresentative: valCabinetRep,
      companyRepresentative: valCompanyRep,
      status: valStatus,
      observations: valObservations,
      cabinetVisa: valCabinetVisa,
      companyVisa: valCompanyVisa,
    };
    saveQuarterlyValidation(payload);
    showToast(`Validation trimestrielle enregistrée pour ${account.company}.`);
  };

  const handleExportComparisonExcel = () => {
    const periodSuffix =
      periodScope.mode === 'year'
        ? String(periodScope.year)
        : periodScope.mode === 'quarter'
          ? `T${periodScope.quarter}_${periodScope.year}`
          : periodScope.mode === 'month'
            ? `${String(periodScope.month).padStart(2, '0')}_${periodScope.year}`
            : periodScope.mode;

    const rows: string[][] = [
      [
        'Rubrique',
        'Débit AssurFlow',
        'Crédit AssurFlow',
        'Solde AssurFlow',
        'Débit Relevé Compagnie',
        'Crédit Relevé Compagnie',
        'Solde Relevé Compagnie',
        'Écart Net',
      ],
      ...rubricRows.map((af) => {
        const st = statementLines.find((l) => l.rubrique === af.rowKey);
        const stDebit = st?.debitFcfa ?? 0;
        const stCredit = st?.creditFcfa ?? 0;
        const stDiff = stCredit - stDebit;
        const stSoldeText = `${Math.abs(stDiff)} (${stDiff > 0 ? 'C' : stDiff < 0 ? 'D' : 'N'})`;

        if (af.debitFcfa === null || af.creditFcfa === null) {
          return [
            `${af.index}. ${af.officialLabel}`,
            af.amountStatusText ?? 'Non imputé (règle à confirmer)',
            af.amountStatusText ?? 'Non imputé (règle à confirmer)',
            `${af.contracts.length} contrat(s) rattaché(s)`,
            String(stDebit),
            String(stCredit),
            stSoldeText,
            'En attente de règle',
          ];
        }

        const afDiff = af.creditFcfa - af.debitFcfa;
        const afDir = afDiff > 0 ? 'C' : afDiff < 0 ? 'D' : 'N';
        return [
          `${af.index}. ${af.officialLabel}`,
          String(af.debitFcfa),
          String(af.creditFcfa),
          `${Math.abs(afDiff)} (${afDir})`,
          String(stDebit),
          String(stCredit),
          stSoldeText,
          String(Math.abs(afDiff - stDiff)),
        ];
      }),
      [
        '10. SOLDE DÛ PAR LA COMPAGNIE',
        String(statement.totalDebitFcfa),
        String(statement.totalCreditFcfa),
        `${statement.netBalanceAbs} (${statement.balanceDirection}) — ${statement.balanceSituation}`,
        String(statementTotals.totalDebit),
        String(statementTotals.totalCredit),
        `${statementTotals.netAbs} (${statementTotals.direction})`,
        String(statementNetDiff),
      ],
    ];
    downloadCsvFile(
      `rapprochement_${account.accountNumber.toLowerCase()}_${periodSuffix}.csv`,
      rows
    );
    showToast(`Comparaison AssurFlow / Relevé exportée pour ${account.company}.`);
  };

  const handleExportReservesAnnex = () => {
    const rows: string[][] = [
      [
        'Compagnie',
        'Référence opération',
        'Nature du désaccord',
        'Montant (FCFA)',
        'Statut',
        'Commentaire cabinet',
        'Réponse compagnie',
        'Pièce justificative',
        'Dernière MÀJ',
      ],
      ...accountReservesList.map((r) => [
        account.company,
        r.operationRef,
        r.nature,
        String(r.amountFcfa),
        r.status,
        r.cabinetComment,
        r.companyResponse,
        r.attachmentName ?? '',
        r.updatedAt,
      ]),
    ];
    downloadCsvFile(`annexe_reserves_${account.accountNumber.toLowerCase()}.csv`, rows);
    showToast(`Annexe des réserves exportée pour ${account.company}.`);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Return Links */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={() => navigate('current-accounts')}
          className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-label-lg"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Comptes courants</span>
        </button>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('production-export')}
            className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              file_download
            </span>
            <span>Export de production</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('current-account-detail', {
                accountId: account.id,
                statementPeriod: periodScope,
              })
            }
            className="inline-flex items-center gap-1.5 text-light-primary hover:underline font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              account_balance_wallet
            </span>
            <span>Consulter le relevé {account.company}</span>
          </button>
        </div>
      </div>

      {/* Page Header & Exports */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Rapprochement des comptes courants
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Comparez vos opérations avec les relevés des compagnies et préparez la
            validation trimestrielle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              showToast(`Aperçu PDF prêt pour ${account.company}.`);
              window.setTimeout(() => window.print(), 200);
            }}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>Compte courant PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportComparisonExcel}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              table_view
            </span>
            <span>Opérations Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportReservesAnnex}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              attach_file
            </span>
            <span>Annexe des réserves</span>
          </button>
          <button
            type="button"
            onClick={() => setDossierModalOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-md hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              folder_zip
            </span>
            <span>Préparer le dossier trimestriel</span>
          </button>
        </div>
      </section>

      {/* Period & Company Selection */}
      <section
        aria-label="Sélection de la période"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="rec-company"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Compagnie d&apos;assurance
            </label>
            <select
              id="rec-company"
              value={account.id}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              {currentAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.company}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="rec-period-mode"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Mode de période
            </label>
            <select
              id="rec-period-mode"
              value={periodScope.mode}
              onChange={(e) =>
                setPeriodScope((prev) => ({
                  ...prev,
                  mode: e.target.value as StatementPeriodMode,
                }))
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="month">Mensuel</option>
              <option value="quarter">Trimestriel</option>
              <option value="year">Annuel (Exercice)</option>
              <option value="custom">Période personnalisée</option>
              <option value="all">Toutes périodes</option>
            </select>
          </div>

          {periodScope.mode === 'month' && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="rec-month"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Mois
              </label>
              <select
                id="rec-month"
                value={periodScope.month}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    month: Number(e.target.value),
                  }))
                }
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                {FRENCH_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodScope.mode === 'quarter' && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="rec-quarter"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Trimestre
              </label>
              <select
                id="rec-quarter"
                value={periodScope.quarter}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                  }))
                }
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                <option value={1}>Trimestre 1 (Jan — Mar)</option>
                <option value={2}>Trimestre 2 (Avr — Juin)</option>
                <option value={3}>Trimestre 3 (Juil — Sep)</option>
                <option value={4}>Trimestre 4 (Oct — Déc)</option>
              </select>
            </div>
          )}

          {(periodScope.mode === 'month' ||
            periodScope.mode === 'quarter' ||
            periodScope.mode === 'year') && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="rec-year"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Exercice
              </label>
              <select
                id="rec-year"
                value={periodScope.year}
                onChange={(e) =>
                  setPeriodScope((prev) => ({
                    ...prev,
                    year: Number(e.target.value),
                  }))
                }
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodScope.mode === 'custom' && (
            <>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="rec-custom-start"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  Du (JJ/MM/AAAA)
                </label>
                <input
                  id="rec-custom-start"
                  type="text"
                  value={periodScope.customStart}
                  onChange={(e) =>
                    setPeriodScope((prev) => ({
                      ...prev,
                      customStart: e.target.value,
                    }))
                  }
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="rec-custom-end"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  Au (JJ/MM/AAAA)
                </label>
                <input
                  id="rec-custom-end"
                  type="text"
                  value={periodScope.customEnd}
                  onChange={(e) =>
                    setPeriodScope((prev) => ({
                      ...prev,
                      customEnd: e.target.value,
                    }))
                  }
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                />
              </div>
            </>
          )}

          <div className="flex flex-col gap-1">
            <label
              htmlFor="rec-closing"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Date de clôture
            </label>
            <input
              id="rec-closing"
              type="text"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              onBlur={() => updateAccountClosingDate(account.id, closingDate)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
            />
          </div>
        </div>
        {!statement.period.valid && statement.period.error && (
          <p className="font-body text-body-sm text-light-error">
            {statement.period.error}
          </p>
        )}
      </section>

      {/* Side-by-side Comparison */}
      <section
        aria-label="Comparaison AssurFlow et Relevé compagnie"
        className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg"
      >
        {/* Left Column: AssurFlow */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md py-3 bg-light-primary text-light-on-primary flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md">Compte courant AssurFlow</h2>
            <span className="font-label text-label-sm">
              {statement.period.badgeLabel} · Contrats &amp; mouvements
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-light-on-surface-variant">
                    Rubrique
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Débit
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Crédit
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Solde
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-mono text-mono-md tabular-nums">
                {rubricRows.map((af) => {
                  const st = statementLines.find((l) => l.rubrique === af.rowKey);
                  const isUnimputed = af.debitFcfa === null || af.creditFcfa === null;
                  const afDebit = af.debitFcfa ?? 0;
                  const afCredit = af.creditFcfa ?? 0;
                  const afDiff = afCredit - afDebit;
                  const afDir = afDiff > 0 ? 'C' : afDiff < 0 ? 'D' : 'N';
                  const hasDebitDiff = !isUnimputed && st ? st.debitFcfa !== afDebit : false;
                  const hasCreditDiff = !isUnimputed && st ? st.creditFcfa !== afCredit : false;
                  const hasDiff = hasDebitDiff || hasCreditDiff;
                  const rowHighlight =
                    hasDiff && af.rowKey === 'Bordereaux des règlements'
                      ? 'bg-light-error-container/30'
                      : hasDiff
                        ? 'bg-warning-container/30'
                        : '';

                  return (
                    <tr key={af.rowKey} className={rowHighlight}>
                      <td
                        className={`px-gutter-md py-2.5 font-body text-body-sm ${
                          hasDiff ? 'font-medium text-light-on-surface' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            {af.index}. {af.officialLabel}
                          </span>
                          {af.sourceKind === 'contracts-cash' && (
                            <span className="font-label text-label-sm text-light-primary whitespace-nowrap">
                              {af.contracts.length} contrat(s)
                            </span>
                          )}
                          {af.sourceKind === 'contracts-term' && (
                            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                              {af.contracts.length} contrat(s)
                            </span>
                          )}
                        </div>
                      </td>
                      {isUnimputed ? (
                        <>
                          <td className="px-gutter-md py-2.5 text-right text-light-on-surface-variant font-body text-body-sm">
                            Non imputé
                          </td>
                          <td className="px-gutter-md py-2.5 text-right text-light-on-surface-variant font-body text-body-sm">
                            Non imputé
                          </td>
                          <td className="px-gutter-md py-2.5 text-right text-light-on-surface-variant font-body text-body-sm">
                            À confirmer
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-gutter-md py-2.5 text-right">
                            {afDebit > 0 ? formatFcfa(afDebit).replace(' FCFA', '') : '—'}
                          </td>
                          <td className="px-gutter-md py-2.5 text-right">
                            {afCredit > 0 ? formatFcfa(afCredit).replace(' FCFA', '') : '—'}
                          </td>
                          <td className="px-gutter-md py-2.5 text-right">
                            {formatFcfa(Math.abs(afDiff)).replace(' FCFA', '')}
                            {afDir !== 'N' ? ` (${afDir})` : ''}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
                <tr className="bg-light-surface font-semibold">
                  <td className="px-gutter-md py-3 font-body text-body-sm">
                    <div>10. SOLDE DÛ PAR LA COMPAGNIE</div>
                    <div className="font-label text-label-sm text-light-on-surface-variant font-normal">
                      {statement.balanceSituation}
                    </div>
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {formatFcfa(statement.totalDebitFcfa).replace(' FCFA', '')}
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {formatFcfa(statement.totalCreditFcfa).replace(' FCFA', '')}
                  </td>
                  <td
                    className={`px-gutter-md py-3 text-right ${
                      statement.balanceDirection === 'C'
                        ? 'text-warning'
                        : statement.balanceDirection === 'D'
                          ? 'text-light-primary'
                          : 'text-success'
                    }`}
                  >
                    {formatFcfa(statement.netBalanceAbs).replace(' FCFA', '')}
                    {statement.balanceDirection !== 'N'
                      ? ` (${statement.balanceDirection})`
                      : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Insurer Statement */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md py-3 bg-light-secondary text-light-on-secondary flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md">Relevé de la compagnie</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-label text-label-sm">
                Relevé reçu le {account.statementReceivedDate}
              </span>
              <button
                type="button"
                onClick={() => setEditingStatement((v) => !v)}
                className="px-2 py-0.5 rounded border border-light-on-secondary/40 text-light-on-secondary font-label text-label-sm hover:bg-light-on-secondary/10 whitespace-nowrap"
              >
                {editingStatement ? 'Terminer pointage' : 'Pointer / Ajuster'}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-light-on-surface-variant">
                    Rubrique
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Débit
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Crédit
                  </th>
                  <th className="px-gutter-md py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Solde
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-mono text-mono-md tabular-nums">
                {CIMA_RUBRIQUE_META.map((meta) => {
                  const st = statementLines.find((l) => l.rubrique === meta.key);
                  const af = rubricRows.find((r) => r.rowKey === meta.key);
                  const stDebit = st?.debitFcfa ?? 0;
                  const stCredit = st?.creditFcfa ?? 0;
                  const stDiff = stCredit - stDebit;
                  const stDir = stDiff > 0 ? 'C' : stDiff < 0 ? 'D' : 'N';
                  const hasDiff =
                    af && af.debitFcfa !== null && af.creditFcfa !== null
                      ? stDebit !== af.debitFcfa || stCredit !== af.creditFcfa
                      : false;
                  const rowHighlight =
                    hasDiff && meta.key === 'Bordereaux des règlements'
                      ? 'bg-light-error-container/30'
                      : hasDiff
                        ? 'bg-warning-container/30'
                        : '';

                  return (
                    <tr key={meta.key} className={rowHighlight}>
                      <td
                        className={`px-gutter-md py-2.5 font-body text-body-sm ${
                          hasDiff ? 'font-medium text-light-on-surface' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {editingStatement && st && (
                            <input
                              type="checkbox"
                              checked={Boolean(st.pointed)}
                              onChange={(e) =>
                                updateStatementLine(st.id, { pointed: e.target.checked })
                              }
                              aria-label={`Pointer ${meta.shortLabel}`}
                              className="rounded border-light-outline-variant text-light-primary"
                            />
                          )}
                          <span>{meta.shortLabel}</span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-2.5 text-right">
                        {editingStatement && st ? (
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            value={stDebit}
                            onChange={(e) =>
                              updateStatementLine(st.id, {
                                debitFcfa: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            aria-label={`Débit relevé ${meta.shortLabel}`}
                            className="w-28 px-2 py-0.5 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                          />
                        ) : stDebit > 0 ? (
                          formatFcfa(stDebit).replace(' FCFA', '')
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-gutter-md py-2.5 text-right">
                        {editingStatement && st ? (
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            value={stCredit}
                            onChange={(e) =>
                              updateStatementLine(st.id, {
                                creditFcfa: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            aria-label={`Crédit relevé ${meta.shortLabel}`}
                            className="w-28 px-2 py-0.5 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                          />
                        ) : stCredit > 0 ? (
                          formatFcfa(stCredit).replace(' FCFA', '')
                        ) : (
                          '—'
                        )}
                      </td>
                      <td
                        className={`px-gutter-md py-2.5 text-right ${
                          hasDiff && meta.key === 'Bordereaux des règlements'
                            ? 'text-light-error'
                            : hasDiff
                              ? 'text-warning'
                              : ''
                        }`}
                      >
                        {formatFcfa(Math.abs(stDiff)).replace(' FCFA', '')}
                        {stDir !== 'N' ? ` (${stDir})` : ''}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-light-surface font-semibold">
                  <td className="px-gutter-md py-3 font-body text-body-sm">Solde relevé</td>
                  <td className="px-gutter-md py-3 text-right">
                    {formatFcfa(statementTotals.totalDebit).replace(' FCFA', '')}
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {formatFcfa(statementTotals.totalCredit).replace(' FCFA', '')}
                  </td>
                  <td
                    className={`px-gutter-md py-3 text-right ${
                      comparableRubricDiffCount > 0 || openDiscrepancies.length > 0
                        ? 'text-light-error'
                        : 'text-success'
                    }`}
                  >
                    {formatFcfa(statementTotals.netAbs).replace(' FCFA', '')}
                    {statementTotals.direction !== 'N'
                      ? ` (${statementTotals.direction})`
                      : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Discrepancies Management */}
      <section
        aria-label="Gestion des écarts"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface tabular-nums">
              Gestion des écarts constatés ({openDiscrepancies.length} écart
              {openDiscrepancies.length > 1 ? 's' : ''} ·{' '}
              {formatFcfa(openDiscrepanciesTotal)})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Classez et documentez chaque différence entre les données du cabinet et le
              relevé de la compagnie.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewDiscOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap self-start sm:self-auto"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add
            </span>
            <span>Signaler un écart</span>
          </button>
        </div>

        {newDiscOpen && (
          <form
            onSubmit={handleAddDiscrepancy}
            className="p-gutter-md rounded border border-light-outline-variant bg-light-surface grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm"
          >
            <input
              type="text"
              required
              value={newDiscPiece}
              onChange={(e) => setNewDiscPiece(e.target.value)}
              placeholder="N° de pièce (ex. BEC-2026-118)"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md"
            />
            <select
              value={newDiscRubrique}
              onChange={(e) => setNewDiscRubrique(e.target.value as CimaRubrique)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
            >
              {CIMA_RUBRIQUE_META.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.shortLabel}
                </option>
              ))}
            </select>
            <select
              value={newDiscCategory}
              onChange={(e) =>
                setNewDiscCategory(e.target.value as DiscrepancyCategory)
              }
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
            >
              <option value="Absente du relevé">Absente du relevé</option>
              <option value="Montant différent">Montant différent</option>
              <option value="Pièce manquante">Pièce manquante</option>
            </select>
            <input
              type="number"
              min="1"
              required
              value={newDiscAmount}
              onChange={(e) => setNewDiscAmount(e.target.value)}
              placeholder="Montant de l'écart (FCFA)"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
            />
            <input
              type="text"
              required
              value={newDiscDesc}
              onChange={(e) => setNewDiscDesc(e.target.value)}
              placeholder="Description de l'écart constaté..."
              className="sm:col-span-2 px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
            />
            <input
              type="text"
              value={newDiscComment}
              onChange={(e) => setNewDiscComment(e.target.value)}
              placeholder="Commentaire explicatif initial..."
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewDiscOpen(false)}
                className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-3 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Ajouter
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-gutter-xs border-b border-light-outline-variant pb-gutter-sm">
          <button
            type="button"
            onClick={() => setActiveTab('open')}
            className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
              activeTab === 'open'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Écarts à examiner ({openDiscrepancies.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matched')}
            className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
              activeTab === 'matched'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Opérations correspondantes ({matchedOperations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Absente du relevé')}
            className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
              activeTab === 'Absente du relevé'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Absentes du relevé ({absenteCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Montant différent')}
            className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
              activeTab === 'Montant différent'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Montants différents ({diffCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Pièce manquante')}
            className={`px-3 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
              activeTab === 'Pièce manquante'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Pièces manquantes ({missingPieceCount})
          </button>
        </div>

        {activeTab === 'matched' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
            {matchedOperations.map((op) => (
              <div
                key={op.id}
                className="p-3 rounded border border-light-outline-variant bg-light-surface flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-md text-light-primary">
                    {op.pieceNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                    Rapprochée
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface">
                  {op.rubrique} · {op.date}
                </p>
                <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                  {op.debitFcfa > 0 ? `D: ${formatFcfa(op.debitFcfa)}` : ''}{' '}
                  {op.creditFcfa > 0 ? `C: ${formatFcfa(op.creditFcfa)}` : ''}
                </p>
              </div>
            ))}
          </div>
        ) : filteredDiscrepancies.length === 0 ? (
          <div className="p-gutter-md rounded bg-success-container/40 border border-success/30 flex items-center gap-2 text-on-success-container">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <p className="font-body text-body-md">
              Aucun écart ouvert dans cette catégorie pour {account.company}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {filteredDiscrepancies.map((disc) => {
              const draft = commentDrafts[disc.id] ?? disc.comment;
              return (
                <article
                  key={disc.id}
                  className="p-gutter-md rounded border border-light-outline-variant bg-light-surface flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-mono-md text-light-primary">
                      {disc.pieceNumber} · {disc.rubrique}
                    </span>
                    <DiscrepancyCategoryBadge category={disc.category} />
                  </div>

                  <p className="font-body text-body-sm text-light-on-surface">
                    Écart de <strong>{formatFcfa(disc.amountFcfa)}</strong> :{' '}
                    {disc.description}
                  </p>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Commentaire explicatif
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [disc.id]: e.target.value,
                          }))
                        }
                        className="flex-1 px-2.5 py-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveDiscrepancyComment(disc.id, disc.comment)
                        }
                        className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm whitespace-nowrap"
                      >
                        Enregistrer
                      </button>
                    </div>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleCreateReserveFromDiscrepancy(
                          disc.pieceNumber,
                          disc.amountFcfa,
                          disc.description
                        )
                      }
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      Créer une réserve en annexe
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateDiscrepancy(disc.id, { resolved: !disc.resolved });
                        showToast(
                          disc.resolved
                            ? `Écart ${disc.pieceNumber} réouvert.`
                            : `Écart ${disc.pieceNumber} marqué comme résolu.`
                        );
                      }}
                      className="px-2.5 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-light-secondary/90 whitespace-nowrap"
                    >
                      {disc.resolved ? 'Rouvrir' : 'Marquer résolu'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Reserves & Quarterly Validation Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
        {/* Gestion des réserves */}
        <div
          id="gestion-reserves"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Gestion des réserves
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Conservées dans l&apos;annexe jointe au compte courant.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap">
                {activeReservesCount} réserve{activeReservesCount > 1 ? 's' : ''} active
                {activeReservesCount > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={handleStartNewReserve}
                className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
              >
                + Nouvelle
              </button>
            </div>
          </div>

          {accountReservesList.length > 0 && (
            <div className="flex flex-col gap-2">
              {accountReservesList.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => loadReserveIntoForm(res)}
                  className={`p-2.5 rounded border text-left transition-colors flex items-center justify-between gap-2 ${
                    editingReserveId === res.id
                      ? 'border-light-primary bg-light-surface-container-low'
                      : 'border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface truncate">
                      {res.nature}
                    </p>
                    <p className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                      {res.operationRef || 'Sans réf.'} · {formatFcfa(res.amountFcfa)}
                    </p>
                  </div>
                  <ReserveStatusBadge status={res.status} />
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSaveReserve}
            className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm"
          >
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="res-nature"
                className="font-label text-label-md text-light-on-surface"
              >
                Nature du désaccord
              </label>
              <input
                id="res-nature"
                type="text"
                required
                value={reserveNature}
                onChange={(e) => setReserveNature(e.target.value)}
                placeholder="Ex. Recours sinistre surévalué..."
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="res-amount"
                className="font-label text-label-md text-light-on-surface"
              >
                Montant concerné (FCFA)
              </label>
              <input
                id="res-amount"
                type="number"
                min="0"
                step="1"
                required
                value={reserveAmount}
                onChange={(e) => setReserveAmount(e.target.value)}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="res-op"
                className="font-label text-label-md text-light-on-surface"
              >
                Opération concernée
              </label>
              <input
                id="res-op"
                type="text"
                value={reserveOperationRef}
                onChange={(e) => setReserveOperationRef(e.target.value)}
                placeholder="Ex. BREG-2026-044"
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="res-comment"
                className="font-label text-label-md text-light-on-surface"
              >
                Commentaire du cabinet
              </label>
              <textarea
                id="res-comment"
                rows={2}
                value={reserveCabinetComment}
                onChange={(e) => setReserveCabinetComment(e.target.value)}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="res-response"
                className="font-label text-label-md text-light-on-surface"
              >
                Réponse de la compagnie
              </label>
              <input
                id="res-response"
                type="text"
                value={reserveCompanyResponse}
                onChange={(e) => setReserveCompanyResponse(e.target.value)}
                placeholder="Saisir la réponse reçue de la compagnie..."
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="res-file"
                className="font-label text-label-md text-light-on-surface"
              >
                Pièce justificative
              </label>
              <input
                id="res-file"
                type="file"
                onChange={(e) =>
                  setReserveAttachment(e.target.files?.[0]?.name ?? reserveAttachment)
                }
                className="px-2 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm"
              />
              {reserveAttachment && (
                <span className="font-mono text-label-sm text-light-on-surface-variant truncate">
                  {reserveAttachment}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="res-status"
                className="font-label text-label-md text-light-on-surface"
              >
                Statut de la réserve
              </label>
              <select
                id="res-status"
                value={reserveStatus}
                onChange={(e) => setReserveStatus(e.target.value as ReserveStatus)}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md"
              >
                <option value="À examiner">À examiner</option>
                <option value="Réserve émise">Réserve émise</option>
                <option value="En attente de réponse">En attente de réponse</option>
                <option value="Résolue">Résolue</option>
                <option value="Maintenue">Maintenue</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90 whitespace-nowrap"
              >
                Enregistrer la réserve en annexe
              </button>
            </div>
          </form>
        </div>

        {/* Validation trimestrielle */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Validation trimestrielle
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Suivi contradictoire entre le cabinet et le partenaire.
              </p>
            </div>
            <QuarterlyValidationStatusBadge status={valStatus} />
          </div>

          <form
            onSubmit={handleSaveValidation}
            className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm"
          >
            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-quarter"
                className="font-label text-label-md text-light-on-surface"
              >
                Trimestre concerné
              </label>
              <input
                id="val-quarter"
                type="text"
                readOnly
                value={valQuarter}
                className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-company"
                className="font-label text-label-md text-light-on-surface"
              >
                Compagnie concernée
              </label>
              <input
                id="val-company"
                type="text"
                readOnly
                value={account.company}
                className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-trans-date"
                className="font-label text-label-md text-light-on-surface"
              >
                Date de transmission
              </label>
              <input
                id="val-trans-date"
                type="text"
                value={valTransmissionDate}
                onChange={(e) => setValTransmissionDate(e.target.value)}
                placeholder="JJ/MM/AAAA"
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-date"
                className="font-label text-label-md text-light-on-surface"
              >
                Date de validation
              </label>
              <input
                id="val-date"
                type="text"
                value={valValidationDate}
                onChange={(e) => setValValidationDate(e.target.value)}
                placeholder="JJ/MM/AAAA"
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-cab-rep"
                className="font-label text-label-md text-light-on-surface"
              >
                Représentant du cabinet
              </label>
              <input
                id="val-cab-rep"
                type="text"
                value={valCabinetRep}
                onChange={(e) => setValCabinetRep(e.target.value)}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="val-comp-rep"
                className="font-label text-label-md text-light-on-surface"
              >
                Représentant de la compagnie
              </label>
              <input
                id="val-comp-rep"
                type="text"
                value={valCompanyRep}
                onChange={(e) => setValCompanyRep(e.target.value)}
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="val-status"
                className="font-label text-label-md text-light-on-surface"
              >
                Statut de validation
              </label>
              <select
                id="val-status"
                value={valStatus}
                onChange={(e) =>
                  setValStatus(e.target.value as QuarterlyValidationStatus)
                }
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md"
              >
                <option value="Non préparé">Non préparé</option>
                <option value="En préparation">En préparation</option>
                <option value="Transmis à la compagnie">Transmis à la compagnie</option>
                <option value="En attente de validation">En attente de validation</option>
                <option value="Validé contradictoirement">Validé contradictoirement</option>
                <option value="Validé avec réserves">Validé avec réserves</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="val-obs"
                className="font-label text-label-md text-light-on-surface"
              >
                Observations éventuelles
              </label>
              <textarea
                id="val-obs"
                rows={2}
                value={valObservations}
                onChange={(e) => setValObservations(e.target.value)}
                placeholder="Notes de validation contradictoire..."
                className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
              />
            </div>

            <div className="sm:col-span-2 p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface">
                Confirmation des deux parties (suivi interne)
              </span>
              <div className="flex flex-wrap gap-gutter-md">
                <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={valCabinetVisa}
                    onChange={(e) => setValCabinetVisa(e.target.checked)}
                    className="rounded border-light-outline-variant text-light-primary"
                  />
                  <span>Visa cabinet ({valCabinetRep || 'Cabinet'})</span>
                </label>
                <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={valCompanyVisa}
                    onChange={(e) => setValCompanyVisa(e.target.checked)}
                    className="rounded border-light-outline-variant text-light-primary"
                  />
                  <span>Visa compagnie ({valCompanyRep || 'Partenaire'})</span>
                </label>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Note : cet espace facilite le suivi de la validation contradictoire et ne
                constitue pas une signature électronique juridiquement certifiée.
              </p>
            </div>

            <div className="sm:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90 whitespace-nowrap"
              >
                Enregistrer la validation
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Regulatory Reminders (Article 559 Code CIMA) */}
      <aside
        aria-label="Rappels réglementaires Article 559 Code CIMA"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-2"
      >
        <div className="flex items-center gap-2 text-light-primary">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            info
          </span>
          <h2 className="font-title text-title-sm">
            Rappels réglementaires — Article 559 du Code CIMA
          </h2>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
          <li>• Tenue mensuelle du compte courant par compagnie d&apos;assurance.</li>
          <li>• Validation contradictoire chaque trimestre avec le partenaire.</li>
          <li>• Conservation des réserves en annexe en cas de désaccord.</li>
          <li>
            • Transmission à l&apos;autorité de tutelle aux échéances :{' '}
            <strong>30 avril, 31 juillet, 31 octobre et 31 janvier</strong>.
          </li>
        </ul>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Ces rappels sont des aides au suivi opérationnel et ne constituent pas une
          validation juridique automatique.
        </p>
      </aside>

      {/* Quarterly Dossier Preparation Modal */}
      {dossierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface">
                Dossier trimestriel — {account.company} ({valQuarter})
              </h3>
              <button
                type="button"
                onClick={() => setDossierModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="grid grid-cols-2 gap-gutter-sm p-3 rounded bg-light-surface border border-light-outline-variant font-body text-body-sm">
                <div>
                  <span className="text-light-on-surface-variant">
                    Ligne 10 · Solde AssurFlow
                  </span>
                  <p className="font-mono text-mono-md text-light-on-surface tabular-nums font-semibold">
                    {formatFcfa(statement.netBalanceAbs)}
                    {statement.balanceDirection !== 'N'
                      ? ` (${statement.balanceDirection})`
                      : ''}
                  </p>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {statement.balanceSituation}
                  </p>
                </div>
                <div>
                  <span className="text-light-on-surface-variant">Solde Relevé</span>
                  <p className="font-mono text-mono-md text-light-on-surface tabular-nums font-semibold">
                    {formatFcfa(statementTotals.netAbs)}
                    {statementTotals.direction !== 'N'
                      ? ` (${statementTotals.direction})`
                      : ''}
                  </p>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Écart net : {formatFcfa(statementNetDiff)}
                  </p>
                </div>
                <div>
                  <span className="text-light-on-surface-variant">Écarts ouverts</span>
                  <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {openDiscrepancies.length} ({formatFcfa(openDiscrepanciesTotal)})
                  </p>
                </div>
                <div>
                  <span className="text-light-on-surface-variant">Réserves en annexe</span>
                  <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {accountReservesList.length} pièce(s)
                  </p>
                </div>
              </div>

              <div className="font-body text-body-sm text-light-on-surface-variant flex flex-col gap-1">
                <p>
                  <strong>Date limite réglementaire CIMA :</strong> 31 janvier 2027 pour{' '}
                  {valQuarter}.
                </p>
                <p>
                  <strong>Visas :</strong> Cabinet (
                  {valCabinetVisa ? 'Apposé' : 'En attente'}) · Compagnie (
                  {valCompanyVisa ? 'Apposé' : 'En attente'}).
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    handleExportComparisonExcel();
                    if (accountReservesList.length > 0) handleExportReservesAnnex();
                  }}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
                >
                  Télécharger les annexes CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextStatus: QuarterlyValidationStatus =
                      activeReservesCount > 0 && valCompanyVisa
                        ? 'Validé avec réserves'
                        : 'Transmis à la compagnie';
                    setValStatus(nextStatus);
                    setValTransmissionDate(valTransmissionDate || formatToday());
                    setValCabinetVisa(true);
                    saveQuarterlyValidation({
                      id:
                        currentValidation?.id ??
                        `val-${account.id}-${valQuarter.toLowerCase()}`,
                      accountId: account.id,
                      quarter: valQuarter,
                      company: account.company,
                      transmissionDate: valTransmissionDate || formatToday(),
                      validationDate: valValidationDate,
                      cabinetRepresentative: valCabinetRep,
                      companyRepresentative: valCompanyRep,
                      status: nextStatus,
                      observations: valObservations,
                      cabinetVisa: true,
                      companyVisa: valCompanyVisa,
                    });
                    setDossierModalOpen(false);
                    showToast(
                      `Dossier trimestriel ${valQuarter} préparé et transmis pour ${account.company}.`
                    );
                  }}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90"
                >
                  Marquer dossier transmis
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
