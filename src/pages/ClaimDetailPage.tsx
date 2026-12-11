import React, { useState } from 'react';
import { ClaimStatusBadge, DocumentCategoryBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { DocumentCategory, DocumentItem, FileFormat } from '../types';

type ClaimTab = 'infos' | 'docs' | 'hist' | 'suivi';

export const ClaimDetailPage: React.FC = () => {
  const {
    claims,
    contracts,
    documents,
    navParams,
    navigate,
    getClientById,
    addDocument,
    showToast,
  } = useApp();

  const claim = claims.find((c) => c.id === navParams.claimId) ?? claims[0];
  const client = claim ? getClientById(claim.clientId) : undefined;
  const linkedContract = claim
    ? contracts.find(
        (ct) => ct.reference.trim().toLowerCase() === claim.contractRef.trim().toLowerCase()
      )
    : undefined;
  const claimDocs = claim
    ? documents.filter(
        (d) =>
          d.relatedRef === claim.reference ||
          (d.clientId === claim.clientId &&
            (d.category === 'Constats' ||
              d.category === 'Photos' ||
              d.category === 'Documents de sinistres' ||
              d.category === 'Factures') &&
            d.relatedRef === claim.reference)
      )
    : [];

  const [activeTab, setActiveTab] = useState<ClaimTab>('infos');
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [showAddDocModal, setShowAddDocModal] = useState(false);

  const [docName, setDocName] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('Documents de sinistres');
  const [docFileType, setDocFileType] = useState<FileFormat>('PDF');
  const [docError, setDocError] = useState(false);

  if (!claim) {
    return (
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Aucun dossier de sinistre sélectionné.
        </p>
        <button
          type="button"
          onClick={() => navigate('claims')}
          className="mt-4 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
        >
          Retour aux sinistres
        </button>
      </div>
    );
  }

  const handleOpenAddDoc = () => {
    setDocName('');
    setDocCategory('Documents de sinistres');
    setDocFileType('PDF');
    setDocError(false);
    setShowAddDocModal(true);
  };

  const handleSubmitDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) {
      setDocError(true);
      return;
    }
    addDocument({
      name: docName.trim(),
      category: docCategory,
      clientId: claim.clientId,
      relatedRef: claim.reference,
      fileType: docFileType,
      fileSize: '780 Ko',
    });
    setShowAddDocModal(false);
    showToast(`Document « ${docName.trim()} » ajouté au dossier ${claim.reference}.`);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!docName.trim()) {
      setDocName(f.name);
    }
    const ext = f.name.split('.').pop()?.toUpperCase();
    if (ext === 'JPG' || ext === 'JPEG') setDocFileType('JPG');
    else if (ext === 'PNG') setDocFileType('PNG');
    else if (ext === 'DOCX' || ext === 'DOC') setDocFileType('DOCX');
    else setDocFileType('PDF');
  };

  return (
    <>
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant"
      >
        <button
          type="button"
          onClick={() => navigate('claims')}
          className="hover:text-light-primary hover:underline font-body text-body-sm"
        >
          Sinistres
        </button>
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          chevron_right
        </span>
        <span className="text-light-on-surface font-label text-label-md">{claim.reference}</span>
      </nav>

      {/* Claim Header Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col xl:flex-row xl:items-center xl:justify-between gap-gutter-md">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {claim.reference}
            </h1>
            <ClaimStatusBadge status={claim.status} />
          </div>
          <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-1 font-body text-body-md text-light-on-surface-variant">
            {client ? (
              <button
                type="button"
                onClick={() => navigate('client-detail', { clientId: client.id })}
                className="font-title text-title-sm text-light-on-surface hover:text-light-primary hover:underline"
              >
                {client.name}
              </button>
            ) : (
              <span className="font-title text-title-sm text-light-on-surface">Client</span>
            )}
            <span>· {claim.type}</span>
            <span>
              · Contrat{' '}
              {linkedContract ? (
                <button
                  type="button"
                  onClick={() => navigate('contracts', { contractId: linkedContract.id })}
                  className="font-mono text-mono-md text-light-primary hover:underline"
                >
                  {claim.contractRef}
                </button>
              ) : (
                <span className="font-mono text-mono-md text-light-on-surface">
                  {claim.contractRef}
                </span>
              )}
            </span>
            <span>· {claim.company}</span>
            <span className="tabular-nums">· Sinistre le {claim.incidentDate}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('claim-update', { claimId: claim.id })}
            className="inline-flex items-center gap-gutter-xs px-3.5 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              edit
            </span>
            <span>Modifier le dossier</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('suivi')}
            className="inline-flex items-center gap-gutter-xs px-3.5 py-2 bg-light-secondary text-light-on-secondary rounded font-label text-label-lg hover:bg-brand-teal"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_comment
            </span>
            <span>Ajouter une observation</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('claim-update', { claimId: claim.id })}
            className="inline-flex items-center gap-gutter-xs px-3.5 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              schedule
            </span>
            <span>Enregistrer une relance</span>
          </button>
        </div>
      </section>

      {/* 4 Tabs Container */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
        <div
          role="tablist"
          className="border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center gap-gutter-md overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'infos'}
            onClick={() => setActiveTab('infos')}
            className={`py-3.5 border-b-2 font-label text-label-lg whitespace-nowrap ${
              activeTab === 'infos'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Informations
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'docs'}
            onClick={() => setActiveTab('docs')}
            className={`py-3.5 border-b-2 font-label text-label-lg whitespace-nowrap ${
              activeTab === 'docs'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Documents ({claimDocs.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hist'}
            onClick={() => setActiveTab('hist')}
            className={`py-3.5 border-b-2 font-label text-label-lg whitespace-nowrap ${
              activeTab === 'hist'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Historique
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'suivi'}
            onClick={() => setActiveTab('suivi')}
            className={`py-3.5 border-b-2 font-label text-label-lg whitespace-nowrap ${
              activeTab === 'suivi'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Suivi
          </button>
        </div>

        {/* Tab 1: Informations */}
        {activeTab === 'infos' && (
          <div
            role="tabpanel"
            className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-lg"
          >
            <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">Client</dt>
                <dd className="font-title text-title-sm text-light-on-surface text-right">
                  {client ? `${client.name} (${client.phone})` : 'Client'}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">Contrat</dt>
                <dd className="font-mono text-mono-md text-light-on-surface">
                  {linkedContract ? (
                    <button
                      type="button"
                      onClick={() => navigate('contracts', { contractId: linkedContract.id })}
                      className="text-light-primary hover:underline"
                    >
                      {claim.contractRef}
                    </button>
                  ) : (
                    claim.contractRef
                  )}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Compagnie
                </dt>
                <dd className="font-body text-body-md text-light-on-surface">{claim.company}</dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Date de l&apos;incident
                </dt>
                <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                  {claim.incidentDate}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Date de déclaration
                </dt>
                <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                  {claim.declaredDate}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">Lieu</dt>
                <dd className="font-body text-body-md text-light-on-surface text-right">
                  {claim.location || 'Non précisé'}
                </dd>
              </div>
            </dl>

            <div className="border border-light-outline-variant rounded-md p-4 flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-label text-label-md text-light-on-surface-variant">
                  Description des circonstances
                </h2>
                <p className="font-body text-body-md text-light-on-surface mt-1 text-pretty">
                  {claim.description}
                </p>
              </div>
              <div className="pt-3 border-t border-light-outline-variant">
                <h2 className="font-label text-label-md text-light-on-surface-variant">
                  Observations
                </h2>
                <p className="font-body text-body-md text-light-on-surface mt-1 text-pretty">
                  {claim.observations || 'Aucune observation complémentaire.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Documents */}
        {activeTab === 'docs' && (
          <div role="tabpanel" className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Pièces du dossier
              </h2>
              <button
                type="button"
                onClick={handleOpenAddDoc}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  upload_file
                </span>
                <span>Ajouter un document</span>
              </button>
            </div>

            {claimDocs.length > 0 ? (
              <div className="overflow-x-auto border border-light-outline-variant rounded-md">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface border-b border-light-outline-variant">
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                      >
                        Nom du document
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                      >
                        Catégorie
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                      >
                        Date d&apos;ajout
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant"
                      >
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {claimDocs.map((doc) => (
                      <tr key={doc.id} className="hover:bg-light-surface-container-low">
                        <td className="px-4 py-3 font-title text-title-sm text-light-on-surface">
                          {doc.name}
                        </td>
                        <td className="px-4 py-3">
                          <DocumentCategoryBadge category={doc.category} />
                        </td>
                        <td className="px-4 py-3 font-body text-body-md text-light-on-surface-variant tabular-nums">
                          {doc.addedAt}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                          >
                            Consulter
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-gutter-lg border border-light-outline-variant rounded-md text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Aucune pièce jointe pour ce sinistre pour le moment.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Historique */}
        {activeTab === 'hist' && (
          <div role="tabpanel" className="p-gutter-md lg:p-gutter-lg">
            <ol className="border-l-2 border-light-outline-variant pl-gutter-md flex flex-col gap-gutter-md">
              {claim.history.map((entry) => (
                <li key={entry.id}>
                  <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                    {entry.date} · Par {entry.author}
                  </p>
                  <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                    {entry.title}
                  </p>
                  {entry.detail && (
                    <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                      {entry.detail}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Tab 4: Suivi */}
        {activeTab === 'suivi' && (
          <div
            role="tabpanel"
            className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-lg"
          >
            <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Statut actuel
                </dt>
                <dd>
                  <ClaimStatusBadge status={claim.status} />
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Dernière mise à jour
                </dt>
                <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                  {claim.lastUpdated}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <dt className="font-label text-label-md text-light-on-surface-variant">
                  Prochaine date de relance
                </dt>
                <dd className="font-title text-title-sm text-light-primary tabular-nums">
                  {claim.nextRelanceDate || '—'}
                </dd>
              </div>
            </dl>

            <div className="border border-light-outline-variant rounded-md p-4 flex flex-col justify-between gap-gutter-md">
              <div>
                <h2 className="font-label text-label-md text-light-on-surface-variant">
                  Derniers échanges (saisie manuelle)
                </h2>
                <p className="font-body text-body-md text-light-on-surface mt-1 text-pretty">
                  {claim.lastExchange || 'Aucun échange enregistré.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('claim-update', { claimId: claim.id })}
                className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-brand-navy/90"
              >
                <span>Ajouter une observation</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Add Document Modal */}
      {showAddDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Ajouter un document au sinistre
              </h2>
              <button
                type="button"
                onClick={() => setShowAddDocModal(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmitDoc} className="p-gutter-lg flex flex-col gap-gutter-md">
              {docError && (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  Veuillez saisir le nom du document.
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-label-md text-light-on-surface">
                  Nom du document *
                </label>
                <input
                  type="text"
                  value={docName}
                  onChange={(e) => {
                    setDocName(e.target.value);
                    setDocError(false);
                  }}
                  placeholder="Ex : Devis_garage_plateau.pdf"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <div className="flex flex-col gap-1.5">
                  <label className="font-label text-label-md text-light-on-surface">
                    Catégorie
                  </label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="Documents de sinistres">Documents de sinistres</option>
                    <option value="Constats">Constats</option>
                    <option value="Factures">Factures</option>
                    <option value="Photos">Photos</option>
                    <option value="Autres">Autres</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="font-label text-label-md text-light-on-surface">
                    Format
                  </label>
                  <select
                    value={docFileType}
                    onChange={(e) => setDocFileType(e.target.value as FileFormat)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="PDF">PDF</option>
                    <option value="JPG">JPG</option>
                    <option value="PNG">PNG</option>
                    <option value="DOCX">DOCX</option>
                  </select>
                </div>
              </div>
              <label className="flex flex-col items-center justify-center gap-1 p-3 border border-dashed border-light-outline rounded bg-light-surface hover:bg-light-surface-container-low cursor-pointer text-center">
                <span className="material-symbols-outlined text-[22px] text-light-primary">
                  upload_file
                </span>
                <span className="font-label text-label-md text-light-on-surface">
                  Choisir un fichier local
                </span>
                <input type="file" onChange={handleFilePick} className="sr-only" />
              </label>
              <div className="flex items-center justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setShowAddDocModal(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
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

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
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
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm min-h-[220px]">
                <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low text-light-primary">
                  <span className="material-symbols-outlined text-[28px]">description</span>
                </span>
                <p className="font-title text-title-md text-light-on-surface">{previewDoc.name}</p>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                  Pièce rattachée au dossier <span className="font-mono">{claim.reference}</span>.
                  Prévisualisation locale disponible pour vérification rapide.
                </p>
              </div>
            </div>
            <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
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
    </>
  );
};
