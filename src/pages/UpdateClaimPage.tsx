import React, { useState } from 'react';
import { ClaimStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { ClaimStatus } from '../types';

const STATUS_OPTIONS: ClaimStatus[] = [
  'Déclaré',
  'En cours',
  'En attente de pièces',
  "En attente de l'assureur",
  'Indemnisé',
  'Refusé',
  'Clôturé',
];

export const UpdateClaimPage: React.FC = () => {
  const { claims, navParams, navigate, getClientName, updateClaim, showToast } = useApp();

  const claim = claims.find((c) => c.id === navParams.claimId) ?? claims[0];

  const [status, setStatus] = useState<ClaimStatus>(() => {
    if (!claim) return "En attente de l'assureur";
    return claim.status === 'En attente de pièces'
      ? "En attente de l'assureur"
      : claim.status;
  });
  const [nextRelanceDate, setNextRelanceDate] = useState<string>(
    claim?.nextRelanceDate && claim.nextRelanceDate !== '—'
      ? claim.nextRelanceDate
      : '09/12/2026'
  );
  const [comment, setComment] = useState('');
  const [exchange, setExchange] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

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

  const clientName = getClientName(claim.clientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    updateClaim(claim.id, {
      status,
      nextRelanceDate: nextRelanceDate.trim(),
      comment: comment.trim(),
      exchange: exchange.trim() || undefined,
      attachmentName: attachmentName.trim() || undefined,
    });
    showToast(`Dossier ${claim.reference} mis à jour (${status}).`);
    navigate('claim-detail', { claimId: claim.id });
  };

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1"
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
            <button
              type="button"
              onClick={() => navigate('claim-detail', { claimId: claim.id })}
              className="hover:text-light-primary hover:underline font-body text-body-sm"
            >
              {claim.reference}
            </button>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              chevron_right
            </span>
            <span className="text-light-on-surface font-label text-label-md">Mise à jour</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Mise à jour du sinistre
          </h1>
        </div>

        <button
          type="button"
          onClick={() => navigate('claim-detail', { claimId: claim.id })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low self-start"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Retour au dossier</span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Update Form (7 cols) */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
        >
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-mono-md text-light-primary">
              {claim.reference} · {clientName}
            </p>
            <div className="inline-flex items-center gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Actuel :
              </span>
              <ClaimStatusBadge status={claim.status} />
            </div>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Nouveau statut *
                </span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ClaimStatus)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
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
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Commentaire ou observation *
              </span>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={`Ex. Devis reçu du client et transmis par e-mail au gestionnaire ${claim.company}...`}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Échange avec la compagnie (saisie manuelle)
              </span>
              <input
                type="text"
                value={exchange}
                onChange={(e) => setExchange(e.target.value)}
                placeholder={`Ex. Appel ou e-mail avec le service sinistres de ${claim.company}`}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Document complémentaire (facultatif)
              </span>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-light-outline rounded bg-light-surface hover:bg-light-surface-container-low cursor-pointer">
                <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                  upload_file
                </span>
                <span className="font-label text-label-md text-light-on-surface">
                  {attachmentName
                    ? `Fichier sélectionné : ${attachmentName}`
                    : 'Joindre un devis, une facture ou un courrier'}
                </span>
                <input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setAttachmentName(file.name);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface border-t border-light-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('claim-detail', { claimId: claim.id })}
              className="inline-flex items-center justify-center px-gutter-md py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                save
              </span>
              <span>Enregistrer les modifications</span>
            </button>
          </div>
        </form>

        {/* Modifications History (5 cols) */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Historique des modifications
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Traçabilité complète du dossier
            </p>
          </div>
          <ol className="border-l-2 border-light-outline-variant pl-gutter-md flex flex-col gap-gutter-md">
            {claim.history.map((entry) => (
              <li key={entry.id}>
                <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                  {entry.date} · {entry.author}
                </p>
                <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                  {entry.title}
                </p>
                {entry.detail && (
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {entry.detail}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
};
