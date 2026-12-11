import { Contract, ContractStatus, ContractType, InsuranceTypeItem, RenewalStatus } from '../types';

/**
 * Taux de commission de référence communiqués par Inclusive Guarantee Sénégal.
 * Ces taux constituent une référence métier initiale et modifiable :
 * ils ne sont ni universels à toutes les compagnies ni réglementaires (Code CIMA).
 */
export const IG_REFERENCE_COMMISSION_RATES: Record<string, number> = {
  Automobile: 20,
  Santé: 16,
  Habitation: 25,
  'Multirisque pro': 20,
  'Responsabilité civile': 20,
};

function parseFrDateUtc(raw: string): Date | null {
  const match = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function computeDaysRemaining(
  endDateStr: string,
  refDateStr = '02/12/2026'
): number {
  const endDt = parseFrDateUtc(endDateStr);
  const refDt = parseFrDateUtc(refDateStr);
  if (!endDt || !refDt) return 365;
  return Math.round((endDt.getTime() - refDt.getTime()) / 86400000);
}

export function resolveContractStatus(
  endDateStr: string,
  currentStatus?: ContractStatus,
  renewalStatus?: RenewalStatus,
  refDateStr = '02/12/2026'
): ContractStatus {
  if (currentStatus === 'Suspendu') return 'Suspendu';
  const days = computeDaysRemaining(endDateStr, refDateStr);
  if (days < 0) return 'Expiré';
  if (days <= 30 && renewalStatus !== 'Renouvelé') return 'À renouveler';
  return 'Actif';
}

export function getReferenceCommissionRate(
  type: ContractType,
  dynamicTypes?: InsuranceTypeItem[],
  companyId?: string | null
): number | null {
  if (dynamicTypes && dynamicTypes.length > 0) {
    const normalized = type.trim().toLowerCase();
    const companySpecific = companyId
      ? dynamicTypes.find(
          (t) =>
            t.companyId === companyId && t.name.trim().toLowerCase() === normalized
        )
      : undefined;
    if (companySpecific && typeof companySpecific.referenceCommissionRatePercent === 'number') {
      return companySpecific.referenceCommissionRatePercent;
    }
    const general = dynamicTypes.find(
      (t) => t.companyId === null && t.name.trim().toLowerCase() === normalized
    );
    if (general && typeof general.referenceCommissionRatePercent === 'number') {
      return general.referenceCommissionRatePercent;
    }
  }
  const rate = IG_REFERENCE_COMMISSION_RATES[type];
  return typeof rate === 'number' ? rate : null;
}

export function parseFcfaInput(raw: string): number | null {
  const cleaned = raw.replace(/[\s\u00A0\u202F]/g, '');
  if (!cleaned) return null;
  if (/^\d+$/.test(cleaned)) {
    const val = Number(cleaned);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  const normalized = cleaned.replace(',', '.');
  if (/^\d+\.\d+$/.test(normalized)) {
    const val = Number(normalized);
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
  }
  return null;
}

export function parseRateInput(raw: string): number | null {
  const cleaned = raw.replace(/[\s\u00A0\u202F%]/g, '').replace(',', '.');
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val < 0 || val > 100) return null;
  return val;
}

/**
 * Calcule la commission selon la règle confirmée :
 * Commission = (Prime nette × Taux de commission) + Accessoires
 * Retourne null si au moins l'une des trois données est absente ou invalide.
 * La prime TTC n'entre jamais dans ce calcul.
 */
export function calculateContractCommission(
  netPremiumFcfa: number | null | undefined,
  accessoriesFcfa: number | null | undefined,
  commissionRatePercent: number | null | undefined
): number | null {
  if (
    netPremiumFcfa === null ||
    netPremiumFcfa === undefined ||
    accessoriesFcfa === null ||
    accessoriesFcfa === undefined ||
    commissionRatePercent === null ||
    commissionRatePercent === undefined
  ) {
    return null;
  }

  if (
    !Number.isFinite(netPremiumFcfa) ||
    !Number.isFinite(accessoriesFcfa) ||
    !Number.isFinite(commissionRatePercent)
  ) {
    return null;
  }

  if (netPremiumFcfa < 0 || accessoriesFcfa < 0 || commissionRatePercent < 0) {
    return null;
  }

  return Math.round(netPremiumFcfa * (commissionRatePercent / 100) + accessoriesFcfa);
}

export function hasStructuredFinancials(contract: Partial<Contract>): boolean {
  return (
    contract.netPremiumFcfa != null ||
    contract.accessoriesFcfa != null ||
    contract.ttcPremiumFcfa != null ||
    contract.commissionRatePercent != null ||
    contract.commissionAmountFcfa != null
  );
}

export function isContractFinanciallyComplete(contract: Partial<Contract>): boolean {
  return (
    contract.netPremiumFcfa != null &&
    contract.accessoriesFcfa != null &&
    contract.ttcPremiumFcfa != null &&
    contract.commissionRatePercent != null
  );
}

export function getResolvedContractCommission(contract: Partial<Contract>): number | null {
  if (
    contract.netPremiumFcfa != null &&
    contract.accessoriesFcfa != null &&
    contract.commissionRatePercent != null
  ) {
    return calculateContractCommission(
      contract.netPremiumFcfa,
      contract.accessoriesFcfa,
      contract.commissionRatePercent
    );
  }
  return null;
}

export function resolveCommissionRateSource(
  type: ContractType,
  ratePercent: number | null,
  dynamicTypes?: InsuranceTypeItem[],
  companyId?: string | null
): 'Référence IG Sénégal' | 'Saisie manuelle' | undefined {
  if (ratePercent === null) return undefined;
  const refRate = getReferenceCommissionRate(type, dynamicTypes, companyId);
  if (refRate !== null && Math.abs(refRate - ratePercent) < 0.0001) {
    return 'Référence IG Sénégal';
  }
  return 'Saisie manuelle';
}

export function formatRatePercent(rate: number): string {
  return `${Number.isInteger(rate) ? rate : rate.toFixed(2).replace(/\.?0+$/, '').replace('.', ',')} %`;
}
