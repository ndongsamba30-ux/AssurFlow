import {
  BalanceSituation,
  CimaRubrique,
  Client,
  Contract,
  CurrentAccount,
  CurrentAccountOperation,
  InsuranceCompanyItem,
  InsurerStatementLine,
  SettledContractAllocation,
} from '../types';
import {
  getResolvedContractCommission,
  isContractFinanciallyComplete,
} from './contractFinancials';
import {
  FRENCH_MONTHS,
  getMonthDateRange,
  getQuarterDateRange,
  getYearDateRange,
  isEffectiveDateInRange,
  parseFrDateStrict,
} from './productionExport';

const COMPANY_ALIAS_GROUPS: Record<string, string> = {
  'axa senegal': 'axa',
  'axa assurances': 'axa',
  axa: 'axa',
  'sunu assurances': 'sunu',
  sunu: 'sunu',
  'nsia assurances': 'nsia',
  nsia: 'nsia',
  'askia assurances': 'askia',
  askia: 'askia',
  'allianz senegal': 'allianz',
  'allianz assurances': 'allianz',
  allianz: 'allianz',
  sonam: 'sonam',
  'sonam assurances': 'sonam',
};

export function normalizeAccountCompanyKey(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return COMPANY_ALIAS_GROUPS[cleaned] ?? cleaned;
}

export const CIMA_RUBRIQUE_META: {
  key: CimaRubrique;
  index: number;
  title: string;
  officialLabel: string;
  subtitle: string;
  shortLabel: string;
  isContractFed: boolean;
}[] = [
  {
    key: 'Solde à nouveau',
    index: 1,
    title: '1. SOLDE À NOUVEAU',
    officialLabel: 'SOLDE À NOUVEAU',
    subtitle: 'Report de la période précédente (saisie manuelle)',
    shortLabel: 'Solde à nouveau',
    isContractFed: false,
  },
  {
    key: 'Ancien retard',
    index: 2,
    title: '2. ANCIEN RETARD',
    officialLabel: 'ANCIEN RETARD',
    subtitle: 'Arriérés antérieurs enregistrés manuellement',
    shortLabel: 'Ancien retard',
    isContractFed: false,
  },
  {
    key: 'Émissions comptant',
    index: 3,
    title: '3. BORDEREAU DES ÉMISSIONS COMPTANT',
    officialLabel: 'BORDEREAU DES ÉMISSIONS COMPTANT',
    subtitle: 'Alimenté par les contrats Comptant (Débit : Commissions · Crédit : Primes TTC)',
    shortLabel: 'Émissions comptant',
    isContractFed: true,
  },
  {
    key: 'Émissions à terme',
    index: 4,
    title: '4. BORDEREAU DES ÉMISSIONS À TERME',
    officialLabel: 'BORDEREAU DES ÉMISSIONS À TERME',
    subtitle: 'Contrats À terme rattachés sur la période (sans imputation Débit/Crédit)',
    shortLabel: 'Émissions à terme',
    isContractFed: true,
  },
  {
    key: 'Quittances en retour',
    index: 5,
    title: '5. QUITTANCE EN RETOUR',
    officialLabel: 'QUITTANCE EN RETOUR',
    subtitle: 'Quittances annulées ou retournées (saisie manuelle)',
    shortLabel: 'Quittances en retour',
    isContractFed: false,
  },
  {
    key: 'Bordereaux des règlements',
    index: 6,
    title: '6. BORDEREAU DES RÈGLEMENTS',
    officialLabel: 'BORDEREAU DES RÈGLEMENTS',
    subtitle: 'Règlements de sinistres et recours (saisie manuelle)',
    shortLabel: 'Bordereaux des règlements',
    isContractFed: false,
  },
  {
    key: 'Opérations diverses',
    index: 7,
    title: '7. OPÉRATIONS DIVERSES',
    officialLabel: 'OPÉRATIONS DIVERSES',
    subtitle: 'Régularisations et frais divers (saisie manuelle)',
    shortLabel: 'Opérations diverses',
    isContractFed: false,
  },
  {
    key: 'Mouvements de fonds',
    index: 8,
    title: '8. MOUVEMENT DES FONDS',
    officialLabel: 'MOUVEMENT DES FONDS',
    subtitle: 'Règlements réels enregistrés (saisie libre ou sélection de contrats)',
    shortLabel: 'Mouvements de fonds',
    isContractFed: false,
  },
  {
    key: 'Nouveaux retards',
    index: 9,
    title: '9. NOUVEAU RETARD (ARRIÉRÉS)',
    officialLabel: 'NOUVEAU RETARD (ARRIÉRÉS)',
    subtitle: 'Arriérés constatés en fin de période (saisie manuelle)',
    shortLabel: 'Nouveaux retards',
    isContractFed: false,
  },
];

