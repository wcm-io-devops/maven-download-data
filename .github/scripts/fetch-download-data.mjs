import { readFile, writeFile } from 'node:fs/promises';

const API_URL = 'https://api.scarf.sh/v2/packages/wcm-io/{packageId}/downloads-badge';

async function fetchDownloads(packageId) {
  const url = API_URL.replace('{packageId}', encodeURIComponent(packageId));
  const response = await fetch(url, { redirect: 'manual' });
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

const artifacts = JSON.parse(await readFile('artifacts.json', 'utf8'));

const result = {
  timestamp: new Date().toISOString(),
  artifacts: [],
};

for (const { groupId, artifactId, packageId } of artifacts) {
  const downloads = await fetchDownloads(packageId);
  console.log(`${groupId}:${artifactId} -> ${downloads}`);
  result.artifacts.push({ groupId, artifactId, downloads });
}

await writeFile('artifact-download-data.json', JSON.stringify(result, null, 2) + '\n');
