<div align="center">

<img src="assets/banner.png" alt="Sign in with New API" width="720"/>

# Sign in with New API (SIWNA)

[![Release](https://img.shields.io/github/v/release/Azhu9701/sign-in-with-newapi?color=37E3B5&label=%E7%89%88%E6%9C%AC)](https://github.com/Azhu9701/sign-in-with-newapi/releases) [![SPEC v0.2](https://img.shields.io/badge/SPEC-v0.2-37E3B5)](./SPEC.md) [![License: MIT](https://img.shields.io/badge/License-MIT-37E3B5)](./LICENSE) [![参考站](https://img.shields.io/badge/%E5%8F%82%E8%80%83%E7%AB%99-ai.caileme.top-0A0F0E)](https://ai.caileme.top)

</div>

面向 **New API**（及兼容 OpenAI 协议的中转站）的开放应用授权规范与全平台接入套件。

让桌面工具、CLI、本地 Agent、手机 App、浏览器插件不再要求用户手动复制 `sk-...` 密钥——点击 **「使用 New API 站点登录」**，用户在浏览器里定好额度阀门、有效期和模型范围，点一下同意即可安全直连，删令牌即刻 401 失效。

> 首个生产参考实现：[采了么](https://ai.caileme.top) × QS668 鸿蒙录音卡客户端。

## 为什么做 SIWNA（对标 OpenAI SIWC）

| 维度 | OpenAI Sign in with ChatGPT (SIWC) | Sign in with New API (SIWNA) |
| --- | --- | --- |
| 计费归属 | 扣用户 ChatGPT 会员配额 | 扣用户在任意 New API 站点的余额，按令牌记账 |
| 能力限制 | 阉割生图/语音/嵌入/加速档位 | 不人为阉割，由用户在授权页自选分组与模型白名单 |
| 余额与用量可见 | 第三方查额度返回 401（盲盒电表） | 规范内置 `token_info` 查询，App 可直接展示剩余额度 |
| 额度阀门 | 后台设置每周百分比 | 授权时直接指定金额上限 + 过期时间，用完即停 |
| 站点改造成本 | 仅限 OpenAI 官方 | **Profile A 零改 New API 核心**即可上线；Profile B 支持标准 PKCE |
| 生态锁定 | 仅 ChatGPT | 任何 New API / One API 兼容站点通过 `/.well-known/newapi-auth.json` 自动发现 |

## 快速开始

### 站点侧（New API 站长）

把 `server-reference/` 适配层挂到 New API 旁边，配上 `/.well-known/newapi-auth.json` 与 `/siwna/*` 转发即可——零改 New API 核心，详见 [server-reference/README.md](./server-reference/README.md)。

### 客户端侧（应用开发者）

```js
import { discover, loginWithLoopback, getTokenInfo, verifyRevocation } from '@siwna/client';

const site = await discover('https://ai.caileme.top');
const { api_key } = await loginWithLoopback(site, { app_name: 'DemoCLI', onAuthorizeUrl: (url) => open(url) });
const info = await getTokenInfo(site, api_key);   // 剩余额度 / 有效期，展示在设置页
```

撤销后用 `verifyRevocation()` 实弹校验，当场拿到 401 才算数（SPEC §7.2）。

多端接入片段（鸿蒙 / iOS / Android / 浏览器扩展）见 [PLATFORMS.md](./PLATFORMS.md)。

## 仓库结构

```text
sign-in-with-newapi/
├── SPEC.md                        # SIWNA v0.2 协议规范（可见性契约 + 双向撤回 + 撤销实弹验证）
├── PLATFORMS.md                   # 全平台适配指南（7 类终端 + 安全存储约定）
├── packages/
│   ├── ts/                        # @siwna/client 零依赖 TypeScript/Node 客户端（含测试）
│   └── python/                    # siwna-client 零依赖 Python 客户端（含测试）
├── server-reference/              # 零改 New API 核心的独立参考适配层 + Nginx 片段
└── examples/
    ├── cli-node/                  # Node.js CLI Loopback 演示
    ├── harmony-arkts/             # 鸿蒙 HarmonyOS ArkTS 接入片段
    ├── ios-swift/                 # iOS / macOS ASWebAuthenticationSession 示例
    ├── android-kotlin/            # Android Chrome Custom Tabs 示例
    └── browser-extension/         # Chrome/Edge/Firefox WebExtension 示例
```

## 本地测试

```sh
# TypeScript / Node.js 客户端
npm test --prefix packages/ts

# Python 客户端
PYTHONPATH=packages/python python3 -m unittest discover -s packages/python/tests -v
```

## 路线图

- [x] 生产验证 Profile A（采了么 `/authorize?app=qs668` + 鸿蒙端 `openLink` 深链回填）
- [x] 起草 SIWNA v0.1 规范与 7 类平台适配矩阵
- [x] 采了么服务端补齐 `/.well-known/newapi-auth.json` 与 `/siwna/token-info`
- [x] 零依赖 TypeScript / Python 客户端 SDK 与多端示例
- [x] 落地 Profile B（采了么已上线 OAuth 2.0 + PKCE `S256` 一次性授权码换令牌与 `loopback` 回调）
- [x] SPEC v0.2：授权可见性契约、双向撤回（`self_revoke_endpoint`）、撤销实弹验证（`verifyRevocation`）
- [ ] 发布 npm `@siwna/client` 与 PyPI `siwna-client`

## 赞助 / Sponsors

<a href="https://ai.caileme.top">
  <img src="assets/sponsors/caileme-banner-github-1200x200-dark.png" alt="采了么" width="600"/>
</a>

<img src="assets/sponsors/jushen-banner-github-1200x200-dark.png" alt="聚身之家" width="600"/>

- [采了么](https://ai.caileme.top) —— New API 系 AI 中转站，SIWNA 首个生产参考站。
- **聚身之家**（衢州聚身机器人）—— 机器人采购、选型与供应链服务。

## License

MIT
