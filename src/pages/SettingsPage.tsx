import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Collaborator, InsuranceCompanyItem, InsuranceTypeItem } from '../types';
import { findSimilarCompanyNames } from '../utils/referentials';

type SettingsTab =
  | 'profil'
  | 'cabinet'
  | 'compagnies'
  | 'types'
  | 'preferences'
  | 'collaborateurs'
  | 'notifications'
  | 'securite';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'profil', label: 'Profil utilisateur' },
  { id: 'cabinet', label: 'Informations du cabinet' },
  { id: 'compagnies', label: "Compagnies d'assurance" },
  { id: 'types', label: "Types d'assurance" },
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
    contracts,
    currentAccounts,
    insuranceCompanies,
    insuranceTypes,
    updateProfile,
    updateCabinet,
    updateGeneralPrefs,
    updateNotificationPrefs,
    addCollaborator,
    cycleCollaboratorRole,
    toggleCollaboratorActive,
    addInsuranceCompany,
    updateInsuranceCompany,
    toggleInsuranceCompanyActive,
    addInsuranceType,
    updateInsuranceType,
    toggleInsuranceTypeActive,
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

  // Tab Compagnies
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<InsuranceCompanyItem | null>(null);
  const [compName, setCompName] = useState('');
  const [compCode, setCompCode] = useState('');
  const [compPhone, setCompPhone] = useState('');
  const [compEmail, setCompEmail] = useState('');
  const [compAddress, setCompAddress] = useState('');
  const [compNotes, setCompNotes] = useState('');
  const [compError, setCompError] = useState<string | null>(null);

  // Tab Types d'assurance
  const [typeScopeFilter, setTypeScopeFilter] = useState<'all' | 'general' | string>('all');
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<InsuranceTypeItem | null>(null);
  const [typeName, setTypeName] = useState('');
  const [typeScopeCompanyId, setTypeScopeCompanyId] = useState<string>('general');
  const [typeRefRate, setTypeRefRate] = useState('');
  const [typeError, setTypeError] = useState<string | null>(null);

  const initials = `${firstName[0] ?? 'M'}${lastName[0] ?? 'D'}`.toUpperCase();

  const similarCompaniesWarning = useMemo(
    () => findSimilarCompanyNames(insuranceCompanies, compName, editingCompany?.id),
    [insuranceCompanies, compName, editingCompany?.id]
  );

  const legacyUnregisteredCompanies = useMemo(() => {
    const knownNames = new Set(insuranceCompanies.map((c) => c.name.trim().toLowerCase()));
    const legacySet = new Set<string>();
    contracts.forEach((ct) => {
      if (ct.company && !knownNames.has(ct.company.trim().toLowerCase())) {
        legacySet.add(ct.company.trim());
      }
    });
    currentAccounts.forEach((acc) => {
      if (acc.company && !knownNames.has(acc.company.trim().toLowerCase())) {
        legacySet.add(acc.company.trim());
      }
    });
    return Array.from(legacySet);
  }, [insuranceCompanies, contracts, currentAccounts]);

  const filteredTypes = useMemo(() => {
    return insuranceTypes.filter((t) => {
      if (typeScopeFilter === 'all') return true;
      if (typeScopeFilter === 'general') return t.companyId === null;
      return t.companyId === typeScopeFilter;
    });
  }, [insuranceTypes, typeScopeFilter]);

  const openAddCompanyModal = (prefillName = '') => {
    setEditingCompany(null);
    setCompName(prefillName);
    setCompCode('');
    setCompPhone('');
    setCompEmail('');
    setCompAddress('');
    setCompNotes('');
    setCompError(null);
    setCompanyModalOpen(true);
  };

  const openEditCompanyModal = (comp: InsuranceCompanyItem) => {
    setEditingCompany(comp);
    setCompName(comp.name);
    setCompCode(comp.code);
    setCompPhone(comp.phone ?? '');
    setCompEmail(comp.email ?? '');
    setCompAddress(comp.address ?? '');
    setCompNotes(comp.notes ?? '');
    setCompError(null);
    setCompanyModalOpen(true);
  };

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    setCompError(null);
    if (editingCompany) {
      const res = updateInsuranceCompany(editingCompany.id, {
        name: compName,
        code: compCode,
        phone: compPhone.trim() || undefined,
        email: compEmail.trim() || undefined,
        address: compAddress.trim() || undefined,
        notes: compNotes.trim() || undefined,
      });
      if (!res.ok) {
        setCompError(res.error);
        return;
      }
      setCompanyModalOpen(false);
      showToast(`Compagnie « ${compName.trim()} » mise à jour.`);
    } else {
      const res = addInsuranceCompany({
        name: compName,
        code: compCode,
        phone: compPhone,
        email: compEmail,
        address: compAddress,
        notes: compNotes,
      });
      if (!res.ok) {
        setCompError(res.error);
        return;
      }
      setCompanyModalOpen(false);
      showToast(`Compagnie « ${res.company.name} » ajoutée au référentiel.`);
    }
  };

  const openAddTypeModal = () => {
    setEditingType(null);
    setTypeName('');
    setTypeScopeCompanyId('general');
    setTypeRefRate('');
    setTypeError(null);
    setTypeModalOpen(true);
  };

  const openEditTypeModal = (t: InsuranceTypeItem) => {
    setEditingType(t);
    setTypeName(t.name);
    setTypeScopeCompanyId(t.companyId ?? 'general');
    setTypeRefRate(
      t.referenceCommissionRatePercent != null ? String(t.referenceCommissionRatePercent) : ''
    );
    setTypeError(null);
    setTypeModalOpen(true);
  };

  const handleSaveType = (e: React.FormEvent) => {
    e.preventDefault();
    setTypeError(null);
    let parsedRate: number | null = null;
    if (typeRefRate.trim() !== '') {
      const n = Number(typeRefRate.trim().replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        setTypeError('Le taux indicatif doit être compris entre 0 et 100 %.');
        return;
      }
      parsedRate = n;
    }

    const companyId = typeScopeCompanyId === 'general' ? null : typeScopeCompanyId;

    if (editingType) {
      const res = updateInsuranceType(editingType.id, {
        name: typeName,
        companyId,
        referenceCommissionRatePercent: parsedRate,
      });
      if (!res.ok) {
        setTypeError(res.error);
        return;
      }
      setTypeModalOpen(false);
      showToast(`Type d'assurance « ${typeName.trim()} » mis à jour.`);
    } else {
      const res = addInsuranceType({
        name: typeName,
        companyId,
        referenceCommissionRatePercent: parsedRate,
      });
      if (!res.ok) {
        setTypeError(res.error);
        return;
      }
      setTypeModalOpen(false);
      showToast(`Type d'assurance « ${res.insuranceType.name} » ajouté.`);
    }
  };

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

      {/* Section Compagnies d'assurance */}
      {activeTab === 'compagnies' && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Compagnies d&apos;assurance
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Ajoutez et administrez les compagnies disponibles dans les contrats, les filtres,
                les exports Excel et les comptes courants.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAddCompanyModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-md self-start sm:self-auto whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_business
              </span>
              <span>Ajouter une compagnie</span>
            </button>
          </div>

          <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
            Les noms historiques portés sur les anciens contrats et comptes courants sont toujours
            conservés à l&apos;identique. La désactivation d&apos;une compagnie la masque uniquement
            pour les nouveaux contrats sans altérer l&apos;historique existant.
          </div>

          {legacyUnregisteredCompanies.length > 0 && (
            <div className="p-3.5 rounded-md bg-warning-container/40 border border-warning/30 flex flex-col gap-2">
              <p className="font-label text-label-md text-on-warning-container">
                Dénominations historiques détectées dans les comptes ou contrats existants :
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {legacyUnregisteredCompanies.map((legacyName) => (
                  <button
                    key={legacyName}
                    type="button"
                    onClick={() => openAddCompanyModal(legacyName)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface"
                  >
                    <span>{legacyName}</span>
                    <span className="text-light-primary">+ Référencer</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Nom de la compagnie
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Code
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Coordonnées
                    </th>
                    <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Contrats liés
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
                  {insuranceCompanies.map((comp) => {
                    const linkedContracts = contracts.filter(
                      (ct) => ct.company === comp.name
                    ).length;
                    return (
                      <tr key={comp.id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-lg py-3.5">
                          <div className="flex flex-col">
                            <span className="font-title text-title-sm text-light-on-surface">
                              {comp.name}
                            </span>
                            {comp.notes && (
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                {comp.notes}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-primary">
                          {comp.code}
                        </td>
                        <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant">
                          {[comp.phone, comp.email].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                          {linkedContracts}
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm ${
                              comp.active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                            }`}
                          >
                            {comp.active ? 'Active' : 'Désactivée'}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => openEditCompanyModal(comp)}
                              className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                toggleInsuranceCompanyActive(comp.id);
                                showToast(
                                  comp.active
                                    ? `Compagnie « ${comp.name} » désactivée (anciens contrats conservés).`
                                    : `Compagnie « ${comp.name} » réactivée.`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md ${
                                comp.active
                                  ? 'text-light-error hover:bg-light-error-container'
                                  : 'text-light-secondary hover:bg-light-surface-container-low'
                              }`}
                            >
                              {comp.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Section Types d'assurance */}
      {activeTab === 'types' && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Types d&apos;assurance et branches
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Créez des types généraux utilisables par toutes les compagnies ou des types
                spécifiques rattachés à une compagnie précise.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddTypeModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-md self-start sm:self-auto whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle
              </span>
              <span>Ajouter un type d&apos;assurance</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-type-scope"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Périmètre :
              </label>
              <select
                id="filter-type-scope"
                value={typeScopeFilter}
                onChange={(e) => setTypeScopeFilter(e.target.value)}
                className="px-3 py-1.5 bg-light-surface border border-light-outline-variant rounded font-label text-label-md text-light-on-surface"
              >
                <option value="all">Tous les types ({insuranceTypes.length})</option>
                <option value="general">Types généraux (toutes compagnies)</option>
                {insuranceCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    Spécifique à {c.name}
                  </option>
                ))}
              </select>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Les taux indicatifs restent facultatifs et modifiables sur chaque contrat.
            </span>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface border-b border-light-outline-variant">
                    <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Type d&apos;assurance
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                      Rattachement
                    </th>
                    <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Taux indicatif
                    </th>
                    <th className="px-gutter-md py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Contrats liés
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
                  {filteredTypes.map((t) => {
                    const linkedCount = contracts.filter((ct) => ct.type === t.name).length;
                    return (
                      <tr key={t.id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-lg py-3.5 font-title text-title-sm text-light-on-surface">
                          {t.name}
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded font-label text-label-sm ${
                              t.companyId === null
                                ? 'bg-light-surface-container-low text-light-primary'
                                : 'bg-info-container text-on-info-container'
                            }`}
                          >
                            {t.companyId === null
                              ? 'Général (toutes compagnies)'
                              : `Spécifique : ${t.companyName ?? 'Compagnie'}`}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums text-light-on-surface-variant">
                          {t.referenceCommissionRatePercent != null
                            ? `${t.referenceCommissionRatePercent} %`
                            : '—'}
                        </td>
                        <td className="px-gutter-md py-3.5 text-right font-mono text-mono-md tabular-nums">
                          {linkedCount}
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm ${
                              t.active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                            }`}
                          >
                            {t.active ? 'Actif' : 'Désactivé'}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => openEditTypeModal(t)}
                              className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                toggleInsuranceTypeActive(t.id);
                                showToast(
                                  t.active
                                    ? `Type « ${t.name} » désactivé.`
                                    : `Type « ${t.name} » réactivé.`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md ${
                                t.active
                                  ? 'text-light-error hover:bg-light-error-container'
                                  : 'text-light-secondary hover:bg-light-surface-container-low'
                              }`}
                            >
                              {t.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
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

      {/* Modal: Ajouter / Modifier une compagnie */}
      {companyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingCompany ? 'Modifier une compagnie' : 'Ajouter une compagnie'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md"
        >
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                {editingCompany ? 'Modifier la compagnie' : 'Ajouter une compagnie'}
              </h2>
              <button
                type="button"
                onClick={() => setCompanyModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveCompany} className="p-gutter-lg flex flex-col gap-gutter-md">
              {compError && (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {compError}
                </div>
              )}

              {similarCompaniesWarning.length > 0 && (
                <div className="p-3 rounded border border-warning/40 bg-warning-container/40 text-on-warning-container font-body text-body-sm">
                  Attention : dénomination(s) proche(s) existante(s) ({similarCompaniesWarning.join(', ')}).
                  Aucune fusion automatique ne sera effectuée.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    Nom de la compagnie *
                  </span>
                  <input
                    type="text"
                    required
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="Ex : Wafa Assurance Sénégal"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Code / Abréviation
                  </span>
                  <input
                    type="text"
                    value={compCode}
                    onChange={(e) => setCompCode(e.target.value)}
                    placeholder="Ex : WAFA"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-mono text-mono-md text-light-on-surface uppercase"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Téléphone</span>
                  <input
                    type="text"
                    value={compPhone}
                    onChange={(e) => setCompPhone(e.target.value)}
                    placeholder="+221 33 ..."
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">E-mail</span>
                  <input
                    type="email"
                    value={compEmail}
                    onChange={(e) => setCompEmail(e.target.value)}
                    placeholder="courtage@compagnie.sn"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Adresse</span>
                <input
                  type="text"
                  value={compAddress}
                  onChange={(e) => setCompAddress(e.target.value)}
                  placeholder="Adresse du siège ou de l'agence"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Informations complémentaires
                </span>
                <textarea
                  rows={2}
                  value={compNotes}
                  onChange={(e) => setCompNotes(e.target.value)}
                  placeholder="Contact gestionnaire, particularités de convention..."
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-sm text-light-on-surface"
                />
              </label>

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setCompanyModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  {editingCompany ? 'Enregistrer' : 'Ajouter la compagnie'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Ajouter / Modifier un type d'assurance */}
      {typeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingType ? "Modifier un type d'assurance" : "Ajouter un type d'assurance"
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md"
        >
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                {editingType ? "Modifier le type d'assurance" : "Ajouter un type d'assurance"}
              </h2>
              <button
                type="button"
                onClick={() => setTypeModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveType} className="p-gutter-lg flex flex-col gap-gutter-md">
              {typeError && (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {typeError}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Nom du type d&apos;assurance *
                </span>
                <input
                  type="text"
                  required
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                  placeholder="Ex : Transport de marchandises, Caution..."
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Rattachement compagnie *
                </span>
                <select
                  value={typeScopeCompanyId}
                  onChange={(e) => setTypeScopeCompanyId(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="general">Type général (utilisable par toutes les compagnies)</option>
                  {insuranceCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      Spécifique à : {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Taux de commission indicatif (%) — optionnel
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={typeRefRate}
                  onChange={(e) => setTypeRefRate(e.target.value)}
                  placeholder="Laisser vide si variable"
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Pré-remplissage indicatif uniquement ; toujours modifiable par contrat.
                </span>
              </label>

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setTypeModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  {editingType ? 'Enregistrer' : 'Ajouter le type'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
