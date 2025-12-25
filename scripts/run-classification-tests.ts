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
  confidence: number | null;
  duration: number | null;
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

interface TestData {
  description: string;
  createdAt: string;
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
  let apiUrl = 'http://localhost:3000';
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
  --api-url <url>   API base URL (default: http://localhost:3000)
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

function findExpectedCode(
  matches: ClassifyResponse['matches'],
  expectedCode: string,
): number | null {
  const match = matches.find((m) => m.code === expectedCode);
  return match ? match.confidence : null;
}

async function runTests() {
  const { apiKey, apiUrl, runName, filterCode } = parseArgs();

  const testFilePath = path.join(
    __dirname,
    '../docs/classification-test-cases.json',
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

  let verboseHits = 0;
  let conciseHits = 0;
  const verboseTimes: number[] = [];
  const conciseTimes: number[] = [];

  for (const tc of testCases) {
    process.stdout.write(
      `Test ${tc.id.toString().padStart(2)}: ${tc.expectedCode} `,
    );

    // ensure run exists in results
    if (!tc.results[runName]) {
      tc.results[runName] = {
        verbose: { confidence: null, duration: null },
        concise: { confidence: null, duration: null },
      };
    }

    try {
      // test verbose description
      const verboseStart = performance.now();
      const verboseResult = await classify(tc.verbose, apiUrl, apiKey);
      const verboseDuration = Math.round(performance.now() - verboseStart);
      const verboseConfidence = findExpectedCode(
        verboseResult.matches,
        tc.expectedCode,
      );
      tc.results[runName].verbose = {
        confidence: verboseConfidence,
        duration: verboseDuration,
      };

      // test concise description
      const conciseStart = performance.now();
      const conciseResult = await classify(tc.concise, apiUrl, apiKey);
      const conciseDuration = Math.round(performance.now() - conciseStart);
      const conciseConfidence = findExpectedCode(
        conciseResult.matches,
        tc.expectedCode,
      );
      tc.results[runName].concise = {
        confidence: conciseConfidence,
        duration: conciseDuration,
      };

      const verboseIsTop =
        verboseResult.matches[0]?.code === tc.expectedCode;
      const conciseIsTop =
        conciseResult.matches[0]?.code === tc.expectedCode;

      const verboseStatus =
        verboseConfidence !== null
          ? `✓ ${verboseConfidence} (${verboseDuration}ms)`
          : `✗ (${verboseDuration}ms)`;
      const conciseStatus =
        conciseConfidence !== null
          ? `✓ ${conciseConfidence} (${conciseDuration}ms)`
          : `✗ (${conciseDuration}ms)`;

      if (verboseConfidence !== null) verboseHits++;
      if (conciseConfidence !== null) conciseHits++;
      verboseTimes.push(verboseDuration);
      conciseTimes.push(conciseDuration);

      console.log(
        `| verbose: ${verboseStatus.padEnd(18)} | concise: ${conciseStatus}`,
      );

      if (!verboseIsTop) {
        console.log(`    verbose returned: [${formatMatches(verboseResult.matches)}]`);
      }
      if (!conciseIsTop) {
        console.log(`    concise returned: [${formatMatches(conciseResult.matches)}]`);
      }
    } catch (error) {
      console.log(
        `| ERROR: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }

    // write results after each test
    fs.writeFileSync(testFilePath, JSON.stringify(data, null, 2));
  }

  // summary
  const total = testCases.length;
  const avgVerbose =
    verboseTimes.length > 0
      ? Math.round(verboseTimes.reduce((a, b) => a + b, 0) / verboseTimes.length)
      : 0;
  const avgConcise =
    conciseTimes.length > 0
      ? Math.round(conciseTimes.reduce((a, b) => a + b, 0) / conciseTimes.length)
      : 0;

  console.log('\n--- Summary ---');
  console.log(
    `Verbose: ${verboseHits}/${total} (${((verboseHits / total) * 100).toFixed(1)}%) avg: ${avgVerbose}ms`,
  );
  console.log(
    `Concise: ${conciseHits}/${total} (${((conciseHits / total) * 100).toFixed(1)}%) avg: ${avgConcise}ms`,
  );
  console.log(`\nResults saved to ${testFilePath}`);
}

runTests().catch(console.error);
