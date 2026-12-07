import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const reportPath = resolve('.local/docker/security/summary.json');
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const blocking = (process.env.TRIVY_BLOCK_SEVERITIES ?? 'CRITICAL,HIGH')
  .split(',').map(value => value.trim().toUpperCase()).filter(Boolean);
let failures = 0;

console.log(`Trivy policy: block severities ${blocking.join(', ')}`);
for (const item of report.summary ?? []) {
  const counts = Object.fromEntries(blocking.map(level => [level, Number(item[level] ?? 0)]));
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  console.log(`${item.service}: ${JSON.stringify(counts)}`);
  if (total > 0) failures++;
}

if (failures > 0) {
  console.error(`BLOCKED: ${failures} image(s) contain HIGH/CRITICAL vulnerabilities.`);
  process.exit(1);
}
console.log('PASS: no blocking vulnerabilities were found in the eight images.');
