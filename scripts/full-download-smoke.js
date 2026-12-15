'use strict';

const crypto = require('node:crypto');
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
