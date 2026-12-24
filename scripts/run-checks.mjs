import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const libDir = join(process.cwd(), 'src', 'lib');
const checks = readdirSync(libDir)
	.filter((f) => f.endsWith('.check.ts'))
	.sort();

if (!checks.length) {
	console.log('No *.check.ts files found.');
	process.exit(0);
}

let failed = 0;
for (const file of checks) {
	const fullPath = join(libDir, file);
	const res = spawnSync(process.execPath, ['--experimental-strip-types', fullPath], {
		stdio: 'inherit'
	});
	if (res.status === 0) {
		console.log(`PASS ${file}`);
	} else {
		console.error(`FAIL ${file} (exit ${res.status ?? 1})`);
		failed++;
	}
}

if (failed > 0) {
	console.error(`\n${failed}/${checks.length} check(s) failed.`);
	process.exit(1);
}
console.log(`\nAll ${checks.length} check(s) passed.`);
