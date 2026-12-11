import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ActivityItem,
  CabinetInfo,
  CimaRubrique,
  Claim,
  ClaimStatus,
  Client,
  Collaborator,
  Contract,
  CurrentAccount,
  CurrentAccountOperation,
  DocumentItem,
  GeneralPrefs,
  InsuranceCompanyItem,
  InsuranceTypeItem,
  NotificationItem,
  NotificationPrefs,
  OperationSourceMode,
  PageId,
  RenewalStatus,
  SettledContractAllocation,
  UserProfile,
} from '../types';
import {
  calculateContractCommission,
  computeDaysRemaining,
  resolveContractStatus,
} from '../utils/contractFinancials';
import {
  ensureCurrentAccountsForContracts,
  normalizeAccountCompanyKey,
  StatementPeriodScope,
} from '../utils/currentAccounts';
import {
  SEED_ACTIVITIES,
  SEED_CABINET,
  SEED_CLAIMS,
  SEED_CLIENTS,
  SEED_COLLABORATORS,
  SEED_CONTRACTS,
  SEED_DOCUMENTS,
  SEED_GENERAL_PREFS,
  SEED_INSURANCE_COMPANIES,
  SEED_INSURANCE_TYPES,
  SEED_NOTIFICATIONS,
  SEED_NOTIFICATION_PREFS,
  SEED_PROFILE,
} from '../data/seedData';
import {
  SEED_CURRENT_ACCOUNTS,
  SEED_CURRENT_ACCOUNT_OPERATIONS,
} from '../data/comptesCourantsSeed';

import {
  AnyNormalizedImport,
  ImportEntityType,
  NormalizedClaimImport,
  NormalizedClientImport,
  NormalizedContractImport,
} from '../utils/excelImport';

const STORAGE_KEY = 'assurflow_state_v1';

export interface BatchImportCommitReport {
  batchId: string;
  entity: ImportEntityType;
  fileName: string;
  createdCount: number;
  updatedCount: number;
  autoCreatedClientsCount: number;
  accountsCreatedCount: number;
  skippedCount: number;
  incompleteContractsCount: number;
  timestamp: string;
}

interface NavigationParams {
  clientId?: string;
  claimId?: string;
  contractId?: string;
  preselectedClientId?: string;
  initialTab?: string;
  accountId?: string;
  focusNewOperation?: boolean;
  initialRubrique?: CimaRubrique;
  statementPeriod?: StatementPeriodScope;
  importTarget?: ImportEntityType;
}

interface PersistedState {
  isAuthenticated: boolean;
  clients: Client[];
  contracts: Contract[];
  claims: Claim[];
  documents: DocumentItem[];
  activities: ActivityItem[];
  collaborators: Collaborator[];
  profile: UserProfile;
  cabinet: CabinetInfo;
  generalPrefs: GeneralPrefs;
  notificationPrefs: NotificationPrefs;
  notifications: NotificationItem[];
  currentAccounts: CurrentAccount[];
  currentAccountOperations: CurrentAccountOperation[];
  insuranceCompanies: InsuranceCompanyItem[];
  insuranceTypes: InsuranceTypeItem[];
}

