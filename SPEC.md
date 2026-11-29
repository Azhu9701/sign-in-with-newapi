# Sign in with New API (SIWNA) 规范草案 v0.2

> 状态：**Draft v0.1**（2026-11-29）  
> 参考实现：采了么（`https://ai.caileme.top`）× QS668 客户端

---

## 1. 目标与边界

SIWNA 定义一套轻量、开放的浏览器授权协议，让任意第三方客户端（CLI、桌面软件、手机 App、浏览器插件、本地 Web 工具）能够引导用户登录其信任的 **New API** 站点，签发一枚**受限、可限额、可随时撤销**的 `sk-...` 令牌，并在不暴露主账号凭据的前提下代表用户调用 OpenAI/Anthropic 兼容 API。

**核心原则**：
- **用户掌控阀门**：额度上限、有效期、分组与模型白名单由用户在站点授权页确认，而非客户端单方面决定。
- **计费归属清晰**：令牌挂在用户名下，直接扣用户余额，账单按令牌区分；在站点删除或停用令牌后，客户端调用立即返回 `401`。
- **渐进式采纳**：支持「零改 New API 核心」的 Profile A（今日可上线）与标准 PKCE 的 Profile B（高安全模式）。
- **不造新推理协议**：拿到令牌后直接走标准 `/v1/chat/completions`、`/v1/responses` 等既有接口。
- **不强制注册中心**：本地开源工具与个人客户端可通过声明式参数发起授权（由站点策略决定是否允许未预注册应用）。

---

## 2. 站点自动发现（Discovery）

支持 SIWNA 的站点 **SHOULD** 在根域名提供公开只读发现文档：

```http
GET /.well-known/newapi-auth.json
```

响应示例（`application/json`，`Cache-Control: public, max-age=300`）：

```json
{
  "spec_version": "0.1",
  "provider_name": "采了么",
  "issuer": "https://ai.caileme.top",
  "api_base": "https://ai.caileme.top/v1",
  "authorization_endpoint": "https://ai.caileme.top/authorize",
  "token_endpoint": "https://ai.caileme.top/siwna/token",
  "token_info_endpoint": "https://ai.caileme.top/siwna/token-info",
  "manage_tokens_url": "https://ai.caileme.top/keys",
  "self_revoke_endpoint": "https://ai.caileme.top/siwna/self-revoke",
  "profiles_supported": ["lite", "pkce"],
  "code_challenge_methods_supported": ["S256"],
  "transports_supported": ["loopback", "deep_link", "web_message", "manual_copy"],
  "currency": "CNY"
}
```

- 若站点仅实现 Profile A（`lite`），`token_endpoint` 可省略。
- 客户端只需让用户选择或输入站点域名（如 `ai.caileme.top`），即可拉取发现文档完成配置，无需硬编码路径。

---

## 3. 两种兼容档位（Profiles）

### 3.1 Profile A：`lite`（轻量直传，零改 New API 核心）

适用于站点快速上线，只需一个前端授权页 + New API 现有建令牌接口（或轻量扩展包装层）：
1. 客户端打开系统浏览器访问 `{authorization_endpoint}`。
2. 用户登录站点，确认应用名、模型范围、额度上限与到期时间，点击「同意」。
3. 站点创建受限令牌，直接通过回调（或页面展示 + 一键复制）把 `sk-...` 交回客户端。
4. 密钥仅展示/回传这一次，客户端持久化到本机安全存储。

### 3.2 Profile B：`pkce`（标准 OAuth 2.0 + PKCE `S256`，推荐用于生产级多端生态）

解决 Profile A 中 `sk-...` 出现在浏览器历史、剪贴板或系统 Intent 日志的泄露风险：
1. 客户端本地生成随机 `code_verifier`（43–128 字符）及 `code_challenge = BASE64URL(SHA256(code_verifier))`。
2. 客户端打开浏览器访问 `{authorization_endpoint}`，附带 `code_challenge`、`code_challenge_method=S256`、`state`、`redirect_uri`。
3. 用户同意后，站点签发受限令牌并将其与一次性 `code`（有效期 ≤ 60 秒，单次有效）绑定，重定向回 `redirect_uri?code=...&state=...`。
4. 客户端在后台直接调用 `POST {token_endpoint}`，提交 `code` + `code_verifier` + `redirect_uri`，换取完整 `sk-...` 密钥与 `api_base`。

---

## 4. 授权请求参数

