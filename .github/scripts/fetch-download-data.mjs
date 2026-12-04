import { readFile, writeFile } from 'node:fs/promises';

const API_URL = 'https://api.scarf.sh/v2/packages/wcm-io/{packageId}/downloads-badge';

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5_000;

async function fetchDownloadsOnce(packageId) {
  const url = API_URL.replace('{packageId}', encodeURIComponent(packageId));
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  // release the connection, only the headers are needed
  await response.body?.cancel();
  const location = response.headers.get('location');
  if (!location) {
    throw new Error(`No redirect location for package ${packageId} (HTTP ${response.status})`);
  }
  const message = new URL(location).searchParams.get('message');
  if (!message) {
    throw new Error(`No "message" parameter in redirect location for package ${packageId}: ${location}`);
  }
  return message;
}

async function fetchDownloads(packageId, label) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchDownloadsOnce(packageId);
    } catch (error) {
      const reason = error.cause?.message ?? error.message;
      if (attempt >= MAX_ATTEMPTS) {
        throw new Error(`${label}: failed after ${attempt} attempt(s): ${reason}`, { cause: error });
      }
      console.log(`${label}: attempt ${attempt}/${MAX_ATTEMPTS} failed (${reason}), retrying in ${RETRY_DELAY_MS / 1000}s...`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

const OUTPUT_FILE = 'artifact-download-data.json';

const artifacts = JSON.parse(await readFile('artifacts.json', 'utf8'));

async function readPreviousEntries() {
  try {
    const previous = JSON.parse(await readFile(OUTPUT_FILE, 'utf8'));
    return new Map((previous.artifacts ?? []).map((entry) => [`${entry.groupId}:${entry.artifactId}`, entry]));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.log(`Unable to read previous ${OUTPUT_FILE}: ${error.message}`);
    }
    return new Map();
  }
}

const previousEntries = await readPreviousEntries();
const result = { artifacts: [] };

const formatDuration = (ms) => `${(ms / 1000).toFixed(2)}s`;

let totalMs = 0;
const failed = [];
for (const [index, { groupId, artifactId, packageId }] of artifacts.entries()) {
  const label = `[${index + 1}/${artifacts.length}] ${groupId}:${artifactId}`;
  console.log(`${label}: fetching download data (package ${packageId})...`);
  const start = performance.now();
  try {
    const downloads = await fetchDownloads(packageId, label);
    const durationMs = performance.now() - start;
    totalMs += durationMs;
    console.log(`${label}: ${downloads} (took ${formatDuration(durationMs)})`);
    result.artifacts.push({ groupId, artifactId, downloads, lastUpdated: new Date().toISOString() });
  } catch (error) {
    const durationMs = performance.now() - start;
    totalMs += durationMs;
    failed.push(`${groupId}:${artifactId}`);
    const previous = previousEntries.get(`${groupId}:${artifactId}`);
    console.log(`${error.message} (took ${formatDuration(durationMs)}), keeping previous value: ${previous?.downloads ?? 'none'}`);
    result.artifacts.push({
      groupId,
      artifactId,
      downloads: previous?.downloads ?? null,
      lastUpdated: previous?.lastUpdated ?? null,
    });
  }
}

await writeFile(OUTPUT_FILE, JSON.stringify(result, null, 2) + '\n');

const averageMs = artifacts.length > 0 ? totalMs / artifacts.length : 0;
console.log(`Fetched ${artifacts.length - failed.length}/${artifacts.length} artifact(s) successfully: total ${formatDuration(totalMs)}, average ${formatDuration(averageMs)} per call`);
if (failed.length > 0) {
  console.log(`Failed artifact(s): ${failed.join(', ')}`);
}
