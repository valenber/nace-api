import {
  flattenNaceData,
  getEmbeddingText,
  type NaceData,
  type FlattenedCode,
} from './nace-data.util';

const mockNaceData: NaceData = {
  A: {
    code: 'A',
    labels: { en: 'Agriculture', fr: 'Agriculture' },
    descriptions: {},
    divisions: {
      '01': {
        code: '01',
        labels: { en: 'Crop production' },
        descriptions: {},
        groups: {
          '01.1': {
            code: '01.1',
            labels: { en: 'Growing cereals' },
            descriptions: {},
            classes: {
              '01.11': {
                code: '01.11',
                labels: { en: 'Growing wheat' },
                descriptions: { en: 'Includes wheat and spelt' },
              },
              '01.12': {
                code: '01.12',
                labels: { en: 'Growing rice' },
                descriptions: {},
              },
            },
          },
        },
      },
    },
  },
  B: {
    code: 'B',
    labels: { en: 'Mining' },
    descriptions: {},
    divisions: {},
  },
};

describe('flattenNaceData', () => {
  it('flattens hierarchical data into flat array', () => {
    const result = flattenNaceData(mockNaceData);
    expect(result.length).toBe(6);
  });

  it('correctly identifies sections with null parent', () => {
    const result = flattenNaceData(mockNaceData);
    const sections = result.filter((c) => c.level === 'section');

    expect(sections.length).toBe(2);
    expect(sections[0].code).toBe('A');
    expect(sections[0].parentCode).toBeNull();
  });

  it('correctly sets parent references for divisions', () => {
    const result = flattenNaceData(mockNaceData);
    const division = result.find((c) => c.code === '01');

    expect(division?.level).toBe('division');
    expect(division?.parentCode).toBe('A');
  });

  it('correctly sets parent references for groups', () => {
    const result = flattenNaceData(mockNaceData);
    const group = result.find((c) => c.code === '01.1');

    expect(group?.level).toBe('group');
    expect(group?.parentCode).toBe('01');
  });

  it('correctly sets parent references for classes', () => {
    const result = flattenNaceData(mockNaceData);
    const naceClass = result.find((c) => c.code === '01.11');

    expect(naceClass?.level).toBe('class');
    expect(naceClass?.parentCode).toBe('01.1');
  });

  it('preserves labels as-is', () => {
    const result = flattenNaceData(mockNaceData);
    const sectionA = result.find((c) => c.code === 'A');

    expect(sectionA?.labels).toEqual({ en: 'Agriculture', fr: 'Agriculture' });
  });

  it('sets class descriptions to null when no external descriptions provided', () => {
    const result = flattenNaceData(mockNaceData);
    const class0111 = result.find((c) => c.code === '01.11');
    const class0112 = result.find((c) => c.code === '01.12');

    expect(class0111?.descriptions).toBeNull();
    expect(class0112?.descriptions).toBeNull();
  });

  it('uses external classDescriptions for class-level entries', () => {
    const classDescriptions = {
      '01.11': { en: 'Wheat cultivation', es: 'Cultivo de trigo' },
    };
    const result = flattenNaceData(mockNaceData, classDescriptions);
    const class0111 = result.find((c) => c.code === '01.11');
    const class0112 = result.find((c) => c.code === '01.12');

    expect(class0111?.descriptions).toEqual({
      en: 'Wheat cultivation',
      es: 'Cultivo de trigo',
    });
    expect(class0112?.descriptions).toBeNull();
  });

  it('handles sections with empty divisions', () => {
    const result = flattenNaceData(mockNaceData);
    const sectionB = result.find((c) => c.code === 'B');

    expect(sectionB).toBeDefined();
    expect(sectionB?.level).toBe('section');
  });

  it('includes ancestry labels for class level codes', () => {
    const result = flattenNaceData(mockNaceData);
    const class0111 = result.find((c) => c.code === '01.11');

    expect(class0111?.ancestry).toEqual({
      section: { en: 'Agriculture', fr: 'Agriculture' },
      division: { en: 'Crop production' },
      group: { en: 'Growing cereals' },
    });
  });

  it('does not include ancestry for non-class levels', () => {
    const result = flattenNaceData(mockNaceData);
    const section = result.find((c) => c.code === 'A');
    const division = result.find((c) => c.code === '01');
    const group = result.find((c) => c.code === '01.1');

    expect(section?.ancestry).toBeUndefined();
    expect(division?.ancestry).toBeUndefined();
    expect(group?.ancestry).toBeUndefined();
  });
});

describe('getEmbeddingText', () => {
  const classWithDescription: FlattenedCode = {
    code: '47.21',
    level: 'class',
    parentCode: '47.2',
    labels: { en: 'Retail sale of fruit and vegetables' },
    descriptions: { en: 'This class includes fresh and organic produce' },
    ancestry: {
      section: { en: 'Wholesale and retail trade' },
      division: { en: 'Retail trade' },
      group: { en: 'Retail sale of food' },
    },
  };

  const classWithoutDescription: FlattenedCode = {
    code: '47.22',
    level: 'class',
    parentCode: '47.2',
    labels: { en: 'Retail sale of meat' },
    descriptions: null,
    ancestry: {
      section: { en: 'Wholesale and retail trade' },
      division: { en: 'Retail trade' },
      group: { en: 'Retail sale of food' },
    },
  };

  it('builds text with label and description', () => {
    const result = getEmbeddingText(classWithDescription);

    expect(result).toBe(
      'retail sale of fruit and vegetables this class includes fresh and organic produce',
    );
  });

  it('builds text with label only when no description', () => {
    const result = getEmbeddingText(classWithoutDescription);

    expect(result).toBe('retail sale of meat');
  });
});
