'use strict';

const { OFFICIAL_PAGE, extractExecutableUrl } = require('../lib/installer');

async function checkOfficialDownloadPage() {
  console.log('\n[Release check] Official Windows download page');
  try {
    const response = await fetch(OFFICIAL_PAGE, {
      headers: { 'user-agent': 'GRAVITY-AI-release-readiness-check/1.0.0' },
      signal: AbortSignal.timeout(20000)
    });
    console.log('HTTP status: ' + response.status);
    if (!response.ok) {
      console.log('RESULT: NOT VERIFIED — official page did not return a successful response.');
      return;
    }

    const html = await response.text();
    console.log('HTML bytes: ' + Buffer.byteLength(html));
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
    console.log('Page title: ' + (title || 'not found'));
    const scriptSources = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
    console.log('Script files: ' + scriptSources.length);
    for (const src of scriptSources.slice(0, 8)) console.log('  script: ' + src);
    const downloadContexts = [...html.matchAll(/.{0,100}(?:download|installer|windows|setup|\.exe).{0,160}/gi)]
      .map((m) => m[0].replace(/\s+/g, ' '));
    console.log('Download-related HTML snippets: ' + downloadContexts.length);
    for (const snippet of downloadContexts.slice(0, 12)) console.log('  ' + snippet);
    try {
      const url = extractExecutableUrl(html, OFFICIAL_PAGE);
      console.log('RESULT: Found one unambiguous HTTPS EXE link on the official host.');
      console.log('Installer URL: ' + url);
    } catch (error) {
      console.log('RESULT: NOT VERIFIED — ' + error.message);
      const matches = [...html.matchAll(/https?:[^\s"'<>]+\.exe(?:\?[^\s"'<>]*)?/gi)]
        .map((match) => match[0].replace(/&amp;/g, '&'));
      console.log('Other visible EXE-like URLs in raw HTML: ' + matches.length);
      for (const match of matches.slice(0, 5)) console.log('  ' + match);
    }
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — request failed: ' + error.message);
  }
}

async function checkNpmName() {
  console.log('\n[Release check] npm package name: gravity-ai');
  try {
    const response = await fetch('https://registry.npmjs.org/gravity-ai', {
      headers: { accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(15000)
    });
    if (response.status === 404) {
      console.log('RESULT: No package metadata currently exists for gravity-ai (potentially available).');
      console.log('This does not prove the name is publishable or owned by the maintainer.');
      return;
    }
    if (response.ok) {
      const metadata = await response.json();
      console.log('RESULT: NAME IS ALREADY REGISTERED — ' + (metadata.name || 'name unavailable'));
      console.log('Latest version: ' + (metadata['dist-tags']?.latest || 'none published'));
      console.log('Description: ' + (metadata.description || 'none'));
      console.log('Repository: ' + (metadata.repository?.url || 'not listed'));
      console.log('Maintainers: ' + ((metadata.maintainers || []).map((item) => item.username).join(', ') || 'not listed'));
      console.log('Created: ' + (metadata.time?.created || 'not listed'));
      return;
    }
    console.log('RESULT: NOT VERIFIED — registry returned HTTP ' + response.status + '.');
  } catch (error) {
    console.log('RESULT: NOT VERIFIED — registry request failed: ' + error.message);
  }
}

(async () => {
  await checkOfficialDownloadPage();
  await checkNpmName();
})();
