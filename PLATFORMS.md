# SIWNA 全平台适配指南（PLATFORMS）

本文给出各终端平台接入 **Sign in with New API (SIWNA)** 的标准通道、安全存储方案与最小接入代码，确保任何平台都能在 10 分钟内完成「一键授权 + 手动填密钥回退」。

## 平台适配总览

| 平台 | 推荐回调通道 | 唤起浏览器方式 | 系统安全存储 | 备注 |
| --- | --- | --- | --- | --- |
| **CLI / 本地 Agent** | `loopback`（`127.0.0.1` 随机端口）+ `manual_copy` | `open` / `xdg-open` / `start` | Keychain / Credential Manager / `0600` 凭据文件 | SSH 无桌面环境自动降级为打印授权链接 + 粘贴密钥 |
| **桌面端（Electron / Tauri / macOS / Windows / Linux）** | `loopback`（首选）或自定义 Scheme `deep_link` | `shell.openExternal` / 系统浏览器 | macOS Keychain / Windows DPAPI / libsecret | 切勿用内置 WebView，必须用系统浏览器复用登录态 |
| **鸿蒙 HarmonyOS** | `deep_link`（自定义 Scheme / App Linking） | `UIAbilityContext.openLink` | Asset Store Kit（`@kit.AssetStoreKit`）或应用沙箱私有文件 | 需在 `module.json5` 的 `skills` 中声明 `browsable` + `uris` |
| **iOS / macOS (Swift)** | `deep_link`（`ASWebAuthenticationSession`） | `ASWebAuthenticationSession` | Keychain Services | 原生免注册全局 Scheme 冲突，支持自动关闭授权弹窗 |
| **Android (Kotlin)** | `deep_link`（Custom Tabs + App Links / Scheme） | Chrome Custom Tabs (`CustomTabsIntent`) | Android Keystore + EncryptedSharedPreferences | 避免 `WebView`；支持 `singleTask` 的 `onNewIntent` |
| **浏览器扩展（Chrome / Edge / Firefox）** | `web_message` / `chrome.identity.launchWebAuthFlow` | `launchWebAuthFlow` | `chrome.storage.local`（按扩展隔离） | 回调域为 `https://<ext-id>.chromiumapp.org/` |
| **Web 应用 / 本地 Web UI** | `web_message`（弹窗 `postMessage`）或同源重定向 | `window.open` 弹窗 | 内存 / 加密 Session（本地工具可存后端配置） | 公网 Web 域名需经站点白名单审核，防钓鱼 |

---

## 1. CLI 与本地 Agent（Node.js / Python / Go / Rust）

**推荐流**：临时监听 `http://127.0.0.1:0/callback`（系统分配空闲端口，只绑 `127.0.0.1` 不暴露局域网）→ 打开浏览器 → 收到回调后立刻关闭本地 HTTP 服务。

```ts
// 最小 TypeScript 示例（Profile B / 兼容 Profile A）
import http from 'node:http';
import crypto from 'node:crypto';

const state = crypto.randomBytes(16).toString('hex');
const verifier = crypto.randomBytes(32).toString('base64url');
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

const server = http.createServer((req, res) => {
  const url = new URL(req.url!, 'http://127.0.0.1');
  if (url.pathname !== '/callback') return res.writeHead(404).end();
  if (url.searchParams.get('state') !== state) return res.writeHead(400).end('state mismatch');
  const code = url.searchParams.get('code'); // Profile B
  const sk = url.searchParams.get('sk');     // Profile A
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<h3>授权完成，可以关闭此页面返回终端。</h3>');
  server.close();
  // Profile B: POST token_endpoint 换取 api_key；Profile A: 直接保存 sk
});

server.listen(0, '127.0.0.1', () => {
  const { port } = server.address() as { port: number };
  const redirectUri = `http://127.0.0.1:${port}/callback`;
  const authUrl = `https://ai.caileme.top/authorize?app_name=MyCLI&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&code_challenge=${challenge}&code_challenge_method=S256`;
  // 用系统命令打开 authUrl，并在终端打印链接供无头环境手动打开
});
```

**无浏览器环境（SSH / 容器）**：检测到无 `DISPLAY` / 非本地终端时，直接打印 `https://<site>/authorize?app_name=...`（省略 `redirect_uri`），提示用户在手机或本地电脑浏览器打开并复制密钥贴回终端。

---

## 2. 桌面端（Electron / Tauri / Wails / Qt）

- **首选 `loopback`**：无需向操作系统注册自定义协议，开发态与打包态行为完全一致，不存在多版本抢占 Scheme 的问题。
- **备选 `deep_link`**：已注册协议（如 `myapp://`）的应用可直接接系统回调。
- **硬约束**：一律调系统默认浏览器打开授权页（如 Electron `shell.openExternal`、Tauri `opener.openUrl`），**禁止**在内置 `BrowserWindow` / `WebView` 里要求用户输入站点密码或短信验证码。

