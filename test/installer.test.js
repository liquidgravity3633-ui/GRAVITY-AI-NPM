'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractExecutableUrl, isAllowedDownloadUrl } = require('../lib/installer');

test('finds an absolute HTTPS EXE link', () => {
  const html = '<a href="https://gravity-windows.vercel.app/files/Gravity-AI.exe">Download</a>';
  assert.equal(
    extractExecutableUrl(html),
    'https://gravity-windows.vercel.app/files/Gravity-AI.exe'
  );
});

test('resolves a relative EXE link against the official page', () => {
  const html = '<a href="/downloads/Gravity-AI.exe">Download</a>';
  assert.equal(
    extractExecutableUrl(html),
    'https://gravity-windows.vercel.app/downloads/Gravity-AI.exe'
  );
});

test('rejects non-HTTPS executable links', () => {
  const html = '<a href="http://example.com/Gravity-AI.exe">Download</a>';
  assert.throws(() => extractExecutableUrl(html), /No direct .exe download link/);
});

test('refuses to guess when multiple EXE links are present', () => {
  const html = '<a href="/x86.exe">x86</a><a href="/x64.exe">x64</a>';
  assert.throws(() => extractExecutableUrl(html), /multiple EXE downloads/);
});


test('allows only HTTPS EXE downloads on the official host', () => {
  assert.equal(isAllowedDownloadUrl('https://gravity-windows.vercel.app/files/Gravity-AI.exe'), true);
  assert.equal(isAllowedDownloadUrl('http://gravity-windows.vercel.app/files/Gravity-AI.exe'), false);
  assert.equal(isAllowedDownloadUrl('https://example.com/Gravity-AI.exe'), false);
  assert.equal(isAllowedDownloadUrl('https://gravity-windows.vercel.app/files/page.html'), false);
});
