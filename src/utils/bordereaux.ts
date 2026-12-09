import {
  AccountReserve,
  CimaRubrique,
  Claim,
  Client,
  Contract,
  ContractEmissionMode,
  ContractType,
  CurrentAccount,
  CurrentAccountOperation,
  InsuranceCompany,
  ReserveStatus,
} from '../types';
import { calculateContractCommission } from './contractFinancials';
import { downloadCsvFile } from './currentAccounts';

export type CanonicalCompanyKey =
  | 'SUNU'
  | 'AXA'
  | 'NSIA'
  | 'ASKIA'
  | 'ALLIANZ'
  | 'SONAM';

export type BordereauCategory =
  | 'Émissions comptant'
  | 'Émissions à terme'
  | 'Règlements';

export type BordereauNature = 'Principal' | 'Complémentaire' | 'Rectificatif';

export type BordereauStatus = 'Provisoire' | 'Validé' | 'Annulé';

export type ContractDateReferenceRule = 'subscriptionDate' | 'startDate';

export type CommissionFieldState =
  | 'absent'
  | 'non_verifie'
  | 'calcule'
  | 'du'
  | 'encaisse'
  | 'constate'
  | 'non_determine'
  | 'non_confirme'
  | 'non_ventile';

export type BordereauLineKind =
  | 'linked'
  | 'operation_only'
  | 'contract_only'
  | 'grouped';

export type BordereauEmissionState =
  | 'emission_enregistree'
  | 'mouvement_enregistre'
  | 'mouvement_en_attente'
  | 'reglement';

export type BordereauAnomalyCode =
  | 'UNQUALIFIED_EMISSION_MODE'
  | 'INCOMPLETE_VENTILATION'
  | 'OPERATION_WITHOUT_CONTRACT'
  | 'UNCERTAIN_MATCH'
  | 'COMPANY_CONFLICT'
  | 'CATEGORY_CONFLICT'
  | 'AMOUNT_DIFFERENCE'
  | 'NO_CURRENT_ACCOUNT'
  | 'OPERATION_ALREADY_ASSIGNED'
  | 'CONTRACT_ALREADY_ASSIGNED'
  | 'SUSPENDED_OR_EXPIRED';

export interface BordereauContractBreakdownItem {
  contractId: string;
  reference: string;
  clientId: string;
  clientName: string;
  contractType: ContractType;
  emissionMode?: ContractEmissionMode;
  contractDate: string;
  netPremiumFcfa?: number | null;
  accessoriesFcfa?: number | null;
  ttcPremiumFcfa?: number | null;
  commissionCalculatedFcfa?: number | null;
  commissionStatus: CommissionFieldState;
  operationRef?: string;
  isUnventilatedGlobal: boolean;
  isInformativeOnly?: boolean;
  informativeBordereauRef?: string;
}

export interface BordereauLine {
  id: string;
  sourceKey: string;
  lineKind: BordereauLineKind;
  emissionState: BordereauEmissionState;
  contractIds: string[];
  contractReferences: string[];
  operationIds: string[];
  claimIds: string[];
  pieceNumbers: string[];
  rectifiesOperationIds: string[];
  label: string;
  clientLabel: string;
  contractDate?: string;
  operationDate?: string;
  emissionMode?: ContractEmissionMode;
  netPremiumFcfa?: number | null;
  accessoriesFcfa?: number | null;
  ttcPremiumFcfa?: number | null;
  debitFcfa: number;
  creditFcfa: number;
  commissionCalculatedFcfa?: number | null;
  commissionCalculatedStatus: CommissionFieldState;
  commissionCalculatedSource: string;
  commissionDueFcfa?: number | null;
  commissionDueStatus: CommissionFieldState;
  commissionDueSource: string;
  commissionCollectedFcfa?: number | null;
  commissionCollectedStatus: CommissionFieldState;
  commissionCollectedSource: string;
  commissionAccountEntryFcfa?: number | null;
  commissionAccountEntryStatus: CommissionFieldState;
  commissionAccountEntrySource: string;
  isGlobalUnventilated: boolean;
  globalNotice?: string;
  isContractReferenceOnly?: boolean;
  contractReferenceNotice?: string;
  contractBreakdown: BordereauContractBreakdownItem[];
  observations: string;
}

export interface BordereauTotals {
  linesCount: number;
  contractsCount: number;
  operationsCount: number;
  totalNetPremiumFcfa: number | null;
  totalAccessoriesFcfa: number | null;
  totalTtcPremiumFcfa: number | null;
  totalDebitFcfa: number;
  totalCreditFcfa: number;
  totalCommissionCalculatedFcfa: number | null;
  totalCommissionAccountEntryFcfa: number | null;
  totalCommissionDueFcfa: number | null;
  totalCommissionCollectedFcfa: number | null;
  hasUnventilatedOperations: boolean;
  hasPartialContractTotals?: boolean;
  partialContractLinesCount?: number;
}

export interface BordereauAnomaly {
  id: string;
  code: BordereauAnomalyCode;
  label: string;
  reason: string;
  sourceType: 'contract' | 'operation' | 'pair';
  sourceId: string;
  sourceRef: string;
  secondarySourceId?: string;
  secondarySourceRef?: string;
  companyKey: CanonicalCompanyKey;
  companyLabel: string;
  suggestedAction: string;
  existingBordereauRef?: string;
}

export interface FinancialVentilationGap {
  contractId: string;
  reference: string;
  clientId: string;
  clientName: string;
  company: InsuranceCompany;
  historicalPremiumFcfa: number;
  emissionMode?: ContractEmissionMode;
  missingFields: string[];
  unverifiedFields: string[];
  zeroFields: string[];
  reason: string;
}

export interface BordereauReserveSummary {
  id: string;
  operationRef: string;
  nature: string;
  amountFcfa: number;
  status: ReserveStatus;
}

export interface BordereauSnapshot {
  lines: BordereauLine[];
  totals: BordereauTotals;
  anomalies: BordereauAnomaly[];
  ventilationGaps: FinancialVentilationGap[];
  reservesSummary: BordereauReserveSummary[];
  capturedAt: string;
  capturedBy: string;
}

export interface Bordereau {
  id: string;
  reference: string;
  category: BordereauCategory;
  nature: BordereauNature;
  status: BordereauStatus;
  companyKey: CanonicalCompanyKey;
  companyLabel: string;
  accountId?: string;
  hasAttachedCurrentAccount: boolean;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  contractPeriodLabel?: string;
  accountingPeriodLabel?: string;
  dateReferenceRule: ContractDateReferenceRule | 'operationDate';
  parentBordereauId?: string;
  parentBordereauRef?: string;
  rectifiesBordereauId?: string;
  rectifiesBordereauRef?: string;
  rectificationReason?: string;
  lines: BordereauLine[];
  totals: BordereauTotals;
  anomalies: BordereauAnomaly[];
  ventilationGaps: FinancialVentilationGap[];
  reservesSummary: BordereauReserveSummary[];
  alreadyAssignedItems: {
    sourceType: 'contract' | 'operation';
    sourceId: string;
    sourceRef: string;
    bordereauRef: string;
  }[];
  validatedSnapshot?: BordereauSnapshot;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  validatedAt?: string;
  validatedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  observations: string;
}

export interface CanonicalCompanyInfo {
  key: CanonicalCompanyKey;
  displayName: string;
  contractCompanyName: InsuranceCompany;
  aliases: string[];
}

export const CANONICAL_COMPANIES: CanonicalCompanyInfo[] = [
  {
    key: 'SUNU',
    displayName: 'SUNU Assurances',
    contractCompanyName: 'SUNU Assurances',
    aliases: ['sunu assurances', 'sunu'],
  },
  {
    key: 'AXA',
    displayName: 'AXA Sénégal / AXA Assurances',
    contractCompanyName: 'AXA Sénégal',
    aliases: ['axa sénégal', 'axa senegal', 'axa assurances', 'axa'],
  },
  {
    key: 'NSIA',
    displayName: 'NSIA Assurances',
    contractCompanyName: 'NSIA Assurances',
    aliases: ['nsia assurances', 'nsia'],
  },
  {
    key: 'ASKIA',
    displayName: 'Askia Assurances',
    contractCompanyName: 'Askia Assurances',
    aliases: ['askia assurances', 'askia'],
  },
  {
    key: 'ALLIANZ',
    displayName: 'Allianz Sénégal',
    contractCompanyName: 'Allianz Sénégal',
    aliases: ['allianz sénégal', 'allianz senegal', 'allianz'],
  },
  {
    key: 'SONAM',
    displayName: 'Sonam',
    contractCompanyName: 'Sonam',
    aliases: ['sonam', 'sonam assurances'],
  },
];

export const BORDEREAU_CATEGORY_META: {
  key: BordereauCategory;
  code: 'BEC' | 'BET' | 'BREG';
  title: string;
  cimaLabel: string;
  description: string;
}[] = [
  {
    key: 'Émissions comptant',
    code: 'BEC',
    title: 'Bordereaux des émissions comptant',
    cimaLabel: '3. Bordereaux des émissions comptant',
    description: 'Contrats qualifiés Comptant et opérations comptant de la période.',
  },
  {
    key: 'Émissions à terme',
    code: 'BET',
    title: 'Bordereaux des émissions à terme',
    cimaLabel: '4. Bordereaux des émissions à terme',
    description: 'Contrats qualifiés À terme (inclus dès émission) et opérations à terme.',
  },
  {
    key: 'Règlements',
    code: 'BREG',
    title: 'Bordereaux des règlements',
    cimaLabel: '6. Bordereaux des règlements',
    description: 'Opérations de paiements de sinistres et recours enregistrées en compte courant.',
  },
];

export interface BordereauPeriodPreset {
  id: string;
  label: string;
  periodStart: string;
  periodEnd: string;
  codeSuffix: string;
}

export const BORDEREAU_PERIOD_PRESETS: BordereauPeriodPreset[] = [
  {
    id: 'nov-2026',
    label: 'Novembre 2026',
    periodStart: '01/11/2026',
    periodEnd: '30/11/2026',
    codeSuffix: '202611',
  },
  {
    id: 'dec-2026',
    label: 'Décembre 2026',
    periodStart: '01/12/2026',
    periodEnd: '31/12/2026',
    codeSuffix: '202612',
  },
  {
    id: 't4-2026',
    label: 'Trimestre 4 (Oct — Déc 2026)',
    periodStart: '01/10/2026',
    periodEnd: '31/12/2026',
    codeSuffix: '2026T4',
  },
  {
    id: 'annee-2026',
    label: 'Année 2026',
    periodStart: '01/01/2026',
    periodEnd: '31/12/2026',
    codeSuffix: '2026',
  },
];

