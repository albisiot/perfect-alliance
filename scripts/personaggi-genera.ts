/**
 * Rifà da capo i pezzi dei personaggi di Cinema 3.0 (D-110): Blender li modella, poi si impacchettano per il gioco.
 *
 *   npm run personaggi:genera                 tutto
 *   npm run personaggi:genera -- capelli      solo gli script indicati (corpo, capelli, vestiti…)
 *
 * Blender si cerca in PATH, nella variabile BLENDER e nelle cartelle solite di Windows, macOS e Linux.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, 'personaggi');
/** Gli script in ordine: il corpo viene prima, perché gli altri pezzi ci si modellano sopra. */
const STEPS = ['corpo', 'corpo_ombre', 'corpo', ...readdirSync(HERE).filter((f) => f.endsWith('.py')).map((f) => f.slice(0, -3)).filter((f) => !['corpo', 'corpo_ombre', 'comune', 'forme', 'trame', 'stoffa'].includes(f)).sort()];

function blender(): string {
  const windows = 'C:\\Program Files\\Blender Foundation';
  const found = [process.env.BLENDER, ...(existsSync(windows) ? readdirSync(windows).sort().reverse().map((d) => join(windows, d, 'blender.exe')) : []), '/Applications/Blender.app/Contents/MacOS/Blender'];
  return found.find((p) => p && existsSync(p)) ?? 'blender';
}

const wanted = process.argv.slice(2);
const exe = blender();
for (const step of STEPS) {
  if (wanted.length && !wanted.includes(step)) continue;
  console.log(`— ${step}`);
  const { status, error } = spawnSync(exe, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', join(HERE, `${step}.py`)], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (error || status) { console.error(`Lo script ${step} si è fermato. Serve Blender 5 o successivo.`); process.exit(1); }
}
spawnSync('npx', ['tsx', join(import.meta.dirname, 'personaggi-impacca.ts')], { stdio: 'inherit', shell: true });
