import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AccountReserve,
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
  InsurerStatementLine,
  NotificationItem,
  NotificationPrefs,
  OperationSourceMode,
  PageId,
  QuarterlyValidation,
  ReconciliationDiscrepancy,
  RenewalStatus,
  SettledContractAllocation,
  UserProfile,
} from '../types';
import { calculateContractCommission } from '../utils/contractFinancials';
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
  SEED_ACCOUNT_RESERVES,
  SEED_CURRENT_ACCOUNTS,
  SEED_CURRENT_ACCOUNT_OPERATIONS,
  SEED_INSURER_STATEMENT_LINES,
  SEED_QUARTERLY_VALIDATIONS,
  SEED_RECONCILIATION_DISCREPANCIES,
} from '../data/comptesCourantsSeed';
import {
  Bordereau,
  BordereauCategory,
  BordereauLine,
  CanonicalCompanyKey,
  ContractDateReferenceRule,
  generateNextBordereauReference,
  getCanonicalCompanyInfo,
  isDateInPeriod,
  previewBordereauGeneration,
} from '../utils/bordereaux';

const STORAGE_KEY = 'assurflow_state_v1';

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
  bordereauId?: string;
  bordereauTab?: 'liste' | 'a-verifier' | 'ventilation';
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
  insurerStatementLines: InsurerStatementLine[];
  reconciliationDiscrepancies: ReconciliationDiscrepancy[];
  accountReserves: AccountReserve[];
  quarterlyValidations: QuarterlyValidation[];
  bordereaux: Bordereau[];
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
  updateDiscrepancy: (
    id: string,
    patch: Partial<Pick<ReconciliationDiscrepancy, 'comment' | 'resolved' | 'category'>>
  ) => void;
  addDiscrepancy: (
    data: Omit<ReconciliationDiscrepancy, 'id'>
  ) => ReconciliationDiscrepancy;
  updateStatementLine: (
    id: string,
    patch: Partial<Pick<InsurerStatementLine, 'debitFcfa' | 'creditFcfa' | 'pointed'>>
  ) => void;
  saveAccountReserve: (
    payload: Omit<AccountReserve, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => AccountReserve;
  saveQuarterlyValidation: (payload: QuarterlyValidation) => void;
  updateAccountClosingDate: (accountId: string, closingDate: string) => void;
  generateProvisionalBordereau: (payload: {
    companyKey: CanonicalCompanyKey;
    category: BordereauCategory;
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    dateReferenceRule: ContractDateReferenceRule;
    observations?: string;
  }) => { bordereau: Bordereau; reusedExisting: boolean };
  refreshProvisionalBordereau: (bordereauId: string) => Bordereau | null;
  validateBordereau: (bordereauId: string) => Bordereau | null;
  cancelProvisionalBordereau: (bordereauId: string, reason: string) => Bordereau | null;
  createComplementaryBordereau: (
    parentBordereauId: string,
    dateReferenceRule?: ContractDateReferenceRule
  ) => Bordereau | null;
  createRectifyingBordereau: (
    targetBordereauId: string,
    rectificationReason: string,
    dateReferenceRule?: ContractDateReferenceRule
  ) => Bordereau | null;
  updateBordereauObservations: (bordereauId: string, observations: string) => void;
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
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getDefaultPersistedState(): PersistedState {
  return {
    isAuthenticated: false,
    clients: SEED_CLIENTS,
    contracts: SEED_CONTRACTS,
    claims: SEED_CLAIMS,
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
      SEED_CONTRACTS,
      SEED_INSURANCE_COMPANIES
    ),
    currentAccountOperations: SEED_CURRENT_ACCOUNT_OPERATIONS.map((op) => ({
      ...op,
      sourceMode: op.sourceMode ?? 'legacy-seed',
    })),
    insurerStatementLines: SEED_INSURER_STATEMENT_LINES,
    reconciliationDiscrepancies: SEED_RECONCILIATION_DISCREPANCIES,
    accountReserves: SEED_ACCOUNT_RESERVES,
    quarterlyValidations: SEED_QUARTERLY_VALIDATIONS,
    bordereaux: [],
    insuranceCompanies: SEED_INSURANCE_COMPANIES,
    insuranceTypes: SEED_INSURANCE_TYPES,
  };
}

