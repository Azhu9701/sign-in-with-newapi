# B 站投稿材料 — Sign in with New API (SIWNA) 开源发布

## 推荐标题（任选一条）

1. **彻底告别手动复制 sk- API Key！我开源了 Sign in with New API：对标 OpenAI SIWC，全平台 10 分钟直连**
2. **OpenAI 刚推 Sign in with ChatGPT，我顺手给 New API 生态开源了一套无阉割版（SIWNA v0.1）**

## 分区建议

- 科技 → 计算机技术（或 软件应用）

## 标签（Tags）

`开源项目` `AI工具` `NewAPI` `OpenAI` `程序员` `API` `独立开发` `OAuth` `鸿蒙`

## 视频简介

每次接一个新的 AI 工具、CLI 或手机 App，都要去后台建令牌、复制那一长串 sk- 密钥，还担心失控刷爆余额？

OpenAI 刚开源了 Sign in with ChatGPT (SIWC)，但阉割了生图/语音/加速档位，连第三方查余额都会直接返回 401（盲盒电表）。

今天我正式用 MIT 协议开源 **Sign in with New API (SIWNA) v0.1** —— 面向所有 New API / 兼容中转站的开放应用授权规范与全平台接入套件：

✅ **零阉割**：不砍生图/语音/模型能力，用户在授权页自选分组与模型白名单
✅ **自带额度阀门**：授权时直接定金额上限 + 过期时间，删令牌立刻 401 失效
✅ **透明电表**：内置 `/siwna/token-info`，客户端随时查剩余额度与用量
✅ **零改 New API 核心**：支持 Profile A 轻量上线 & Profile B 标准 OAuth 2.0 + PKCE (S256)
✅ **7 端全适配**：CLI / 桌面端 / 鸿蒙 HarmonyOS / iOS / Android / 浏览器扩展 / Web，内置零依赖 TypeScript & Python SDK

🔗 **GitHub 开源仓库（求 Star！）**：https://github.com/Azhu9701/sign-in-with-newapi
🔗 **首个线上参考实现（采了么）**：https://ai.caileme.top
🔗 **发现文档实测**：https://ai.caileme.top/.well-known/newapi-auth.json

一行命令即可在终端体验完整 PKCE 授权流：
`node examples/cli-node/index.mjs https://ai.caileme.top`

欢迎各位中转站站长和开发者提 Issue / PR，一起把手动填 API Key 送进历史！

## 置顶评论模板

开源地址：https://github.com/Azhu9701/sign-in-with-newapi （MIT 协议，欢迎 Star ⭐）
线上参考站：https://ai.caileme.top（已经支持 Profile B PKCE + 透明电表，可以直接拿仓库里的 CLI Demo 跑通）
你是站长还是客户端开发者？最想先看到哪个语言/框架的 SDK，评论区告诉我！