export function normalizeCompanyKey(rawName: string | undefined | null): CanonicalCompanyKey | null {
  if (!rawName) return null;
  const cleaned = rawName.trim().toLowerCase().replace(/\s+/g, ' ');
  for (const item of CANONICAL_COMPANIES) {
    if (item.aliases.includes(cleaned)) {
      return item.key;
    }
  }
  return null;
}

export function getCanonicalCompanyInfo(key: CanonicalCompanyKey): CanonicalCompanyInfo {
  return (
    CANONICAL_COMPANIES.find((c) => c.key === key) ?? CANONICAL_COMPANIES[0]
  );
}

export function parseFrenchDate(dateStr: string | undefined | null): Date | null {
  if (!dateStr) return null;
  const match = dateStr.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function isDateInPeriod(
  dateStr: string | undefined | null,
  periodStart: string,
  periodEnd: string
): boolean {
  const target = parseFrenchDate(dateStr);
  const start = parseFrenchDate(periodStart);
  const end = parseFrenchDate(periodEnd);
  if (!target || !start || !end) return false;
  return target.getTime() >= start.getTime() && target.getTime() <= end.getTime();
}

export function validateBordereauPeriodDates(
  periodStart: string,
  periodEnd: string
): { valid: boolean; error?: string } {
  const startTrimmed = periodStart.trim();
  const endTrimmed = periodEnd.trim();
  if (!startTrimmed || !endTrimmed) {
    return {
      valid: false,
      error: 'Veuillez renseigner une date de début et une date de fin au format JJ/MM/AAAA.',
    };
  }
  const start = parseFrenchDate(startTrimmed);
  const end = parseFrenchDate(endTrimmed);
  if (!start || !end) {
    return {
      valid: false,
      error:
        'Format ou date calendaire invalide. Utilisez des dates réelles au format JJ/MM/AAAA (ex. 01/11/2026 et 30/11/2026).',
    };
  }
  if (start.getTime() > end.getTime()) {
    return {
      valid: false,
      error: 'La date de début doit être antérieure ou égale à la date de fin.',
    };
  }
  return { valid: true };
}

export interface FinancialEligibilityResult {
  eligible: boolean;
  missingFields: string[];
  unverifiedFields: string[];
  zeroFields: string[];
  commissionCalculatedFcfa: number | null;
  commissionStatus: CommissionFieldState;
  reason?: string;
}

/**
 * Vérifie la présence, la fiabilité et le statut des champs financiers d'un contrat.
 * Respecte strictement la distinction entre :
 * - champ absent (undefined)
 * - champ explicitement nul (null)
 * - valeur égale à zéro (0 -> valide si vérifiée)
 * - valeur renseignée mais non vérifiée (financialVerified === false)
 */
export function evaluateContractFinancialEligibility(
  contract: Contract
): FinancialEligibilityResult {
  const missingFields: string[] = [];
  const unverifiedFields: string[] = [];
  const zeroFields: string[] = [];

  const fields: {
    key: keyof Pick<
      Contract,
      'netPremiumFcfa' | 'accessoriesFcfa' | 'ttcPremiumFcfa' | 'commissionRatePercent'
    >;
    label: string;
  }[] = [
    { key: 'netPremiumFcfa', label: 'Prime nette (FCFA)' },
    { key: 'accessoriesFcfa', label: 'Accessoires (FCFA)' },
    { key: 'ttcPremiumFcfa', label: 'Prime TTC (FCFA)' },
    { key: 'commissionRatePercent', label: 'Taux de commission (%)' },
  ];

  for (const field of fields) {
    const val = contract[field.key];
    if (val === undefined) {
      missingFields.push(`${field.label} (absent)`);
    } else if (val === null) {
      missingFields.push(`${field.label} (nul)`);
    } else if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      missingFields.push(`${field.label} (invalide)`);
    } else {
      if (val === 0) {
        zeroFields.push(field.label);
      }
      if (contract.financialVerified === false) {
        unverifiedFields.push(`${field.label} (non vérifié)`);
      }
    }
  }

  const commissionCalculatedFcfa =
    missingFields.length === 0
      ? contract.commissionAmountFcfa !== undefined && contract.commissionAmountFcfa !== null
        ? contract.commissionAmountFcfa
        : calculateContractCommission(
            contract.netPremiumFcfa,
            contract.accessoriesFcfa,
            contract.commissionRatePercent
          )
      : null;

  if (missingFields.length > 0) {
    return {
      eligible: false,
      missingFields,
      unverifiedFields,
      zeroFields,
      commissionCalculatedFcfa: null,
      commissionStatus: 'absent',
      reason: `Ventilation incomplète : ${missingFields.join(', ')}. Montant historique (${contract.premiumFcfa} FCFA) conservé sans conversion.`,
    };
  }

  if (unverifiedFields.length > 0 || contract.financialVerified === false) {
    return {
      eligible: false,
      missingFields,
      unverifiedFields:
        unverifiedFields.length > 0 ? unverifiedFields : ['Ventilation non vérifiée'],
      zeroFields,
      commissionCalculatedFcfa,
      commissionStatus: 'non_verifie',
      reason: 'Valeurs financières renseignées mais marquées comme non vérifiées.',
    };
  }

  return {
    eligible: true,
    missingFields,
    unverifiedFields,
    zeroFields,
    commissionCalculatedFcfa,
    commissionStatus: commissionCalculatedFcfa !== null ? 'calcule' : 'absent',
  };
}

export function extractOperationContractRefs(op: CurrentAccountOperation): string[] {
  const refs = new Set<string>();
  if (op.contractRef && op.contractRef.trim()) {
    refs.add(op.contractRef.trim());
  }
  if (Array.isArray(op.contractRefs)) {
    for (const r of op.contractRefs) {
      if (r && r.trim()) refs.add(r.trim());
    }
  }
  return Array.from(refs);
}

export function detectGlobalOperationMention(op: CurrentAccountOperation): {
  isMultiMention: boolean;
  mentionedCount?: number;
} {
  const text = `${op.label} ${op.observations}`.toLowerCase();
  const match = text.match(/(\d+)\s+(polices|contrats|véhicules|dossiers)/i);
  if (match) {
    const count = Number(match[1]);
    if (Number.isFinite(count) && count > 1) {
      return { isMultiMention: true, mentionedCount: count };
    }
  }
  if (/lot|regroup|plusieurs\s+(polices|contrats)|ensemble\s+des\s+(polices|contrats)/i.test(text)) {
    return { isMultiMention: true };
  }
  return { isMultiMention: false };
}

export function collectAssignedSources(
  existingBordereaux: Bordereau[],
  excludeBordereauId?: string
): {
  contractMap: Map<string, string>;
  operationMap: Map<string, string>;
} {
  const contractMap = new Map<string, string>();
  const operationMap = new Map<string, string>();

  for (const brd of existingBordereaux) {
    if (brd.status === 'Annulé') continue;
    if (excludeBordereauId && brd.id === excludeBordereauId) continue;

    const lines =
      brd.status === 'Validé' && brd.validatedSnapshot
        ? brd.validatedSnapshot.lines
        : brd.lines;

    for (const line of lines) {
      for (const cId of line.contractIds) {
        if (!contractMap.has(cId)) {
          contractMap.set(cId, brd.reference);
        }
      }
      for (const oId of line.operationIds) {
        if (!operationMap.has(oId)) {
          operationMap.set(oId, brd.reference);
        }
      }
    }
  }

  return { contractMap, operationMap };
}

export function computeBordereauTotals(lines: BordereauLine[]): BordereauTotals {
  const uniqueContractIds = new Set<string>();
  const uniqueOperationIds = new Set<string>();

  let hasNet = false;
  let totalNet = 0;
  let hasAcc = false;
  let totalAcc = 0;
  let hasTtc = false;
  let totalTtc = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  let hasCommCalc = false;
  let totalCommCalc = 0;
  let hasCommAccount = false;
  let totalCommAccount = 0;
  let hasCommDue = false;
  let totalCommDue = 0;
  let hasCommCollected = false;
  let totalCommCollected = 0;
  let hasUnventilatedOperations = false;
  let partialContractLinesCount = 0;

  for (const line of lines) {
    line.contractIds.forEach((id) => uniqueContractIds.add(id));
    line.operationIds.forEach((id) => uniqueOperationIds.add(id));

    const excludeContractualAmounts = Boolean(line.isContractReferenceOnly);

    if (!excludeContractualAmounts) {
      if (line.netPremiumFcfa !== undefined && line.netPremiumFcfa !== null) {
        hasNet = true;
        totalNet += line.netPremiumFcfa;
      }
      if (line.accessoriesFcfa !== undefined && line.accessoriesFcfa !== null) {
        hasAcc = true;
        totalAcc += line.accessoriesFcfa;
      }
      if (line.ttcPremiumFcfa !== undefined && line.ttcPremiumFcfa !== null) {
        hasTtc = true;
        totalTtc += line.ttcPremiumFcfa;
      }
      if (
        line.commissionCalculatedFcfa !== undefined &&
        line.commissionCalculatedFcfa !== null
      ) {
        hasCommCalc = true;
        totalCommCalc += line.commissionCalculatedFcfa;
      }
    }

    totalDebit += line.debitFcfa;
    totalCredit += line.creditFcfa;

    if (
      line.commissionAccountEntryFcfa !== undefined &&
      line.commissionAccountEntryFcfa !== null
    ) {
      hasCommAccount = true;
      totalCommAccount += line.commissionAccountEntryFcfa;
    }
    if (line.commissionDueFcfa !== undefined && line.commissionDueFcfa !== null) {
      hasCommDue = true;
      totalCommDue += line.commissionDueFcfa;
    }
    if (
      line.commissionCollectedFcfa !== undefined &&
      line.commissionCollectedFcfa !== null
    ) {
      hasCommCollected = true;
      totalCommCollected += line.commissionCollectedFcfa;
    }
    if (line.isGlobalUnventilated) {
      hasUnventilatedOperations = true;
      if (
        !excludeContractualAmounts &&
        (line.netPremiumFcfa == null ||
          line.accessoriesFcfa == null ||
          line.ttcPremiumFcfa == null ||
          line.commissionCalculatedFcfa == null)
      ) {
        partialContractLinesCount += 1;
      }
    }
  }

  return {
    linesCount: lines.length,
    contractsCount: uniqueContractIds.size,
    operationsCount: uniqueOperationIds.size,
    totalNetPremiumFcfa: hasNet ? totalNet : null,
    totalAccessoriesFcfa: hasAcc ? totalAcc : null,
    totalTtcPremiumFcfa: hasTtc ? totalTtc : null,
    totalDebitFcfa: totalDebit,
    totalCreditFcfa: totalCredit,
    totalCommissionCalculatedFcfa: hasCommCalc ? totalCommCalc : null,
    totalCommissionAccountEntryFcfa: hasCommAccount ? totalCommAccount : null,
    totalCommissionDueFcfa: hasCommDue ? totalCommDue : null,
    totalCommissionCollectedFcfa: hasCommCollected ? totalCommCollected : null,
    hasUnventilatedOperations,
    hasPartialContractTotals: partialContractLinesCount > 0,
    partialContractLinesCount,
  };
}

