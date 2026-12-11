import React, { useMemo, useState } from 'react';
import { DocumentCategoryBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { DocumentCategory, DocumentItem, FileFormat } from '../types';
import { parseFrDateStrict } from '../utils/productionExport';

const CATEGORY_OPTIONS: DocumentCategory[] = [
  'Documents clients',
  'Contrats',
  'Attestations',
  'Constats',
  'Factures',
  'Photos',
  'Documents de sinistres',
  'Autres',
];

function getFileIcon(format: FileFormat): { icon: string; colorClass: string } {
  if (format === 'JPG' || format === 'PNG') {
    return { icon: 'image', colorClass: 'text-light-secondary' };
  }
  if (format === 'DOCX') {
    return { icon: 'article', colorClass: 'text-info' };
  }
  return { icon: 'picture_as_pdf', colorClass: 'text-light-error' };
}

const REFERENCE_TODAY = parseFrDateStrict('02/12/2026')!;

function getDateBucket(dateStr: string): '7d' | 'month' | 'year' | 'older' {
  const dt = parseFrDateStrict(dateStr);
  if (!dt) return 'older';
  const diffDays = Math.round((REFERENCE_TODAY.getTime() - dt.getTime()) / 86400000);
  if (diffDays >= 0 && diffDays <= 7) {
    return '7d';
  }
  if (
    (diffDays >= 0 && diffDays <= 30) ||
    (dt.getUTCFullYear() === 2026 && dt.getUTCMonth() === 11)
  ) {
    return 'month';
  }
  if (dt.getUTCFullYear() === 2026) {
    return 'year';
  }
  return 'older';
}

export const DocumentsPage: React.FC = () => {
  const {
    documents,
    clients,
    contracts,
    claims,
    getClientName,
    addDocument,
    updateDocument,
    deleteDocument,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | 'month' | 'year'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'PDF' | 'JPG' | 'DOCX'>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [formError, setFormError] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<DocumentCategory>('Documents clients');
  const [formClientId, setFormClientId] = useState(clients[0]?.id ?? 'cli-1');
  const [formLinkKind, setFormLinkKind] = useState<'none' | 'contract' | 'claim'>('none');
  const [formRelatedRef, setFormRelatedRef] = useState('');
  const [formFileType, setFormFileType] = useState<FileFormat>('PDF');
  const [formFileSize, setFormFileSize] = useState('1,1 Mo');
  const [formDesc, setFormDesc] = useState('');

  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);

  const totalDocsCount = documents.length;
  const clientDocsCount = documents.filter((d) => d.category === 'Documents clients').length;
  const contractDocsCount = documents.filter(
    (d) => d.category === 'Contrats' || d.category === 'Attestations'
  ).length;
  const claimDocsCount = documents.filter(
    (d) =>
      d.category === 'Constats' ||
      d.category === 'Factures' ||
      d.category === 'Photos' ||
      d.category === 'Documents de sinistres'
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchQ =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.relatedRef.toLowerCase().includes(q) ||
        getClientName(doc.clientId).toLowerCase().includes(q);
      const matchCat = categoryFilter === 'all' || doc.category === categoryFilter;
      const matchCli = clientFilter === 'all' || doc.clientId === clientFilter;
      const bucket = getDateBucket(doc.addedAt);
      const matchDate =
        dateFilter === 'all' ||
        (dateFilter === '7d' && bucket === '7d') ||
        (dateFilter === 'month' && (bucket === '7d' || bucket === 'month')) ||
        (dateFilter === 'year' && (bucket === '7d' || bucket === 'month' || bucket === 'year'));
      const matchType =
        typeFilter === 'all' ||
        (typeFilter === 'JPG'
          ? doc.fileType === 'JPG' || doc.fileType === 'PNG'
          : doc.fileType === typeFilter);
      return matchQ && matchCat && matchCli && matchDate && matchType;
    });
  }, [documents, search, categoryFilter, clientFilter, dateFilter, typeFilter, getClientName]);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setClientFilter('all');
    setDateFilter('all');
    setTypeFilter('all');
  };

  const openAddModal = () => {
    setEditingDoc(null);
    setFormName('');
    setFormCategory('Documents clients');
    setFormClientId(clients[0]?.id ?? 'cli-1');
    setFormLinkKind('none');
    setFormRelatedRef('');
    setFormFileType('PDF');
    setFormFileSize('1,1 Mo');
    setFormDesc('');
    setFormError(false);
    setFormModalOpen(true);
  };

  const openEditModal = (doc: DocumentItem) => {
    setEditingDoc(doc);
    setFormName(doc.name);
    setFormCategory(doc.category);
    setFormClientId(doc.clientId);
    const isClaimRef = claims.some((c) => c.reference === doc.relatedRef);
    const isContractRef = contracts.some((c) => c.reference === doc.relatedRef);
    if (isClaimRef) {
      setFormLinkKind('claim');
      setFormRelatedRef(doc.relatedRef);
    } else if (isContractRef) {
      setFormLinkKind('contract');
      setFormRelatedRef(doc.relatedRef);
    } else {
      setFormLinkKind('none');
      setFormRelatedRef('');
    }
    setFormFileType(doc.fileType);
    setFormFileSize(doc.fileSize);
    setFormDesc(doc.description ?? '');
    setFormError(false);
    setFormModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!formName.trim()) setFormName(file.name);
    const ext = file.name.split('.').pop()?.toUpperCase();
    if (ext === 'JPG' || ext === 'JPEG') setFormFileType('JPG');
    else if (ext === 'PNG') setFormFileType('PNG');
    else if (ext === 'DOCX' || ext === 'DOC') setFormFileType('DOCX');
    else setFormFileType('PDF');
    const kb = Math.max(120, Math.round(file.size / 1024));
    setFormFileSize(kb >= 1024 ? `${(kb / 1024).toFixed(1).replace('.', ',')} Mo` : `${kb} Ko`);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError(true);
      return;
    }
    const relatedRef =
      formLinkKind === 'none' ? 'Dossier client' : formRelatedRef.trim() || 'Dossier client';

    if (editingDoc) {
      updateDocument(editingDoc.id, {
        name: formName.trim(),
        category: formCategory,
        clientId: formClientId,
        relatedRef,
        fileType: formFileType,
        fileSize: formFileSize,
        description: formDesc.trim() || undefined,
      });
      showToast(`Document « ${formName.trim()} » mis à jour.`);
    } else {
      addDocument({
        name: formName.trim(),
        category: formCategory,
        clientId: formClientId,
        relatedRef,
        fileType: formFileType,
        fileSize: formFileSize,
        description: formDesc.trim() || undefined,
      });
      showToast(`Document « ${formName.trim()} » enregistré.`);
    }
    setFormModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const removedName = deleteTarget.name;
    deleteDocument(deleteTarget.id);
    setDeleteTarget(null);
    showToast(`Document « ${removedName} » supprimé.`);
  };

  return (
    <>
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Documents</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Retrouvez et organisez facilement tous les documents de votre cabinet.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90 self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Ajouter un document</span>
        </button>
      </section>

      {/* 4 KPI Cards */}
      <section
        aria-label="Indicateurs des documents"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Nombre total de documents
            </span>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              folder_copy
            </span>
          </div>
          <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
            {totalDocsCount}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Documents clients
            </span>
            <span className="material-symbols-outlined text-[20px] text-light-secondary" aria-hidden="true">
              badge
            </span>
          </div>
          <p className="font-headline text-display-md-mobile text-light-secondary tabular-nums">
            {clientDocsCount}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Documents contrats
            </span>
            <span className="material-symbols-outlined text-[20px] text-info" aria-hidden="true">
              description
            </span>
          </div>
          <p className="font-headline text-display-md-mobile text-info tabular-nums">
            {contractDocsCount}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Documents sinistres
            </span>
            <span className="material-symbols-outlined text-[20px] text-warning" aria-hidden="true">
              report_problem
            </span>
          </div>
          <p className="font-headline text-display-md-mobile text-warning tabular-nums">
            {claimDocsCount}
          </p>
        </article>
      </section>

      {/* Search & Filters */}
      <section
        aria-label="Filtres des documents"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm"
      >
        <label className="relative flex items-center">
          <span className="sr-only">Rechercher par nom de document</span>
          <span
            className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom du document..."
            className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
        </label>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
          aria-label="Catégorie"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes catégories</option>
          {CATEGORY_OPTIONS.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          aria-label="Client associé"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous les clients</option>
          {clients.map((cli) => (
            <option key={cli.id} value={cli.id}>
              {cli.name}
            </option>
          ))}
        </select>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as 'all' | '7d' | 'month' | 'year')}
          aria-label="Date d'ajout"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Toutes les dates</option>
          <option value="7d">7 derniers jours</option>
          <option value="month">Ce mois</option>
          <option value="year">Cette année</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | 'PDF' | 'JPG' | 'DOCX')}
          aria-label="Type de fichier"
          className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
        >
          <option value="all">Tous types de fichiers</option>
          <option value="PDF">PDF</option>
          <option value="JPG">JPG / PNG</option>
          <option value="DOCX">DOCX</option>
        </select>
      </section>

      {/* Documents Table */}
      <section
        aria-label="Tableau des documents"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th
                    scope="col"
                    className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Nom du document
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Catégorie
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Client associé
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Contrat ou sinistre associé
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Date d&apos;ajout
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((doc) => {
                  const { icon, colorClass } = getFileIcon(doc.fileType);
                  return (
                    <tr key={doc.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`material-symbols-outlined text-[20px] ${colorClass}`}
                            aria-hidden="true"
                          >
                            {icon}
                          </span>
                          <span className="font-title text-title-sm text-light-on-surface">
                            {doc.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <DocumentCategoryBadge category={doc.category} />
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                        {getClientName(doc.clientId)}
                      </td>
                      <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                        {doc.relatedRef}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-light-surface-variant text-light-on-surface font-mono text-mono-md">
                          {doc.fileType}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                        {doc.addedAt}
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                          >
                            Consulter
                          </button>
                          <button
                            type="button"
                            onClick={() => showToast(`Téléchargement lancé : ${doc.name}`)}
                            aria-label="Télécharger"
                            className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              download
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(doc)}
                            aria-label="Modifier les informations"
                            className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            aria-label="Supprimer le document"
                            className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-on-surface-variant">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                folder_off
              </span>
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Aucun document trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Aucun document ne correspond aux critères sélectionnés. Modifiez vos filtres ou
              ajoutez un nouveau document.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </section>

      {/* Modal: Ajouter / Modifier un document */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                {editingDoc ? 'Modifier les informations' : 'Ajouter un document'}
              </h2>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmitForm} className="p-gutter-lg flex flex-col gap-gutter-md">
              {formError && (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  Veuillez renseigner le nom du document et sélectionner une catégorie.
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="input-doc-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Nom du document *
                </label>
                <input
                  id="input-doc-name"
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    setFormError(false);
                  }}
                  placeholder="Ex : Carte grise — Renault Kangoo"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="input-doc-cat"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Catégorie *
                  </label>
                  <select
                    id="input-doc-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as DocumentCategory)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="input-doc-client"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Client associé *
                  </label>
                  <select
                    id="input-doc-client"
                    value={formClientId}
                    onChange={(e) => setFormClientId(e.target.value)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {clients.map((cli) => (
                      <option key={cli.id} value={cli.id}>
                        {cli.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="input-doc-link-kind"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Dossier associé (facultatif)
                  </label>
                  <select
                    id="input-doc-link-kind"
                    value={formLinkKind}
                    onChange={(e) => {
                      const nextKind = e.target.value as 'none' | 'contract' | 'claim';
                      setFormLinkKind(nextKind);
                      if (nextKind === 'none') {
                        setFormRelatedRef('');
                      } else if (nextKind === 'contract') {
                        const firstForClient = contracts.find((c) => c.clientId === formClientId);
                        setFormRelatedRef(firstForClient?.reference ?? contracts[0]?.reference ?? '');
                      } else {
                        const firstForClient = claims.find((c) => c.clientId === formClientId);
                        setFormRelatedRef(firstForClient?.reference ?? claims[0]?.reference ?? '');
                      }
                    }}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="none">Dossier client général</option>
                    <option value="contract">Contrat d&apos;assurance</option>
                    <option value="claim">Dossier sinistre</option>
                  </select>
                </div>

                {formLinkKind === 'contract' && (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="input-doc-contract"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Référence du contrat
                    </label>
                    <select
                      id="input-doc-contract"
                      value={formRelatedRef}
                      onChange={(e) => setFormRelatedRef(e.target.value)}
                      className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                    >
                      <option value="">Choisir un contrat...</option>
                      {[...contracts]
                        .sort((a, b) =>
                          a.clientId === formClientId && b.clientId !== formClientId
                            ? -1
                            : b.clientId === formClientId && a.clientId !== formClientId
                              ? 1
                              : 0
                        )
                        .map((ct) => (
                          <option key={ct.id} value={ct.reference}>
                            {ct.reference} — {getClientName(ct.clientId)}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {formLinkKind === 'claim' && (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="input-doc-claim"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Référence du sinistre
                    </label>
                    <select
                      id="input-doc-claim"
                      value={formRelatedRef}
                      onChange={(e) => setFormRelatedRef(e.target.value)}
                      className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                    >
                      <option value="">Choisir un sinistre...</option>
                      {[...claims]
                        .sort((a, b) =>
                          a.clientId === formClientId && b.clientId !== formClientId
                            ? -1
                            : b.clientId === formClientId && a.clientId !== formClientId
                              ? 1
                              : 0
                        )
                        .map((cl) => (
                          <option key={cl.id} value={cl.reference}>
                            {cl.reference} — {getClientName(cl.clientId)}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Fichier à importer
                </span>
                <label className="flex flex-col items-center justify-center gap-1 p-4 border border-dashed border-light-outline rounded bg-light-surface hover:bg-light-surface-container-low cursor-pointer text-center">
                  <span className="material-symbols-outlined text-[24px] text-light-primary">
                    upload_file
                  </span>
                  <span className="font-label text-label-md text-light-on-surface">
                    Sélectionner un fichier PDF, JPG, PNG ou DOCX
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Format actuel : {formFileType} · {formFileSize}
                  </span>
                  <input type="file" onChange={handleFileChange} className="sr-only" />
                </label>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="input-doc-desc"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Description (facultative)
                </label>
                <textarea
                  id="input-doc-desc"
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Précisions utiles pour le cabinet..."
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Prévisualisation du document */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-2xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {previewDoc.name}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {previewDoc.category} · {previewDoc.fileType} · {previewDoc.fileSize}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Fermer l'aperçu"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg bg-light-surface flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm min-h-[240px]">
                <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low text-light-primary">
                  <span className="material-symbols-outlined text-[28px]">description</span>
                </span>
                <p className="font-title text-title-md text-light-on-surface">{previewDoc.name}</p>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                  {previewDoc.description ||
                    'Aperçu du document conservé dans la GED du cabinet Teranga Assurances.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm text-left bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Client associé
                  </span>
                  <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                    {getClientName(previewDoc.clientId)}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Référence liée
                  </span>
                  <p className="font-mono text-mono-md text-light-on-surface mt-0.5">
                    {previewDoc.relatedRef}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Ajouté le
                  </span>
                  <p className="font-body text-body-md text-light-on-surface tabular-nums mt-0.5">
                    {previewDoc.addedAt}
                  </p>
                </div>
              </div>
            </div>
            <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  const name = previewDoc.name;
                  setPreviewDoc(null);
                  showToast(`Téléchargement lancé : ${name}`);
                }}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
              >
                Télécharger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirmation de suppression */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-error-container text-light-on-error-container shrink-0">
                <span className="material-symbols-outlined text-[20px]">delete_forever</span>
              </span>
              <div>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Supprimer ce document ?
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Voulez-vous vraiment supprimer « {deleteTarget.name} » ?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded bg-light-error text-light-on-error hover:bg-light-error/90 font-label text-label-lg"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
