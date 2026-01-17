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

export interface AncestryLabels {
  section?: Record<string, string>;
  division?: Record<string, string>;
  group?: Record<string, string>;
}

export interface FlattenedCode {
  code: string;
  level: NaceLevel;
  parentCode: string | null;
  labels: Record<string, string>;
  descriptions: Record<string, string> | null;
  ancestry?: AncestryLabels;
}

function nonEmptyOrNull(
  obj: Record<string, string>,
): Record<string, string> | null {
  return Object.keys(obj).length > 0 ? obj : null;
}
export function normalizeText(input: string): string {
  return input
    .normalize('NFC') // Unicode canonical form
    .toLowerCase() // Case folding
    .replace(/[“”„‟]/g, '"') // Normalize quotes
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—−]/g, '-') // Normalize dashes
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim(); // Trim edges
}

export function getEmbeddingText(code: FlattenedCode): string {
  const label = code.labels.en;
  const desc = code.descriptions?.en;

  if (desc) {
    return normalizeText(`${label}\n\n${desc}`);
  }

  return normalizeText(label);
}

export function getEmbeddingTextForLanguage(
  code: FlattenedCode,
  language: string,
): string {
  const label = code.labels[language] ?? code.labels.en;
  const desc = code.descriptions?.[language] ?? code.descriptions?.en;

  if (desc) {
    return normalizeText(`${label}\n\n${desc}`);
  }

  return normalizeText(label);
}

export function flattenNaceData(
  data: NaceData,
  classDescriptions?: Record<string, Record<string, string>>,
): FlattenedCode[] {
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
            descriptions: classDescriptions?.[naceClass.code] ?? null,
            ancestry: {
              section: section.labels,
              division: division.labels,
              group: group.labels,
            },
          });
        }
      }
    }
  }

  return result;
}
