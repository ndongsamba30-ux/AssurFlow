import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Collaborator } from '../types';

type SettingsTab =
  | 'profil'
  | 'cabinet'
  | 'preferences'
  | 'collaborateurs'
  | 'notifications'
  | 'securite';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'profil', label: 'Profil utilisateur' },
  { id: 'cabinet', label: 'Informations du cabinet' },
  { id: 'preferences', label: 'Préférences générales' },
  { id: 'collaborateurs', label: 'Utilisateurs et collaborateurs' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'securite', label: 'Sécurité' },
];

export const SettingsPage: React.FC = () => {
  const {
    navParams,
    profile,
    cabinet,
    generalPrefs,
    notificationPrefs,
    collaborators,
    updateProfile,
    updateCabinet,
    updateGeneralPrefs,
    updateNotificationPrefs,
    addCollaborator,
    cycleCollaboratorRole,
    toggleCollaboratorActive,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    const t = navParams.initialTab as SettingsTab | undefined;
    return t && TABS.some((x) => x.id === t) ? t : 'profil';
  });

  useEffect(() => {
    const t = navParams.initialTab as SettingsTab | undefined;
    if (t && TABS.some((x) => x.id === t)) {
      setActiveTab(t);
    }
  }, [navParams.initialTab]);

  // Tab 1: Profil
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [profEmail, setProfEmail] = useState(profile.email);
  const [profPhone, setProfPhone] = useState(profile.phone);

  // Tab 2: Cabinet
  const [cabName, setCabName] = useState(cabinet.name);
  const [cabAddr, setCabAddr] = useState(cabinet.address);
  const [cabCity, setCabCity] = useState(cabinet.city);
  const [cabPhone, setCabPhone] = useState(cabinet.phone);
  const [cabEmail, setCabEmail] = useState(cabinet.email);

  // Tab 3: Preferences
  const [language, setLanguage] = useState(generalPrefs.language);
  const [dateFormat, setDateFormat] = useState(generalPrefs.dateFormat);
  const [currency, setCurrency] = useState(generalPrefs.currency);
  const [density, setDensity] = useState<'confortable' | 'compact'>(generalPrefs.density);

  // Tab 4: Add user modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<Collaborator['role']>('Collaborateur');

  // Tab 5: Notifications
  const [notifRenewals, setNotifRenewals] = useState(notificationPrefs.renewals);
  const [notifClaims, setNotifClaims] = useState(notificationPrefs.claims);
  const [notifFollowups, setNotifFollowups] = useState(notificationPrefs.followups);
  const [notifGeneral, setNotifGeneral] = useState(notificationPrefs.general);

  // Tab 6: Security
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);

  const initials = `${firstName[0] ?? 'M'}${lastName[0] ?? 'D'}`.toUpperCase();

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      ...profile,
      firstName: firstName.trim() || profile.firstName,
      lastName: lastName.trim() || profile.lastName,
      email: profEmail.trim() || profile.email,
      phone: profPhone.trim() || profile.phone,
    });
    showToast('Profil utilisateur mis à jour.');
  };

  const handleSaveCabinet = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = cabName.trim() || cabinet.name;
    const shortName = cleanedName.replace(/^Cabinet\s+/i, '');
    updateCabinet({
      name: cleanedName,
      shortName,
      address: cabAddr.trim() || cabinet.address,
      city: cabCity.trim() || cabinet.city,
      phone: cabPhone.trim() || cabinet.phone,
      email: cabEmail.trim() || cabinet.email,
    });
    showToast('Informations du cabinet enregistrées.');
  };

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    updateGeneralPrefs({ language, dateFormat, currency, density });
    showToast('Préférences générales enregistrées.');
  };

  const handleSaveNotifPrefs = () => {
    updateNotificationPrefs({
      renewals: notifRenewals,
      claims: notifClaims,
      followups: notifFollowups,
      general: notifGeneral,
    });
    showToast('Préférences de notifications enregistrées.');
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    addCollaborator({
      name: newUserName.trim(),
      email: newUserEmail.trim(),
      role: newUserRole,
    });
    setUserModalOpen(false);
    setNewUserName('');
    setNewUserEmail('');
    setNewUserRole('Collaborateur');
    showToast('Collaborateur ajouté à l’équipe.');
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!curPwd || !newPwd) {
      setPwdError('Veuillez remplir le mot de passe actuel et le nouveau mot de passe.');
      return;
    }
    if (newPwd.length < 8) {
      setPwdError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPwd !== confPwd) {
      setPwdError('La confirmation du mot de passe ne correspond pas.');
      return;
    }
    setPwdError(null);
    setCurPwd('');
    setNewPwd('');
    setConfPwd('');
    showToast('Mot de passe mis à jour avec succès.');
  };

  const roleBadgeClass = (role: Collaborator['role']) => {
    if (role === 'Administrateur') {
      return 'bg-light-primary-container text-light-on-primary-container';
    }
    if (role === 'Responsable') {
      return 'bg-light-secondary-container text-light-on-secondary-container';
    }
    return 'bg-light-surface-variant text-light-on-surface';
  };

  return (
    <>
      {/* Header */}
      <section>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Paramètres</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Configurez votre profil, les informations de votre cabinet et vos préférences AssurFlow.
        </p>
      </section>

      {/* Settings Tabs */}
      <nav
        aria-label="Sections des paramètres"
        className="flex items-center gap-gutter-xs overflow-x-auto border-b border-light-outline-variant pb-px"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2.5 border-b-2 font-label text-label-lg whitespace-nowrap ${
              activeTab === t.id
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Section 1: Profil utilisateur */}
      {activeTab === 'profil' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg max-w-3xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
            <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-light-primary text-light-on-primary font-headline text-headline-md shrink-0">
              {initials}
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Photo ou avatar
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Formats acceptés : JPG ou PNG.
              </p>
              <label className="mt-1 self-start px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md cursor-pointer">
                <span>Changer l&apos;avatar</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={() => showToast('Avatar mis à jour.')}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prof-first"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Prénom
                </label>
                <input
                  id="prof-first"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prof-last"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Nom
                </label>
                <input
                  id="prof-last"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prof-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Adresse e-mail
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={profEmail}
                  onChange={(e) => setProfEmail(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="prof-phone"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Téléphone
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-light-outline-variant">
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
              >
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Section 2: Informations du cabinet */}
      {activeTab === 'cabinet' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg max-w-3xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
            <span className="inline-flex items-center justify-center w-16 h-16 rounded-md bg-light-surface-container-low border border-light-outline-variant text-light-primary shrink-0">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                business
              </span>
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Logo du cabinet
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Affiché sur l&apos;en-tête et les exports du cabinet.
              </p>
              <label className="mt-1 self-start px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md cursor-pointer">
                <span>Importer un logo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={() => showToast('Logo du cabinet mis à jour.')}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleSaveCabinet} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="cab-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Nom du cabinet
                </label>
                <input
                  id="cab-name"
                  type="text"
                  value={cabName}
                  onChange={(e) => setCabName(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cab-addr"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Adresse
                </label>
                <input
                  id="cab-addr"
                  type="text"
                  value={cabAddr}
                  onChange={(e) => setCabAddr(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cab-city"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Ville
                </label>
                <input
                  id="cab-city"
                  type="text"
                  value={cabCity}
                  onChange={(e) => setCabCity(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cab-phone"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Téléphone
                </label>
                <input
                  id="cab-phone"
                  type="tel"
                  value={cabPhone}
                  onChange={(e) => setCabPhone(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cab-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Adresse e-mail
                </label>
                <input
                  id="cab-email"
                  type="email"
                  value={cabEmail}
                  onChange={(e) => setCabEmail(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-light-outline-variant">
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
              >
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Section 3: Préférences générales */}
      {activeTab === 'preferences' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg max-w-3xl flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Préférences régionales et d&apos;affichage
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Paramètres adaptés au contexte sénégalais.
            </p>
          </div>

          <form onSubmit={handleSavePrefs} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pref-lang"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Langue de l&apos;interface
                </label>
                <select
                  id="pref-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option>Français</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pref-date"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Format de date
                </label>
                <select
                  id="pref-date"
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option>JJ/MM/AAAA (ex. 02/12/2026)</option>
                  <option>AAAA-MM-JJ (ISO)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pref-currency"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Devise
                </label>
                <select
                  id="pref-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option>FCFA (Franc CFA — BCEAO)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pref-density"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Préférences d&apos;affichage
                </label>
                <select
                  id="pref-density"
                  value={density}
                  onChange={(e) => setDensity(e.target.value as 'confortable' | 'compact')}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="confortable">Confortable (espacement standard)</option>
                  <option value="compact">Compact (tableaux denses)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-light-outline-variant">
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
              >
                Enregistrer les préférences
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Section 4: Utilisateurs et collaborateurs */}
      {activeTab === 'collaborateurs' && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Utilisateurs et collaborateurs
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Gérez les accès et les rôles de votre équipe au sein du cabinet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUserModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-md self-start sm:self-auto"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                person_add
              </span>
              <span>Ajouter un utilisateur</span>
            </button>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Nom
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Adresse e-mail
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Rôle
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Statut
                    </th>
                    <th className="px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {collaborators.map((col, idx) => (
                    <tr key={col.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                        {col.name}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {col.email}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md ${roleBadgeClass(
                            col.role
                          )}`}
                        >
                          {col.role}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md ${
                            col.active
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-light-surface-variant text-light-on-surface-variant'
                          }`}
                        >
                          {col.active ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="px-gutter-lg py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => {
                              cycleCollaboratorRole(col.id);
                              showToast(`Rôle de ${col.name} mis à jour.`);
                            }}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                          >
                            Modifier le rôle
                          </button>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                toggleCollaboratorActive(col.id);
                                showToast(
                                  col.active
                                    ? `Compte de ${col.name} désactivé.`
                                    : `Compte de ${col.name} réactivé.`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md ${
                                col.active
                                  ? 'text-light-error hover:bg-light-error-container'
                                  : 'text-light-secondary hover:bg-light-surface-container-low'
                              }`}
                            >
                              {col.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <h3 className="font-title text-title-sm text-light-primary">Administrateur</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Accès complet : gestion des utilisateurs, paramètres du cabinet, rapports et tous
                les dossiers.
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <h3 className="font-title text-title-sm text-light-secondary">Responsable</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Supervision des clients, contrats, échéances, sinistres et consultation des
                statistiques.
              </p>
            </article>
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
              <h3 className="font-title text-title-sm text-light-on-surface">Collaborateur</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Saisie et mise à jour des clients, contrats, documents et suivi des relances
                quotidiennes.
              </p>
            </article>
          </div>
        </section>
      )}

      {/* Section 5: Notifications */}
      {activeTab === 'notifications' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg max-w-3xl flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Préférences de notifications
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Les alertes sont affichées dans AssurFlow et envoyées par e-mail. Les envois SMS ou
              WhatsApp ne sont pas automatisés.
            </p>
          </div>

          <div className="divide-y divide-light-outline-variant">
            <label className="py-3.5 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  Alertes d&apos;échéances
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Signaler les contrats arrivant à échéance dans les 30 jours.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifRenewals}
                onChange={(e) => setNotifRenewals(e.target.checked)}
                className="w-5 h-5 rounded text-light-primary border-light-outline focus:ring-light-primary/20"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  Alertes de sinistres
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Notifier lors d&apos;un nouveau dossier ou d&apos;une pièce manquante.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifClaims}
                onChange={(e) => setNotifClaims(e.target.checked)}
                className="w-5 h-5 rounded text-light-primary border-light-outline focus:ring-light-primary/20"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  Rappels de relance
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Rappel quotidien des relances clients planifiées.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifFollowups}
                onChange={(e) => setNotifFollowups(e.target.checked)}
                className="w-5 h-5 rounded text-light-primary border-light-outline focus:ring-light-primary/20"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-gutter-md cursor-pointer">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  Notifications générales
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Informations sur les mises à jour de la plateforme.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifGeneral}
                onChange={(e) => setNotifGeneral(e.target.checked)}
                className="w-5 h-5 rounded text-light-primary border-light-outline focus:ring-light-primary/20"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={handleSaveNotifPrefs}
              className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
            >
              Enregistrer les notifications
            </button>
          </div>
        </section>
      )}

      {/* Section 6: Sécurité */}
      {activeTab === 'securite' && (
        <section className="max-w-3xl flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-light-on-surface">
              Modification du mot de passe
            </h2>
            <form onSubmit={handleSavePassword} className="flex flex-col gap-gutter-md">
              {pwdError && (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {pwdError}
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="sec-cur"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Mot de passe actuel
                </label>
                <input
                  id="sec-cur"
                  type="password"
                  value={curPwd}
                  onChange={(e) => {
                    setCurPwd(e.target.value);
                    setPwdError(null);
                  }}
                  placeholder="••••••••"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="sec-new"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Nouveau mot de passe
                  </label>
                  <input
                    id="sec-new"
                    type="password"
                    value={newPwd}
                    onChange={(e) => {
                      setNewPwd(e.target.value);
                      setPwdError(null);
                    }}
                    placeholder="Minimum 8 caractères"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="sec-conf"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Confirmer le mot de passe
                  </label>
                  <input
                    id="sec-conf"
                    type="password"
                    value={confPwd}
                    onChange={(e) => {
                      setConfPwd(e.target.value);
                      setPwdError(null);
                    }}
                    placeholder="Répéter le mot de passe"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-light-outline-variant">
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
                >
                  Mettre à jour le mot de passe
                </button>
              </div>
            </form>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-light-outline-variant">
              <div>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Dernière connexion et sessions
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  Dernière connexion : 02/12/2026 à 08:42 · Dakar, Sénégal
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Toutes les autres sessions ont été fermées.')}
                className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container font-label text-label-md"
              >
                Fermer les autres sessions
              </button>
            </div>
            <div className="flex items-center justify-between gap-gutter-md">
              <div>
                <p className="font-title text-title-sm text-light-on-surface">
                  Navigateur Chrome · Poste Bureau Plateau
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  Active maintenant · Dakar, Sénégal
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                Session actuelle
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Modal: Ajouter un utilisateur */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Ajouter un utilisateur
              </h2>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleAddUser} className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="new-user-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Nom complet
                </label>
                <input
                  id="new-user-name"
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Ex : Mariama Sarr"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="new-user-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Adresse e-mail
                </label>
                <input
                  id="new-user-email"
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="m.sarr@teranga-assurances.sn"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="new-user-role"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Rôle
                </label>
                <select
                  id="new-user-role"
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as Collaborator['role'])}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="Collaborateur">Collaborateur</option>
                  <option value="Responsable">Responsable</option>
                  <option value="Administrateur">Administrateur</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg"
                >
                  Ajouter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
