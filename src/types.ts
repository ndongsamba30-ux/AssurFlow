export type PageId =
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

export type InsuranceCompany =
  | 'AXA Sénégal'
  | 'NSIA Assurances'
  | 'SUNU Assurances'
  | 'Allianz Sénégal'
  | 'Sonam'
  | 'Askia Assurances';

export type ContractType =
  | 'Automobile'
  | 'Santé'
  | 'Habitation'
  | 'Multirisque pro'
  | 'Responsabilité civile'
  | 'Autre';

export type ContractStatus = 'Actif' | 'À renouveler' | 'Expiré' | 'Suspendu';

export type RenewalStatus =
  | 'À relancer'
  | 'Relance préparée'
  | 'Relancé'
  | 'Renouvelé';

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
