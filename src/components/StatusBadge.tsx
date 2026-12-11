import React from 'react';
import {
  ClaimStatus,
  ClientType,
  ContractStatus,
  CurrentAccountStatus,
  DocumentCategory,
  RenewalStatus,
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
      {type || 'Particulier'}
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
  const cls = map[status] ?? 'bg-light-surface-variant text-light-on-surface-variant';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cls}`}
    >
      {label ?? (status || 'Actif')}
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
  const cfg = styles[status] ?? {
    wrap: 'bg-light-surface-variant text-light-on-surface-variant',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cfg.wrap}`}
    >
      {cfg.dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />}
      <span>{status || 'À relancer'}</span>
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
    status === "En attente de l'assureur" ? 'En attente assureur' : status || 'En cours';
  const cls = map[status] ?? 'bg-light-surface-variant text-light-on-surface-variant';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cls}`}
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
  const cls = map[category] ?? 'bg-light-surface-variant text-light-on-surface-variant';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cls}`}
    >
      {category || 'Autres'}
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
    'En attente de validation': {
      cls: 'bg-info-container text-on-info-container',
      label: 'En attente de validation',
    },
    Validé: {
      cls: 'bg-success-container text-on-success-container',
      label: 'Validé',
    },
  };
  const cfg = map[status] ?? {
    cls: 'bg-info-container text-on-info-container',
    label: status || 'À jour',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
};
