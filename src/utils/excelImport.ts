import ExcelJS from 'exceljs';
import {
  Claim,
  ClaimStatus,
  ClaimType,
  Client,
  ClientType,
  Contract,
  ContractEmissionMode,
  InsuranceCompanyItem,
  InsuranceTypeItem,
} from '../types';
import {
  calculateContractCommission,
  computeDaysRemaining,
  parseFcfaInput,
  parseRateInput,
  resolveCommissionRateSource,
  resolveContractStatus,
} from './contractFinancials';
import { parseFrDateStrict } from './productionExport';

export type ImportEntityType = 'clients' | 'contracts' | 'claims';
export type DuplicatePolicy = 'skip' | 'update';

export interface ImportFieldDef {
  key: string;
  label: string;
  required: boolean;
  hint: string;
  synonyms: string[];
}

export interface ParsedSheetData {
  name: string;
  headers: string[];
  rows: Record<string, string>[];
  headerRowNumber: number;
  skippedTotalRows: number;
}

export interface ParsedSpreadsheet {
  fileName: string;
  format: 'xlsx' | 'csv';
  sheets: ParsedSheetData[];
}

export type ColumnMapping = Record<string, string>;

export type ImportRowStatus = 'ready' | 'warning' | 'duplicate' | 'error';

export interface ImportRowValidation<TNormalized = unknown> {
  rowIndex: number; // 1-based line number inside parsed rows
  excelLineNumber: number; // original row number in spreadsheet
  rawValues: Record<string, string>;
  mappedValues: Record<string, string>;
  status: ImportRowStatus;
  errors: string[];
  warnings: string[];
  duplicateTargetId?: string;
  duplicateReason?: string;
  action: 'create' | 'update' | 'skip' | 'blocked';
  willAutoCreateClientName?: string;
  isIncompleteFinancialContract?: boolean;
  normalized?: TNormalized;
}

export interface NormalizedClientImport {
  mode: 'create' | 'update';
  targetClientId?: string;
  client: Omit<Client, 'id' | 'history'>;
}

export interface NormalizedContractImport {
  mode: 'create' | 'update';
  targetContractId?: string;
  autoCreateClient?: Omit<Client, 'id' | 'history'>;
  contract: Omit<Contract, 'id' | 'daysRemaining' | 'status' | 'renewalStatus'>;
}

export interface NormalizedClaimImport {
  mode: 'create' | 'update';
  targetClaimId?: string;
  autoCreateClient?: Omit<Client, 'id' | 'history'>;
  claim: Omit<Claim, 'id' | 'lastUpdated' | 'history' | 'lastExchange'> & {
    initialComment: string;
  };
}

export type AnyNormalizedImport =
  | NormalizedClientImport
  | NormalizedContractImport
  | NormalizedClaimImport;

export interface ImportValidationResult {
  rows: ImportRowValidation<AnyNormalizedImport>[];
  summary: {
    total: number;
    readyCreate: number;
    readyUpdate: number;
    warnings: number;
    duplicatesSkipped: number;
    errors: number;
    autoCreatedClientsCount: number;
    incompleteFinancialContractsCount: number;
    newCompaniesDetected: string[];
  };
}

export function normalizeHeaderText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalizeBrokerageCompanyName(
  raw: string,
  referentialCompanies: InsuranceCompanyItem[] = []
): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const norm = normalizeHeaderText(trimmed);

  if (norm === 'axa' || norm === 'axa assurances' || norm === 'axa senegal') {
    return 'AXA Sénégal';
  }
  if (norm === 'askia' || norm === 'askia assurances') {
    return 'Askia Assurances';
  }
  if (norm === 'sunu' || norm === 'sunu assurances') {
    return 'Sunu Assurances';
  }
  if (norm === 'nsia' || norm === 'nsia assurances') {
    return 'NSIA Assurances';
  }
  if (norm === 'allianz' || norm === 'allianz assurances' || norm === 'allianz senegal') {
    return 'Allianz Sénégal';
  }
  if (norm === 'sonam' || norm === 'sonam assurances') {
    return 'Sonam Assurances';
  }

  const refMatch = referentialCompanies.find(
    (c) => normalizeHeaderText(c.name) === norm || normalizeHeaderText(c.code) === norm
  );
  if (refMatch) return refMatch.name;

  return trimmed;
}

export const IMPORT_ENTITY_LABELS: Record<
  ImportEntityType,
  { title: string; subtitle: string; icon: string }
> = {
  clients: {
    title: 'Clients (Particuliers & Entreprises)',
    subtitle: 'Importez votre fichier clients avec coordonnées, type et notes.',
    icon: 'group',
  },
  contracts: {
    title: 'Contrats & Historique de production',
    subtitle:
      'Migrez vos polices en cours ou historiques avec rattachement client et compagnie.',
    icon: 'description',
  },
  claims: {
    title: 'Dossiers de sinistres',
    subtitle: 'Importez l’historique sinistres relié aux polices et assurés existants.',
    icon: 'report_problem',
  },
};

