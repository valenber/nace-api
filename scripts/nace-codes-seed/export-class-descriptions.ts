import { readFileSync, writeFileSync } from 'fs';
import { flattenNaceData, type NaceData } from './nace-data.util';

async function main() {
  const jsonPath = 'docs/NACE-codes.v2.json';

  console.log(`Reading NACE data from ${jsonPath}...`);
  const rawData = readFileSync(jsonPath, 'utf-8');
  const data: NaceData = JSON.parse(rawData);

  console.log('Flattening hierarchy...');
  const allCodes = flattenNaceData(data);

  console.log('Filtering to class level records...');
  const classCodes = allCodes.filter((c) => c.level === 'class');

  console.log(`Found ${classCodes.length} class level records`);

  console.log('Extracting descriptions...');
  const descriptions: Record<string, { en: string }> = {};

  for (const code of classCodes) {
    const includes = code.descriptions?.includes;
    if (includes) {
      descriptions[code.code] = { en: includes };
    }
  }

  const outputPath = 'docs/nace-class-descriptions.json';
  console.log(
    `Found ${Object.keys(descriptions).length} records with includes descriptions`,
  );
  console.log(`Writing descriptions to ${outputPath}...`);
  writeFileSync(outputPath, JSON.stringify(descriptions, null, 2));

  console.log('Done!');
}

main().catch((error) => {
  console.error('Export failed:', error);
  process.exit(1);
});