export const MANUAL_ENTRY_RUBRIQUES: CimaRubrique[] = [
  'Solde à nouveau',
  'Ancien retard',
  'Émissions comptant',
  'Quittances en retour',
  'Bordereaux des règlements',
  'Opérations diverses',
  'Mouvements de fonds',
  'Nouveaux retards',
];

export type StatementPeriodMode = 'month' | 'quarter' | 'year' | 'custom' | 'all';

export interface StatementPeriodScope {
  mode: StatementPeriodMode;
  month: number;
  quarter: 1 | 2 | 3 | 4;
  year: number;
  customStart: string;
  customEnd: string;
}

export const DEFAULT_STATEMENT_PERIOD_SCOPE: StatementPeriodScope = {
  mode: 'year',
  month: 11,
  quarter: 4,
  year: 2026,
  customStart: '01/01/2026',
  customEnd: '31/12/2026',
};

export interface ResolvedStatementPeriod {
  valid: boolean;
  error?: string;
  mode: StatementPeriodMode;
  start: string;
  end: string;
  badgeLabel: string;
  headerPeriodText: string;
  pieceLabel: string;
  dateRangeText: string;
  closingDateText: string;
}

export function resolveStatementPeriod(
  scope: StatementPeriodScope
): ResolvedStatementPeriod {
  if (scope.mode === 'month') {
    const range = getMonthDateRange(scope.year, scope.month);
    const monthName =
      FRENCH_MONTHS.find((m) => m.value === scope.month)?.label ??
      String(scope.month).padStart(2, '0');
    return {
      valid: true,
      mode: 'month',
      start: range.start,
      end: range.end,
      badgeLabel: `${monthName.toUpperCase()} ${scope.year}`,
      headerPeriodText: `PÉRIODE DU ${range.start} AU ${range.end}`,
      pieceLabel: `Exercice ${monthName} ${scope.year}`,
      dateRangeText: `Du ${range.start} Au ${range.end}`,
      closingDateText: range.end,
    };
  }

  if (scope.mode === 'quarter') {
    const range = getQuarterDateRange(scope.year, scope.quarter);
    return {
      valid: true,
      mode: 'quarter',
      start: range.start,
      end: range.end,
      badgeLabel: `TRIMESTRE ${scope.quarter} · ${scope.year}`,
      headerPeriodText: `PÉRIODE DU ${range.start} AU ${range.end}`,
      pieceLabel: `Exercice T${scope.quarter} ${scope.year}`,
      dateRangeText: `Du ${range.start} Au ${range.end}`,
      closingDateText: range.end,
    };
  }

  if (scope.mode === 'year') {
    const range = getYearDateRange(scope.year);
    return {
      valid: true,
      mode: 'year',
      start: range.start,
      end: range.end,
      badgeLabel: `EXERCICE ${scope.year}`,
      headerPeriodText: `PÉRIODE DU ${range.start} AU ${range.end}`,
      pieceLabel: `Exercice ${scope.year}`,
      dateRangeText: `Du ${range.start} Au ${range.end}`,
      closingDateText: range.end,
    };
  }

  if (scope.mode === 'custom') {
    const startDt = parseFrDateStrict(scope.customStart);
    const endDt = parseFrDateStrict(scope.customEnd);
    if (!startDt || !endDt || startDt.getTime() > endDt.getTime()) {
      return {
        valid: false,
        error:
          'Période personnalisée invalide : renseignez deux dates au format JJ/MM/AAAA (début <= fin).',
        mode: 'custom',
        start: scope.customStart,
        end: scope.customEnd,
        badgeLabel: 'PÉRIODE PERSONNALISÉE',
        headerPeriodText: 'PÉRIODE INVALIDE',
        pieceLabel: 'Période invalide',
        dateRangeText: 'Dates à vérifier',
        closingDateText: '—',
      };
    }
    return {
      valid: true,
      mode: 'custom',
      start: scope.customStart.trim(),
      end: scope.customEnd.trim(),
      badgeLabel: 'PÉRIODE PERSONNALISÉE',
      headerPeriodText: `PÉRIODE DU ${scope.customStart.trim()} AU ${scope.customEnd.trim()}`,
      pieceLabel: 'Exercice personnalisé',
      dateRangeText: `Du ${scope.customStart.trim()} Au ${scope.customEnd.trim()}`,
      closingDateText: scope.customEnd.trim(),
    };
  }

  return {
    valid: true,
    mode: 'all',
    start: '',
    end: '',
    badgeLabel: 'TOUTES PÉRIODES',
    headerPeriodText: 'TOUTES PÉRIODES CONFONDUES',
    pieceLabel: 'Toutes périodes',
    dateRangeText: 'Cumul intégral',
    closingDateText: '—',
  };
}

