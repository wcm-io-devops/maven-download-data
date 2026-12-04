# maven-download-data

Collects monthly download numbers for Maven artifacts from [Scarf](https://scarf.sh) and stores them in a JSON file that can be used for [shields.io dynamic JSON badges](https://shields.io/badges/dynamic-json-badge).

## How it works

The GitHub Action [Update download data](.github/workflows/update-download-data.yml) runs weekly (Monday 04:00 UTC) or manually via "Run workflow":

1. [fetch-download-data.mjs](.github/scripts/fetch-download-data.mjs) reads [artifacts.json](artifacts.json) and calls the Scarf downloads badge API for each `packageId`:
   `https://api.scarf.sh/v2/packages/wcm-io/{packageId}/downloads-badge`
2. The API responds with a redirect to a shields.io badge; the `message` parameter of the redirect location contains the download number (e.g. `469K/month`).
3. The results are written to `artifact-download-data.json`, which is committed to the repository and published via GitHub Pages at https://devops.wcm.io/maven-download-data/artifact-download-data.json.

Each request times out after 30 seconds and is retried up to 3 times. If an artifact still fails, the previous value from the existing JSON file is kept, and the other artifacts are processed as usual.

To add an artifact, add an entry with `groupId`, `artifactId` and the Scarf `packageId` to [artifacts.json](artifacts.json).

## Output format

The JSON file is keyed by `groupId:artifactId`:

```json
{
  "io.wcm:io.wcm.testing.aem-mock.core": {
    "downloads": "101K/month",
    "lastUpdated": "2026-12-04T16:03:27.371Z"
  }
}
```

## Shields.io badge example

Use the [dynamic JSON badge](https://shields.io/badges/dynamic-json-badge) with:

* `url`: `https://devops.wcm.io/maven-download-data/artifact-download-data.json`
* `query`: `$['io.wcm:io.wcm.testing.aem-mock.core'].downloads` (bracket notation is required as the key contains dots)
* `label`: e.g. `downloads`

Both `url` and `query` have to be URL-encoded:

```
https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdevops.wcm.io%2Fmaven-download-data%2Fartifact-download-data.json&query=%24%5B'io.wcm%3Aio.wcm.testing.aem-mock.core'%5D.downloads&label=downloads
```

Markdown:

```markdown
![Maven Downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdevops.wcm.io%2Fmaven-download-data%2Fartifact-download-data.json&query=%24%5B'io.wcm%3Aio.wcm.testing.aem-mock.core'%5D.downloads&label=downloads)
```

Result:

![Maven Downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fdevops.wcm.io%2Fmaven-download-data%2Fartifact-download-data.json&query=%24%5B'io.wcm%3Aio.wcm.testing.aem-mock.core'%5D.downloads&label=downloads)