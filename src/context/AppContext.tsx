import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ActivityItem,
  CabinetInfo,
  Claim,
  ClaimStatus,
  Client,
  Collaborator,
  Contract,
  DocumentItem,
  GeneralPrefs,
  NotificationItem,
  NotificationPrefs,
  PageId,
  RenewalStatus,
  UserProfile,
} from '../types';
import {
  SEED_ACTIVITIES,
  SEED_CABINET,
  SEED_CLAIMS,
  SEED_CLIENTS,
  SEED_COLLABORATORS,
  SEED_CONTRACTS,
  SEED_DOCUMENTS,
  SEED_GENERAL_PREFS,
  SEED_NOTIFICATIONS,
  SEED_NOTIFICATION_PREFS,
  SEED_PROFILE,
} from '../data/seedData';

const STORAGE_KEY = 'assurflow_state_v1';

interface NavigationParams {
  clientId?: string;
  claimId?: string;
  contractId?: string;
  preselectedClientId?: string;
  initialTab?: string;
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
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = getDefaultPersistedState();
    return {
      isAuthenticated: parsed.isAuthenticated ?? defaults.isAuthenticated,
      clients: parsed.clients?.length ? parsed.clients : defaults.clients,
      contracts: parsed.contracts?.length ? parsed.contracts : defaults.contracts,
      claims: parsed.claims?.length ? parsed.claims : defaults.claims,
      documents: parsed.documents?.length ? parsed.documents : defaults.documents,
      activities: parsed.activities?.length ? parsed.activities : defaults.activities,
      collaborators: parsed.collaborators?.length ? parsed.collaborators : defaults.collaborators,
      profile: parsed.profile ?? defaults.profile,
      cabinet: parsed.cabinet ?? defaults.cabinet,
      generalPrefs: parsed.generalPrefs ?? defaults.generalPrefs,
      notificationPrefs: parsed.notificationPrefs ?? defaults.notificationPrefs,
      notifications: parsed.notifications ?? defaults.notifications,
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [page, setPage] = useState<PageId>(() =>
    loadInitialState().isAuthenticated ? 'dashboard' : 'login'
  );
  const [navParams, setNavParams] = useState<NavigationParams>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const login = () => {
    setState((prev) => ({ ...prev, isAuthenticated: true }));
    setPage('dashboard');
    setNavParams({});
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    setPage('login');
    setNavParams({});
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

      return {
        ...prev,
        clients: nextClients,
        contracts: [newContract, ...prev.contracts],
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
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((ct) => (ct.id === id ? { ...ct, ...data } : ct)),
    }));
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