```http
GET {authorization_endpoint}?...
```

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `app` | 二选一 | 站点预注册应用标识（如 `qs668`），服务端可据此加载默认名称、回调白名单与默认额度 |
| `app_name` | 二选一 | 未预注册本地工具的可读名称（≤ 40 字符）；站点授权页须显著标注「未验证的本地应用」 |
| `redirect_uri` | 条件必填 | 回调地址；`manual_copy` 模式可省略。站点必须严格校验协议与白名单（见第 8 节） |
| `state` | 强烈推荐 | 客户端生成的防 CSRF 随机串（16–128 字符），回调时原样返回 |
| `profile` | 可选 | `pkce` 或 `lite`；省略时由站点按是否携带 `code_challenge` 自动判定 |
| `code_challenge` | Profile B 必填 | PKCE `S256` 挑战值（43 字符 Base64URL） |
| `code_challenge_method` | Profile B 必填 | 固定为 `S256`（禁止 `plain`） |
| `default_quota` | 可选 | 客户端建议的额度上限数值（按站点 `currency` 计），用户可在授权页任意修改 |
| `expires_in_days` | 可选 | 建议有效期天数（如 `365`），用户可修改 |
| `models` | 可选 | 逗号分隔的建议模型白名单，留空表示分组内全部模型 |
| `group` | 可选 | 建议分组，默认 `default` |

---

## 5. 回调与传输方式（全平台覆盖）

客户端按运行环境选择最合适的回调通道；所有平台都 **SHOULD** 保留「手动复制粘贴密钥」作为终极回退。

| 传输通道 | 适用平台 | `redirect_uri` 形态 | 回传载荷 |
| --- | --- | --- | --- |
| `loopback` | CLI、本地 Agent、Electron/Tauri/原生桌面端 | `http://127.0.0.1:<ephemeral_port>/callback` 或 `http://[::1]:<port>/callback` | Profile B: `?code=...&state=...`<br>Profile A: 表单 POST 到 loopback 或 `?sk=...&state=...` |
| `deep_link` | 鸿蒙 HarmonyOS、iOS、Android、Flutter/RN、桌面端 | 自定义 Scheme（如 `qs668://caileme/authorized`）或 App Link / Universal Link（`https://app.example/callback`） | Profile B: `?code=...&state=...`<br>Profile A: `?sk=...&state=...`（建议用 `#sk=...` 减少日志留痕） |
| `web_message` | 浏览器扩展、本地 Web UI、SPA | 弹窗模式 `redirect_uri` 为同源/扩展回调页，或 `window.opener.postMessage` | `{ type: "siwna:callback", code / key, state, api_base }` |
| `manual_copy` | 无浏览器环境（SSH 远程、Docker 容器、兜底回退） | 省略 | 授权页展示一次性密钥与「复制密钥」按钮，用户粘贴回客户端 |

### 5.1 Profile B 换取令牌接口

```http
POST {token_endpoint}
Content-Type: application/json

{
  "grant_type": "authorization_code",
  "code": "...",
  "code_verifier": "...",
  "redirect_uri": "http://127.0.0.1:54321/callback"
}
```

成功响应（`200 OK`，`Cache-Control: no-store`）：

```json
{
  "api_key": "sk-...",
  "api_base": "https://ai.caileme.top/v1",
  "token_name": "QS668 专用 Key",
  "group": "default",
  "currency": "CNY",
  "unlimited_quota": false,
  "remaining_quota": 30.0,
  "expires_at": 1827402003,
  "models": []
}
```

---

## 6. 透明电表：授权可见性契约

针对 OpenAI SIWC「第三方查额度直接 401（盲盒电表）」的痛点，SIWNA 定义只读令牌自查接口（仅凭该令牌自身鉴权，不暴露用户其他令牌或账单明细）：

```http
GET {token_info_endpoint}
Authorization: Bearer sk-...
```

响应（`200 OK`）：

```json
{
  "status": "active",
  "token_name": "QS668 专用 Key",
  "group": "default",
  "currency": "CNY",
  "unlimited_quota": false,
  "remaining_quota": 28.45,
  "used_quota": 1.55,
  "expires_at": 1827402003,
  "models": [],
  "manage_url": "https://ai.caileme.top/keys"
}
```

> 注：New API 现已内置 `GET /api/usage/token/`，站点可直接包装或映射到 `token_info_endpoint`。
>
> **授权可见性（防单向门）**：授权页上填写的额度上限与有效期是**用户的钱**，不能只存在站长后台。站点 **SHOULD** 在签发响应（Profile B 的 exchange 响应）与 `token_info` 中都携带 `remaining_quota` / `expires_at`；客户端在完成授权后 **MUST** 立即调用一次 `token_info` 并把**额度上限、剩余额度、有效期**展示在设置页或关于页（如「剩余 ¥28.45 · 2027-11-29 到期」），并提供进入 `manage_tokens_url` 的入口。只发不看的授权是单向门，不算完成。