function normalizeVerifiedContractCommission(contract: Contract): Contract {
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
    if (recalculated !== null && recalculated !== contract.commissionAmountFcfa) {
      return { ...contract, commissionAmountFcfa: recalculated };
    }
  }
  return contract;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = getDefaultPersistedState();
    const rawContracts = parsed.contracts?.length ? parsed.contracts : defaults.contracts;
    const normalizedContracts = rawContracts.map(normalizeVerifiedContractCommission);
    const resolvedCompanies =
      Array.isArray(parsed.insuranceCompanies) && parsed.insuranceCompanies.length
        ? parsed.insuranceCompanies
        : defaults.insuranceCompanies;
    const baseAccounts =
      Array.isArray(parsed.currentAccounts) && parsed.currentAccounts.length
        ? parsed.currentAccounts
        : defaults.currentAccounts;
    return {
      isAuthenticated: parsed.isAuthenticated ?? defaults.isAuthenticated,
      clients: parsed.clients?.length ? parsed.clients : defaults.clients,
      contracts: normalizedContracts,
      claims: parsed.claims?.length ? parsed.claims : defaults.claims,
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
      currentAccountOperations:
        Array.isArray(parsed.currentAccountOperations) && parsed.currentAccountOperations.length
          ? parsed.currentAccountOperations
          : defaults.currentAccountOperations,
      insurerStatementLines:
        Array.isArray(parsed.insurerStatementLines) && parsed.insurerStatementLines.length
          ? parsed.insurerStatementLines
          : defaults.insurerStatementLines,
      reconciliationDiscrepancies: Array.isArray(parsed.reconciliationDiscrepancies)
        ? parsed.reconciliationDiscrepancies
        : defaults.reconciliationDiscrepancies,
      accountReserves: Array.isArray(parsed.accountReserves)
        ? parsed.accountReserves
        : defaults.accountReserves,
      quarterlyValidations:
        Array.isArray(parsed.quarterlyValidations) && parsed.quarterlyValidations.length
          ? parsed.quarterlyValidations
          : defaults.quarterlyValidations,
      bordereaux: Array.isArray(parsed.bordereaux)
        ? parsed.bordereaux
        : defaults.bordereaux,
      insuranceCompanies: resolvedCompanies,
      insuranceTypes:
        Array.isArray(parsed.insuranceTypes) && parsed.insuranceTypes.length
          ? parsed.insuranceTypes
          : defaults.insuranceTypes,
    };
  } catch {
    return getDefaultPersistedState();
  }
}

export function formatToday(): string {
  return '02/12/2026';
}

