import * as fs from 'fs';
import * as path from 'path';

interface ClassifyResponse {
  matches: Array<{
    code: string;
    label: string;
    confidence: number;
  }>;
}

interface TestResult {
  rank: number;
  latency: number;
  confidence: number;
  confidenceSpread: number;
}

interface TestCase {
  id: number;
  expectedCode: string;
  expectedLabel: string;
  verbose: string;
  concise: string;
  results: {
    [run: string]: {
      verbose: TestResult;
      concise: TestResult;
    };
  };
}

interface RunSummaryMetrics {
  top1Accuracy: number;
  top5Accuracy: number;
  medianLatency: number;
  medianConfidence: number;
  medianConfidenceSpread: number;
}

interface RunSummary {
  timestamp: string;
  totalCases: number;
  verbose: RunSummaryMetrics;
  concise: RunSummaryMetrics;
}

interface TestData {
  description: string;
  createdAt: string;
  summary?: { [run: string]: RunSummary };
  testCases: TestCase[];
}

interface Args {
  apiKey: string;
  apiUrl: string;
  runName: string;
  filterCode: string | null;
  language: string;
}

function parseArgs(): Args {
  const args = process.argv.slice(2);
  let apiKey = '';
  let apiUrl = 'https://nace.codes';
  let runName = 'baseline';
  let filterCode: string | null = null;
  let language = 'en';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--api-key' && args[i + 1]) {
      apiKey = args[++i];
    } else if (args[i] === '--api-url' && args[i + 1]) {
      apiUrl = args[++i];
    } else if (args[i] === '--run-name' && args[i + 1]) {
      runName = args[++i];
    } else if (args[i] === '--code' && args[i + 1]) {
      filterCode = args[++i];
    } else if (args[i] === '--language' && args[i + 1]) {
      language = args[++i];
    } else if (args[i] === '--help') {
      console.log(`Usage: npx ts-node scripts/run-classification-tests.ts [options]

Options:
  --api-key <key>   API key for authentication (required)
  --api-url <url>   API base URL (default: https://nace.codes)
  --run-name <name> Name for this test run (default: baseline)
  --code <code>     Run only test case with this expected code (e.g., 32.12)
  --language <code> Language of test data: en, es (default: en)
  --help            Show this help message
`);
      process.exit(0);
    }
  }

  if (!apiKey) {
    console.error('Error: --api-key is required');
    process.exit(1);
  }

  return { apiKey, apiUrl, runName, filterCode, language };
}