export interface BordereauGenerationParams {
  companyKey: CanonicalCompanyKey;
  category: BordereauCategory;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dateReferenceRule: ContractDateReferenceRule;
  nature: BordereauNature;
  parentBordereauId?: string;
  rectifiesBordereauId?: string;
  excludeBordereauId?: string;
  contracts: Contract[];
  clients: Client[];
  claims: Claim[];
  currentAccounts: CurrentAccount[];
  currentAccountOperations: CurrentAccountOperation[];
  existingBordereaux: Bordereau[];
  accountReserves: AccountReserve[];
}

export interface BordereauPreviewResult {
  companyKey: CanonicalCompanyKey;
  companyLabel: string;
  category: BordereauCategory;
  nature: BordereauNature;
  accountId?: string;
  hasAttachedCurrentAccount: boolean;
  lines: BordereauLine[];
  totals: BordereauTotals;
  anomalies: BordereauAnomaly[];
  ventilationGaps: FinancialVentilationGap[];
  reservesSummary: BordereauReserveSummary[];
  alreadyAssignedItems: {
    sourceType: 'contract' | 'operation';
    sourceId: string;
    sourceRef: string;
    bordereauRef: string;
  }[];
  existingProvisionalForScope?: Bordereau;
  existingValidatedForScope?: Bordereau;
}

