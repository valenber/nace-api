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
}

function parseArgs(): Args {
  const args = process.argv.slice(2);
  let apiKey = '';
  let apiUrl = 'https://nace.codes';
  let runName = 'baseline';
  let filterCode: string | null = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--api-key' && args[i + 1]) {
      apiKey = args[++i];
    } else if (args[i] === '--api-url' && args[i + 1]) {
      apiUrl = args[++i];
    } else if (args[i] === '--run-name' && args[i + 1]) {
      runName = args[++i];
    } else if (args[i] === '--code' && args[i + 1]) {
      filterCode = args[++i];
    } else if (args[i] === '--help') {
      console.log(`Usage: npx ts-node scripts/run-classification-tests.ts [options]

Options:
  --api-key <key>   API key for authentication (required)
  --api-url <url>   API base URL (default: https://nace.codes)
  --run-name <name> Name for this test run (default: baseline)
  --code <code>     Run only test case with this expected code (e.g., 32.12)
  --help            Show this help message
`);
      process.exit(0);
    }
  }

  if (!apiKey) {
    console.error('Error: --api-key is required');
    process.exit(1);
  }

  return { apiKey, apiUrl, runName, filterCode };
}

function formatMatches(matches: ClassifyResponse['matches']): string {
  return matches.map((m) => `${m.code}:${m.confidence}`).join(', ');
}

async function classify(
  text: string,
  apiUrl: string,
  apiKey: string,
): Promise<ClassifyResponse> {
  const response = await fetch(`${apiUrl}/classify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ text }),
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
    return {
      top1Accuracy: round2((top1Count / results.length) * 100),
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
  const { apiKey, apiUrl, runName, filterCode } = parseArgs();

  const testFilePath = path.join(
    __dirname,
    '../docs/classification-benchmark.json',
  );
  const data: TestData = JSON.parse(fs.readFileSync(testFilePath, 'utf-8'));

  const testCases = filterCode
    ? data.testCases.filter((tc) => tc.expectedCode === filterCode)
    : data.testCases;

  if (filterCode && testCases.length === 0) {
    console.error(`No test case found with code: ${filterCode}`);
    process.exit(1);
  }

  console.log(`Running ${testCases.length} test case(s)...`);
  console.log(`Run name: ${runName}`);
  console.log(`API URL: ${apiUrl}\n`);

  for (const tc of testCases) {
    process.stdout.write(
      `Test ${tc.id.toString().padStart(2)}: ${tc.expectedCode} `,
    );

    // ensure run exists in results
    if (!tc.results[runName]) {
      tc.results[runName] = {
        verbose: { rank: 0, latency: 0, confidence: 0, confidenceSpread: 0 },
        concise: { rank: 0, latency: 0, confidence: 0, confidenceSpread: 0 },
      };
    }

    try {
      // test verbose description
      const verboseStart = performance.now();
      const verboseResult = await classify(tc.verbose, apiUrl, apiKey);
      const verboseLatency = Math.round(performance.now() - verboseStart);
      const verboseRank = findRank(verboseResult.matches, tc.expectedCode);
      const verboseConfidence = findConfidence(
        verboseResult.matches,
        tc.expectedCode,
      );
      const verboseSpread = calculateConfidenceSpread(
        verboseResult.matches,
        tc.expectedCode,
        verboseRank,
      );
      tc.results[runName].verbose = {
        rank: verboseRank,
        latency: verboseLatency,
        confidence: verboseConfidence,
        confidenceSpread: verboseSpread,
      };

      // test concise description
      const conciseStart = performance.now();
      const conciseResult = await classify(tc.concise, apiUrl, apiKey);
      const conciseLatency = Math.round(performance.now() - conciseStart);
      const conciseRank = findRank(conciseResult.matches, tc.expectedCode);
      const conciseConfidence = findConfidence(
        conciseResult.matches,
        tc.expectedCode,
      );
      const conciseSpread = calculateConfidenceSpread(
        conciseResult.matches,
        tc.expectedCode,
        conciseRank,
      );
      tc.results[runName].concise = {
        rank: conciseRank,
        latency: conciseLatency,
        confidence: conciseConfidence,
        confidenceSpread: conciseSpread,
      };

      const formatSpread = (spread: number) =>
        spread >= 0 ? `+${spread}` : `${spread}`;
      const verboseStatus =
        verboseRank === 1
          ? `✓ #1 (${verboseLatency}ms, ${formatSpread(verboseSpread)})`
          : `✗ #${verboseRank} (${verboseLatency}ms, ${formatSpread(verboseSpread)})`;
      const conciseStatus =
        conciseRank === 1
          ? `✓ #1 (${conciseLatency}ms, ${formatSpread(conciseSpread)})`
          : `✗ #${conciseRank} (${conciseLatency}ms, ${formatSpread(conciseSpread)})`;

      console.log(
        `| verbose: ${verboseStatus.padEnd(14)} | concise: ${conciseStatus}`,
      );

      if (verboseRank !== 1) {
        console.log(
          `    verbose returned: [${formatMatches(verboseResult.matches)}]`,
        );
      }
      if (conciseRank !== 1) {
        console.log(
          `    concise returned: [${formatMatches(conciseResult.matches)}]`,
        );
      }
    } catch (error) {
      console.log(
        `| ERROR: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }

    // write results after each test
    fs.writeFileSync(testFilePath, JSON.stringify(data, null, 2));
  }

  // calculate and store summary
  const summary = calculateRunSummary(testCases, runName);
  if (!data.summary) {
    data.summary = {};
  }
  data.summary[runName] = summary;
  fs.writeFileSync(testFilePath, JSON.stringify(data, null, 2));

  // print summary
  console.log('\n--- Summary ---');
  console.log(
    `Run: ${runName} | ${summary.totalCases} cases | ${summary.timestamp}`,
  );
  console.log(
    `Verbose: Top-1: ${summary.verbose.top1Accuracy}% | latency: ${summary.verbose.medianLatency}ms | confidence: ${summary.verbose.medianConfidence} | spread: ${summary.verbose.medianConfidenceSpread}`,
  );
  console.log(
    `Concise: Top-1: ${summary.concise.top1Accuracy}% | latency: ${summary.concise.medianLatency}ms | confidence: ${summary.concise.medianConfidence} | spread: ${summary.concise.medianConfidenceSpread}`,
  );
  console.log(`\nResults saved to ${testFilePath}`);
}

runTests().catch(console.error);
