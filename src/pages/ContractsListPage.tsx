import React, { useEffect, useMemo, useState } from 'react';
import { ContractStatusBadge } from '../components/StatusBadge';
import { formatFcfa, useApp } from '../context/AppContext';
import {
  Contract,
  ContractEmissionMode,
  ContractStatus,
  ContractType,
  InsuranceCompany,
} from '../types';
import {
  calculateContractCommission,
  formatRatePercent,
  getReferenceCommissionRate,
  hasStructuredFinancials,
  parseFcfaInput,
  parseRateInput,
  resolveCommissionRateSource,
} from '../utils/contractFinancials';
import {
  buildProductionExportPreview,
  exportProductionExcel,
} from '../utils/productionExport';
import {
  getCompatibleInsuranceTypes,
  getFilterableCompanyNames,
} from '../utils/referentials';

const PAGE_SIZE = 15;

export const ContractsListPage: React.FC = () => {
  const {
    contracts,
    clients,
    cabinet,
    insuranceCompanies,
    insuranceTypes,
    navParams,
    navigate,
    getClientName,
    updateContract,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState<'all' | InsuranceCompany>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ContractType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContractStatus>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | '30j' | '60j' | 'expired'>('all');
  const [pageIdx, setPageIdx] = useState(1);

  const [consultContract, setConsultContract] = useState<Contract | null>(() =>
    navParams.contractId
      ? contracts.find((c) => c.id === navParams.contractId) ?? null
      : null
  );
  const [editContract, setEditContract] = useState<Contract | null>(null);
  const [editStatus, setEditStatus] = useState<ContractStatus>('Actif');
  const [editType, setEditType] = useState<ContractType>('Automobile');
  const [editEmissionMode, setEditEmissionMode] = useState<ContractEmissionMode | ''>('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editNetPremium, setEditNetPremium] = useState('');
  const [editAccessories, setEditAccessories] = useState('');
  const [editTtcPremium, setEditTtcPremium] = useState('');
  const [editCommissionRate, setEditCommissionRate] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Modal Exporter Excel
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportStartDate, setExportStartDate] = useState('01/01/2026');
  const [exportEndDate, setExportEndDate] = useState('31/12/2026');
  const [exportCompany, setExportCompany] = useState<string>('ALL');
  const [exportType, setExportType] = useState<string>('ALL');
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  useEffect(() => {
    if (navParams.contractId) {
      const target = contracts.find((c) => c.id === navParams.contractId);
      if (target) {
        setConsultContract(target);
      }
    }
  }, [navParams.contractId, contracts]);

  const totalCount = contracts.length;
  const activeCount = contracts.filter(
    (c) => c.status === 'Actif' || c.status === 'À renouveler'
  ).length;
  const upcomingCount = contracts.filter(
    (c) => c.status !== 'Suspendu' && c.daysRemaining >= 0 && c.daysRemaining <= 30
  ).length;
  const expiredCount = contracts.filter(
    (c) => c.status === 'Expiré' || c.daysRemaining < 0
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((ct) => {
      const clientName = getClientName(ct.clientId).toLowerCase();
      const matchQ =
        !q ||
        ct.reference.toLowerCase().includes(q) ||
        clientName.includes(q) ||
        ct.company.toLowerCase().includes(q);
      const matchC =
        companyFilter === 'all' ||
        ct.company.trim().toLowerCase() === companyFilter.trim().toLowerCase();
      const matchT = typeFilter === 'all' || ct.type === typeFilter;
      const matchS = statusFilter === 'all' || ct.status === statusFilter;
      const matchP =
        periodFilter === 'all' ||
        (periodFilter === '30j' &&
          ct.status !== 'Suspendu' &&
          ct.daysRemaining >= 0 &&
          ct.daysRemaining <= 30) ||
        (periodFilter === '60j' &&
          ct.status !== 'Suspendu' &&
          ct.daysRemaining >= 0 &&
          ct.daysRemaining <= 60) ||
        (periodFilter === 'expired' && (ct.status === 'Expiré' || ct.daysRemaining < 0));
      return matchQ && matchC && matchT && matchS && matchP;
    });
  }, [
    contracts,
    search,
    companyFilter,
    typeFilter,
    statusFilter,
    periodFilter,
    getClientName,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(pageIdx, totalPages);
  const paginatedContracts = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const resetFilters = () => {
    setSearch('');
    setCompanyFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setPeriodFilter('all');
    setPageIdx(1);
  };

  const openEdit = (ct: Contract) => {
    setEditContract(ct);
    setEditStatus(ct.status);
    setEditType(ct.type);
    setEditEmissionMode(ct.emissionMode ?? '');
    setEditEndDate(ct.endDate);
    setEditNetPremium(ct.netPremiumFcfa != null ? String(ct.netPremiumFcfa) : '');
    setEditAccessories(ct.accessoriesFcfa != null ? String(ct.accessoriesFcfa) : '');
    setEditTtcPremium(ct.ttcPremiumFcfa != null ? String(ct.ttcPremiumFcfa) : '');
    setEditCommissionRate(
      ct.commissionRatePercent != null ? String(ct.commissionRatePercent) : ''
    );
    setEditError(null);
  };

  const filterCompanyOptions = useMemo(
    () =>
      getFilterableCompanyNames(
        insuranceCompanies,
        contracts.map((c) => c.company)
      ),
    [insuranceCompanies, contracts]
  );

  const filterTypeOptions = useMemo(() => {
    const compatible = getCompatibleInsuranceTypes(
      insuranceTypes,
      insuranceCompanies,
      companyFilter === 'all' ? null : companyFilter,
      { includeInactive: true }
    );
    const names = new Set(compatible.map((t) => t.name));
    contracts.forEach((c) => {
      if (companyFilter === 'all' || c.company === companyFilter) {
        if (c.type) names.add(c.type);
      }
    });
    return Array.from(names);
  }, [insuranceTypes, insuranceCompanies, contracts, companyFilter]);

  const editCompatibleTypes = useMemo(
    () =>
      getCompatibleInsuranceTypes(
        insuranceTypes,
        insuranceCompanies,
        editContract?.company ?? null,
        { preserveType: editContract?.type }
      ),
    [insuranceTypes, insuranceCompanies, editContract]
  );

  const editCompanyObj = useMemo(
    () =>
      editContract
        ? insuranceCompanies.find((c) => c.name === editContract.company)
        : undefined,
    [insuranceCompanies, editContract]
  );

  const exportCompatibleTypes = useMemo(() => {
    const compatible = getCompatibleInsuranceTypes(
      insuranceTypes,
      insuranceCompanies,
      exportCompany === 'ALL' ? null : exportCompany,
      { includeInactive: true }
    );
    const names = new Set(compatible.map((t) => t.name));
    contracts
      .filter((c) => exportCompany === 'ALL' || c.company === exportCompany)
      .forEach((c) => {
        if (c.type) names.add(c.type);
      });
    return Array.from(names);
  }, [insuranceTypes, insuranceCompanies, contracts, exportCompany]);

  useEffect(() => {
    if (exportType !== 'ALL' && !exportCompatibleTypes.includes(exportType)) {
      setExportType('ALL');
    }
  }, [exportCompatibleTypes, exportType]);

  const exportPreview = useMemo(
    () =>
      buildProductionExportPreview({
        contracts,
        clients,
        startDate: exportStartDate,
        endDate: exportEndDate,
        companyFilter: exportCompany,
        typeFilter: exportType,
      }),
    [contracts, clients, exportStartDate, exportEndDate, exportCompany, exportType]
  );

  const parsedEditNet = useMemo(() => parseFcfaInput(editNetPremium), [editNetPremium]);
  const parsedEditAcc = useMemo(() => parseFcfaInput(editAccessories), [editAccessories]);
  const parsedEditTtc = useMemo(() => parseFcfaInput(editTtcPremium), [editTtcPremium]);
  const parsedEditRate = useMemo(
    () => parseRateInput(editCommissionRate),
    [editCommissionRate]
  );
  const editComputedCommission = useMemo(
    () => calculateContractCommission(parsedEditNet, parsedEditAcc, parsedEditRate),
    [parsedEditNet, parsedEditAcc, parsedEditRate]
  );
  const editReferenceRate = useMemo(
    () =>
      getReferenceCommissionRate(
        editType,
        insuranceTypes,
        editCompanyObj?.id ?? null
      ),
    [editType, insuranceTypes, editCompanyObj?.id]
  );

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContract) return;
    setEditError(null);

    const hasInvalidNet = editNetPremium.trim() !== '' && parsedEditNet === null;
    const hasInvalidAcc = editAccessories.trim() !== '' && parsedEditAcc === null;
    const hasInvalidTtc = editTtcPremium.trim() !== '' && parsedEditTtc === null;
    const hasInvalidRate = editCommissionRate.trim() !== '' && parsedEditRate === null;

    if (hasInvalidNet || hasInvalidAcc || hasInvalidTtc || hasInvalidRate) {
      setEditError(
        'Vérifiez les valeurs saisies : montants positifs ou nuls en FCFA et taux entre 0 et 100 %.'
      );
      return;
    }

    const anyFinancialEntered =
      parsedEditNet !== null ||
      parsedEditAcc !== null ||
      parsedEditTtc !== null ||
      parsedEditRate !== null;

    const allFourFinancialsComplete =
      parsedEditNet !== null &&
      parsedEditAcc !== null &&
      parsedEditTtc !== null &&
      parsedEditRate !== null;

    if (!anyFinancialEntered && !hasStructuredFinancials(editContract)) {
      updateContract(editContract.id, {
        status: editStatus,
        type: editType,
        emissionMode: editEmissionMode || undefined,
        endDate: editEndDate.trim() || editContract.endDate,
      });
      showToast(`Contrat ${editContract.reference} mis à jour.`);
      setEditContract(null);
      return;
    }

    updateContract(editContract.id, {
      status: editStatus,
      type: editType,
      emissionMode: editEmissionMode || undefined,
      endDate: editEndDate.trim() || editContract.endDate,
      netPremiumFcfa: parsedEditNet ?? null,
      accessoriesFcfa: parsedEditAcc ?? null,
      ttcPremiumFcfa: parsedEditTtc ?? null,
      commissionRatePercent: parsedEditRate ?? null,
      commissionRateSource: resolveCommissionRateSource(
        editType,
        parsedEditRate,
        insuranceTypes,
        editCompanyObj?.id ?? null
      ),
      commissionAmountFcfa: editComputedCommission ?? null,
      financialVerified: allFourFinancialsComplete
        ? true
        : editContract.financialVerified,
      premiumFcfa: parsedEditTtc ?? parsedEditNet ?? editContract.premiumFcfa,
    });
    showToast(`Contrat ${editContract.reference} mis à jour.`);
    setEditContract(null);
  };

  const handleConfirmContractExcelExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportPreview.validPeriod) {
      showToast(exportPreview.periodError ?? 'Période invalide.');
      return;
    }
    if (exportPreview.rows.length === 0) {
      showToast('Aucun contrat trouvé pour cette période d’effet.');
      return;
    }
    try {
      setIsExportingExcel(true);
      const filename = await exportProductionExcel(exportPreview, cabinet.name);
      setExportModalOpen(false);
      showToast(`Export Excel généré : ${filename}`);
    } catch {
      showToast("Erreur lors de la génération du fichier Excel (.xlsx).");
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <>
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Contrats</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Retrouvez et gérez l&apos;ensemble des contrats de votre portefeuille.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm self-start sm:self-auto">
          <button
            type="button"
            onClick={() => navigate('data-import', { importTarget: 'contracts' })}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload_file
            </span>
            <span>Importer Excel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExportCompany(companyFilter === 'all' ? 'ALL' : companyFilter);
              setExportType(typeFilter === 'all' ? 'ALL' : typeFilter);
              setExportModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-xs px-3.5 py-2.5 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              table_view
            </span>
            <span>Exporter Excel</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('contract-new')}
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Ajouter un contrat</span>
          </button>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section
        aria-label="Indicateurs des contrats"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total des contrats
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-primary shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                folder_copy
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {totalCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Toutes compagnies confondues
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats actifs
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                verified
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {activeCount}
            </p>
            <p className="font-label text-label-md text-success mt-1">
              En cours de validité
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Échéances prochaines
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-warning-container text-on-warning-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_upcoming
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {upcomingCount}
            </p>
            <p className="font-label text-label-md text-warning mt-1">
              Dans les 30 prochains jours
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Contrats expirés
            </span>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-error-container text-light-on-error-container shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                event_busy
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-display-md-mobile text-light-on-surface tabular-nums">
              {expiredCount}
            </p>
            <p className="font-label text-label-md text-light-error mt-1">À régulariser</p>
          </div>
        </article>
      </section>

      {/* Search & Filters Toolbar */}
      <section
        aria-label="Recherche et filtres des contrats"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
          <label className="relative flex items-center sm:col-span-2 lg:col-span-1">
            <span className="sr-only">Rechercher par référence ou client</span>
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
              placeholder="Référence ou client..."
              className="w-full pl-9 pr-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value as 'all' | InsuranceCompany);
              setPageIdx(1);
            }}
            aria-label="Compagnie d'assurance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Toutes compagnies</option>
            {filterCompanyOptions.map((cName) => (
              <option key={cName} value={cName}>
                {cName}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | ContractType);
              setPageIdx(1);
            }}
            aria-label="Type d'assurance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Tous types</option>
            {filterTypeOptions.map((tName) => (
              <option key={tName} value={tName}>
                {tName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | ContractStatus);
              setPageIdx(1);
            }}
            aria-label="Statut"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Tous statuts</option>
            <option value="Actif">Actif</option>
            <option value="À renouveler">À renouveler</option>
            <option value="Expiré">Expiré</option>
            <option value="Suspendu">Suspendu</option>
          </select>

          <select
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value as 'all' | '30j' | '60j' | 'expired');
              setPageIdx(1);
            }}
            aria-label="Période d'échéance"
            className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-label text-label-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Toutes échéances</option>
            <option value="30j">Dans les 30 jours</option>
            <option value="60j">Dans les 60 jours</option>
            <option value="expired">Expirés</option>
          </select>
        </div>
      </section>

      {/* Contracts Table */}
      <section
        aria-label="Tableau des contrats"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden"
      >
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="px-gutter-md lg:px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Référence
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Client
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Compagnie
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Type
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Date début
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Échéance
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Prime (FCFA)
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Commission
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Statut
                  </th>
                  <th className="px-gutter-md lg:px-gutter-lg py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedContracts.map((ct) => (
                  <tr
                    key={ct.id}
                    className="hover:bg-light-surface-container-low transition-colors"
                  >
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface">
                      {ct.reference}
                    </td>
                    <td className="px-gutter-md py-3.5 font-title text-title-sm text-light-on-surface">
                      <button
                        type="button"
                        onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                        className="hover:text-light-primary hover:underline text-left"
                      >
                        {getClientName(ct.clientId)}
                      </button>
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">
                      {ct.company}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {ct.type}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                      {ct.startDate}
                    </td>
                    <td
                      className={`px-gutter-md py-3.5 font-body text-body-md tabular-nums ${
                        ct.status === 'Expiré'
                          ? 'text-light-error'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {ct.endDate}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {ct.ttcPremiumFcfa != null ? (
                        <div className="flex flex-col">
                          <span>{formatFcfa(ct.ttcPremiumFcfa)}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Prime TTC
                          </span>
                        </div>
                      ) : ct.netPremiumFcfa != null ? (
                        <div className="flex flex-col">
                          <span>{formatFcfa(ct.netPremiumFcfa)}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Prime nette
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col">
                          <span>{formatFcfa(ct.premiumFcfa)}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Montant enregistré
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface tabular-nums">
                      {ct.commissionAmountFcfa != null ? (
                        <div className="flex flex-col">
                          <span className="text-light-primary font-label">
                            {formatFcfa(ct.commissionAmountFcfa)}
                          </span>
                          {ct.commissionRatePercent != null && (
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              Taux {formatRatePercent(ct.commissionRatePercent)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-light-on-surface-variant">—</span>
                      )}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <ContractStatusBadge status={ct.status} />
                    </td>
                    <td className="px-gutter-md lg:px-gutter-lg py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => setConsultContract(ct)}
                          className="inline-flex items-center px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          Consulter
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(ct)}
                          aria-label={`Modifier le contrat ${ct.reference}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('client-detail', { clientId: ct.clientId })}
                          aria-label={`Voir la fiche de ${getClientName(ct.clientId)}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            person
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
                search_off
              </span>
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aucun contrat trouvé
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              Aucun contrat ne correspond à vos critères actuels.
            </p>
            <button
              type="button"
              onClick={resetFilters}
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

      {/* Consult Contract Modal */}
      {consultContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {consultContract.reference}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {getClientName(consultContract.clientId)} · {consultContract.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConsultContract(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Type</dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {consultContract.type}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Mode d&apos;émission
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {consultContract.emissionMode ?? 'Non renseigné (historique)'}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Période</dt>
                  <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                    {consultContract.startDate} → {consultContract.endDate}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Paiement</dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {consultContract.paymentMethod ?? 'Virement bancaire'}
                  </dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Garanties / Détails
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface text-right">
                    {consultContract.additionalInfo || 'Conditions standard'}
                  </dd>
                </div>
              </dl>

              {/* Détail financier du contrat */}
              <div className="flex flex-col gap-2">
                <h3 className="font-headline text-title-sm text-light-on-surface">
                  Informations financières et commission
                </h3>
                {hasStructuredFinancials(consultContract) ? (
                  <>
                    <dl className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <dt className="font-label text-label-md text-light-on-surface-variant">
                          Prime nette
                        </dt>
                        <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                          {consultContract.netPremiumFcfa != null
                            ? formatFcfa(consultContract.netPremiumFcfa)
                            : 'Non renseignée'}
                        </dd>
                      </div>
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <dt className="font-label text-label-md text-light-on-surface-variant">
                          Accessoires
                        </dt>
                        <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                          {consultContract.accessoriesFcfa != null
                            ? formatFcfa(consultContract.accessoriesFcfa)
                            : 'Non renseignés'}
                        </dd>
                      </div>
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <dt className="font-label text-label-md text-light-on-surface-variant">
                          Prime TTC
                        </dt>
                        <dd className="font-title text-title-sm text-light-on-surface tabular-nums">
                          {consultContract.ttcPremiumFcfa != null
                            ? formatFcfa(consultContract.ttcPremiumFcfa)
                            : 'Non renseignée'}
                        </dd>
                      </div>
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <dt className="font-label text-label-md text-light-on-surface-variant">
                          Taux de commission
                        </dt>
                        <dd className="font-body text-body-md text-light-on-surface tabular-nums text-right">
                          {consultContract.commissionRatePercent != null ? (
                            <>
                              <span>{formatRatePercent(consultContract.commissionRatePercent)}</span>
                              {consultContract.commissionRateSource && (
                                <span className="block font-body text-body-sm text-light-on-surface-variant">
                                  {consultContract.commissionRateSource}
                                </span>
                              )}
                            </>
                          ) : (
                            'Non renseigné'
                          )}
                        </dd>
                      </div>
                    </dl>

                    {(() => {
                      const commission =
                        consultContract.commissionAmountFcfa ??
                        calculateContractCommission(
                          consultContract.netPremiumFcfa,
                          consultContract.accessoriesFcfa,
                          consultContract.commissionRatePercent
                        );
                      return (
                        <div className="p-3 rounded-md bg-light-surface border border-light-outline-variant flex items-center justify-between gap-4">
                          <div>
                            <p className="font-label text-label-md text-light-on-surface">
                              Commission calculée (rémunération cabinet)
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              (Prime nette × Taux) + Accessoires · Distincte de la prime TTC
                            </p>
                          </div>
                          <span className="font-headline text-title-md text-light-primary tabular-nums text-right shrink-0">
                            {commission !== null ? formatFcfa(commission) : 'Non calculée'}
                          </span>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="rounded-md border border-light-outline-variant bg-light-surface p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Montant enregistré (nature non précisée)
                      </span>
                      <span className="font-title text-title-sm text-light-on-surface tabular-nums">
                        {formatFcfa(consultContract.premiumFcfa)}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Ancien contrat : ce montant historique n&apos;a pas été requalifié en prime
                      nette ou en prime TTC. Utilisez « Modifier » pour saisir la ventilation
                      financière et calculer la commission.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    const target = consultContract;
                    setConsultContract(null);
                    openEdit(target);
                  }}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cid = consultContract.clientId;
                    setConsultContract(null);
                    navigate('client-detail', { clientId: cid });
                  }}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                >
                  Fiche client
                </button>
                <button
                  type="button"
                  onClick={() => setConsultContract(null)}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Contract Modal */}
      {editContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Modifier {editContract.reference}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {getClientName(editContract.clientId)} · {editContract.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditContract(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-gutter-lg flex flex-col gap-gutter-md" noValidate>
              {editError && (
                <div
                  role="alert"
                  className="rounded p-3 border bg-light-error-container border-light-error/30 text-light-on-error-container font-body text-body-sm"
                >
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Statut</span>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ContractStatus)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="Actif">Actif</option>
                    <option value="À renouveler">À renouveler</option>
                    <option value="Expiré">Expiré</option>
                    <option value="Suspendu">Suspendu</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Type d&apos;assurance
                  </span>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as ContractType)}
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    {editCompatibleTypes.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Mode d&apos;émission
                  </span>
                  <select
                    value={editEmissionMode}
                    onChange={(e) =>
                      setEditEmissionMode(e.target.value as ContractEmissionMode | '')
                    }
                    className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                  >
                    <option value="">Non renseigné (historique)</option>
                    <option value="Comptant">Comptant</option>
                    <option value="À terme">À terme</option>
                    <option value="À qualifier">À qualifier</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Date d&apos;échéance
                  </span>
                  <input
                    type="text"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>
              </div>

              {!hasStructuredFinancials(editContract) && (
                <div className="p-3 rounded bg-light-surface border border-light-outline-variant">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Montant historique conservé (nature non précisée) :{' '}
                    <span className="font-label text-light-on-surface tabular-nums">
                      {formatFcfa(editContract.premiumFcfa)}
                    </span>
                    . Renseignez les champs ci-dessous pour détailler les composantes financières.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Prime nette (FCFA)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editNetPremium}
                    onChange={(e) => setEditNetPremium(e.target.value)}
                    placeholder="Ex. 500 000"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Accessoires (FCFA)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editAccessories}
                    onChange={(e) => setEditAccessories(e.target.value)}
                    placeholder="Ex. 15 000"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Prime TTC (FCFA)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editTtcPremium}
                    onChange={(e) => setEditTtcPremium(e.target.value)}
                    placeholder="Saisie compagnie"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm items-start">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="edit-commission-rate"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Taux de commission (%)
                    </label>
                    {editReferenceRate !== null && (
                      <button
                        type="button"
                        onClick={() => setEditCommissionRate(String(editReferenceRate))}
                        className="font-label text-label-sm text-light-secondary hover:underline"
                      >
                        Réf. IG ({formatRatePercent(editReferenceRate)})
                      </button>
                    )}
                  </div>
                  <input
                    id="edit-commission-rate"
                    type="text"
                    inputMode="decimal"
                    value={editCommissionRate}
                    onChange={(e) => setEditCommissionRate(e.target.value)}
                    placeholder={
                      editReferenceRate !== null ? `Réf. ${editReferenceRate} %` : 'Saisie manuelle'
                    }
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </div>

                <div className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Commission calculée
                  </span>
                  {editComputedCommission !== null ? (
                    <span className="font-headline text-title-md text-light-primary tabular-nums">
                      {formatFcfa(editComputedCommission)}
                    </span>
                  ) : (
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Non calculée (prime nette, accessoires ou taux manquant)
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setEditContract(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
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

      {/* Export Excel Modal */}
      {exportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exporter les contrats en Excel"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md"
        >
          <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Exporter les contrats en Excel
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Sélection stricte par date d&apos;effet · Classeur multi-onglets (.xlsx)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form
              onSubmit={handleConfirmContractExcelExport}
              className="p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Date de début (effet) *
                  </span>
                  <input
                    type="text"
                    required
                    value={exportStartDate}
                    onChange={(e) => setExportStartDate(e.target.value)}
                    placeholder="01/01/2026"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Date de fin (effet) *
                  </span>
                  <input
                    type="text"
                    required
                    value={exportEndDate}
                    onChange={(e) => setExportEndDate(e.target.value)}
                    placeholder="31/12/2026"
                    className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Compagnie d&apos;assurance
                </span>
                <select
                  value={exportCompany}
                  onChange={(e) => setExportCompany(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="ALL">Toutes les compagnies</option>
                  {filterCompanyOptions.map((cName) => (
                    <option key={cName} value={cName}>
                      {cName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Type d&apos;assurance (optionnel)
                </span>
                <select
                  value={exportType}
                  onChange={(e) => setExportType(e.target.value)}
                  className="px-3 py-2 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                >
                  <option value="ALL">Tous les types</option>
                  {exportCompatibleTypes.map((tName) => (
                    <option key={tName} value={tName}>
                      {tName}
                    </option>
                  ))}
                </select>
              </label>

              {!exportPreview.validPeriod && exportPreview.periodError ? (
                <div className="p-3 rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {exportPreview.periodError}
                </div>
              ) : (
                <div className="p-3.5 rounded-md bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface">
                      Contrats retenus sur la période :
                    </span>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">
                      {exportPreview.rows.length} ({exportPreview.completeCount} complet(s) ·{' '}
                      {exportPreview.incompleteCount} incomplet(s))
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    Commission fiable : {formatFcfa(exportPreview.totalCommissionFcfa)} · Prime
                    TTC fiable : {formatFcfa(exportPreview.totalTtcPremiumFcfa)}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={
                    !exportPreview.validPeriod ||
                    exportPreview.rows.length === 0 ||
                    isExportingExcel
                  }
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary disabled:opacity-50 disabled:cursor-not-allowed font-label text-label-lg"
                >
                  {isExportingExcel ? 'Génération...' : 'Télécharger Excel (.xlsx)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