export function previewBordereauGeneration(
  params: BordereauGenerationParams
): BordereauPreviewResult {
  const {
    companyKey,
    category,
    periodLabel,
    periodStart,
    periodEnd,
    dateReferenceRule,
    nature,
    excludeBordereauId,
    contracts,
    clients,
    claims,
    currentAccounts,
    currentAccountOperations,
    existingBordereaux,
    accountReserves,
  } = params;

  const companyInfo = getCanonicalCompanyInfo(companyKey);
  const attachedAccount = currentAccounts.find(
    (acc) => normalizeCompanyKey(acc.company) === companyKey
  );
  const hasAttachedCurrentAccount = Boolean(attachedAccount);

  const clientMap = new Map<string, Client>(clients.map((c) => [c.id, c]));
  const contractByRef = new Map<string, Contract>(
    contracts.map((ct) => [ct.reference.trim(), ct])
  );
  const claimByRef = new Map<string, Claim>(
    claims.map((cl) => [cl.reference.trim(), cl])
  );

  const { contractMap: assignedContracts, operationMap: assignedOperations } =
    collectAssignedSources(existingBordereaux, excludeBordereauId);

  const existingProvisionalForScope = existingBordereaux.find(
    (b) =>
      b.status === 'Provisoire' &&
      b.nature === nature &&
      b.companyKey === companyKey &&
      b.category === category &&
      b.periodStart === periodStart &&
      b.periodEnd === periodEnd &&
      (!params.parentBordereauId || b.parentBordereauId === params.parentBordereauId) &&
      (!params.rectifiesBordereauId || b.rectifiesBordereauId === params.rectifiesBordereauId) &&
      (!excludeBordereauId || b.id !== excludeBordereauId)
  );

  const existingValidatedForScope = existingBordereaux.find(
    (b) =>
      b.status === 'Validé' &&
      b.nature === 'Principal' &&
      b.companyKey === companyKey &&
      b.category === category &&
      b.periodStart === periodStart &&
      b.periodEnd === periodEnd
  );

  const lines: BordereauLine[] = [];
  const anomalies: BordereauAnomaly[] = [];
  const ventilationGaps: FinancialVentilationGap[] = [];
  const alreadyAssignedItems: {
    sourceType: 'contract' | 'operation';
    sourceId: string;
    sourceRef: string;
    bordereauRef: string;
  }[] = [];

  const seenSourceKeys = new Set<string>();
  const matchedContractIdsInRun = new Set<string>();

  if (!hasAttachedCurrentAccount) {
    anomalies.push({
      id: `anom-no-acc-${companyKey}`,
      code: 'NO_CURRENT_ACCOUNT',
      label: 'Sans compte courant rattaché',
      reason:
        category === 'Règlements'
          ? `Aucun compte courant n'est ouvert pour ${companyInfo.displayName}. Les règlements reposant sur les mouvements de compte courant ne peuvent pas être alimentés.`
          : `Aucun compte courant n'est ouvert pour ${companyInfo.displayName}. Les émissions contractuelles fiables sont incluses sans mouvement financier.`,
      sourceType: 'pair',
      sourceId: companyKey,
      sourceRef: companyInfo.displayName,
      companyKey,
      companyLabel: companyInfo.displayName,
      suggestedAction:
        'Rapprochement comptable indisponible tant qu’aucun compte courant n’est ouvert.',
    });
  }

  const targetRubrique: CimaRubrique =
    category === 'Règlements' ? 'Bordereaux des règlements' : category;

  // Operations candidates for this account + category + period
  const candidateOps = attachedAccount
    ? currentAccountOperations.filter((op) => {
        if (op.accountId !== attachedAccount.id) return false;
        if (op.isOpeningBalance) return false;
        if (op.rubrique !== targetRubrique) return false;
        if (!isDateInPeriod(op.date, periodStart, periodEnd)) return false;

        // En mode Rectificatif, cibler en priorité les écritures rectificatives ou corrections non encore incluses
        if (nature === 'Rectificatif') {
          return Boolean(op.rectifiesOperationId) || !assignedOperations.has(op.id);
        }
        // Hors rectificatif, une écriture rectificative visant une opération déjà validée relève d'un Rectificatif
        if (op.rectifiesOperationId && assignedOperations.has(op.rectifiesOperationId)) {
          return false;
        }
        return true;
      })
    : [];

  // Contracts candidates for this company
  const companyContracts = contracts.filter(
    (ct) => normalizeCompanyKey(ct.company) === companyKey
  );

  const getContractRefDate = (ct: Contract): string =>
    dateReferenceRule === 'startDate' ? ct.startDate : ct.subscriptionDate;

  const periodContracts = companyContracts.filter((ct) =>
    isDateInPeriod(getContractRefDate(ct), periodStart, periodEnd)
  );

  // Track unlinked operations on emissions categories to warn about duplicate risk
  const unlinkedEmissionOps =
    category !== 'Règlements'
      ? candidateOps.filter(
          (op) =>
            !assignedOperations.has(op.id) &&
            extractOperationContractRefs(op).length === 0
        )
      : [];

  // 1. Evaluate operations first (source de référence des mouvements financiers réels)
  for (const op of candidateOps) {
    const existingRef = assignedOperations.get(op.id);
    if (existingRef) {
      alreadyAssignedItems.push({
        sourceType: 'operation',
        sourceId: op.id,
        sourceRef: op.pieceNumber,
        bordereauRef: existingRef,
      });
      anomalies.push({
        id: `anom-op-dup-${op.id}`,
        code: 'OPERATION_ALREADY_ASSIGNED',
        label: 'Opération déjà bordereautée',
        reason: `L'opération ${op.pieceNumber} figure déjà dans le bordereau ${existingRef}.`,
        sourceType: 'operation',
        sourceId: op.id,
        sourceRef: op.pieceNumber,
        companyKey,
        companyLabel: companyInfo.displayName,
        suggestedAction: `Consulter le bordereau ${existingRef}.`,
        existingBordereauRef: existingRef,
      });
      continue;
    }

    const opRefs = extractOperationContractRefs(op);
    const multiMention = detectGlobalOperationMention(op);

    if (category === 'Règlements') {
      const claim = op.claimRef ? claimByRef.get(op.claimRef.trim()) : undefined;
      const linkedContracts: Contract[] = [];
      let hasCompanyConflict = false;

      for (const ref of opRefs) {
        const ct = contractByRef.get(ref);
        if (!ct) continue;
        if (normalizeCompanyKey(ct.company) !== companyKey) {
          hasCompanyConflict = true;
          anomalies.push({
            id: `anom-reg-comp-${op.id}-${ct.id}`,
            code: 'COMPANY_CONFLICT',
            label: 'Conflit de compagnie sur règlement',
            reason: `La pièce ${op.pieceNumber} référence le contrat ${ct.reference} (${ct.company}) qui ne correspond pas à ${companyInfo.displayName}.`,
            sourceType: 'pair',
            sourceId: op.id,
            sourceRef: op.pieceNumber,
            secondarySourceId: ct.id,
            secondarySourceRef: ct.reference,
            companyKey,
            companyLabel: companyInfo.displayName,
            suggestedAction: 'Vérifier la référence contrat sur l’opération de compte courant.',
          });
        } else {
          linkedContracts.push(ct);
        }
      }

      if (claim && normalizeCompanyKey(claim.company) !== companyKey) {
        hasCompanyConflict = true;
        anomalies.push({
          id: `anom-reg-clm-${op.id}-${claim.id}`,
          code: 'COMPANY_CONFLICT',
          label: 'Conflit de compagnie sur sinistre',
          reason: `La pièce ${op.pieceNumber} référence le sinistre ${claim.reference} (${claim.company}) incompatible avec ${companyInfo.displayName}.`,
          sourceType: 'pair',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceId: claim.id,
          secondarySourceRef: claim.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Corriger la référence sinistre sur le compte courant.',
        });
      }

      if (hasCompanyConflict) continue;

      if (!op.pieceNumber.trim() || !op.label.trim() || (op.debitFcfa === 0 && op.creditFcfa === 0)) {
        anomalies.push({
          id: `anom-reg-inc-${op.id}`,
          code: 'UNCERTAIN_MATCH',
          label: 'Opération de règlement incomplète',
          reason: `L'opération ${op.pieceNumber || op.id} ne possède pas toutes les informations requises.`,
          sourceType: 'operation',
          sourceId: op.id,
          sourceRef: op.pieceNumber || op.id,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Compléter le libellé, la pièce ou les montants.',
        });
        continue;
      }

      const sourceKey = `op:${op.id}`;
      if (seenSourceKeys.has(sourceKey)) continue;
      seenSourceKeys.add(sourceKey);

      const clientLabel =
        op.clientRef ||
        (claim ? clientMap.get(claim.clientId)?.name : undefined) ||
        (linkedContracts[0]
          ? clientMap.get(linkedContracts[0].clientId)?.name
          : undefined) ||
        'Assuré non précisé';

      lines.push({
        id: `line-${sourceKey}`,
        sourceKey,
        lineKind: linkedContracts.length > 0 ? 'linked' : 'operation_only',
        emissionState: 'reglement',
        contractIds: linkedContracts.map((c) => c.id),
        contractReferences: linkedContracts.map((c) => c.reference),
        operationIds: [op.id],
        claimIds: claim ? [claim.id] : [],
        pieceNumbers: [op.pieceNumber],
        rectifiesOperationIds: op.rectifiesOperationId ? [op.rectifiesOperationId] : [],
        label: op.label,
        clientLabel,
        operationDate: op.date,
        debitFcfa: op.debitFcfa,
        creditFcfa: op.creditFcfa,
        commissionCalculatedFcfa: null,
        commissionCalculatedStatus: 'absent',
        commissionCalculatedSource: 'non_disponible',
        commissionDueFcfa: null,
        commissionDueStatus: 'non_determine',
        commissionDueSource: 'non_applicable',
        commissionCollectedFcfa: null,
        commissionCollectedStatus: 'non_confirme',
        commissionCollectedSource: 'non_determine',
        commissionAccountEntryFcfa: null,
        commissionAccountEntryStatus: 'absent',
        commissionAccountEntrySource: 'non_applicable',
        isGlobalUnventilated: false,
        contractBreakdown: linkedContracts.map((ct) => ({
          contractId: ct.id,
          reference: ct.reference,
          clientId: ct.clientId,
          clientName: clientMap.get(ct.clientId)?.name ?? 'Client inconnu',
          contractType: ct.type,
          emissionMode: ct.emissionMode,
          contractDate: getContractRefDate(ct),
          netPremiumFcfa: ct.netPremiumFcfa ?? null,
          accessoriesFcfa: ct.accessoriesFcfa ?? null,
          ttcPremiumFcfa: ct.ttcPremiumFcfa ?? null,
          commissionCalculatedFcfa: null,
          commissionStatus: 'absent',
          operationRef: op.pieceNumber,
          isUnventilatedGlobal: false,
        })),
        observations: [
          op.observations,
          claim ? `Sinistre ${claim.reference} (${claim.type})` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      });
      continue;
    }

    // Catégories Émissions comptant / Émissions à terme
    if (opRefs.length === 0) {
      anomalies.push({
        id: `anom-op-noref-${op.id}`,
        code: 'OPERATION_WITHOUT_CONTRACT',
        label: 'Opération sans contrat associé',
        reason: `La pièce ${op.pieceNumber} (${category}, ${op.creditFcfa} FCFA crédit / ${op.debitFcfa} FCFA débit) ne référence aucun contrat.`,
        sourceType: 'operation',
        sourceId: op.id,
        sourceRef: op.pieceNumber,
        companyKey,
        companyLabel: companyInfo.displayName,
        suggestedAction:
          'Associer la ou les références de contrat sur l’opération ou contrôler son périmètre.',
      });
      continue;
    }

    // Check all referenced contracts on this operation
    const resolvedContracts: Contract[] = [];
    let operationBlockedByConflict = false;
    let operationHasMissingContract = false;

    for (const ref of opRefs) {
      const ct = contractByRef.get(ref);
      if (!ct) {
        operationHasMissingContract = true;
        anomalies.push({
          id: `anom-op-unknown-ref-${op.id}-${ref}`,
          code: 'UNCERTAIN_MATCH',
          label: 'Référence contrat introuvable',
          reason: `La pièce ${op.pieceNumber} cite « ${ref} » qui ne correspond à aucun contrat enregistré.`,
          sourceType: 'operation',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceRef: ref,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Créer le contrat ou corriger la référence sur le compte courant.',
        });
        continue;
      }

      if (normalizeCompanyKey(ct.company) !== companyKey) {
        operationBlockedByConflict = true;
        anomalies.push({
          id: `anom-op-comp-${op.id}-${ct.id}`,
          code: 'COMPANY_CONFLICT',
          label: 'Conflit de compagnie',
          reason: `La pièce ${op.pieceNumber} (${companyInfo.displayName}) référence ${ct.reference} enregistré chez ${ct.company}.`,
          sourceType: 'pair',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceId: ct.id,
          secondarySourceRef: ct.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Corriger la compagnie ou la référence contrat.',
        });
        continue;
      }

      if (ct.status === 'Suspendu' || ct.status === 'Expiré') {
        operationBlockedByConflict = true;
        anomalies.push({
          id: `anom-op-susp-${op.id}-${ct.id}`,
          code: 'SUSPENDED_OR_EXPIRED',
          label: `Contrat ${ct.status.toLowerCase()} lié à une opération`,
          reason: `Le contrat ${ct.reference} (${ct.status}) est lié à l'opération ${op.pieceNumber}.`,
          sourceType: 'pair',
          sourceId: ct.id,
          sourceRef: ct.reference,
          secondarySourceId: op.id,
          secondarySourceRef: op.pieceNumber,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Vérifier le statut du contrat avant intégration.',
        });
        continue;
      }

      if (!ct.emissionMode || ct.emissionMode === 'À qualifier') {
        operationBlockedByConflict = true;
        anomalies.push({
          id: `anom-op-unqual-${op.id}-${ct.id}`,
          code: 'UNQUALIFIED_EMISSION_MODE',
          label: 'Contrat lié sans mode d’émission qualifié',
          reason: `La pièce ${op.pieceNumber} référence ${ct.reference} dont le mode d'émission n'est pas qualifié.`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          secondarySourceId: op.id,
          secondarySourceRef: op.pieceNumber,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: `Qualifier le mode d'émission (${category}) sur le contrat ${ct.reference}.`,
        });
        continue;
      }

      if (ct.emissionMode !== (category === 'Émissions comptant' ? 'Comptant' : 'À terme')) {
        operationBlockedByConflict = true;
        anomalies.push({
          id: `anom-op-cat-${op.id}-${ct.id}`,
          code: 'CATEGORY_CONFLICT',
          label: 'Conflit de catégorie',
          reason: `L'opération ${op.pieceNumber} est en « ${category} » mais le contrat ${ct.reference} est qualifié « ${ct.emissionMode} ».`,
          sourceType: 'pair',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceId: ct.id,
          secondarySourceRef: ct.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Harmoniser la rubrique de l’opération ou le mode d’émission du contrat.',
        });
        continue;
      }

      const assignedCtRef = assignedContracts.get(ct.id);
      if (assignedCtRef && nature !== 'Rectificatif') {
        operationBlockedByConflict = true;
        alreadyAssignedItems.push({
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          bordereauRef: assignedCtRef,
        });
        anomalies.push({
          id: `anom-ct-dup-${op.id}-${ct.id}`,
          code: 'CONTRACT_ALREADY_ASSIGNED',
          label: 'Contrat déjà affecté à un bordereau',
          reason: `Le contrat ${ct.reference} lié à ${op.pieceNumber} est déjà inclus dans ${assignedCtRef}.`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          secondarySourceId: op.id,
          secondarySourceRef: op.pieceNumber,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: 'Utiliser un bordereau rectificatif ou vérifier la pièce.',
          existingBordereauRef: assignedCtRef,
        });
        continue;
      }

      if (matchedContractIdsInRun.has(ct.id) && !op.rectifiesOperationId) {
        operationBlockedByConflict = true;
        anomalies.push({
          id: `anom-ct-intradup-${op.id}-${ct.id}`,
          code: 'CONTRACT_ALREADY_ASSIGNED',
          label: 'Doublon intra-période sur le même contrat',
          reason: `Le contrat ${ct.reference} est déjà rattaché à une autre opération dans cette même sélection (pièce ${op.pieceNumber}).`,
          sourceType: 'pair',
          sourceId: ct.id,
          sourceRef: ct.reference,
          secondarySourceId: op.id,
          secondarySourceRef: op.pieceNumber,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction:
            'Vérifier les deux opérations sur le compte courant ou utiliser une écriture rectificative.',
        });
        continue;
      }

      resolvedContracts.push(ct);
    }

    if (operationBlockedByConflict || operationHasMissingContract || resolvedContracts.length === 0) {
      continue;
    }

    // Check if global multi-policy mention lacks full contract references
    if (
      multiMention.isMultiMention &&
      multiMention.mentionedCount &&
      resolvedContracts.length < multiMention.mentionedCount
    ) {
      anomalies.push({
        id: `anom-op-multi-partial-${op.id}`,
        code: 'UNCERTAIN_MATCH',
        label: 'Lot multi-contrats incomplet',
        reason: `La pièce ${op.pieceNumber} mentionne ${multiMention.mentionedCount} polices (« ${op.label} »), mais seulement ${resolvedContracts.length} référence(s) contractuelle(s) est/sont rattachée(s).`,
        sourceType: 'operation',
        sourceId: op.id,
        sourceRef: op.pieceNumber,
        companyKey,
        companyLabel: companyInfo.displayName,
        suggestedAction:
          'Compléter la liste des contrats sur l’opération pour sécuriser la non-duplication.',
      });
      continue;
    }

    const isMulti = resolvedContracts.length > 1 || multiMention.isMultiMention;

    // Evaluate financial eligibility of every resolved contract
    const eligibilities = resolvedContracts.map((ct) => ({
      contract: ct,
      eligibility: evaluateContractFinancialEligibility(ct),
    }));

    const incompleteEligibilities = eligibilities.filter((e) => !e.eligibility.eligible);
    for (const item of incompleteEligibilities) {
      ventilationGaps.push({
        contractId: item.contract.id,
        reference: item.contract.reference,
        clientId: item.contract.clientId,
        clientName: clientMap.get(item.contract.clientId)?.name ?? 'Client inconnu',
        company: item.contract.company,
        historicalPremiumFcfa: item.contract.premiumFcfa,
        emissionMode: item.contract.emissionMode,
        missingFields: item.eligibility.missingFields,
        unverifiedFields: item.eligibility.unverifiedFields,
        zeroFields: item.eligibility.zeroFields,
        reason: item.eligibility.reason ?? 'Ventilation financière requise.',
      });
    }

    // Single-contract discrepancy check against TTC when 1-to-1
    if (!isMulti && resolvedContracts.length === 1) {
      const single = eligibilities[0];
      if (!single.eligibility.eligible) {
        anomalies.push({
          id: `anom-linked-inc-${op.id}-${single.contract.id}`,
          code: 'UNCERTAIN_MATCH',
          label: 'Contrat lié sans ventilation financière fiable',
          reason: `La pièce ${op.pieceNumber} est rattachée à ${single.contract.reference}, dont la ventilation financière est requise avant fusion automatique.`,
          sourceType: 'pair',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceId: single.contract.id,
          secondarySourceRef: single.contract.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: `Compléter la ventilation financière sur ${single.contract.reference}.`,
        });
        continue;
      }

      const ttc = single.contract.ttcPremiumFcfa;
      if (
        ttc !== undefined &&
        ttc !== null &&
        op.creditFcfa > 0 &&
        Math.abs(op.creditFcfa - ttc) > 1 &&
        !op.rectifiesOperationId
      ) {
        anomalies.push({
          id: `anom-amt-diff-${op.id}-${single.contract.id}`,
          code: 'AMOUNT_DIFFERENCE',
          label: 'Écart de montant contrat / compte courant',
          reason: `Prime TTC du contrat ${single.contract.reference} (${ttc} FCFA) différente du crédit enregistré sur ${op.pieceNumber} (${op.creditFcfa} FCFA).`,
          sourceType: 'pair',
          sourceId: op.id,
          sourceRef: op.pieceNumber,
          secondarySourceId: single.contract.id,
          secondarySourceRef: single.contract.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction:
            'Vérifier s’il s’agit d’un règlement partiel, d’un lot ou d’une erreur de saisie.',
        });
        continue;
      }

      const ct = single.contract;
      const sourceKey = `linked:${op.id}:${ct.id}`;
      if (seenSourceKeys.has(sourceKey)) continue;
      seenSourceKeys.add(sourceKey);
      matchedContractIdsInRun.add(ct.id);

      const clientName = clientMap.get(ct.clientId)?.name ?? 'Client inconnu';
      const hasDebitCommission = op.debitFcfa > 0;
      const alreadyAssignedRef = assignedContracts.get(ct.id);
      const isRectificativeReferenceOnly =
        nature === 'Rectificatif' &&
        (Boolean(op.rectifiesOperationId) || Boolean(alreadyAssignedRef));

      lines.push({
        id: `line-${sourceKey}`,
        sourceKey,
        lineKind: 'linked',
        emissionState: 'mouvement_enregistre',
        contractIds: [ct.id],
        contractReferences: [ct.reference],
        operationIds: [op.id],
        claimIds: [],
        pieceNumbers: [op.pieceNumber],
        rectifiesOperationIds: op.rectifiesOperationId ? [op.rectifiesOperationId] : [],
        label: isRectificativeReferenceOnly
          ? `Rectificatif · ${ct.type} — ${ct.reference}`
          : `${ct.type} — ${ct.reference}`,
        clientLabel: clientName,
        contractDate: getContractRefDate(ct),
        operationDate: op.date,
        emissionMode: ct.emissionMode,
        netPremiumFcfa: isRectificativeReferenceOnly ? null : ct.netPremiumFcfa ?? null,
        accessoriesFcfa: isRectificativeReferenceOnly ? null : ct.accessoriesFcfa ?? null,
        ttcPremiumFcfa: isRectificativeReferenceOnly ? null : ct.ttcPremiumFcfa ?? null,
        debitFcfa: op.debitFcfa,
        creditFcfa: op.creditFcfa,
        commissionCalculatedFcfa: isRectificativeReferenceOnly
          ? null
          : single.eligibility.commissionCalculatedFcfa,
        commissionCalculatedStatus: isRectificativeReferenceOnly
          ? 'absent'
          : single.eligibility.commissionStatus,
        commissionCalculatedSource: isRectificativeReferenceOnly
          ? 'reference_informative_exclue_rectificatif'
          : 'contrat',
        commissionDueFcfa: null,
        commissionDueStatus: 'non_determine',
        commissionDueSource: 'regle_a_confirmer',
        commissionCollectedFcfa: null,
        commissionCollectedStatus: 'non_confirme',
        commissionCollectedSource: 'non_determine',
        commissionAccountEntryFcfa: hasDebitCommission ? op.debitFcfa : null,
        commissionAccountEntryStatus: hasDebitCommission ? 'constate' : 'absent',
        commissionAccountEntrySource: hasDebitCommission
          ? 'operation_compte_courant'
          : 'non_applicable',
        isGlobalUnventilated: false,
        isContractReferenceOnly: isRectificativeReferenceOnly,
        contractReferenceNotice: isRectificativeReferenceOnly
          ? alreadyAssignedRef
            ? `Référence informative (contrat déjà comptabilisé dans ${alreadyAssignedRef} — exclu des totaux du rectificatif)`
            : 'Référence informative du contrat d’origine (exclue des totaux du rectificatif)'
          : undefined,
        contractBreakdown: [
          {
            contractId: ct.id,
            reference: ct.reference,
            clientId: ct.clientId,
            clientName,
            contractType: ct.type,
            emissionMode: ct.emissionMode,
            contractDate: getContractRefDate(ct),
            netPremiumFcfa: ct.netPremiumFcfa ?? null,
            accessoriesFcfa: ct.accessoriesFcfa ?? null,
            ttcPremiumFcfa: ct.ttcPremiumFcfa ?? null,
            commissionCalculatedFcfa: single.eligibility.commissionCalculatedFcfa,
            commissionStatus: single.eligibility.commissionStatus,
            operationRef: op.pieceNumber,
            isUnventilatedGlobal: false,
            isInformativeOnly: isRectificativeReferenceOnly,
            informativeBordereauRef: alreadyAssignedRef,
          },
        ],
        observations: [
          isRectificativeReferenceOnly
            ? 'Ajustement rectificatif réel · Montants contractuels d’origine informatifs non recomptés'
            : '',
          op.observations,
          ct.additionalInfo,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    } else {
      // Multi-contrats rattachés à une opération globale :
      // conserver les montants individuels fiables si disponibles,
      // mais conserver le montant global de l'opération sans jamais inventer sa ventilation.
      const sourceKey = `grouped-op:${op.id}`;
      if (seenSourceKeys.has(sourceKey)) continue;
      seenSourceKeys.add(sourceKey);
      resolvedContracts.forEach((c) => matchedContractIdsInRun.add(c.id));

      const hasAlreadyAssignedContract = resolvedContracts.some((c) =>
        assignedContracts.has(c.id)
      );
      const isRectificativeReferenceOnly =
        nature === 'Rectificatif' &&
        (Boolean(op.rectifiesOperationId) || hasAlreadyAssignedContract);

      const allContractsVerified = eligibilities.every((e) => e.eligibility.eligible);
      const sumNet =
        !isRectificativeReferenceOnly && allContractsVerified
          ? eligibilities.reduce((s, e) => s + (e.contract.netPremiumFcfa ?? 0), 0)
          : null;
      const sumAcc =
        !isRectificativeReferenceOnly && allContractsVerified
          ? eligibilities.reduce((s, e) => s + (e.contract.accessoriesFcfa ?? 0), 0)
          : null;
      const sumTtc =
        !isRectificativeReferenceOnly && allContractsVerified
          ? eligibilities.reduce((s, e) => s + (e.contract.ttcPremiumFcfa ?? 0), 0)
          : null;
      const sumComm =
        !isRectificativeReferenceOnly && allContractsVerified
          ? eligibilities.reduce(
              (s, e) => s + (e.eligibility.commissionCalculatedFcfa ?? 0),
              0
            )
          : null;

      lines.push({
        id: `line-${sourceKey}`,
        sourceKey,
        lineKind: 'grouped',
        emissionState: 'mouvement_enregistre',
        contractIds: resolvedContracts.map((c) => c.id),
        contractReferences: resolvedContracts.map((c) => c.reference),
        operationIds: [op.id],
        claimIds: [],
        pieceNumbers: [op.pieceNumber],
        rectifiesOperationIds: op.rectifiesOperationId ? [op.rectifiesOperationId] : [],
        label: isRectificativeReferenceOnly
          ? `Rectificatif · Lot ${resolvedContracts.length} contrats · ${op.pieceNumber}`
          : `Lot ${resolvedContracts.length} contrats · ${op.pieceNumber}`,
        clientLabel: `${resolvedContracts.length} assurés`,
        operationDate: op.date,
        emissionMode: category === 'Émissions comptant' ? 'Comptant' : 'À terme',
        netPremiumFcfa: sumNet,
        accessoriesFcfa: sumAcc,
        ttcPremiumFcfa: sumTtc,
        debitFcfa: op.debitFcfa,
        creditFcfa: op.creditFcfa,
        commissionCalculatedFcfa: sumComm,
        commissionCalculatedStatus: isRectificativeReferenceOnly
          ? 'absent'
          : allContractsVerified
            ? 'calcule'
            : 'non_ventile',
        commissionCalculatedSource: isRectificativeReferenceOnly
          ? 'reference_informative_exclue_rectificatif'
          : allContractsVerified
            ? 'contrat'
            : 'non_disponible',
        commissionDueFcfa: null,
        commissionDueStatus: 'non_determine',
        commissionDueSource: 'regle_a_confirmer',
        commissionCollectedFcfa: null,
        commissionCollectedStatus: 'non_confirme',
        commissionCollectedSource: 'non_determine',
        commissionAccountEntryFcfa: op.debitFcfa > 0 ? op.debitFcfa : null,
        commissionAccountEntryStatus: op.debitFcfa > 0 ? 'non_ventile' : 'absent',
        commissionAccountEntrySource: 'operation_compte_courant',
        isGlobalUnventilated: true,
        globalNotice: 'Montant global non ventilé',
        isContractReferenceOnly: isRectificativeReferenceOnly,
        contractReferenceNotice: isRectificativeReferenceOnly
          ? 'Références contrats informatives (exclues des totaux du rectificatif)'
          : undefined,
        contractBreakdown: eligibilities.map(({ contract: ct, eligibility }) => ({
          contractId: ct.id,
          reference: ct.reference,
          clientId: ct.clientId,
          clientName: clientMap.get(ct.clientId)?.name ?? 'Client inconnu',
          contractType: ct.type,
          emissionMode: ct.emissionMode,
          contractDate: getContractRefDate(ct),
          netPremiumFcfa: eligibility.eligible ? ct.netPremiumFcfa ?? null : null,
          accessoriesFcfa: eligibility.eligible ? ct.accessoriesFcfa ?? null : null,
          ttcPremiumFcfa: eligibility.eligible ? ct.ttcPremiumFcfa ?? null : null,
          commissionCalculatedFcfa: eligibility.eligible
            ? eligibility.commissionCalculatedFcfa
            : null,
          commissionStatus: eligibility.commissionStatus,
          operationRef: op.pieceNumber,
          isUnventilatedGlobal: true,
          isInformativeOnly:
            isRectificativeReferenceOnly || assignedContracts.has(ct.id),
          informativeBordereauRef: assignedContracts.get(ct.id),
        })),
        observations: isRectificativeReferenceOnly
          ? `Ajustement rectificatif réel · Montant global non ventilé · ${op.observations || op.label}`
          : `Montant global non ventilé · ${op.observations || op.label}`,
      });
    }
  }

  // 2. Evaluate contracts in period for Emissions categories (not already linked in step 1)
  if (category !== 'Règlements' && nature !== 'Rectificatif') {
    const targetMode: ContractEmissionMode =
      category === 'Émissions comptant' ? 'Comptant' : 'À terme';

    for (const ct of periodContracts) {
      if (matchedContractIdsInRun.has(ct.id)) continue;

      const clientName = clientMap.get(ct.clientId)?.name ?? 'Client inconnu';

      // Suspended or expired contracts on the period -> À vérifier
      if (ct.status === 'Suspendu' || ct.status === 'Expiré') {
        anomalies.push({
          id: `anom-ct-susp-${ct.id}`,
          code: 'SUSPENDED_OR_EXPIRED',
          label: `Contrat ${ct.status.toLowerCase()}`,
          reason: `Le contrat ${ct.reference} (${clientName}) a le statut « ${ct.status} » sur la période.`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction:
            'Vérifier s’il s’agit d’une annulation ou quittance en retour ; ne pas inclure silencieusement.',
        });
        continue;
      }

      // Unqualified emissionMode -> À vérifier (never auto-classify!)
      if (!ct.emissionMode || ct.emissionMode === 'À qualifier') {
        // Avoid duplicating if financial ventilation is also missing, OR report clearly in À vérifier
        anomalies.push({
          id: `anom-ct-unqual-${ct.id}`,
          code: 'UNQUALIFIED_EMISSION_MODE',
          label: 'Mode d’émission non qualifié',
          reason: `Le contrat ${ct.reference} (${clientName}) n'a pas encore de mode d'émission qualifié (Comptant / À terme).`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction:
            'Modifier le contrat pour sélectionner Comptant ou À terme après vérification.',
        });

        // Also surface in Ventilation financière requise if historical/incomplete
        const finCheck = evaluateContractFinancialEligibility(ct);
        if (!finCheck.eligible) {
          ventilationGaps.push({
            contractId: ct.id,
            reference: ct.reference,
            clientId: ct.clientId,
            clientName,
            company: ct.company,
            historicalPremiumFcfa: ct.premiumFcfa,
            emissionMode: ct.emissionMode,
            missingFields: finCheck.missingFields,
            unverifiedFields: finCheck.unverifiedFields,
            zeroFields: finCheck.zeroFields,
            reason: finCheck.reason ?? 'Ventilation financière requise.',
          });
        }
        continue;
      }

      // Only contracts matching the selected bordereau category
      if (ct.emissionMode !== targetMode) {
        continue;
      }

      // Check financial ventilation reliability
      const fin = evaluateContractFinancialEligibility(ct);
      if (!fin.eligible) {
        ventilationGaps.push({
          contractId: ct.id,
          reference: ct.reference,
          clientId: ct.clientId,
          clientName,
          company: ct.company,
          historicalPremiumFcfa: ct.premiumFcfa,
          emissionMode: ct.emissionMode,
          missingFields: fin.missingFields,
          unverifiedFields: fin.unverifiedFields,
          zeroFields: fin.zeroFields,
          reason: fin.reason ?? 'Ventilation financière requise.',
        });
        continue;
      }

      // Duplicate check across existing bordereaux
      const existingBrdRef = assignedContracts.get(ct.id);
      if (existingBrdRef) {
        alreadyAssignedItems.push({
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          bordereauRef: existingBrdRef,
        });
        anomalies.push({
          id: `anom-ct-assigned-${ct.id}`,
          code: 'CONTRACT_ALREADY_ASSIGNED',
          label: 'Contrat déjà affecté à un bordereau',
          reason: `Le contrat ${ct.reference} figure déjà dans le bordereau ${existingBrdRef}.`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction: `Consulter le bordereau ${existingBrdRef}.`,
          existingBordereauRef: existingBrdRef,
        });
        continue;
      }

      // If unlinked operations exist on this same company/category/period, suspect uncertain match
      if (unlinkedEmissionOps.length > 0) {
        anomalies.push({
          id: `anom-ct-ambig-${ct.id}`,
          code: 'UNCERTAIN_MATCH',
          label: 'Rapprochement incertain avec opération non rattachée',
          reason: `Le contrat ${ct.reference} est éligible en ${category}, mais ${unlinkedEmissionOps.length} opération(s) sans référence contrat existe(nt) sur le compte courant pour la même période (risque de doublon).`,
          sourceType: 'contract',
          sourceId: ct.id,
          sourceRef: ct.reference,
          secondarySourceId: unlinkedEmissionOps[0].id,
          secondarySourceRef: unlinkedEmissionOps[0].pieceNumber,
          companyKey,
          companyLabel: companyInfo.displayName,
          suggestedAction:
            'Rattacher la référence du contrat à l’opération de compte courant ou confirmer qu’il est indépendant.',
        });
        continue;
      }

      const sourceKey = `ctr:${ct.id}`;
      if (seenSourceKeys.has(sourceKey)) continue;
      seenSourceKeys.add(sourceKey);

      lines.push({
        id: `line-${sourceKey}`,
        sourceKey,
        lineKind: 'contract_only',
        emissionState: hasAttachedCurrentAccount
          ? 'mouvement_en_attente'
          : 'emission_enregistree',
        contractIds: [ct.id],
        contractReferences: [ct.reference],
        operationIds: [],
        claimIds: [],
        pieceNumbers: [],
        rectifiesOperationIds: [],
        label: `${ct.type} — ${ct.reference}`,
        clientLabel: clientName,
        contractDate: getContractRefDate(ct),
        emissionMode: ct.emissionMode,
        netPremiumFcfa: ct.netPremiumFcfa ?? null,
        accessoriesFcfa: ct.accessoriesFcfa ?? null,
        ttcPremiumFcfa: ct.ttcPremiumFcfa ?? null,
        debitFcfa: 0,
        creditFcfa: 0,
        commissionCalculatedFcfa: fin.commissionCalculatedFcfa,
        commissionCalculatedStatus: fin.commissionStatus,
        commissionCalculatedSource: 'contrat',
        commissionDueFcfa: null,
        commissionDueStatus: 'non_determine',
        commissionDueSource: 'regle_a_confirmer',
        commissionCollectedFcfa: null,
        commissionCollectedStatus: 'non_confirme',
        commissionCollectedSource: 'non_determine',
        commissionAccountEntryFcfa: null,
        commissionAccountEntryStatus: 'absent',
        commissionAccountEntrySource: hasAttachedCurrentAccount
          ? 'mouvement_en_attente'
          : 'sans_compte_courant',
        isGlobalUnventilated: false,
        contractBreakdown: [
          {
            contractId: ct.id,
            reference: ct.reference,
            clientId: ct.clientId,
            clientName,
            contractType: ct.type,
            emissionMode: ct.emissionMode,
            contractDate: getContractRefDate(ct),
            netPremiumFcfa: ct.netPremiumFcfa ?? null,
            accessoriesFcfa: ct.accessoriesFcfa ?? null,
            ttcPremiumFcfa: ct.ttcPremiumFcfa ?? null,
            commissionCalculatedFcfa: fin.commissionCalculatedFcfa,
            commissionStatus: fin.commissionStatus,
            isUnventilatedGlobal: false,
          },
        ],
        observations: hasAttachedCurrentAccount
          ? 'Émission contractuelle enregistrée · Mouvement financier en attente en compte courant'
          : 'Émission contractuelle enregistrée · Sans compte courant rattaché',
      });
    }
  }

  // Reserves summary from linked current account (if any)
  const reservesSummary: BordereauReserveSummary[] = attachedAccount
    ? accountReserves
        .filter((r) => r.accountId === attachedAccount.id && r.status !== 'Résolue')
        .map((r) => ({
          id: r.id,
          operationRef: r.operationRef,
          nature: r.nature,
          amountFcfa: r.amountFcfa,
          status: r.status,
        }))
    : [];

  // Deduplicate anomalies & ventilation gaps by id/contractId
  const uniqueAnomalies = Array.from(
    new Map(anomalies.map((a) => [a.id, a])).values()
  );
  const uniqueGaps = Array.from(
    new Map(ventilationGaps.map((g) => [g.contractId, g])).values()
  );

  const totals = computeBordereauTotals(lines);

  return {
    companyKey,
    companyLabel: companyInfo.displayName,
    category,
    nature,
    accountId: attachedAccount?.id,
    hasAttachedCurrentAccount,
    lines,
    totals,
    anomalies: uniqueAnomalies,
    ventilationGaps: uniqueGaps,
    reservesSummary,
    alreadyAssignedItems,
    existingProvisionalForScope,
    existingValidatedForScope,
  };
}

/**
 * Regroupe des lignes compatibles pour le mode « Vue regroupée » (présentation uniquement).
 * Critères : même compagnie (implicite dans un bordereau), même période, même catégorie,
 * même nature logique / état de rapprochement, et jamais d'éclatement/répartition d'une opération globale.
 */
export function buildGroupedBordereauLines(
  lines: BordereauLine[],
  periodLabel: string
): BordereauLine[] {
  const groups = new Map<string, BordereauLine[]>();

  for (const line of lines) {
    // Une opération globale déjà regroupée, rectificative ou référence informative reste isolée
    if (
      line.isGlobalUnventilated ||
      line.rectifiesOperationIds.length > 0 ||
      line.isContractReferenceOnly
    ) {
      groups.set(`single:${line.id}`, [line]);
      continue;
    }
    const groupKey = `${periodLabel}|${line.lineKind}|${line.emissionState}|${line.emissionMode ?? 'none'}`;
    const existing = groups.get(groupKey) ?? [];
    existing.push(line);
    groups.set(groupKey, existing);
  }

  const result: BordereauLine[] = [];

  for (const [key, items] of groups.entries()) {
    if (items.length === 1) {
      result.push(items[0]);
      continue;
    }

    const contractIds = Array.from(new Set(items.flatMap((i) => i.contractIds)));
    const contractReferences = Array.from(
      new Set(items.flatMap((i) => i.contractReferences))
    );
    const operationIds = Array.from(new Set(items.flatMap((i) => i.operationIds)));
    const claimIds = Array.from(new Set(items.flatMap((i) => i.claimIds)));
    const pieceNumbers = Array.from(new Set(items.flatMap((i) => i.pieceNumbers)));
    const breakdown = items.flatMap((i) => i.contractBreakdown);

    const allHaveNet = items.every(
      (i) => i.netPremiumFcfa !== undefined && i.netPremiumFcfa !== null
    );
    const allHaveAcc = items.every(
      (i) => i.accessoriesFcfa !== undefined && i.accessoriesFcfa !== null
    );
    const allHaveTtc = items.every(
      (i) => i.ttcPremiumFcfa !== undefined && i.ttcPremiumFcfa !== null
    );
    const allHaveCommCalc = items.every(
      (i) =>
        i.commissionCalculatedFcfa !== undefined && i.commissionCalculatedFcfa !== null
    );
    const allHaveCommAccount = items.every(
      (i) =>
        i.commissionAccountEntryFcfa !== undefined &&
        i.commissionAccountEntryFcfa !== null
    );

    const sumNet = allHaveNet
      ? items.reduce((s, i) => s + (i.netPremiumFcfa ?? 0), 0)
      : null;
    const sumAcc = allHaveAcc
      ? items.reduce((s, i) => s + (i.accessoriesFcfa ?? 0), 0)
      : null;
    const sumTtc = allHaveTtc
      ? items.reduce((s, i) => s + (i.ttcPremiumFcfa ?? 0), 0)
      : null;
    const sumCommCalc = allHaveCommCalc
      ? items.reduce((s, i) => s + (i.commissionCalculatedFcfa ?? 0), 0)
      : null;
    const sumCommAccount = allHaveCommAccount
      ? items.reduce((s, i) => s + (i.commissionAccountEntryFcfa ?? 0), 0)
      : null;

    const first = items[0];
    const stateLabel =
      first.emissionState === 'mouvement_enregistre'
        ? 'Mouvements enregistrés'
        : first.emissionState === 'mouvement_en_attente'
          ? 'Mouvements en attente'
          : first.emissionState === 'reglement'
            ? 'Règlements'
            : 'Émissions enregistrées';

    result.push({
      id: `grp-${key}`,
      sourceKey: `grp:${items.map((i) => i.sourceKey).join('+')}`,
      lineKind: 'grouped',
      emissionState: first.emissionState,
      contractIds,
      contractReferences,
      operationIds,
      claimIds,
      pieceNumbers,
      rectifiesOperationIds: [],
      label: `Regroupement (${items.length} éléments · ${stateLabel})`,
      clientLabel:
        contractIds.length > 0
          ? `${contractIds.length} contrat(s) regroupé(s)`
          : `${items.length} opération(s)`,
      contractDate: first.contractDate,
      operationDate: first.operationDate,
      emissionMode: first.emissionMode,
      netPremiumFcfa: sumNet,
      accessoriesFcfa: sumAcc,
      ttcPremiumFcfa: sumTtc,
      debitFcfa: items.reduce((s, i) => s + i.debitFcfa, 0),
      creditFcfa: items.reduce((s, i) => s + i.creditFcfa, 0),
      commissionCalculatedFcfa: sumCommCalc,
      commissionCalculatedStatus: allHaveCommCalc ? 'calcule' : 'absent',
      commissionCalculatedSource: first.commissionCalculatedSource,
      commissionDueFcfa: null,
      commissionDueStatus: 'non_determine',
      commissionDueSource: first.commissionDueSource,
      commissionCollectedFcfa: null,
      commissionCollectedStatus: 'non_confirme',
      commissionCollectedSource: first.commissionCollectedSource,
      commissionAccountEntryFcfa: sumCommAccount,
      commissionAccountEntryStatus: allHaveCommAccount ? 'constate' : 'absent',
      commissionAccountEntrySource: first.commissionAccountEntrySource,
      isGlobalUnventilated: false,
      contractBreakdown: breakdown,
      observations: `Regroupement de présentation uniquement (${periodLabel}) — ${contractReferences.join(', ') || pieceNumbers.join(', ')}`,
    });
  }

  return result;
}

export function generateNextBordereauReference(
  existingBordereaux: Bordereau[],
  category: BordereauCategory,
  companyKey: CanonicalCompanyKey,
  periodStart: string,
  nature: BordereauNature,
  parentRef?: string
): string {
  if (nature === 'Rectificatif' && parentRef) {
    const existingRects = existingBordereaux.filter(
      (b) => b.nature === 'Rectificatif' && b.rectifiesBordereauRef === parentRef
    ).length;
    return `${parentRef}-RECT-${existingRects + 1}`;
  }
  if (nature === 'Complémentaire' && parentRef) {
    const existingComps = existingBordereaux.filter(
      (b) => b.nature === 'Complémentaire' && b.parentBordereauRef === parentRef
    ).length;
    return `${parentRef}-COMP-${existingComps + 1}`;
  }

  const meta = BORDEREAU_CATEGORY_META.find((m) => m.key === category);
  const code = meta?.code ?? 'BRD';
  const parsed = parseFrenchDate(periodStart);
  const periodToken = parsed
    ? `${parsed.getFullYear()}${String(parsed.getMonth() + 1).padStart(2, '0')}`
    : '202611';
  const prefix = `BRD-${code}-${companyKey}-${periodToken}`;
  const matchingCount = existingBordereaux.filter((b) =>
    b.reference.startsWith(prefix)
  ).length;
  const seq = String(matchingCount + 1).padStart(3, '0');
  return `${prefix}-${seq}`;
}

export function getEffectiveBordereauData(bordereau: Bordereau): {
  lines: BordereauLine[];
  totals: BordereauTotals;
  anomalies: BordereauAnomaly[];
  ventilationGaps: FinancialVentilationGap[];
  reservesSummary: BordereauReserveSummary[];
} {
  if (bordereau.status === 'Validé' && bordereau.validatedSnapshot) {
    return {
      lines: bordereau.validatedSnapshot.lines,
      totals: bordereau.validatedSnapshot.totals,
      anomalies: bordereau.validatedSnapshot.anomalies,
      ventilationGaps: bordereau.validatedSnapshot.ventilationGaps,
      reservesSummary: bordereau.validatedSnapshot.reservesSummary,
    };
  }
  return {
    lines: bordereau.lines,
    totals: bordereau.totals,
    anomalies: bordereau.anomalies,
    ventilationGaps: bordereau.ventilationGaps,
    reservesSummary: bordereau.reservesSummary,
  };
}

function formatOptionalAmount(val: number | null | undefined, fallbackLabel = ''): string {
  if (val === undefined || val === null) return fallbackLabel;
  return String(val);
}

export function exportBordereauSyntheticCsv(bordereau: Bordereau): void {
  const effective = getEffectiveBordereauData(bordereau);
  const rows: string[][] = [
    [
      'Référence bordereau',
      'Nature',
      'Statut',
      'Compagnie',
      'Compte courant rattaché',
      'Catégorie CIMA',
      'Période',
      'Règle date contractuelle',
      'Source / État',
      'N° pièce(s)',
      'Référence(s) contrat(s)',
      'Date contrat',
      'Date opération',
      'Mode émission',
      'Prime nette (FCFA)',
      'Accessoires (FCFA)',
      'Prime TTC (FCFA)',
      'Commission calculée (FCFA)',
      'Commission constatée CC (FCFA)',
      'Commission due',
      'Commission encaissée',
      'Débit réel (FCFA)',
      'Crédit réel (FCFA)',
      'Ventilation opération',
      'Observations',
    ],
    ...effective.lines.map((line) => [
      bordereau.reference,
      bordereau.nature,
      bordereau.status,
      bordereau.companyLabel,
      bordereau.hasAttachedCurrentAccount ? 'Oui' : 'Sans compte courant rattaché',
      bordereau.category,
      bordereau.periodLabel,
      bordereau.dateReferenceRule,
      line.emissionState,
      line.pieceNumbers.join(', '),
      line.contractReferences.join(', '),
      line.contractDate ?? '',
      line.operationDate ?? '',
      line.emissionMode ?? '',
      formatOptionalAmount(line.netPremiumFcfa),
      formatOptionalAmount(line.accessoriesFcfa),
      formatOptionalAmount(line.ttcPremiumFcfa),
      formatOptionalAmount(line.commissionCalculatedFcfa),
      formatOptionalAmount(line.commissionAccountEntryFcfa),
      line.commissionDueFcfa != null
        ? String(line.commissionDueFcfa)
        : 'Non déterminé',
      line.commissionCollectedFcfa != null
        ? String(line.commissionCollectedFcfa)
        : 'Non confirmé',
      String(line.debitFcfa),
      String(line.creditFcfa),
      line.isContractReferenceOnly
        ? 'Référence informative (exclue des totaux du rectificatif)'
        : line.isGlobalUnventilated
          ? line.netPremiumFcfa == null || line.ttcPremiumFcfa == null
            ? 'Montant global non ventilé (contrat(s) incomplet(s))'
            : 'Montant global non ventilé'
          : 'Ventilé / unitaire',
      line.observations,
    ]),
    [
      bordereau.reference,
      bordereau.nature,
      bordereau.status,
      bordereau.companyLabel,
      '',
      bordereau.category,
      bordereau.periodLabel,
      '',
      'TOTAUX SÉPARÉS',
      '',
      `${effective.totals.contractsCount} contrat(s)`,
      '',
      '',
      '',
      formatOptionalAmount(effective.totals.totalNetPremiumFcfa),
      formatOptionalAmount(effective.totals.totalAccessoriesFcfa),
      formatOptionalAmount(effective.totals.totalTtcPremiumFcfa),
      formatOptionalAmount(effective.totals.totalCommissionCalculatedFcfa),
      formatOptionalAmount(effective.totals.totalCommissionAccountEntryFcfa),
      effective.totals.totalCommissionDueFcfa != null
        ? String(effective.totals.totalCommissionDueFcfa)
        : 'Non déterminé',
      effective.totals.totalCommissionCollectedFcfa != null
        ? String(effective.totals.totalCommissionCollectedFcfa)
        : 'Non confirmé',
      String(effective.totals.totalDebitFcfa),
      String(effective.totals.totalCreditFcfa),
      effective.totals.hasPartialContractTotals
        ? 'Total partiel — lot non ventilé (données contractuelles incomplètes)'
        : effective.totals.hasUnventilatedOperations
          ? 'Contient opération(s) globale(s) non ventilée(s)'
          : '',
      bordereau.validatedAt
        ? `Validé le ${bordereau.validatedAt} par ${bordereau.validatedBy ?? ''}`
        : 'Document provisoire',
    ],
  ];

  downloadCsvFile(`${bordereau.reference.toLowerCase()}_synthetique.csv`, rows);
}

export function exportBordereauDetailedCsv(bordereau: Bordereau): void {
  const effective = getEffectiveBordereauData(bordereau);
  const rows: string[][] = [
    [
      'Référence bordereau',
      'Statut',
      'Compagnie',
      'Catégorie',
      'Période',
      'Ligne source',
      'Référence contrat',
      'Client',
      'Type contrat',
      'Mode émission',
      'Date contrat',
      'Prime nette contrat (FCFA)',
      'Accessoires contrat (FCFA)',
      'Prime TTC contrat (FCFA)',
      'Commission calculée contrat (FCFA)',
      'Commission constatée CC (FCFA)',
      'Commission due',
      'Commission encaissée',
      'Pièce(s) opération associée(s)',
      'Date opération',
      'Débit opération (FCFA)',
      'Crédit opération (FCFA)',
      'Note ventilation',
    ],
  ];

  for (const line of effective.lines) {
    const dueText =
      line.commissionDueFcfa != null ? String(line.commissionDueFcfa) : 'Non déterminé';
    const collectedText =
      line.commissionCollectedFcfa != null
        ? String(line.commissionCollectedFcfa)
        : 'Non confirmé';

    if (line.contractBreakdown.length === 0) {
      rows.push([
        bordereau.reference,
        bordereau.status,
        bordereau.companyLabel,
        bordereau.category,
        bordereau.periodLabel,
        line.id,
        '',
        line.clientLabel,
        '',
        line.emissionMode ?? '',
        line.contractDate ?? '',
        '',
        '',
        '',
        '',
        formatOptionalAmount(line.commissionAccountEntryFcfa),
        dueText,
        collectedText,
        line.pieceNumbers.join(', '),
        line.operationDate ?? '',
        String(line.debitFcfa),
        String(line.creditFcfa),
        line.isGlobalUnventilated ? 'Montant global non ventilé' : 'Opération sans police',
      ]);
      continue;
    }

    line.contractBreakdown.forEach((item, idx) => {
      const isGlobalSecondary = line.isGlobalUnventilated && idx > 0;
      const isInformative = Boolean(item.isInformativeOnly || line.isContractReferenceOnly);

      const noteParts: string[] = [];
      if (isInformative) {
        const refDetail = item.informativeBordereauRef
          ? ` déjà comptabilisé dans ${item.informativeBordereauRef}`
          : '';
        const ttcInfo =
          item.ttcPremiumFcfa != null ? ` · TTC d'origine ${item.ttcPremiumFcfa} FCFA` : '';
        noteParts.push(
          `Référence contrat informative (${refDetail ? refDetail.trim() + ' — ' : ''}exclue des totaux du rectificatif${ttcInfo})`
        );
      } else if (line.isGlobalUnventilated) {
        noteParts.push(
          line.netPremiumFcfa == null || line.ttcPremiumFcfa == null
            ? 'Total partiel — lot non ventilé (montant global non réparti entre contrats)'
            : 'Montant global non ventilé (non réparti entre contrats)'
        );
      } else {
        noteParts.push('Ventilation contractuelle individuelle');
      }

      rows.push([
        bordereau.reference,
        bordereau.status,
        bordereau.companyLabel,
        bordereau.category,
        bordereau.periodLabel,
        line.id,
        item.reference,
        item.clientName,
        item.contractType,
        item.emissionMode ?? '',
        item.contractDate,
        isInformative ? '' : formatOptionalAmount(item.netPremiumFcfa),
        isInformative ? '' : formatOptionalAmount(item.accessoriesFcfa),
        isInformative ? '' : formatOptionalAmount(item.ttcPremiumFcfa),
        isInformative ? '' : formatOptionalAmount(item.commissionCalculatedFcfa),
        isGlobalSecondary
          ? ''
          : formatOptionalAmount(line.commissionAccountEntryFcfa),
        isGlobalSecondary ? '' : dueText,
        isGlobalSecondary ? '' : collectedText,
        line.pieceNumbers.join(', '),
        line.operationDate ?? '',
        // Pour les opérations globales, n'afficher le mouvement global qu'une fois sans jamais le diviser
        isGlobalSecondary ? '' : String(line.debitFcfa),
        isGlobalSecondary ? '' : String(line.creditFcfa),
        noteParts.join(' · '),
      ]);
    });
  }

  rows.push([
    bordereau.reference,
    bordereau.status,
    bordereau.companyLabel,
    bordereau.category,
    bordereau.periodLabel,
    'TOTAUX SÉPARÉS',
    `${effective.totals.contractsCount} contrat(s)`,
    '',
    '',
    '',
    '',
    formatOptionalAmount(effective.totals.totalNetPremiumFcfa),
    formatOptionalAmount(effective.totals.totalAccessoriesFcfa),
    formatOptionalAmount(effective.totals.totalTtcPremiumFcfa),
    formatOptionalAmount(effective.totals.totalCommissionCalculatedFcfa),
    formatOptionalAmount(effective.totals.totalCommissionAccountEntryFcfa),
    effective.totals.totalCommissionDueFcfa != null
      ? String(effective.totals.totalCommissionDueFcfa)
      : 'Non déterminé',
    effective.totals.totalCommissionCollectedFcfa != null
      ? String(effective.totals.totalCommissionCollectedFcfa)
      : 'Non confirmé',
    `${effective.totals.operationsCount} opération(s)`,
    '',
    String(effective.totals.totalDebitFcfa),
    String(effective.totals.totalCreditFcfa),
    effective.totals.hasPartialContractTotals
      ? 'Total partiel — lot non ventilé (données contractuelles incomplètes)'
      : effective.totals.hasUnventilatedOperations
        ? 'Contient opération(s) globale(s) non ventilée(s)'
        : '',
  ]);

  downloadCsvFile(`${bordereau.reference.toLowerCase()}_detaille.csv`, rows);
}

function buildMonthPeriodForDate(date: Date): {
  id: string;
  label: string;
  periodStart: string;
  periodEnd: string;
} {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const mm = String(month).padStart(2, '0');
  const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, '0');
  return {
    id: `${year}-${mm}`,
    label: `${mm}/${year}`,
    periodStart: `01/${mm}/${year}`,
    periodEnd: `${lastDay}/${mm}/${year}`,
  };
}

export function buildAllAnomaliesForDashboard(params: {
  contracts: Contract[];
  clients: Client[];
  claims: Claim[];
  currentAccounts: CurrentAccount[];
  currentAccountOperations: CurrentAccountOperation[];
  existingBordereaux: Bordereau[];
  accountReserves: AccountReserve[];
}): {
  anomalies: BordereauAnomaly[];
  ventilationGaps: FinancialVentilationGap[];
} {
  const {
    contracts,
    clients,
    claims,
    currentAccounts,
    currentAccountOperations,
    existingBordereaux,
    accountReserves,
  } = params;

  const clientMap = new Map<string, Client>(clients.map((c) => [c.id, c]));
  const { contractMap: assignedContracts } = collectAssignedSources(existingBordereaux);
  const allAnomalies: BordereauAnomaly[] = [];
  const allGaps: FinancialVentilationGap[] = [];

  // 1. Contrats historiques / ventilation financière requise & anomalies statut/mode (toutes périodes)
  for (const ct of contracts) {
    const fin = evaluateContractFinancialEligibility(ct);
    if (!fin.eligible) {
      allGaps.push({
        contractId: ct.id,
        reference: ct.reference,
        clientId: ct.clientId,
        clientName: clientMap.get(ct.clientId)?.name ?? 'Client inconnu',
        company: ct.company,
        historicalPremiumFcfa: ct.premiumFcfa,
        emissionMode: ct.emissionMode,
        missingFields: fin.missingFields,
        unverifiedFields: fin.unverifiedFields,
        zeroFields: fin.zeroFields,
        reason: fin.reason ?? 'Ventilation financière requise.',
      });
    }

    if (assignedContracts.has(ct.id)) {
      continue;
    }

    const companyKey = normalizeCompanyKey(ct.company) ?? 'SUNU';
    if (ct.status === 'Suspendu' || ct.status === 'Expiré') {
      allAnomalies.push({
        id: `dash-susp-${ct.id}`,
        code: 'SUSPENDED_OR_EXPIRED',
        label: `Contrat ${ct.status.toLowerCase()}`,
        reason: `Le contrat ${ct.reference} (${clientMap.get(ct.clientId)?.name ?? 'Client'}) est au statut « ${ct.status} ».`,
        sourceType: 'contract',
        sourceId: ct.id,
        sourceRef: ct.reference,
        companyKey,
        companyLabel: getCanonicalCompanyInfo(companyKey).displayName,
        suggestedAction: 'Vérifier avant toute inclusion en bordereau.',
      });
    } else if (!ct.emissionMode || ct.emissionMode === 'À qualifier') {
      allAnomalies.push({
        id: `dash-unqual-${ct.id}`,
        code: 'UNQUALIFIED_EMISSION_MODE',
        label: 'Mode d’émission à qualifier',
        reason: `Le contrat ${ct.reference} (${ct.company}) n'a pas encore de mode d'émission qualifié (Comptant / À terme).`,
        sourceType: 'contract',
        sourceId: ct.id,
        sourceRef: ct.reference,
        companyKey,
        companyLabel: getCanonicalCompanyInfo(companyKey).displayName,
        suggestedAction: 'Modifier le contrat pour définir Comptant ou À terme.',
      });
    }
  }

  // 2. Collecter toutes les périodes mensuelles contenant des opérations (ou presets mensuels)
  const monthPeriodsMap = new Map<
    string,
    { id: string; label: string; periodStart: string; periodEnd: string }
  >();

  for (const preset of BORDEREAU_PERIOD_PRESETS.slice(0, 2)) {
    const d = parseFrenchDate(preset.periodStart);
    if (d) {
      const mp = buildMonthPeriodForDate(d);
      monthPeriodsMap.set(mp.id, mp);
    }
  }

  for (const op of currentAccountOperations) {
    if (op.isOpeningBalance) continue;
    if (
      op.rubrique !== 'Émissions comptant' &&
      op.rubrique !== 'Émissions à terme' &&
      op.rubrique !== 'Bordereaux des règlements'
    ) {
      continue;
    }
    const d = parseFrenchDate(op.date);
    if (d) {
      const mp = buildMonthPeriodForDate(d);
      monthPeriodsMap.set(mp.id, mp);
    }
  }

  for (const ct of contracts) {
    const dSub = parseFrenchDate(ct.subscriptionDate);
    if (dSub) {
      const mp = buildMonthPeriodForDate(dSub);
      monthPeriodsMap.set(mp.id, mp);
    }
  }

  for (const period of monthPeriodsMap.values()) {
    for (const company of CANONICAL_COMPANIES) {
      for (const cat of BORDEREAU_CATEGORY_META) {
        const res = previewBordereauGeneration({
          companyKey: company.key,
          category: cat.key,
          periodLabel: period.label,
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
          dateReferenceRule: 'subscriptionDate',
          nature: 'Principal',
          contracts,
          clients,
          claims,
          currentAccounts,
          currentAccountOperations,
          existingBordereaux,
          accountReserves,
        });
        for (const anom of res.anomalies) {
          if (anom.code === 'NO_CURRENT_ACCOUNT') continue;
          // Respecter les réservations actives : ne pas remonter comme anomalie une source déjà proprement bordereautée
          if (
            (anom.code === 'OPERATION_ALREADY_ASSIGNED' ||
              anom.code === 'CONTRACT_ALREADY_ASSIGNED') &&
            anom.existingBordereauRef
          ) {
            continue;
          }
          // Dédupliquer avec les diagnostics contrat déjà produits en étape 1
          if (
            anom.id.startsWith('anom-ct-susp-') ||
            anom.id.startsWith('anom-ct-unqual-')
          ) {
            continue;
          }
          allAnomalies.push(anom);
        }
      }
    }
  }

  return {
    anomalies: Array.from(new Map(allAnomalies.map((a) => [a.id, a])).values()),
    ventilationGaps: Array.from(new Map(allGaps.map((g) => [g.contractId, g])).values()),
  };
}
