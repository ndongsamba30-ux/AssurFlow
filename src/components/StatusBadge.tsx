import React from 'react';
import {
  ClaimStatus,
  ClientType,
  ContractStatus,
  CurrentAccountStatus,
  DiscrepancyCategory,
  DocumentCategory,
  QuarterlyValidationStatus,
  RenewalStatus,
  ReserveStatus,
} from '../types';

export const ClientTypeBadge: React.FC<{ type: ClientType }> = ({ type }) => {
  const cls =
    type === 'Entreprise'
      ? 'bg-info-container text-on-info-container'
      : 'bg-light-surface-container-low text-light-on-primary-container';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cls}`}
    >
      {type}
    </span>
  );
};

export const ContractStatusBadge: React.FC<{ status: ContractStatus; label?: string }> = ({
  status,
  label,
}) => {
  const map: Record<ContractStatus, string> = {
    Actif: 'bg-success-container text-on-success-container',
    'À renouveler': 'bg-warning-container text-on-warning-container',
    Expiré: 'bg-light-error-container text-light-on-error-container',
    Suspendu: 'bg-light-surface-variant text-light-on-surface-variant',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${map[status]}`}
    >
      {label ?? status}
    </span>
  );
};

export const RenewalStatusBadge: React.FC<{ status: RenewalStatus }> = ({ status }) => {
  const styles: Record<RenewalStatus, { wrap: string; dot?: string }> = {
    'À relancer': {
      wrap: 'bg-warning-container text-on-warning-container',
      dot: 'bg-warning',
    },
    'Relance préparée': {
      wrap: 'bg-info-container text-on-info-container',
      dot: 'bg-info',
    },
    Relancé: {
      wrap: 'bg-success-container text-on-success-container',
      dot: 'bg-success',
    },
    Renouvelé: {
      wrap: 'bg-success-container text-on-success-container',
      dot: 'bg-success',
    },
  };
  const cfg = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cfg.wrap}`}
    >
      {cfg.dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />}
      <span>{status}</span>
    </span>
  );
};

export const ClaimStatusBadge: React.FC<{ status: ClaimStatus }> = ({ status }) => {
  const map: Record<ClaimStatus, string> = {
    Déclaré: 'bg-light-primary-container text-light-on-primary-container',
    'En cours': 'bg-light-surface-container-low text-light-primary',
    'En attente de pièces': 'bg-warning-container text-on-warning-container',
    "En attente de l'assureur": 'bg-info-container text-on-info-container',
    Indemnisé: 'bg-success-container text-on-success-container',
    Refusé: 'bg-light-error-container text-light-on-error-container',
    Clôturé: 'bg-light-surface-variant text-light-on-surface-variant',
  };
  const shortLabel =
    status === "En attente de l'assureur" ? 'En attente assureur' : status;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${map[status]}`}
    >
      {shortLabel}
    </span>
  );
};

