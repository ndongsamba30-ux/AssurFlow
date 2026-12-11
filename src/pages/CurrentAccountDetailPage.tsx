import React, { useEffect, useMemo, useState } from 'react';
import { CurrentAccountStatusBadge } from '../components/StatusBadge';
import { formatFcfa, formatToday, useApp } from '../context/AppContext';
import { CimaRubrique, CurrentAccountOperation } from '../types';
import {
  AccountStatementModel,
  allocateFundsAcrossContracts,
  buildAccountStatementModel,
  buildStackedMonthlyStatements,
  DEFAULT_STATEMENT_PERIOD_SCOPE,
  getUnsettledCashContractsForAccount,
  MANUAL_ENTRY_RUBRIQUES,
  StackedMonthlyStatement,
  StatementPeriodMode,
  StatementPeriodScope,
  StatementRowData,
} from '../utils/currentAccounts';
import { exportCurrentAccountExcel } from '../utils/currentAccountsExcel';
import {
  FRENCH_MONTHS,
  getMonthDateRange,
  parseFrDateStrict,
} from '../utils/productionExport';

interface InlineEditDraft {
  statementKey: string;
  monthNumber: number | null;
  rowKey: CimaRubrique;
  existingOpId: string | null;
  pieceNumber: string;
  realDate: string;
  displayDateText: string;
  debit: string;
  credit: string;
}

