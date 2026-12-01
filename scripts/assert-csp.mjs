import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const directive = (csp.match(/script-src[^;]*/) || [''])[0];
if (!directive || /unsafe-inline/.test(directive)) {
  console.error('script-src 不允许 unsafe-inline');
  process.exit(1);
}
// meta 无法执行以下指令；它们只能经响应头交付（Cloudflare Transform Rule）
if (/(frame-ancestors|sandbox|report-uri|report-to)/.test(csp)) {
  console.error('meta CSP 不得包含 frame-ancestors/sandbox/report-uri/report-to（meta 不可执行）');
  process.exit(1);
}
console.log('CSP script-src 断言通过:', directive.trim());