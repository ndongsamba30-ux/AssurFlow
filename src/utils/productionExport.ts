import ExcelJS from 'exceljs';
import { Client, Contract } from '../types';
import {
  getResolvedContractCommission,
  isContractFinanciallyComplete,
} from './contractFinancials';
import { normalizeAccountCompanyKey } from './currentAccounts';

export type ProductionPeriodMode = 'monthly' | 'quarterly' | 'annual' | 'custom';

export const PRODUCTION_REFERENCE_COLUMNS = [
  'ASSURÉ',
  'POL',
  'N° POLICE',
  "DATE D'EFFET",
  "DATE D'ÉCHÉANCE",
  'PRIME HT',
  'ACCESSOIRES',
  'COMMISSION',
  'PRIME TTC',
  'ASSUREUR',
] as const;

export const FRENCH_MONTHS = [
  { value: 1, label: 'Janvier' },
  { value: 2, label: 'Février' },
  { value: 3, label: 'Mars' },
  { value: 4, label: 'Avril' },
  { value: 5, label: 'Mai' },
  { value: 6, label: 'Juin' },
  { value: 7, label: 'Juillet' },
  { value: 8, label: 'Août' },
  { value: 9, label: 'Septembre' },
  { value: 10, label: 'Octobre' },
  { value: 11, label: 'Novembre' },
  { value: 12, label: 'Décembre' },
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatUtcDateFr(date: Date): string {
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

export function parseFrDateStrict(raw: string): Date | null {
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

export function getMonthDateRange(
  year: number,
  month: number
): { start: string; end: string; label: string } {
  const startDt = new Date(Date.UTC(year, month - 1, 1));
  const endDt = new Date(Date.UTC(year, month, 0));
  const monthName =
    FRENCH_MONTHS.find((m) => m.value === month)?.label ?? pad2(month);
  return {
    start: formatUtcDateFr(startDt),
    end: formatUtcDateFr(endDt),
    label: `${monthName} ${year}`,
  };
}

export function getQuarterDateRange(
  year: number,
  quarter: 1 | 2 | 3 | 4
): { start: string; end: string; label: string } {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = quarter * 3;
  const startDt = new Date(Date.UTC(year, startMonth - 1, 1));
  const endDt = new Date(Date.UTC(year, endMonth, 0));
  return {
    start: formatUtcDateFr(startDt),
    end: formatUtcDateFr(endDt),
    label: `T${quarter} ${year}`,
  };
}

export function getYearDateRange(year: number): {
  start: string;
  end: string;
  label: string;
} {
  return {
    start: `01/01/${year}`,
    end: `31/12/${year}`,
    label: `Année ${year}`,
  };
}

/**
 * Sélection stricte sur la DATE D'EFFET (contract.startDate), bornes incluses.
 */
export function isEffectiveDateInRange(
  effectiveDateStr: string,
  periodStartStr: string,
  periodEndStr: string
): boolean {
  const eff = parseFrDateStrict(effectiveDateStr);
  const start = parseFrDateStrict(periodStartStr);
  const end = parseFrDateStrict(periodEndStr);
  if (!eff || !start || !end) return false;
  return eff.getTime() >= start.getTime() && eff.getTime() <= end.getTime();
}

export interface ProductionExportRow {
  contractId: string;
  insuredName: string;
  policyType: string;
  policyNumber: string;
  effectiveDate: string;
  expiryDate: string;
  netPremiumFcfa: number | null;
  accessoriesFcfa: number | null;
  commissionFcfa: number | null;
  ttcPremiumFcfa: number | null;
  insurerName: string;
  emissionMode: string;
  commissionRatePercent: number | null;
  isFinanciallyComplete: boolean;
  historicalPremiumFcfa: number | null;
  completenessNote: string;
}

export interface ProductionCompanySummary {
  insurerName: string;
  totalContracts: number;
  completeContracts: number;
  incompleteContracts: number;
  totalNetPremiumFcfa: number;
  totalAccessoriesFcfa: number;
  totalCommissionFcfa: number;
  totalTtcPremiumFcfa: number;
  effectiveRatePercent: number | null;
}

export interface ProductionExportPreview {
  validPeriod: boolean;
  periodError?: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  companyFilter: string;
  typeFilter: string;
  rows: ProductionExportRow[];
  companySummaries: ProductionCompanySummary[];
  completeCount: number;
  incompleteCount: number;
  totalNetPremiumFcfa: number;
  totalAccessoriesFcfa: number;
  totalCommissionFcfa: number;
  totalTtcPremiumFcfa: number;
}

export function buildProductionExportPreview(params: {
  contracts: Contract[];
  clients: Client[];
  startDate: string;
  endDate: string;
  periodLabel?: string;
  companyFilter: string; // 'ALL' ou nom exact de la compagnie
  typeFilter: string; // 'ALL' ou nom exact du type d'assurance
}): ProductionExportPreview {
  const startDt = parseFrDateStrict(params.startDate);
  const endDt = parseFrDateStrict(params.endDate);

  if (!startDt || !endDt) {
    return {
      validPeriod: false,
      periodError: 'Veuillez saisir des dates valides au format JJ/MM/AAAA.',
      periodStart: params.startDate,
      periodEnd: params.endDate,
      periodLabel: params.periodLabel ?? `${params.startDate} – ${params.endDate}`,
      companyFilter: params.companyFilter,
      typeFilter: params.typeFilter,
      rows: [],
      companySummaries: [],
      completeCount: 0,
      incompleteCount: 0,
      totalNetPremiumFcfa: 0,
      totalAccessoriesFcfa: 0,
      totalCommissionFcfa: 0,
      totalTtcPremiumFcfa: 0,
    };
  }

  if (startDt.getTime() > endDt.getTime()) {
    return {
      validPeriod: false,
      periodError: 'La date de début doit être antérieure ou égale à la date de fin.',
      periodStart: params.startDate,
      periodEnd: params.endDate,
      periodLabel: params.periodLabel ?? `${params.startDate} – ${params.endDate}`,
      companyFilter: params.companyFilter,
      typeFilter: params.typeFilter,
      rows: [],
      companySummaries: [],
      completeCount: 0,
      incompleteCount: 0,
      totalNetPremiumFcfa: 0,
      totalAccessoriesFcfa: 0,
      totalCommissionFcfa: 0,
      totalTtcPremiumFcfa: 0,
    };
  }

  const clientMap = new Map(params.clients.map((c) => [c.id, c.name]));

  const normalizedCompanyFilter =
    params.companyFilter === 'ALL'
      ? null
      : normalizeAccountCompanyKey(params.companyFilter);

  const matchingContracts = params.contracts
    .filter((ct) => {
      if (!isEffectiveDateInRange(ct.startDate, params.startDate, params.endDate)) {
        return false;
      }
      if (
        normalizedCompanyFilter !== null &&
        normalizeAccountCompanyKey(ct.company) !== normalizedCompanyFilter
      ) {
        return false;
      }
      if (params.typeFilter !== 'ALL' && ct.type !== params.typeFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const da = parseFrDateStrict(a.startDate)?.getTime() ?? 0;
      const db = parseFrDateStrict(b.startDate)?.getTime() ?? 0;
      if (da !== db) return da - db;
      return a.reference.localeCompare(b.reference);
    });

  const rows: ProductionExportRow[] = matchingContracts.map((ct) => {
    const complete = isContractFinanciallyComplete(ct);
    const commission = complete ? getResolvedContractCommission(ct) : null;
    return {
      contractId: ct.id,
      insuredName: clientMap.get(ct.clientId) ?? 'Client non identifié',
      policyType: ct.type,
      policyNumber: ct.reference,
      effectiveDate: ct.startDate,
      expiryDate: ct.endDate,
      netPremiumFcfa: complete ? (ct.netPremiumFcfa ?? null) : null,
      accessoriesFcfa: complete ? (ct.accessoriesFcfa ?? null) : null,
      commissionFcfa: complete ? commission : null,
      ttcPremiumFcfa: complete ? (ct.ttcPremiumFcfa ?? null) : null,
      insurerName: ct.company,
      emissionMode: ct.emissionMode ?? 'Non renseigné',
      commissionRatePercent: complete ? (ct.commissionRatePercent ?? null) : null,
      isFinanciallyComplete: complete,
      historicalPremiumFcfa: complete ? null : ct.premiumFcfa,
      completenessNote: complete
        ? 'Complet (vérifié)'
        : 'Contrat historique incomplet (à ventiler — exclu des totaux)',
    };
  });

  const byCompany = new Map<string, ProductionCompanySummary>();
  let completeCount = 0;
  let incompleteCount = 0;
  let totalNetPremiumFcfa = 0;
  let totalAccessoriesFcfa = 0;
  let totalCommissionFcfa = 0;
  let totalTtcPremiumFcfa = 0;

  for (const row of rows) {
    const existing = byCompany.get(row.insurerName) ?? {
      insurerName: row.insurerName,
      totalContracts: 0,
      completeContracts: 0,
      incompleteContracts: 0,
      totalNetPremiumFcfa: 0,
      totalAccessoriesFcfa: 0,
      totalCommissionFcfa: 0,
      totalTtcPremiumFcfa: 0,
      effectiveRatePercent: null,
    };

    existing.totalContracts += 1;

    if (row.isFinanciallyComplete) {
      completeCount += 1;
      existing.completeContracts += 1;
      const net = row.netPremiumFcfa ?? 0;
      const acc = row.accessoriesFcfa ?? 0;
      const comm = row.commissionFcfa ?? 0;
      const ttc = row.ttcPremiumFcfa ?? 0;

      existing.totalNetPremiumFcfa += net;
      existing.totalAccessoriesFcfa += acc;
      existing.totalCommissionFcfa += comm;
      existing.totalTtcPremiumFcfa += ttc;

      totalNetPremiumFcfa += net;
      totalAccessoriesFcfa += acc;
      totalCommissionFcfa += comm;
      totalTtcPremiumFcfa += ttc;
    } else {
      incompleteCount += 1;
      existing.incompleteContracts += 1;
    }

    byCompany.set(row.insurerName, existing);
  }

  const companySummaries = Array.from(byCompany.values())
    .map((s) => ({
      ...s,
      effectiveRatePercent:
        s.totalNetPremiumFcfa > 0
          ? Number(((s.totalCommissionFcfa / s.totalNetPremiumFcfa) * 100).toFixed(2))
          : null,
    }))
    .sort((a, b) => a.insurerName.localeCompare(b.insurerName));

  return {
    validPeriod: true,
    periodStart: params.startDate,
    periodEnd: params.endDate,
    periodLabel: params.periodLabel ?? `${params.startDate} – ${params.endDate}`,
    companyFilter: params.companyFilter,
    typeFilter: params.typeFilter,
    rows,
    companySummaries,
    completeCount,
    incompleteCount,
    totalNetPremiumFcfa,
    totalAccessoriesFcfa,
    totalCommissionFcfa,
    totalTtcPremiumFcfa,
  };
}

function applyHeaderRowStyle(row: ExcelJS.Row, colCount: number): void {
  row.height = 24;
  for (let i = 1; i <= colCount; i += 1) {
    const cell = row.getCell(i);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Calibri' };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F2547' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: i >= 6 && i <= 9 ? 'right' : 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F2547' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }
}

function applyCellThinBorders(row: ExcelJS.Row, colCount: number, fillArgb?: string): void {
  for (let i = 1; i <= colCount; i += 1) {
    const cell = row.getCell(i);
    if (fillArgb) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: fillArgb },
      };
    }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  }
}

function toExcelDateValue(dateStr: string): Date | string {
  return parseFrDateStrict(dateStr) ?? dateStr;
}

export function buildProductionWorkbook(
  preview: ProductionExportPreview,
  cabinetName: string
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = cabinetName;
  wb.created = new Date();

  const companyLabel =
    preview.companyFilter === 'ALL' ? 'Toutes les compagnies' : preview.companyFilter;
  const typeLabel =
    preview.typeFilter === 'ALL' ? 'Tous les types' : preview.typeFilter;

  // =========================================================================
  // ONGLET 1 : Bordereau global (colonnes exactes de référence)
  // =========================================================================
  const wsGlobal = wb.addWorksheet('Bordereau global');
  wsGlobal.views = [{ state: 'frozen', ySplit: 6 }];

  wsGlobal.getCell('A1').value = `${cabinetName} — Bordereau de production globale`;
  wsGlobal.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0F2547' } };
  wsGlobal.getCell('A2').value = `Période (Date d'effet) : ${preview.periodStart} au ${preview.periodEnd} (${preview.periodLabel}) · Compagnie : ${companyLabel} · Type : ${typeLabel}`;
  wsGlobal.getCell('A2').font = { size: 10, color: { argb: 'FF334155' } };
  wsGlobal.getCell('A3').value = `Règle de sélection : date d'effet du contrat · Commission = (Prime nette × Taux) + Accessoires · Devise : FCFA`;
  wsGlobal.getCell('A3').font = { italic: true, size: 9, color: { argb: 'FF475569' } };
  wsGlobal.getCell('A4').value =
    preview.incompleteCount > 0
      ? `Avertissement : ${preview.incompleteCount} contrat(s) historique(s) incomplet(s) inclus dans la liste sans montants ventilés et exclu(s) des totaux fiables.`
      : `Portefeuille complet : ${preview.completeCount} contrat(s) vérifié(s) inclus dans les totaux.`;
  wsGlobal.getCell('A4').font = {
    bold: preview.incompleteCount > 0,
    size: 9,
    color: { argb: preview.incompleteCount > 0 ? 'FFB45309' : 'FF15803D' },
  };

  const globalHeaderRowIdx = 6;
  const globalHeaderRow = wsGlobal.getRow(globalHeaderRowIdx);
  PRODUCTION_REFERENCE_COLUMNS.forEach((col, idx) => {
    globalHeaderRow.getCell(idx + 1).value = col;
  });
  applyHeaderRowStyle(globalHeaderRow, 10);
  wsGlobal.autoFilter = {
    from: { row: globalHeaderRowIdx, column: 1 },
    to: { row: globalHeaderRowIdx, column: 10 },
  };

  let gRowIdx = globalHeaderRowIdx + 1;
  for (const r of preview.rows) {
    const row = wsGlobal.getRow(gRowIdx);
    row.getCell(1).value = r.insuredName;
    row.getCell(2).value = r.policyType;
    row.getCell(3).value = r.policyNumber;
    row.getCell(4).value = toExcelDateValue(r.effectiveDate);
    row.getCell(4).numFmt = 'dd/mm/yyyy';
    row.getCell(5).value = toExcelDateValue(r.expiryDate);
    row.getCell(5).numFmt = 'dd/mm/yyyy';

    row.getCell(6).value = r.netPremiumFcfa;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = r.accessoriesFcfa;
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).value = r.commissionFcfa;
    row.getCell(8).numFmt = '#,##0';
    row.getCell(9).value = r.ttcPremiumFcfa;
    row.getCell(9).numFmt = '#,##0';
    row.getCell(10).value = r.insurerName;

    for (let c = 6; c <= 9; c += 1) {
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    applyCellThinBorders(row, 10, r.isFinanciallyComplete ? undefined : 'FFFEF3C7');
    gRowIdx += 1;
  }

  const gTotalRow = wsGlobal.getRow(gRowIdx);
  gTotalRow.height = 22;
  gTotalRow.getCell(1).value = `TOTAL FIABLE (${preview.completeCount} contrat${preview.completeCount > 1 ? 's' : ''} complet${preview.completeCount > 1 ? 's' : ''})`;
  gTotalRow.getCell(6).value = preview.totalNetPremiumFcfa;
  gTotalRow.getCell(7).value = preview.totalAccessoriesFcfa;
  gTotalRow.getCell(8).value = preview.totalCommissionFcfa;
  gTotalRow.getCell(9).value = preview.totalTtcPremiumFcfa;
  for (let c = 1; c <= 10; c += 1) {
    const cell = gTotalRow.getCell(c);
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F2547' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F2547' } },
      bottom: { style: 'double', color: { argb: 'FF0F2547' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    if (c >= 6 && c <= 9) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  }

  wsGlobal.columns = [
    { width: 28 },
    { width: 22 },
    { width: 22 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 24 },
  ];

  // =========================================================================
  // ONGLET 2 : Synthèse par compagnie
  // =========================================================================
  const wsSummary = wb.addWorksheet('Synthèse par compagnie');
  wsSummary.views = [{ state: 'frozen', ySplit: 5 }];

  wsSummary.getCell('A1').value = `${cabinetName} — Synthèse des bordereaux par compagnie`;
  wsSummary.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0F2547' } };
  wsSummary.getCell('A2').value = `Période (Date d'effet) : ${preview.periodStart} au ${preview.periodEnd} · Type : ${typeLabel} · Devise : FCFA`;
  wsSummary.getCell('A2').font = { size: 10, color: { argb: 'FF334155' } };
  wsSummary.getCell('A3').value = `Totaux calculés uniquement sur les contrats financièrement complets. Les contrats historiques incomplets sont comptés séparément.`;
  wsSummary.getCell('A3').font = { italic: true, size: 9, color: { argb: 'FF475569' } };

  const summaryCols = [
    'ASSUREUR',
    'CONTRATS COMPLETS',
    'CONTRATS INCOMPLETS (EXCL. TOTAUX)',
    'TOTAL PRIME HT',
    'TOTAL ACCESSOIRES',
    'TOTAL COMMISSION',
    'TOTAL PRIME TTC',
    'TAUX EFFECTIF COMM. / HT (%)',
  ];
  const sHeaderRowIdx = 5;
  const sHeaderRow = wsSummary.getRow(sHeaderRowIdx);
  summaryCols.forEach((col, idx) => {
    sHeaderRow.getCell(idx + 1).value = col;
  });
  applyHeaderRowStyle(sHeaderRow, 8);
  for (let c = 2; c <= 8; c += 1) {
    sHeaderRow.getCell(c).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
  }
  wsSummary.autoFilter = {
    from: { row: sHeaderRowIdx, column: 1 },
    to: { row: sHeaderRowIdx, column: 8 },
  };

  let sRowIdx = sHeaderRowIdx + 1;
  for (const s of preview.companySummaries) {
    const row = wsSummary.getRow(sRowIdx);
    row.getCell(1).value = s.insurerName;
    row.getCell(2).value = s.completeContracts;
    row.getCell(2).numFmt = '#,##0';
    row.getCell(3).value = s.incompleteContracts;
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).value = s.totalNetPremiumFcfa;
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).value = s.totalAccessoriesFcfa;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).value = s.totalCommissionFcfa;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = s.totalTtcPremiumFcfa;
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).value = s.effectiveRatePercent !== null ? s.effectiveRatePercent / 100 : null;
    row.getCell(8).numFmt = '0.00%';
    for (let c = 2; c <= 8; c += 1) {
      row.getCell(c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    applyCellThinBorders(row, 8);
    sRowIdx += 1;
  }

  const sTotalRow = wsSummary.getRow(sRowIdx);
  sTotalRow.height = 22;
  sTotalRow.getCell(1).value = 'TOTAL GÉNÉRAL';
  sTotalRow.getCell(2).value = preview.completeCount;
  sTotalRow.getCell(3).value = preview.incompleteCount;
  sTotalRow.getCell(4).value = preview.totalNetPremiumFcfa;
  sTotalRow.getCell(5).value = preview.totalAccessoriesFcfa;
  sTotalRow.getCell(6).value = preview.totalCommissionFcfa;
  sTotalRow.getCell(7).value = preview.totalTtcPremiumFcfa;
  sTotalRow.getCell(8).value =
    preview.totalNetPremiumFcfa > 0
      ? preview.totalCommissionFcfa / preview.totalNetPremiumFcfa
      : null;

  for (let c = 1; c <= 8; c += 1) {
    const cell = sTotalRow.getCell(c);
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F2547' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F2547' } },
      bottom: { style: 'double', color: { argb: 'FF0F2547' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    if (c >= 2 && c <= 7) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else if (c === 8) {
      cell.numFmt = '0.00%';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  }

  wsSummary.columns = [
    { width: 26 },
    { width: 18 },
    { width: 24 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 22 },
  ];

  // =========================================================================
  // ONGLET 3 : Détail des contrats
  // =========================================================================
  const wsDetail = wb.addWorksheet('Détail des contrats');
  wsDetail.views = [{ state: 'frozen', ySplit: 5 }];

  wsDetail.getCell('A1').value = `${cabinetName} — Détail complet des contrats exportés`;
  wsDetail.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0F2547' } };
  wsDetail.getCell('A2').value = `Période (Date d'effet) : ${preview.periodStart} au ${preview.periodEnd} · Compagnie : ${companyLabel} · Type : ${typeLabel}`;
  wsDetail.getCell('A2').font = { size: 10, color: { argb: 'FF334155' } };
  wsDetail.getCell('A3').value = `Inclut le mode d'émission, le taux de commission et le signalement des contrats historiques incomplets (exclus des totaux).`;
  wsDetail.getCell('A3').font = { italic: true, size: 9, color: { argb: 'FF475569' } };

  const detailCols = [
    ...PRODUCTION_REFERENCE_COLUMNS,
    "MODE D'ÉMISSION",
    'TAUX COMM. (%)',
    'STATUT FINANCIER',
    'PRIME HIST. NON VENTILÉE (FCFA)',
    'OBSERVATION',
  ];
  const dHeaderRowIdx = 5;
  const dHeaderRow = wsDetail.getRow(dHeaderRowIdx);
  detailCols.forEach((col, idx) => {
    dHeaderRow.getCell(idx + 1).value = col;
  });
  applyHeaderRowStyle(dHeaderRow, detailCols.length);
  dHeaderRow.getCell(12).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
  dHeaderRow.getCell(14).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
  wsDetail.autoFilter = {
    from: { row: dHeaderRowIdx, column: 1 },
    to: { row: dHeaderRowIdx, column: detailCols.length },
  };

  let dRowIdx = dHeaderRowIdx + 1;
  for (const r of preview.rows) {
    const row = wsDetail.getRow(dRowIdx);
    row.getCell(1).value = r.insuredName;
    row.getCell(2).value = r.policyType;
    row.getCell(3).value = r.policyNumber;
    row.getCell(4).value = toExcelDateValue(r.effectiveDate);
    row.getCell(4).numFmt = 'dd/mm/yyyy';
    row.getCell(5).value = toExcelDateValue(r.expiryDate);
    row.getCell(5).numFmt = 'dd/mm/yyyy';
    row.getCell(6).value = r.netPremiumFcfa;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).value = r.accessoriesFcfa;
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).value = r.commissionFcfa;
    row.getCell(8).numFmt = '#,##0';
    row.getCell(9).value = r.ttcPremiumFcfa;
    row.getCell(9).numFmt = '#,##0';
    row.getCell(10).value = r.insurerName;
    row.getCell(11).value = r.emissionMode;
    row.getCell(12).value =
      r.commissionRatePercent !== null ? r.commissionRatePercent / 100 : null;
    row.getCell(12).numFmt = '0.00%';
    row.getCell(13).value = r.isFinanciallyComplete ? 'Complet' : 'Incomplet (à ventiler)';
    row.getCell(14).value = r.historicalPremiumFcfa;
    row.getCell(14).numFmt = '#,##0';
    row.getCell(15).value = r.completenessNote;

    for (const numCol of [6, 7, 8, 9, 12, 14]) {
      row.getCell(numCol).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    applyCellThinBorders(
      row,
      detailCols.length,
      r.isFinanciallyComplete ? undefined : 'FFFEF3C7'
    );
    dRowIdx += 1;
  }

  wsDetail.columns = [
    { width: 28 },
    { width: 22 },
    { width: 22 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 24 },
    { width: 16 },
    { width: 15 },
    { width: 24 },
    { width: 24 },
    { width: 42 },
  ];

  return wb;
}

export async function downloadWorkbookXlsx(
  wb: ExcelJS.Workbook,
  filename: string
): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportProductionExcel(
  preview: ProductionExportPreview,
  cabinetName: string
): Promise<string> {
  const wb = buildProductionWorkbook(preview, cabinetName);
  const compSlug =
    preview.companyFilter === 'ALL'
      ? 'toutes_compagnies'
      : preview.companyFilter
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '');
  const periodSlug = `${preview.periodStart.replace(/\//g, '-')}_au_${preview.periodEnd.replace(/\//g, '-')}`;
  const filename = `assurflow_bordereau_${compSlug}_${periodSlug}.xlsx`;
  await downloadWorkbookXlsx(wb, filename);
  return filename;
}
