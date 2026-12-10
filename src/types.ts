export type PageId =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'clients'
  | 'client-new'
  | 'client-detail'
  | 'contracts'
  | 'contract-new'
  | 'renewals'
  | 'claims'
  | 'claim-new'
  | 'claim-detail'
  | 'claim-update'
  | 'current-accounts'
  | 'current-account-detail'
  | 'current-account-reconciliation'
  | 'bordereaux'
  | 'bordereau-detail'
  | 'production-export'
  | 'documents'
  | 'reports'
  | 'settings';

export type ClientType = 'Particulier' | 'Entreprise';

export interface ClientHistoryEntry {
  id: string;
  title: string;
  author: string;
  date: string;
}

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
  history?: ClientHistoryEntry[];
}

export type InsuranceCompany = string;

export type ContractType = string;

export interface InsuranceCompanyItem {
  id: string;
  name: string;
  code: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  active: boolean;
  createdAt: string;
}

export interface InsuranceTypeItem {
  id: string;
  name: string;
  /** null = type général multi-compagnies ; sinon ID de la compagnie rattachée */
  companyId: string | null;
  companyName?: string | null;
  referenceCommissionRatePercent?: number | null;
  active: boolean;
  createdAt: string;
}

export type ContractStatus = 'Actif' | 'À renouveler' | 'Expiré' | 'Suspendu';

export type RenewalStatus =
  | 'À relancer'
  | 'Relance préparée'
  | 'Relancé'
  | 'Renouvelé';

export type ContractEmissionMode = 'Comptant' | 'À terme' | 'À qualifier';

export interface Contract {
  id: string;
  reference: string;
  clientId: string;
  company: InsuranceCompany;
  type: ContractType;
  subscriptionDate: string;
  startDate: string;
  endDate: string;
  premiumFcfa: number;
  netPremiumFcfa?: number | null;
  accessoriesFcfa?: number | null;
  ttcPremiumFcfa?: number | null;
  commissionRatePercent?: number | null;
  commissionRateSource?: 'Référence IG Sénégal' | 'Saisie manuelle';
  commissionAmountFcfa?: number | null;
  emissionMode?: ContractEmissionMode;
  financialVerified?: boolean;
  status: ContractStatus;
  daysRemaining: number;
  renewalStatus: RenewalStatus;
  paymentMethod?: string;
  additionalInfo?: string;
  notes?: string;
}

export type ClaimType =
  | 'Accident automobile'
  | 'Incendie'
  | 'Vol'
  | 'Dégât des eaux'
  | 'Accident corporel'
  | 'Sinistre santé'
  | 'Autre';

export type ClaimStatus =
  | 'Déclaré'
  | 'En cours'
  | 'En attente de pièces'
  | "En attente de l'assureur"
  | 'Indemnisé'
  | 'Refusé'
  | 'Clôturé';

export interface ClaimHistoryEntry {
  id: string;
  date: string;
  author: string;
  title: string;
  detail?: string;
}

export interface Claim {
  id: string;
  reference: string;
  clientId: string;
  contractRef: string;
  company: InsuranceCompany;
  type: ClaimType;
  incidentDate: string;
  declaredDate: string;
  location: string;
  description: string;
  observations: string;
  status: ClaimStatus;
  lastUpdated: string;
  nextRelanceDate: string;
  lastExchange: string;
  history: ClaimHistoryEntry[];
}

export type DocumentCategory =
  | 'Documents clients'
  | 'Contrats'
  | 'Attestations'
  | 'Constats'
  | 'Factures'
  | 'Photos'
  | 'Documents de sinistres'
  | 'Autres';

export type FileFormat = 'PDF' | 'JPG' | 'DOCX' | 'PNG';

export interface DocumentItem {
  id: string;
  name: string;
  category: DocumentCategory;
  clientId: string;
  relatedRef: string;
  fileType: FileFormat;
  fileSize: string;
  addedAt: string;
  description?: string;
}

