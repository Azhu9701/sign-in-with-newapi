import http from 'node:http';

const PORT = Number(process.env.PORT || 18490);
const PUBLIC_BASE = (process.env.PUBLIC_BASE || 'https://ai.example.com').replace(/\/+$/, '');
const NEW_API_BASE = (process.env.NEW_API_BASE || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const PROVIDER_NAME = process.env.PROVIDER_NAME || 'New API';
const CURRENCY = process.env.CURRENCY || 'CNY';

export function discoveryDocument() {
  return {
    spec_version: '0.1',
    provider_name: PROVIDER_NAME,
    issuer: PUBLIC_BASE,
    api_base: `${PUBLIC_BASE}/v1`,
    authorization_endpoint: `${PUBLIC_BASE}/authorize`,
    token_info_endpoint: `${PUBLIC_BASE}/siwna/token-info`,
    manage_tokens_url: `${PUBLIC_BASE}/token`,
    profiles_supported: ['lite'],
    transports_supported: ['loopback', 'deep_link', 'manual_copy'],
    currency: CURRENCY,
  };
}

function quotaToAmount(quota, status) {
  const unit = Number(status?.quota_per_unit || 500000);
  const rate = Number(status?.usd_exchange_rate || 1);
  return Number(((Number(quota || 0) / unit) * rate).toFixed(6));
}

function parseModels(enabled, raw) {
  if (!enabled || !raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map(s => s.trim()).filter(Boolean);
  if (typeof raw === 'object') return Object.entries(raw).filter(([, v]) => Boolean(v)).map(([k]) => k);
  return [];
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/.well-known/newapi-auth.json' && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    });
    return res.end(req.method === 'HEAD' ? undefined : JSON.stringify(discoveryDocument()));
  }
  if (url.pathname === '/siwna/token-info' && req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization',
      'Access-Control-Max-Age': '600',
    });
    return res.end();
  }
  if (url.pathname === '/siwna/token-info' && req.method === 'GET') {
    const auth = (req.headers.authorization || '').trim();
    if (!/^Bearer sk-[A-Za-z0-9_-]{8,512}$/.test(auth)) {
      return sendJson(res, 401, { code: 'token_invalid', message: '令牌无效或缺失' });
    }
    try {
      const [usageRes, statusRes] = await Promise.all([
        fetch(`${NEW_API_BASE}/api/usage/token/`, { headers: { Authorization: auth }, signal: AbortSignal.timeout(10000) }),
        fetch(`${NEW_API_BASE}/api/status`, { signal: AbortSignal.timeout(10000) }),
      ]);
      if (usageRes.status === 401 || usageRes.status === 403) {
        return sendJson(res, 401, { code: 'token_invalid', message: '令牌无效、已过期或已撤销' });
      }
      const usage = await usageRes.json();
      const status = await statusRes.json();
      const d = usage?.data;
      if (!usageRes.ok || !d) return sendJson(res, 502, { code: 'upstream_error', message: '无法读取令牌信息' });
      const expiresAt = Number.isSafeInteger(d.expires_at) && d.expires_at > 0 ? d.expires_at : null;
      const expired = expiresAt !== null && expiresAt <= Math.floor(Date.now() / 1000);
      const unlimited = Boolean(d.unlimited_quota);
      return sendJson(res, 200, {
        status: expired ? 'expired' : 'active',
        token_name: typeof d.name === 'string' ? d.name : '',
        group: typeof d.group === 'string' && d.group ? d.group : 'default',
        currency: CURRENCY,
        unlimited_quota: unlimited,
        remaining_quota: unlimited ? null : quotaToAmount(d.total_available, status?.data),
        used_quota: quotaToAmount(d.total_used, status?.data),
        expires_at: expiresAt,
        models: parseModels(d.model_limits_enabled, d.model_limits),
        manage_url: `${PUBLIC_BASE}/token`,
      });
    } catch {
      return sendJson(res, 503, { code: 'upstream_unavailable', message: '上游服务暂不可用' });
    }
  }
  sendJson(res, 404, { code: 'not_found', message: 'Not Found' });
});

if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`SIWNA reference adapter listening on http://127.0.0.1:${PORT}`);
  });
}
