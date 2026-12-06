import { execFileSync } from 'node:child_process';
const npm = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(npm, ['prisma', 'generate'], { stdio: 'inherit' });
// An unmerged preview must not migrate a shared database automatically.
// Opt in only after DATABASE_URL has been set to a dedicated preview database.
if (process.env.VERCEL_ENV !== 'preview' || process.env.APPLY_PREVIEW_MIGRATIONS === '1') {
  execFileSync(npm, ['prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
} else {
  console.log('Preview migrations skipped. Use a dedicated database and set APPLY_PREVIEW_MIGRATIONS=1 to test schema changes.');
}
execFileSync(npm, ['next', 'build'], { stdio: 'inherit' });
