import React, { useMemo, useState } from 'react';
import { ClientTypeBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { Client, ClientType } from '../types';

const PAGE_SIZE = 15;

export const ClientsListPage: React.FC = () => {
  const { clients, contracts, navigate, updateClient, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ClientType>('all');
  const [pageIdx, setPageIdx] = useState(1);

  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editType, setEditType] = useState<ClientType>('Particulier');

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q);
      const matchType = typeFilter === 'all' || c.type === typeFilter;
      return matchQuery && matchType;
    });
  }, [clients, search, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE));
  const safePage = Math.min(pageIdx, totalPages);
  const paginatedClients = useMemo(
    () => filteredClients.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredClients, safePage]
  );

  const contractCountFor = (clientId: string) =>
    contracts.filter((ct) => ct.clientId === clientId).length;

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setEditName(client.name);
    setEditPhone(client.phone);
    setEditEmail(client.email);
    setEditAddress(client.address);
    setEditType(client.type);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    updateClient(editingClient.id, {
      name: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      address: editAddress.trim(),
      type: editType,
    });
    showToast(`Fiche de ${editName.trim()} mise à jour.`);
    setEditingClient(null);
  };

  return (
    <>
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Clients</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Gérez et retrouvez facilement vos clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm self-start sm:self-auto">
          <button
            type="button"
            onClick={() => navigate('data-import', { importTarget: 'clients' })}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload_file
            </span>
            <span>Importer Excel</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('client-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span>Ajouter un client</span>
          </button>
        </div>
      </section>

      {/* Search & Filters Toolbar */}
      <section
        aria-label="Recherche et filtres"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm flex-1">
          <label className="relative flex items-center flex-1 max-w-md">
            <span className="sr-only">Rechercher par nom ou téléphone</span>
            <span
              className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageIdx(1);
              }}
              placeholder="Rechercher par nom ou téléphone (+221)..."
              className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="inline-flex items-center gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Type :
            </span>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | ClientType);
                setPageIdx(1);
              }}
              className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="all">Tous les clients</option>
              <option value="Particulier">Particulier</option>
              <option value="Entreprise">Entreprise</option>
            </select>
          </label>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {filteredClients.length} client{filteredClients.length > 1 ? 's' : ''} affiché
          {filteredClients.length > 1 ? 's' : ''} sur {clients.length}
        </p>
      </section>

      {/* Clients Table */}
      <section
        aria-label="Liste des clients"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        {filteredClients.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th
                    scope="col"
                    className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Nom du client
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Téléphone
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Adresse e-mail
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Type de client
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Contrats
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
                {paginatedClients.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-light-surface-container-low transition-colors"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                      <button
                        type="button"
                        onClick={() => navigate('client-detail', { clientId: c.id })}
                        className="hover:text-light-primary hover:underline text-left"
                      >
                        {c.name}
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                      {c.phone}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {c.email || '—'}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <ClientTypeBadge type={c.type} />
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {contractCountFor(c.id)}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {c.createdAt}
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => navigate('client-detail', { clientId: c.id })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md transition-colors"
                        >
                          <span
                            className="material-symbols-outlined text-[16px]"
                            aria-hidden="true"
                          >
                            visibility
                          </span>
                          <span>Fiche</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          aria-label={`Modifier ${c.name}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
                        >
                          <span
                            className="material-symbols-outlined text-[16px]"
                            aria-hidden="true"
                          >
                            edit
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-gutter-lg py-section text-center flex flex-col items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary mx-auto">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                person_search
              </span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucun client trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              Modifiez votre recherche ou réinitialisez les filtres pour afficher l&apos;ensemble de votre portefeuille.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setPageIdx(1);
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-gutter-md lg:px-gutter-lg py-3 border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Page {safePage} sur {totalPages}
          </span>
          <div className="inline-flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-md ${
                safePage <= 1
                  ? 'bg-light-surface-variant text-light-on-surface-variant cursor-not-allowed'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Précédent
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPageIdx((p) => Math.min(totalPages, p + 1))}
              className={`px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-md ${
                safePage >= totalPages
                  ? 'bg-light-surface-variant text-light-on-surface-variant cursor-not-allowed'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Suivant
            </button>
          </div>
        </div>
      </section>

      {/* Edit Client Modal */}
      {editingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Modifier la fiche client
              </h2>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Type de client
                </span>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as ClientType)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="Particulier">Particulier</option>
                  <option value="Entreprise">Entreprise</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {editType === 'Entreprise' ? 'Raison sociale *' : 'Nom et prénom *'}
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
                    Adresse e-mail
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
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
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
    </>
  );
};
