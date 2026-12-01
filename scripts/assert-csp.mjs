import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const directive = (csp.match(/script-src[^;]*/) || [''])[0];
if (!directive || /unsafe-inline/.test(directive)) {
  console.error('script-src 不允许 unsafe-inline');
  process.exit(1);
}
console.log('CSP script-src 断言通过:', directive.trim());