---

## 3. 鸿蒙 HarmonyOS（ArkTS，已生产验证）

1. **`module.json5`** 在主 `UIAbility` 的 `skills` 中增加深链声明：

```json5
{
  "entities": ["entity.system.browsable"],
  "actions": ["ohos.want.action.view"],
  "uris": [{ "scheme": "qs668", "host": "caileme" }]
}
```

2. **拉起系统浏览器**：

```ts
const ctx = getContext(this) as common.UIAbilityContext;
ctx.openLink('https://ai.caileme.top/authorize?app=qs668');
```

3. **`EntryAbility.ets`** 在 `onCreate`（冷启动）与 `onNewWant` / `onNewIntent`（热拉起）中解析回调 URI，落盘并通过 `AppStorage` 通知页面刷新。
4. **安全存储建议**：MVP 可存应用私有沙箱；正式版建议迁移到 `@kit.AssetStoreKit`。

---

## 4. iOS / iPadOS / macOS（Swift）

使用系统原生的 `ASWebAuthenticationSession`：自动共享 Safari 登录态，授权完成后自动关闭弹窗并将回调 URL 交给 App，无需在全局暴露敏感 Scheme。

```swift
import AuthenticationServices

let authURL = URL(string: "https://ai.caileme.top/authorize?app=myapp&redirect_uri=myapp://callback&state=...")!
let session = ASWebAuthenticationSession(url: authURL, callbackURLScheme: "myapp") { callbackURL, error in
    guard let url = callbackURL else { return }
    // 校验 state；Profile B 调 token_endpoint 换取 api_key，Profile A 读取 sk，存入 Keychain
}
session.presentationContextProvider = self
session.start()
```

---

## 5. Android（Kotlin）

使用 **Chrome Custom Tabs**（不要用 `WebView`）拉起授权页；在 `AndroidManifest.xml` 中为回调 Activity 声明 `intent-filter`（生产推荐 HTTPS App Links，开发/轻应用可用自定义 Scheme）：

```xml
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="myapp" android:host="callback" />
</intent-filter>
```

拉起浏览器：

```kotlin
val intent = CustomTabsIntent.Builder().build()
intent.launchUrl(context, Uri.parse("https://ai.caileme.top/authorize?app=myapp&redirect_uri=myapp://callback&state=..."))
```

密钥落盘使用 `EncryptedSharedPreferences`（底层由 Android Keystore 托管）。

---

## 6. 浏览器扩展（Chrome / Edge / Firefox）

使用标准 WebExtensions 授权 API，无需申请宽泛主机权限：

```js
const redirectUri = chrome.identity.getRedirectURL('siwna');
// 形如 https://<extension-id>.chromiumapp.org/siwna
const authUrl = `https://ai.caileme.top/authorize?app_name=MyExt&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&code_challenge=${challenge}&code_challenge_method=S256`;

chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true }, (callbackUrl) => {
  if (!callbackUrl) return;
  const params = new URL(callbackUrl).searchParams;
  // 校验 state -> 换取 api_key -> 存入 chrome.storage.local
});
```

---

## 7. Web 应用 / 本地 Web UI（SPA）

- **本地 Web UI**（如跑在 `http://127.0.0.1:3000` 的本地工具）：同 CLI，优先走本地后端的 `loopback` 回调，密钥只存在本地后端，不暴露到浏览器 `localStorage`。
- **纯前端 SPA**：用 `window.open` 打开站点授权页，站点在用户同意后通过 `window.opener.postMessage({ type: 'siwna:callback', code, state }, allowedOrigin)` 回传；仅对站点白名单内的可信 `origin` 开放。

---

## 8. 所有平台共同的 UI 约定

1. **主入口**：「用采了么 / New API 站点一键授权」（支持用户切换任意兼容站点域名）。
2. **回退入口**：永远保留「手动填入 `sk-` 密钥」折叠区，确保深链失败或受限网络下仍可用。
3. **状态透明（SPEC §6）**：接通后**必须**调一次 `token_info` 并展示剩余额度与有效期（如「剩余 ¥28.45 · 2027-11-29 到期」），附「管理 / 撤销授权」外链（指向 `manage_tokens_url`）；站点提供 `self_revoke_endpoint` 时加「从应用内撤销」入口。
4. **401 优雅降级**：接口返回 `401` 时明确提示「授权已撤销或过期」，一键重新走授权流。
5. **撤销实弹验证（SPEC §7.2，必须）**：用户执行撤销后，客户端调 `verifyRevocation()`（TS）/ `verify_revocation()`（Python）发一次真实请求，**当场确认 401** 后才允许显示「已撤销」并清除本地密钥；仍返回 200 则提示撤销失败，不得清密钥。
