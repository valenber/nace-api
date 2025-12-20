export interface NaceClass {
  code: string;
  labels: Record<string, string>;
  descriptions: Record<string, string>;
}

export interface NaceGroup {
  code: string;
  labels: Record<string, string>;
  descriptions: Record<string, string>;
  classes: Record<string, NaceClass>;
}

export interface NaceDivision {
  code: string;
  labels: Record<string, string>;
  descriptions: Record<string, string>;
  groups: Record<string, NaceGroup>;
}

export interface NaceSection {
  code: string;
  labels: Record<string, string>;
  descriptions: Record<string, string>;
  divisions: Record<string, NaceDivision>;
}

export type NaceData = Record<string, NaceSection>;

export type NaceLevel = 'section' | 'division' | 'group' | 'class';

export interface FlattenedCode {
  code: string;
  level: NaceLevel;
  parentCode: string | null;
  labels: Record<string, string>;
  descriptions: Record<string, string> | null;
}

/**
 * Return the input map if it contains at least one key, otherwise return `null`.
 *
 * @param obj - A mapping of string keys to string values (e.g., localized labels or descriptions)
 * @returns The original `obj` when it has one or more keys, `null` when it is empty
 */
function nonEmptyOrNull(obj: Record<string, string>): Record<string, string> | null {
  return Object.keys(obj).length > 0 ? obj : null;
}

/**
 * Produce a flat list of NACE entries from hierarchical NaceData.
 *
 * Flattens sections, divisions, groups, and classes into a single array while preserving hierarchical order and parent relationships.
 *
 * @param data - Mapping of section keys to NaceSection objects; each section may contain divisions, groups, and classes.
 * @returns An array of FlattenedCode entries in hierarchical order (section → division → group → class). Each entry includes its `parentCode` (or `null` for sections) and `descriptions` which will be `null` when empty.
 */
export function flattenNaceData(data: NaceData): FlattenedCode[] {
  const result: FlattenedCode[] = [];

  for (const section of Object.values(data)) {
    result.push({
      code: section.code,
      level: 'section',
      parentCode: null,
      labels: section.labels,
      descriptions: nonEmptyOrNull(section.descriptions),
    });

    for (const division of Object.values(section.divisions)) {
      result.push({
        code: division.code,
        level: 'division',
        parentCode: section.code,
        labels: division.labels,
        descriptions: nonEmptyOrNull(division.descriptions),
      });

      for (const group of Object.values(division.groups)) {
        result.push({
          code: group.code,
          level: 'group',
          parentCode: division.code,
          labels: group.labels,
          descriptions: nonEmptyOrNull(group.descriptions),
        });

        for (const naceClass of Object.values(group.classes)) {
          result.push({
            code: naceClass.code,
            level: 'class',
            parentCode: group.code,
            labels: naceClass.labels,
            descriptions: nonEmptyOrNull(naceClass.descriptions),
          });
        }
      }
    }
  }

  return result;
}