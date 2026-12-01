import fs from 'node:fs';

const toml = fs.readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
const csp = (toml.match(/Content-Security-Policy = "([^"]+)"/) || [])[1] || '';
const directive = (csp.match(/script-src[^;]*/) || [''])[0];
if (!directive || /unsafe-inline/.test(directive)) {
  console.error('script-src 不允许 unsafe-inline');
  process.exit(1);
}
console.log('CSP script-src 断言通过:', directive.trim());