async function classify(
  text: string,
  apiUrl: string,
  apiKey: string,
  language: string = 'en',
): Promise<ClassifyResponse> {
  const response = await fetch(`${apiUrl}/classify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ text, language }),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

function findRank(
  matches: ClassifyResponse['matches'],
  expectedCode: string,
): number {
  const index = matches.findIndex((m) => m.code === expectedCode);
  return index === -1 ? 0 : index + 1;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function findConfidence(
  matches: ClassifyResponse['matches'],
  expectedCode: string,
): number {
  const match = matches.find((m) => m.code === expectedCode);
  return match ? round3(match.confidence) : 0;
}

function calculateConfidenceSpread(
  matches: ClassifyResponse['matches'],
  expectedCode: string,
  rank: number,
): number {
  if (matches.length < 2) return 0;

  const spread =
    rank === 1
      ? matches[0].confidence - matches[1].confidence
      : matches[0].confidence -
        (matches.find((m) => m.code === expectedCode)?.confidence ?? 0);

  return round3(spread);
}

async function runWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const currentIndex = index++;
      results[currentIndex] = await fn(items[currentIndex]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

function calculateRunSummary(
  testCases: TestCase[],
  runName: string,
): RunSummary {
  const verboseResults = testCases
    .map((tc) => tc.results[runName]?.verbose)
    .filter(Boolean);
  const conciseResults = testCases
    .map((tc) => tc.results[runName]?.concise)
    .filter(Boolean);

  const calcMetrics = (results: TestResult[]): RunSummaryMetrics => {
    const top1Count = results.filter((r) => r.rank === 1).length;
    const top5Count = results.filter((r) => r.rank >= 1 && r.rank <= 5).length;
    return {
      top1Accuracy: round2((top1Count / results.length) * 100),
      top5Accuracy: round2((top5Count / results.length) * 100),
      medianLatency: Math.round(median(results.map((r) => r.latency))),
      medianConfidence: round3(median(results.map((r) => r.confidence))),
      medianConfidenceSpread: round3(
        median(results.map((r) => r.confidenceSpread)),
      ),
    };
  };

  return {
    timestamp: new Date().toISOString(),
    totalCases: testCases.length,
    verbose: calcMetrics(verboseResults),
    concise: calcMetrics(conciseResults),
  };
}

async function runTests() {
  const { apiKey, apiUrl, runName, filterCode, language } = parseArgs();

  const benchmarkFile = `classification-benchmark-${language}.json`;
  const testFilePath = path.join(__dirname, '../docs', benchmarkFile);

  let data: TestData;
  try {
    data = JSON.parse(fs.readFileSync(testFilePath, 'utf-8'));
  } catch (error) {
    console.error(`Error reading benchmark file: ${error}`);
    process.exit(1);
  }

  const testCases = filterCode
    ? data.testCases.filter((tc) => tc.expectedCode === filterCode)
    : data.testCases;

  if (filterCode && testCases.length === 0) {
    console.error(`No test case found with code: ${filterCode}`);
    process.exit(1);
  }

  const CONCURRENCY = 8;
  console.log(
    `Running ${testCases.length} test case(s) with concurrency ${CONCURRENCY}...`,
  );
  console.log(`Run name: ${runName}`);
  console.log(`Language: ${language}`);
  console.log(`API URL: ${apiUrl}\n`);

  let completed = 0;
  const errors: Array<{ code: string; error: string }> = [];

  async function processTestCase(tc: TestCase): Promise<void> {
    if (!tc.results) {
      tc.results = {};
    }
    if (!tc.results?.[runName]) {
      tc.results[runName] = {
        verbose: { rank: 0, latency: 0, confidence: 0, confidenceSpread: 0 },
        concise: { rank: 0, latency: 0, confidence: 0, confidenceSpread: 0 },
      };
    }

    try {
      const verboseStart = performance.now();
      const verboseResult = await classify(
        tc.verbose,
        apiUrl,
        apiKey,
        language,
      );
      const verboseLatency = Math.round(performance.now() - verboseStart);
      const verboseRank = findRank(verboseResult.matches, tc.expectedCode);
      tc.results[runName].verbose = {
        rank: verboseRank,
        latency: verboseLatency,
        confidence: findConfidence(verboseResult.matches, tc.expectedCode),
        confidenceSpread: calculateConfidenceSpread(
          verboseResult.matches,
          tc.expectedCode,
          verboseRank,
        ),
      };

      const conciseStart = performance.now();
      const conciseResult = await classify(tc.concise, apiUrl, apiKey);
      const conciseLatency = Math.round(performance.now() - conciseStart);
      const conciseRank = findRank(conciseResult.matches, tc.expectedCode);
      tc.results[runName].concise = {
        rank: conciseRank,
        latency: conciseLatency,
        confidence: findConfidence(conciseResult.matches, tc.expectedCode),
        confidenceSpread: calculateConfidenceSpread(
          conciseResult.matches,
          tc.expectedCode,
          conciseRank,
        ),
      };
    } catch (error) {
      errors.push({
        code: tc.expectedCode,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    completed++;
    process.stdout.write(`\rProgress: ${completed}/${testCases.length}`);
  }

  await runWithConcurrency(testCases, processTestCase, CONCURRENCY);
  console.log('\n');

  if (errors.length > 0) {
    console.log('Errors:');
    errors.forEach((e) => console.log(`  ${e.code}: ${e.error}`));
    console.log('');
  }

  // save results
  fs.writeFileSync(testFilePath, JSON.stringify(data, null, 2));

  // calculate and store summary
  const summary = calculateRunSummary(testCases, runName);

  const summaryFile = 'classification-benchmark.summary.json';
  const summaryFilePath = path.join(__dirname, '../docs', summaryFile);

  let summaryData: Record<string, Record<string, RunSummary>>;
  try {
    summaryData = JSON.parse(fs.readFileSync(summaryFilePath, 'utf-8'));
  } catch (error) {
    console.error(`Error reading summary file: ${error}`);
    process.exit(1);
  }
  if (!summaryData[language]) {
    summaryData[language] = {};
  }
  summaryData[language][runName] = summary;
  fs.writeFileSync(summaryFilePath, JSON.stringify(summaryData, null, 2));

  // print summary
  console.log('\n--- Summary ---');
  console.log(
    `Run: ${runName} | ${summary.totalCases} cases | ${summary.timestamp}`,
  );
  console.log(
    `Verbose: Top-1: ${summary.verbose.top1Accuracy}% | Top-5: ${summary.verbose.top5Accuracy}% | latency: ${summary.verbose.medianLatency}ms | confidence: ${summary.verbose.medianConfidence}`,
  );
  console.log(
    `Concise: Top-1: ${summary.concise.top1Accuracy}% | Top-5: ${summary.concise.top5Accuracy}% | latency: ${summary.concise.medianLatency}ms | confidence: ${summary.concise.medianConfidence}`,
  );
  console.log(`\nResults saved to ${testFilePath}`);
}

runTests().catch(console.error);
