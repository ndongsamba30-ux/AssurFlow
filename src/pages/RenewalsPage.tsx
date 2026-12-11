import React, { useMemo, useState } from 'react';
import { RenewalStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { Contract } from '../types';

type RenewalFilter = 'today' | '7d' | '30d' | '60d' | 'all' | 'expired';

export const RenewalsPage: React.FC = () => {
  const {
    contracts,
    cabinet,
    getClientById,
    getClientName,
    markContractRelanced,
    navigate,
    showToast,
  } = useApp();

  const [filter, setFilter] = useState<RenewalFilter>('30d');

  const firstContract =
    contracts.find(
      (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 30
    ) ?? contracts[0];

  const [selectedWa, setSelectedWa] = useState<{
    name: string;
    phone: string;
    ref: string;
    message: string;
  }>(() => {
    if (!firstContract) {
      return {
        name: 'Aucun client',
        phone: '',
        ref: '—',
        message: '',
      };
    }
    const client = getClientById(firstContract.clientId);
    const name = client?.name ?? getClientName(firstContract.clientId);
    return {
      name,
      phone: client?.phone ?? '+221 77 000 00 00',
      ref: firstContract.reference,
      message: `Bonjour ${name},\nNous vous informons que votre contrat ${firstContract.type} (${firstContract.reference}) arrive à échéance le ${firstContract.endDate}.\nNous restons à votre disposition pour organiser son renouvellement.\nCordialement, ${cabinet.name}`,
    };
  });

  const filteredContracts = useMemo(() => {
    return contracts
      .filter((ct) => {
        if (filter === 'today')
          return ct.status !== 'Suspendu' && ct.daysRemaining >= 0 && ct.daysRemaining <= 3;
        if (filter === '7d')
          return ct.status !== 'Suspendu' && ct.daysRemaining >= 0 && ct.daysRemaining <= 7;
        if (filter === '30d')
          return ct.status !== 'Suspendu' && ct.daysRemaining >= 0 && ct.daysRemaining <= 30;
        if (filter === '60d')
          return ct.status !== 'Suspendu' && ct.daysRemaining >= 0 && ct.daysRemaining <= 60;
        if (filter === 'expired') return ct.daysRemaining < 0 || ct.status === 'Expiré';
        return true;
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [contracts, filter]);

  const count7d = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 7
  ).length;
  const count30d = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 30
  ).length;
  const count60d = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 60
  ).length;
  const countExpired = contracts.filter(
    (c) => c.daysRemaining < 0 || c.status === 'Expiré'
  ).length;

  const loadWhatsApp = (ct: Contract) => {
    const client = getClientById(ct.clientId);
    const name = client?.name ?? getClientName(ct.clientId);
    const phone = client?.phone ?? '+221 77 000 00 00';
    const message = `Bonjour ${name},\nNous vous informons que votre contrat ${ct.type} (${ct.reference}) arrive à échéance le ${ct.endDate}.\nNous restons à votre disposition pour organiser son renouvellement.\nCordialement, ${cabinet.name}`;
    setSelectedWa({ name, phone, ref: ct.reference, message });
  };

  const waHref = `https://wa.me/${selectedWa.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    selectedWa.message
  )}`;

  return (
    <>
      {/* Page Header */}
      <section>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Échéances</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Anticipez les renouvellements et gardez le contrôle de votre portefeuille.
        </p>
      </section>

      {/* 4 Indicator Cards */}
      <section
        aria-label="Indicateurs d'échéances"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Dans les 7 prochains jours
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-error-container text-light-on-error-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                priority_high
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {count7d}
            </p>
            <p className="font-label text-label-md text-light-error mt-1">
              Relance immédiate
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Dans les 30 prochains jours
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-warning-container text-on-warning-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_upcoming
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {count30d}
            </p>
            <p className="font-label text-label-md text-warning mt-1">À planifier</p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Dans les 60 prochains jours
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-info-container text-on-info-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                calendar_month
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {count60d}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Vue prévisionnelle
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats déjà expirés
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-variant text-light-on-surface-variant shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_busy
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {countExpired}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              En attente de décision
            </p>
          </div>
        </article>
      </section>

      {/* Period Filter Buttons */}
      <section aria-label="Filtres de période" className="flex flex-wrap items-center gap-gutter-xs">
        {(
          [
            { key: 'today', label: "Aujourd'hui" },
            { key: '7d', label: '7 jours' },
            { key: '30d', label: '30 jours' },
            { key: '60d', label: '60 jours' },
            { key: 'all', label: 'Toutes les échéances' },
            { key: 'expired', label: 'Contrats expirés' },
          ] as { key: RenewalFilter; label: string }[]
        ).map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </section>

      {/* Main Layout: Table + WhatsApp Prep Panel */}
      <div className="grid grid-cols-1 2xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Renewals Table (8 cols on 2xl) */}
        <section
          aria-label="Contrats arrivant à échéance"
          className="2xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Client
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Référence
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Type
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Compagnie
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Échéance
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Jours
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Statut relance
                  </th>
                  <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredContracts.map((ct) => {
                  const isSelected = selectedWa.ref === ct.reference;
                  return (
                    <tr
                      key={ct.id}
                      className={`hover:bg-light-surface-container-low ${
                        isSelected ? 'bg-light-surface-container-low/60' : ''
                      }`}
                    >
                      <td className="px-gutter-md py-3.5 font-title text-title-sm text-light-on-surface">
                        <button
                          type="button"
                          onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                          className="hover:underline text-left"
                        >
                          {getClientName(ct.clientId)}
                        </button>
                      </td>
                      <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant">
                        {ct.reference}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {ct.type}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                        {ct.company}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                        {ct.endDate}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        {ct.daysRemaining < 0 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md tabular-nums">
                            Expiré
                          </span>
                        ) : ct.daysRemaining <= 7 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md tabular-nums">
                            {ct.daysRemaining} j
                          </span>
                        ) : ct.daysRemaining <= 15 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md tabular-nums">
                            {ct.daysRemaining} j
                          </span>
                        ) : (
                          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                            {ct.daysRemaining} j
                          </span>
                        )}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <RenewalStatusBadge status={ct.renewalStatus} />
                      </td>
                      <td className="px-gutter-md py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          {ct.renewalStatus === 'Renouvelé' ? (
                            <button
                              type="button"
                              onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                              className="inline-flex items-center px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap"
                            >
                              Voir client
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => loadWhatsApp(ct)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded font-label text-label-md whitespace-nowrap ${
                                  ct.renewalStatus === 'Relancé'
                                    ? 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                                    : 'bg-light-secondary text-light-on-secondary hover:bg-brand-teal'
                                }`}
                              >
                                <span
                                  className="material-symbols-outlined text-[16px]"
                                  aria-hidden="true"
                                >
                                  chat
                                </span>
                                <span>WhatsApp</span>
                              </button>
                              {ct.renewalStatus !== 'Relancé' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    markContractRelanced(ct.id, 'Relancé');
                                    showToast(`Relance enregistrée pour ${ct.reference}.`);
                                  }}
                                  aria-label="Marquer comme relancé"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-success hover:bg-success-container"
                                >
                                  <span
                                    className="material-symbols-outlined text-[17px]"
                                    aria-hidden="true"
                                  >
                                    check
                                  </span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* WhatsApp Manual Preparation Panel (4 cols on 2xl) */}
        <aside
          aria-label="Préparation de relance WhatsApp"
          className="2xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
        >
          <div className="px-gutter-md py-gutter-md bg-light-surface border-b border-light-outline-variant flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chat
                </span>
              </span>
              <div>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Préparer un message WhatsApp
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Envoi manuel par le courtier
                </p>
              </div>
            </div>
          </div>

          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <div className="p-3 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-2">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  {selectedWa.name}
                </p>
                <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                  {selectedWa.phone}
                </p>
              </div>
              <span className="font-mono text-mono-md text-light-primary">
                {selectedWa.ref}
              </span>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Aperçu du message (modifiable)
              </span>
              <textarea
                rows={6}
                value={selectedWa.message}
                onChange={(e) =>
                  setSelectedWa((prev) => ({ ...prev, message: e.target.value }))
                }
                className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <p className="font-body text-body-sm text-light-on-surface-variant flex items-start gap-1.5">
              <span
                className="material-symbols-outlined text-[16px] text-info shrink-0 mt-0.5"
                aria-hidden="true"
              >
                info
              </span>
              <span>
                Ce message s&apos;ouvrira dans votre application WhatsApp pour vérification et envoi manuel.
              </span>
            </p>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 bg-success text-on-success rounded font-label text-label-lg hover:bg-success/90"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                open_in_new
              </span>
              <span>Ouvrir WhatsApp</span>
            </a>
          </div>
        </aside>
      </div>
    </>
  );
};
