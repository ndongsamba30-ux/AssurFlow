import React, { useMemo, useState } from 'react';
import { formatFcfa, useApp } from '../context/AppContext';
import { ContractEmissionMode, ContractType, InsuranceCompany } from '../types';
import {
  calculateContractCommission,
  formatRatePercent,
  getReferenceCommissionRate,
  parseFcfaInput,
  parseRateInput,
  resolveCommissionRateSource,
} from '../utils/contractFinancials';
import {
  getCompatibleInsuranceTypes,
  getSelectableCompanies,
} from '../utils/referentials';

export const AddContractPage: React.FC = () => {
  const {
    clients,
    contracts,
    insuranceCompanies,
    insuranceTypes,
    navParams,
    navigate,
    addContract,
    showToast,
  } = useApp();

  const initialClientId =
    navParams.preselectedClientId &&
    clients.some((c) => c.id === navParams.preselectedClientId)
      ? navParams.preselectedClientId
      : clients[0]?.id ?? '';

  const initialType: ContractType = 'Automobile';
  const initialRefRate = getReferenceCommissionRate(initialType);

  const [clientId, setClientId] = useState(initialClientId);
  const [reference, setReference] = useState('');
  const [company, setCompany] = useState<InsuranceCompany | ''>('');
  const [type, setType] = useState<ContractType>(initialType);
  const [emissionMode, setEmissionMode] = useState<ContractEmissionMode | ''>('');
  const [subscriptionDate, setSubscriptionDate] = useState('02/12/2026');
  const [startDate, setStartDate] = useState('02/12/2026');
  const [endDate, setEndDate] = useState('01/12/2027');

  const [netPremiumText, setNetPremiumText] = useState('');
  const [accessoriesText, setAccessoriesText] = useState('');
  const [ttcPremiumText, setTtcPremiumText] = useState('');
  const [commissionRateText, setCommissionRateText] = useState(
    initialRefRate !== null ? String(initialRefRate) : ''
  );
  const [isRateManuallyEdited, setIsRateManuallyEdited] = useState(false);

  const [additionalInfo, setAdditionalInfo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Mobile Money (Wave / Orange Money)');
  const [attachmentName, setAttachmentName] = useState('');
  const [notes, setNotes] = useState('');
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === clientId);

  const selectableCompanies = useMemo(
    () => getSelectableCompanies(insuranceCompanies),
    [insuranceCompanies]
  );

  const selectedCompanyObj = useMemo(
    () => insuranceCompanies.find((c) => c.name === company),
    [insuranceCompanies, company]
  );

  const compatibleTypes = useMemo(
    () => getCompatibleInsuranceTypes(insuranceTypes, insuranceCompanies, company || null),
    [insuranceTypes, insuranceCompanies, company]
  );

  const referenceRate = useMemo(
    () => getReferenceCommissionRate(type, insuranceTypes, selectedCompanyObj?.id ?? null),
    [type, insuranceTypes, selectedCompanyObj?.id]
  );

  const parsedNetPremium = useMemo(() => parseFcfaInput(netPremiumText), [netPremiumText]);
  const parsedAccessories = useMemo(() => parseFcfaInput(accessoriesText), [accessoriesText]);
  const parsedTtcPremium = useMemo(() => parseFcfaInput(ttcPremiumText), [ttcPremiumText]);
  const parsedCommissionRate = useMemo(
    () => parseRateInput(commissionRateText),
    [commissionRateText]
  );

  const computedCommission = useMemo(
    () =>
      calculateContractCommission(
        parsedNetPremium,
        parsedAccessories,
        parsedCommissionRate
      ),
    [parsedNetPremium, parsedAccessories, parsedCommissionRate]
  );

  const handleCompanyChange = (nextCompany: InsuranceCompany) => {
    setCompany(nextCompany);
    const nextCompObj = insuranceCompanies.find((c) => c.name === nextCompany);
    const nextCompatible = getCompatibleInsuranceTypes(
      insuranceTypes,
      insuranceCompanies,
      nextCompany || null
    );
    const stillValid = nextCompatible.some((t) => t.name === type);
    const nextType = stillValid ? type : (nextCompatible[0]?.name ?? 'Automobile');
    if (!stillValid) {
      setType(nextType);
    }
    if (!isRateManuallyEdited) {
      const nextRef = getReferenceCommissionRate(
        nextType,
        insuranceTypes,
        nextCompObj?.id ?? null
      );
      setCommissionRateText(nextRef !== null ? String(nextRef) : '');
    }
  };

  const handleTypeChange = (nextType: ContractType) => {
    setType(nextType);
    const nextRefRate = getReferenceCommissionRate(
      nextType,
      insuranceTypes,
      selectedCompanyObj?.id ?? null
    );
    if (!isRateManuallyEdited) {
      setCommissionRateText(nextRefRate !== null ? String(nextRefRate) : '');
    }
  };

  const applyReferenceRate = () => {
    if (referenceRate === null) return;
    setCommissionRateText(String(referenceRate));
    setIsRateManuallyEdited(false);
  };

  const saveContract = (addAnother: boolean) => {
    setErrorText(null);
    setBannerText(null);

    if (!clientId || !reference.trim() || !company) {
      setErrorText(
        'Veuillez sélectionner un client, renseigner la référence du contrat et choisir une compagnie.'
      );
      return;
    }

    const savedReference = reference.trim();
    const hasDuplicateRef = contracts.some(
      (c) => c.reference.trim().toLowerCase() === savedReference.toLowerCase()
    );
    if (hasDuplicateRef) {
      setErrorText(
        `Un contrat avec la référence « ${savedReference} » existe déjà dans votre portefeuille.`
      );
      return;
    }

    if (!emissionMode) {
      setErrorText(
        "Veuillez sélectionner un mode d'émission (Comptant, À terme ou À qualifier)."
      );
      return;
    }

    if (
      netPremiumText.trim() === '' ||
      accessoriesText.trim() === '' ||
      ttcPremiumText.trim() === '' ||
      commissionRateText.trim() === ''
    ) {
      setErrorText(
        'Veuillez renseigner la prime nette, les accessoires, la prime TTC et le taux de commission.'
      );
      return;
    }

    if (
      parsedNetPremium === null ||
      parsedAccessories === null ||
      parsedTtcPremium === null ||
      parsedCommissionRate === null ||
      computedCommission === null
    ) {
      setErrorText(
        'Certaines valeurs financières sont invalides. Vérifiez les montants en FCFA (positifs ou nuls) et le taux de commission (0 à 100 %).'
      );
      return;
    }

    const rateSource = resolveCommissionRateSource(
      type,
      parsedCommissionRate,
      insuranceTypes,
      selectedCompanyObj?.id ?? null
    );

    addContract(
      {
        reference: savedReference,
        clientId,
        company,
        type,
        emissionMode,
        financialVerified: true,
        subscriptionDate: subscriptionDate.trim() || '02/12/2026',
        startDate: startDate.trim() || '02/12/2026',
        endDate: endDate.trim() || '01/12/2027',
        premiumFcfa: parsedTtcPremium,
        netPremiumFcfa: parsedNetPremium,
        accessoriesFcfa: parsedAccessories,
        ttcPremiumFcfa: parsedTtcPremium,
        commissionRatePercent: parsedCommissionRate,
        commissionRateSource: rateSource,
        commissionAmountFcfa: computedCommission,
        paymentMethod,
        additionalInfo: additionalInfo.trim(),
        notes: notes.trim(),
      },
      attachmentName || undefined
    );

    if (addAnother) {
      setBannerText('Contrat enregistré. Vous pouvez saisir un autre contrat.');
      showToast(`Contrat ${savedReference} enregistré.`);
      setReference('');
      setEmissionMode('');
      setNetPremiumText('');
      setAccessoriesText('');
      setTtcPremiumText('');
      const currentRefRate = getReferenceCommissionRate(
        type,
        insuranceTypes,
        selectedCompanyObj?.id ?? null
      );
      setCommissionRateText(currentRefRate !== null ? String(currentRefRate) : '');
      setIsRateManuallyEdited(false);
      setAdditionalInfo('');
      setAttachmentName('');
      setNotes('');
    } else {
      setBannerText('Contrat enregistré avec succès. Redirection vers la liste des contrats...');
      showToast(`Contrat ${savedReference} enregistré.`);
      window.setTimeout(() => navigate('contracts'), 650);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveContract(false);
  };

  const hasInvalidNet = netPremiumText.trim() !== '' && parsedNetPremium === null;
  const hasInvalidAcc = accessoriesText.trim() !== '' && parsedAccessories === null;
  const hasInvalidTtc = ttcPremiumText.trim() !== '' && parsedTtcPremium === null;
  const hasInvalidRate = commissionRateText.trim() !== '' && parsedCommissionRate === null;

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
              Enregistrez les garanties, les montants financiers et la date d&apos;échéance pour activer le suivi.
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

      {/* Validation Error Banner */}
      {errorText && (
        <div
          role="alert"
          className="rounded-md p-gutter-md border flex items-center gap-gutter-sm bg-light-error-container border-light-error/30 text-light-on-error-container"
        >
          <span className="material-symbols-outlined text-[20px]">error</span>
          <p className="font-body text-body-md">{errorText}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-4xl flex flex-col gap-gutter-lg" noValidate>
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
              Détails de la police et dates de validité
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

              <div className="flex flex-col gap-gutter-xs w-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    Compagnie d&apos;assurance *
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('settings', { initialTab: 'compagnies' })}
                    className="font-label text-label-sm text-light-secondary hover:underline"
                  >
                    Gérer
                  </button>
                </div>
                <select
                  required
                  value={company}
                  onChange={(e) => handleCompanyChange(e.target.value as InsuranceCompany)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  <option value="">Choisir une compagnie...</option>
                  {selectableCompanies.map((comp) => (
                    <option key={comp.name} value={comp.name}>
                      {comp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs w-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    Type d&apos;assurance *
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('settings', { initialTab: 'types' })}
                    className="font-label text-label-sm text-light-secondary hover:underline"
                  >
                    Gérer
                  </button>
                </div>
                <select
                  required
                  value={type}
                  onChange={(e) => handleTypeChange(e.target.value as ContractType)}
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  {compatibleTypes.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                      {t.companyId !== null && t.companyName ? ` (${t.companyName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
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
                  Mode d&apos;émission *
                </span>
                <select
                  required
                  value={emissionMode}
                  onChange={(e) =>
                    setEmissionMode(e.target.value as ContractEmissionMode | '')
                  }
                  className="w-full px-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:border-light-primary"
                >
                  <option value="">Choisir le mode d&apos;émission...</option>
                  <option value="Comptant">Comptant</option>
                  <option value="À terme">À terme</option>
                  <option value="À qualifier">À qualifier</option>
                </select>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Aucune valeur par défaut : choix explicite requis pour le classement des bordereaux.
                </span>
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

        {/* Section 3: Informations financières et commission */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                3. Informations financières et commission
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Saisie distincte des composantes de la prime et calcul de la rémunération du cabinet
              </p>
            </div>
          </div>

          <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
            {/* Composantes de la prime */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Prime nette (FCFA) *
                </span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={netPremiumText}
                    onChange={(e) => setNetPremiumText(e.target.value)}
                    placeholder="Ex. 500 000"
                    className={`w-full pl-3 pr-14 py-2.5 bg-light-surface-container-lowest border rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:ring-2 focus:outline-none ${
                      hasInvalidNet
                        ? 'border-light-error focus:border-light-error focus:ring-light-error/20'
                        : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary/20'
                    }`}
                  />
                  <span className="absolute right-3 font-label text-label-sm text-light-on-surface-variant">
                    FCFA
                  </span>
                </div>
                {hasInvalidNet ? (
                  <span className="font-body text-body-sm text-light-error">
                    Montant positif attendu
                  </span>
                ) : (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Hors accessoires et taxes
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Accessoires (FCFA) *
                </span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={accessoriesText}
                    onChange={(e) => setAccessoriesText(e.target.value)}
                    placeholder="Ex. 15 000"
                    className={`w-full pl-3 pr-14 py-2.5 bg-light-surface-container-lowest border rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:ring-2 focus:outline-none ${
                      hasInvalidAcc
                        ? 'border-light-error focus:border-light-error focus:ring-light-error/20'
                        : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary/20'
                    }`}
                  />
                  <span className="absolute right-3 font-label text-label-sm text-light-on-surface-variant">
                    FCFA
                  </span>
                </div>
                {hasInvalidAcc ? (
                  <span className="font-body text-body-sm text-light-error">
                    Montant positif ou nul attendu
                  </span>
                ) : (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Enregistrés séparément
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface">
                  Prime TTC (FCFA) *
                </span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={ttcPremiumText}
                    onChange={(e) => setTtcPremiumText(e.target.value)}
                    placeholder="Montant communiqué"
                    className={`w-full pl-3 pr-14 py-2.5 bg-light-surface-container-lowest border rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:ring-2 focus:outline-none ${
                      hasInvalidTtc
                        ? 'border-light-error focus:border-light-error focus:ring-light-error/20'
                        : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary/20'
                    }`}
                  />
                  <span className="absolute right-3 font-label text-label-sm text-light-on-surface-variant">
                    FCFA
                  </span>
                </div>
                {hasInvalidTtc ? (
                  <span className="font-body text-body-sm text-light-error">
                    Montant positif attendu
                  </span>
                ) : (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Saisie directe compagnie (non déduite par taxe)
                  </span>
                )}
              </label>
            </div>

            {/* Taux et Commission calculée */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-2 border-t border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="contract-commission-rate"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Taux de commission (%) *
                  </label>
                  {referenceRate !== null &&
                    parsedCommissionRate !== referenceRate && (
                      <button
                        type="button"
                        onClick={applyReferenceRate}
                        className="font-label text-label-sm text-light-secondary hover:underline"
                      >
                        Appliquer réf. IG ({formatRatePercent(referenceRate)})
                      </button>
                    )}
                </div>
                <div className="relative flex items-center">
                  <input
                    id="contract-commission-rate"
                    type="text"
                    required
                    inputMode="decimal"
                    value={commissionRateText}
                    onChange={(e) => {
                      setCommissionRateText(e.target.value);
                      setIsRateManuallyEdited(true);
                    }}
                    placeholder={
                      referenceRate !== null
                        ? `Ex. ${referenceRate}`
                        : 'Saisir le taux (%)'
                    }
                    className={`w-full pl-3 pr-10 py-2.5 bg-light-surface-container-lowest border rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:ring-2 focus:outline-none ${
                      hasInvalidRate
                        ? 'border-light-error focus:border-light-error focus:ring-light-error/20'
                        : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary/20'
                    }`}
                  />
                  <span className="absolute right-3 font-label text-label-md text-light-on-surface-variant">
                    %
                  </span>
                </div>
                {hasInvalidRate ? (
                  <span className="font-body text-body-sm text-light-error">
                    Taux invalide (entre 0 et 100 %)
                  </span>
                ) : referenceRate !== null ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Taux de référence indicatif IG Sénégal pour {type} :{' '}
                    <span className="font-label text-light-on-surface tabular-nums">
                      {formatRatePercent(referenceRate)}
                    </span>
                    . Modifiable avant validation (non universel, hors règle CIMA).
                  </p>
                ) : (
                  <p className="font-body text-body-sm text-warning">
                    Aucun taux de référence pour le type « {type} » : veuillez saisir manuellement le taux convenu.
                  </p>
                )}
              </div>

              <div className="p-gutter-md rounded-md bg-light-surface border border-light-outline-variant flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    Commission calculée (FCFA)
                  </span>
                  <span className="font-label text-label-sm text-light-secondary">
                    Rémunération cabinet
                  </span>
                </div>

                {computedCommission !== null ? (
                  <p
                    data-testid="computed-commission"
                    className="font-headline text-title-lg text-light-primary tabular-nums"
                  >
                    {formatFcfa(computedCommission)}
                  </p>
                ) : (
                  <p
                    data-testid="computed-commission-pending"
                    className="font-body text-body-md text-light-on-surface-variant"
                  >
                    Calcul en attente : renseignez la prime nette, les accessoires et le taux de commission.
                  </p>
                )}

                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Formule : (Prime nette × Taux) + Accessoires. Distinction stricte avec la prime TTC.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Paiement et pièces jointes */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md lg:px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              4. Paiement et pièces jointes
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