export interface ActivityItem {
  id: string;
  icon: 'person_add' | 'description' | 'report_problem' | 'sync' | 'chat';
  tone: 'primary' | 'success' | 'warning' | 'info' | 'secondary';
  title: string;
  meta: string;
}

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  role: 'Administrateur' | 'Responsable' | 'Collaborateur';
  active: boolean;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  roleLabel: string;
  email: string;
  phone: string;
}

export interface CabinetInfo {
  name: string;
  shortName: string;
  address: string;
  city: string;
  phone: string;
  email: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  targetPage: PageId;
}

export interface NotificationPrefs {
  renewals: boolean;
  claims: boolean;
  followups: boolean;
  general: boolean;
}

export interface GeneralPrefs {
  language: string;
  dateFormat: string;
  currency: string;
  density: 'confortable' | 'compact';
}

export type CimaRubrique =
  | 'Solde à nouveau'
  | 'Ancien retard'
  | 'Émissions comptant'
  | 'Émissions à terme'
  | 'Quittances en retour'
  | 'Bordereaux des règlements'
  | 'Opérations diverses'
  | 'Mouvements de fonds'
  | 'Nouveaux retards';

export type CurrentAccountStatus =
  | 'À jour'
  | 'En attente de rapprochement'
  | 'Écart constaté'
  | 'En attente de validation'
  | 'Validé';

export type ReconciliationStatus =
  | 'Rapproché'
  | 'À rapprocher'
  | 'Écart à examiner';

export type BalanceSituation =
  | 'Dû à la compagnie'
  | 'Dû par la compagnie'
  | 'Solde nul';

export interface CurrentAccount {
  id: string;
  company: string;
  accountNumber: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  quarter: string;
  year: string;
  closingDate: string;
  status: CurrentAccountStatus;
  reconciliationStatus: ReconciliationStatus;
  lastUpdated: string;
  statementReceivedDate: string;
  companyRepresentative: string;
  isAutoCreated?: boolean;
}

export type OperationSourceMode =
  | 'manual'
  | 'contract-selection'
  | 'legacy-seed';

export interface SettledContractAllocation {
  contractId: string;
  debitFcfa: number;
  creditFcfa: number;
}

export interface CurrentAccountOperation {
  id: string;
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
  bordereauIds?: string[];
  attachmentName?: string;
  isOpeningBalance?: boolean;
  rectifiesOperationId?: string;
  createdBy: string;
  createdAt: string;
  reconciled?: boolean;
}

export interface InsurerStatementLine {
  id: string;
  accountId: string;
  rubrique: CimaRubrique;
  debitFcfa: number;
  creditFcfa: number;
  pointed?: boolean;
}

export type DiscrepancyCategory =
  | 'Absente du relevé'
  | 'Montant différent'
  | 'Pièce manquante';

export interface ReconciliationDiscrepancy {
  id: string;
  accountId: string;
  pieceNumber: string;
  rubrique: CimaRubrique;
  category: DiscrepancyCategory;
  amountFcfa: number;
  description: string;
  comment: string;
  resolved: boolean;
}

export type ReserveStatus =
  | 'À examiner'
  | 'Réserve émise'
  | 'En attente de réponse'
  | 'Résolue'
  | 'Maintenue';

export interface AccountReserve {
  id: string;
  accountId: string;
  nature: string;
  amountFcfa: number;
  operationRef: string;
  cabinetComment: string;
  companyResponse: string;
  attachmentName?: string;
  status: ReserveStatus;
  createdAt: string;
  updatedAt: string;
}

export type QuarterlyValidationStatus =
  | 'Non préparé'
  | 'En préparation'
  | 'Transmis à la compagnie'
  | 'En attente de validation'
  | 'Validé contradictoirement'
  | 'Validé avec réserves';

export interface QuarterlyValidation {
  id: string;
  accountId: string;
  quarter: string;
  company: string;
  transmissionDate: string;
  validationDate: string;
  cabinetRepresentative: string;
  companyRepresentative: string;
  status: QuarterlyValidationStatus;
  observations: string;
  cabinetVisa: boolean;
  companyVisa: boolean;
}
