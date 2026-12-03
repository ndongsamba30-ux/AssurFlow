import {
  BalanceSituation,
  CimaRubrique,
  CurrentAccountOperation,
  InsurerStatementLine,
} from '../types';

export const CIMA_RUBRIQUE_META: {
  key: CimaRubrique;
  index: number;
  title: string;
  subtitle: string;
  shortLabel: string;
}[] = [
  {
    key: 'Solde à nouveau',
    index: 1,
    title: '1. Solde à nouveau',
    subtitle: 'Report de la période précédente',
    shortLabel: 'Solde à nouveau',
  },
  {
    key: 'Ancien retard',
    index: 2,
    title: '2. Ancien retard (arriérés)',
    subtitle: 'Primes arriérées & commissions correspondantes',
    shortLabel: 'Ancien retard',
  },
  {
    key: 'Émissions comptant',
    index: 3,
    title: '3. Bordereaux des émissions comptant',
    subtitle: 'Débit : commissions · Crédit : primes encaissées',
    shortLabel: 'Émissions comptant',
  },
  {
    key: 'Émissions à terme',
    index: 4,
    title: '4. Bordereaux des émissions à terme',
    subtitle: 'Débit : commissions · Crédit : primes à terme',
    shortLabel: 'Émissions à terme',
  },
  {
    key: 'Quittances en retour',
    index: 5,
    title: '5. Quittances en retour',
    subtitle: 'Débit : primes annulées · Crédit : commissions reprises',
    shortLabel: 'Quittances en retour',
  },
  {
    key: 'Bordereaux des règlements',
    index: 6,
    title: '6. Bordereaux des règlements',
    subtitle: 'Débit : paiements de sinistres · Crédit : recours',
    shortLabel: 'Bordereaux des règlements',
  },
  {
    key: 'Opérations diverses',
    index: 7,
    title: '7. Opérations diverses',
    subtitle: 'Débit : frais intermédiaire · Crédit : frais compagnie',
    shortLabel: 'Opérations diverses',
  },
  {
    key: 'Mouvements de fonds',
    index: 8,
    title: '8. Mouvements de fonds',
    subtitle: "Débit : fonds adressés par l'intermédiaire",
    shortLabel: 'Mouvements de fonds',
  },
  {
    key: 'Nouveaux retards',
    index: 9,
    title: '9. Nouveaux retards (arriérés)',
    subtitle: 'Débit : primes · Crédit : commissions',
    shortLabel: 'Nouveaux retards',
  },
];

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
