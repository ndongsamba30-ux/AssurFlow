import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ClaimStatus, ClaimType, DocumentItem, InsuranceCompany } from '../types';
import { getSelectableCompanies } from '../utils/referentials';

export const DeclareClaimPage: React.FC = () => {
  const { clients, contracts, insuranceCompanies, navParams, navigate, addClaim, showToast } =
    useApp();

  const initialClientId =
    navParams.preselectedClientId &&
    clients.some((c) => c.id === navParams.preselectedClientId)
      ? navParams.preselectedClientId
      : clients[4]?.id ?? clients[0]?.id ?? '';

  const [clientId, setClientId] = useState(initialClientId);
  const clientContracts = useMemo(
    () => contracts.filter((ct) => ct.clientId === clientId),
    [contracts, clientId]
  );

  const [contractRef, setContractRef] = useState(
    clientContracts[0]?.reference ?? 'Non encore identifié'
  );
  const [company, setCompany] = useState<InsuranceCompany>(
    clientContracts[0]?.company ??
      insuranceCompanies.find((c) => c.active)?.name ??
      'AXA Sénégal'
  );
  const selectableCompanies = useMemo(
    () => getSelectableCompanies(insuranceCompanies, company),
    [insuranceCompanies, company]
  );
  const [claimType, setClaimType] = useState<ClaimType>('Accident automobile');
  const [reference, setReference] = useState('');
  const [incidentDate, setIncidentDate] = useState('01/12/2026');
  const [declaredDate, setDeclaredDate] = useState('02/12/2026');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [observations, setObservations] = useState('');
  const [status, setStatus] = useState<ClaimStatus>('Déclaré');
  const [nextRelanceDate, setNextRelanceDate] = useState('05/12/2026');
  const [initialComment, setInitialComment] = useState('');

  const [attachments, setAttachments] = useState<
    {
      id: string;
      name: string;
      category: DocumentItem['category'];
      size: string;
      fileType: DocumentItem['fileType'];
    }[]
  >([
    {
      id: 'att-1',
      name: 'Constat_amiable_VDN.pdf',
      category: 'Constats',
      size: '1,2 Mo',
      fileType: 'PDF',
    },
    {
      id: 'att-2',
      name: 'Photo_pare_choc_arriere.jpg',
      category: 'Photos',
      size: '840 Ko',
      fileType: 'JPG',
    },
  ]);

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    const matches = contracts.filter((ct) => ct.clientId === nextId);
    if (matches.length > 0) {
      setContractRef(matches[0].reference);
      setCompany(matches[0].company);
    } else {
      setContractRef('Non encore identifié');
    }
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const next = Array.from(files).map((f, idx) => {
      const ext = f.name.split('.').pop()?.toUpperCase();
      const fileType: DocumentItem['fileType'] =
        ext === 'JPG' || ext === 'JPEG'
          ? 'JPG'
          : ext === 'PNG'
            ? 'PNG'
            : ext === 'DOCX'
              ? 'DOCX'
              : 'PDF';
      return {
        id: `att-${Date.now()}-${idx}`,
        name: f.name,
        category: (fileType === 'JPG' || fileType === 'PNG'
          ? 'Photos'
          : 'Documents de sinistres') as DocumentItem['category'],
        size: `${Math.max(120, Math.round(f.size / 1024))} Ko`,
        fileType,
      };
    });
    setAttachments((prev) => [...prev, ...next]);
  };

  const saveClaim = (consultAfter: boolean) => {
    if (!clientId || !description.trim()) return;
    const created = addClaim({
      reference: reference.trim() || undefined,
      clientId,
      contractRef,
      company,
      type: claimType,
      incidentDate: incidentDate.trim() || '01/12/2026',
      declaredDate: declaredDate.trim() || '02/12/2026',
      location: location.trim() || 'Dakar, Sénégal',
      description: description.trim(),
      observations: observations.trim(),
      status,
      nextRelanceDate: nextRelanceDate.trim() || '05/12/2026',
      initialComment: initialComment.trim(),
      attachments: attachments.map(({ name, category, size, fileType }) => ({
        name,
        category,
        size,
        fileType,
      })),
    });

    showToast(`Sinistre ${created.reference} enregistré avec succès.`);
    if (consultAfter) {
      navigate('claim-detail', { claimId: created.id });
    } else {
      navigate('claims');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveClaim(false);
  };

  return (
    <>
      <section className="flex flex-col gap-gutter-xs">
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
          <span className="text-light-on-surface font-label text-label-md">
            Déclarer un sinistre
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Déclarer un sinistre
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Enregistrez les informations du dossier pour assurer le suivi auprès de votre client et de la compagnie.
            </p>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            * Champs obligatoires
          </span>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="max-w-4xl flex flex-col gap-gutter-lg">
        {/* Section A: Informations générales */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              A. Informations générales
            </h2>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Client concerné *
              </span>
              <select
                required
                value={clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Contrat associé
              </span>
              <select
                value={contractRef}
                onChange={(e) => {
                  setContractRef(e.target.value);
                  const found = contracts.find((ct) => ct.reference === e.target.value);
                  if (found) setCompany(found.company);
                }}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface"
              >
                {clientContracts.map((ct) => (
                  <option key={ct.id} value={ct.reference}>
                    {ct.reference} ({ct.type})
                  </option>
                ))}
                <option value="Non encore identifié">Non encore identifié</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Compagnie d&apos;assurance *
              </span>
              <select
                required
                value={company}
                onChange={(e) => setCompany(e.target.value as InsuranceCompany)}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
              >
                {selectableCompanies.map((comp) => (
                  <option key={comp.name} value={comp.name}>
                    {comp.name}
                    {!comp.active ? ' (Archivée / historique)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Type de sinistre *
              </span>
              <select
                required
                value={claimType}
                onChange={(e) => setClaimType(e.target.value as ClaimType)}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
              >
                <option value="Accident automobile">Accident automobile</option>
                <option value="Incendie">Incendie</option>
                <option value="Vol">Vol</option>
                <option value="Dégât des eaux">Dégât des eaux</option>
                <option value="Accident corporel">Accident corporel</option>
                <option value="Sinistre santé">Sinistre santé</option>
                <option value="Autre">Autre</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs sm:col-span-2">
              <span className="font-label text-label-md text-light-on-surface">
                Référence du dossier (facultative)
              </span>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ex. SIN-2026-042 (générée automatiquement si vide)"
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Section B: Informations sur l'incident */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              B. Informations sur l&apos;incident
            </h2>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Date du sinistre *
                </span>
                <input
                  type="text"
                  required
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Date de déclaration *
                </span>
                <input
                  type="text"
                  required
                  value={declaredDate}
                  onChange={(e) => setDeclaredDate(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Lieu du sinistre
                </span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex. VDN, Dakar"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Description des circonstances *
              </span>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Décrivez brièvement les circonstances du sinistre..."
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Observations initiales
              </span>
              <textarea
                rows={2}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Remarques internes du courtier..."
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline"
              />
            </label>
          </div>
        </section>

        {/* Section C: Documents justificatifs */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              C. Documents justificatifs
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Constat, photos, factures, pièces justificatives ou autres documents
            </p>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <label className="flex flex-col items-center justify-center gap-2 p-gutter-lg border-2 border-dashed border-light-outline-variant rounded-md bg-light-surface hover:bg-light-surface-container-low cursor-pointer transition-colors">
              <span
                className="material-symbols-outlined text-[28px] text-light-primary"
                aria-hidden="true"
              >
                cloud_upload
              </span>
              <span className="font-title text-title-sm text-light-on-surface">
                Déposer vos fichiers ici ou cliquer pour parcourir
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                PDF, JPG, PNG · Constat, photos, factures, pièces justificatives
              </span>
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={handleFilesSelected}
              />
            </label>

            {attachments.length > 0 && (
              <ul className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="px-4 py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`material-symbols-outlined text-[20px] ${
                          att.fileType === 'JPG' || att.fileType === 'PNG'
                            ? 'text-light-secondary'
                            : 'text-light-primary'
                        }`}
                        aria-hidden="true"
                      >
                        {att.fileType === 'JPG' || att.fileType === 'PNG'
                          ? 'image'
                          : 'description'}
                      </span>
                      <div>
                        <p className="font-title text-title-sm text-light-on-surface">
                          {att.name}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {att.category} · {att.size}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      aria-label={`Supprimer ${att.name}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded text-light-error hover:bg-light-error-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Section D: Première étape du suivi */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              D. Première étape du suivi
            </h2>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Statut initial *
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClaimStatus)}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
              >
                <option value="Déclaré">Déclaré</option>
                <option value="En attente de pièces">En attente de pièces</option>
                <option value="En cours">En cours</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Date de prochaine relance
              </span>
              <input
                type="text"
                value={nextRelanceDate}
                onChange={(e) => setNextRelanceDate(e.target.value)}
                placeholder="JJ/MM/AAAA"
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs sm:col-span-2">
              <span className="font-label text-label-md text-light-on-surface">
                Commentaire initial
              </span>
              <input
                type="text"
                value={initialComment}
                onChange={(e) => setInitialComment(e.target.value)}
                placeholder="Ex. Demander le devis de réparation au garage..."
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline"
              />
            </label>
          </div>

          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface border-t border-light-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('claims')}
              className="inline-flex items-center justify-center px-gutter-md py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => saveClaim(true)}
              className="inline-flex items-center justify-center px-gutter-md py-2.5 bg-light-secondary text-light-on-secondary rounded font-label text-label-lg hover:bg-brand-teal"
            >
              Enregistrer et consulter
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                save
              </span>
              <span>Enregistrer le dossier</span>
            </button>
          </div>
        </section>
      </form>
    </>
  );
};
