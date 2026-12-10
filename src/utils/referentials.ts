import { InsuranceCompanyItem, InsuranceTypeItem } from '../types';

/**
 * Retourne les compagnies actives, et optionnellement préserve une compagnie historique
 * déjà portée par un contrat ou un dossier existant.
 */
export function getSelectableCompanies(
  companies: InsuranceCompanyItem[],
  preserveValue?: string
): { name: string; code: string; active: boolean; isLegacy?: boolean }[] {
  const active: { name: string; code: string; active: boolean; isLegacy?: boolean }[] = companies
    .filter((c) => c.active)
    .map((c) => ({ name: c.name, code: c.code, active: true }));

  if (preserveValue && preserveValue.trim()) {
    const existsActive = active.some((c) => c.name === preserveValue);
    if (!existsActive) {
      const inactiveMatch = companies.find((c) => c.name === preserveValue);
      if (inactiveMatch) {
        active.push({
          name: inactiveMatch.name,
          code: inactiveMatch.code,
          active: false,
          isLegacy: true,
        });
      } else {
        active.push({
          name: preserveValue,
          code: 'HIST',
          active: false,
          isLegacy: true,
        });
      }
    }
  }

  return active;
}

/**
 * Retourne toutes les compagnies connues pour les filtres (référentiel + historiques portées par les dossiers).
 */
export function getFilterableCompanyNames(
  companies: InsuranceCompanyItem[],
  existingValues: string[]
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const c of companies) {
    if (!seen.has(c.name)) {
      seen.add(c.name);
      result.push(c.name);
    }
  }
  for (const val of existingValues) {
    const trimmed = val.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Retourne les types d'assurance compatibles avec la compagnie sélectionnée :
 * - si aucune compagnie n'est sélectionnée ('ALL' ou '') : tous les types actifs
 * - si une compagnie est sélectionnée : les types généraux actifs (companyId === null)
 *   + les types spécifiques rattachés à cette compagnie.
 * Préserve optionnellement un type historique si présent sur un contrat en édition.
 */
export function getCompatibleInsuranceTypes(
  types: InsuranceTypeItem[],
  companies: InsuranceCompanyItem[],
  selectedCompanyName: string | null | undefined,
  options?: { includeInactive?: boolean; preserveType?: string }
): InsuranceTypeItem[] {
  const includeInactive = options?.includeInactive ?? false;
  const companyObj = selectedCompanyName
    ? companies.find((c) => c.name === selectedCompanyName)
    : undefined;

  const filtered = types.filter((t) => {
    if (!includeInactive && !t.active) return false;
    if (!selectedCompanyName || selectedCompanyName === 'ALL') {
      return true;
    }
    if (t.companyId === null) return true;
    if (companyObj && t.companyId === companyObj.id) return true;
    if (t.companyName && t.companyName === selectedCompanyName) return true;
    return false;
  });

  if (options?.preserveType && options.preserveType.trim()) {
    const already = filtered.some((t) => t.name === options.preserveType);
    if (!already) {
      const existing = types.find((t) => t.name === options.preserveType);
      if (existing) {
        filtered.push(existing);
      } else {
        filtered.push({
          id: `legacy-${options.preserveType}`,
          name: options.preserveType,
          companyId: null,
          companyName: null,
          referenceCommissionRatePercent: null,
          active: false,
          createdAt: '',
        });
      }
    }
  }

  return filtered;
}

/**
 * Vérifie si un nom proche existe déjà dans le référentiel (sans jamais fusionner automatiquement).
 */
export function findSimilarCompanyNames(
  companies: InsuranceCompanyItem[],
  candidateName: string,
  excludeId?: string
): string[] {
  const clean = candidateName.trim().toLowerCase();
  if (clean.length < 3) return [];
  const firstToken = clean.split(/\s+/)[0];
  return companies
    .filter((c) => {
      if (excludeId && c.id === excludeId) return false;
      const target = c.name.trim().toLowerCase();
      if (target === clean) return false;
      return (
        target.includes(clean) ||
        clean.includes(target) ||
        (firstToken.length >= 3 && target.startsWith(firstToken))
      );
    })
    .map((c) => c.name);
}
