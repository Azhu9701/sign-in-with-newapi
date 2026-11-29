# Server Reference Implementation

适用于任意 **New API** 站点的零改核心参考适配层，提供两个规范端点：

- `GET /.well-known/newapi-auth.json` — SIWNA v0.1 发现文档
- `GET /siwna/token-info` — 透明电表（将 New API 原生 `/api/usage/token/` + `/api/status` 映射为标准化人民币/美元余额视图）

## 快速启动

```sh
PUBLIC_BASE=https://ai.example.com \
NEW_API_BASE=http://new-api:3000 \
PROVIDER_NAME="My New API" \
node server.mjs
```

配合 `nginx.snippet.conf` 将 `/.well-known/newapi-auth.json` 与 `/siwna/` 反向代理到该服务即可，无需改动 New API 镜像。