export interface StatementContractItem {
  contract: Contract;
  clientName: string;
  isFinanciallyComplete: boolean;
  netPremiumFcfa: number | null;
  accessoriesFcfa: number | null;
  ttcPremiumFcfa: number | null;
  commissionRatePercent: number | null;
  commissionFcfa: number | null;
  missingReason?: string;
  settledByOperationPiece?: string;
  settledPieces: string[];
  settledDebitFcfa: number;
  settledCreditFcfa: number;
  remainingDebitFcfa: number;
  remainingCreditFcfa: number;
  isPartiallySettled: boolean;
  isFullySettled: boolean;
}

export interface StatementRowData {
  index: number;
  rowKey: CimaRubrique | 'SOLDE_DU_COMPAGNIE';
  officialLabel: string;
  subtitle: string;
  pieceNumberDisplay: string;
  dateDisplay: string;
  debitFcfa: number | null;
  creditFcfa: number | null;
  amountStatusText?: string;
  sourceKind:
    | 'contracts-cash'
    | 'contracts-term'
    | 'manual'
    | 'funds-movement'
    | 'closing-balance';
  contracts: StatementContractItem[];
  incompleteContracts: StatementContractItem[];
  operations: CurrentAccountOperation[];
  legacyManualOperations: CurrentAccountOperation[];
  totals?: {
    netPremiumFcfa: number;
    accessoriesFcfa: number;
    commissionFcfa: number;
    ttcPremiumFcfa: number;
  };
}

export interface AccountStatementModel {
  account: CurrentAccount;
  period: ResolvedStatementPeriod;
  rows: StatementRowData[];
  cashContractsCompleteCount: number;
  cashContractsIncompleteCount: number;
  termContractsCount: number;
  termContractsIncompleteCount: number;
  unqualifiedContracts: StatementContractItem[];
  allCompanyContractsInPeriodCount: number;
  legacyOperationsCount: number;
  emissionsCashDebitFcfa: number;
  emissionsCashCreditFcfa: number;
  fundsMovementDebitFcfa: number;
  fundsMovementCreditFcfa: number;
  manualOperationsCount: number;
  totalDebitFcfa: number;
  totalCreditFcfa: number;
  netBalanceAbs: number;
  signedCreditMinusDebit: number;
  balanceDirection: 'D' | 'C' | 'N';
  balanceSituation: BalanceSituation;
  closingBalanceStatus: string;
}

interface ContractSettlementProgress {
  settledDebitFcfa: number;
  settledCreditFcfa: number;
  pieces: string[];
  forceFullLegacy: boolean;
}

function getSettledProgressMapForAccount(
  accountId: string,
  operations: CurrentAccountOperation[]
): Map<string, ContractSettlementProgress> {
  const map = new Map<string, ContractSettlementProgress>();
  const ensureEntry = (cid: string): ContractSettlementProgress => {
    const existing = map.get(cid);
    if (existing) return existing;
    const created: ContractSettlementProgress = {
      settledDebitFcfa: 0,
      settledCreditFcfa: 0,
      pieces: [],
      forceFullLegacy: false,
    };
    map.set(cid, created);
    return created;
  };

  for (const op of operations) {
    if (op.accountId !== accountId || op.rubrique !== 'Mouvements de fonds') continue;
    if (Array.isArray(op.settledAllocations) && op.settledAllocations.length > 0) {
      for (const alloc of op.settledAllocations) {
        const entry = ensureEntry(alloc.contractId);
        entry.settledDebitFcfa += Math.max(0, alloc.debitFcfa);
        entry.settledCreditFcfa += Math.max(0, alloc.creditFcfa);
        if (!entry.pieces.includes(op.pieceNumber)) {
          entry.pieces.push(op.pieceNumber);
        }
      }
      continue;
    }

    if (Array.isArray(op.settledContractIds) && op.settledContractIds.length > 0) {
      if (op.settledContractIds.length === 1) {
        const entry = ensureEntry(op.settledContractIds[0]);
        entry.settledDebitFcfa += Math.max(0, op.debitFcfa);
        entry.settledCreditFcfa += Math.max(0, op.creditFcfa);
        if (!entry.pieces.includes(op.pieceNumber)) {
          entry.pieces.push(op.pieceNumber);
        }
      } else {
        for (const cid of op.settledContractIds) {
          const entry = ensureEntry(cid);
          entry.forceFullLegacy = true;
          if (!entry.pieces.includes(op.pieceNumber)) {
            entry.pieces.push(op.pieceNumber);
          }
        }
      }
    }
  }
  return map;
}