interface AppContextValue extends PersistedState {
  page: PageId;
  navParams: NavigationParams;
  navigate: (page: PageId, params?: NavigationParams) => void;
  login: () => void;
  logout: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  addClient: (data: Omit<Client, 'id' | 'createdAt' | 'history'>) => Client;
  updateClient: (id: string, data: Partial<Omit<Client, 'id'>>) => void;
  addContract: (
    data: Omit<Contract, 'id' | 'daysRemaining' | 'status' | 'renewalStatus'>,
    attachmentName?: string
  ) => Contract;
  updateContract: (id: string, data: Partial<Contract>) => void;
  markContractRelanced: (id: string, status?: RenewalStatus) => void;
  addClaim: (
    data: Omit<Claim, 'id' | 'reference' | 'lastUpdated' | 'history' | 'lastExchange'> & {
      reference?: string;
      initialComment?: string;
      attachments?: { name: string; category: DocumentItem['category']; size: string; fileType: DocumentItem['fileType'] }[];
    }
  ) => Claim;
  updateClaim: (
    id: string,
    payload: {
      status: ClaimStatus;
      nextRelanceDate: string;
      comment: string;
      exchange?: string;
      attachmentName?: string;
    }
  ) => void;
  addDocument: (doc: Omit<DocumentItem, 'id' | 'addedAt'>) => DocumentItem;
  updateDocument: (id: string, patch: Partial<Omit<DocumentItem, 'id'>>) => void;
  deleteDocument: (id: string) => void;
  updateProfile: (profile: UserProfile) => void;
  updateCabinet: (cabinet: CabinetInfo) => void;
  updateGeneralPrefs: (prefs: GeneralPrefs) => void;
  updateNotificationPrefs: (prefs: NotificationPrefs) => void;
  addCollaborator: (col: Omit<Collaborator, 'id' | 'active'>) => void;
  cycleCollaboratorRole: (id: string) => void;
  toggleCollaboratorActive: (id: string) => void;
  markAllNotificationsRead: () => void;
  getClientName: (clientId: string) => string;
  getClientById: (clientId: string) => Client | undefined;
  addAccountOperation: (payload: {
    accountId: string;
    rubrique: CimaRubrique;
    pieceNumber: string;
    date: string;
    displayDateText?: string;
    label: string;
    debitFcfa: number;
    creditFcfa: number;
    observations: string;
    contractRef?: string;
    contractRefs?: string[];
    settledContractIds?: string[];
    settledAllocations?: SettledContractAllocation[];
    sourceMode?: OperationSourceMode;
    clientRef?: string;
    claimRef?: string;
    attachmentName?: string;
  }) => CurrentAccountOperation;
  updateAccountOperation: (
    id: string,
    payload: {
      pieceNumber?: string;
      date?: string;
      displayDateText?: string;
      label?: string;
      debitFcfa?: number;
      creditFcfa?: number;
      observations?: string;
      contractRef?: string;
      clientRef?: string;
      claimRef?: string;
    }
  ) => CurrentAccountOperation | null;
  deleteAccountOperation: (id: string) => void;
  rectifyAccountOperation: (
    originalOpId: string,
    payload: {
      pieceNumber: string;
      date: string;
      label: string;
      debitFcfa: number;
      creditFcfa: number;
      observations: string;
    }
  ) => CurrentAccountOperation | null;
  addInsuranceCompany: (payload: {
    name: string;
    code: string;
    phone?: string;
    email?: string;
    address?: string;
    notes?: string;
  }) => { ok: true; company: InsuranceCompanyItem } | { ok: false; error: string };
  updateInsuranceCompany: (
    id: string,
    patch: Partial<Omit<InsuranceCompanyItem, 'id' | 'createdAt'>>
  ) => { ok: true } | { ok: false; error: string };
  toggleInsuranceCompanyActive: (id: string) => void;
  addInsuranceType: (payload: {
    name: string;
    companyId: string | null;
    referenceCommissionRatePercent?: number | null;
  }) => { ok: true; insuranceType: InsuranceTypeItem } | { ok: false; error: string };
  updateInsuranceType: (
    id: string,
    patch: Partial<Omit<InsuranceTypeItem, 'id' | 'createdAt'>>
  ) => { ok: true } | { ok: false; error: string };
  toggleInsuranceTypeActive: (id: string) => void;
  openCurrentAccountForCompany: (payload: {
    companyName: string;
    periodLabel?: string;
    periodStart?: string;
    periodEnd?: string;
    quarter?: string;
    year?: string;
    companyRepresentative?: string;
  }) => { ok: true; account: CurrentAccount } | { ok: false; error: string };
  lastImportBatchInfo: { batchId: string; summaryLabel: string } | null;
  commitExcelImportBatch: (payload: {
    entity: ImportEntityType;
    fileName: string;
    items: AnyNormalizedImport[];
    skippedCount: number;
  }) => BatchImportCommitReport;
  rollbackLastImportBatch: () => boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function canonicalizeCompanyName(raw: string): string {
  const trimmed = (raw ?? '').trim();
  const normalized = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  if (normalized === 'axa assurances' || normalized === 'axa senegal' || normalized === 'axa') {
    return 'AXA Sénégal';
  }
  if (normalized === 'askia assurances' || normalized === 'askia') {
    return 'Askia Assurances';
  }
  return trimmed;
}

function normalizeContractRecord(contract: Contract): Contract {
  const company = canonicalizeCompanyName(contract.company ?? '');
  const safeEndDate = contract.endDate || formatToday();
  const safeStartDate = contract.startDate || formatToday();
  const daysRemaining = computeDaysRemaining(safeEndDate, formatToday());
  const status = resolveContractStatus(
    safeEndDate,
    contract.status,
    contract.renewalStatus,
    formatToday()
  );
  let commissionAmountFcfa = contract.commissionAmountFcfa;
  if (
    contract.netPremiumFcfa != null &&
    contract.accessoriesFcfa != null &&
    contract.commissionRatePercent != null
  ) {
    const recalculated = calculateContractCommission(
      contract.netPremiumFcfa,
      contract.accessoriesFcfa,
      contract.commissionRatePercent
    );
    if (recalculated !== null) {
      commissionAmountFcfa = recalculated;
    }
  }
  return {
    ...contract,
    reference: contract.reference ?? '',
    type: contract.type ?? '',
    clientId: contract.clientId ?? '',
    startDate: safeStartDate,
    endDate: safeEndDate,
    company,
    daysRemaining,
    status,
    commissionAmountFcfa,
  };
}

function normalizeCurrentAccountStatus(rawStatus: unknown): CurrentAccount['status'] {
  if (rawStatus === 'Validé') return 'Validé';
  if (rawStatus === 'En attente de validation') return 'En attente de validation';
  return 'À jour';
}

function getDefaultPersistedState(): PersistedState {
  const contracts = SEED_CONTRACTS.map(normalizeContractRecord);
  return {
    isAuthenticated: false,
    clients: SEED_CLIENTS,
    contracts,
    claims: SEED_CLAIMS.map((cl) => ({
      ...cl,
      company: canonicalizeCompanyName(cl.company),
    })),
    documents: SEED_DOCUMENTS,
    activities: SEED_ACTIVITIES,
    collaborators: SEED_COLLABORATORS,
    profile: SEED_PROFILE,
    cabinet: SEED_CABINET,
    generalPrefs: SEED_GENERAL_PREFS,
    notificationPrefs: SEED_NOTIFICATION_PREFS,
    notifications: SEED_NOTIFICATIONS,
    currentAccounts: ensureCurrentAccountsForContracts(
      SEED_CURRENT_ACCOUNTS,
      contracts,
      SEED_INSURANCE_COMPANIES
    ),
    currentAccountOperations: SEED_CURRENT_ACCOUNT_OPERATIONS.map((op) => ({
      ...op,
      sourceMode: op.sourceMode ?? 'legacy-seed',
    })),
    insuranceCompanies: SEED_INSURANCE_COMPANIES,
    insuranceTypes: SEED_INSURANCE_TYPES,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = getDefaultPersistedState();
    const rawContracts = parsed.contracts?.length ? parsed.contracts : defaults.contracts;
    const normalizedContracts = rawContracts.map(normalizeContractRecord);
    const resolvedCompanies = (
      Array.isArray(parsed.insuranceCompanies) && parsed.insuranceCompanies.length
        ? parsed.insuranceCompanies
        : defaults.insuranceCompanies
    ).map((comp) => ({
      ...comp,
      name: canonicalizeCompanyName(comp.name ?? ''),
    }));
    const resolvedTypes = (
      Array.isArray(parsed.insuranceTypes) && parsed.insuranceTypes.length
        ? parsed.insuranceTypes
        : defaults.insuranceTypes
    ).map((t) => ({
      ...t,
      companyName: t.companyName ? canonicalizeCompanyName(t.companyName) : t.companyName,
    }));
    const rawAccounts =
      Array.isArray(parsed.currentAccounts) && parsed.currentAccounts.length
        ? parsed.currentAccounts
        : defaults.currentAccounts;
    const baseAccounts: CurrentAccount[] = rawAccounts.map((acc, idx) => {
      const company = canonicalizeCompanyName(acc.company ?? '') || 'Compagnie';
      return {
        ...acc,
        id: acc.id || `cc-legacy-${idx}`,
        company,
        accountNumber: acc.accountNumber || 'CC-COMP-2026',
        periodLabel: acc.periodLabel || 'Exercice 2026',
        periodStart: acc.periodStart || '01/01/2026',
        periodEnd: acc.periodEnd || '31/12/2026',
        quarter: acc.quarter || 'T4 2026',
        year: acc.year || '2026',
        closingDate: acc.closingDate || '31/12/2026',
        status: normalizeCurrentAccountStatus(acc.status),
        lastUpdated: acc.lastUpdated || formatToday(),
        statementReceivedDate: acc.statementReceivedDate || '—',
        companyRepresentative: acc.companyRepresentative || 'Interlocuteur compagnie',
      };
    });
    const normalizedClaims = (parsed.claims?.length ? parsed.claims : defaults.claims).map(
      (cl) => ({
        ...cl,
        company: canonicalizeCompanyName(cl.company ?? ''),
      })
    );
    return {
      isAuthenticated: parsed.isAuthenticated ?? defaults.isAuthenticated,
      clients: parsed.clients?.length ? parsed.clients : defaults.clients,
      contracts: normalizedContracts,
      claims: normalizedClaims,
      documents: parsed.documents?.length ? parsed.documents : defaults.documents,
      activities: parsed.activities?.length ? parsed.activities : defaults.activities,
      collaborators: parsed.collaborators?.length ? parsed.collaborators : defaults.collaborators,
      profile: parsed.profile ?? defaults.profile,
      cabinet: parsed.cabinet ?? defaults.cabinet,
      generalPrefs: parsed.generalPrefs ?? defaults.generalPrefs,
      notificationPrefs: parsed.notificationPrefs ?? defaults.notificationPrefs,
      notifications: parsed.notifications ?? defaults.notifications,
      currentAccounts: ensureCurrentAccountsForContracts(
        baseAccounts,
        normalizedContracts,
        resolvedCompanies
      ),
      currentAccountOperations: (
        Array.isArray(parsed.currentAccountOperations) && parsed.currentAccountOperations.length
          ? parsed.currentAccountOperations
          : defaults.currentAccountOperations
      ).map((op) => ({
        ...op,
        pieceNumber: op.pieceNumber ?? '',
        date: op.date || formatToday(),
        label: op.label ?? op.rubrique ?? '',
        debitFcfa: Number(op.debitFcfa) || 0,
        creditFcfa: Number(op.creditFcfa) || 0,
        observations: op.observations ?? '',
      })),
      insuranceCompanies: resolvedCompanies,
      insuranceTypes: resolvedTypes,
    };
  } catch {
    return getDefaultPersistedState();
  }
}

export function formatToday(): string {
  return '02/12/2026';
}

export function formatFcfa(amount: number | null | undefined): string {
  const safe =
    typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

function resolvePageFromPath(pathname: string, isAuthenticated: boolean): PageId {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  if (cleanPath === '/login') {
    return 'login';
  }
  if (cleanPath === '/app' || cleanPath.startsWith('/app/')) {
    return isAuthenticated ? 'dashboard' : 'login';
  }
  return 'landing';
}

function syncBrowserUrl(nextPage: PageId): void {
  if (typeof window === 'undefined') return;
  const targetPath =
    nextPage === 'landing' ? '/' : nextPage === 'login' ? '/login' : '/app';
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (currentPath !== targetPath) {
    window.history.pushState({}, '', targetPath);
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [page, setPage] = useState<PageId>(() => {
    const initial = loadInitialState();
    if (typeof window === 'undefined') return 'landing';
    return resolvePageFromPath(window.location.pathname, initial.isAuthenticated);
  });
  const [navParams, setNavParams] = useState<NavigationParams>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastImportRollback, setLastImportRollback] = useState<{
    batchId: string;
    summaryLabel: string;
    snapshot: Pick<
      PersistedState,
      'clients' | 'contracts' | 'claims' | 'currentAccounts' | 'activities'
    >;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const handlePopState = () => {
      const next = resolvePageFromPath(
        window.location.pathname,
        state.isAuthenticated
      );
      setPage(next);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [state.isAuthenticated]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const dismissToast = () => {
    setToastMessage(null);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const navigate = (nextPage: PageId, params: NavigationParams = {}) => {
    setPage(nextPage);
    setNavParams(params);
    syncBrowserUrl(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const login = () => {
    setState((prev) => ({ ...prev, isAuthenticated: true }));
    setPage('dashboard');
    setNavParams({});
    syncBrowserUrl('dashboard');
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    setPage('login');
    setNavParams({});
    syncBrowserUrl('login');
  };

  const addActivity = (
    prev: PersistedState,
    item: Omit<ActivityItem, 'id'>
  ): ActivityItem[] => [
    { id: `act-${Date.now()}`, ...item },
    ...prev.activities.slice(0, 7),
  ];

  const addClient: AppContextValue['addClient'] = (data) => {
    const newClient: Client = {
      ...data,
      id: `cli-${Date.now()}`,
      createdAt: formatToday(),
      history: [
        {
          id: `ch-${Date.now()}`,
          title: 'Création de la fiche client',
          author: `${state.profile.firstName} ${state.profile.lastName}`,
          date: formatToday(),
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      clients: [newClient, ...prev.clients],
      activities: addActivity(prev, {
        icon: 'person_add',
        tone: 'primary',
        title: `Nouveau client ajouté : ${newClient.name}`,
        meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
      }),
    }));
    return newClient;
  };

  const updateClient: AppContextValue['updateClient'] = (id, data) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === id ? { ...c, ...data } : c)),
    }));
  };

  const addContract: AppContextValue['addContract'] = (data, attachmentName) => {
    const today = formatToday();
    const company = canonicalizeCompanyName(data.company);
    const daysRemaining = computeDaysRemaining(data.endDate, today);
    const status = resolveContractStatus(data.endDate, 'Actif', 'À relancer', today);
    const newContract: Contract = {
      ...data,
      company,
      id: `ctr-${Date.now()}`,
      daysRemaining,
      status,
      renewalStatus: 'À relancer',
    };
    setState((prev) => {
      const client = prev.clients.find((c) => c.id === data.clientId);
      const nextDocs = attachmentName
        ? [
            {
              id: `doc-${Date.now()}`,
              name: attachmentName,
              category: 'Contrats' as const,
              clientId: data.clientId,
              relatedRef: data.reference,
              fileType: 'PDF' as const,
              fileSize: '850 Ko',
              addedAt: today,
            },
            ...prev.documents,
          ]
        : prev.documents;

      const nextClients = prev.clients.map((c) =>
        c.id === data.clientId
          ? {
              ...c,
              history: [
                {
                  id: `ch-${Date.now()}`,
                  title: `Contrat ${data.type} ${data.reference} ajouté`,
                  author: `${prev.profile.firstName} ${prev.profile.lastName}`,
                  date: today,
                },
                ...(c.history ?? []),
              ],
            }
          : c
      );

      const nextContracts = [newContract, ...prev.contracts];
      return {
        ...prev,
        clients: nextClients,
        contracts: nextContracts,
        currentAccounts: ensureCurrentAccountsForContracts(
          prev.currentAccounts,
          nextContracts,
          prev.insuranceCompanies,
          today
        ),
        documents: nextDocs,
        activities: addActivity(prev, {
          icon: 'description',
          tone: 'success',
          title: `Contrat enregistré : ${data.type} · ${formatFcfa(data.premiumFcfa)}${
            client ? ` (${client.name})` : ''
          }`,
          meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
        }),
      };
    });
    return newContract;
  };

  const updateContract: AppContextValue['updateContract'] = (id, data) => {
    const today = formatToday();
    setState((prev) => {
      const nextContracts = prev.contracts.map((ct) => {
        if (ct.id !== id) return ct;
        const merged: Contract = {
          ...ct,
          ...data,
          company: data.company !== undefined ? canonicalizeCompanyName(data.company) : ct.company,
        };
        const daysRemaining = computeDaysRemaining(merged.endDate, today);
        const status = resolveContractStatus(
          merged.endDate,
          data.status !== undefined ? data.status : merged.status,
          merged.renewalStatus,
          today
        );
        return {
          ...merged,
          daysRemaining,
          status,
        };
      });
      return {
        ...prev,
        contracts: nextContracts,
        currentAccounts: ensureCurrentAccountsForContracts(
          prev.currentAccounts,
          nextContracts,
          prev.insuranceCompanies,
          today
        ),
      };
    });
  };

  const markContractRelanced: AppContextValue['markContractRelanced'] = (
    id,
    status = 'Relancé'
  ) => {
    const today = formatToday();
    setState((prev) => {
      const target = prev.contracts.find((ct) => ct.id === id);
      const client = target ? prev.clients.find((c) => c.id === target.clientId) : undefined;
      return {
        ...prev,
        contracts: prev.contracts.map((ct) =>
          ct.id === id
            ? {
                ...ct,
                renewalStatus: status,
                status: resolveContractStatus(ct.endDate, ct.status, status, today),
              }
            : ct
        ),
        activities: target
          ? addActivity(prev, {
              icon: 'chat',
              tone: 'secondary',
              title: `Relance effectuée : ${client?.name ?? target.reference}`,
              meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
            })
          : prev.activities,
      };
    });
  };

  const addClaim: AppContextValue['addClaim'] = (data) => {
    const seq = 42 + state.claims.length - SEED_CLAIMS.length;
    const reference =
      data.reference?.trim() || `SIN-2026-0${seq < 10 ? `0${seq}` : seq}`;
    const newClaim: Claim = {
      id: `clm-${Date.now()}`,
      reference,
      clientId: data.clientId,
      contractRef: data.contractRef,
      company: data.company,
      type: data.type,
      incidentDate: data.incidentDate,
      declaredDate: data.declaredDate,
      location: data.location,
      description: data.description,
      observations: data.observations,
      status: data.status,
      lastUpdated: formatToday(),
      nextRelanceDate: data.nextRelanceDate || '05/12/2026',
      lastExchange:
        data.initialComment?.trim() || 'Dossier ouvert et enregistré au cabinet.',
      history: [
        {
          id: `his-${Date.now()}`,
          date: formatToday(),
          author: `${state.profile.firstName} ${state.profile.lastName}`,
          title: `Création du dossier ${reference} (${data.status})`,
          detail: data.initialComment?.trim() || undefined,
        },
      ],
    };

    setState((prev) => {
      const client = prev.clients.find((c) => c.id === data.clientId);
      const addedDocs: DocumentItem[] = (data.attachments ?? []).map((att, idx) => ({
        id: `doc-${Date.now()}-${idx}`,
        name: att.name,
        category: att.category,
        clientId: data.clientId,
        relatedRef: reference,
        fileType: att.fileType,
        fileSize: att.size,
        addedAt: formatToday(),
      }));

      return {
        ...prev,
        claims: [newClaim, ...prev.claims],
        documents: [...addedDocs, ...prev.documents],
        activities: addActivity(prev, {
          icon: 'report_problem',
          tone: 'warning',
          title: `Sinistre déclaré : ${reference}${client ? ` (${client.name})` : ''}`,
          meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
        }),
      };
    });
    return newClaim;
  };

  const updateClaim: AppContextValue['updateClaim'] = (id, payload) => {
    setState((prev) => {
      const target = prev.claims.find((cl) => cl.id === id);
      if (!target) return prev;
      const author = `${prev.profile.firstName} ${prev.profile.lastName}`;
      const statusChanged = target.status !== payload.status;
      const title = statusChanged
        ? `Changement de statut : ${target.status} → ${payload.status}`
        : `Mise à jour du dossier (${payload.status})`;

      const newHistoryEntry = {
        id: `his-${Date.now()}`,
        date: formatToday(),
        author,
        title,
        detail: payload.comment,
      };

      const nextDocs = payload.attachmentName
        ? [
            {
              id: `doc-${Date.now()}`,
              name: payload.attachmentName,
              category: 'Documents de sinistres' as const,
              clientId: target.clientId,
              relatedRef: target.reference,
              fileType: 'PDF' as const,
              fileSize: '920 Ko',
              addedAt: formatToday(),
            },
            ...prev.documents,
          ]
        : prev.documents;

      return {
        ...prev,
        claims: prev.claims.map((cl) =>
          cl.id === id
            ? {
                ...cl,
                status: payload.status,
                nextRelanceDate: payload.nextRelanceDate || cl.nextRelanceDate,
                lastUpdated: formatToday(),
                lastExchange: payload.exchange?.trim() || payload.comment,
                observations: payload.comment,
                history: [newHistoryEntry, ...cl.history],
              }
            : cl
        ),
        documents: nextDocs,
        activities: addActivity(prev, {
          icon: 'sync',
          tone: 'info',
          title: `Statut modifié : ${target.reference} → ${payload.status}`,
          meta: `Par ${author} · Aujourd'hui`,
        }),
      };
    });
  };

  const addDocument: AppContextValue['addDocument'] = (doc) => {
    const newDoc: DocumentItem = {
      ...doc,
      id: `doc-${Date.now()}`,
      addedAt: formatToday(),
    };
    setState((prev) => ({
      ...prev,
      documents: [newDoc, ...prev.documents],
    }));
    return newDoc;
  };

  const updateDocument: AppContextValue['updateDocument'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const deleteDocument: AppContextValue['deleteDocument'] = (id) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
    }));
  };

  const updateProfile = (profile: UserProfile) => {
    setState((prev) => ({ ...prev, profile }));
  };

  const updateCabinet = (cabinet: CabinetInfo) => {
    setState((prev) => ({ ...prev, cabinet }));
  };

  const updateGeneralPrefs = (generalPrefs: GeneralPrefs) => {
    setState((prev) => ({ ...prev, generalPrefs }));
  };

  const updateNotificationPrefs = (notificationPrefs: NotificationPrefs) => {
    setState((prev) => ({ ...prev, notificationPrefs }));
  };

  const addCollaborator: AppContextValue['addCollaborator'] = (col) => {
    setState((prev) => ({
      ...prev,
      collaborators: [
        ...prev.collaborators,
        { ...col, id: `col-${Date.now()}`, active: true },
      ],
    }));
  };

  const cycleCollaboratorRole = (id: string) => {
    const order: Collaborator['role'][] = ['Collaborateur', 'Responsable', 'Administrateur'];
    setState((prev) => ({
      ...prev,
      collaborators: prev.collaborators.map((c) => {
        if (c.id !== id) return c;
        const nextRole = order[(order.indexOf(c.role) + 1) % order.length];
        return { ...c, role: nextRole };
      }),
    }));
  };

  const toggleCollaboratorActive = (id: string) => {
    setState((prev) => ({
      ...prev,
      collaborators: prev.collaborators.map((c) =>
        c.id === id ? { ...c, active: !c.active } : c
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  const getClientName = (clientId: string) =>
    state.clients.find((c) => c.id === clientId)?.name ?? 'Client inconnu';

  const getClientById = (clientId: string) =>
    state.clients.find((c) => c.id === clientId);

  const addAccountOperation: AppContextValue['addAccountOperation'] = (payload) => {
    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const newOp: CurrentAccountOperation = {
      id: `op-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      accountId: payload.accountId,
      rubrique: payload.rubrique,
      pieceNumber: payload.pieceNumber.trim(),
      date: payload.date.trim() || formatToday(),
      displayDateText: payload.displayDateText?.trim() || undefined,
      label: payload.label.trim(),
      debitFcfa: Math.round(payload.debitFcfa),
      creditFcfa: Math.round(payload.creditFcfa),
      observations: payload.observations.trim(),
      contractRef: payload.contractRef?.trim() || undefined,
      contractRefs:
        payload.contractRefs && payload.contractRefs.length > 0
          ? payload.contractRefs
          : undefined,
      settledContractIds:
        payload.settledContractIds && payload.settledContractIds.length > 0
          ? payload.settledContractIds
          : payload.settledAllocations && payload.settledAllocations.length > 0
            ? payload.settledAllocations.map((a) => a.contractId)
            : undefined,
      settledAllocations:
        payload.settledAllocations && payload.settledAllocations.length > 0
          ? payload.settledAllocations
          : undefined,
      sourceMode: payload.sourceMode ?? 'manual',
      clientRef: payload.clientRef?.trim() || undefined,
      claimRef: payload.claimRef?.trim() || undefined,
      attachmentName: payload.attachmentName?.trim() || undefined,
      createdBy: author,
      createdAt: formatToday(),
      reconciled: true,
    };

    setState((prev) => {
      const account = prev.currentAccounts.find((a) => a.id === payload.accountId);
      const nextAccounts = prev.currentAccounts.map((acc) =>
        acc.id === payload.accountId
          ? {
              ...acc,
              lastUpdated: formatToday(),
              status: acc.status === 'Validé' ? ('Validé' as const) : ('À jour' as const),
            }
          : acc
      );

      return {
        ...prev,
        currentAccounts: nextAccounts,
        currentAccountOperations: [...prev.currentAccountOperations, newOp],
        activities: addActivity(prev, {
          icon: 'sync',
          tone: 'primary',
          title: `Opération compte courant ${account?.company ?? ''} (${newOp.pieceNumber || newOp.rubrique})`,
          meta: `Par ${author} · Aujourd'hui`,
        }),
      };
    });

    return newOp;
  };

  const updateAccountOperation: AppContextValue['updateAccountOperation'] = (
    id,
    payload
  ) => {
    const existing = state.currentAccountOperations.find((op) => op.id === id);
    if (!existing) return null;
    const updatedOp: CurrentAccountOperation = {
      ...existing,
      pieceNumber:
        payload.pieceNumber !== undefined
          ? payload.pieceNumber.trim()
          : existing.pieceNumber,
      date: payload.date !== undefined ? payload.date.trim() : existing.date,
      displayDateText:
        payload.displayDateText !== undefined
          ? payload.displayDateText.trim() || undefined
          : existing.displayDateText,
      label: payload.label !== undefined ? payload.label.trim() : existing.label,
      debitFcfa:
        payload.debitFcfa !== undefined
          ? Math.round(Math.max(0, payload.debitFcfa))
          : existing.debitFcfa,
      creditFcfa:
        payload.creditFcfa !== undefined
          ? Math.round(Math.max(0, payload.creditFcfa))
          : existing.creditFcfa,
      observations:
        payload.observations !== undefined
          ? payload.observations.trim()
          : existing.observations,
      contractRef:
        payload.contractRef !== undefined
          ? payload.contractRef.trim() || undefined
          : existing.contractRef,
      clientRef:
        payload.clientRef !== undefined
          ? payload.clientRef.trim() || undefined
          : existing.clientRef,
      claimRef:
        payload.claimRef !== undefined
          ? payload.claimRef.trim() || undefined
          : existing.claimRef,
      sourceMode:
        existing.sourceMode === 'contract-selection'
          ? 'contract-selection'
          : 'manual',
    };

    setState((prev) => ({
      ...prev,
      currentAccounts: prev.currentAccounts.map((acc) =>
        acc.id === existing.accountId ? { ...acc, lastUpdated: formatToday() } : acc
      ),
      currentAccountOperations: prev.currentAccountOperations.map((op) =>
        op.id === id ? updatedOp : op
      ),
    }));

    return updatedOp;
  };

  const deleteAccountOperation: AppContextValue['deleteAccountOperation'] = (id) => {
    const target = state.currentAccountOperations.find((op) => op.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      currentAccounts: prev.currentAccounts.map((acc) =>
        acc.id === target.accountId ? { ...acc, lastUpdated: formatToday() } : acc
      ),
      currentAccountOperations: prev.currentAccountOperations.filter(
        (op) => op.id !== id
      ),
    }));
  };

  const rectifyAccountOperation: AppContextValue['rectifyAccountOperation'] = (
    originalOpId,
    payload
  ) => {
    const original = state.currentAccountOperations.find((op) => op.id === originalOpId);
    if (!original) return null;
    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const rectifyingOp: CurrentAccountOperation = {
      id: `op-rect-${Date.now()}`,
      accountId: original.accountId,
      rubrique: original.rubrique,
      pieceNumber: payload.pieceNumber.trim(),
      date: payload.date.trim() || formatToday(),
      label: payload.label.trim(),
      debitFcfa: Math.round(payload.debitFcfa),
      creditFcfa: Math.round(payload.creditFcfa),
      observations: payload.observations.trim(),
      contractRef: original.contractRef,
      clientRef: original.clientRef,
      claimRef: original.claimRef,
      sourceMode: 'manual',
      rectifiesOperationId: original.id,
      createdBy: author,
      createdAt: formatToday(),
      reconciled: true,
    };

    setState((prev) => {
      const account = prev.currentAccounts.find((a) => a.id === original.accountId);
      return {
        ...prev,
        currentAccounts: prev.currentAccounts.map((acc) =>
          acc.id === original.accountId
            ? {
                ...acc,
                lastUpdated: formatToday(),
                status: acc.status === 'Validé' ? ('Validé' as const) : ('À jour' as const),
              }
            : acc
        ),
        currentAccountOperations: [...prev.currentAccountOperations, rectifyingOp],
        activities: addActivity(prev, {
          icon: 'sync',
          tone: 'info',
          title: `Écriture rectificative ${account?.company ?? ''} (${rectifyingOp.pieceNumber})`,
          meta: `Rectifie ${original.pieceNumber} · Par ${author}`,
        }),
      };
    });

    return rectifyingOp;
  };

  const addInsuranceCompany: AppContextValue['addInsuranceCompany'] = (payload) => {
    const cleanName = payload.name.trim();
    const cleanCode = payload.code.trim().toUpperCase();
    if (!cleanName) {
      return { ok: false, error: 'Le nom de la compagnie est obligatoire.' };
    }
    const normalized = cleanName.toLowerCase();
    const duplicate = state.insuranceCompanies.find(
      (c) => c.name.trim().toLowerCase() === normalized
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Une compagnie nommée « ${duplicate.name} » existe déjà.`,
      };
    }

    const derivedCode =
      cleanCode ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase() ||
      'COMP';

    const company: InsuranceCompanyItem = {
      id: `comp-${Date.now()}`,
      name: cleanName,
      code: derivedCode,
      phone: payload.phone?.trim() || undefined,
      email: payload.email?.trim() || undefined,
      address: payload.address?.trim() || undefined,
      notes: payload.notes?.trim() || undefined,
      active: true,
      createdAt: formatToday(),
    };

    setState((prev) => ({
      ...prev,
      insuranceCompanies: [...prev.insuranceCompanies, company],
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'info',
        title: `Nouvelle compagnie ajoutée : ${company.name} (${company.code})`,
        meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
      }),
    }));

    return { ok: true, company };
  };

  const updateInsuranceCompany: AppContextValue['updateInsuranceCompany'] = (id, patch) => {
    const existing = state.insuranceCompanies.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, error: 'Compagnie introuvable.' };
    }
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) {
      return { ok: false, error: 'Le nom de la compagnie ne peut pas être vide.' };
    }
    const duplicate = state.insuranceCompanies.find(
      (c) => c.id !== id && c.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Une autre compagnie porte déjà le nom « ${duplicate.name} ».`,
      };
    }

    const oldNameLower = existing.name.trim().toLowerCase();
    const renamed = nextName !== existing.name;

    setState((prev) => ({
      ...prev,
      insuranceCompanies: prev.insuranceCompanies.map((c) =>
        c.id === id
          ? {
              ...c,
              ...patch,
              name: nextName,
              code:
                patch.code !== undefined
                  ? patch.code.trim().toUpperCase() || c.code
                  : c.code,
            }
          : c
      ),
      insuranceTypes: prev.insuranceTypes.map((t) =>
        t.companyId === id ? { ...t, companyName: nextName } : t
      ),
      contracts: renamed
        ? prev.contracts.map((ct) =>
            ct.company.trim().toLowerCase() === oldNameLower
              ? { ...ct, company: nextName }
              : ct
          )
        : prev.contracts,
      claims: renamed
        ? prev.claims.map((cl) =>
            cl.company.trim().toLowerCase() === oldNameLower
              ? { ...cl, company: nextName }
              : cl
          )
        : prev.claims,
      currentAccounts: renamed
        ? prev.currentAccounts.map((acc) =>
            acc.company.trim().toLowerCase() === oldNameLower
              ? { ...acc, company: nextName }
              : acc
          )
        : prev.currentAccounts,
    }));

    return { ok: true };
  };

  const toggleInsuranceCompanyActive: AppContextValue['toggleInsuranceCompanyActive'] = (id) => {
    setState((prev) => ({
      ...prev,
      insuranceCompanies: prev.insuranceCompanies.map((c) =>
        c.id === id ? { ...c, active: !c.active } : c
      ),
    }));
  };

  const addInsuranceType: AppContextValue['addInsuranceType'] = (payload) => {
    const cleanName = payload.name.trim();
    if (!cleanName) {
      return { ok: false, error: "Le nom du type d'assurance est obligatoire." };
    }
    const normalized = cleanName.toLowerCase();
    const duplicate = state.insuranceTypes.find(
      (t) =>
        t.companyId === payload.companyId && t.name.trim().toLowerCase() === normalized
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Le type « ${duplicate.name} » existe déjà pour ce périmètre.`,
      };
    }
    const attachedCompany = payload.companyId
      ? state.insuranceCompanies.find((c) => c.id === payload.companyId)
      : undefined;

    const insuranceType: InsuranceTypeItem = {
      id: `type-${Date.now()}`,
      name: cleanName,
      companyId: payload.companyId,
      companyName: attachedCompany ? attachedCompany.name : null,
      referenceCommissionRatePercent:
        payload.referenceCommissionRatePercent !== undefined
          ? payload.referenceCommissionRatePercent
          : null,
      active: true,
      createdAt: formatToday(),
    };

    setState((prev) => ({
      ...prev,
      insuranceTypes: [...prev.insuranceTypes, insuranceType],
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'info',
        title: `Type d'assurance ajouté : ${insuranceType.name}${
          insuranceType.companyName ? ` (${insuranceType.companyName})` : ' (Général)'
        }`,
        meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
      }),
    }));

    return { ok: true, insuranceType };
  };

  const updateInsuranceType: AppContextValue['updateInsuranceType'] = (id, patch) => {
    const existing = state.insuranceTypes.find((t) => t.id === id);
    if (!existing) {
      return { ok: false, error: "Type d'assurance introuvable." };
    }
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) {
      return { ok: false, error: "Le nom du type d'assurance ne peut pas être vide." };
    }
    const nextCompanyId =
      patch.companyId !== undefined ? patch.companyId : existing.companyId;
    const duplicate = state.insuranceTypes.find(
      (t) =>
        t.id !== id &&
        t.companyId === nextCompanyId &&
        t.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Un type « ${duplicate.name} » existe déjà pour ce périmètre.`,
      };
    }
    const attachedCompany = nextCompanyId
      ? state.insuranceCompanies.find((c) => c.id === nextCompanyId)
      : undefined;

    const oldTypeLower = existing.name.trim().toLowerCase();
    const typeRenamed = nextName !== existing.name;

    setState((prev) => ({
      ...prev,
      insuranceTypes: prev.insuranceTypes.map((t) =>
        t.id === id
          ? {
              ...t,
              ...patch,
              name: nextName,
              companyId: nextCompanyId,
              companyName: attachedCompany ? attachedCompany.name : null,
            }
          : t
      ),
      contracts: typeRenamed
        ? prev.contracts.map((ct) => {
            if (ct.type.trim().toLowerCase() !== oldTypeLower) return ct;
            if (
              existing.companyId !== null &&
              attachedCompany &&
              ct.company.trim().toLowerCase() !== attachedCompany.name.trim().toLowerCase()
            ) {
              return ct;
            }
            return { ...ct, type: nextName };
          })
        : prev.contracts,
    }));

    return { ok: true };
  };

  const toggleInsuranceTypeActive: AppContextValue['toggleInsuranceTypeActive'] = (id) => {
    setState((prev) => ({
      ...prev,
      insuranceTypes: prev.insuranceTypes.map((t) =>
        t.id === id ? { ...t, active: !t.active } : t
      ),
    }));
  };

  const openCurrentAccountForCompany: AppContextValue['openCurrentAccountForCompany'] = (
    payload
  ) => {
    const cleanCompany = payload.companyName.trim();
    if (!cleanCompany) {
      return { ok: false, error: 'Veuillez sélectionner une compagnie.' };
    }
    const periodLabel = payload.periodLabel?.trim() || 'Exercice 2026';
    const targetNorm = normalizeAccountCompanyKey(cleanCompany);
    const existing = state.currentAccounts.find(
      (acc) => normalizeAccountCompanyKey(acc.company) === targetNorm
    );
    if (existing) {
      return {
        ok: false,
        error: `Un compte courant existe déjà pour ${existing.company} (${existing.accountNumber}).`,
      };
    }

    const compCode =
      state.insuranceCompanies
        .find((c) => c.name.trim().toLowerCase() === cleanCompany.toLowerCase())
        ?.code ||
      cleanCompany
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase() ||
      'COMP';

    const year = payload.year?.trim() || '2026';
    const created: CurrentAccount = {
      id: `cc-${Date.now()}`,
      company: cleanCompany,
      accountNumber: `CC-${compCode}-${year}`,
      periodLabel,
      periodStart: payload.periodStart?.trim() || '01/12/2026',
      periodEnd: payload.periodEnd?.trim() || '31/12/2026',
      quarter: payload.quarter?.trim() || 'T4 2026',
      year,
      closingDate: `31/12/${year}`,
      status: 'À jour',
      lastUpdated: formatToday(),
      statementReceivedDate: '—',
      companyRepresentative: payload.companyRepresentative?.trim() || 'Interlocuteur compagnie',
    };

    setState((prev) => ({
      ...prev,
      currentAccounts: [created, ...prev.currentAccounts],
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'info',
        title: `Compte courant ouvert : ${created.company} (${created.accountNumber})`,
        meta: `Période ${created.periodLabel} · Aucune écriture créée automatiquement`,
      }),
    }));

    return { ok: true, account: created };
  };

  const commitExcelImportBatch: AppContextValue['commitExcelImportBatch'] = ({
    entity,
    fileName,
    items,
    skippedCount,
  }) => {
    const today = formatToday();
    const now = Date.now();
    const batchId = `imp-${now}`;
    const author = `${state.profile.firstName} ${state.profile.lastName}`;

    const snapshot = {
      clients: state.clients,
      contracts: state.contracts,
      claims: state.claims,
      currentAccounts: state.currentAccounts,
      activities: state.activities,
    };

    let createdCount = 0;
    let updatedCount = 0;
    let autoCreatedClientsCount = 0;
    let accountsCreatedCount = 0;
    let incompleteContractsCount = 0;

    if (entity === 'clients') {
      const clientItems = items as NormalizedClientImport[];
      const newClients: Client[] = [];
      const updatesById = new Map<string, NormalizedClientImport>();

      clientItems.forEach((item, idx) => {
        if (item.mode === 'update' && item.targetClientId) {
          updatesById.set(item.targetClientId, item);
          updatedCount += 1;
        } else {
          createdCount += 1;
          newClients.push({
            ...item.client,
            id: `cli-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            history: [
              {
                id: `ch-${now}-${idx}`,
                title: `Importé depuis Excel (${fileName})`,
                author,
                date: today,
              },
            ],
          });
        }
      });

      const updatedExisting = state.clients.map((c) => {
        const patch = updatesById.get(c.id);
        if (!patch) return c;
        return {
          ...c,
          name: patch.client.name || c.name,
          phone: patch.client.phone || c.phone,
          type: patch.client.type,
          email: patch.client.email || c.email,
          address: patch.client.address || c.address,
          notes: patch.client.notes || c.notes,
          history: [
            {
              id: `ch-${now}-${c.id}`,
              title: `Fiche mise à jour par import Excel (${fileName})`,
              author,
              date: today,
            },
            ...(c.history ?? []),
          ],
        };
      });

      const nextClients = [...newClients, ...updatedExisting];
      const summaryLabel = `${createdCount} client(s) créé(s), ${updatedCount} mis à jour (${fileName})`;

      setLastImportRollback({ batchId, summaryLabel, snapshot });
      setState((prev) => ({
        ...prev,
        clients: nextClients,
        activities: addActivity(prev, {
          icon: 'person_add',
          tone: 'primary',
          title: `Import Excel Clients : ${createdCount} créé(s), ${updatedCount} mis à jour`,
          meta: `Fichier ${fileName} · Par ${author}`,
        }),
      }));

      return {
        batchId,
        entity,
        fileName,
        createdCount,
        updatedCount,
        autoCreatedClientsCount: 0,
        accountsCreatedCount: 0,
        skippedCount,
        incompleteContractsCount: 0,
        timestamp: today,
      };
    }

    if (entity === 'contracts') {
      const contractItems = items as NormalizedContractImport[];
      const autoClientMap = new Map<string, Client>();
      const newContracts: Contract[] = [];
      const contractUpdatesById = new Map<string, Contract>();

      contractItems.forEach((item, idx) => {
        let resolvedClientId = item.contract.clientId;
        if (resolvedClientId.startsWith('pending:')) {
          const normKey = resolvedClientId.slice('pending:'.length);
          let createdCli = autoClientMap.get(normKey);
          if (!createdCli && item.autoCreateClient) {
            createdCli = {
              ...item.autoCreateClient,
              id: `cli-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              history: [
                {
                  id: `ch-${now}-cli-${idx}`,
                  title: `Créé automatiquement lors de l’import contrats (${fileName})`,
                  author,
                  date: today,
                },
              ],
            };
            autoClientMap.set(normKey, createdCli);
            autoCreatedClientsCount += 1;
          }
          if (createdCli) {
            resolvedClientId = createdCli.id;
          }
        }

        const company = canonicalizeCompanyName(item.contract.company);
        const daysRemaining = computeDaysRemaining(item.contract.endDate, today);
        const status = resolveContractStatus(item.contract.endDate, 'Actif', 'À relancer', today);

        if (!item.contract.financialVerified) {
          incompleteContractsCount += 1;
        }

        if (item.mode === 'update' && item.targetContractId) {
          const existing = state.contracts.find((ct) => ct.id === item.targetContractId);
          if (existing) {
            contractUpdatesById.set(existing.id, {
              ...existing,
              ...item.contract,
              clientId: resolvedClientId.startsWith('pending:')
                ? existing.clientId
                : resolvedClientId,
              company,
              daysRemaining,
              status: resolveContractStatus(
                item.contract.endDate,
                existing.status,
                existing.renewalStatus,
                today
              ),
            });
            updatedCount += 1;
          }
        } else {
          createdCount += 1;
          newContracts.push({
            ...item.contract,
            id: `ctr-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            clientId: resolvedClientId,
            company,
            daysRemaining,
            status,
            renewalStatus: 'À relancer',
          });
        }
      });

      const autoClientsList = Array.from(autoClientMap.values());
      const nextClients = [...autoClientsList, ...state.clients];
      const nextContracts = [
        ...newContracts,
        ...state.contracts.map((ct) => contractUpdatesById.get(ct.id) ?? ct),
      ];
      const nextCurrentAccounts = ensureCurrentAccountsForContracts(
        state.currentAccounts,
        nextContracts,
        state.insuranceCompanies,
        today
      );
      accountsCreatedCount = Math.max(
        0,
        nextCurrentAccounts.length - state.currentAccounts.length
      );

      const summaryLabel = `${createdCount} contrat(s) créé(s), ${updatedCount} mis à jour (${fileName})`;
      setLastImportRollback({ batchId, summaryLabel, snapshot });
      setState((prev) => ({
        ...prev,
        clients: nextClients,
        contracts: nextContracts,
        currentAccounts: nextCurrentAccounts,
        activities: addActivity(prev, {
          icon: 'description',
          tone: 'success',
          title: `Import Excel Contrats : ${createdCount} créé(s), ${updatedCount} mis à jour`,
          meta: `Fichier ${fileName}${
            autoCreatedClientsCount > 0 ? ` · ${autoCreatedClientsCount} client(s) créé(s)` : ''
          }`,
        }),
      }));

      return {
        batchId,
        entity,
        fileName,
        createdCount,
        updatedCount,
        autoCreatedClientsCount,
        accountsCreatedCount,
        skippedCount,
        incompleteContractsCount,
        timestamp: today,
      };
    }

    // CLAIMS
    const claimItems = items as NormalizedClaimImport[];
    const autoClientMap = new Map<string, Client>();
    const newClaims: Claim[] = [];
    const claimUpdatesById = new Map<string, Claim>();

    claimItems.forEach((item, idx) => {
      let resolvedClientId = item.claim.clientId;
      if (resolvedClientId.startsWith('pending:')) {
        const normKey = resolvedClientId.slice('pending:'.length);
        let createdCli = autoClientMap.get(normKey);
        if (!createdCli && item.autoCreateClient) {
          createdCli = {
            ...item.autoCreateClient,
            id: `cli-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            history: [
              {
                id: `ch-${now}-clmcli-${idx}`,
                title: `Créé automatiquement lors de l’import sinistres (${fileName})`,
                author,
                date: today,
              },
            ],
          };
          autoClientMap.set(normKey, createdCli);
          autoCreatedClientsCount += 1;
        }
        if (createdCli) {
          resolvedClientId = createdCli.id;
        }
      }

      const company = canonicalizeCompanyName(item.claim.company);

      if (item.mode === 'update' && item.targetClaimId) {
        const existing = state.claims.find((cl) => cl.id === item.targetClaimId);
        if (existing) {
          claimUpdatesById.set(existing.id, {
            ...existing,
            clientId: resolvedClientId.startsWith('pending:')
              ? existing.clientId
              : resolvedClientId,
            contractRef: item.claim.contractRef || existing.contractRef,
            company: company || existing.company,
            type: item.claim.type,
            incidentDate: item.claim.incidentDate,
            declaredDate: item.claim.declaredDate,
            location: item.claim.location,
            description: item.claim.description,
            observations: item.claim.observations || existing.observations,
            status: item.claim.status,
            lastUpdated: today,
            history: [
              {
                id: `his-${now}-${idx}`,
                date: today,
                author,
                title: `Mise à jour par import Excel (${fileName})`,
                detail: `Statut importé : ${item.claim.status}`,
              },
              ...existing.history,
            ],
          });
          updatedCount += 1;
        }
      } else {
        createdCount += 1;
        newClaims.push({
          id: `clm-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          reference: item.claim.reference,
          clientId: resolvedClientId,
          contractRef: item.claim.contractRef,
          company,
          type: item.claim.type,
          incidentDate: item.claim.incidentDate,
          declaredDate: item.claim.declaredDate,
          location: item.claim.location,
          description: item.claim.description,
          observations: item.claim.observations,
          status: item.claim.status,
          lastUpdated: today,
          nextRelanceDate: item.claim.nextRelanceDate,
          lastExchange: item.claim.initialComment,
          history: [
            {
              id: `his-${now}-${idx}`,
              date: today,
              author,
              title: `Dossier importé (${item.claim.status})`,
              detail: `Import Excel : ${fileName}`,
            },
          ],
        });
      }
    });

    const nextClients = [...Array.from(autoClientMap.values()), ...state.clients];
    const nextClaims = [
      ...newClaims,
      ...state.claims.map((cl) => claimUpdatesById.get(cl.id) ?? cl),
    ];

    const summaryLabel = `${createdCount} sinistre(s) créé(s), ${updatedCount} mis à jour (${fileName})`;
    setLastImportRollback({ batchId, summaryLabel, snapshot });
    setState((prev) => ({
      ...prev,
      clients: nextClients,
      claims: nextClaims,
      activities: addActivity(prev, {
        icon: 'report_problem',
        tone: 'warning',
        title: `Import Excel Sinistres : ${createdCount} créé(s), ${updatedCount} mis à jour`,
        meta: `Fichier ${fileName} · Par ${author}`,
      }),
    }));

    return {
      batchId,
      entity,
      fileName,
      createdCount,
      updatedCount,
      autoCreatedClientsCount,
      accountsCreatedCount: 0,
      skippedCount,
      incompleteContractsCount: 0,
      timestamp: today,
    };
  };

  const rollbackLastImportBatch: AppContextValue['rollbackLastImportBatch'] = () => {
    if (!lastImportRollback) return false;
    const { snapshot, summaryLabel } = lastImportRollback;
    setState((prev) => ({
      ...prev,
      clients: snapshot.clients,
      contracts: snapshot.contracts,
      claims: snapshot.claims,
      currentAccounts: snapshot.currentAccounts,
      activities: addActivity(
        { ...prev, activities: snapshot.activities },
        {
          icon: 'sync',
          tone: 'info',
          title: `Lot d’import annulé : ${summaryLabel}`,
          meta: `Restauration de l’état antérieur · Par ${prev.profile.firstName} ${prev.profile.lastName}`,
        }
      ),
    }));
    setLastImportRollback(null);
    return true;
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        page,
        navParams,
        navigate,
        login,
        logout,
        toastMessage,
        showToast,
        dismissToast,
        addClient,
        updateClient,
        addContract,
        updateContract,
        markContractRelanced,
        addClaim,
        updateClaim,
        addDocument,
        updateDocument,
        deleteDocument,
        updateProfile,
        updateCabinet,
        updateGeneralPrefs,
        updateNotificationPrefs,
        addCollaborator,
        cycleCollaboratorRole,
        toggleCollaboratorActive,
        markAllNotificationsRead,
        getClientName,
        getClientById,
        addAccountOperation,
        updateAccountOperation,
        deleteAccountOperation,
        rectifyAccountOperation,
        addInsuranceCompany,
        updateInsuranceCompany,
        toggleInsuranceCompanyActive,
        addInsuranceType,
        updateInsuranceType,
        toggleInsuranceTypeActive,
        openCurrentAccountForCompany,
        lastImportBatchInfo: lastImportRollback
          ? { batchId: lastImportRollback.batchId, summaryLabel: lastImportRollback.summaryLabel }
          : null,
        commitExcelImportBatch,
        rollbackLastImportBatch,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