export const IMPORT_FIELDS: Record<ImportEntityType, ImportFieldDef[]> = {
  clients: [
    {
      key: 'name',
      label: 'Nom / Raison sociale',
      required: true,
      hint: 'Nom complet du particulier ou raison sociale de l’entreprise',
      synonyms: [
        'nom raison sociale',
        'nom / raison sociale',
        'nom complet',
        'nom',
        'client',
        'assure',
        'raison sociale',
        'souscripteur',
        'nom client',
        'denomination',
      ],
    },
    {
      key: 'phone',
      label: 'Téléphone',
      required: true,
      hint: 'Ex. +221 77 123 45 67 ou 771234567',
      synonyms: [
        'telephone',
        'tel',
        'mobile',
        'portable',
        'contact',
        'numero',
        'phone',
        'gsm',
        'whatsapp',
      ],
    },
    {
      key: 'type',
      label: 'Type (Particulier / Entreprise)',
      required: false,
      hint: 'Par défaut : Particulier si vide',
      synonyms: ['type', 'type client', 'categorie', 'profil', 'nature', 'statut client'],
    },
    {
      key: 'email',
      label: 'E-mail',
      required: false,
      hint: 'Adresse électronique du client',
      synonyms: ['email', 'e mail', 'mail', 'courriel', 'adresse email'],
    },
    {
      key: 'address',
      label: 'Adresse',
      required: false,
      hint: 'Quartier, rue, ville',
      synonyms: ['adresse', 'ville', 'quartier', 'localisation', 'domicile', 'siege'],
    },
    {
      key: 'createdAt',
      label: 'Date d’ajout',
      required: false,
      hint: 'Format JJ/MM/AAAA ou AAAA-MM-JJ',
      synonyms: ['date d ajout', 'date ajout', 'date creation', 'date inscription', 'cree le'],
    },
    {
      key: 'notes',
      label: 'Notes',
      required: false,
      hint: 'Observations internes du cabinet',
      synonyms: ['notes', 'note', 'observations', 'observation', 'commentaire', 'remarques'],
    },
  ],
  contracts: [
    {
      key: 'reference',
      label: 'N° Police / Référence',
      required: true,
      hint: 'Identifiant unique de la police',
      synonyms: [
        'n° police',
        'no police',
        'n police',
        'num police',
        'numero police',
        'police',
        'reference',
        'ref',
        'n° contrat',
        'n contrat',
        'contrat',
      ],
    },
    {
      key: 'clientName',
      label: 'Client / Assuré',
      required: true,
      hint: 'Rattaché à un client existant ou créé automatiquement si activé',
      synonyms: [
        'client assure',
        'assure',
        'client',
        'nom client',
        'nom assure',
        'souscripteur',
        'raison sociale',
      ],
    },
    {
      key: 'clientPhone',
      label: 'Téléphone client',
      required: false,
      hint: 'Utile pour retrouver ou créer la fiche client sans doublon',
      synonyms: ['telephone client', 'tel client', 'telephone', 'tel', 'contact', 'mobile'],
    },
    {
      key: 'company',
      label: 'Compagnie / Assureur',
      required: true,
      hint: 'Ex. AXA Sénégal, Askia Assurances, Sunu Assurances...',
      synonyms: ['compagnie', 'assureur', 'compagnie assureur', 'compagnie d assurance', 'societe'],
    },
    {
      key: 'type',
      label: 'Branche / Type',
      required: true,
      hint: 'Ex. Automobile, Santé, Habitation, Multirisque pro...',
      synonyms: ['branche type', 'branche', 'pol', 'type', 'type contrat', 'produit', 'garantie', 'risque'],
    },
    {
      key: 'startDate',
      label: 'Date d’effet',
      required: true,
      hint: 'Date de prise d’effet (JJ/MM/AAAA)',
      synonyms: ['date d effet', 'date effet', 'effet', 'date debut', 'debut', 'prise d effet'],
    },
    {
      key: 'endDate',
      label: 'Date d’échéance',
      required: true,
      hint: 'Date de fin / renouvellement (JJ/MM/AAAA)',
      synonyms: ['date d echeance', 'date echeance', 'echeance', 'date fin', 'fin', 'expiration'],
    },
    {
      key: 'subscriptionDate',
      label: 'Date de souscription',
      required: false,
      hint: 'Par défaut identique à la date d’effet',
      synonyms: ['date souscription', 'date de souscription', 'souscription', 'date emission'],
    },
    {
      key: 'emissionMode',
      label: 'Mode d’émission',
      required: false,
      hint: 'Comptant, À terme ou À qualifier',
      synonyms: ['mode d emission', 'mode emission', 'emission', 'nature emission'],
    },
    {
      key: 'netPremiumFcfa',
      label: 'Prime nette (HT)',
      required: false,
      hint: 'Montant HT en FCFA',
      synonyms: ['prime ht', 'prime nette', 'prime nette ht', 'prime net', 'montant ht'],
    },
    {
      key: 'accessoriesFcfa',
      label: 'Accessoires',
      required: false,
      hint: 'Accessoires en FCFA',
      synonyms: ['accessoires', 'accessoire', 'frais accessoires', 'cout police'],
    },
    {
      key: 'ttcPremiumFcfa',
      label: 'Prime TTC',
      required: false,
      hint: 'Prime totale TTC en FCFA',
      synonyms: ['prime ttc', 'ttc', 'montant ttc', 'total ttc', 'prime totale'],
    },
    {
      key: 'commissionRatePercent',
      label: 'Taux de commission (%)',
      required: false,
      hint: 'Pourcentage entre 0 et 100 (ex. 20)',
      synonyms: ['taux de commission', 'taux commission', 'taux', 'commission %', '% commission'],
    },
    {
      key: 'commissionAmountFcfa',
      label: 'Commission (FCFA)',
      required: false,
      hint: 'Utilisée pour retrouver le taux si Prime HT & Accessoires sont fournis',
      synonyms: ['commission', 'montant commission', 'commissions', 'com'],
    },
    {
      key: 'globalPremiumFcfa',
      label: 'Prime globale historique (FCFA)',
      required: false,
      hint: 'Si le fichier ancien n’a qu’un montant global sans ventilation HT/TTC',
      synonyms: ['prime globale', 'prime', 'montant', 'prime annuelle', 'montant global'],
    },
    {
      key: 'paymentMethod',
      label: 'Mode de paiement',
      required: false,
      hint: 'Espèces, Virement, Chèque, Wave / Orange Money...',
      synonyms: ['mode de paiement', 'mode paiement', 'paiement', 'moyen paiement'],
    },
    {
      key: 'additionalInfo',
      label: 'Immatriculation / Infos',
      required: false,
      hint: 'Immatriculation, adresse du risque, notes',
      synonyms: ['immatriculation', 'infos', 'infos complementaires', 'vehicule', 'objet', 'observations'],
    },
  ],
  claims: [
    {
      key: 'reference',
      label: 'Référence sinistre',
      required: false,
      hint: 'Générée automatiquement si absente (ex. SIN-2026-...)',
      synonyms: ['reference sinistre', 'ref sinistre', 'n° sinistre', 'n sinistre', 'numero sinistre', 'reference', 'dossier'],
    },
    {
      key: 'contractRef',
      label: 'N° Police / Contrat',
      required: true,
      hint: 'Référence de la police rattachée',
      synonyms: ['n° police', 'no police', 'n police', 'police', 'contrat', 'n° contrat', 'reference contrat'],
    },
    {
      key: 'clientName',
      label: 'Client / Assuré',
      required: false,
      hint: 'Déduit automatiquement si le N° Police existe déjà dans AssurFlow',
      synonyms: ['client assure', 'client', 'assure', 'nom client', 'nom assure'],
    },
    {
      key: 'company',
      label: 'Compagnie',
      required: false,
      hint: 'Déduite automatiquement si le N° Police existe déjà dans AssurFlow',
      synonyms: ['compagnie', 'assureur'],
    },
    {
      key: 'type',
      label: 'Type de sinistre',
      required: false,
      hint: 'Accident automobile, Incendie, Vol, Dégât des eaux, Sinistre santé...',
      synonyms: ['type de sinistre', 'type sinistre', 'type', 'nature sinistre', 'cause'],
    },
    {
      key: 'incidentDate',
      label: 'Date de l’incident',
      required: true,
      hint: 'Date de survenance (JJ/MM/AAAA)',
      synonyms: ['date incident', 'date de l incident', 'date sinistre', 'date survenance', 'survenance'],
    },
    {
      key: 'declaredDate',
      label: 'Date de déclaration',
      required: false,
      hint: 'Par défaut identique à la date incident',
      synonyms: ['date declaration', 'date de declaration', 'declare le'],
    },
    {
      key: 'status',
      label: 'Statut',
      required: false,
      hint: 'Déclaré, En cours, En attente de pièces, Indemnisé, Clôturé...',
      synonyms: ['statut', 'etat', 'situation'],
    },
    {
      key: 'location',
      label: 'Lieu',
      required: false,
      hint: 'Lieu de survenance du sinistre',
      synonyms: ['lieu', 'ville', 'adresse', 'localisation'],
    },
    {
      key: 'description',
      label: 'Description',
      required: false,
      hint: 'Circonstances du sinistre',
      synonyms: ['description', 'circonstances', 'details', 'detail', 'resume'],
    },
    {
      key: 'observations',
      label: 'Observations',
      required: false,
      hint: 'Notes ou suite donnée',
      synonyms: ['observations', 'observation', 'notes', 'commentaire'],
    },
  ],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatUtcDateFrSimple(dt: Date): string {
  return `${pad2(dt.getUTCDate())}/${pad2(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`;
}

export function normalizeFlexibleDate(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  // 1. DD/MM/YYYY or D/M/YYYY
  const frSlash = cleaned.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?:\s.*)?$/);
  if (frSlash) {
    const day = Number(frSlash[1]);
    const month = Number(frSlash[2]);
    const year = Number(frSlash[3]);
    const candidate = `${pad2(day)}/${pad2(month)}/${year}`;
    if (parseFrDateStrict(candidate)) return candidate;
  }

  // 2. YYYY-MM-DD or YYYY/MM/DD or ISO string
  const isoMatch = cleaned.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const candidate = `${pad2(day)}/${pad2(month)}/${year}`;
    if (parseFrDateStrict(candidate)) return candidate;
  }

  // 3. Excel serial date number (approx 1968 to 2091 -> 25000..70000)
  if (/^\d{5}(?:\.\d+)?$/.test(cleaned)) {
    const serial = Number(cleaned);
    if (serial >= 25000 && serial <= 70000) {
      const excelEpochUtc = Date.UTC(1899, 11, 30);
      const dt = new Date(excelEpochUtc + Math.round(serial) * 86400000);
      const candidate = formatUtcDateFrSimple(dt);
      if (parseFrDateStrict(candidate)) return candidate;
    }
  }

  return null;
}

function extractExcelCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return formatUtcDateFrSimple(value);
  }
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return String(value);
  }
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText
        .map((seg) => seg.text ?? '')
        .join('')
        .trim();
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('result' in value && value.result !== undefined) {
      return extractExcelCellText(value.result as ExcelJS.CellValue);
    }
  }
  return '';
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function splitCsvRecords(text: string): string[] {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '""';
        i += 1;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      if (current.trim().length > 0) {
        lines.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    lines.push(current);
  }
  return lines;
}

function detectCsvDelimiter(headerLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ';';
  let bestCount = -1;
  for (const delim of candidates) {
    const count = parseCsvLine(headerLine, delim).length;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function isSummaryTotalRow(values: string[]): boolean {
  const nonEmpty = values.map((v) => v.trim()).filter(Boolean);
  if (nonEmpty.length === 0) return true;
  const firstNorm = normalizeHeaderText(nonEmpty[0]);
  return (
    firstNorm === 'total' ||
    firstNorm === 'total general' ||
    firstNorm === 'sous total' ||
    firstNorm.startsWith('total ')
  );
}

function makeUniqueHeaders(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((raw, idx) => {
    const base = raw.trim() || `Colonne ${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });
}

function decodeCsvBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const cleanUtf8 = utf8.replace(/^\uFEFF/, '');
  if (cleanUtf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('windows-1252').decode(bytes).replace(/^\uFEFF/, '');
    } catch {
      return cleanUtf8;
    }
  }
  return cleanUtf8;
}

export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string
): Promise<ParsedSpreadsheet> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xls')) {
    throw new Error(
      'Le format binaire .xls (Excel 97-2003) n’est pas supporté directement. Enregistrez votre fichier sous Excel au format .xlsx ou .csv puis réessayez.'
    );
  }

  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = decodeCsvBytes(buffer);
    const records = splitCsvRecords(text);
    if (records.length < 2) {
      throw new Error(
        'Le fichier CSV doit contenir une ligne d’en-têtes et au moins une ligne de données.'
      );
    }
    const delimiter = detectCsvDelimiter(records[0]);
    const rawHeaders = parseCsvLine(records[0], delimiter);
    const headers = makeUniqueHeaders(rawHeaders);
    const rows: Record<string, string>[] = [];
    let skippedTotalRows = 0;

    for (let i = 1; i < records.length; i += 1) {
      const cols = parseCsvLine(records[i], delimiter);
      if (isSummaryTotalRow(cols)) {
        if (cols.some(Boolean)) skippedTotalRows += 1;
        continue;
      }
      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = (cols[idx] ?? '').trim();
      });
      if (Object.values(rowObj).some(Boolean)) {
        rows.push(rowObj);
      }
    }

    if (rows.length === 0) {
      throw new Error('Aucune ligne exploitable trouvée dans ce fichier CSV.');
    }

    return {
      fileName,
      format: 'csv',
      sheets: [
        {
          name: 'CSV',
          headers,
          rows,
          headerRowNumber: 1,
          skippedTotalRows,
        },
      ],
    };
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheets: ParsedSheetData[] = [];

  workbook.worksheets.forEach((ws) => {
    const matrix: string[][] = [];
    let maxColCount = 0;

    ws.eachRow({ includeEmpty: false }, (row) => {
      const rowValues: string[] = [];
      const colLimit = Math.max(row.cellCount, row.actualCellCount);
      for (let c = 1; c <= colLimit; c += 1) {
        rowValues.push(extractExcelCellText(row.getCell(c).value));
      }
      if (rowValues.some(Boolean)) {
        maxColCount = Math.max(maxColCount, rowValues.length);
        matrix.push(rowValues);
      }
    });

    if (matrix.length < 2 || maxColCount === 0) return;

    // Smart header row detection among first 10 non-empty rows
    let headerIdx = 0;
    let bestScore = -1;
    const scanLimit = Math.min(10, matrix.length - 1);
    for (let r = 0; r < scanLimit; r += 1) {
      const cells = matrix[r];
      const nonEmptyTextCount = cells.filter(
        (v) => v.trim().length > 0 && !/^\d+(\.\d+)?$/.test(v.trim())
      ).length;
      if (nonEmptyTextCount > bestScore) {
        bestScore = nonEmptyTextCount;
        headerIdx = r;
      }
    }

    const headerCells = matrix[headerIdx];
    const activeColIndices: number[] = [];
    for (let c = 0; c < maxColCount; c += 1) {
      const hasHeader = Boolean(headerCells[c]?.trim());
      const hasBodyValue = matrix.slice(headerIdx + 1).some((row) => Boolean(row[c]?.trim()));
      if (hasHeader || hasBodyValue) {
        activeColIndices.push(c);
      }
    }

    const rawHeaders = activeColIndices.map((c, idx) => headerCells[c]?.trim() || `Colonne ${idx + 1}`);
    const headers = makeUniqueHeaders(rawHeaders);

    const rows: Record<string, string>[] = [];
    let skippedTotalRows = 0;

    for (let r = headerIdx + 1; r < matrix.length; r += 1) {
      const rowCells = activeColIndices.map((c) => (matrix[r][c] ?? '').trim());
      if (isSummaryTotalRow(rowCells)) {
        if (rowCells.some(Boolean)) skippedTotalRows += 1;
        continue;
      }
      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = rowCells[idx] ?? '';
      });
      if (Object.values(rowObj).some(Boolean)) {
        rows.push(rowObj);
      }
    }

    if (rows.length > 0) {
      sheets.push({
        name: ws.name,
        headers,
        rows,
        headerRowNumber: headerIdx + 1,
        skippedTotalRows,
      });
    }
  });

  if (sheets.length === 0) {
    throw new Error(
      'Aucune feuille contenant des données exploitables n’a été trouvée dans ce classeur Excel (.xlsx).'
    );
  }

  return {
    fileName,
    format: 'xlsx',
    sheets,
  };
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}

export function detectColumnMapping(
  entity: ImportEntityType,
  headers: string[]
): ColumnMapping {
  const fields = IMPORT_FIELDS[entity];
  const mapping: ColumnMapping = {};
  const usedHeaders = new Set<string>();

  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderText(h),
  }));

  // Pass 1: exact normalized match against synonyms or field label
  for (const field of fields) {
    const candidates = [normalizeHeaderText(field.label), ...field.synonyms.map(normalizeHeaderText)];
    const exact = normalizedHeaders.find(
      (h) => !usedHeaders.has(h.raw) && candidates.includes(h.norm)
    );
    if (exact) {
      mapping[field.key] = exact.raw;
      usedHeaders.add(exact.raw);
    }
  }

  // Pass 2: partial/contains match for remaining unmapped fields
  for (const field of fields) {
    if (mapping[field.key]) continue;
    const candidates = [normalizeHeaderText(field.label), ...field.synonyms.map(normalizeHeaderText)];
    const partial = normalizedHeaders.find((h) => {
      if (usedHeaders.has(h.raw) || !h.norm) return false;
      return candidates.some(
        (syn) =>
          syn.length >= 3 && (h.norm.includes(syn) || syn.includes(h.norm))
      );
    });
    if (partial) {
      mapping[field.key] = partial.raw;
      usedHeaders.add(partial.raw);
    }
  }

  return mapping;
}

function normalizePhoneLookup(phone: string): string {
  return phone.replace(/[^\d]/g, '').replace(/^00221/, '').replace(/^221/, '');
}

function parseFlexibleFcfaInput(raw: string): number | null {
  const withoutCurrency = raw
    .replace(/\b(fcfa|f\s*cfa|xof|cfa)\b/gi, '')
    .trim();
  return parseFcfaInput(withoutCurrency);
}

function normalizeNameLookup(name: string): string {
  return normalizeHeaderText(name);
}

function normalizeClientType(raw: string): { value: ClientType; warning?: string } {
  const norm = normalizeHeaderText(raw);
  if (!norm) return { value: 'Particulier' };
  if (
    norm.includes('entreprise') ||
    norm.includes('societe') ||
    norm.includes('sarl') ||
    norm.includes('sa') ||
    norm.includes('suarl') ||
    norm.includes('gie') ||
    norm.includes('pro') ||
    norm.includes('personne morale')
  ) {
    return { value: 'Entreprise' };
  }
  if (norm.includes('particulier') || norm.includes('individ') || norm.includes('personne physique')) {
    return { value: 'Particulier' };
  }
  return {
    value: 'Particulier',
    warning: `Type client « ${raw} » non reconnu — normalisé en « Particulier ».`,
  };
}

function normalizeEmissionModeValue(raw: string): {
  value?: ContractEmissionMode;
  warning?: string;
} {
  const norm = normalizeHeaderText(raw);
  if (!norm) return { value: undefined };
  if (norm.includes('comptant')) return { value: 'Comptant' };
  if (norm.includes('terme')) return { value: 'À terme' };
  if (norm.includes('qualifier')) return { value: 'À qualifier' };
  return {
    value: 'À qualifier',
    warning: `Mode d’émission « ${raw} » non reconnu — placé en « À qualifier ».`,
  };
}

function normalizeClaimTypeValue(raw: string): { value: ClaimType; warning?: string } {
  const norm = normalizeHeaderText(raw);
  if (!norm) return { value: 'Autre' };
  if (norm.includes('auto') || norm.includes('vehicule') || norm.includes('circulation')) {
    return { value: 'Accident automobile' };
  }
  if (norm.includes('incendie') || norm.includes('feu')) return { value: 'Incendie' };
  if (norm.includes('vol') || norm.includes('cambriolage')) return { value: 'Vol' };
  if (norm.includes('eau') || norm.includes('degat')) return { value: 'Dégât des eaux' };
  if (norm.includes('corporel')) return { value: 'Accident corporel' };
  if (norm.includes('sante') || norm.includes('maladie') || norm.includes('medical')) {
    return { value: 'Sinistre santé' };
  }
  if (norm === 'autre') return { value: 'Autre' };
  return {
    value: 'Autre',
    warning: `Type sinistre « ${raw} » non standard — classé en « Autre ».`,
  };
}

function normalizeClaimStatusValue(raw: string): { value: ClaimStatus; warning?: string } {
  const norm = normalizeHeaderText(raw);
  if (!norm) return { value: 'Déclaré' };
  if (norm.includes('declar')) return { value: 'Déclaré' };
  if (norm.includes('cours') || norm.includes('instruction')) return { value: 'En cours' };
  if (norm.includes('piece')) return { value: 'En attente de pièces' };
  if (norm.includes('assureur') || norm.includes('compagnie')) {
    return { value: "En attente de l'assureur" };
  }
  if (norm.includes('indemn') || norm.includes('regl') || norm.includes('paye')) {
    return { value: 'Indemnisé' };
  }
  if (norm.includes('refus') || norm.includes('rejet')) return { value: 'Refusé' };
  if (norm.includes('clotur') || norm.includes('clos') || norm.includes('ferme')) {
    return { value: 'Clôturé' };
  }
  return {
    value: 'Déclaré',
    warning: `Statut « ${raw} » non reconnu — initialisé à « Déclaré ».`,
  };
}

export interface ValidateImportContext {
  entity: ImportEntityType;
  rows: Record<string, string>[];
  headerRowNumber: number;
  mapping: ColumnMapping;
  duplicatePolicy: DuplicatePolicy;
  autoCreateMissingClients: boolean;
  todayStr: string;
  existingClients: Client[];
  existingContracts: Contract[];
  existingClaims: Claim[];
  insuranceCompanies: InsuranceCompanyItem[];
  insuranceTypes: InsuranceTypeItem[];
  rowOverrides?: Record<number, Record<string, string>>;
  excludedRowIndices?: Set<number>;
}

export function validateAndPrepareImportRows(
  ctx: ValidateImportContext
): ImportValidationResult {
  const {
    entity,
    rows,
    headerRowNumber,
    mapping,
    duplicatePolicy,
    autoCreateMissingClients,
    todayStr,
    existingClients,
    existingContracts,
    existingClaims,
    insuranceCompanies,
    insuranceTypes,
    rowOverrides = {},
    excludedRowIndices = new Set<number>(),
  } = ctx;

  const resultRows: ImportRowValidation<AnyNormalizedImport>[] = [];
  const newCompaniesSet = new Set<string>();

  const knownCompanyNorms = new Set<string>(
    insuranceCompanies.map((c) => normalizeHeaderText(c.name))
  );

  // Intra-file duplicate trackers
  const seenClientNamesInFile = new Map<string, number>();
  const seenClientPhonesInFile = new Map<string, number>();
  const seenContractRefsInFile = new Map<string, number>();
  const seenClaimRefsInFile = new Map<string, number>();

  // Client lookup helper across existing clients + clients slated for creation in earlier rows
  const plannedClientsByNormName = new Map<string, Client>();
  const plannedClientsByNormPhone = new Map<string, Client>();
  existingClients.forEach((c) => {
    const nn = normalizeNameLookup(c.name);
    if (nn) plannedClientsByNormName.set(nn, c);
    const np = normalizePhoneLookup(c.phone);
    if (np && np.length >= 7) plannedClientsByNormPhone.set(np, c);
  });

  // Contract lookup helper across existing + earlier rows
  const plannedContractsByRef = new Map<string, Contract>();
  existingContracts.forEach((ct) => {
    plannedContractsByRef.set(normalizeHeaderText(ct.reference), ct);
  });

  let readyCreate = 0;
  let readyUpdate = 0;
  let warningsCount = 0;
  let duplicatesSkipped = 0;
  let errorsCount = 0;
  let autoCreatedClientsCount = 0;
  let incompleteFinancialContractsCount = 0;

  rows.forEach((rawRow, idx) => {
    const rowIndex = idx + 1;
    const excelLineNumber = headerRowNumber + rowIndex;
    const overrides = rowOverrides[rowIndex] ?? {};

    const mappedValues: Record<string, string> = {};
    IMPORT_FIELDS[entity].forEach((field) => {
      const colName = mapping[field.key];
      const baseVal = colName ? (rawRow[colName] ?? '').trim() : '';
      mappedValues[field.key] =
        overrides[field.key] !== undefined ? overrides[field.key].trim() : baseVal;
    });

    const isManuallyExcluded = excludedRowIndices.has(rowIndex);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (entity === 'clients') {
      const name = mappedValues.name ?? '';
      const phone = mappedValues.phone ?? '';
      if (!name) errors.push('Nom / Raison sociale manquant.');
      if (!phone) errors.push('Téléphone manquant.');

      const typeRes = normalizeClientType(mappedValues.type ?? '');
      if (typeRes.warning) warnings.push(typeRes.warning);

      let createdAt = todayStr;
      if (mappedValues.createdAt) {
        const parsed = normalizeFlexibleDate(mappedValues.createdAt);
        if (parsed) {
          createdAt = parsed;
        } else {
          warnings.push(
            `Date d’ajout « ${mappedValues.createdAt} » invalide — remplacée par ${todayStr}.`
          );
        }
      }

      const normName = normalizeNameLookup(name);
      const normPhone = normalizePhoneLookup(phone);

      const existingMatch =
        (normPhone.length >= 7 ? plannedClientsByNormPhone.get(normPhone) : undefined) ??
        (normName ? plannedClientsByNormName.get(normName) : undefined);

      const intraFileRow =
        (normPhone.length >= 7 ? seenClientPhonesInFile.get(normPhone) : undefined) ??
        (normName ? seenClientNamesInFile.get(normName) : undefined);

      if (intraFileRow !== undefined) {
        errors.push(`Doublon interne dans le fichier (identique à la ligne #${intraFileRow}).`);
      }

      let duplicateTargetId: string | undefined;
      let duplicateReason: string | undefined;
      let action: ImportRowValidation['action'] = 'create';

      if (errors.length > 0 || isManuallyExcluded) {
        action = isManuallyExcluded ? 'skip' : 'blocked';
      } else if (existingMatch) {
        duplicateTargetId = existingMatch.id;
        duplicateReason = `Client existant : ${existingMatch.name} (${existingMatch.phone})`;
        if (duplicatePolicy === 'skip') {
          action = 'skip';
        } else {
          action = 'update';
        }
      }

      if (normName && seenClientNamesInFile.get(normName) === undefined) {
        seenClientNamesInFile.set(normName, rowIndex);
      }
      if (normPhone.length >= 7 && seenClientPhonesInFile.get(normPhone) === undefined) {
        seenClientPhonesInFile.set(normPhone, rowIndex);
      }

      let status: ImportRowStatus = 'ready';
      if (errors.length > 0) status = 'error';
      else if (action === 'skip' && duplicateTargetId) status = 'duplicate';
      else if (warnings.length > 0 || action === 'update') status = duplicateTargetId ? 'duplicate' : 'warning';

      if (isManuallyExcluded && errors.length === 0) {
        status = 'duplicate';
        warnings.push('Ligne exclue manuellement de cet import.');
      }

      if (status === 'error') errorsCount += 1;
      else if (action === 'skip') duplicatesSkipped += 1;
      else if (action === 'update') readyUpdate += 1;
      else if (action === 'create') readyCreate += 1;
      if (warnings.length > 0 && status !== 'error') warningsCount += 1;

      const normalized: NormalizedClientImport | undefined =
        action === 'create' || action === 'update'
          ? {
              mode: action,
              targetClientId: duplicateTargetId,
              client: {
                name,
                phone,
                type: typeRes.value,
                email: mappedValues.email ?? '',
                address: mappedValues.address ?? '',
                notes: mappedValues.notes ?? '',
                createdAt,
              },
            }
          : undefined;

      resultRows.push({
        rowIndex,
        excelLineNumber,
        rawValues: rawRow,
        mappedValues,
        status,
        errors,
        warnings,
        duplicateTargetId,
        duplicateReason,
        action,
        normalized,
      });
      return;
    }

    if (entity === 'contracts') {
      const reference = mappedValues.reference ?? '';
      const clientName = mappedValues.clientName ?? '';
      const clientPhone = mappedValues.clientPhone ?? '';
      const rawCompany = mappedValues.company ?? '';
      const company = canonicalizeBrokerageCompanyName(rawCompany, insuranceCompanies);
      const contractType = mappedValues.type ?? '';

      if (!reference) errors.push('N° Police / Référence manquant.');
      if (!clientName) errors.push('Nom du client / assuré manquant.');
      if (!company) errors.push('Compagnie d’assurance manquante.');
      if (!contractType) errors.push('Branche / Type de contrat manquant.');

      const startDate = normalizeFlexibleDate(mappedValues.startDate ?? '');
      const endDate = normalizeFlexibleDate(mappedValues.endDate ?? '');
      if (!startDate) errors.push('Date d’effet manquante ou invalide.');
      if (!endDate) errors.push('Date d’échéance manquante ou invalide.');

      if (startDate && endDate) {
        const startDt = parseFrDateStrict(startDate);
        const endDt = parseFrDateStrict(endDate);
        if (startDt && endDt && endDt.getTime() < startDt.getTime()) {
          errors.push('La date d’échéance doit être postérieure à la date d’effet.');
        }
      }

      let subscriptionDate = startDate ?? todayStr;
      if (mappedValues.subscriptionDate) {
        const subParsed = normalizeFlexibleDate(mappedValues.subscriptionDate);
        if (subParsed) {
          subscriptionDate = subParsed;
        } else {
          warnings.push(
            `Date de souscription « ${mappedValues.subscriptionDate} » invalide — remplacée par la date d’effet.`
          );
        }
      }

      const emissionRes = normalizeEmissionModeValue(mappedValues.emissionMode ?? '');
      if (emissionRes.warning) warnings.push(emissionRes.warning);

      // Parse financials cleanly without fabricating missing data
      const rawNet = mappedValues.netPremiumFcfa ?? '';
      const rawAcc = mappedValues.accessoriesFcfa ?? '';
      const rawTtc = mappedValues.ttcPremiumFcfa ?? '';
      const rawRate = mappedValues.commissionRatePercent ?? '';
      const rawComm = mappedValues.commissionAmountFcfa ?? '';
      const rawGlobal = mappedValues.globalPremiumFcfa ?? '';

      const netPremiumFcfa = rawNet ? parseFlexibleFcfaInput(rawNet) : null;
      const accessoriesFcfa = rawAcc ? parseFlexibleFcfaInput(rawAcc) : null;
      const ttcPremiumFcfa = rawTtc ? parseFlexibleFcfaInput(rawTtc) : null;
      let commissionRatePercent = rawRate ? parseRateInput(rawRate) : null;
      const importedCommissionFcfa = rawComm ? parseFlexibleFcfaInput(rawComm) : null;
      const globalPremiumFcfa = rawGlobal ? parseFlexibleFcfaInput(rawGlobal) : null;

      if (rawNet && netPremiumFcfa === null) errors.push(`Prime nette HT « ${rawNet} » invalide.`);
      if (rawAcc && accessoriesFcfa === null) errors.push(`Accessoires « ${rawAcc} » invalides.`);
      if (rawTtc && ttcPremiumFcfa === null) errors.push(`Prime TTC « ${rawTtc} » invalide.`);
      if (rawRate && commissionRatePercent === null) {
        errors.push(`Taux de commission « ${rawRate} » invalide (attendu 0 à 100 %).`);
      }
      if (rawGlobal && globalPremiumFcfa === null) {
        errors.push(`Prime globale « ${rawGlobal} » invalide.`);
      }

      // If Bordereaux round-trip provides Commission FCFA + Prime HT + Accessoires without Taux,
      // check if rate can be deduced cleanly when Prime HT > 0
      if (
        commissionRatePercent === null &&
        importedCommissionFcfa !== null &&
        netPremiumFcfa !== null &&
        netPremiumFcfa > 0 &&
        accessoriesFcfa !== null &&
        importedCommissionFcfa >= accessoriesFcfa
      ) {
        const deducedRate =
          Math.round(((importedCommissionFcfa - accessoriesFcfa) / netPremiumFcfa) * 10000) /
          100;
        if (deducedRate >= 0 && deducedRate <= 100) {
          commissionRatePercent = deducedRate;
          warnings.push(
            `Taux de commission déduit (${deducedRate.toString().replace('.', ',')} %) depuis Prime HT, Accessoires et Commission.`
          );
        }
      }

      const allFourFinancials =
        netPremiumFcfa !== null &&
        accessoriesFcfa !== null &&
        ttcPremiumFcfa !== null &&
        commissionRatePercent !== null;

      const commissionAmountFcfa = allFourFinancials
        ? calculateContractCommission(netPremiumFcfa, accessoriesFcfa, commissionRatePercent)
        : null;

      const premiumFcfa = ttcPremiumFcfa ?? globalPremiumFcfa ?? netPremiumFcfa ?? 0;

      if (!allFourFinancials) {
        if (premiumFcfa <= 0 && !rawNet && !rawTtc && !rawGlobal) {
          errors.push(
            'Aucun montant de prime fourni (renseignez Prime TTC ou Prime globale historique).'
          );
        } else {
          warnings.push(
            'Contrat historique incomplet (ventilation HT / Accessoires / TTC / Taux absente) — exclu des totaux fiables bordereaux.'
          );
        }
      }

      if (company && !knownCompanyNorms.has(normalizeHeaderText(company))) {
        newCompaniesSet.add(company);
        warnings.push(
          `Compagnie « ${company} » hors référentiel — conservée sur le contrat et son compte courant sera créé.`
        );
      }

      // Check existing client match
      const normClientPhone = normalizePhoneLookup(clientPhone);
      const normClientName = normalizeNameLookup(clientName);
      const matchedClient =
        (normClientPhone.length >= 7 ? plannedClientsByNormPhone.get(normClientPhone) : undefined) ??
        (normClientName ? plannedClientsByNormName.get(normClientName) : undefined);

      let willAutoCreateClientName: string | undefined;
      let autoCreateClient: Omit<Client, 'id' | 'history'> | undefined;

      if (!matchedClient && clientName) {
        if (autoCreateMissingClients) {
          willAutoCreateClientName = clientName;
          autoCreateClient = {
            name: clientName,
            type: 'Particulier',
            phone: clientPhone || 'À renseigner',
            email: '',
            address: '',
            notes: 'Client créé automatiquement lors de l’import Excel de contrats.',
            createdAt: todayStr,
          };
          const virtualClient: Client = {
            ...autoCreateClient,
            id: `virtual-cli-${rowIndex}`,
          };
          if (errors.length === 0 && !isManuallyExcluded) {
            if (normClientName) plannedClientsByNormName.set(normClientName, virtualClient);
            if (normClientPhone.length >= 7) {
              plannedClientsByNormPhone.set(normClientPhone, virtualClient);
            }
          }
          warnings.push(
            `Client « ${clientName} » absent du portefeuille — fiche créée automatiquement.`
          );
        } else {
          errors.push(
            `Client « ${clientName} » introuvable (activez la création auto des clients ou importez d’abord les clients).`
          );
        }
      }

      // Duplicate check by reference
      const normRef = normalizeHeaderText(reference);
      const intraRow = normRef ? seenContractRefsInFile.get(normRef) : undefined;
      if (intraRow !== undefined) {
        errors.push(`N° Police en doublon dans le fichier (ligne #${intraRow}).`);
      }
      if (normRef && intraRow === undefined) {
        seenContractRefsInFile.set(normRef, rowIndex);
      }

      const existingContract = normRef ? plannedContractsByRef.get(normRef) : undefined;
      let duplicateTargetId: string | undefined;
      let duplicateReason: string | undefined;
      let action: ImportRowValidation['action'] = 'create';

      if (errors.length > 0 || isManuallyExcluded) {
        action = isManuallyExcluded ? 'skip' : 'blocked';
      } else if (existingContract) {
        duplicateTargetId = existingContract.id;
        duplicateReason = `Police existante (${existingContract.company} · ${existingContract.endDate})`;
        action = duplicatePolicy === 'skip' ? 'skip' : 'update';
      }

      let status: ImportRowStatus = 'ready';
      if (errors.length > 0) status = 'error';
      else if (action === 'skip' && duplicateTargetId) status = 'duplicate';
      else if (duplicateTargetId) status = 'duplicate';
      else if (warnings.length > 0) status = 'warning';

      if (isManuallyExcluded && errors.length === 0) {
        status = 'duplicate';
        warnings.push('Ligne exclue manuellement de cet import.');
      }

      if (status === 'error') errorsCount += 1;
      else if (action === 'skip') duplicatesSkipped += 1;
      else if (action === 'update') readyUpdate += 1;
      else if (action === 'create') readyCreate += 1;
      if (warnings.length > 0 && status !== 'error') warningsCount += 1;
      if ((action === 'create' || action === 'update') && willAutoCreateClientName) {
        autoCreatedClientsCount += 1;
      }
      if ((action === 'create' || action === 'update') && !allFourFinancials) {
        incompleteFinancialContractsCount += 1;
      }

      const compObj = insuranceCompanies.find(
        (c) => normalizeHeaderText(c.name) === normalizeHeaderText(company)
      );

      const normalized: NormalizedContractImport | undefined =
        (action === 'create' || action === 'update') && startDate && endDate
          ? {
              mode: action,
              targetContractId: duplicateTargetId,
              autoCreateClient,
              contract: {
                reference,
                clientId: matchedClient?.id ?? `pending:${normClientName}`,
                company,
                type: contractType,
                subscriptionDate,
                startDate,
                endDate,
                premiumFcfa,
                netPremiumFcfa,
                accessoriesFcfa,
                ttcPremiumFcfa,
                commissionRatePercent,
                commissionRateSource: resolveCommissionRateSource(
                  contractType,
                  commissionRatePercent,
                  insuranceTypes,
                  compObj?.id ?? null
                ),
                commissionAmountFcfa,
                emissionMode: emissionRes.value,
                financialVerified: allFourFinancials,
                paymentMethod: mappedValues.paymentMethod || undefined,
                additionalInfo: mappedValues.additionalInfo || undefined,
              },
            }
          : undefined;

      resultRows.push({
        rowIndex,
        excelLineNumber,
        rawValues: rawRow,
        mappedValues,
        status,
        errors,
        warnings,
        duplicateTargetId,
        duplicateReason,
        action,
        willAutoCreateClientName,
        isIncompleteFinancialContract: !allFourFinancials,
        normalized,
      });
      return;
    }

    // CLAIMS
    const rawRef = mappedValues.reference ?? '';
    const contractRef = mappedValues.contractRef ?? '';
    const rawClientName = mappedValues.clientName ?? '';
    const rawCompany = mappedValues.company ?? '';

    if (!contractRef) errors.push('N° Police / Contrat manquant.');

    const incidentDate = normalizeFlexibleDate(mappedValues.incidentDate ?? '');
    if (!incidentDate) errors.push('Date de l’incident manquante ou invalide.');

    let declaredDate = incidentDate ?? todayStr;
    if (mappedValues.declaredDate) {
      const decParsed = normalizeFlexibleDate(mappedValues.declaredDate);
      if (decParsed) declaredDate = decParsed;
      else warnings.push(`Date déclaration « ${mappedValues.declaredDate} » invalide — alignée sur l’incident.`);
    }

    const normContractRef = normalizeHeaderText(contractRef);
    const matchedContract = normContractRef
      ? plannedContractsByRef.get(normContractRef)
      : undefined;

    const resolvedCompany = rawCompany
      ? canonicalizeBrokerageCompanyName(rawCompany, insuranceCompanies)
      : matchedContract?.company ?? '';

    if (!resolvedCompany) {
      errors.push(
        'Compagnie introuvable (renseignez la colonne Compagnie ou reliez un N° Police existant).'
      );
    }

    let matchedClient = matchedContract
      ? existingClients.find((c) => c.id === matchedContract.clientId)
      : undefined;

    if (!matchedClient && rawClientName) {
      matchedClient = plannedClientsByNormName.get(normalizeNameLookup(rawClientName));
    }

    let autoCreateClient: Omit<Client, 'id' | 'history'> | undefined;
    let willAutoCreateClientName: string | undefined;

    if (!matchedClient) {
      if (rawClientName && autoCreateMissingClients) {
        willAutoCreateClientName = rawClientName;
        autoCreateClient = {
          name: rawClientName,
          type: 'Particulier',
          phone: 'À renseigner',
          email: '',
          address: '',
          notes: 'Client créé automatiquement lors de l’import Excel de sinistres.',
          createdAt: todayStr,
        };
        if (errors.length === 0 && !isManuallyExcluded) {
          plannedClientsByNormName.set(normalizeNameLookup(rawClientName), {
            ...autoCreateClient,
            id: `virtual-cli-${rowIndex}`,
          });
        }
        warnings.push(`Client « ${rawClientName} » absent — fiche créée automatiquement.`);
      } else {
        errors.push(
          rawClientName
            ? `Client « ${rawClientName} » introuvable et police « ${contractRef} » non trouvée.`
            : `Police « ${contractRef} » non trouvée et aucun nom client fourni.`
        );
      }
    }

    if (!matchedContract && contractRef) {
      warnings.push(
        `Police « ${contractRef} » absente des contrats actifs — sinistre rattaché par référence texte.`
      );
    }

    const claimTypeRes = normalizeClaimTypeValue(mappedValues.type ?? '');
    if (claimTypeRes.warning) warnings.push(claimTypeRes.warning);

    const claimStatusRes = normalizeClaimStatusValue(mappedValues.status ?? '');
    if (claimStatusRes.warning) warnings.push(claimStatusRes.warning);

    const effectiveRef =
      rawRef ||
      `SIN-IMP-${todayStr.slice(-4)}-${String(existingClaims.length + rowIndex).padStart(3, '0')}`;

    const normClaimRef = normalizeHeaderText(effectiveRef);
    const intraClaimRow = normClaimRef ? seenClaimRefsInFile.get(normClaimRef) : undefined;
    if (intraClaimRow !== undefined) {
      errors.push(`Référence sinistre en doublon dans le fichier (ligne #${intraClaimRow}).`);
    }
    if (normClaimRef && intraClaimRow === undefined) {
      seenClaimRefsInFile.set(normClaimRef, rowIndex);
    }

    const existingClaim = existingClaims.find(
      (cl) => normalizeHeaderText(cl.reference) === normClaimRef
    );

    let duplicateTargetId: string | undefined;
    let duplicateReason: string | undefined;
    let action: ImportRowValidation['action'] = 'create';

    if (errors.length > 0 || isManuallyExcluded) {
      action = isManuallyExcluded ? 'skip' : 'blocked';
    } else if (existingClaim) {
      duplicateTargetId = existingClaim.id;
      duplicateReason = `Sinistre existant (${existingClaim.status})`;
      action = duplicatePolicy === 'skip' ? 'skip' : 'update';
    }

    let status: ImportRowStatus = 'ready';
    if (errors.length > 0) status = 'error';
    else if (action === 'skip' && duplicateTargetId) status = 'duplicate';
    else if (duplicateTargetId) status = 'duplicate';
    else if (warnings.length > 0) status = 'warning';

    if (isManuallyExcluded && errors.length === 0) {
      status = 'duplicate';
      warnings.push('Ligne exclue manuellement de cet import.');
    }

    if (status === 'error') errorsCount += 1;
    else if (action === 'skip') duplicatesSkipped += 1;
    else if (action === 'update') readyUpdate += 1;
    else if (action === 'create') readyCreate += 1;
    if (warnings.length > 0 && status !== 'error') warningsCount += 1;
    if ((action === 'create' || action === 'update') && willAutoCreateClientName) {
      autoCreatedClientsCount += 1;
    }

    const normalized: NormalizedClaimImport | undefined =
      (action === 'create' || action === 'update') && incidentDate && resolvedCompany
        ? {
            mode: action,
            targetClaimId: duplicateTargetId,
            autoCreateClient,
            claim: {
              reference: effectiveRef,
              clientId: matchedClient?.id ?? `pending:${normalizeNameLookup(rawClientName)}`,
              contractRef,
              company: resolvedCompany,
              type: claimTypeRes.value,
              incidentDate,
              declaredDate,
              location: mappedValues.location || 'Non précisé',
              description: mappedValues.description || 'Sinistre importé depuis historique Excel.',
              observations: mappedValues.observations || '',
              status: claimStatusRes.value,
              nextRelanceDate: todayStr,
              initialComment: 'Dossier importé via l’assistant Excel AssurFlow.',
            },
          }
        : undefined;

    resultRows.push({
      rowIndex,
      excelLineNumber,
      rawValues: rawRow,
      mappedValues,
      status,
      errors,
      warnings,
      duplicateTargetId,
      duplicateReason,
      action,
      willAutoCreateClientName,
      normalized,
    });
  });

  return {
    rows: resultRows,
    summary: {
      total: resultRows.length,
      readyCreate,
      readyUpdate,
      warnings: warningsCount,
      duplicatesSkipped,
      errors: errorsCount,
      autoCreatedClientsCount,
      incompleteFinancialContractsCount,
      newCompaniesDetected: Array.from(newCompaniesSet),
    },
  };
}

export function previewNormalizedContractDates(
  startDate: string,
  endDate: string,
  todayStr: string
) {
  return {
    daysRemaining: computeDaysRemaining(endDate, todayStr),
    status: resolveContractStatus(endDate, 'Actif', 'À relancer', todayStr),
    startDate,
  };
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadImportTemplateExcel(
  entity: ImportEntityType
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AssurFlow';
  workbook.created = new Date();

  const sheetNames: Record<ImportEntityType, string> = {
    clients: 'Clients',
    contracts: 'Contrats',
    claims: 'Sinistres',
  };

  const ws = workbook.addWorksheet(sheetNames[entity]);

  const templates: Record<
    ImportEntityType,
    { headers: string[]; widths: number[]; samples: (string | number)[][] }
  > = {
    clients: {
      headers: [
        'Nom / Raison sociale',
        'Type',
        'Téléphone',
        'E-mail',
        'Adresse',
        'Date d’ajout',
        'Notes',
      ],
      widths: [30, 16, 20, 28, 32, 16, 36],
      samples: [
        [
          'Mamadou Lamine Diagne',
          'Particulier',
          '+221 77 450 12 34',
          'm.diagne@exemple.sn',
          'Almadies, Dakar',
          '15/11/2026',
          'Client historique portefeuille auto',
        ],
        [
          'Sénégal Logistique SARL',
          'Entreprise',
          '+221 33 821 44 00',
          'contact@senlog.sn',
          'Zone Industrielle, Dakar',
          '01/12/2026',
          'Flotte utilitaire — contact M. Ndiaye',
        ],
      ],
    },
    contracts: {
      headers: [
        'N° Police',
        'Client / Assuré',
        'Téléphone client',
        'Compagnie',
        'Branche',
        'Date de souscription',
        "Date d'effet",
        "Date d'échéance",
        "Mode d'émission",
        'Prime nette (HT)',
        'Accessoires',
        'Prime TTC',
        'Taux commission (%)',
        'Prime globale historique',
        'Mode de paiement',
        'Immatriculation / Infos',
      ],
      widths: [20, 28, 20, 22, 18, 18, 16, 16, 18, 18, 16, 18, 18, 22, 18, 30],
      samples: [
        [
          'POL-2026-8841',
          'Mamadou Lamine Diagne',
          '+221 77 450 12 34',
          'AXA Sénégal',
          'Automobile',
          '01/12/2026',
          '01/12/2026',
          '30/11/2027',
          'Comptant',
          220000,
          15000,
          268450,
          20,
          '',
          'Virement',
          'DK-4812-AF · Toyota Corolla',
        ],
        [
          'POL-2026-8842',
          'Sénégal Logistique SARL',
          '+221 33 821 44 00',
          'Askia Assurances',
          'Multirisque pro',
          '10/11/2026',
          '10/11/2026',
          '09/11/2027',
          'À terme',
          '',
          '',
          '',
          '',
          1250000,
          'Chèque',
          'Ancien contrat migré sans ventilation HT',
        ],
      ],
    },
    claims: {
      headers: [
        'Référence sinistre',
        'N° Police',
        'Client / Assuré',
        'Compagnie',
        'Type de sinistre',
        'Date incident',
        'Date déclaration',
        'Statut',
        'Lieu',
        'Description',
        'Observations',
      ],
      widths: [20, 20, 26, 22, 22, 16, 18, 22, 22, 34, 30],
      samples: [
        [
          'SIN-2026-091',
          'POL-2026-8841',
          'Mamadou Lamine Diagne',
          'AXA Sénégal',
          'Accident automobile',
          '25/11/2026',
          '26/11/2026',
          'En cours',
          'VDN Dakar',
          'Accrochage léger pare-chocs arrière',
          'Constat transmis à la compagnie',
        ],
        [
          '',
          'POL-2026-8842',
          'Sénégal Logistique SARL',
          'Askia Assurances',
          'Dégât des eaux',
          '18/11/2026',
          '19/11/2026',
          'Déclaré',
          'Entrepôt Bel-Air',
          'Fuite toiture suite intempéries',
          'Expertise prévue semaine prochaine',
        ],
      ],
    },
  };

  const tpl = templates[entity];
  const headerRow = ws.addRow(tpl.headers);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F2547' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  tpl.samples.forEach((sample) => {
    const row = ws.addRow(sample);
    row.height = 22;
    row.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  tpl.widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `Modele_Import_${sheetNames[entity]}_AssurFlow.xlsx`;
  triggerBrowserDownload(blob, fileName);
  return fileName;
}

export function exportImportAnomaliesCsv(
  entity: ImportEntityType,
  rows: ImportRowValidation[]
): string {
  const anomalies = rows.filter(
    (r) => r.status === 'error' || r.status === 'duplicate' || r.warnings.length > 0
  );
  const headers = [
    'Ligne Excel',
    'Statut',
    'Action prévue',
    'Erreurs bloquantes',
    'Avertissements',
    ...Object.keys(rows[0]?.rawValues ?? {}),
  ];

  const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;

  const lines = [
    headers.map(escapeCsv).join(';'),
    ...anomalies.map((r) =>
      [
        String(r.excelLineNumber),
        r.status,
        r.action,
        r.errors.join(' | '),
        r.warnings.join(' | '),
        ...Object.keys(rows[0]?.rawValues ?? {}).map((k) => r.rawValues[k] ?? ''),
      ]
        .map(escapeCsv)
        .join(';')
    ),
  ];

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const fileName = `Rapport_Controle_Import_${entity}_AssurFlow.csv`;
  triggerBrowserDownload(blob, fileName);
  return fileName;
}
