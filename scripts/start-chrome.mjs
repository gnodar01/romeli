// `npm run start:chrome`: web-ext in a fresh temporary Chrome profile, using Chrome for Testing
// (found by harness/lib.mjs: newest in ~/.cache/puppeteer, or $CHROME). Branded Chrome refuses to load
// unpacked extensions from the command line, so it's not an option anyway.
import { spawn } from 'node:child_process';
import { chromePath } from '../harness/lib.mjs';

const args = ['web-ext', 'run', '-t', 'chromium', '--source-dir', 'dist/chrome', '--chromium-binary', chromePath(), ...process.argv.slice(2)];
spawn('npx', args, { stdio: 'inherit' }).on('exit', (code) => process.exit(code ?? 1));
