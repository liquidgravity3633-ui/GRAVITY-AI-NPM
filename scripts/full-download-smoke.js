'use strict';

const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { downloadOfficialApp, isValidWindowsExecutable } = require('../lib/installer');

async function main() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'gravity-ai-installer-smoke-'));
  const previousLocalAppData = process.env.LOCALAPPDATA;
  process.env.LOCALAPPDATA = tempRoot;

  try {
    console.log('Downloading the official GRAVITY AI Windows installer into a temporary test folder...');
    const result = await downloadOfficialApp();
    const expectedRoot = path.resolve(tempRoot) + path.sep;
    const actualPath = path.resolve(result.path);

    if (!actualPath.startsWith(expectedRoot)) {
      throw new Error('The installer wrote outside the temporary smoke-test folder.');
    }

    const stats = await fs.stat(actualPath);
    if (!stats.isFile() || stats.size < 2 || stats.size > 1024 * 1024 * 1024) {
      throw new Error('The downloaded installer has an invalid file size.');
    }

    if (!(await isValidWindowsExecutable(actualPath))) {
      throw new Error('The downloaded file does not have a Windows MZ executable header.');
    }

    const hash = crypto.createHash('sha256');
    const file = await fs.open(actualPath, 'r');
    try {
      const stream = file.createReadStream({ autoClose: false });
      for await (const chunk of stream) hash.update(chunk);
    } finally {
      await file.close();
    }

    console.log('RESULT: Full download completed successfully.');
    console.log('File name: ' + result.fileName);
    console.log('File size: ' + stats.size + ' bytes');
    console.log('SHA-256: ' + hash.digest('hex'));
    console.log('MZ header: verified');

    try {
      const signatureOutput = execFileSync('powershell.exe', [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$signature = Get-AuthenticodeSignature -LiteralPath $env:GRAVITY_INSTALLER_PATH; $subject = if ($signature.SignerCertificate) { $signature.SignerCertificate.Subject } else { '' }; [Console]::Out.WriteLine($signature.Status.ToString() + '|' + $subject)"
      ], {
        encoding: 'utf8',
        env: { ...process.env, GRAVITY_INSTALLER_PATH: actualPath }
      }).trim();
      const separator = signatureOutput.indexOf('|');
      const signatureStatus = separator >= 0 ? signatureOutput.slice(0, separator) : signatureOutput;
      const signerSubject = separator >= 0 ? signatureOutput.slice(separator + 1) : '';
      console.log('Authenticode status: ' + (signatureStatus || 'unknown'));
      console.log('Signer: ' + (signerSubject || 'none'));
    } catch (error) {
      const firstLine = String(error.message || error).split(/\\r?\\n/)[0];
      console.log('Authenticode status: NOT VERIFIED (' + firstLine + ')');
    }
    console.log('Execution: skipped; the downloaded application was not launched.');
  } finally {
    if (previousLocalAppData === undefined) {
      delete process.env.LOCALAPPDATA;
    } else {
      process.env.LOCALAPPDATA = previousLocalAppData;
    }
    await fs.rm(tempRoot, { recursive: true, force: true });
    console.log('Temporary installer test folder removed.');
  }
}

main().catch((error) => {
  console.error('Windows installer smoke test failed: ' + error.message);
  process.exitCode = 1;
});