---

## 7. 撤销与错误语义

### 7.1 双向撤回

撤销入口必须是双向的，站点与客户端各留一条：

1. **站点侧（必填）**：`manage_tokens_url`（密钥管理页）**必须**出现在发现文档中，且页面支持删除/停用任一令牌。客户端 **MUST** 在设置页展示「管理 / 撤销授权」入口，直接打开 `manage_tokens_url`。
2. **应用内撤回（推荐）**：站点 **SHOULD** 在发现文档中提供 `self_revoke_endpoint`（v0.2 新增，可选字段），允许**仅凭该令牌自身**发起撤回确认。为防令牌泄露后被静默删除，推荐流程：客户端 `POST {self_revoke_endpoint}`（Bearer sk-...）→ 站点返回一个**绑定该令牌、一次性、≤5 分钟有效**的浏览器确认页 → 用户在已登录的浏览器里点确认 → 令牌删除。撤回确认页 **MUST** 复用站点登录态，不得出现任何输入密码的表单。
3. 客户端 UI **MUST NOT** 在未经验证的情况下宣称「已撤销」——见 7.2。

### 7.2 撤销验证（实弹校验，MUST）

「站点说停了」不等于「真的停了」。撤销操作完成后，客户端 **MUST** 用该令牌发起一次**真实 API 请求**（推荐 `GET token_info_endpoint`，缓存友好且零计费），**当场验证返回 `401`**：

- 收到 `401` → 撤销确认，清除本地密钥，UI 才能显示「已撤销」。
- 仍返回 `200` → 撤销未生效，**MUST** 提示用户「撤销失败，请稍后在密钥管理页重试」，不得清密钥、不得假装成功。
- `token_info` 响应 **MUST** 设置 `Cache-Control: no-store`；客户端探测时也应绕过本地 HTTP 缓存，防止陈旧缓存掩盖撤销事实。

SDK 直接提供现成校验：TypeScript `verifyRevocation()` / Python `verify_revocation()`，返回 `{ revoked, status }`，UI 只需根据结果渲染。

| 场景 | HTTP 状态码 | 客户端建议行为 |
| --- | --- | --- |
| 令牌被用户删除或停用 | `401` | 清除或标记本地密钥失效，引导用户点「重新授权」 |
| 令牌到期 | `401` | 提示「授权已过期」，一键重新发起授权 |
| 令牌额度用尽 / 用户余额不足 | `402` 或 `429` | 提示额度不足，给出 `manage_tokens_url` 供用户调高上限或充值 |
| 请求的模型不在白名单内 | `403` | 提示模型未授权，引导切模型或重新授权 |
| 同名应用重复授权（站点策略禁止重名） | `409` | 提示先在密钥列表删除旧密钥，或由站点自动带日期后缀/支持轮换 |

---

## 8. 安全基线

1. **严格校验 `redirect_uri`**：
   - 仅允许：① 预注册应用的精确白名单 URI；② `http://127.0.0.1:<port>/...` 与 `http://[::1]:<port>/...`（仅限环回地址，禁止 `localhost` DNS 劫持或公网明文 HTTP）；③ 浏览器扩展专属回调域（如 `https://<ext-id>.chromiumapp.org/`）。
   - 禁止任意开放重定向（Open Redirect）。
2. **防 CSRF**：客户端 **MUST** 校验回调里的 `state` 与发起时一致。
3. **防密钥泄露**：
   - 生产多端生态 **SHOULD** 优先使用 Profile B（PKCE），避免 `sk-` 落入浏览器历史与系统 URL 日志。
   - 站点授权页 **MUST** 设置 `Referrer-Policy: no-referrer` 与 `Cache-Control: no-store`。
   - 客户端 **MUST** 使用系统安全存储（macOS Keychain / Windows Credential Manager / Linux Secret Service / HarmonyOS Asset Store / iOS Keychain / Android EncryptedSharedPreferences），不把密钥写进明文日志。
4. **本地工具 vs 云端商业 SaaS 边界**：
   - 站点策略可默认放行 `loopback` 与已验证移动客户端；对公网 Web 回调（`https://` 第三方域名）建议要求显式白名单审核，防止恶意网页钓鱼套取用户余额。