export function formatFcfa(amount: number): string {
  return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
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
    const newContract: Contract = {
      ...data,
      id: `ctr-${Date.now()}`,
      daysRemaining: 365,
      status: 'Actif',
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
              addedAt: formatToday(),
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
                  date: formatToday(),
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
          formatToday()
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
    setState((prev) => {
      const nextContracts = prev.contracts.map((ct) =>
        ct.id === id ? { ...ct, ...data } : ct
      );
      return {
        ...prev,
        contracts: nextContracts,
        currentAccounts: ensureCurrentAccountsForContracts(
          prev.currentAccounts,
          nextContracts,
          prev.insuranceCompanies,
          formatToday()
        ),
      };
    });
  };

  const markContractRelanced: AppContextValue['markContractRelanced'] = (
    id,
    status = 'Relancé'
  ) => {
    setState((prev) => {
      const target = prev.contracts.find((ct) => ct.id === id);
      const client = target ? prev.clients.find((c) => c.id === target.clientId) : undefined;
      return {
        ...prev,
        contracts: prev.contracts.map((ct) =>
          ct.id === id ? { ...ct, renewalStatus: status } : ct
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

  const updateDiscrepancy: AppContextValue['updateDiscrepancy'] = (id, patch) => {
    setState((prev) => {
      const target = prev.reconciliationDiscrepancies.find((d) => d.id === id);
      const nextDiscrepancies = prev.reconciliationDiscrepancies.map((d) =>
        d.id === id ? { ...d, ...patch } : d
      );
      if (!target) {
        return { ...prev, reconciliationDiscrepancies: nextDiscrepancies };
      }

      const unresolvedCount = nextDiscrepancies.filter(
        (d) => d.accountId === target.accountId && !d.resolved
      ).length;
      const openReservesCount = prev.accountReserves.filter(
        (r) => r.accountId === target.accountId && r.status !== 'Résolue'
      ).length;

      const nextAccounts = prev.currentAccounts.map((acc) => {
        if (acc.id !== target.accountId) return acc;
        if (unresolvedCount === 0 && openReservesCount === 0) {
          return {
            ...acc,
            lastUpdated: formatToday(),
            reconciliationStatus: 'Rapproché' as const,
            status: acc.status === 'Validé' ? ('Validé' as const) : ('À jour' as const),
          };
        }
        if (unresolvedCount > 0) {
          return {
            ...acc,
            lastUpdated: formatToday(),
            reconciliationStatus: 'Écart à examiner' as const,
            status: 'Écart constaté' as const,
          };
        }
        return { ...acc, lastUpdated: formatToday() };
      });

      return {
        ...prev,
        currentAccounts: nextAccounts,
        reconciliationDiscrepancies: nextDiscrepancies,
      };
    });
  };

  const addDiscrepancy: AppContextValue['addDiscrepancy'] = (data) => {
    const newDisc: ReconciliationDiscrepancy = {
      ...data,
      id: `disc-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      reconciliationDiscrepancies: [newDisc, ...prev.reconciliationDiscrepancies],
      currentAccounts: prev.currentAccounts.map((acc) =>
        acc.id === data.accountId
          ? {
              ...acc,
              lastUpdated: formatToday(),
              reconciliationStatus: 'Écart à examiner' as const,
              status: 'Écart constaté' as const,
            }
          : acc
      ),
    }));
    return newDisc;
  };

  const updateStatementLine: AppContextValue['updateStatementLine'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      insurerStatementLines: prev.insurerStatementLines.map((line) =>
        line.id === id ? { ...line, ...patch } : line
      ),
    }));
  };

  const saveAccountReserve: AppContextValue['saveAccountReserve'] = (payload) => {
    const today = formatToday();
    if (payload.id) {
      let updated: AccountReserve | null = null;
      setState((prev) => {
        const nextReserves = prev.accountReserves.map((res) => {
          if (res.id !== payload.id) return res;
          updated = {
            ...res,
            ...payload,
            id: res.id,
            createdAt: res.createdAt,
            updatedAt: today,
          };
          return updated;
        });
        return {
          ...prev,
          accountReserves: nextReserves,
          currentAccounts: prev.currentAccounts.map((acc) =>
            acc.id === payload.accountId ? { ...acc, lastUpdated: today } : acc
          ),
        };
      });
      return (
        updated ?? {
          ...payload,
          id: payload.id,
          createdAt: today,
          updatedAt: today,
        }
      );
    }

    const created: AccountReserve = {
      ...payload,
      id: `res-${Date.now()}`,
      createdAt: today,
      updatedAt: today,
    };
    setState((prev) => ({
      ...prev,
      accountReserves: [created, ...prev.accountReserves],
      currentAccounts: prev.currentAccounts.map((acc) =>
        acc.id === payload.accountId ? { ...acc, lastUpdated: today } : acc
      ),
    }));
    return created;
  };

  const saveQuarterlyValidation: AppContextValue['saveQuarterlyValidation'] = (payload) => {
    setState((prev) => {
      const exists = prev.quarterlyValidations.some((v) => v.id === payload.id);
      const nextValidations = exists
        ? prev.quarterlyValidations.map((v) => (v.id === payload.id ? payload : v))
        : [payload, ...prev.quarterlyValidations];

      const unresolvedDisc = prev.reconciliationDiscrepancies.some(
        (d) => d.accountId === payload.accountId && !d.resolved
      );

      const nextAccounts = prev.currentAccounts.map((acc) => {
        if (acc.id !== payload.accountId) return acc;
        let nextStatus = acc.status;
        if (payload.status === 'Validé contradictoirement') {
          nextStatus = 'Validé';
        } else if (payload.status === 'Validé avec réserves') {
          nextStatus = 'À jour';
        } else if (
          payload.status === 'Transmis à la compagnie' ||
          payload.status === 'En attente de validation'
        ) {
          nextStatus = unresolvedDisc ? 'Écart constaté' : 'En attente de validation';
        }
        return {
          ...acc,
          lastUpdated: formatToday(),
          companyRepresentative: payload.companyRepresentative || acc.companyRepresentative,
          status: nextStatus,
        };
      });

      return {
        ...prev,
        quarterlyValidations: nextValidations,
        currentAccounts: nextAccounts,
        activities: addActivity(prev, {
          icon: 'description',
          tone: 'success',
          title: `Validation ${payload.quarter} · ${payload.company} (${payload.status})`,
          meta: `Par ${prev.profile.firstName} ${prev.profile.lastName} · Aujourd'hui`,
        }),
      };
    });
  };

  const updateAccountClosingDate: AppContextValue['updateAccountClosingDate'] = (
    accountId,
    closingDate
  ) => {
    setState((prev) => ({
      ...prev,
      currentAccounts: prev.currentAccounts.map((acc) =>
        acc.id === accountId ? { ...acc, closingDate } : acc
      ),
    }));
  };

  const computeDistinctPeriodLabels = (
    lines: BordereauLine[],
    periodLabel: string,
    periodStart: string,
    periodEnd: string,
    hasAttachedAccount: boolean
  ): { contractPeriodLabel?: string; accountingPeriodLabel?: string } => {
    const outsideMonths = new Set<string>();
    for (const line of lines) {
      if (line.contractDate && !isDateInPeriod(line.contractDate, periodStart, periodEnd)) {
        outsideMonths.add(line.contractDate.slice(3));
      }
      for (const item of line.contractBreakdown) {
        if (item.contractDate && !isDateInPeriod(item.contractDate, periodStart, periodEnd)) {
          outsideMonths.add(item.contractDate.slice(3));
        }
      }
    }
    if (outsideMonths.size > 0) {
      return {
        contractPeriodLabel: `${periodLabel} (inclut contrats ${Array.from(outsideMonths).join(', ')})`,
        accountingPeriodLabel: periodLabel,
      };
    }
    return {
      contractPeriodLabel: periodLabel,
      accountingPeriodLabel: hasAttachedAccount ? periodLabel : undefined,
    };
  };

  const generateProvisionalBordereau: AppContextValue['generateProvisionalBordereau'] = (
    payload
  ) => {
    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const today = formatToday();
    const preview = previewBordereauGeneration({
      companyKey: payload.companyKey,
      category: payload.category,
      periodLabel: payload.periodLabel,
      periodStart: payload.periodStart,
      periodEnd: payload.periodEnd,
      dateReferenceRule: payload.dateReferenceRule,
      nature: 'Principal',
      contracts: state.contracts,
      clients: state.clients,
      claims: state.claims,
      currentAccounts: state.currentAccounts,
      currentAccountOperations: state.currentAccountOperations,
      existingBordereaux: state.bordereaux,
      accountReserves: state.accountReserves,
    });

    if (preview.existingProvisionalForScope) {
      const existing = preview.existingProvisionalForScope;
      const refreshed = previewBordereauGeneration({
        companyKey: payload.companyKey,
        category: payload.category,
        periodLabel: payload.periodLabel,
        periodStart: payload.periodStart,
        periodEnd: payload.periodEnd,
        dateReferenceRule: payload.dateReferenceRule,
        nature: existing.nature,
        excludeBordereauId: existing.id,
        contracts: state.contracts,
        clients: state.clients,
        claims: state.claims,
        currentAccounts: state.currentAccounts,
        currentAccountOperations: state.currentAccountOperations,
        existingBordereaux: state.bordereaux,
        accountReserves: state.accountReserves,
      });

      const periodLabels = computeDistinctPeriodLabels(
        refreshed.lines,
        payload.periodLabel,
        payload.periodStart,
        payload.periodEnd,
        refreshed.hasAttachedCurrentAccount
      );

      const updated: Bordereau = {
        ...existing,
        accountId: refreshed.accountId,
        hasAttachedCurrentAccount: refreshed.hasAttachedCurrentAccount,
        dateReferenceRule:
          payload.category === 'Règlements' ? 'operationDate' : payload.dateReferenceRule,
        contractPeriodLabel: periodLabels.contractPeriodLabel,
        accountingPeriodLabel: periodLabels.accountingPeriodLabel,
        lines: refreshed.lines,
        totals: refreshed.totals,
        anomalies: refreshed.anomalies,
        ventilationGaps: refreshed.ventilationGaps,
        reservesSummary: refreshed.reservesSummary,
        alreadyAssignedItems: refreshed.alreadyAssignedItems,
        updatedAt: today,
        observations: payload.observations?.trim() || existing.observations,
      };

      setState((prev) => ({
        ...prev,
        bordereaux: prev.bordereaux.map((b) => (b.id === existing.id ? updated : b)),
      }));

      return { bordereau: updated, reusedExisting: true };
    }

    const reference = generateNextBordereauReference(
      state.bordereaux,
      payload.category,
      payload.companyKey,
      payload.periodStart,
      'Principal'
    );
    const companyInfo = getCanonicalCompanyInfo(payload.companyKey);
    const periodLabels = computeDistinctPeriodLabels(
      preview.lines,
      payload.periodLabel,
      payload.periodStart,
      payload.periodEnd,
      preview.hasAttachedCurrentAccount
    );

    const created: Bordereau = {
      id: `brd-${Date.now()}`,
      reference,
      category: payload.category,
      nature: 'Principal',
      status: 'Provisoire',
      companyKey: payload.companyKey,
      companyLabel: companyInfo.displayName,
      accountId: preview.accountId,
      hasAttachedCurrentAccount: preview.hasAttachedCurrentAccount,
      periodLabel: payload.periodLabel,
      periodStart: payload.periodStart,
      periodEnd: payload.periodEnd,
      contractPeriodLabel: periodLabels.contractPeriodLabel,
      accountingPeriodLabel: periodLabels.accountingPeriodLabel,
      dateReferenceRule:
        payload.category === 'Règlements' ? 'operationDate' : payload.dateReferenceRule,
      lines: preview.lines,
      totals: preview.totals,
      anomalies: preview.anomalies,
      ventilationGaps: preview.ventilationGaps,
      reservesSummary: preview.reservesSummary,
      alreadyAssignedItems: preview.alreadyAssignedItems,
      createdAt: today,
      createdBy: author,
      updatedAt: today,
      observations: payload.observations?.trim() || '',
    };

    setState((prev) => ({
      ...prev,
      bordereaux: [created, ...prev.bordereaux],
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'info',
        title: `Bordereau provisoire généré : ${created.reference}`,
        meta: `${created.companyLabel} · ${created.category} · Par ${author}`,
      }),
    }));

    return { bordereau: created, reusedExisting: false };
  };

  const refreshProvisionalBordereau: AppContextValue['refreshProvisionalBordereau'] = (
    bordereauId
  ) => {
    const target = state.bordereaux.find((b) => b.id === bordereauId);
    if (!target || target.status !== 'Provisoire') return null;

    const rule: ContractDateReferenceRule =
      target.dateReferenceRule === 'startDate' ? 'startDate' : 'subscriptionDate';

    const refreshed = previewBordereauGeneration({
      companyKey: target.companyKey,
      category: target.category,
      periodLabel: target.periodLabel,
      periodStart: target.periodStart,
      periodEnd: target.periodEnd,
      dateReferenceRule: rule,
      nature: target.nature,
      parentBordereauId: target.parentBordereauId,
      rectifiesBordereauId: target.rectifiesBordereauId,
      excludeBordereauId: target.id,
      contracts: state.contracts,
      clients: state.clients,
      claims: state.claims,
      currentAccounts: state.currentAccounts,
      currentAccountOperations: state.currentAccountOperations,
      existingBordereaux: state.bordereaux,
      accountReserves: state.accountReserves,
    });

    const periodLabels = computeDistinctPeriodLabels(
      refreshed.lines,
      target.periodLabel,
      target.periodStart,
      target.periodEnd,
      refreshed.hasAttachedCurrentAccount
    );

    const updated: Bordereau = {
      ...target,
      accountId: refreshed.accountId,
      hasAttachedCurrentAccount: refreshed.hasAttachedCurrentAccount,
      contractPeriodLabel: periodLabels.contractPeriodLabel,
      accountingPeriodLabel: periodLabels.accountingPeriodLabel,
      lines: refreshed.lines,
      totals: refreshed.totals,
      anomalies: refreshed.anomalies,
      ventilationGaps: refreshed.ventilationGaps,
      reservesSummary: refreshed.reservesSummary,
      alreadyAssignedItems: refreshed.alreadyAssignedItems,
      updatedAt: formatToday(),
    };

    setState((prev) => ({
      ...prev,
      bordereaux: prev.bordereaux.map((b) => (b.id === target.id ? updated : b)),
    }));

    return updated;
  };

  const validateBordereau: AppContextValue['validateBordereau'] = (bordereauId) => {
    const target = state.bordereaux.find((b) => b.id === bordereauId);
    if (!target || target.status !== 'Provisoire') return null;

    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const today = formatToday();
    const snapshot = JSON.parse(
      JSON.stringify({
        lines: target.lines,
        totals: target.totals,
        anomalies: target.anomalies,
        ventilationGaps: target.ventilationGaps,
        reservesSummary: target.reservesSummary,
        capturedAt: today,
        capturedBy: author,
      })
    );

    const validated: Bordereau = {
      ...target,
      status: 'Validé',
      validatedSnapshot: snapshot,
      validatedAt: today,
      validatedBy: author,
      updatedAt: today,
    };

    // Ne jamais créer d'opération comptable dans currentAccountOperations lors de la validation
    setState((prev) => ({
      ...prev,
      bordereaux: prev.bordereaux.map((b) => (b.id === target.id ? validated : b)),
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'success',
        title: `Bordereau validé : ${validated.reference}`,
        meta: `${validated.companyLabel} · ${validated.category} · Par ${author}`,
      }),
    }));

    return validated;
  };

  const cancelProvisionalBordereau: AppContextValue['cancelProvisionalBordereau'] = (
    bordereauId,
    reason
  ) => {
    const target = state.bordereaux.find((b) => b.id === bordereauId);
    if (!target || target.status !== 'Provisoire') return null;

    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const today = formatToday();
    const cancelled: Bordereau = {
      ...target,
      status: 'Annulé',
      cancelledAt: today,
      cancelledBy: author,
      cancellationReason: reason.trim() || 'Annulation manuelle du bordereau provisoire',
      updatedAt: today,
    };

    setState((prev) => ({
      ...prev,
      bordereaux: prev.bordereaux.map((b) => (b.id === target.id ? cancelled : b)),
      activities: addActivity(prev, {
        icon: 'sync',
        tone: 'warning',
        title: `Bordereau provisoire annulé : ${cancelled.reference}`,
        meta: `Sources libérées · Par ${author}`,
      }),
    }));

    return cancelled;
  };

  const createComplementaryBordereau: AppContextValue['createComplementaryBordereau'] = (
    parentBordereauId,
    dateReferenceRule
  ) => {
    const parent = state.bordereaux.find((b) => b.id === parentBordereauId);
    if (!parent || parent.status !== 'Validé') return null;

    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const today = formatToday();
    const rule: ContractDateReferenceRule =
      dateReferenceRule ??
      (parent.dateReferenceRule === 'startDate' ? 'startDate' : 'subscriptionDate');

    const preview = previewBordereauGeneration({
      companyKey: parent.companyKey,
      category: parent.category,
      periodLabel: parent.periodLabel,
      periodStart: parent.periodStart,
      periodEnd: parent.periodEnd,
      dateReferenceRule: rule,
      nature: 'Complémentaire',
      parentBordereauId: parent.id,
      contracts: state.contracts,
      clients: state.clients,
      claims: state.claims,
      currentAccounts: state.currentAccounts,
      currentAccountOperations: state.currentAccountOperations,
      existingBordereaux: state.bordereaux,
      accountReserves: state.accountReserves,
    });

    const reference = generateNextBordereauReference(
      state.bordereaux,
      parent.category,
      parent.companyKey,
      parent.periodStart,
      'Complémentaire',
      parent.reference
    );

    const periodLabels = computeDistinctPeriodLabels(
      preview.lines,
      parent.periodLabel,
      parent.periodStart,
      parent.periodEnd,
      preview.hasAttachedCurrentAccount
    );

    const created: Bordereau = {
      id: `brd-comp-${Date.now()}`,
      reference,
      category: parent.category,
      nature: 'Complémentaire',
      status: 'Provisoire',
      companyKey: parent.companyKey,
      companyLabel: parent.companyLabel,
      accountId: preview.accountId,
      hasAttachedCurrentAccount: preview.hasAttachedCurrentAccount,
      periodLabel: parent.periodLabel,
      periodStart: parent.periodStart,
      periodEnd: parent.periodEnd,
      contractPeriodLabel: periodLabels.contractPeriodLabel,
      accountingPeriodLabel: periodLabels.accountingPeriodLabel,
      dateReferenceRule:
        parent.category === 'Règlements' ? 'operationDate' : rule,
      parentBordereauId: parent.id,
      parentBordereauRef: parent.reference,
      lines: preview.lines,
      totals: preview.totals,
      anomalies: preview.anomalies,
      ventilationGaps: preview.ventilationGaps,
      reservesSummary: preview.reservesSummary,
      alreadyAssignedItems: preview.alreadyAssignedItems,
      createdAt: today,
      createdBy: author,
      updatedAt: today,
      observations: `Bordereau complémentaire rattaché à ${parent.reference}`,
    };

    setState((prev) => ({
      ...prev,
      bordereaux: [created, ...prev.bordereaux],
      activities: addActivity(prev, {
        icon: 'description',
        tone: 'info',
        title: `Bordereau complémentaire créé : ${created.reference}`,
        meta: `Complète ${parent.reference} · Par ${author}`,
      }),
    }));

    return created;
  };

  const createRectifyingBordereau: AppContextValue['createRectifyingBordereau'] = (
    targetBordereauId,
    rectificationReason,
    dateReferenceRule
  ) => {
    const target = state.bordereaux.find((b) => b.id === targetBordereauId);
    if (!target || target.status !== 'Validé') return null;

    const author = `${state.profile.firstName} ${state.profile.lastName}`;
    const today = formatToday();
    const rule: ContractDateReferenceRule =
      dateReferenceRule ??
      (target.dateReferenceRule === 'startDate' ? 'startDate' : 'subscriptionDate');

    const preview = previewBordereauGeneration({
      companyKey: target.companyKey,
      category: target.category,
      periodLabel: target.periodLabel,
      periodStart: target.periodStart,
      periodEnd: target.periodEnd,
      dateReferenceRule: rule,
      nature: 'Rectificatif',
      rectifiesBordereauId: target.id,
      contracts: state.contracts,
      clients: state.clients,
      claims: state.claims,
      currentAccounts: state.currentAccounts,
      currentAccountOperations: state.currentAccountOperations,
      existingBordereaux: state.bordereaux,
      accountReserves: state.accountReserves,
    });

    const reference = generateNextBordereauReference(
      state.bordereaux,
      target.category,
      target.companyKey,
      target.periodStart,
      'Rectificatif',
      target.reference
    );

    const periodLabels = computeDistinctPeriodLabels(
      preview.lines,
      target.periodLabel,
      target.periodStart,
      target.periodEnd,
      preview.hasAttachedCurrentAccount
    );

    const created: Bordereau = {
      id: `brd-rect-${Date.now()}`,
      reference,
      category: target.category,
      nature: 'Rectificatif',
      status: 'Provisoire',
      companyKey: target.companyKey,
      companyLabel: target.companyLabel,
      accountId: preview.accountId,
      hasAttachedCurrentAccount: preview.hasAttachedCurrentAccount,
      periodLabel: target.periodLabel,
      periodStart: target.periodStart,
      periodEnd: target.periodEnd,
      contractPeriodLabel: periodLabels.contractPeriodLabel,
      accountingPeriodLabel: periodLabels.accountingPeriodLabel,
      dateReferenceRule:
        target.category === 'Règlements' ? 'operationDate' : rule,
      rectifiesBordereauId: target.id,
      rectifiesBordereauRef: target.reference,
      rectificationReason: rectificationReason.trim() || `Rectification de ${target.reference}`,
      lines: preview.lines,
      totals: preview.totals,
      anomalies: preview.anomalies,
      ventilationGaps: preview.ventilationGaps,
      reservesSummary: preview.reservesSummary,
      alreadyAssignedItems: preview.alreadyAssignedItems,
      createdAt: today,
      createdBy: author,
      updatedAt: today,
      observations: rectificationReason.trim() || `Rectificatif de ${target.reference}`,
    };

    setState((prev) => ({
      ...prev,
      bordereaux: [created, ...prev.bordereaux],
      activities: addActivity(prev, {
        icon: 'sync',
        tone: 'info',
        title: `Bordereau rectificatif créé : ${created.reference}`,
        meta: `Rectifie ${target.reference} · Par ${author}`,
      }),
    }));

    return created;
  };

  const updateBordereauObservations: AppContextValue['updateBordereauObservations'] = (
    bordereauId,
    observations
  ) => {
    setState((prev) => ({
      ...prev,
      bordereaux: prev.bordereaux.map((b) =>
        b.id === bordereauId && b.status === 'Provisoire'
          ? { ...b, observations, updatedAt: formatToday() }
          : b
      ),
    }));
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
      reconciliationStatus: 'Rapproché',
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
        updateDiscrepancy,
        addDiscrepancy,
        updateStatementLine,
        saveAccountReserve,
        saveQuarterlyValidation,
        updateAccountClosingDate,
        generateProvisionalBordereau,
        refreshProvisionalBordereau,
        validateBordereau,
        cancelProvisionalBordereau,
        createComplementaryBordereau,
        createRectifyingBordereau,
        updateBordereauObservations,
        addInsuranceCompany,
        updateInsuranceCompany,
        toggleInsuranceCompanyActive,
        addInsuranceType,
        updateInsuranceType,
        toggleInsuranceTypeActive,
        openCurrentAccountForCompany,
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