function toStatementContractItem(
  ct: Contract,
  clients: Client[],
  settledMap: Map<string, ContractSettlementProgress>
): StatementContractItem {
  const clientName =
    clients.find((c) => c.id === ct.clientId)?.name ?? 'Client inconnu';
  const complete = isContractFinanciallyComplete(ct);
  const commissionFcfa = complete ? getResolvedContractCommission(ct) : null;
  let missingReason: string | undefined;
  if (!ct.emissionMode || ct.emissionMode === 'À qualifier') {
    missingReason = !ct.emissionMode
      ? "Mode d'émission absent (contrat historique)"
      : "Mode d'émission « À qualifier »";
  } else if (!complete) {
    missingReason =
      'Données financières incomplètes (prime nette, accessoires, prime TTC ou taux manquant)';
  }

  const expectedDebit = ct.ttcPremiumFcfa ?? 0;
  const expectedCredit = commissionFcfa ?? 0;
  const progress = settledMap.get(ct.id);
  const settledDebit = progress?.settledDebitFcfa ?? 0;
  const settledCredit = progress?.settledCreditFcfa ?? 0;
  const pieces = progress?.pieces ?? [];

  const remainingDebitFcfa = progress?.forceFullLegacy
    ? 0
    : Math.max(0, expectedDebit - settledDebit);
  const remainingCreditFcfa = progress?.forceFullLegacy
    ? 0
    : Math.max(0, expectedCredit - settledCredit);

  const isFullySettled =
    Boolean(progress?.forceFullLegacy) ||
    (complete &&
      pieces.length > 0 &&
      remainingDebitFcfa === 0 &&
      remainingCreditFcfa === 0);
  const isPartiallySettled =
    !isFullySettled &&
    pieces.length > 0 &&
    (settledDebit > 0 || settledCredit > 0);

  return {
    contract: ct,
    clientName,
    isFinanciallyComplete: complete,
    netPremiumFcfa: ct.netPremiumFcfa ?? null,
    accessoriesFcfa: ct.accessoriesFcfa ?? null,
    ttcPremiumFcfa: ct.ttcPremiumFcfa ?? null,
    commissionRatePercent: ct.commissionRatePercent ?? null,
    commissionFcfa,
    missingReason,
    settledByOperationPiece: isFullySettled ? pieces.join(', ') : undefined,
    settledPieces: pieces,
    settledDebitFcfa: settledDebit,
    settledCreditFcfa: settledCredit,
    remainingDebitFcfa,
    remainingCreditFcfa,
    isPartiallySettled,
    isFullySettled,
  };
}

function summarizeManualRowMeta(
  ops: CurrentAccountOperation[],
  period: ResolvedStatementPeriod,
  isOpeningRow: boolean
): { pieceNumberDisplay: string; dateDisplay: string } {
  if (ops.length === 0) {
    if (isOpeningRow && period.valid && period.mode !== 'all') {
      return {
        pieceNumberDisplay: period.pieceLabel,
        dateDisplay: period.dateRangeText,
      };
    }
    return { pieceNumberDisplay: '', dateDisplay: '' };
  }
  if (ops.length === 1) {
    return {
      pieceNumberDisplay: ops[0].pieceNumber,
      dateDisplay: ops[0].displayDateText || ops[0].date,
    };
  }
  return {
    pieceNumberDisplay: `${ops.length} pièces`,
    dateDisplay: period.mode === 'all' ? 'Multiples' : period.dateRangeText,
  };
}

export function allocateFundsAcrossContracts(
  selectedItems: StatementContractItem[],
  totalDebit: number,
  totalCredit: number,
  useManualOverride: boolean
): SettledContractAllocation[] {
  if (selectedItems.length === 0) return [];
  if (!useManualOverride) {
    return selectedItems.map((item) => ({
      contractId: item.contract.id,
      debitFcfa: item.remainingDebitFcfa,
      creditFcfa: item.remainingCreditFcfa,
    }));
  }
  if (selectedItems.length === 1) {
    return [
      {
        contractId: selectedItems[0].contract.id,
        debitFcfa: Math.round(totalDebit),
        creditFcfa: Math.round(totalCredit),
      },
    ];
  }

  const baseDebit = selectedItems.reduce(
    (s, item) => s + Math.max(0, item.remainingDebitFcfa),
    0
  );
  const baseCredit = selectedItems.reduce(
    (s, item) => s + Math.max(0, item.remainingCreditFcfa),
    0
  );

  let remDebit = Math.round(totalDebit);
  let remCredit = Math.round(totalCredit);

  return selectedItems.map((item, index) => {
    const isLast = index === selectedItems.length - 1;
    if (isLast) {
      return {
        contractId: item.contract.id,
        debitFcfa: Math.max(0, remDebit),
        creditFcfa: Math.max(0, remCredit),
      };
    }
    const shareD =
      baseDebit > 0
        ? Math.min(
            remDebit,
            Math.round((Math.round(totalDebit) * item.remainingDebitFcfa) / baseDebit)
          )
        : Math.floor(Math.round(totalDebit) / selectedItems.length);
    const shareC =
      baseCredit > 0
        ? Math.min(
            remCredit,
            Math.round((Math.round(totalCredit) * item.remainingCreditFcfa) / baseCredit)
          )
        : Math.floor(Math.round(totalCredit) / selectedItems.length);
    remDebit -= shareD;
    remCredit -= shareC;
    return {
      contractId: item.contract.id,
      debitFcfa: Math.max(0, shareD),
      creditFcfa: Math.max(0, shareC),
    };
  });
}

