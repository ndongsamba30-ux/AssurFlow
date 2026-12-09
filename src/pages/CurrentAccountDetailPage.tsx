import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CurrentAccountStatusBadge } from '../components/StatusBadge';
import { formatFcfa, formatToday, useApp } from '../context/AppContext';
import { CimaRubrique, CurrentAccountOperation } from '../types';
import {
  CIMA_RUBRIQUE_META,
  computeAccountSummary,
  computeProgressiveOperations,
  downloadCsvFile,
} from '../utils/currentAccounts';

export const CurrentAccountDetailPage: React.FC = () => {
  const {
    currentAccounts,
    currentAccountOperations,
    contracts,
    clients,
    claims,
    navParams,
    navigate,
    addAccountOperation,
    rectifyAccountOperation,
    showToast,
  } = useApp();

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    navParams.accountId || currentAccounts[0]?.id || 'cc-sunu'
  );
  const [rubriqueFilter, setRubriqueFilter] = useState<'all' | CimaRubrique>('all');

  // New operation form state
  const [formAccountId, setFormAccountId] = useState<string>(selectedAccountId);
  const [rubrique, setRubrique] = useState<CimaRubrique>('Émissions comptant');
  const [pieceNumber, setPieceNumber] = useState('');
  const [opDate, setOpDate] = useState(formatToday());
  const [label, setLabel] = useState('');
  const [debitInput, setDebitInput] = useState('');
  const [creditInput, setCreditInput] = useState('');
  const [contractRef, setContractRef] = useState('');
  const [clientRef, setClientRef] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [observations, setObservations] = useState('');
  const [allowBoth, setAllowBoth] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  // Rectification modal state
  const [rectifyTarget, setRectifyTarget] = useState<CurrentAccountOperation | null>(null);
  const [rectPiece, setRectPiece] = useState('');
  const [rectDate, setRectDate] = useState(formatToday());
  const [rectLabel, setRectLabel] = useState('');
  const [rectDebit, setRectDebit] = useState('');
  const [rectCredit, setRectCredit] = useState('');
  const [rectObs, setRectObs] = useState('');
  const [rectAllowBoth, setRectAllowBoth] = useState(false);
  const [rectError, setRectError] = useState<string | null>(null);

  const formSectionRef = useRef<HTMLElement | null>(null);
  const pieceInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (navParams.accountId && navParams.accountId !== selectedAccountId) {
      setSelectedAccountId(navParams.accountId);
      setFormAccountId(navParams.accountId);
    }
  }, [navParams.accountId]);

  useEffect(() => {
    if (navParams.focusNewOperation && formSectionRef.current) {
      window.setTimeout(() => {
        formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        pieceInputRef.current?.focus();
      }, 120);
    }
  }, [navParams.focusNewOperation]);

  const account = useMemo(
    () =>
      currentAccounts.find((a) => a.id === selectedAccountId) ?? currentAccounts[0],
    [currentAccounts, selectedAccountId]
  );

  const accountOperations = useMemo(
    () => currentAccountOperations.filter((op) => op.accountId === account?.id),
    [currentAccountOperations, account?.id]
  );

  const progressiveOperations = useMemo(
    () => computeProgressiveOperations(accountOperations),
    [accountOperations]
  );

  const visibleOperations = useMemo(
    () =>
      rubriqueFilter === 'all'
        ? progressiveOperations
        : progressiveOperations.filter((op) => op.rubrique === rubriqueFilter),
    [progressiveOperations, rubriqueFilter]
  );

  const summary = useMemo(
    () => computeAccountSummary(accountOperations),
    [accountOperations]
  );

  if (!account) return null;

  const getRubriqueMeta = (key: CimaRubrique) =>
    CIMA_RUBRIQUE_META.find((m) => m.key === key);

  const scrollToNewOperation = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => pieceInputRef.current?.focus(), 250);
  };

  const handleExportPdf = () => {
    showToast(`Préparation de l'aperçu PDF pour ${account.company}...`);
    window.setTimeout(() => window.print(), 200);
  };

  const handleExportExcel = () => {
    const rows: string[][] = [
      [
        'Rubrique Art. 559',
        'Numéro de pièce',
        'Date',
        'Libellé',
        'Débit (FCFA)',
        'Crédit (FCFA)',
        'Solde progressif',
        'Sens',
        'Observations',
        'Saisi par',
      ],
      ...progressiveOperations.map((op) => [
        op.rubrique,
        op.pieceNumber,
        op.date,
        op.label,
        String(op.debitFcfa),
        String(op.creditFcfa),
        String(op.runningBalanceAbs),
        op.runningDirection,
        op.observations,
        op.createdBy,
      ]),
      [
        '10. Solde exigible ou dû par la compagnie',
        `CLOT-${account.periodLabel}`,
        account.periodEnd,
        summary.situation,
        String(summary.totalDebit),
        String(summary.totalCredit),
        String(summary.netBalanceAbs),
        summary.directionLetter,
        'Débit = dû par la compagnie / Crédit = dû à la compagnie',
        '',
      ],
    ];
    downloadCsvFile(
      `detail_${account.accountNumber.toLowerCase()}_${account.periodLabel
        .toLowerCase()
        .replace(/\s+/g, '_')}.csv`,
      rows
    );
    showToast(`Export Excel (CSV) téléchargé pour ${account.company}.`);
  };

  const handleResetForm = () => {
    setFormAccountId(account.id);
    setRubrique('Émissions comptant');
    setPieceNumber('');
    setOpDate(formatToday());
    setLabel('');
    setDebitInput('');
    setCreditInput('');
    setContractRef('');
    setClientRef('');
    setClaimRef('');
    setAttachmentName('');
    setObservations('');
    setAllowBoth(false);
    setFeedback(null);
  };

  const handleSubmitOperation = (e: React.FormEvent) => {
    e.preventDefault();
    const debit = parseFloat(debitInput || '0');
    const credit = parseFloat(creditInput || '0');

    if (Number.isNaN(debit) || Number.isNaN(credit) || debit < 0 || credit < 0) {
      setFeedback({
        type: 'error',
        message: 'Erreur : aucun montant négatif ne peut être enregistré.',
      });
      return;
    }

    if (debit === 0 && credit === 0) {
      setFeedback({
        type: 'error',
        message: 'Veuillez saisir un montant au débit ou au crédit.',
      });
      return;
    }

    if (debit > 0 && credit > 0 && !allowBoth) {
      setFeedback({
        type: 'error',
        message:
          'Une opération ordinaire ne peut pas être saisie simultanément au débit et au crédit sans justification explicite.',
      });
      return;
    }

    if (!pieceNumber.trim() || !label.trim()) {
      setFeedback({
        type: 'error',
        message: 'Veuillez renseigner le numéro de pièce et le libellé détaillé.',
      });
      return;
    }

    const targetId = formAccountId || account.id;
    addAccountOperation({
      accountId: targetId,
      rubrique,
      pieceNumber,
      date: opDate,
      label,
      debitFcfa: debit,
      creditFcfa: credit,
      observations,
      contractRef,
      clientRef,
      claimRef,
      attachmentName,
    });

    if (targetId !== selectedAccountId) {
      setSelectedAccountId(targetId);
    }

    const targetCompany =
      currentAccounts.find((a) => a.id === targetId)?.company ?? account.company;

    setPieceNumber('');
    setLabel('');
    setDebitInput('');
    setCreditInput('');
    setContractRef('');
    setClientRef('');
    setClaimRef('');
    setAttachmentName('');
    setObservations('');
    setAllowBoth(false);

    setFeedback({
      type: 'success',
      message: `Opération enregistrée et historisée dans le compte courant ${targetCompany}. Les soldes ont été recalculés.`,
    });
    showToast(`Opération ajoutée au compte ${targetCompany}.`);
  };

  const openRectifyModal = (op: CurrentAccountOperation) => {
    setRectifyTarget(op);
    setRectPiece(`RECT-${op.pieceNumber}`);
    setRectDate(formatToday());
    setRectLabel(`Rectification · ${op.label}`);
    setRectDebit('');
    setRectCredit('');
    setRectObs(`Régularisation de l'écriture ${op.pieceNumber}`);
    setRectAllowBoth(false);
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
      setRectError('Saisissez un montant au débit ou au crédit pour la rectification.');
      return;
    }
    if (d > 0 && c > 0 && !rectAllowBoth) {
      setRectError(
        'Une écriture rectificative ne peut pas imputer simultanément débit et crédit sans justification.'
      );
      return;
    }
    if (!rectPiece.trim() || !rectLabel.trim() || !rectObs.trim()) {
      setRectError('Le numéro de pièce, le libellé et le motif sont obligatoires.');
      return;
    }

    rectifyAccountOperation(rectifyTarget.id, {
      pieceNumber: rectPiece,
      date: rectDate,
      label: rectLabel,
      debitFcfa: d,
      creditFcfa: c,
      observations: rectObs,
    });
    setRectifyTarget(null);
    showToast(`Écriture rectificative enregistrée pour ${rectifyTarget.pieceNumber}.`);
  };

  const netBalanceTone =
    summary.situation === 'Dû à la compagnie'
      ? 'text-warning'
      : summary.situation === 'Dû par la compagnie'
        ? 'text-light-secondary'
        : 'text-light-on-surface';

  const netBalanceTitle =
    summary.situation === 'Dû par la compagnie'
      ? 'Solde dû par la compagnie'
      : summary.situation === 'Solde nul'
        ? 'Solde net'
        : 'Solde exigible';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Top Return & Account Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={() => navigate('current-accounts')}
          className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-label-lg"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Retour aux comptes courants</span>
        </button>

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
              setFormAccountId(e.target.value);
              setFeedback(null);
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
      </div>

      {/* Account Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {account.company}
            </h1>
            <CurrentAccountStatusBadge status={account.status} />
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1 tabular-nums">
            Période comptable : {account.periodStart} — {account.periodEnd} · Dernière mise à
            jour : {account.lastUpdated} · Article 559 Code CIMA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>Exporter en PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              table_view
            </span>
            <span>Exporter en Excel</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('bordereaux')}
            className="inline-flex items-center gap-gutter-xs px-3 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              receipt_long
            </span>
            <span>Bordereaux</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('current-account-reconciliation', { accountId: account.id })
            }
            className="inline-flex items-center gap-gutter-xs px-3.5 py-2 bg-light-secondary text-light-on-secondary rounded font-label text-label-md hover:bg-light-secondary/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              compare_arrows
            </span>
            <span>Effectuer un rapprochement</span>
          </button>
          <button
            type="button"
            onClick={scrollToNewOperation}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Ajouter une opération</span>
          </button>
        </div>
      </section>

      {/* 5 KPI Cards */}
      <section
        aria-label="Synthèse du compte courant"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Solde à nouveau
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {formatFcfa(summary.openingBalanceAmount)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {summary.openingBalanceDirection === 'C'
              ? 'Créditeur · Dû à la compagnie'
              : summary.openingBalanceDirection === 'D'
                ? 'Débiteur · Dû par la compagnie'
                : 'Solde nul à l’ouverture'}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total débit
          </span>
          <p className="font-headline text-headline-md text-light-primary tabular-nums">
            {formatFcfa(summary.totalDebit)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Commissions, sinistres, fonds
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total crédit
          </span>
          <p className="font-headline text-headline-md text-light-primary tabular-nums">
            {formatFcfa(summary.totalCredit)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Primes, recours, arriérés
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {netBalanceTitle}
          </span>
          <p className={`font-headline text-headline-md tabular-nums ${netBalanceTone}`}>
            {formatFcfa(summary.netBalanceAbs)}
          </p>
          <span className={`font-body text-body-sm ${netBalanceTone}`}>
            {summary.directionLetter === 'C'
              ? 'Solde créditeur · Dû à la compagnie'
              : summary.directionLetter === 'D'
                ? 'Solde débiteur · Dû par la compagnie'
                : 'Compte équilibré (0 FCFA)'}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Nombre d&apos;opérations
          </span>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {summary.operationsCount}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Toutes historisées
          </span>
        </article>
      </section>

      {/* CIMA Balance Legend */}
      <section
        aria-label="Légende du sens du solde"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-wrap items-center gap-gutter-lg">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-light-secondary shrink-0" />
            <span className="font-body text-body-sm text-light-on-surface">
              <strong>Solde débiteur (Débit &gt; Crédit) :</strong> somme due{' '}
              <strong>par la compagnie</strong> au cabinet
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-warning shrink-0" />
            <span className="font-body text-body-sm text-light-on-surface">
              <strong>Solde créditeur (Crédit &gt; Débit) :</strong> somme due{' '}
              <strong>à la compagnie</strong> par le cabinet
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-light-outline shrink-0" />
            <span className="font-body text-body-sm text-light-on-surface">
              <strong>Solde nul :</strong> compte équilibré (0 FCFA)
            </span>
          </div>
        </div>
      </section>

      {/* Article 559 CIMA Operations Table */}
      <section
        aria-label="Tableau des opérations du compte courant"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Compte courant détaillé (Structure Article 559 Code CIMA)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Les opérations validées sont historisées ; toute rectification génère une
              écriture traçable.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filtrer par rubrique CIMA"
              value={rubriqueFilter}
              onChange={(e) => setRubriqueFilter(e.target.value as 'all' | CimaRubrique)}
              className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
            >
              <option value="all">Toutes les rubriques (Art. 559)</option>
              {CIMA_RUBRIQUE_META.map((meta) => (
                <option key={meta.key} value={meta.key}>
                  {meta.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-left border-collapse">
            <thead>
              <tr className="bg-light-surface border-b border-light-outline-variant">
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Libellé / Rubrique CIMA
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Numéro de pièce
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Débit (FCFA)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Crédit (FCFA)
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Solde progressif
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-3 whitespace-nowrap font-label text-label-md text-light-on-surface-variant"
                >
                  Observations
                </th>
                <th
                  scope="col"
                  className="px-gutter-md lg:px-gutter-lg py-3 whitespace-nowrap text-right font-label text-label-md text-light-on-surface-variant"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {visibleOperations.map((op) => {
                const meta = getRubriqueMeta(op.rubrique);
                const runTone =
                  op.runningDirection === 'C'
                    ? 'text-warning'
                    : op.runningDirection === 'D'
                      ? 'text-light-secondary'
                      : 'text-light-on-surface';

                return (
                  <tr
                    key={op.id}
                    className={
                      op.isOpeningBalance
                        ? 'bg-light-surface-container-low/40'
                        : op.rectifiesOperationId
                          ? 'bg-info-container/20 hover:bg-light-surface-container-low'
                          : 'hover:bg-light-surface-container-low'
                    }
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                      <div className="flex flex-col">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-title text-title-sm text-light-on-surface">
                            {meta?.title ?? op.rubrique}
                          </span>
                          {op.rectifiesOperationId && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-info-container text-on-info-container font-label text-label-sm">
                              Rectificatif
                            </span>
                          )}
                        </div>
                        {!op.isOpeningBalance && (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {op.label}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant whitespace-nowrap">
                      {op.pieceNumber}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {op.date}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {op.debitFcfa > 0 ? formatFcfa(op.debitFcfa) : '—'}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {op.creditFcfa > 0 ? formatFcfa(op.creditFcfa) : '—'}
                    </td>
                    <td
                      className={`px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${runTone}`}
                    >
                      {formatFcfa(op.runningBalanceAbs)}{' '}
                      {op.runningDirection !== 'N' ? `(${op.runningDirection})` : ''}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant">
                      <div className="flex flex-col gap-0.5">
                        <span>{op.observations || '—'}</span>
                        {(op.contractRef || op.claimRef || op.attachmentName) && (
                          <span className="font-mono text-label-sm text-light-outline">
                            {[op.contractRef, op.claimRef, op.attachmentName]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right whitespace-nowrap">
                      {op.isOpeningBalance ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-light-surface text-light-on-surface-variant font-label text-label-sm">
                          Historisé
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openRectifyModal(op)}
                          className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-label-sm"
                        >
                          Rectifier
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* 10. Solde exigible ou dû par la compagnie */}
              <tr className="bg-light-surface border-t-2 border-light-primary/30 font-semibold">
                <td className="px-gutter-md lg:px-gutter-lg py-4">
                  <span className="font-title text-title-sm text-light-primary">
                    10. Solde exigible ou dû par la compagnie
                  </span>
                </td>
                <td className="px-gutter-md py-4 font-mono text-mono-md text-light-on-surface-variant whitespace-nowrap">
                  CLOT-11-2026
                </td>
                <td className="px-gutter-md py-4 font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                  {account.periodEnd}
                </td>
                <td className="px-gutter-md py-4 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                  {formatFcfa(summary.totalDebit)}
                </td>
                <td className="px-gutter-md py-4 text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                  {formatFcfa(summary.totalCredit)}
                </td>
                <td
                  className={`px-gutter-md py-4 text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${netBalanceTone}`}
                >
                  {formatFcfa(summary.netBalanceAbs)} (
                  {summary.situation === 'Dû à la compagnie'
                    ? `Dû à ${account.company.split(' ')[0]}`
                    : summary.situation === 'Dû par la compagnie'
                      ? `Dû par ${account.company.split(' ')[0]}`
                      : 'Solde nul'}
                  )
                </td>
                <td className="px-gutter-md py-4 font-body text-body-sm text-light-on-surface">
                  Débit = dû par la compagnie · Crédit = dû à la compagnie
                </td>
                <td className="px-gutter-md lg:px-gutter-lg py-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() =>
                      navigate('current-account-reconciliation', {
                        accountId: account.id,
                      })
                    }
                    className="px-2.5 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-light-secondary/90 whitespace-nowrap"
                  >
                    Rapprocher
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Manual Operation Entry Form */}
      <section
        id="nouvelle-operation"
        ref={formSectionRef}
        aria-label="Ajouter une opération au compte courant"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-light-outline-variant pb-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Enregistrer une nouvelle opération
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Saisie manuelle historisée. Aucun montant négatif n&apos;est autorisé ; une
              opération ordinaire s&apos;impute au débit ou au crédit uniquement.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-low text-light-primary font-label text-label-sm whitespace-nowrap self-start sm:self-auto">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              history
            </span>
            <span>Traçabilité activée</span>
          </span>
        </div>

        <form
          onSubmit={handleSubmitOperation}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-company"
              className="font-label text-label-md text-light-on-surface"
            >
              Compagnie d&apos;assurance *
            </label>
            <select
              id="op-company"
              required
              value={formAccountId}
              onChange={(e) => setFormAccountId(e.target.value)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            >
              {currentAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.company}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-rubrique"
              className="font-label text-label-md text-light-on-surface"
            >
              Rubrique de l&apos;opération (Art. 559) *
            </label>
            <select
              id="op-rubrique"
              required
              value={rubrique}
              onChange={(e) => setRubrique(e.target.value as CimaRubrique)}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            >
              {CIMA_RUBRIQUE_META.map((meta) => (
                <option key={meta.key} value={meta.key}>
                  {meta.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-piece"
              className="font-label text-label-md text-light-on-surface"
            >
              Numéro de pièce *
            </label>
            <input
              id="op-piece"
              ref={pieceInputRef}
              type="text"
              required
              value={pieceNumber}
              onChange={(e) => setPieceNumber(e.target.value)}
              placeholder="Ex. BEC-2026-115"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-date"
              className="font-label text-label-md text-light-on-surface"
            >
              Date de l&apos;opération (JJ/MM/AAAA) *
            </label>
            <input
              id="op-date"
              type="text"
              required
              value={opDate}
              onChange={(e) => setOpDate(e.target.value)}
              placeholder="02/12/2026"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label
              htmlFor="op-label"
              className="font-label text-label-md text-light-on-surface"
            >
              Libellé détaillé *
            </label>
            <input
              id="op-label"
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex. Commission sur bordereau comptant Auto — Client Mamadou Ndiaye"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-debit"
              className="font-label text-label-md text-light-on-surface"
            >
              Montant au débit (FCFA)
            </label>
            <input
              id="op-debit"
              type="number"
              min="0"
              step="1"
              value={debitInput}
              onChange={(e) => setDebitInput(e.target.value)}
              placeholder="0"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-credit"
              className="font-label text-label-md text-light-on-surface"
            >
              Montant au crédit (FCFA)
            </label>
            <input
              id="op-credit"
              type="number"
              min="0"
              step="1"
              value={creditInput}
              onChange={(e) => setCreditInput(e.target.value)}
              placeholder="0"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-contract"
              className="font-label text-label-md text-light-on-surface"
            >
              Référence du contrat (facultative)
            </label>
            <input
              id="op-contract"
              type="text"
              list="assurflow-contracts-refs"
              value={contractRef}
              onChange={(e) => setContractRef(e.target.value)}
              placeholder="Ex. SUNU-AUTO-2026-041"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface"
            />
            <datalist id="assurflow-contracts-refs">
              {contracts.map((ct) => (
                <option key={ct.id} value={ct.reference}>
                  {ct.company} · {ct.type}
                </option>
              ))}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-client"
              className="font-label text-label-md text-light-on-surface"
            >
              Référence du client (facultative)
            </label>
            <input
              id="op-client"
              type="text"
              list="assurflow-clients-refs"
              value={clientRef}
              onChange={(e) => setClientRef(e.target.value)}
              placeholder="Ex. Ibrahima Fall"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            />
            <datalist id="assurflow-clients-refs">
              {clients.map((cl) => (
                <option key={cl.id} value={cl.name} />
              ))}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-claim"
              className="font-label text-label-md text-light-on-surface"
            >
              Référence du sinistre (facultative)
            </label>
            <input
              id="op-claim"
              type="text"
              list="assurflow-claims-refs"
              value={claimRef}
              onChange={(e) => setClaimRef(e.target.value)}
              placeholder="Ex. SIN-2026-034"
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface"
            />
            <datalist id="assurflow-claims-refs">
              {claims.map((clm) => (
                <option key={clm.id} value={clm.reference}>
                  {clm.company} · {clm.type}
                </option>
              ))}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="op-doc"
              className="font-label text-label-md text-light-on-surface"
            >
              Pièce justificative (facultative)
            </label>
            <input
              id="op-doc"
              type="file"
              onChange={(e) =>
                setAttachmentName(e.target.files?.[0]?.name ?? '')
              }
              className="px-2 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm text-light-on-surface-variant"
            />
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2 lg:col-span-3">
            <label
              htmlFor="op-comment"
              className="font-label text-label-md text-light-on-surface"
            >
              Commentaire &amp; justification
            </label>
            <textarea
              id="op-comment"
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Précisez le contexte de l'opération ou la justification d'une écriture rectificative..."
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-2">
            <label className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={allowBoth}
                onChange={(e) => setAllowBoth(e.target.checked)}
                className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
              />
              <span>
                Cas exceptionnel justifié : autoriser la saisie simultanée au débit et au
                crédit
              </span>
            </label>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleResetForm}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Réinitialiser
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-gutter-xs px-5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  save
                </span>
                <span>Enregistrer l&apos;opération</span>
              </button>
            </div>
          </div>

          {feedback && (
            <p
              role="status"
              className={`md:col-span-2 lg:col-span-3 px-3 py-2 rounded font-body text-body-sm ${
                feedback.type === 'error'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </form>
      </section>

      {/* Rectification Modal */}
      {rectifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Écriture rectificative — {rectifyTarget.pieceNumber}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Rubrique : {rectifyTarget.rubrique} (l&apos;écriture initiale reste
                  historisée).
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

            <form onSubmit={handleConfirmRectify} className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Pièce rectificative *
                  </span>
                  <input
                    type="text"
                    required
                    value={rectPiece}
                    onChange={(e) => setRectPiece(e.target.value)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Date (JJ/MM/AAAA) *
                  </span>
                  <input
                    type="text"
                    required
                    value={rectDate}
                    onChange={(e) => setRectDate(e.target.value)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Libellé de l&apos;écriture rectificative *
                </span>
                <input
                  type="text"
                  required
                  value={rectLabel}
                  onChange={(e) => setRectLabel(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Ajustement Débit (FCFA)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={rectDebit}
                    onChange={(e) => setRectDebit(e.target.value)}
                    placeholder="0"
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Ajustement Crédit (FCFA)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={rectCredit}
                    onChange={(e) => setRectCredit(e.target.value)}
                    placeholder="0"
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Motif de la rectification *
                </span>
                <textarea
                  rows={2}
                  required
                  value={rectObs}
                  onChange={(e) => setRectObs(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-sm"
                />
              </label>

              <label className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={rectAllowBoth}
                  onChange={(e) => setRectAllowBoth(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary"
                />
                <span>Cas exceptionnel justifié : autoriser débit et crédit simultanés</span>
              </label>

              {rectError && (
                <p className="px-3 py-2 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {rectError}
                </p>
              )}

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setRectifyTarget(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90"
                >
                  Créer l&apos;écriture rectificative
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
