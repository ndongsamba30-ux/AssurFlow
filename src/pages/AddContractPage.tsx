import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ContractType, InsuranceCompany } from '../types';

export const AddContractPage: React.FC = () => {
  const { clients, navParams, navigate, addContract, showToast } = useApp();

  const initialClientId =
    navParams.preselectedClientId &&
    clients.some((c) => c.id === navParams.preselectedClientId)
      ? navParams.preselectedClientId
      : clients[0]?.id ?? '';

  const [clientId, setClientId] = useState(initialClientId);
  const [reference, setReference] = useState('');
  const [company, setCompany] = useState<InsuranceCompany | ''>('');
  const [type, setType] = useState<ContractType>('Automobile');
  const [subscriptionDate, setSubscriptionDate] = useState('02/12/2026');
  const [startDate, setStartDate] = useState('02/12/2026');
  const [endDate, setEndDate] = useState('01/12/2027');
  const [premiumText, setPremiumText] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Mobile Money (Wave / Orange Money)');
  const [attachmentName, setAttachmentName] = useState('');
  const [notes, setNotes] = useState('');
  const [bannerText, setBannerText] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === clientId);

  const saveContract = (addAnother: boolean) => {
    if (!clientId || !reference.trim() || !company || !premiumText.trim()) return;
    const numericPremium = Number(premiumText.replace(/\s+/g, '').replace(/[^0-9]/g, '')) || 245000;

    addContract(
      {
        reference: reference.trim(),
        clientId,
        company,
        type,
        subscriptionDate: subscriptionDate.trim() || '02/12/2026',
        startDate: startDate.trim() || '02/12/2026',
        endDate: endDate.trim() || '01/12/2027',
        premiumFcfa: numericPremium,
        paymentMethod,
        additionalInfo: additionalInfo.trim(),
        notes: notes.trim(),
      },
      attachmentName || undefined
    );

    if (addAnother) {
      setBannerText('Contrat enregistré. Vous pouvez saisir un autre contrat.');
      showToast(`Contrat ${reference.trim()} enregistré.`);
      setReference('');
      setPremiumText('');
      setAdditionalInfo('');
      setAttachmentName('');
      setNotes('');
    } else {
      setBannerText('Contrat enregistré avec succès. Redirection vers la liste des contrats...');
      showToast(`Contrat ${reference.trim()} enregistré.`);
      window.setTimeout(() => navigate('contracts'), 650);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveContract(false);
  };

  return (
    <>
      {/* Breadcrumb & Header */}
      <section className="flex flex-col gap-gutter-xs">
        <nav
          aria-label="Fil d'Ariane"
          className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant"
        >
          <button
            type="button"
            onClick={() => navigate('contracts')}
            className="hover:text-light-primary hover:underline font-body text-body-sm"
          >
            Contrats
          </button>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            chevron_right
          </span>
          <span className="text-light-on-surface font-label text-label-md">
            Ajouter un contrat
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Ajouter un contrat
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Enregistrez les garanties et la date d&apos;échéance pour activer le suivi des relances.
            </p>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            * Champs obligatoires
          </span>
        </div>
      </section>

      {/* Success Banner */}
      {bannerText && (
        <div
          role="status"
          className="rounded-md p-gutter-md border flex items-center gap-gutter-sm bg-success-container border-success/30 text-on-success-container"
        >
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <p className="font-body text-body-md">{bannerText}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-4xl flex flex-col gap-gutter-lg">
        {/* Section 1: Client */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                1. Client associé
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Sélectionnez le titulaire du contrat
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('client-new')}
              className="inline-flex items-center gap-1 font-label text-label-md text-light-secondary hover:underline"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                person_add
              </span>
              <span>Nouveau client</span>
            </button>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-end">
            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-md text-light-on-surface">Client *</span>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </label>

            <div className="p-3 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-3">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Téléphone du client
              </span>
              <span className="font-mono text-mono-md text-light-primary tabular-nums">
                {selectedClient?.phone ?? '—'}
              </span>
            </div>
          </div>
        </section>

        {/* Section 2: Informations du contrat */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              2. Informations du contrat
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Détails de la police, dates de validité et prime
            </p>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Référence du contrat *
                </span>
                <input
                  type="text"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ex. AXA-AUTO-2026-210"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Compagnie d&apos;assurance *
                </span>
                <select
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value as InsuranceCompany)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  <option value="">Choisir une compagnie...</option>
                  <option value="AXA Sénégal">AXA Sénégal</option>
                  <option value="NSIA Assurances">NSIA Assurances</option>
                  <option value="SUNU Assurances">SUNU Assurances</option>
                  <option value="Allianz Sénégal">Allianz Sénégal</option>
                  <option value="Sonam">Sonam</option>
                  <option value="Askia Assurances">Askia Assurances</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Type d&apos;assurance *
                </span>
                <select
                  required
                  value={type}
                  onChange={(e) => setType(e.target.value as ContractType)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  <option value="Automobile">Automobile</option>
                  <option value="Santé">Santé</option>
                  <option value="Habitation">Habitation</option>
                  <option value="Multirisque pro">Multirisque professionnelle</option>
                  <option value="Responsabilité civile">Responsabilité civile</option>
                  <option value="Autre">Autre</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Date de souscription
                </span>
                <input
                  type="text"
                  value={subscriptionDate}
                  onChange={(e) => setSubscriptionDate(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Date de début *
                </span>
                <input
                  type="text"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-primary">
                  Date d&apos;échéance *
                </span>
                <input
                  type="text"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-full px-3 py-2.5 bg-light-surface-container-low border-2 border-light-primary rounded font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Montant de la prime (FCFA) *
                </span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={premiumText}
                    onChange={(e) => setPremiumText(e.target.value)}
                    placeholder="Ex. 245 000"
                    className="w-full pl-3 pr-16 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                  <span className="absolute right-3 font-label text-label-md text-light-on-surface-variant">
                    FCFA
                  </span>
                </div>
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Informations complémentaires
                </span>
                <input
                  type="text"
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Immatriculation véhicule, couverture..."
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Section 3: Paiement et pièces jointes */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              3. Paiement et pièces jointes
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Informations facultatives de règlement et document associé
            </p>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Mode de paiement
                </span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  <option>Mobile Money (Wave / Orange Money)</option>
                  <option>Espèces</option>
                  <option>Virement bancaire</option>
                  <option>Chèque</option>
                </select>
              </label>

              <div className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Document associé (facultatif)
                </span>
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-light-outline rounded bg-light-surface hover:bg-light-surface-container-low cursor-pointer">
                  <span
                    className="material-symbols-outlined text-[18px] text-light-primary"
                    aria-hidden="true"
                  >
                    upload_file
                  </span>
                  <span className="font-label text-label-md text-light-on-surface truncate">
                    {attachmentName || "Joindre l'attestation ou la police (PDF)"}
                  </span>
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setAttachmentName(f.name);
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-md text-light-on-surface">
                Observations
              </span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Conditions particulières, franchise, rappels utiles..."
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>
          </div>

          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface border-t border-light-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('contracts')}
              className="inline-flex items-center justify-center px-gutter-md py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => saveContract(true)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 bg-light-secondary text-light-on-secondary rounded font-label text-label-lg hover:bg-brand-teal"
            >
              Enregistrer et ajouter un autre
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg hover:bg-brand-navy/90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                save
              </span>
              <span>Enregistrer le contrat</span>
            </button>
          </div>
        </section>
      </form>
    </>
  );
};