export function buildAccountStatementModel(params: {
  account: CurrentAccount;
  contracts: Contract[];
  operations: CurrentAccountOperation[];
  clients: Client[];
  periodScope: StatementPeriodScope;
}): AccountStatementModel {
  const { account, contracts, operations, clients, periodScope } = params;
  const period = resolveStatementPeriod(periodScope);
  const companyNorm = normalizeAccountCompanyKey(account.company);
  const settledMap = getSettledProgressMapForAccount(account.id, operations);

  const companyContracts = contracts.filter(
    (ct) => normalizeAccountCompanyKey(ct.company) === companyNorm
  );

  const periodContracts = !period.valid
    ? []
    : period.mode === 'all'
      ? companyContracts
      : companyContracts.filter((ct) =>
          isEffectiveDateInRange(ct.startDate, period.start, period.end)
        );

  const accountOps = operations.filter((op) => op.accountId === account.id);
  const periodOps = !period.valid
    ? []
    : period.mode === 'all'
      ? accountOps
      : accountOps.filter((op) =>
          isEffectiveDateInRange(op.date, period.start, period.end)
        );

  const cashCompleteItems: StatementContractItem[] = [];
  const cashIncompleteItems: StatementContractItem[] = [];
  const termItems: StatementContractItem[] = [];
  const termIncompleteItems: StatementContractItem[] = [];
  const unqualifiedItems: StatementContractItem[] = [];

  for (const ct of periodContracts) {
    const item = toStatementContractItem(ct, clients, settledMap);
    if (ct.emissionMode === 'Comptant') {
      if (
        item.isFinanciallyComplete &&
        item.commissionFcfa !== null &&
        item.ttcPremiumFcfa !== null
      ) {
        cashCompleteItems.push(item);
      } else {
        cashIncompleteItems.push(item);
      }
    } else if (ct.emissionMode === 'À terme') {
      termItems.push(item);
      if (!item.isFinanciallyComplete) {
        termIncompleteItems.push(item);
      }
    } else {
      unqualifiedItems.push(item);
    }
  }

  const cashTotals = cashCompleteItems.reduce(
    (acc, item) => ({
      netPremiumFcfa: acc.netPremiumFcfa + (item.netPremiumFcfa ?? 0),
      accessoriesFcfa: acc.accessoriesFcfa + (item.accessoriesFcfa ?? 0),
      commissionFcfa: acc.commissionFcfa + (item.commissionFcfa ?? 0),
      ttcPremiumFcfa: acc.ttcPremiumFcfa + (item.ttcPremiumFcfa ?? 0),
    }),
    {
      netPremiumFcfa: 0,
      accessoriesFcfa: 0,
      commissionFcfa: 0,
      ttcPremiumFcfa: 0,
    }
  );

  const manualCashOps = periodOps.filter(
    (op) => op.rubrique === 'Émissions comptant' && op.sourceMode === 'manual'
  );
  const legacyCashOps = periodOps.filter(
    (op) => op.rubrique === 'Émissions comptant' && op.sourceMode !== 'manual'
  );
  const manualCashDebitFcfa = manualCashOps.reduce((sum, op) => sum + op.debitFcfa, 0);
  const manualCashCreditFcfa = manualCashOps.reduce((sum, op) => sum + op.creditFcfa, 0);

  const legacyTermOps = periodOps.filter((op) => op.rubrique === 'Émissions à terme');
  const fundsOps = periodOps.filter((op) => op.rubrique === 'Mouvements de fonds');

  const fundsDebitFcfa = fundsOps.reduce((sum, op) => sum + op.debitFcfa, 0);
  const fundsCreditFcfa = fundsOps.reduce((sum, op) => sum + op.creditFcfa, 0);

  const rows: StatementRowData[] = CIMA_RUBRIQUE_META.map((meta) => {
    if (meta.key === 'Émissions comptant') {
      const hasAutoContracts =
        cashCompleteItems.length > 0 || cashIncompleteItems.length > 0;
      let pieceDisplay = '';
      let dateDisplay = '';
      if (!hasAutoContracts && manualCashOps.length > 0) {
        if (manualCashOps.length === 1) {
          pieceDisplay = manualCashOps[0].pieceNumber;
          dateDisplay =
            manualCashOps[0].displayDateText ||
            manualCashOps[0].date ||
            period.dateRangeText;
        } else {
          pieceDisplay = `${manualCashOps.length} écritures`;
          dateDisplay = period.dateRangeText;
        }
      } else if (hasAutoContracts) {
        pieceDisplay =
          manualCashOps.length > 0
            ? `${period.pieceLabel} (+${manualCashOps.length})`
            : period.pieceLabel;
        dateDisplay = period.dateRangeText;
      }

      return {
        index: 3,
        rowKey: 'Émissions comptant',
        officialLabel: meta.officialLabel,
        subtitle: meta.subtitle,
        pieceNumberDisplay: pieceDisplay,
        dateDisplay,
        debitFcfa: cashTotals.commissionFcfa + manualCashDebitFcfa,
        creditFcfa: cashTotals.ttcPremiumFcfa + manualCashCreditFcfa,
        sourceKind: 'contracts-cash',
        contracts: cashCompleteItems,
        incompleteContracts: cashIncompleteItems,
        operations: manualCashOps,
        legacyManualOperations: legacyCashOps,
        totals: {
          netPremiumFcfa: cashTotals.netPremiumFcfa,
          accessoriesFcfa: cashTotals.accessoriesFcfa,
          commissionFcfa: cashTotals.commissionFcfa + manualCashDebitFcfa,
          ttcPremiumFcfa: cashTotals.ttcPremiumFcfa + manualCashCreditFcfa,
        },
      };
    }

    if (meta.key === 'Émissions à terme') {
      return {
        index: 4,
        rowKey: 'Émissions à terme',
        officialLabel: meta.officialLabel,
        subtitle: meta.subtitle,
        pieceNumberDisplay:
          termItems.length > 0 ? `${termItems.length} contrat(s) rattaché(s)` : '',
        dateDisplay: termItems.length > 0 ? period.dateRangeText : '',
        debitFcfa: 0,
        creditFcfa: 0,
        amountStatusText: 'Sans imputation D/C',
        sourceKind: 'contracts-term',
        contracts: termItems,
        incompleteContracts: termIncompleteItems,
        operations: [],
        legacyManualOperations: legacyTermOps,
      };
    }

    const matchingOps = periodOps.filter((op) => op.rubrique === meta.key);
    const debitSum = matchingOps.reduce((sum, op) => sum + op.debitFcfa, 0);
    const creditSum = matchingOps.reduce((sum, op) => sum + op.creditFcfa, 0);
    const metaDisplay = summarizeManualRowMeta(
      matchingOps,
      period,
      meta.key === 'Solde à nouveau'
    );

    return {
      index: meta.index,
      rowKey: meta.key,
      officialLabel: meta.officialLabel,
      subtitle: meta.subtitle,
      pieceNumberDisplay: metaDisplay.pieceNumberDisplay,
      dateDisplay: metaDisplay.dateDisplay,
      debitFcfa: debitSum,
      creditFcfa: creditSum,
      sourceKind: meta.key === 'Mouvements de fonds' ? 'funds-movement' : 'manual',
      contracts: [],
      incompleteContracts: [],
      operations: matchingOps,
      legacyManualOperations: [],
    };
  });

  // Consolidation Ligne 10 : SOLDE DÛ PAR LA COMPAGNIE (écart net entre Total Débit et Total Crédit des lignes 1 à 9)
  const totalDebitFcfa = rows.reduce((sum, r) => sum + (r.debitFcfa ?? 0), 0);
  const totalCreditFcfa = rows.reduce((sum, r) => sum + (r.creditFcfa ?? 0), 0);
  const signedCreditMinusDebit = totalCreditFcfa - totalDebitFcfa;
  const netBalanceAbs = Math.abs(signedCreditMinusDebit);

  let balanceDirection: 'D' | 'C' | 'N' = 'N';
  let balanceSituation: BalanceSituation = 'Solde nul';
  let row10Debit = 0;
  let row10Credit = 0;

  if (totalDebitFcfa > totalCreditFcfa) {
    balanceDirection = 'D';
    balanceSituation = 'Dû par la compagnie';
    row10Debit = netBalanceAbs;
  } else if (totalCreditFcfa > totalDebitFcfa) {
    balanceDirection = 'C';
    balanceSituation = 'Dû à la compagnie';
    row10Credit = netBalanceAbs;
  }

  const closingBalanceStatus =
    balanceDirection === 'N'
      ? 'Solde nul'
      : `${balanceSituation} (${balanceDirection})`;

  rows.push({
    index: 10,
    rowKey: 'SOLDE_DU_COMPAGNIE',
    officialLabel: 'SOLDE DÛ PAR LA COMPAGNIE',
    subtitle: `${balanceSituation} · Écart net (Total Débit ${totalDebitFcfa.toLocaleString('fr-FR')} / Total Crédit ${totalCreditFcfa.toLocaleString('fr-FR')})`,
    pieceNumberDisplay: '',
    dateDisplay: period.closingDateText,
    debitFcfa: row10Debit,
    creditFcfa: row10Credit,
    amountStatusText: closingBalanceStatus,
    sourceKind: 'closing-balance',
    contracts: [],
    incompleteContracts: [],
    operations: [],
    legacyManualOperations: [],
  });

  const manualOperationsCount = periodOps.filter(
    (op) =>
      op.sourceMode === 'manual' ||
      (op.rubrique !== 'Émissions comptant' && op.rubrique !== 'Émissions à terme')
  ).length;

  return {
    account,
    period,
    rows,
    cashContractsCompleteCount: cashCompleteItems.length,
    cashContractsIncompleteCount: cashIncompleteItems.length,
    termContractsCount: termItems.length,
    termContractsIncompleteCount: termIncompleteItems.length,
    unqualifiedContracts: unqualifiedItems,
    allCompanyContractsInPeriodCount: periodContracts.length,
    legacyOperationsCount: legacyCashOps.length + legacyTermOps.length,
    emissionsCashDebitFcfa: cashTotals.commissionFcfa + manualCashDebitFcfa,
    emissionsCashCreditFcfa: cashTotals.ttcPremiumFcfa + manualCashCreditFcfa,
    fundsMovementDebitFcfa: fundsDebitFcfa,
    fundsMovementCreditFcfa: fundsCreditFcfa,
    manualOperationsCount,
    totalDebitFcfa,
    totalCreditFcfa,
    netBalanceAbs,
    signedCreditMinusDebit,
    balanceDirection,
    balanceSituation,
    closingBalanceStatus,
  };
}