export const DocumentCategoryBadge: React.FC<{ category: DocumentCategory }> = ({
  category,
}) => {
  const map: Record<DocumentCategory, string> = {
    'Documents clients': 'bg-light-surface-container-low text-light-primary',
    Attestations: 'bg-success-container text-on-success-container',
    Contrats: 'bg-info-container text-on-info-container',
    Constats: 'bg-warning-container text-on-warning-container',
    Factures: 'bg-warning-container text-on-warning-container',
    Photos: 'bg-light-secondary-container text-light-on-secondary-container',
    'Documents de sinistres': 'bg-light-error-container text-light-on-error-container',
    Autres: 'bg-light-surface-variant text-light-on-surface-variant',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${map[category]}`}
    >
      {category}
    </span>
  );
};

export const CurrentAccountStatusBadge: React.FC<{ status: CurrentAccountStatus }> = ({
  status,
}) => {
  const map: Record<CurrentAccountStatus, { cls: string; label: string }> = {
    'À jour': {
      cls: 'bg-info-container text-on-info-container',
      label: 'À jour',
    },
    'En attente de rapprochement': {
      cls: 'bg-info-container text-on-info-container',
      label: 'En cours',
    },
    'Écart constaté': {
      cls: 'bg-warning-container text-on-warning-container',
      label: 'À vérifier',
    },
    'En attente de validation': {
      cls: 'bg-info-container text-on-info-container',
      label: 'En attente de validation',
    },
    Validé: {
      cls: 'bg-success-container text-on-success-container',
      label: 'Validé',
    },
  };
  const cfg = map[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
};

export const DiscrepancyCategoryBadge: React.FC<{ category: DiscrepancyCategory }> = ({
  category,
}) => {
  const map: Record<DiscrepancyCategory, string> = {
    'Absente du relevé': 'bg-warning-container text-on-warning-container',
    'Montant différent': 'bg-light-error-container text-light-on-error-container',
    'Pièce manquante': 'bg-info-container text-on-info-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${map[category]}`}
    >
      {category}
    </span>
  );
};

export const ReserveStatusBadge: React.FC<{ status: ReserveStatus }> = ({ status }) => {
  const map: Record<ReserveStatus, string> = {
    'À examiner': 'bg-light-surface-variant text-light-on-surface-variant',
    'Réserve émise': 'bg-warning-container text-on-warning-container',
    'En attente de réponse': 'bg-info-container text-on-info-container',
    Résolue: 'bg-success-container text-on-success-container',
    Maintenue: 'bg-light-error-container text-light-on-error-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${map[status]}`}
    >
      {status}
    </span>
  );
};

export const QuarterlyValidationStatusBadge: React.FC<{
  status: QuarterlyValidationStatus;
}> = ({ status }) => {
  const map: Record<QuarterlyValidationStatus, string> = {
    'Non préparé': 'bg-light-surface-variant text-light-on-surface-variant',
    'En préparation': 'bg-warning-container text-on-warning-container',
    'Transmis à la compagnie': 'bg-info-container text-on-info-container',
    'En attente de validation': 'bg-info-container text-on-info-container',
    'Validé contradictoirement': 'bg-success-container text-on-success-container',
    'Validé avec réserves': 'bg-warning-container text-on-warning-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${map[status]}`}
    >
      {status}
    </span>
  );
};

export const BordereauStatusBadge: React.FC<{
  status: 'Provisoire' | 'Validé' | 'Annulé';
}> = ({ status }) => {
  const map: Record<'Provisoire' | 'Validé' | 'Annulé', string> = {
    Provisoire: 'bg-warning-container text-on-warning-container',
    Validé: 'bg-success-container text-on-success-container',
    Annulé: 'bg-light-error-container text-light-on-error-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${map[status]}`}
    >
      {status}
    </span>
  );
};

export const BordereauNatureBadge: React.FC<{
  nature: 'Principal' | 'Complémentaire' | 'Rectificatif';
}> = ({ nature }) => {
  const map: Record<'Principal' | 'Complémentaire' | 'Rectificatif', string> = {
    Principal: 'bg-light-surface-container-low text-light-primary',
    Complémentaire: 'bg-info-container text-on-info-container',
    Rectificatif: 'bg-light-secondary-container text-light-on-secondary-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${map[nature]}`}
    >
      {nature}
    </span>
  );
};

export const BordereauCategoryBadge: React.FC<{
  category: 'Émissions comptant' | 'Émissions à terme' | 'Règlements';
}> = ({ category }) => {
  const map: Record<'Émissions comptant' | 'Émissions à terme' | 'Règlements', string> = {
    'Émissions comptant': 'bg-info-container text-on-info-container',
    'Émissions à terme': 'bg-light-primary-container text-light-on-primary-container',
    Règlements: 'bg-light-secondary-container text-light-on-secondary-container',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${map[category]}`}
    >
      {category}
    </span>
  );
};