export const CurrentAccountDetailPage: React.FC = () => {
  const {
    currentAccounts,
    currentAccountOperations,
    contracts,
    clients,
    cabinet,
    navParams,
    navigate,
    addAccountOperation,
    updateAccountOperation,
    deleteAccountOperation,
    rectifyAccountOperation,
    showToast,
  } = useApp();

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    navParams.accountId || currentAccounts[0]?.id || 'cc-sunu'
  );
  const [periodScope, setPeriodScope] = useState<StatementPeriodScope>(
    navParams.statementPeriod ?? DEFAULT_STATEMENT_PERIOD_SCOPE
  );
  const [multiMonthLayout, setMultiMonthLayout] = useState<'stacked' | 'consolidated'>(
    'stacked'
  );
  const [activeDrawerTarget, setActiveDrawerTarget] = useState<{
    rowKey: CimaRubrique;
    monthNumber: number | null;
  } | null>(
    navParams.initialRubrique
      ? { rowKey: navParams.initialRubrique, monthNumber: null }
      : null
  );

  // Inline quick edit directly in the 10-row grid
  const [inlineDraft, setInlineDraft] = useState<InlineEditDraft | null>(null);

  // Drawer form state (create or edit an operation)
  const [editingOpId, setEditingOpId] = useState<string | null>(null);
  const [entryMode, setEntryMode] = useState<'contracts' | 'manual'>('manual');
  const [selectedContractIds, setSelectedContractIds] = useState<string[]>([]);
  const [partialPaymentOverride, setPartialPaymentOverride] = useState(false);
  const [pieceNumber, setPieceNumber] = useState('');
  const [opDate, setOpDate] = useState(formatToday());
  const [displayDateText, setDisplayDateText] = useState('');
  const [label, setLabel] = useState('');
  const [debitInput, setDebitInput] = useState('');
  const [creditInput, setCreditInput] = useState('');
  const [contractRef, setContractRef] = useState('');
  const [clientRef, setClientRef] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [observations, setObservations] = useState('');
  const [allowBoth, setAllowBoth] = useState(true);
  const [formFeedback, setFormFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  // Rectification modal state
  const [rectifyTarget, setRectifyTarget] = useState<CurrentAccountOperation | null>(
    null
  );
  const [rectPiece, setRectPiece] = useState('');
  const [rectDate, setRectDate] = useState(formatToday());
  const [rectLabel, setRectLabel] = useState('');
  const [rectDebit, setRectDebit] = useState('');
  const [rectCredit, setRectCredit] = useState('');
  const [rectObs, setRectObs] = useState('');
  const [rectAllowBoth, setRectAllowBoth] = useState(true);
  const [rectError, setRectError] = useState<string | null>(null);

  useEffect(() => {
    if (navParams.accountId && navParams.accountId !== selectedAccountId) {
      setSelectedAccountId(navParams.accountId);
    }
    if (navParams.statementPeriod) {
      setPeriodScope(navParams.statementPeriod);
    }
    if (navParams.initialRubrique) {
      setActiveDrawerTarget({ rowKey: navParams.initialRubrique, monthNumber: null });
    }
  }, [navParams.accountId, navParams.statementPeriod, navParams.initialRubrique]);

  // Default to stacked layout when switching to quarter, consolidated when switching to year
  const handlePeriodModeChange = (nextMode: StatementPeriodMode) => {
    setPeriodScope((prev) => ({ ...prev, mode: nextMode }));
    if (nextMode === 'quarter') {
      setMultiMonthLayout('stacked');
    } else if (nextMode === 'year') {
      setMultiMonthLayout('consolidated');
    }
    setInlineDraft(null);
  };

  const account = useMemo(
    () =>
      currentAccounts.find((a) => a.id === selectedAccountId) ?? currentAccounts[0],
    [currentAccounts, selectedAccountId]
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

  const consolidatedStatement = useMemo(() => {
    if (!account) return null;
    return buildAccountStatementModel({
      account,
      contracts,
      operations: currentAccountOperations,
      clients,
      periodScope,
    });
  }, [account, contracts, currentAccountOperations, clients, periodScope]);

  const isStackedActive =
    (periodScope.mode === 'quarter' || periodScope.mode === 'year') &&
    multiMonthLayout === 'stacked';

  const stackedStatements = useMemo<StackedMonthlyStatement[]>(() => {
    if (!account || !isStackedActive) return [];
    return buildStackedMonthlyStatements({
      account,
      contracts,
      operations: currentAccountOperations,
      clients,
      periodScope,
    });
  }, [
    account,
    isStackedActive,
    contracts,
    currentAccountOperations,
    clients,
    periodScope,
  ]);

  const drawerStatement = useMemo<AccountStatementModel | null>(() => {
    if (!activeDrawerTarget) return null;
    if (activeDrawerTarget.monthNumber !== null) {
      const found = stackedStatements.find(
        (s) => s.month === activeDrawerTarget.monthNumber
      );
      if (found) return found.statement;
    }
    return consolidatedStatement;
  }, [activeDrawerTarget, stackedStatements, consolidatedStatement]);

  const activeRow = useMemo<StatementRowData | null>(() => {
    if (!drawerStatement || !activeDrawerTarget) return null;
    return (
      drawerStatement.rows.find((r) => r.rowKey === activeDrawerTarget.rowKey) ??
      null
    );
  }, [drawerStatement, activeDrawerTarget]);

  const cashContractsForFunds = useMemo(() => {
    if (!account) return [];
    return getUnsettledCashContractsForAccount({
      account,
      contracts,
      operations: currentAccountOperations,
      clients,
    });
  }, [account, contracts, currentAccountOperations, clients]);

  const selectedFundsContracts = useMemo(
    () =>
      cashContractsForFunds.filter(
        (item) =>
          selectedContractIds.includes(item.contract.id) &&
          !item.isFullySettled
      ),
    [cashContractsForFunds, selectedContractIds]
  );

  const selectedFundsTotals = useMemo(
    () =>
      selectedFundsContracts.reduce(
        (acc, item) => ({
          ttc: acc.ttc + item.remainingDebitFcfa,
          commission: acc.commission + item.remainingCreditFcfa,
        }),
        { ttc: 0, commission: 0 }
      ),
    [selectedFundsContracts]
  );

  // Sync auto amounts when selecting contracts for Mouvement des fonds
  useEffect(() => {
    if (
      activeDrawerTarget?.rowKey === 'Mouvements de fonds' &&
      entryMode === 'contracts' &&
      !partialPaymentOverride &&
      !editingOpId
    ) {
      if (selectedFundsContracts.length > 0) {
        setDebitInput(String(selectedFundsTotals.ttc));
        setCreditInput(String(selectedFundsTotals.commission));
        setLabel(
          `Reversement primes & commissions (${selectedFundsContracts.length} contrat${
            selectedFundsContracts.length > 1 ? 's' : ''
          })`
        );
      } else {
        setDebitInput('');
        setCreditInput('');
      }
    }
  }, [
    activeDrawerTarget?.rowKey,
    entryMode,
    partialPaymentOverride,
    editingOpId,
    selectedFundsContracts.length,
    selectedFundsTotals.ttc,
    selectedFundsTotals.commission,
  ]);

  const getDefaultDateForScope = (monthOverride: number | null): string => {
    if (monthOverride !== null) {
      return getMonthDateRange(periodScope.year, monthOverride).end;
    }
    if (periodScope.mode === 'month') {
      return getMonthDateRange(periodScope.year, periodScope.month).end;
    }
    return formatToday();
  };

  const getDefaultDisplayDateForRow = (
    rubrique: CimaRubrique,
    monthOverride: number | null
  ): string => {
    const targetMonth =
      monthOverride ??
      (periodScope.mode === 'month' ? periodScope.month : null);
    if (rubrique === 'Émissions comptant' && targetMonth !== null) {
      const range = getMonthDateRange(periodScope.year, targetMonth);
      return `Du ${range.start} Au ${range.end}`;
    }
    if (rubrique === 'Solde à nouveau' && targetMonth !== null) {
      const range = getMonthDateRange(periodScope.year, targetMonth);
      return `Du ${range.start} Au ${range.end}`;
    }
    return '';
  };

  const resetDrawerForm = (
    rubrique: CimaRubrique | null,
    monthOverride: number | null
  ) => {
    setEditingOpId(null);
    setFormFeedback(null);
    setPieceNumber('');
    setOpDate(getDefaultDateForScope(monthOverride));
    setDisplayDateText(
      rubrique ? getDefaultDisplayDateForRow(rubrique, monthOverride) : ''
    );
    setLabel(
      rubrique === 'Émissions comptant'
        ? 'Bordereau des émissions comptant'
        : rubrique === 'Mouvements de fonds'
          ? 'Mouvement des fonds'
          : ''
    );
    setDebitInput('');
    setCreditInput('');
    setContractRef('');
    setClientRef('');
    setClaimRef('');
    setAttachmentName('');
    setObservations('');
    setAllowBoth(true);
    setSelectedContractIds([]);
    setPartialPaymentOverride(false);
    setEntryMode('manual');
  };

  const openRubricDetail = (
    row: StatementRowData,
    monthNumber: number | null
  ) => {
    if (row.rowKey === 'SOLDE_DU_COMPAGNIE') return;
    setActiveDrawerTarget({ rowKey: row.rowKey, monthNumber });
    resetDrawerForm(row.rowKey, monthNumber);
  };

  const startEditingOpInDrawer = (op: CurrentAccountOperation) => {
    setEditingOpId(op.id);
    setEntryMode('manual');
    setFormFeedback(null);
    setPieceNumber(op.pieceNumber);
    setOpDate(op.date);
    setDisplayDateText(op.displayDateText ?? '');
    setLabel(op.label);
    setDebitInput(String(op.debitFcfa));
    setCreditInput(String(op.creditFcfa));
    setContractRef(op.contractRef ?? '');
    setClientRef(op.clientRef ?? '');
    setClaimRef(op.claimRef ?? '');
    setObservations(op.observations);
    setAllowBoth(true);
  };

  const startInlineEdit = (
    statementKey: string,
    monthNumber: number | null,
    row: StatementRowData,
    statement: AccountStatementModel
  ) => {
    if (row.rowKey === 'SOLDE_DU_COMPAGNIE' || row.rowKey === 'Émissions à terme') {
      return;
    }

    // If contracts or multiple manual ops exist, open the drawer for full granular control
    const hasLinkedContracts = row.contracts.length > 0 || row.incompleteContracts.length > 0;
    if (hasLinkedContracts || row.operations.length > 1) {
      openRubricDetail(row, monthNumber);
      return;
    }

    const existingOp = row.operations[0] ?? null;
    const defaultDate =
      existingOp?.date ||
      (monthNumber !== null
        ? getMonthDateRange(periodScope.year, monthNumber).end
        : statement.period.valid && statement.period.mode !== 'all'
          ? statement.period.end
          : formatToday());

    const defaultDisplay =
      existingOp?.displayDateText ??
      (row.rowKey === 'Émissions comptant' && monthNumber !== null
        ? `Du ${getMonthDateRange(periodScope.year, monthNumber).start} Au ${getMonthDateRange(periodScope.year, monthNumber).end}`
        : '');

    const monthName =
      monthNumber !== null
        ? FRENCH_MONTHS.find((m) => m.value === monthNumber)?.label ?? ''
        : '';

    const defaultPiece =
      existingOp?.pieceNumber ??
      (row.rowKey === 'Émissions comptant' && monthName
        ? `Exercice ${monthName} ${periodScope.year}`
        : '');

    setInlineDraft({
      statementKey,
      monthNumber,
      rowKey: row.rowKey,
      existingOpId: existingOp ? existingOp.id : null,
      pieceNumber: defaultPiece,
      realDate: defaultDate,
      displayDateText: defaultDisplay,
      debit: String(existingOp?.debitFcfa ?? row.debitFcfa ?? 0),
      credit: String(existingOp?.creditFcfa ?? row.creditFcfa ?? 0),
    });
  };

  const handleSaveInlineDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineDraft || !account) return;

    const debit = parseFloat((inlineDraft.debit || '0').replace(/\s+/g, ''));
    const credit = parseFloat((inlineDraft.credit || '0').replace(/\s+/g, ''));
    if (Number.isNaN(debit) || Number.isNaN(credit) || debit < 0 || credit < 0) {
      showToast('Montants invalides : aucune valeur négative autorisée.');
      return;
    }

    const parsedDate = parseFrDateStrict(inlineDraft.realDate);
    if (!parsedDate) {
      showToast('Date invalide : utilisez le format JJ/MM/AAAA.');
      return;
    }

    const cleanPiece = inlineDraft.pieceNumber.trim();
    if (cleanPiece) {
      const dup = currentAccountOperations.find(
        (op) =>
          op.id !== inlineDraft.existingOpId &&
          op.accountId === account.id &&
          op.rubrique === inlineDraft.rowKey &&
          op.pieceNumber.trim().toLowerCase() === cleanPiece.toLowerCase()
      );
      if (dup) {
        showToast(
          `Le numéro de pièce « ${cleanPiece} » existe déjà dans « ${inlineDraft.rowKey} ».`
        );
        return;
      }
    }

    if (inlineDraft.existingOpId) {
      if (debit === 0 && credit === 0 && !cleanPiece) {
        deleteAccountOperation(inlineDraft.existingOpId);
        showToast(`Ligne « ${inlineDraft.rowKey} » remise à zéro.`);
      } else {
        updateAccountOperation(inlineDraft.existingOpId, {
          pieceNumber: cleanPiece,
          date: inlineDraft.realDate.trim(),
          displayDateText: inlineDraft.displayDateText.trim() || undefined,
          debitFcfa: debit,
          creditFcfa: credit,
        });
        showToast(`Ligne « ${inlineDraft.rowKey} » mise à jour.`);
      }
    } else if (debit > 0 || credit > 0 || cleanPiece) {
      addAccountOperation({
        accountId: account.id,
        rubrique: inlineDraft.rowKey,
        pieceNumber: cleanPiece,
        date: inlineDraft.realDate.trim(),
        displayDateText: inlineDraft.displayDateText.trim() || undefined,
        label: inlineDraft.rowKey,
        debitFcfa: debit,
        creditFcfa: credit,
        observations: 'Saisie directe gestionnaire',
        sourceMode: 'manual',
      });
      showToast(`Ligne « ${inlineDraft.rowKey} » enregistrée.`);
    }

    setInlineDraft(null);
  };

  if (!account || !consolidatedStatement) {
    return (
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-3">
        <p className="font-headline text-title-lg text-light-on-surface">
          Aucun compte courant sélectionné
        </p>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Sélectionnez une compagnie depuis la liste des comptes courants pour consulter son relevé.
        </p>
        <button
          type="button"
          onClick={() => navigate('current-accounts')}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
        >
          Retour aux comptes courants
        </button>
      </section>
    );
  }

  const handleExportPdf = () => {
    showToast(`Préparation de l'aperçu PDF pour ${account.company}...`);
    window.setTimeout(() => window.print(), 200);
  };

  const handleExportExcel = async () => {
    if (!consolidatedStatement.period.valid) {
      showToast(consolidatedStatement.period.error ?? 'Période invalide.');
      return;
    }
    const filename = await exportCurrentAccountExcel({
      statement: consolidatedStatement,
      cabinetName: cabinet.name,
      stackedMonthlyStatements: isStackedActive ? stackedStatements : undefined,
    });
    showToast(`Export Excel (.xlsx) téléchargé : ${filename}`);
  };

  const toggleContractSelection = (contractId: string) => {
    setSelectedContractIds((prev) =>
      prev.includes(contractId)
        ? prev.filter((id) => id !== contractId)
        : [...prev, contractId]
    );
  };

  const handleCopyEmissionsToFunds = () => {
    if (!drawerStatement) return;
    const emDebit = drawerStatement.emissionsCashDebitFcfa;
    const emCredit = drawerStatement.emissionsCashCreditFcfa;
    if (emDebit === 0 && emCredit === 0) {
      setFormFeedback({
        type: 'error',
        message:
          'Aucune émission comptant enregistrée sur cette période à reprendre.',
      });
      return;
    }
    setDebitInput(String(emCredit));
    setCreditInput(String(emDebit));
    if (!label.trim()) {
      setLabel('Mouvement des fonds sur émissions comptant');
    }
    setFormFeedback(null);
  };

  const handleSubmitDrawerOperation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDrawerTarget) return;
    const activeRowKey = activeDrawerTarget.rowKey;
    if (!MANUAL_ENTRY_RUBRIQUES.includes(activeRowKey)) return;

    const isFundsContractMode =
      activeRowKey === 'Mouvements de fonds' &&
      entryMode === 'contracts' &&
      !editingOpId;

    if (isFundsContractMode && selectedFundsContracts.length === 0) {
      setFormFeedback({
        type: 'error',
        message:
          'Sélectionnez au moins un contrat comptant non encore soldé, ou passez en saisie manuelle.',
      });
      return;
    }

    const debit = parseFloat((debitInput || '0').replace(/\s+/g, ''));
    const credit = parseFloat((creditInput || '0').replace(/\s+/g, ''));

    if (Number.isNaN(debit) || Number.isNaN(credit) || debit < 0 || credit < 0) {
      setFormFeedback({
        type: 'error',
        message: 'Erreur : aucun montant négatif ne peut être enregistré.',
      });
      return;
    }

    if (debit === 0 && credit === 0) {
      setFormFeedback({
        type: 'error',
        message: 'Veuillez saisir un montant au débit ou au crédit.',
      });
      return;
    }

    const alwaysAllowsBoth =
      activeRowKey === 'Émissions comptant' ||
      activeRowKey === 'Mouvements de fonds';

    if (
      debit > 0 &&
      credit > 0 &&
      !allowBoth &&
      !alwaysAllowsBoth &&
      !isFundsContractMode
    ) {
      setFormFeedback({
        type: 'error',
        message:
          'Cochez la case d’autorisation pour imputer simultanément débit et crédit.',
      });
      return;
    }

    const cleanLabel = label.trim() || activeRowKey;
    const parsedDate = parseFrDateStrict(opDate);
    if (!parsedDate) {
      setFormFeedback({
        type: 'error',
        message:
          'Format de date invalide : veuillez saisir la date réelle au format JJ/MM/AAAA.',
      });
      return;
    }

    const cleanPiece = pieceNumber.trim();
    if (cleanPiece) {
      const duplicatePieceOp = currentAccountOperations.find(
        (op) =>
          op.id !== editingOpId &&
          op.accountId === account.id &&
          op.rubrique === activeRowKey &&
          (op.pieceNumber ?? '').trim().toLowerCase() === cleanPiece.toLowerCase()
      );
      if (duplicatePieceOp) {
        setFormFeedback({
          type: 'error',
          message: `Le numéro de pièce « ${cleanPiece} » existe déjà dans « ${activeRowKey} ».`,
        });
        return;
      }
    }

    if (editingOpId) {
      updateAccountOperation(editingOpId, {
        pieceNumber: cleanPiece,
        date: opDate.trim(),
        displayDateText: displayDateText.trim() || undefined,
        label: cleanLabel,
        debitFcfa: debit,
        creditFcfa: credit,
        observations: observations.trim(),
        contractRef: contractRef.trim() || undefined,
        clientRef: clientRef.trim() || undefined,
        claimRef: claimRef.trim() || undefined,
      });
      resetDrawerForm(activeRowKey, activeDrawerTarget.monthNumber);
      setFormFeedback({
        type: 'success',
        message: `Écriture mise à jour dans « ${activeRowKey} ».`,
      });
      showToast(`Écriture modifiée pour ${account.company}.`);
      return;
    }

    const refs = isFundsContractMode
      ? selectedFundsContracts.map((item) => item.contract.reference)
      : contractRef.trim()
        ? [contractRef.trim()]
        : undefined;

    const allocations = isFundsContractMode
      ? allocateFundsAcrossContracts(
          selectedFundsContracts,
          debit,
          credit,
          partialPaymentOverride
        )
      : undefined;

    addAccountOperation({
      accountId: account.id,
      rubrique: activeRowKey,
      pieceNumber: cleanPiece,
      date: opDate.trim(),
      displayDateText: displayDateText.trim() || undefined,
      label: cleanLabel,
      debitFcfa: debit,
      creditFcfa: credit,
      observations: isFundsContractMode
        ? [
            observations.trim(),
            partialPaymentOverride ? 'Règlement partiel / ajusté' : '',
            `Contrats : ${selectedFundsContracts
              .map((i) => i.contract.reference)
              .join(', ')}`,
          ]
            .filter(Boolean)
            .join(' · ')
        : observations.trim(),
      contractRef: refs?.[0],
      contractRefs: refs,
      settledContractIds: isFundsContractMode
        ? selectedFundsContracts.map((i) => i.contract.id)
        : undefined,
      settledAllocations: allocations,
      sourceMode: isFundsContractMode ? 'contract-selection' : 'manual',
      clientRef: clientRef.trim() || undefined,
      claimRef: claimRef.trim() || undefined,
      attachmentName: attachmentName.trim() || undefined,
    });

    resetDrawerForm(activeRowKey, activeDrawerTarget.monthNumber);
    setFormFeedback({
      type: 'success',
      message: `Opération enregistrée dans « ${activeRowKey} » pour ${account.company}.`,
    });
    showToast(`Mouvement enregistré dans ${account.company}.`);
  };

  const openRectifyModal = (op: CurrentAccountOperation) => {
    setRectifyTarget(op);
    setRectPiece(op.pieceNumber ? `RECT-${op.pieceNumber}` : `RECT-${Date.now()}`);
    setRectDate(formatToday());
    setRectLabel(`Rectification · ${op.label}`);
    setRectDebit('');
    setRectCredit('');
    setRectObs(`Régularisation de l'écriture ${op.pieceNumber || op.label}`);
    setRectAllowBoth(true);
    setRectError(null);
  };

  const handleConfirmRectify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rectifyTarget) return;
    const d = parseFloat(rectDebit || '0');
    const c = parseFloat(rectCredit || '0');
    if (Number.isNaN(d) || Number.isNaN(c) || d < 0 || c < 0) {
      setRectError('Aucun montant négatif n’est autorisé.');
      return;
    }
    if (d === 0 && c === 0) {
      setRectError(
        'Saisissez un montant au débit ou au crédit pour la rectification.'
      );
      return;
    }
    if (d > 0 && c > 0 && !rectAllowBoth) {
      setRectError(
        'Cochez l’autorisation pour imputer simultanément débit et crédit.'
      );
      return;
    }
    if (!rectPiece.trim() || !rectLabel.trim() || !rectObs.trim()) {
      setRectError('Le numéro de pièce, le libellé et le motif sont obligatoires.');
      return;
    }
    if (!parseFrDateStrict(rectDate)) {
      setRectError('Format de date invalide : veuillez saisir JJ/MM/AAAA.');
      return;
    }
    const normalizedRectPiece = rectPiece.trim().toLowerCase();
    const duplicateRect = currentAccountOperations.find(
      (op) =>
        op.accountId === rectifyTarget.accountId &&
        op.rubrique === rectifyTarget.rubrique &&
        (op.pieceNumber ?? '').trim().toLowerCase() === normalizedRectPiece
    );
    if (duplicateRect) {
      setRectError(
        `Le numéro de pièce rectificative « ${rectPiece.trim()} » existe déjà dans cette rubrique.`
      );
      return;
    }

    rectifyAccountOperation(rectifyTarget.id, {
      pieceNumber: rectPiece,
      date: rectDate.trim(),
      label: rectLabel,
      debitFcfa: d,
      creditFcfa: c,
      observations: rectObs,
    });
    setRectifyTarget(null);
    showToast(`Écriture rectificative enregistrée.`);
  };

  const warningTotalCount =
    consolidatedStatement.cashContractsIncompleteCount +
    consolidatedStatement.termContractsIncompleteCount +
    consolidatedStatement.unqualifiedContracts.length;

  const renderStatementCard = (params: {
    statementKey: string;
    monthNumber: number | null;
    monthBadge: string;
    headerPeriodText: string;
    statement: AccountStatementModel;
  }) => {
    const { statementKey, monthNumber, monthBadge, headerPeriodText, statement } = params;

    return (
      <section
        key={statementKey}
        aria-label={`Relevé ${monthBadge}`}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        {/* Top Excel Header Banner (matching reference screenshot) */}
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface">
                COMPAGNIE : <strong>{(account.company ?? '').toUpperCase()}</strong>
              </span>
              <span className="font-mono text-mono-md text-light-on-surface-variant">
                ({account.accountNumber})
              </span>
              <CurrentAccountStatusBadge status={account.status} />
            </div>
            <span className="font-headline text-title-sm text-light-primary tracking-wide">
              {monthBadge}
            </span>
          </div>

          <div className="text-center border-t border-light-outline-variant pt-3">
            <h2 className="font-headline text-title-lg text-light-on-surface tracking-wide">
              COMPTE COURANT ASSURANCE {(account.company ?? '').toUpperCase()}
            </h2>
            <p className="font-label text-label-lg text-light-primary mt-0.5 tabular-nums">
              {headerPeriodText}
            </p>
          </div>
        </div>

        {/* 10-Row Grid */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface"
                >
                  LIBELLÉ
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface"
                >
                  N° PIÈCE
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 font-label text-label-md text-light-on-surface"
                >
                  DATE
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface"
                >
                  DÉBIT (FCFA)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface"
                >
                  CRÉDIT (FCFA)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant no-print"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {statement.rows.map((row) => {
                const isRow10 = row.index === 10;
                const isHighlighted = row.index === 3 || row.index === 8;
                const isSelected =
                  activeDrawerTarget?.rowKey === row.rowKey &&
                  activeDrawerTarget?.monthNumber === monthNumber;
                const isEditingInline =
                  inlineDraft?.statementKey === statementKey &&
                  inlineDraft?.rowKey === row.rowKey;

                const canInlineEdit =
                  !isRow10 &&
                  row.rowKey !== 'Émissions à terme' &&
                  row.contracts.length === 0 &&
                  row.incompleteContracts.length === 0 &&
                  row.operations.length <= 1;

                if (isEditingInline && inlineDraft) {
                  return (
                    <tr key={row.rowKey} className="bg-light-primary-container/25">
                      <td className="px-gutter-md lg:px-gutter-lg py-2.5">
                        <div className="font-title text-title-sm text-light-primary font-semibold">
                          {row.index}. {row.officialLabel}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          Saisie directe · Date réelle : {inlineDraft.realDate}
                        </div>
                      </td>
                      <td className="px-gutter-md py-2">
                        <input
                          type="text"
                          value={inlineDraft.pieceNumber}
                          onChange={(e) =>
                            setInlineDraft((d) =>
                              d ? { ...d, pieceNumber: e.target.value } : d
                            )
                          }
                          placeholder="N° pièce (optionnel)"
                          aria-label={`N° pièce ${row.officialLabel}`}
                          className="w-full min-w-[140px] px-2.5 py-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md"
                        />
                      </td>
                      <td className="px-gutter-md py-2">
                        <div className="flex flex-col gap-1">
                          <input
                            type="text"
                            value={inlineDraft.displayDateText}
                            onChange={(e) =>
                              setInlineDraft((d) =>
                                d ? { ...d, displayDateText: e.target.value } : d
                              )
                            }
                            placeholder="Ex. Du 01/01/2026 Au 31/01/2026"
                            aria-label={`Date affichée ${row.officialLabel}`}
                            className="w-full min-w-[170px] px-2.5 py-1 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
                          />
                          <input
                            type="text"
                            value={inlineDraft.realDate}
                            onChange={(e) =>
                              setInlineDraft((d) =>
                                d ? { ...d, realDate: e.target.value } : d
                              )
                            }
                            placeholder="Date réelle JJ/MM/AAAA"
                            aria-label={`Date réelle ${row.officialLabel}`}
                            className="w-full min-w-[120px] px-2.5 py-1 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
                          />
                        </div>
                      </td>
                      <td className="px-gutter-md py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={inlineDraft.debit}
                          onChange={(e) =>
                            setInlineDraft((d) =>
                              d ? { ...d, debit: e.target.value } : d
                            )
                          }
                          aria-label={`Débit ${row.officialLabel}`}
                          className="w-32 px-2.5 py-1.5 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                        />
                      </td>
                      <td className="px-gutter-md py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={inlineDraft.credit}
                          onChange={(e) =>
                            setInlineDraft((d) =>
                              d ? { ...d, credit: e.target.value } : d
                            )
                          }
                          aria-label={`Crédit ${row.officialLabel}`}
                          className="w-32 px-2.5 py-1.5 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                        />
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-2 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleSaveInlineDraft}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-brand-navy/90"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              check
                            </span>
                            <span>Valider</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineDraft(null)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                            aria-label="Annuler la modification"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              close
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={row.rowKey}
                    onClick={() => openRubricDetail(row, monthNumber)}
                    className={`transition-colors ${
                      isRow10
                        ? 'bg-light-surface border-t-2 border-light-primary/30'
                        : isSelected
                          ? 'bg-light-primary-container/35 cursor-pointer'
                          : 'hover:bg-light-surface-container-low cursor-pointer'
                    }`}
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3">
                      <div className="flex flex-col">
                        <span
                          className={`font-title text-title-sm ${
                            isRow10
                              ? 'text-light-primary font-semibold'
                              : isHighlighted
                                ? 'text-light-on-surface font-semibold'
                                : 'text-light-on-surface'
                          }`}
                        >
                          {row.index}. {row.officialLabel}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {row.index === 3
                            ? row.contracts.length > 0 || row.incompleteContracts.length > 0
                              ? `${row.contracts.length} contrat(s) comptant${
                                  row.operations.length > 0
                                    ? ` · ${row.operations.length} saisie(s) manuelle(s)`
                                    : ''
                                }${
                                  row.incompleteContracts.length > 0
                                    ? ` · ${row.incompleteContracts.length} incomplet(s) exclu(s)`
                                    : ''
                                }`
                              : row.operations.length > 0
                                ? `${row.operations.length} saisie(s) manuelle(s) · Débit : Commission / Crédit : Prime TTC`
                                : 'Contrats comptant ou saisie manuelle libre'
                            : row.index === 4
                              ? `${row.contracts.length} contrat(s) À terme rattaché(s) · Sans imputation D/C${
                                  row.incompleteContracts.length > 0
                                    ? ` · ${row.incompleteContracts.length} à compléter`
                                    : ''
                                }`
                              : row.index === 8
                                ? `${row.operations.length} mouvement(s) enregistré(s) · Saisie manuelle ou sélection de contrats`
                                : row.index === 10
                                  ? row.subtitle
                                  : `${row.operations.length} écriture(s) · ${row.subtitle}`}
                        </span>
                      </div>
                    </td>

                    <td
                      className={`px-gutter-md py-3 font-mono text-mono-md whitespace-nowrap ${
                        isHighlighted
                          ? 'text-light-on-surface font-semibold'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {row.pieceNumberDisplay || '—'}
                    </td>

                    <td
                      className={`px-gutter-md py-3 font-body text-body-md tabular-nums whitespace-nowrap ${
                        isHighlighted
                          ? 'text-light-on-surface font-semibold'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {row.dateDisplay || '—'}
                    </td>

                    <td
                      className={`px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${
                        isRow10 && (row.debitFcfa ?? 0) > 0
                          ? 'text-light-primary font-semibold'
                          : isHighlighted && (row.debitFcfa ?? 0) > 0
                            ? 'text-light-secondary font-semibold'
                            : 'text-light-on-surface'
                      }`}
                    >
                      {formatFcfa(row.debitFcfa ?? 0)}
                    </td>

                    <td
                      className={`px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${
                        isRow10 && (row.creditFcfa ?? 0) > 0
                          ? 'text-warning font-semibold'
                          : isHighlighted && (row.creditFcfa ?? 0) > 0
                            ? 'text-light-secondary font-semibold'
                            : 'text-light-on-surface'
                      }`}
                    >
                      {formatFcfa(row.creditFcfa ?? 0)}
                    </td>

                    <td className="px-gutter-md lg:px-gutter-lg py-3 text-right whitespace-nowrap no-print">
                      {!isRow10 ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canInlineEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startInlineEdit(statementKey, monthNumber, row, statement);
                              }}
                              title="Saisie rapide en ligne"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                edit
                              </span>
                              <span>Saisir</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRubricDetail(row, monthNumber);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-sm"
                          >
                            <span>Ouvrir</span>
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              chevron_right
                            </span>
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`font-label text-label-sm ${
                            statement.balanceDirection === 'D'
                              ? 'text-light-primary'
                              : statement.balanceDirection === 'C'
                                ? 'text-warning'
                                : 'text-success'
                          }`}
                        >
                          {statement.closingBalanceStatus}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Top Return, Switcher & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm no-print">
        <button
          type="button"
          onClick={() => navigate('current-accounts')}
          className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-label-lg whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Retour aux comptes courants</span>
        </button>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="flex items-center gap-2">
            <label
              htmlFor="switch-account"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Compagnie :
            </label>
            <select
              id="switch-account"
              value={account.id}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                setActiveDrawerTarget(null);
                setInlineDraft(null);
              }}
              className="px-3 py-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              {currentAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.company} ({acc.accountNumber})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>Exporter PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-md hover:bg-brand-navy/90 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              table_view
            </span>
            <span>Exporter Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Period Filter & Flexible Layout Bar */}
      <section
        aria-label="Sélection de la période du relevé"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm no-print"
      >
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface">
            Période :
          </span>

          <select
            aria-label="Mode de période"
            value={periodScope.mode}
            onChange={(e) =>
              handlePeriodModeChange(e.target.value as StatementPeriodMode)
            }
            className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
          >
            <option value="month">Mensuel</option>
            <option value="quarter">Trimestriel</option>
            <option value="year">Annuel (Exercice)</option>
            <option value="custom">Période personnalisée</option>
            <option value="all">Toutes périodes</option>
          </select>

          {periodScope.mode === 'month' && (
            <select
              aria-label="Mois"
              value={periodScope.month}
              onChange={(e) => {
                setPeriodScope((prev) => ({ ...prev, month: Number(e.target.value) }));
                setInlineDraft(null);
              }}
              className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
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
              onChange={(e) => {
                setPeriodScope((prev) => ({
                  ...prev,
                  quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                }));
                setInlineDraft(null);
              }}
              className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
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
              aria-label="Année"
              value={periodScope.year}
              onChange={(e) => {
                setPeriodScope((prev) => ({ ...prev, year: Number(e.target.value) }));
                setInlineDraft(null);
              }}
              className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface tabular-nums"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          {periodScope.mode === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Date début"
                value={periodScope.customStart}
                onChange={(e) =>
                  setPeriodScope((prev) => ({ ...prev, customStart: e.target.value }))
                }
                placeholder="Du JJ/MM/AAAA"
                className="w-32 px-2.5 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
              />
              <input
                type="text"
                aria-label="Date fin"
                value={periodScope.customEnd}
                onChange={(e) =>
                  setPeriodScope((prev) => ({ ...prev, customEnd: e.target.value }))
                }
                placeholder="Au JJ/MM/AAAA"
                className="w-32 px-2.5 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm tabular-nums"
              />
            </div>
          )}

          {(periodScope.mode === 'quarter' || periodScope.mode === 'year') && (
            <div className="inline-flex rounded border border-light-outline-variant bg-light-surface p-0.5">
              <button
                type="button"
                onClick={() => {
                  setMultiMonthLayout('stacked');
                  setInlineDraft(null);
                }}
                className={`px-2.5 py-1 rounded font-label text-label-sm whitespace-nowrap ${
                  multiMonthLayout === 'stacked'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Mois empilés
              </button>
              <button
                type="button"
                onClick={() => {
                  setMultiMonthLayout('consolidated');
                  setInlineDraft(null);
                }}
                className={`px-2.5 py-1 rounded font-label text-label-sm whitespace-nowrap ${
                  multiMonthLayout === 'consolidated'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Vue consolidée
              </button>
            </div>
          )}
        </div>

        <span className="font-body text-body-sm text-light-on-surface-variant">
          Utilisez « Saisir » en ligne ou cliquez sur une rubrique pour éditer librement.
        </span>
      </section>

      {!consolidatedStatement.period.valid && (
        <div
          role="alert"
          className="rounded-md p-gutter-md border bg-light-error-container border-light-error/30 text-light-on-error-container font-body text-body-md"
        >
          {consolidatedStatement.period.error}
        </div>
      )}

      {/* Incomplete / Unqualified Contracts Alert */}
      {warningTotalCount > 0 && (
        <section
          aria-label="Contrats à compléter ou qualifier"
          className="rounded-md p-gutter-md border border-warning/30 bg-warning-container/40 flex flex-col gap-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-on-warning-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                warning
              </span>
              <span className="font-label text-label-lg">
                {warningTotalCount} contrat(s) historique(s) ou incomplet(s) sur cette période ne sont pas imputés aux calculs
              </span>
            </div>
            <span className="font-body text-body-sm text-on-warning-container">
              Aucun montant fictif n&apos;est généré pour les données manquantes.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ...(consolidatedStatement.rows[2]?.incompleteContracts ?? []),
              ...(consolidatedStatement.rows[3]?.incompleteContracts ?? []),
              ...consolidatedStatement.unqualifiedContracts,
            ].map((item) => (
              <button
                key={item.contract.id}
                type="button"
                onClick={() =>
                  navigate('contracts', { contractId: item.contract.id })
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-lowest border border-warning/40 text-light-on-surface hover:border-light-primary font-body text-body-sm"
              >
                <span className="font-mono text-mono-md text-light-primary">
                  {item.contract.reference}
                </span>
                <span>({item.clientName})</span>
                <span className="text-warning">· Compléter</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Stacked Monthly Statements (Model Reference) or Single Consolidated Statement */}
      {isStackedActive ? (
        <div className="flex flex-col gap-gutter-lg">
          {stackedStatements.map((item) =>
            renderStatementCard({
              statementKey: `month-${periodScope.year}-${item.month}`,
              monthNumber: item.month,
              monthBadge: item.monthLabel,
              headerPeriodText: item.headerPeriodText,
              statement: item.statement,
            })
          )}
        </div>
      ) : (
        renderStatementCard({
          statementKey: 'consolidated',
          monthNumber: periodScope.mode === 'month' ? periodScope.month : null,
          monthBadge: consolidatedStatement.period.badgeLabel,
          headerPeriodText: consolidatedStatement.period.headerPeriodText,
          statement: consolidatedStatement,
        })
      )}

      {/* Slide-Over Rubric Detail Drawer */}
      {activeRow && drawerStatement && activeDrawerTarget && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-light-on-surface/35 no-print"
          onClick={() => setActiveDrawerTarget(null)}
        >
          <aside
            aria-label={`Détail de la rubrique ${activeRow.officialLabel}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl h-full bg-light-surface-container-lowest border-l border-light-outline-variant overflow-y-auto flex flex-col"
          >
            {/* Drawer Header */}
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface flex items-start justify-between gap-gutter-md sticky top-0 z-10">
              <div>
                <p className="font-label text-label-sm text-light-primary">
                  {account.company} · {drawerStatement.period.badgeLabel}
                </p>
                <h2 className="font-headline text-title-lg text-light-on-surface mt-0.5">
                  {activeRow.index}. {activeRow.officialLabel}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  {activeRow.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawerTarget(null)}
                aria-label="Fermer le détail"
                className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Drawer Body */}
            <div className="p-gutter-lg flex flex-col gap-gutter-lg">
              {/* CASE 1: ÉMISSIONS COMPTANT (Contract-fed + Manual Entry) */}
              {activeRow.rowKey === 'Émissions comptant' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                    <div className="p-3 rounded border border-light-outline-variant bg-light-surface">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Prime nette (contrats)
                      </span>
                      <p className="font-mono text-mono-md text-light-on-surface font-semibold tabular-nums mt-1">
                        {formatFcfa(activeRow.totals?.netPremiumFcfa ?? 0)}
                      </p>
                    </div>
                    <div className="p-3 rounded border border-light-outline-variant bg-light-surface">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Accessoires (contrats)
                      </span>
                      <p className="font-mono text-mono-md text-light-on-surface font-semibold tabular-nums mt-1">
                        {formatFcfa(activeRow.totals?.accessoriesFcfa ?? 0)}
                      </p>
                    </div>
                    <div className="p-3 rounded border border-light-outline-variant bg-light-surface">
                      <span className="font-label text-label-sm text-light-primary">
                        Total Débit (Commission)
                      </span>
                      <p className="font-mono text-mono-md text-light-primary font-semibold tabular-nums mt-1">
                        {formatFcfa(activeRow.debitFcfa ?? 0)}
                      </p>
                    </div>
                    <div className="p-3 rounded border border-light-outline-variant bg-light-surface">
                      <span className="font-label text-label-sm text-light-secondary">
                        Total Crédit (Prime TTC)
                      </span>
                      <p className="font-mono text-mono-md text-light-secondary font-semibold tabular-nums mt-1">
                        {formatFcfa(activeRow.creditFcfa ?? 0)}
                      </p>
                    </div>
                  </div>

                  {/* Linked Comptant Contracts */}
                  {activeRow.contracts.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-title-md text-light-on-surface">
                          Contrats Comptant inclus ({activeRow.contracts.length})
                        </h3>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Filtrés sur la date d&apos;effet
                        </span>
                      </div>

                      <div className="border border-light-outline-variant rounded overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left border-collapse">
                          <thead>
                            <tr className="bg-light-surface border-b border-light-outline-variant">
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                Assuré
                              </th>
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                N° police
                              </th>
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                Date d&apos;effet
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Prime nette
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Accessoires
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-primary">
                                Commission
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-secondary">
                                Prime TTC
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Contrat
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-light-outline-variant">
                            {activeRow.contracts.map((item) => (
                              <tr key={item.contract.id} className="hover:bg-light-surface-container-low">
                                <td className="px-3 py-2.5 font-body text-body-sm text-light-on-surface">
                                  <div>{item.clientName}</div>
                                  {item.settledByOperationPiece && (
                                    <span className="font-label text-label-sm text-success">
                                      Réglé ({item.settledByOperationPiece})
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-mono-md text-light-on-surface whitespace-nowrap">
                                  {item.contract.reference}
                                </td>
                                <td className="px-3 py-2.5 font-body text-body-sm tabular-nums whitespace-nowrap">
                                  {item.contract.startDate}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                                  {formatFcfa(item.netPremiumFcfa ?? 0).replace(' FCFA', '')}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                                  {formatFcfa(item.accessoriesFcfa ?? 0).replace(' FCFA', '')}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                                  {formatFcfa(item.commissionFcfa ?? 0).replace(' FCFA', '')}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md text-light-secondary tabular-nums whitespace-nowrap">
                                  {formatFcfa(item.ttcPremiumFcfa ?? 0).replace(' FCFA', '')}
                                </td>
                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate('contracts', { contractId: item.contract.id })
                                    }
                                    className="px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-sm"
                                  >
                                    Voir le contrat
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {activeRow.incompleteContracts.length > 0 && (
                    <div className="p-gutter-md rounded border border-warning/30 bg-warning-container/30 flex flex-col gap-2">
                      <h4 className="font-label text-label-md text-on-warning-container">
                        Contrats Comptant incomplets exclus des totaux ({activeRow.incompleteContracts.length})
                      </h4>
                      <div className="flex flex-col gap-1.5">
                        {activeRow.incompleteContracts.map((item) => (
                          <div
                            key={item.contract.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-body-sm"
                          >
                            <span className="font-body text-light-on-surface">
                              <strong className="font-mono">{item.contract.reference}</strong> ·{' '}
                              {item.clientName} ({item.contract.startDate}) — {item.missingReason}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                navigate('contracts', { contractId: item.contract.id })
                              }
                              className="font-label text-label-sm text-light-primary hover:underline"
                            >
                              Compléter le contrat
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeRow.legacyManualOperations.length > 0 && (
                    <details className="border border-light-outline-variant rounded bg-light-surface">
                      <summary className="px-3 py-2.5 cursor-pointer font-label text-label-md text-light-on-surface-variant">
                        Écritures historiques de démonstration ({activeRow.legacyManualOperations.length}) — isolées
                      </summary>
                      <div className="p-3 border-t border-light-outline-variant flex flex-col gap-2">
                        {activeRow.legacyManualOperations.map((op) => (
                          <div
                            key={op.id}
                            className="p-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-wrap items-center justify-between gap-2 text-body-sm"
                          >
                            <div>
                              <span className="font-mono text-light-primary">{op.pieceNumber}</span>{' '}
                              · <span className="tabular-nums">{op.date}</span> · {op.label}
                              <p className="text-light-on-surface-variant">{op.observations}</p>
                            </div>
                            <div className="font-mono tabular-nums text-right">
                              <div>Débit : {formatFcfa(op.debitFcfa)}</div>
                              <div>Crédit : {formatFcfa(op.creditFcfa)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </>
              )}

              {/* CASE 2: ÉMISSIONS À TERME (Contracts attached without Debit/Credit imputation) */}
              {activeRow.rowKey === 'Émissions à terme' && (
                <>
                  <div className="p-gutter-md rounded border border-info/30 bg-info-container/40 text-on-info-container font-body text-body-sm">
                    Les contrats avec mode d&apos;émission <strong>À terme</strong> dont la date d&apos;effet correspond à la période sont rattachés ci-dessous. Aucun montant Débit/Crédit n&apos;est imputé.
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      Contrats À terme rattachés ({activeRow.contracts.length})
                    </h3>

                    {activeRow.contracts.length > 0 ? (
                      <div className="border border-light-outline-variant rounded overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left border-collapse">
                          <thead>
                            <tr className="bg-light-surface border-b border-light-outline-variant">
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                Assuré
                              </th>
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                N° police
                              </th>
                              <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                                Date d&apos;effet
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Prime TTC (informative)
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Commission (informative)
                              </th>
                              <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                                Contrat
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-light-outline-variant">
                            {activeRow.contracts.map((item) => (
                              <tr key={item.contract.id} className="hover:bg-light-surface-container-low">
                                <td className="px-3 py-2.5 font-body text-body-sm text-light-on-surface">
                                  {item.clientName}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-mono-md text-light-on-surface whitespace-nowrap">
                                  {item.contract.reference}
                                </td>
                                <td className="px-3 py-2.5 font-body text-body-sm tabular-nums whitespace-nowrap">
                                  {item.contract.startDate}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                                  {item.ttcPremiumFcfa != null
                                    ? formatFcfa(item.ttcPremiumFcfa)
                                    : 'À compléter'}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                                  {item.commissionFcfa != null
                                    ? formatFcfa(item.commissionFcfa)
                                    : 'À compléter'}
                                </td>
                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate('contracts', { contractId: item.contract.id })
                                    }
                                    className="px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-sm"
                                  >
                                    Voir le contrat
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-gutter-md rounded border border-light-outline-variant bg-light-surface font-body text-body-sm text-light-on-surface-variant">
                        Aucun contrat À terme enregistré sur cette période pour {account.company}.
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* MANUAL ENTRY & OPERATIONS LIST FOR RUBRICS 1, 2, 3 (Émissions comptant), 5, 6, 7, 8 (Mouvements de fonds), 9 */}
              {activeRow.rowKey !== 'Émissions à terme' &&
                activeRow.rowKey !== 'SOLDE_DU_COMPAGNIE' && (
                  <>
                    {/* Recorded Operations List */}
                    <div className="flex flex-col gap-2">
                      <h3 className="font-headline text-title-md text-light-on-surface">
                        {activeRow.rowKey === 'Émissions comptant'
                          ? `Saisies manuelles Émissions comptant (${activeRow.operations.length})`
                          : `Opérations enregistrées sur la période (${activeRow.operations.length})`}
                      </h3>

                      {activeRow.operations.length > 0 ? (
                        <div className="flex flex-col gap-2">
                          {activeRow.operations.map((op) => (
                            <div
                              key={op.id}
                              className="p-3 rounded border border-light-outline-variant bg-light-surface flex flex-col gap-2"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-mono-md text-light-primary font-semibold">
                                      {op.pieceNumber || 'Sans N° pièce'}
                                    </span>
                                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                      {op.displayDateText || op.date}
                                    </span>
                                    {op.rectifiesOperationId && (
                                      <span className="font-label text-label-sm text-light-secondary">
                                        · Rectificatif
                                      </span>
                                    )}
                                    {op.sourceMode === 'contract-selection' && (
                                      <span className="font-label text-label-sm text-success">
                                        · Contrats sélectionnés
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-body text-body-md text-light-on-surface mt-0.5">
                                    {op.label}
                                  </p>
                                  {op.observations && (
                                    <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                                      {op.observations}
                                    </p>
                                  )}
                                  {Array.isArray(op.settledContractIds) &&
                                    op.settledContractIds.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                                        {op.settledContractIds.map((cid) => {
                                          const cObj = contracts.find((c) => c.id === cid);
                                          if (!cObj) return null;
                                          return (
                                            <button
                                              key={cid}
                                              type="button"
                                              onClick={() =>
                                                navigate('contracts', { contractId: cid })
                                              }
                                              className="px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-label-sm text-light-primary hover:border-light-primary"
                                            >
                                              {cObj.reference}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                </div>

                                <div className="flex flex-col items-end gap-1.5 shrink-0">
                                  <div className="font-mono text-mono-md tabular-nums text-right">
                                    <div>Débit : {formatFcfa(op.debitFcfa)}</div>
                                    <div>Crédit : {formatFcfa(op.creditFcfa)}</div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => startEditingOpInDrawer(op)}
                                      className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-sm"
                                    >
                                      Modifier
                                    </button>
                                    {!op.isOpeningBalance && (
                                      <button
                                        type="button"
                                        onClick={() => openRectifyModal(op)}
                                        className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-label-sm"
                                      >
                                        Rectifier
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteAccountOperation(op.id);
                                        if (editingOpId === op.id) {
                                          resetDrawerForm(
                                            activeRow.rowKey as CimaRubrique,
                                            activeDrawerTarget.monthNumber
                                          );
                                        }
                                        showToast('Écriture supprimée.');
                                      }}
                                      className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/40 font-label text-label-sm"
                                    >
                                      Supprimer
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-gutter-md rounded border border-light-outline-variant bg-light-surface font-body text-body-sm text-light-on-surface-variant">
                          {activeRow.rowKey === 'Émissions comptant'
                            ? 'Aucune saisie manuelle enregistrée sur cette période. Utilisez le formulaire ci-dessous pour ajouter une écriture Émissions comptant.'
                            : 'Aucun mouvement enregistré dans cette rubrique sur la période sélectionnée.'}
                        </div>
                      )}
                    </div>

                    {/* Targeted Entry / Edit Form */}
                    <form
                      onSubmit={handleSubmitDrawerOperation}
                      className="border border-light-outline-variant rounded-md p-gutter-md bg-light-surface flex flex-col gap-gutter-md"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-headline text-title-md text-light-on-surface">
                          {editingOpId
                            ? `Modifier l'écriture · ${activeRow.officialLabel}`
                            : activeRow.rowKey === 'Mouvements de fonds'
                              ? 'Enregistrer un mouvement des fonds'
                              : activeRow.rowKey === 'Émissions comptant'
                                ? 'Saisie manuelle · Émissions comptant'
                                : `Ajouter une écriture · ${activeRow.officialLabel}`}
                        </h3>

                        {activeRow.rowKey === 'Mouvements de fonds' && !editingOpId && (
                          <div className="inline-flex rounded border border-light-outline-variant bg-light-surface-container-lowest p-0.5">
                            <button
                              type="button"
                              onClick={() => setEntryMode('manual')}
                              className={`px-2.5 py-1 rounded font-label text-label-sm ${
                                entryMode === 'manual'
                                  ? 'bg-light-primary text-light-on-primary'
                                  : 'text-light-on-surface-variant'
                              }`}
                            >
                              Saisie manuelle
                            </button>
                            <button
                              type="button"
                              onClick={() => setEntryMode('contracts')}
                              className={`px-2.5 py-1 rounded font-label text-label-sm ${
                                entryMode === 'contracts'
                                  ? 'bg-light-primary text-light-on-primary'
                                  : 'text-light-on-surface-variant'
                              }`}
                            >
                              Sélection de contrats
                            </button>
                          </div>
                        )}
                      </div>

                      {formFeedback && (
                        <div
                          role="alert"
                          className={`p-3 rounded border font-body text-body-sm ${
                            formFeedback.type === 'error'
                              ? 'bg-light-error-container border-light-error/30 text-light-on-error-container'
                              : 'bg-success-container border-success/30 text-on-success-container'
                          }`}
                        >
                          {formFeedback.message}
                        </div>
                      )}

                      {activeRow.rowKey === 'Mouvements de fonds' &&
                        entryMode === 'manual' &&
                        !editingOpId && (
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest">
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              Saisissez librement Débit / Crédit (ex. Débit = Prime TTC, Crédit = Commission).
                            </span>
                            {(drawerStatement.emissionsCashDebitFcfa > 0 ||
                              drawerStatement.emissionsCashCreditFcfa > 0) && (
                              <button
                                type="button"
                                onClick={handleCopyEmissionsToFunds}
                                className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low font-label text-label-sm whitespace-nowrap"
                              >
                                Reprendre Émissions comptant (D ↔ C)
                              </button>
                            )}
                          </div>
                        )}

                      {activeRow.rowKey === 'Mouvements de fonds' &&
                        entryMode === 'contracts' &&
                        !editingOpId && (
                          <div className="flex flex-col gap-2">
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              Cochez les contrats Comptant réglés : Débit = Prime TTC, Crédit = Commission.
                            </p>

                            {cashContractsForFunds.length > 0 ? (
                              <div className="max-h-56 overflow-y-auto border border-light-outline-variant rounded bg-light-surface-container-lowest divide-y divide-light-outline-variant">
                                {cashContractsForFunds.map((item) => {
                                  const alreadySettled = item.isFullySettled;
                                  const checked = selectedContractIds.includes(
                                    item.contract.id
                                  );
                                  return (
                                    <label
                                      key={item.contract.id}
                                      className={`px-3 py-2 flex items-center justify-between gap-2 text-body-sm ${
                                        alreadySettled
                                          ? 'opacity-60 bg-light-surface cursor-not-allowed'
                                          : 'hover:bg-light-surface-container-low cursor-pointer'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <input
                                          type="checkbox"
                                          disabled={alreadySettled}
                                          checked={checked}
                                          onChange={() =>
                                            toggleContractSelection(item.contract.id)
                                          }
                                          className="rounded border-light-outline-variant text-light-primary"
                                        />
                                        <div>
                                          <div className="font-mono text-mono-md text-light-on-surface">
                                            {item.contract.reference}
                                          </div>
                                          <div className="text-light-on-surface-variant">
                                            {item.clientName} · Effet {item.contract.startDate}
                                            {alreadySettled
                                              ? ` · Soldé (${item.settledPieces.join(', ')})`
                                              : item.isPartiallySettled
                                                ? ` · Acompte partiel (${item.settledPieces.join(', ')})`
                                                : ''}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="text-right font-mono tabular-nums whitespace-nowrap">
                                        <div className="text-light-on-surface">
                                          D : {formatFcfa(alreadySettled ? (item.ttcPremiumFcfa ?? 0) : item.remainingDebitFcfa)}
                                        </div>
                                        <div className="text-light-secondary">
                                          C : {formatFcfa(alreadySettled ? (item.commissionFcfa ?? 0) : item.remainingCreditFcfa)}
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="p-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface-variant">
                                Aucun contrat Comptant disponible pour {account.company}. Utilisez la « Saisie manuelle ».
                              </div>
                            )}

                            <label className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant">
                              <input
                                type="checkbox"
                                checked={partialPaymentOverride}
                                onChange={(e) =>
                                  setPartialPaymentOverride(e.target.checked)
                                }
                                className="rounded border-light-outline-variant text-light-primary"
                              />
                              <span>
                                Ajuster manuellement les montants (en cas d&apos;acompte partiel)
                              </span>
                            </label>
                          </div>
                        )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            N° pièce (optionnel)
                          </span>
                          <input
                            type="text"
                            value={pieceNumber}
                            onChange={(e) => setPieceNumber(e.target.value)}
                            placeholder={
                              activeRow.rowKey === 'Émissions comptant'
                                ? 'Ex. Exercice Janvier 2026'
                                : 'Ex. VIR-2026-041'
                            }
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            Date réelle (JJ/MM/AAAA) *
                          </span>
                          <input
                            type="text"
                            required
                            value={opDate}
                            onChange={(e) => setOpDate(e.target.value)}
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            Libellé *
                          </span>
                          <input
                            type="text"
                            required
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            placeholder="Objet de l'écriture..."
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            Date / Période affichée (optionnel)
                          </span>
                          <input
                            type="text"
                            value={displayDateText}
                            onChange={(e) => setDisplayDateText(e.target.value)}
                            placeholder="Ex. Du 01/01/2026 Au 31/01/2026"
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            {activeRow.rowKey === 'Émissions comptant'
                              ? 'Débit — Commission (FCFA)'
                              : activeRow.rowKey === 'Mouvements de fonds'
                                ? 'Débit — Prime TTC (FCFA)'
                                : 'Débit (FCFA)'}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={debitInput}
                            readOnly={
                              activeRow.rowKey === 'Mouvements de fonds' &&
                              entryMode === 'contracts' &&
                              !partialPaymentOverride &&
                              !editingOpId
                            }
                            onChange={(e) => setDebitInput(e.target.value)}
                            placeholder="0"
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-light-on-surface">
                            {activeRow.rowKey === 'Émissions comptant'
                              ? 'Crédit — Prime TTC (FCFA)'
                              : activeRow.rowKey === 'Mouvements de fonds'
                                ? 'Crédit — Commission (FCFA)'
                                : 'Crédit (FCFA)'}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={creditInput}
                            readOnly={
                              activeRow.rowKey === 'Mouvements de fonds' &&
                              entryMode === 'contracts' &&
                              !partialPaymentOverride &&
                              !editingOpId
                            }
                            onChange={(e) => setCreditInput(e.target.value)}
                            placeholder="0"
                            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                          />
                        </label>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-light-on-surface">
                          Observations / Justificatif
                        </span>
                        <input
                          type="text"
                          value={observations}
                          onChange={(e) => setObservations(e.target.value)}
                          placeholder="Référence virement, bordereau ou remarque..."
                          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
                        />
                      </label>

                      <div className="flex justify-end gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() =>
                            resetDrawerForm(
                              activeRow.rowKey as CimaRubrique,
                              activeDrawerTarget.monthNumber
                            )
                          }
                          className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md"
                        >
                          {editingOpId ? 'Annuler modification' : 'Réinitialiser'}
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90"
                        >
                          {editingOpId
                            ? 'Enregistrer les modifications'
                            : "Enregistrer l'opération"}
                        </button>
                      </div>
                    </form>
                  </>
                )}
            </div>
          </aside>
        </div>
      )}

      {/* Rectification Modal */}
      {rectifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md no-print">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Rectifier {rectifyTarget.pieceNumber || rectifyTarget.label}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Une écriture rectificative traçable sera ajoutée sans effacer l&apos;historique.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRectifyTarget(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form
              onSubmit={handleConfirmRectify}
              className="p-gutter-lg flex flex-col gap-gutter-md"
            >
              {rectError && (
                <div
                  role="alert"
                  className="p-3 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm"
                >
                  {rectError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">N° pièce rectificative *</span>
                  <input
                    type="text"
                    required
                    value={rectPiece}
                    onChange={(e) => setRectPiece(e.target.value)}
                    className="px-3 py-2 border border-light-outline-variant rounded font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Date *</span>
                  <input
                    type="text"
                    required
                    value={rectDate}
                    onChange={(e) => setRectDate(e.target.value)}
                    className="px-3 py-2 border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Libellé *</span>
                <input
                  type="text"
                  required
                  value={rectLabel}
                  onChange={(e) => setRectLabel(e.target.value)}
                  className="px-3 py-2 border border-light-outline-variant rounded font-body text-body-md"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Débit (FCFA)</span>
                  <input
                    type="number"
                    min="0"
                    value={rectDebit}
                    onChange={(e) => setRectDebit(e.target.value)}
                    className="px-3 py-2 border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Crédit (FCFA)</span>
                  <input
                    type="number"
                    min="0"
                    value={rectCredit}
                    onChange={(e) => setRectCredit(e.target.value)}
                    className="px-3 py-2 border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Motif de régularisation *</span>
                <input
                  type="text"
                  required
                  value={rectObs}
                  onChange={(e) => setRectObs(e.target.value)}
                  className="px-3 py-2 border border-light-outline-variant rounded font-body text-body-md"
                />
              </label>

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setRectifyTarget(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant font-label text-label-md"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
                >
                  Valider la rectification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
