import ExcelJS from 'exceljs';
import {
  AccountStatementModel,
  StackedMonthlyStatement,
} from './currentAccounts';
import { downloadWorkbookXlsx, parseFrDateStrict } from './productionExport';

function applyHeaderRow(
  row: ExcelJS.Row,
  colCount: number,
  rightAlignedCols: number[]
): void {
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
      horizontal: rightAlignedCols.includes(i) ? 'right' : 'left',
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

function applyBorders(row: ExcelJS.Row, colCount: number, fillArgb?: string): void {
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
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }
}

function writeSingleStatementBlock(params: {
  ws: ExcelJS.Worksheet;
  startRow: number;
  company: string;
  monthBadge: string;
  headerPeriodText: string;
  statement: AccountStatementModel;
}): number {
  const { ws, startRow, company, monthBadge, headerPeriodText, statement } = params;
  const { rows } = statement;

  ws.getCell(startRow, 1).value = `COMPAGNIE : ${company.toUpperCase()}`;
  ws.getCell(startRow, 1).font = { bold: true, size: 11, name: 'Calibri' };
  ws.getCell(startRow, 3).value = monthBadge;
  ws.getCell(startRow, 3).font = { bold: true, size: 11, name: 'Calibri' };
  ws.getCell(startRow, 3).alignment = { horizontal: 'center', vertical: 'middle' };

  const titleRow = startRow + 2;
  ws.mergeCells(titleRow, 1, titleRow, 5);
  ws.getCell(titleRow, 1).value = `COMPTE COURANT ASSURANCE ${company.toUpperCase()}`;
  ws.getCell(titleRow, 1).font = {
    bold: true,
    size: 12,
    color: { argb: 'FF0F2547' },
    name: 'Calibri',
  };
  ws.getCell(titleRow, 1).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(titleRow).height = 24;

  const periodRow = startRow + 3;
  ws.mergeCells(periodRow, 1, periodRow, 5);
  ws.getCell(periodRow, 1).value = headerPeriodText;
  ws.getCell(periodRow, 1).font = {
    bold: true,
    size: 10,
    color: { argb: 'FF0F2547' },
    name: 'Calibri',
  };
  ws.getCell(periodRow, 1).alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(periodRow).height = 20;

  const headers = ['LIBELLÉ', 'N° PIÈCE', 'DATE', 'DÉBIT', 'CRÉDIT'];
  const headerRowIdx = startRow + 4;
  const headerRow = ws.getRow(headerRowIdx);
  headers.forEach((h, i) => {
    headerRow.getCell(i + 1).value = h;
  });
  applyHeaderRow(headerRow, 5, [4, 5]);

  let rIdx = headerRowIdx + 1;
  for (const r of rows) {
    const excelRow = ws.getRow(rIdx);
    excelRow.height = 22;
    excelRow.getCell(1).value = r.officialLabel;
    excelRow.getCell(2).value = r.pieceNumberDisplay || '';
    excelRow.getCell(3).value = r.dateDisplay || '';

    const isBoldRow = r.index === 3 || r.index === 8 || r.index === 10;

    excelRow.getCell(4).value = r.debitFcfa ?? 0;
    excelRow.getCell(4).numFmt = '#,##0';
    excelRow.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };

    excelRow.getCell(5).value = r.creditFcfa ?? 0;
    excelRow.getCell(5).numFmt = '#,##0';
    excelRow.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };

    for (let c = 1; c <= 3; c += 1) {
      excelRow.getCell(c).font = {
        bold: isBoldRow,
        size: 10,
        color: {
          argb:
            r.index === 3 || r.index === 8
              ? 'FF006A61'
              : r.index === 10
                ? 'FF0F2547'
                : 'FF0B1C30',
        },
        name: 'Calibri',
      };
      excelRow.getCell(c).alignment = {
        horizontal: c === 1 ? 'left' : 'center',
        vertical: 'middle',
      };
    }

    if (isBoldRow) {
      const valColor = r.index === 10 ? 'FF0F2547' : 'FF006A61';
      excelRow.getCell(4).font = {
        bold: true,
        size: 10,
        color: { argb: valColor },
        name: 'Calibri',
      };
      excelRow.getCell(5).font = {
        bold: true,
        size: 10,
        color: { argb: valColor },
        name: 'Calibri',
      };
    }

    applyBorders(excelRow, 5, r.index === 10 ? 'FFF1F5F9' : undefined);
    rIdx += 1;
  }

  return rIdx;
}

