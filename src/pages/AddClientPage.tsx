import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ClientType } from '../types';

export const AddClientPage: React.FC = () => {
  const { navigate, addClient, showToast } = useApp();
  const [clientType, setClientType] = useState<ClientType>('Particulier');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addClient({
      name: name.trim(),
      type: clientType,
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      notes: notes.trim(),
    });
    setSavedBanner(true);
    showToast(`Client « ${created.name} » enregistré avec succès.`);
    window.setTimeout(() => {
      navigate('client-detail', { clientId: created.id });
    }, 650);
  };

  return (
    <>
      {/* Breadcrumb & Title */}
      <section className="flex flex-col gap-gutter-xs">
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
            Ajouter un client
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Ajouter un client
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Renseignez les coordonnées de votre nouvel assuré pour centraliser ses contrats.
            </p>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            * Champs obligatoires
          </span>
        </div>
      </section>

      {/* Confirmation Alert */}
      {savedBanner && (
        <div
          role="status"
          className="bg-success-container border border-success/30 rounded-md p-gutter-md flex items-center gap-gutter-sm text-on-success-container"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            check_circle
          </span>
          <p className="font-body text-body-md">
            Client enregistré avec succès. Redirection vers la fiche client...
          </p>
        </div>
      )}

      {/* Structured Form Card */}
      <form
        onSubmit={handleSubmit}
        className="max-w-3xl bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        <div className="p-gutter-md lg:p-gutter-lg border-b border-light-outline-variant">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Informations générales
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Identité et coordonnées principales du client
          </p>
        </div>

        <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-lg">
          {/* Client Type Selector */}
          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-md text-light-on-surface mb-1">
              Type de client *
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label
                className={`relative flex items-center gap-3 p-3.5 rounded border cursor-pointer transition-colors ${
                  clientType === 'Particulier'
                    ? 'border-light-primary bg-light-surface-container-low'
                    : 'border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                }`}
              >
                <input
                  type="radio"
                  name="clientType"
                  value="Particulier"
                  checked={clientType === 'Particulier'}
                  onChange={() => setClientType('Particulier')}
                  className="text-light-primary focus:ring-light-primary"
                />
                <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    person
                  </span>
                </span>
                <span className="flex flex-col">
                  <span className="font-title text-title-sm text-light-on-surface">
                    Particulier
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Assuré individuel ou famille
                  </span>
                </span>
              </label>

              <label
                className={`relative flex items-center gap-3 p-3.5 rounded border cursor-pointer transition-colors ${
                  clientType === 'Entreprise'
                    ? 'border-light-primary bg-light-surface-container-low'
                    : 'border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                }`}
              >
                <input
                  type="radio"
                  name="clientType"
                  value="Entreprise"
                  checked={clientType === 'Entreprise'}
                  onChange={() => setClientType('Entreprise')}
                  className="text-light-primary focus:ring-light-primary"
                />
                <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface-variant border border-light-outline-variant">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    domain
                  </span>
                </span>
                <span className="flex flex-col">
                  <span className="font-title text-title-sm text-light-on-surface">
                    Entreprise
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    PME, société ou institution
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          {/* Name / Company Name */}
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-light-on-surface">
              {clientType === 'Entreprise' ? 'Raison sociale *' : 'Nom et prénom *'}
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                clientType === 'Entreprise'
                  ? 'Ex. Atlantique Logistique SA'
                  : 'Ex. Moussa Diop'
              }
              className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
            />
          </label>

          {/* Phone & Email Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-md text-light-on-surface">
                Téléphone *
              </span>
              <input
                type="tel"
                required
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 000 00 00"
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Utilisé pour les relances WhatsApp
              </span>
            </label>

            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-md text-light-on-surface">
                Adresse e-mail
              </span>
              <input
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@exemple.sn"
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
              />
            </label>
          </div>

          {/* Address */}
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-light-on-surface">Adresse</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ex. Almadies, Zone 12, Dakar"
              className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
            />
          </label>

          {/* Additional Notes */}
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-light-on-surface">
              Informations complémentaires
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Personne à contacter, préférences de relance, remarques utiles pour le cabinet..."
              className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
            />
          </label>
        </div>

        {/* Form Actions Footer */}
        <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface border-t border-light-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('clients')}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg transition-colors hover:bg-light-surface-container-low"
          >
            Annuler
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              save
            </span>
            <span>Enregistrer le client</span>
          </button>
        </div>
      </form>
    </>
  );
};