export interface StackedMonthlyStatement {
  month: number;
  monthLabel: string;
  quarter: string;
  headerPeriodText: string;
  statement: AccountStatementModel;
}

export function buildStackedMonthlyStatements(params: {
  account: CurrentAccount;
  contracts: Contract[];
  operations: CurrentAccountOperation[];
  clients: Client[];
  periodScope: StatementPeriodScope;
}): StackedMonthlyStatement[] {
  const { account, contracts, operations, clients, periodScope } = params;
  let months: number[] = [];
  let headerPeriodText = '';

  if (periodScope.mode === 'month') {
    months = [periodScope.month];
    const mRange = getMonthDateRange(periodScope.year, periodScope.month);
    headerPeriodText = `PÉRIODE DU ${mRange.start} AU ${mRange.end}`;
  } else if (periodScope.mode === 'quarter') {
    const startMonth = (periodScope.quarter - 1) * 3 + 1;
    months = [startMonth, startMonth + 1, startMonth + 2];
    const qRange = getQuarterDateRange(periodScope.year, periodScope.quarter);
    headerPeriodText = `PÉRIODE DU ${qRange.start} AU ${qRange.end}`;
  } else if (periodScope.mode === 'year') {
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const yRange = getYearDateRange(periodScope.year);
    headerPeriodText = `PÉRIODE DU ${yRange.start} AU ${yRange.end}`;
  } else {
    return [];
  }

  return months.map((m) => {
    const monthName =
      FRENCH_MONTHS.find((item) => item.value === m)?.label ??
      String(m).padStart(2, '0');
    const qNum = Math.ceil(m / 3);
    const stmt = buildAccountStatementModel({
      account,
      contracts,
      operations,
      clients,
      periodScope: {
        ...periodScope,
        mode: 'month',
        month: m,
      },
    });
    return {
      month: m,
      monthLabel: monthName.toUpperCase(),
      quarter: `T${qNum}`,
      headerPeriodText,
      statement: stmt,
    };
  });
}

