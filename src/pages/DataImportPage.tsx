import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BatchImportCommitReport, formatToday, useApp } from '../context/AppContext';
import {
  AnyNormalizedImport,
  ColumnMapping,
  detectColumnMapping,
  downloadImportTemplateExcel,
  DuplicatePolicy,
  exportImportAnomaliesCsv,
  IMPORT_ENTITY_LABELS,
  IMPORT_FIELDS,
  ImportEntityType,
  ImportRowValidation,
  ParsedSpreadsheet,
  parseSpreadsheetFile,
  validateAndPrepareImportRows,
} from '../utils/excelImport';

type WizardStep = 1 | 2 | 3 | 4;
type PreviewFilter = 'all' | 'importable' | 'warnings' | 'duplicates' | 'errors';

const ENTITY_OPTIONS: ImportEntityType[] = ['clients', 'contracts', 'claims'];

export const DataImportPage: React.FC = () => {
  const {
    navParams,
    navigate,
    clients,
    contracts,
    claims,
    insuranceCompanies,
    insuranceTypes,
    lastImportBatchInfo,
    commitExcelImportBatch,
    rollbackLastImportBatch,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<WizardStep>(1);
  const [entity, setEntity] = useState<ImportEntityType>(
    navParams.importTarget ?? 'clients'
  );
  const [duplicatePolicy, setDuplicatePolicy] = useState<DuplicatePolicy>('skip');
  const [autoCreateMissingClients, setAutoCreateMissingClients] = useState<boolean>(true);

  const [parsedFile, setParsedFile] = useState<ParsedSpreadsheet | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState<number>(0);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [rowOverrides, setRowOverrides] = useState<Record<number, Record<string, string>>>(
    {}
  );
  const [excludedRowIndices, setExcludedRowIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all');
  const [previewSearch, setPreviewSearch] = useState<string>('');
  const [editingRowIndex, setEditingRowIndex] = useState<number | null>(null);

  const [commitReport, setCommitReport] = useState<BatchImportCommitReport | null>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState<ImportEntityType | null>(
    null
  );

  useEffect(() => {
    if (navParams.importTarget && step === 1 && !parsedFile) {
      setEntity(navParams.importTarget);
    }
  }, [navParams.importTarget, step, parsedFile]);

  const activeSheet = useMemo(() => {
    if (!parsedFile || parsedFile.sheets.length === 0) return null;
    return parsedFile.sheets[selectedSheetIndex] ?? parsedFile.sheets[0];
  }, [parsedFile, selectedSheetIndex]);

  const fieldDefs = useMemo(() => IMPORT_FIELDS[entity], [entity]);

  const missingRequiredFields = useMemo(
    () => fieldDefs.filter((f) => f.required && !mapping[f.key]),
    [fieldDefs, mapping]
  );

  const validation = useMemo(() => {
    if (!activeSheet || step < 3) return null;
    return validateAndPrepareImportRows({
      entity,
      rows: activeSheet.rows,
      headerRowNumber: activeSheet.headerRowNumber,
      mapping,
      duplicatePolicy,
      autoCreateMissingClients,
      todayStr: formatToday(),
      existingClients: clients,
      existingContracts: contracts,
      existingClaims: claims,
      insuranceCompanies,
      insuranceTypes,
      rowOverrides,
      excludedRowIndices,
    });
  }, [
    activeSheet,
    step,
    entity,
    mapping,
    duplicatePolicy,
    autoCreateMissingClients,
    clients,
    contracts,
    claims,
    insuranceCompanies,
    insuranceTypes,
    rowOverrides,
    excludedRowIndices,
  ]);

  const filteredPreviewRows = useMemo(() => {
    if (!validation) return [];
    const q = previewSearch.trim().toLowerCase();
    return validation.rows.filter((row) => {
      const matchTab =
        previewFilter === 'all' ||
        (previewFilter === 'importable' &&
          (row.action === 'create' || row.action === 'update')) ||
        (previewFilter === 'warnings' && row.warnings.length > 0 && row.status !== 'error') ||
        (previewFilter === 'duplicates' && Boolean(row.duplicateTargetId)) ||
        (previewFilter === 'errors' && row.status === 'error');
      if (!matchTab) return false;
      if (!q) return true;
      const joined = [
        ...Object.values(row.mappedValues),
        ...row.errors,
        ...row.warnings,
        row.duplicateReason ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return joined.includes(q);
    });
  }, [validation, previewFilter, previewSearch]);

  const resetWizardState = (nextEntity?: ImportEntityType) => {
    if (nextEntity) setEntity(nextEntity);
    setParsedFile(null);
    setSelectedSheetIndex(0);
    setParseError(null);
    setMapping({});
    setRowOverrides({});
    setExcludedRowIndices(new Set());
    setPreviewFilter('all');
    setPreviewSearch('');
    setEditingRowIndex(null);
    setCommitReport(null);
    setStep(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectEntity = (nextEntity: ImportEntityType) => {
    setEntity(nextEntity);
    if (activeSheet) {
      setMapping(detectColumnMapping(nextEntity, activeSheet.headers));
      setRowOverrides({});
      setExcludedRowIndices(new Set());
    }
  };

  const handleFileLoad = async (file: File) => {
    setParseError(null);
    setIsParsing(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      setParsedFile(parsed);
      setSelectedSheetIndex(0);
      setMapping(detectColumnMapping(entity, parsed.sheets[0].headers));
      setRowOverrides({});
      setExcludedRowIndices(new Set());
      setEditingRowIndex(null);
      setCommitReport(null);
      showToast(
        `Fichier « ${parsed.fileName} » analysé (${parsed.sheets[0].rows.length} lignes détectées).`
      );
    } catch (err) {
      setParsedFile(null);
      setParseError(
        err instanceof Error
          ? err.message
          : 'Impossible de lire ce fichier. Vérifiez le format (.xlsx ou .csv).'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetChange = (idx: number) => {
    if (!parsedFile) return;
    setSelectedSheetIndex(idx);
    const nextSheet = parsedFile.sheets[idx];
    if (nextSheet) {
      setMapping(detectColumnMapping(entity, nextSheet.headers));
      setRowOverrides({});
      setExcludedRowIndices(new Set());
    }
  };

  const handleDownloadTemplate = async (target: ImportEntityType) => {
    setIsDownloadingTemplate(target);
    try {
      const fileName = await downloadImportTemplateExcel(target);
      showToast(`Modèle « ${fileName} » téléchargé.`);
    } catch {
      showToast('Erreur lors de la génération du modèle Excel.');
    } finally {
      setIsDownloadingTemplate(null);
    }
  };

  const handleOverrideCell = (rowIndex: number, fieldKey: string, value: string) => {
    setRowOverrides((prev) => ({
      ...prev,
      [rowIndex]: {
        ...(prev[rowIndex] ?? {}),
        [fieldKey]: value,
      },
    }));
  };

  const toggleExcludeRow = (rowIndex: number) => {
    setExcludedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const handleCommitImport = () => {
    if (!validation || !parsedFile) return;
    const validItems: AnyNormalizedImport[] = validation.rows
      .filter((r) => (r.action === 'create' || r.action === 'update') && r.normalized)
      .map((r) => r.normalized as AnyNormalizedImport);

    if (validItems.length === 0) {
      showToast('Aucune ligne valide prête à être importée.');
      return;
    }

    const skippedCount = validation.rows.length - validItems.length;
    const report = commitExcelImportBatch({
      entity,
      fileName: parsedFile.fileName,
      items: validItems,
      skippedCount,
    });
    setCommitReport(report);
    setStep(4);
    showToast(
      `Import terminé : ${report.createdCount} créé(s), ${report.updatedCount} mis à jour.`
    );
  };

  const handleRollback = () => {
    const ok = rollbackLastImportBatch();
    if (ok) {
      setCommitReport(null);
      setStep(3);
      showToast('Lot d’import annulé : les données précédentes ont été restaurées.');
    }
  };

  const renderRowStatusIndicator = (row: ImportRowValidation) => {
    if (row.status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-error whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-light-error shrink-0" />
          Erreur bloquante
        </span>
      );
    }
    if (row.action === 'skip') {
      return (
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-light-outline shrink-0" />
          Ignorée
        </span>
      );
    }
    if (row.action === 'update') {
      return (
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-secondary whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-light-secondary shrink-0" />
          Mise à jour
        </span>
      );
    }
    if (row.warnings.length > 0) {
      return (
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-warning whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-warning shrink-0" />
          Prête (avert.)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 font-label text-label-md text-success whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-success shrink-0" />
        Prête
      </span>
    );
  };

  const targetPageAfterImport =
    entity === 'clients' ? 'clients' : entity === 'contracts' ? 'contracts' : 'claims';
  const targetLabelAfterImport =
    entity === 'clients'
      ? 'Voir les clients'
      : entity === 'contracts'
        ? 'Voir les contrats'
        : 'Voir les sinistres';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Import intelligent Excel &amp; Migration
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Transférez l’historique du cabinet (clients, polices, sinistres) depuis Excel ou CSV avec contrôle des doublons et normalisation automatique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm self-start lg:self-auto">
          {lastImportBatchInfo && step !== 4 && (
            <button
              type="button"
              onClick={handleRollback}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                undo
              </span>
              <span>Annuler le dernier import</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => resetWizardState()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              restart_alt
            </span>
            <span>Nouvel import</span>
          </button>
        </div>
      </section>

      {/* 4-Step Progress Strip */}
      <section
        aria-label="Étapes de l’importation"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          {(
            [
              { num: 1, title: 'Fichier & type de données', icon: 'upload_file' },
              { num: 2, title: 'Correspondance colonnes', icon: 'view_column' },
              { num: 3, title: 'Contrôle & aperçu qualité', icon: 'fact_check' },
              { num: 4, title: 'Importation & bilan', icon: 'task_alt' },
            ] as const
          ).map((item) => {
            const isCurrent = step === item.num;
            const isCompleted = step > item.num;
            const isClickable =
              (item.num === 1 && step !== 4) ||
              (item.num === 2 && Boolean(activeSheet) && step !== 4) ||
              (item.num === 3 &&
                Boolean(activeSheet) &&
                missingRequiredFields.length === 0 &&
                step !== 4);

            return (
              <button
                key={item.num}
                type="button"
                disabled={!isClickable}
                onClick={() => {
                  if (isClickable) setStep(item.num);
                }}
                className={`flex items-center gap-3 p-3 rounded border text-left transition-colors ${
                  isCurrent
                    ? 'border-light-primary bg-light-primary/5 text-light-primary'
                    : isCompleted
                      ? 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container-low'
                      : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant opacity-75 cursor-default'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-8 h-8 rounded font-mono text-label-md tabular-nums shrink-0 ${
                    isCurrent
                      ? 'bg-light-primary text-light-on-primary'
                      : isCompleted
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-surface-container-low text-light-on-surface-variant'
                  }`}
                >
                  {isCompleted ? (
                    <span className="material-symbols-outlined text-[18px]">check</span>
                  ) : (
                    item.num
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Étape {item.num}
                  </p>
                  <p className="font-title text-title-sm truncate">{item.title}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 1: File & Target Entity */}
      {step === 1 && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-gutter-lg items-start">
          {/* Main Configuration & Upload */}
          <div className="xl:col-span-2 flex flex-col gap-gutter-md">
            {/* Target Entity */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  1. Quel historique souhaitez-vous importer ?
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  Ordre recommandé lors d’une migration complète : Clients, puis Contrats, puis Sinistres.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
                {ENTITY_OPTIONS.map((opt) => {
                  const meta = IMPORT_ENTITY_LABELS[opt];
                  const selected = entity === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectEntity(opt)}
                      className={`p-3.5 rounded border text-left transition-colors flex flex-col gap-1.5 ${
                        selected
                          ? 'border-light-primary bg-light-primary/5'
                          : 'border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`material-symbols-outlined text-[20px] ${
                            selected ? 'text-light-primary' : 'text-light-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        >
                          {meta.icon}
                        </span>
                        <span
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                            selected ? 'border-light-primary' : 'border-light-outline'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-light-primary" />}
                        </span>
                      </div>
                      <p className="font-title text-title-sm text-light-on-surface">
                        {meta.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {meta.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* File Dropzone */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    2. Sélectionnez votre fichier Excel ou CSV
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    Formats acceptés : .xlsx (Excel moderne) et .csv (séparateur ; ou ,).
                  </p>
                </div>
                {parsedFile && (
                  <button
                    type="button"
                    onClick={() => resetWizardState(entity)}
                    className="font-label text-label-md text-light-secondary hover:underline self-start sm:self-auto whitespace-nowrap"
                  >
                    Changer de fichier
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.txt,.xls"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileLoad(f);
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFileLoad(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border border-dashed rounded-md p-8 text-center cursor-pointer transition-colors flex flex-col items-center gap-2 ${
                  isDragging
                    ? 'border-light-primary bg-light-primary/5'
                    : 'border-light-outline bg-light-surface hover:bg-light-surface-container-low'
                }`}
              >
                <span
                  className="material-symbols-outlined text-[34px] text-light-primary"
                  aria-hidden="true"
                >
                  {isParsing ? 'hourglass_top' : 'cloud_upload'}
                </span>
                {isParsing ? (
                  <p className="font-title text-title-md text-light-on-surface">
                    Analyse du classeur en cours...
                  </p>
                ) : parsedFile && activeSheet ? (
                  <>
                    <p className="font-title text-title-md text-light-on-surface">
                      {parsedFile.fileName}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Feuille active : {activeSheet.name} · {activeSheet.rows.length} ligne(s)
                      détectée(s) · {activeSheet.headers.length} colonne(s)
                      {activeSheet.skippedTotalRows > 0
                        ? ` · ${activeSheet.skippedTotalRows} ligne(s) TOTAL ignorée(s)`
                        : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-title text-title-md text-light-on-surface">
                      Glissez-déposez votre fichier ici ou cliquez pour parcourir
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Fonctionne avec vos propres colonnes Excel existantes ou nos modèles officiels.
                    </p>
                  </>
                )}
              </div>

              {parseError && (
                <div
                  role="alert"
                  className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                    error
                  </span>
                  <span>{parseError}</span>
                </div>
              )}

              {/* Sheet selector when multiple sheets exist */}
              {parsedFile && parsedFile.sheets.length > 1 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <label
                    htmlFor="sheet-select"
                    className="font-label text-label-md text-light-on-surface whitespace-nowrap"
                  >
                    Feuille Excel à importer :
                  </label>
                  <select
                    id="sheet-select"
                    value={selectedSheetIndex}
                    onChange={(e) => handleSheetChange(Number(e.target.value))}
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {parsedFile.sheets.map((s, idx) => (
                      <option key={s.name} value={idx}>
                        {s.name} ({s.rows.length} lignes)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Import rules */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-2 border-t border-light-outline-variant">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="duplicate-policy"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Gestion des doublons existants
                  </label>
                  <select
                    id="duplicate-policy"
                    value={duplicatePolicy}
                    onChange={(e) => setDuplicatePolicy(e.target.value as DuplicatePolicy)}
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="skip">Ignorer les doublons (recommandé)</option>
                    <option value="update">Mettre à jour les fiches existantes</option>
                  </select>
                </div>

                {entity !== 'clients' && (
                  <div className="flex flex-col justify-end">
                    <label className="flex items-start gap-2.5 p-2.5 rounded border border-light-outline-variant bg-light-surface cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCreateMissingClients}
                        onChange={(e) => setAutoCreateMissingClients(e.target.checked)}
                        className="mt-1 accent-light-primary"
                      />
                      <span className="font-body text-body-sm text-light-on-surface">
                        Créer automatiquement les fiches clients absentes du portefeuille lors de l’import
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!activeSheet}
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-navy/90 whitespace-nowrap"
                >
                  <span>Continuer vers la correspondance</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* Side panel: Official Templates & Rules */}
          <aside className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Modèles Excel AssurFlow
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Téléchargez un classeur pré-formaté avec exemples pour préparer votre migration sans erreur.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              {ENTITY_OPTIONS.map((tpl) => {
                const label =
                  tpl === 'clients'
                    ? 'Modèle Clients (.xlsx)'
                    : tpl === 'contracts'
                      ? 'Modèle Contrats (.xlsx)'
                      : 'Modèle Sinistres (.xlsx)';
                const sub =
                  tpl === 'clients'
                    ? 'Nom, Type, Tél, E-mail, Adresse, Notes'
                    : tpl === 'contracts'
                      ? 'Police, Assuré, Compagnie, Dates, HT / TTC'
                      : 'Sinistre, Police, Assuré, Incident, Statut';
                return (
                  <button
                    key={tpl}
                    type="button"
                    disabled={isDownloadingTemplate !== null}
                    onClick={() => void handleDownloadTemplate(tpl)}
                    className="w-full p-3 rounded border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface">{label}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {sub}
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-[20px] text-light-primary shrink-0">
                      {isDownloadingTemplate === tpl ? 'hourglass_top' : 'download'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
              <p className="font-title text-title-sm text-light-on-surface">
                Garanties comptables &amp; qualité
              </p>
              <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                <li>• Aucun montant HT ou commission n’est inventé sur un ancien contrat non ventilé.</li>
                <li>• L’import de contrats ne crée aucune écriture automatique dans les Comptes courants.</li>
                <li>• AXA Assurances est unifié vers AXA Sénégal et Askia vers Askia Assurances.</li>
                <li>• L’import peut être annulé en un clic juste après validation.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 2: Column Auto-Mapping */}
      {step === 2 && activeSheet && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Correspondance des colonnes — {IMPORT_ENTITY_LABELS[entity].title}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5 tabular-nums">
                {Object.values(mapping).filter(Boolean).length} champ(s) associé(s) sur{' '}
                {fieldDefs.length} · Feuille « {activeSheet.name} » ({activeSheet.rows.length}{' '}
                lignes)
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMapping(detectColumnMapping(entity, activeSheet.headers))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low self-start md:self-auto whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                auto_fix_high
              </span>
              <span>Réinitialiser détection auto</span>
            </button>
          </div>

          {missingRequiredFields.length > 0 && (
            <div
              role="alert"
              className="p-3 rounded border border-warning bg-warning-container text-on-warning-container font-body text-body-sm flex items-start gap-2"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                warning
              </span>
              <span>
                Champs obligatoires à associer avant l’analyse :{' '}
                <strong>{missingRequiredFields.map((f) => f.label).join(', ')}</strong>.
              </span>
            </div>
          )}

          <div className="overflow-x-auto border border-light-outline-variant rounded">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Champ AssurFlow
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Colonne de votre fichier
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Aperçu (3 premières lignes)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {fieldDefs.map((field) => {
                  const selectedCol = mapping[field.key] ?? '';
                  const samples = selectedCol
                    ? activeSheet.rows
                        .slice(0, 3)
                        .map((r) => r[selectedCol])
                        .filter((v) => v && v.trim().length > 0)
                    : [];

                  return (
                    <tr key={field.key} className="hover:bg-light-surface-container-low/40">
                      <td className="px-4 py-3 align-top">
                        <p className="font-title text-title-sm text-light-on-surface">
                          {field.label}{' '}
                          {field.required && <span className="text-light-error">*</span>}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {field.hint}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top min-w-[240px]">
                        <select
                          aria-label={`Colonne pour ${field.label}`}
                          value={selectedCol}
                          onChange={(e) =>
                            setMapping((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className={`w-full px-3 py-2 rounded border font-body text-body-md text-light-on-surface bg-light-surface ${
                            field.required && !selectedCol
                              ? 'border-light-error'
                              : 'border-light-outline-variant'
                          }`}
                        >
                          <option value="">— Non importé —</option>
                          {activeSheet.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 align-top font-body text-body-sm text-light-on-surface-variant">
                        {samples.length > 0 ? (
                          <span>{samples.join(' · ')}</span>
                        ) : (
                          <span className="text-light-outline">— Aucune valeur —</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Retour</span>
            </button>

            <button
              type="button"
              disabled={missingRequiredFields.length > 0}
              onClick={() => {
                setPreviewFilter('all');
                setStep(3);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-navy/90 whitespace-nowrap"
            >
              <span>Analyser et contrôler les lignes</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                fact_check
              </span>
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Quality Control, Inline Fixes & Preview */}
      {step === 3 && activeSheet && validation && (
        <div className="flex flex-col gap-gutter-md">
          {/* KPI Summary Strip */}
          <section
            aria-label="Synthèse du contrôle qualité"
            className="grid grid-cols-2 md:grid-cols-5 gap-gutter-md"
          >
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Lignes analysées
              </p>
              <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums mt-1">
                {validation.summary.total}
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Prêtes (création / MàJ)
              </p>
              <p className="font-headline text-display-md-mobile text-success tabular-nums mt-1">
                {validation.summary.readyCreate + validation.summary.readyUpdate}
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Avertissements
              </p>
              <p className="font-headline text-display-md-mobile text-warning tabular-nums mt-1">
                {validation.summary.warnings}
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Doublons ignorés
              </p>
              <p className="font-headline text-display-md-mobile text-light-on-surface-variant tabular-nums mt-1">
                {validation.summary.duplicatesSkipped}
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Erreurs bloquantes
              </p>
              <p className="font-headline text-display-md-mobile text-light-error tabular-nums mt-1">
                {validation.summary.errors}
              </p>
            </article>
          </section>

          {/* Contextual notices */}
          {validation.summary.incompleteFinancialContractsCount > 0 && (
            <div className="p-3.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[19px] text-warning shrink-0 mt-0.5">
                info
              </span>
              <span>
                <strong className="tabular-nums">
                  {validation.summary.incompleteFinancialContractsCount} contrat(s) historique(s)
                </strong>{' '}
                ne comportent pas la ventilation complète (Prime HT + Accessoires + Prime TTC + Taux). Ils seront importés comme{' '}
                <em>historique incomplet</em> sans fabrication de montants et exclus des totaux fiables des bordereaux.
              </span>
            </div>
          )}

          {validation.summary.newCompaniesDetected.length > 0 && (
            <div className="p-3.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[19px] text-light-primary shrink-0 mt-0.5">
                account_balance
              </span>
              <span>
                Compagnies hors référentiel détectées :{' '}
                <strong>{validation.summary.newCompaniesDetected.join(', ')}</strong>. Leurs comptes courants seront initialisés sans écriture automatique.
              </span>
            </div>
          )}

          {/* Filter Tabs & Search */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: `Toutes (${validation.summary.total})` },
                    {
                      key: 'importable',
                      label: `À importer (${validation.summary.readyCreate + validation.summary.readyUpdate})`,
                    },
                    {
                      key: 'warnings',
                      label: `Avertissements (${validation.summary.warnings})`,
                    },
                    {
                      key: 'duplicates',
                      label: `Doublons (${validation.rows.filter((r) => r.duplicateTargetId).length})`,
                    },
                    { key: 'errors', label: `Erreurs (${validation.summary.errors})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPreviewFilter(tab.key)}
                    className={`px-3 py-1.5 rounded font-label text-label-md transition-colors tabular-nums whitespace-nowrap ${
                      previewFilter === tab.key
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                  placeholder="Filtrer dans l’aperçu..."
                  className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm text-light-on-surface"
                />
                {(validation.summary.errors > 0 ||
                  validation.summary.warnings > 0 ||
                  validation.summary.duplicatesSkipped > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      const csvName = exportImportAnomaliesCsv(entity, validation.rows);
                      showToast(`Rapport « ${csvName} » exporté.`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                      download
                    </span>
                    <span>Exporter anomalies (.csv)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Preview Table */}
            <div className="overflow-x-auto border border-light-outline-variant rounded">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                      Ligne
                    </th>
                    <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                      État
                    </th>
                    <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                      Données normalisées
                    </th>
                    <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                      Contrôles &amp; détails
                    </th>
                    <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredPreviewRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center font-body text-body-md text-light-on-surface-variant"
                      >
                        Aucune ligne ne correspond à ce filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredPreviewRows.map((row) => {
                      const isEditing = editingRowIndex === row.rowIndex;
                      const isExcluded = excludedRowIndices.has(row.rowIndex);
                      return (
                        <React.Fragment key={row.rowIndex}>
                          <tr className="hover:bg-light-surface-container-low/40 align-top">
                            <td className="px-3 py-3 font-mono text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                              #{row.excelLineNumber}
                            </td>
                            <td className="px-3 py-3">{renderRowStatusIndicator(row)}</td>
                            <td className="px-3 py-3">
                              {entity === 'clients' && (
                                <div className="flex flex-col gap-0.5">
                                  <p className="font-title text-title-sm text-light-on-surface">
                                    {row.mappedValues.name || '—'}
                                  </p>
                                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                    {row.mappedValues.phone || 'Téléphone manquant'} ·{' '}
                                    {row.mappedValues.type || 'Particulier'}
                                    {row.mappedValues.email ? ` · ${row.mappedValues.email}` : ''}
                                  </p>
                                </div>
                              )}
                              {entity === 'contracts' && (
                                <div className="flex flex-col gap-0.5">
                                  <p className="font-title text-title-sm text-light-on-surface">
                                    <span className="font-mono">
                                      {row.mappedValues.reference || '—'}
                                    </span>{' '}
                                    · {row.mappedValues.clientName || 'Client manquant'}
                                  </p>
                                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                    {row.mappedValues.company || '—'} ·{' '}
                                    {row.mappedValues.type || '—'} ·{' '}
                                    {row.mappedValues.startDate || '?'} →{' '}
                                    {row.mappedValues.endDate || '?'}
                                  </p>
                                </div>
                              )}
                              {entity === 'claims' && (
                                <div className="flex flex-col gap-0.5">
                                  <p className="font-title text-title-sm text-light-on-surface">
                                    <span className="font-mono">
                                      {row.mappedValues.reference || 'Réf. auto'}
                                    </span>{' '}
                                    · Police {row.mappedValues.contractRef || '—'}
                                  </p>
                                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                    {row.mappedValues.clientName || 'Client via police'} ·{' '}
                                    {row.mappedValues.incidentDate || '?'} ·{' '}
                                    {row.mappedValues.status || 'Déclaré'}
                                  </p>
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 max-w-md">
                              <div className="flex flex-col gap-1 font-body text-body-sm">
                                {row.errors.map((err, i) => (
                                  <p key={i} className="text-light-error">
                                    • {err}
                                  </p>
                                ))}
                                {row.duplicateReason && (
                                  <p className="text-light-secondary">
                                    • {row.duplicateReason} (
                                    {duplicatePolicy === 'skip'
                                      ? 'sera ignorée'
                                      : 'sera mise à jour'}
                                    )
                                  </p>
                                )}
                                {row.warnings.map((w, i) => (
                                  <p key={i} className="text-warning">
                                    • {w}
                                  </p>
                                ))}
                                {row.errors.length === 0 &&
                                  row.warnings.length === 0 &&
                                  !row.duplicateReason && (
                                    <p className="text-light-on-surface-variant">
                                      Conforme — prête pour {row.action === 'update' ? 'mise à jour' : 'création'}.
                                    </p>
                                  )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingRowIndex(isEditing ? null : row.rowIndex)
                                  }
                                  className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low"
                                >
                                  {isEditing ? 'Fermer' : 'Corriger'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleExcludeRow(row.rowIndex)}
                                  className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-low"
                                >
                                  {isExcluded ? 'Réinclure' : 'Exclure'}
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isEditing && (
                            <tr className="bg-light-surface/70">
                              <td colSpan={5} className="px-4 py-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                  {fieldDefs.map((field) => (
                                    <label key={field.key} className="flex flex-col gap-1">
                                      <span className="font-label text-label-sm text-light-on-surface-variant">
                                        {field.label}
                                        {field.required ? ' *' : ''}
                                      </span>
                                      <input
                                        type="text"
                                        value={row.mappedValues[field.key] ?? ''}
                                        onChange={(e) =>
                                          handleOverrideCell(
                                            row.rowIndex,
                                            field.key,
                                            e.target.value
                                          )
                                        }
                                        className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface"
                                      />
                                    </label>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Ajuster les colonnes</span>
              </button>

              <button
                type="button"
                disabled={
                  validation.summary.readyCreate + validation.summary.readyUpdate === 0
                }
                onClick={handleCommitImport}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-navy/90 tabular-nums whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span>
                  Importer{' '}
                  {validation.summary.readyCreate + validation.summary.readyUpdate} ligne(s)
                  valide(s)
                </span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* STEP 4: Final Report & Rollback */}
      {step === 4 && commitReport && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
            <div className="flex items-start gap-3">
              <span
                className="inline-flex items-center justify-center w-10 h-10 rounded bg-success-container text-on-success-container shrink-0"
                aria-hidden="true"
              >
                <span className="material-symbols-outlined text-[24px]">task_alt</span>
              </span>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Importation terminée avec succès
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                  Fichier {commitReport.fileName} · {IMPORT_ENTITY_LABELS[commitReport.entity].title}
                </p>
              </div>
            </div>

            {lastImportBatchInfo?.batchId === commitReport.batchId && (
              <button
                type="button"
                onClick={handleRollback}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-error text-light-error bg-light-surface-container-lowest hover:bg-light-error-container/40 font-label text-label-md self-start sm:self-auto whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  undo
                </span>
                <span>Annuler ce lot d’import</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-md">
            <article className="p-gutter-md rounded border border-light-outline-variant bg-light-surface">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Fiches créées
              </p>
              <p className="font-headline text-display-md-mobile text-success tabular-nums mt-1">
                {commitReport.createdCount}
              </p>
            </article>
            <article className="p-gutter-md rounded border border-light-outline-variant bg-light-surface">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Mises à jour
              </p>
              <p className="font-headline text-display-md-mobile text-light-secondary tabular-nums mt-1">
                {commitReport.updatedCount}
              </p>
            </article>
            <article className="p-gutter-md rounded border border-light-outline-variant bg-light-surface">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Clients auto-créés
              </p>
              <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums mt-1">
                {commitReport.autoCreatedClientsCount}
              </p>
            </article>
            <article className="p-gutter-md rounded border border-light-outline-variant bg-light-surface">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Comptes ouverts
              </p>
              <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums mt-1">
                {commitReport.accountsCreatedCount}
              </p>
            </article>
            <article className="p-gutter-md rounded border border-light-outline-variant bg-light-surface">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Lignes écartées
              </p>
              <p className="font-headline text-display-md-mobile text-light-on-surface-variant tabular-nums mt-1">
                {commitReport.skippedCount}
              </p>
            </article>
          </div>

          {commitReport.incompleteContractsCount > 0 && (
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Note : {commitReport.incompleteContractsCount} contrat(s) importé(s) avec ventilation financière partielle sont marqués comme historique incomplet et pourront être complétés ultérieurement depuis la fiche contrat.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() =>
                resetWizardState(
                  entity === 'clients'
                    ? 'contracts'
                    : entity === 'contracts'
                      ? 'claims'
                      : 'clients'
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>Importer un autre fichier</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(targetPageAfterImport)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
            >
              <span>{targetLabelAfterImport}</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
