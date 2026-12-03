import React, { useState } from 'react';
import {
  ClaimStatusBadge,
  ClientTypeBadge,
  ContractStatusBadge,
} from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import { ClientType, DocumentCategory, DocumentItem } from '../types';

type TabKey = 'infos' | 'contrats' | 'sinistres' | 'documents' | 'historique';

export const ClientDetailPage: React.FC = () => {
  const {
    clients,
    contracts,
    claims,
    documents,
    navParams,
    navigate,
    updateClient,
    addDocument,
    showToast,
  } = useApp();

  const client =
    clients.find((c) => c.id === navParams.clientId) ?? clients[0];

  const [activeTab, setActiveTab] = useState<TabKey>('infos');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  const [editName, setEditName] = useState(client.name);
  const [editType, setEditType] = useState<ClientType>(client.type);
  const [editPhone, setEditPhone] = useState(client.phone);
  const [editEmail, setEditEmail] = useState(client.email);
  const [editAddress, setEditAddress] = useState(client.address);
  const [editNotes, setEditNotes] = useState(client.notes);

  const [newDocName, setNewDocName] = useState('');
  const [newDocCat, setNewDocCat] = useState<DocumentCategory>('Documents clients');

  const clientContracts = contracts.filter((ct) => ct.clientId === client.id);
  const clientClaims = claims.filter((cl) => cl.clientId === client.id);
  const clientDocs = documents.filter((d) => d.clientId === client.id);

  const initials = client.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  const openEdit = () => {
    setEditName(client.name);
    setEditType(client.type);
    setEditPhone(client.phone);
    setEditEmail(client.email);
    setEditAddress(client.address);
    setEditNotes(client.notes);
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateClient(client.id, {
      name: editName.trim(),
      type: editType,
      phone: editPhone.trim(),
      email: editEmail.trim(),
      address: editAddress.trim(),
      notes: editNotes.trim(),
    });
    setEditModalOpen(false);
    showToast(`Fiche client de ${editName.trim()} mise à jour.`);
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocName.trim()) return;
    addDocument({
      name: newDocName.trim(),
      category: newDocCat,
      clientId: client.id,
      relatedRef: 'Dossier client',
      fileType: 'PDF',
      fileSize: '640 Ko',
    });
    setNewDocName('');
    setDocModalOpen(false);
    setActiveTab('documents');
    showToast('Document ajouté au dossier client.');
  };

  const historyList = client.history ?? [
    {
      id: 'default-h',
      title: 'Création de la fiche client',
      author: 'Moussa Diallo',
      date: client.createdAt,
    },
  ];

  return (
    <>
      {/* Breadcrumb */}
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant"
      >
        <button
          type="button"
          onClick={() => navigate('clients')}
          className="hover:text-light-primary hover:underline font-body text-body-sm"
        >
          Clients
        </button>
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          chevron_right
        </span>
        <span className="text-light-on-surface font-label text-label-md">
          Fiche client
        </span>
      </nav>

      {/* Client Header Card */}
      <section
        aria-label="En-tête du client"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col xl:flex-row xl:items-center xl:justify-between gap-gutter-md"
      >
        <div className="flex items-start sm:items-center gap-gutter-md">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-primary text-light-on-primary font-headline text-headline-md shrink-0">
            {initials}
          </span>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                {client.name}
              </h1>
              <ClientTypeBadge type={client.type} />
            </div>
            <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-1 font-body text-body-md text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                <span
                  className="material-symbols-outlined text-[16px] text-light-outline"
                  aria-hidden="true"
                >
                  call
                </span>
                {client.phone}
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-body-md text-light-on-surface-variant">
                <span
                  className="material-symbols-outlined text-[16px] text-light-outline"
                  aria-hidden="true"
                >
                  mail
                </span>
                {client.email || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Actions + Edit */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg transition-colors hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              edit
            </span>
            <span>Modifier</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('contract-new', { preselectedClientId: client.id })}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              note_add
            </span>
            <span>Ajouter un contrat</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('claim-new', { preselectedClientId: client.id })}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-secondary text-light-on-secondary rounded font-label text-label-lg transition-colors hover:bg-brand-teal whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              report_problem
            </span>
            <span>Déclarer un sinistre</span>
          </button>

          <button
            type="button"
            onClick={() => setDocModalOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg transition-colors hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload_file
            </span>
            <span>Ajouter un document</span>
          </button>
        </div>
      </section>

      {/* Client Tabs Container */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
        <div
          role="tablist"
          aria-label="Sections de la fiche client"
          className="border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center gap-gutter-md overflow-x-auto"
        >
          {(
            [
              { key: 'infos', label: 'Informations générales' },
              { key: 'contrats', label: 'Contrats', count: clientContracts.length },
              { key: 'sinistres', label: 'Sinistres', count: clientClaims.length },
              { key: 'documents', label: 'Documents', count: clientDocs.length },
              { key: 'historique', label: 'Historique' },
            ] as { key: TabKey; label: string; count?: number }[]
          ).map((t) => {
            const selected = activeTab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(t.key)}
                className={`py-3.5 border-b-2 font-label text-label-lg whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
                  selected
                    ? 'border-light-primary text-light-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low text-light-primary font-label text-label-sm tabular-nums">
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Informations générales */}
        {activeTab === 'infos' && (
          <div
            role="tabpanel"
            className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-lg"
          >
            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Coordonnées
              </h2>
              <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Nom complet
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {client.name}
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Téléphone
                  </dt>
                  <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {client.phone}
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Adresse e-mail
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {client.email || '—'}
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Client depuis le
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                    {client.createdAt}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Adresse &amp; notes
              </h2>
              <div className="border border-light-outline-variant rounded-md p-4 flex flex-col gap-gutter-md">
                <div>
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    Adresse
                  </p>
                  <p className="font-body text-body-md text-light-on-surface mt-1">
                    {client.address || 'Non renseignée'}
                  </p>
                </div>
                <div className="pt-3 border-t border-light-outline-variant">
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    Informations complémentaires
                  </p>
                  <p className="font-body text-body-md text-light-on-surface mt-1 text-pretty">
                    {client.notes || 'Aucune note enregistrée.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Contrats */}
        {activeTab === 'contrats' && (
          <div role="tabpanel" className="overflow-x-auto">
            {clientContracts.length === 0 ? (
              <div className="p-gutter-lg text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Aucun contrat enregistré pour ce client.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Référence
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Compagnie
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Type d&apos;assurance
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Prime annuelle
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Date d&apos;échéance
                    </th>
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Statut
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {clientContracts.map((ct) => (
                    <tr
                      key={ct.id}
                      onClick={() => navigate('contracts', { contractId: ct.id })}
                      className="hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface">
                        {ct.reference}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                        {ct.company}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {ct.type}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                        {formatFcfa(ct.premiumFcfa)}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                        {ct.endDate}
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                        <ContractStatusBadge
                          status={ct.status}
                          label={
                            ct.status === 'À renouveler' && ct.daysRemaining > 0
                              ? `À renouveler (J-${ct.daysRemaining})`
                              : undefined
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: Sinistres */}
        {activeTab === 'sinistres' && (
          <div role="tabpanel" className="overflow-x-auto">
            {clientClaims.length === 0 ? (
              <div className="p-gutter-lg text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Aucun sinistre déclaré pour ce client.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Référence
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Type de sinistre
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Contrat associé
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Date du sinistre
                    </th>
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Statut
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {clientClaims.map((cl) => (
                    <tr
                      key={cl.id}
                      onClick={() => navigate('claim-detail', { claimId: cl.id })}
                      className="hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface">
                        {cl.reference}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                        {cl.type}
                      </td>
                      <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                        {cl.contractRef}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                        {cl.incidentDate}
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5">
                        <ClaimStatusBadge status={cl.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 4: Documents */}
        {activeTab === 'documents' && (
          <div role="tabpanel" className="overflow-x-auto">
            {clientDocs.length === 0 ? (
              <div className="p-gutter-lg text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Aucun document rattaché pour le moment.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Nom du document
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Catégorie
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Élément lié
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Date d&apos;ajout
                    </th>
                    <th className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {clientDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                        {doc.name}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {doc.category}
                      </td>
                      <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                        {doc.relatedRef}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                        {doc.addedAt}
                      </td>
                      <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          Consulter
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 5: Historique */}
        {activeTab === 'historique' && (
          <div role="tabpanel" className="p-gutter-md lg:p-gutter-lg">
            <ul className="flex flex-col divide-y divide-light-outline-variant">
              {historyList.map((entry) => (
                <li
                  key={entry.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="font-title text-title-sm text-light-on-surface">
                      {entry.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                      Par {entry.author}
                    </p>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {entry.date}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Modal: Edit Client */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Modifier le client
              </h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Nom / Raison sociale *
                </span>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Téléphone *
                  </span>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    E-mail
                  </span>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Adresse</span>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Notes</span>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Document */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Ajouter un document
              </h2>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleAddDoc} className="p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Nom du document *
                </span>
                <input
                  type="text"
                  required
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  placeholder="Ex. Passeport_Client.pdf"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Catégorie
                </span>
                <select
                  value={newDocCat}
                  onChange={(e) => setNewDocCat(e.target.value as DocumentCategory)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="Documents clients">Documents clients</option>
                  <option value="Contrats">Contrats</option>
                  <option value="Attestations">Attestations</option>
                  <option value="Autres">Autres</option>
                </select>
              </label>
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Preview Document */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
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
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg bg-light-surface text-center flex flex-col items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low text-light-primary">
                <span className="material-symbols-outlined text-[28px]">description</span>
              </span>
              <p className="font-title text-title-md text-light-on-surface">{previewDoc.name}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Élément lié : {previewDoc.relatedRef} · Ajouté le {previewDoc.addedAt}
              </p>
            </div>
            <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant flex justify-end gap-gutter-sm">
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
                  showToast(`Téléchargement lancé : ${previewDoc.name}`);
                  setPreviewDoc(null);
                }}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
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