export function getUnsettledCashContractsForAccount(params: {
  account: CurrentAccount;
  contracts: Contract[];
  operations: CurrentAccountOperation[];
  clients: Client[];
}): StatementContractItem[] {
  const { account, contracts, operations, clients } = params;
  const companyNorm = normalizeAccountCompanyKey(account.company);
  const settledMap = getSettledProgressMapForAccount(account.id, operations);

  return contracts
    .filter(
      (ct) =>
        normalizeAccountCompanyKey(ct.company) === companyNorm &&
        ct.emissionMode === 'Comptant' &&
        isContractFinanciallyComplete(ct)
    )
    .map((ct) => toStatementContractItem(ct, clients, settledMap));
}

export function ensureCurrentAccountsForContracts(
  existingAccounts: CurrentAccount[],
  contracts: Contract[],
  insuranceCompanies: InsuranceCompanyItem[],
  todayStr = '02/12/2026'
): CurrentAccount[] {
  const seenNormalized = new Set(
    existingAccounts.map((acc) => normalizeAccountCompanyKey(acc.company))
  );
  const additions: CurrentAccount[] = [];

  for (const ct of contracts) {
    const cleanName = ct.company.trim();
    if (!cleanName) continue;
    const norm = normalizeAccountCompanyKey(cleanName);
    if (seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);

    const refCompany = insuranceCompanies.find(
      (c) => normalizeAccountCompanyKey(c.name) === norm
    );
    const code =
      refCompany?.code ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase() ||
      'COMP';
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    additions.push({
      id: `cc-auto-${slug || Date.now()}`,
      company: refCompany?.name ?? cleanName,
      accountNumber: `CC-${code}-2026`,
      periodLabel: 'Exercice 2026',
      periodStart: '01/01/2026',
      periodEnd: '31/12/2026',
      quarter: 'T4 2026',
      year: '2026',
      closingDate: '31/12/2026',
      status: 'À jour',
      reconciliationStatus: 'Rapproché',
      lastUpdated: todayStr,
      statementReceivedDate: '—',
      companyRepresentative: 'Interlocuteur compagnie',
      isAutoCreated: true,
    });
  }

  return additions.length > 0 ? [...existingAccounts, ...additions] : existingAccounts;
}