export function buildCurrentAccountWorkbook(params: {
  statement: AccountStatementModel;
  cabinetName: string;
  stackedMonthlyStatements?: StackedMonthlyStatement[];
}): ExcelJS.Workbook {
  const { statement, cabinetName, stackedMonthlyStatements } = params;
  const { account, period, rows } = statement;

  const wb = new ExcelJS.Workbook();
  wb.creator = cabinetName;
  wb.created = new Date();

  // =========================================================================
  // ONGLET 1 : Relevé Compte Courant (modèle exact à 10 rubriques, unique ou empilé par mois)
  // =========================================================================
  const ws = wb.addWorksheet('Relevé Compte Courant');

  let cursorRow = 1;
  if (stackedMonthlyStatements && stackedMonthlyStatements.length > 0) {
    stackedMonthlyStatements.forEach((item, idx) => {
      cursorRow = writeSingleStatementBlock({
        ws,
        startRow: cursorRow,
        company: account.company,
        monthBadge: item.monthLabel,
        headerPeriodText: item.headerPeriodText,
        statement: item.statement,
      });
      if (idx < stackedMonthlyStatements.length - 1) {
        cursorRow += 3;
      }
    });
    cursorRow += 1;
  } else {
    cursorRow = writeSingleStatementBlock({
      ws,
      startRow: 1,
      company: account.company,
      monthBadge: period.badgeLabel,
      headerPeriodText: period.headerPeriodText,
      statement,
    });
    cursorRow += 1;
  }

  // Ligne récapitulative informative (Total Débit / Total Crédit / Situation)
  const summaryRow = ws.getRow(cursorRow);
  summaryRow.getCell(1).value = `SYNTHÈSE (${statement.balanceSituation.toUpperCase()})`;
  summaryRow.getCell(1).font = {
    italic: true,
    bold: true,
    size: 9,
    color: { argb: 'FF475569' },
    name: 'Calibri',
  };
  summaryRow.getCell(2).value = 'Total flux Débit / Crédit :';
  summaryRow.getCell(2).font = {
    italic: true,
    size: 9,
    color: { argb: 'FF475569' },
    name: 'Calibri',
  };
  summaryRow.getCell(4).value = statement.totalDebitFcfa;
  summaryRow.getCell(4).numFmt = '#,##0';
  summaryRow.getCell(4).font = {
    italic: true,
    size: 9,
    color: { argb: 'FF475569' },
    name: 'Calibri',
  };
  summaryRow.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };
  summaryRow.getCell(5).value = statement.totalCreditFcfa;
  summaryRow.getCell(5).numFmt = '#,##0';
  summaryRow.getCell(5).font = {
    italic: true,
    size: 9,
    color: { argb: 'FF475569' },
    name: 'Calibri',
  };
  summaryRow.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };

  ws.columns = [
    { width: 38 },
    { width: 24 },
    { width: 26 },
    { width: 18 },
    { width: 18 },
  ];

  // =========================================================================
  // ONGLET 2 : Contrats rattachés (Émissions comptant & À terme + incomplets)
  // =========================================================================
  const wsContracts = wb.addWorksheet('Contrats rattachés');
  wsContracts.views = [{ state: 'frozen', ySplit: 5 }];

  wsContracts.getCell('A1').value = `${cabinetName} — Contrats rattachés au compte ${account.company}`;
  wsContracts.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF0F2547' } };
  wsContracts.getCell('A2').value = `${period.headerPeriodText} · Sélection stricte par date d'effet`;
  wsContracts.getCell('A2').font = { size: 10, color: { argb: 'FF334155' } };

  const cHeaders = [
    'RUBRIQUE / STATUT',
    'ASSURÉ',
    'N° POLICE',
    "DATE D'EFFET",
    'MODE ÉMISSION',
    'PRIME NETTE',
    'ACCESSOIRES',
    'COMMISSION',
    'PRIME TTC',
    'OBSERVATION',
  ];
  const chRow = wsContracts.getRow(5);
  cHeaders.forEach((h, i) => {
    chRow.getCell(i + 1).value = h;
  });
  applyHeaderRow(chRow, cHeaders.length, [6, 7, 8, 9]);

  const row3 = rows[2];
  const row4 = rows[3];
  const allContractEntries = [
    ...row3.contracts.map((item) => ({
      section: '3. Émissions comptant (inclus)',
      item,
    })),
    ...row4.contracts.map((item) => ({
      section: '4. Émissions à terme (rattaché sans imputation D/C)',
      item,
    })),
    ...row3.incompleteContracts.map((item) => ({
      section: 'Exclu — Données incomplètes',
      item,
    })),
    ...statement.unqualifiedContracts.map((item) => ({
      section: 'Exclu — Mode à qualifier',
      item,
    })),
  ];

  let cRowIdx = 6;
  for (const { section, item } of allContractEntries) {
    const row = wsContracts.getRow(cRowIdx);
    row.getCell(1).value = section;
    row.getCell(2).value = item.clientName;
    row.getCell(3).value = item.contract.reference;
    row.getCell(4).value = parseFrDateStrict(item.contract.startDate) ?? item.contract.startDate;
    row.getCell(4).numFmt = 'dd/mm/yyyy';
    row.getCell(5).value = item.contract.emissionMode ?? 'Non renseigné';

    if (item.netPremiumFcfa != null) {
      row.getCell(6).value = item.netPremiumFcfa;
      row.getCell(6).numFmt = '#,##0';
    } else {
      row.getCell(6).value = '—';
    }
    if (item.accessoriesFcfa != null) {
      row.getCell(7).value = item.accessoriesFcfa;
      row.getCell(7).numFmt = '#,##0';
    } else {
      row.getCell(7).value = '—';
    }
    if (item.commissionFcfa != null) {
      row.getCell(8).value = item.commissionFcfa;
      row.getCell(8).numFmt = '#,##0';
    } else {
      row.getCell(8).value = '—';
    }
    if (item.ttcPremiumFcfa != null) {
      row.getCell(9).value = item.ttcPremiumFcfa;
      row.getCell(9).numFmt = '#,##0';
    } else {
      row.getCell(9).value = '—';
    }

    row.getCell(10).value =
      item.missingReason ??
      (item.isFullySettled
        ? `Soldé intégralement (${item.settledPieces.join(', ')})`
        : item.isPartiallySettled
          ? `Acompte partiel (${item.settledPieces.join(', ')}) — Reste D: ${item.remainingDebitFcfa} / C: ${item.remainingCreditFcfa}`
          : 'Rattaché');

    for (let col = 6; col <= 9; col += 1) {
      row.getCell(col).alignment = { horizontal: 'right', vertical: 'middle' };
    }
    applyBorders(
      row,
      cHeaders.length,
      item.missingReason ? 'FFFEF3C7' : undefined
    );
    cRowIdx += 1;
  }

  wsContracts.columns = [
    { width: 34 },
    { width: 26 },
    { width: 20 },
    { width: 14 },
    { width: 16 },
    { width: 15 },
    { width: 14 },
    { width: 15 },
    { width: 15 },
    { width: 36 },
  ];

  // =========================================================================
  // ONGLET 3 : Mouvements et écritures manuelles
  // =========================================================================
  const wsOps = wb.addWorksheet('Mouvements et écritures');
  wsOps.views = [{ state: 'frozen', ySplit: 5 }];

  wsOps.getCell('A1').value = `${cabinetName} — Mouvements des fonds & écritures manuelles (${account.company})`;
  wsOps.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF0F2547' } };
  wsOps.getCell('A2').value = `${period.headerPeriodText} · Inclut l'historique manuel isolé si présent`;
  wsOps.getCell('A2').font = { size: 10, color: { argb: 'FF334155' } };

  const opsHeaders = [
    'RUBRIQUE',
    'N° PIÈCE',
    'DATE',
    'LIBELLÉ',
    'DÉBIT (FCFA)',
    'CRÉDIT (FCFA)',
    'PROVENANCE',
    'CONTRATS / OBSERVATIONS',
  ];
  const ohRow = wsOps.getRow(5);
  opsHeaders.forEach((h, i) => {
    ohRow.getCell(i + 1).value = h;
  });
  applyHeaderRow(ohRow, opsHeaders.length, [5, 6]);

  const allOpsEntries = [
    ...row3.operations.map((op) => ({
      rubriqueLabel: '3. BORDEREAU DES ÉMISSIONS COMPTANT (SAISIE MANUELLE)',
      provenance: 'Saisie manuelle',
      op,
    })),
    ...rows
      .filter((r) => r.sourceKind === 'manual' || r.sourceKind === 'funds-movement')
      .flatMap((r) =>
        r.operations.map((op) => ({
          rubriqueLabel: `${r.index}. ${r.officialLabel}`,
          provenance:
            op.sourceMode === 'contract-selection'
              ? 'Sélection de contrats'
              : op.sourceMode === 'legacy-seed'
                ? 'Historique conservé'
                : 'Saisie manuelle',
          op,
        }))
      ),
    ...row3.legacyManualOperations.map((op) => ({
      rubriqueLabel: '3. ÉMISSIONS COMPTANT (HISTORIQUE ISOLÉ)',
      provenance: 'Historique manuel isolé (hors totaux contrats)',
      op,
    })),
    ...row4.legacyManualOperations.map((op) => ({
      rubriqueLabel: '4. ÉMISSIONS À TERME (HISTORIQUE ISOLÉ)',
      provenance: 'Historique manuel isolé',
      op,
    })),
  ];

  let oRowIdx = 6;
  for (const entry of allOpsEntries) {
    const row = wsOps.getRow(oRowIdx);
    row.getCell(1).value = entry.rubriqueLabel;
    row.getCell(2).value = entry.op.pieceNumber;
    row.getCell(3).value = parseFrDateStrict(entry.op.date) ?? entry.op.date;
    row.getCell(3).numFmt = 'dd/mm/yyyy';
    row.getCell(4).value = entry.op.label;
    row.getCell(5).value = entry.op.debitFcfa;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell(6).value = entry.op.creditFcfa;
    row.getCell(6).numFmt = '#,##0';
    row.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell(7).value = entry.provenance;
    row.getCell(8).value = [
      entry.op.contractRefs?.join(', ') || entry.op.contractRef,
      entry.op.observations,
    ]
      .filter(Boolean)
      .join(' · ');
    applyBorders(row, opsHeaders.length);
    oRowIdx += 1;
  }

  wsOps.columns = [
    { width: 34 },
    { width: 18 },
    { width: 13 },
    { width: 34 },
    { width: 16 },
    { width: 16 },
    { width: 28 },
    { width: 40 },
  ];

  return wb;
}

export async function exportCurrentAccountExcel(params: {
  statement: AccountStatementModel;
  cabinetName: string;
  stackedMonthlyStatements?: StackedMonthlyStatement[];
}): Promise<string> {
  const wb = buildCurrentAccountWorkbook(params);
  const slug = params.statement.account.accountNumber
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');
  const filename = `assurflow_compte_courant_${slug}.xlsx`;
  await downloadWorkbookXlsx(wb, filename);
  return filename;
}
