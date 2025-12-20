import { flattenNaceData, type NaceData } from './nace-data.util';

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

  it('sets descriptions to object when non-empty', () => {
    const result = flattenNaceData(mockNaceData);
    const class0111 = result.find((c) => c.code === '01.11');

    expect(class0111?.descriptions).toEqual({ en: 'Includes wheat and spelt' });
  });

  it('sets descriptions to null when empty', () => {
    const result = flattenNaceData(mockNaceData);
    const class0112 = result.find((c) => c.code === '01.12');

    expect(class0112?.descriptions).toBeNull();
  });

  it('handles sections with empty divisions', () => {
    const result = flattenNaceData(mockNaceData);
    const sectionB = result.find((c) => c.code === 'B');

    expect(sectionB).toBeDefined();
    expect(sectionB?.level).toBe('section');
  });
});