// =========================================================================
// Helpers conservés pour compatibilité (rapprochement & exports existants)
// =========================================================================

export interface AccountSummaryMetrics {
  openingBalanceAmount: number;
  openingBalanceDirection: 'C' | 'D' | 'N';
  totalDebit: number;
  totalCredit: number;
  netBalanceAbs: number;
  signedCreditMinusDebit: number;
  situation: BalanceSituation;
  directionLetter: 'C' | 'D' | 'N';
  operationsCount: number;
}

export function computeAccountSummary(
  operations: CurrentAccountOperation[]
): AccountSummaryMetrics {
  const totalDebit = operations.reduce((sum, op) => sum + op.debitFcfa, 0);
  const totalCredit = operations.reduce((sum, op) => sum + op.creditFcfa, 0);
  const signedCreditMinusDebit = totalCredit - totalDebit;
  const netBalanceAbs = Math.abs(signedCreditMinusDebit);

  let situation: BalanceSituation = 'Solde nul';
  let directionLetter: 'C' | 'D' | 'N' = 'N';
  if (signedCreditMinusDebit > 0) {
    situation = 'Dû à la compagnie';
    directionLetter = 'C';
  } else if (signedCreditMinusDebit < 0) {
    situation = 'Dû par la compagnie';
    directionLetter = 'D';
  }

  const openingOps = operations.filter((op) => op.rubrique === 'Solde à nouveau');
  const openingNet = openingOps.reduce(
    (sum, op) => sum + (op.creditFcfa - op.debitFcfa),
    0
  );
  const openingBalanceAmount = Math.abs(openingNet);
  const openingBalanceDirection: 'C' | 'D' | 'N' =
    openingNet > 0 ? 'C' : openingNet < 0 ? 'D' : 'N';

  return {
    openingBalanceAmount,
    openingBalanceDirection,
    totalDebit,
    totalCredit,
    netBalanceAbs,
    signedCreditMinusDebit,
    situation,
    directionLetter,
    operationsCount: operations.length,
  };
}

export interface OperationWithProgressiveBalance extends CurrentAccountOperation {
  runningCreditMinusDebit: number;
  runningBalanceAbs: number;
  runningDirection: 'C' | 'D' | 'N';
}

export function computeProgressiveOperations(
  operations: CurrentAccountOperation[]
): OperationWithProgressiveBalance[] {
  let running = 0;
  return operations.map((op) => {
    running += op.creditFcfa - op.debitFcfa;
    return {
      ...op,
      runningCreditMinusDebit: running,
      runningBalanceAbs: Math.abs(running),
      runningDirection: running > 0 ? 'C' : running < 0 ? 'D' : 'N',
    };
  });
}

export interface RubriqueAggregateRow {
  rubrique: CimaRubrique;
  shortLabel: string;
  debitFcfa: number;
  creditFcfa: number;
  netAbs: number;
  direction: 'C' | 'D' | 'N';
}

export function aggregateByRubrique(
  operations: CurrentAccountOperation[]
): RubriqueAggregateRow[] {
  return CIMA_RUBRIQUE_META.map((meta) => {
    const matching = operations.filter((op) => op.rubrique === meta.key);
    const debitFcfa = matching.reduce((sum, op) => sum + op.debitFcfa, 0);
    const creditFcfa = matching.reduce((sum, op) => sum + op.creditFcfa, 0);
    const diff = creditFcfa - debitFcfa;
    return {
      rubrique: meta.key,
      shortLabel: meta.shortLabel,
      debitFcfa,
      creditFcfa,
      netAbs: Math.abs(diff),
      direction: diff > 0 ? 'C' : diff < 0 ? 'D' : 'N',
    };
  });
}

export function computeStatementTotals(lines: InsurerStatementLine[]): {
  totalDebit: number;
  totalCredit: number;
  netAbs: number;
  signedCreditMinusDebit: number;
  direction: 'C' | 'D' | 'N';
} {
  const totalDebit = lines.reduce((sum, l) => sum + l.debitFcfa, 0);
  const totalCredit = lines.reduce((sum, l) => sum + l.creditFcfa, 0);
  const signedCreditMinusDebit = totalCredit - totalDebit;
  return {
    totalDebit,
    totalCredit,
    netAbs: Math.abs(signedCreditMinusDebit),
    signedCreditMinusDebit,
    direction:
      signedCreditMinusDebit > 0 ? 'C' : signedCreditMinusDebit < 0 ? 'D' : 'N',
  };
}

export function downloadCsvFile(filename: string, rows: string[][]): void {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
