import { execFile } from 'node:child_process';
import { discover, getTokenInfo, loginWithLoopback } from '../../packages/ts/src/index.mjs';

const site = process.argv[2] || 'https://ai.caileme.top';
const doc = await discover(site);
console.log(`已发现站点：${doc.provider_name || doc.issuer} (SIWNA ${doc.spec_version})`);

const openBrowser = (url) => {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  execFile(cmd, args, () => {});
};

const result = await loginWithLoopback(doc, {
  appName: 'SIWNA-CLI-Demo',
  defaultQuota: 20,
  onAuthorizeUrl: (authUrl) => {
    console.log('请在浏览器完成授权：', authUrl);
    openBrowser(authUrl);
  },
});

console.log('授权成功，API Base:', result.api_base);
if (doc.token_info_endpoint) {
  const info = await getTokenInfo(doc, result.api_key);
  console.log('令牌状态:', info);
}
