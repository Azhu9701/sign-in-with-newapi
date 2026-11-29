import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { discover, createPkce, buildAuthorizeUrl, getTokenInfo, verifyRevocation, loginWithLoopback } from '../src/index.mjs';

test('discover + PKCE loopback flow + token_info end-to-end', async () => {
  const issued = new Map();
  const mockKey = 'sk-' + 'siwna_test_key_0123456789';
  const provider = http.createServer(async (req, res) => {
    const u = new URL(req.url, `http://127.0.0.1:${provider.address().port}`);
    const origin = u.origin;
    if (u.pathname === '/.well-known/newapi-auth.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        spec_version: '0.1',
        provider_name: 'MockNewAPI',
        issuer: origin,
        api_base: origin + '/v1',
        authorization_endpoint: origin + '/authorize',
        token_endpoint: origin + '/siwna/token',
        token_info_endpoint: origin + '/siwna/token-info',
        manage_tokens_url: origin + '/keys',
        profiles_supported: ['lite', 'pkce'],
        currency: 'CNY',
      }));
    }
    if (u.pathname === '/siwna/token' && req.method === 'POST') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      const rec = issued.get(body.code);
      const expected = crypto.createHash('sha256').update(body.code_verifier).digest('base64url');
      if (!rec || rec.challenge !== expected || rec.redirectUri !== body.redirect_uri) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ code: 'invalid_grant', message: 'PKCE failed' }));
      }
      issued.delete(body.code);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ api_key: mockKey, api_base: origin + '/v1', token_name: 'Demo', currency: 'CNY', remaining_quota: 30 }));
    }
    if (u.pathname === '/siwna/token-info') {
      if (req.headers.authorization !== 'Bearer ' + mockKey) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ code: 'token_invalid', message: 'revoked' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'active', token_name: 'Demo', group: 'default', currency: 'CNY', unlimited_quota: false, remaining_quota: 29.5, used_quota: 0.5, expires_at: null, models: [] }));
    }
    res.writeHead(404).end();
  });

  await new Promise(r => provider.listen(0, '127.0.0.1', r));
  try {
    const site = `http://127.0.0.1:${provider.address().port}`;
    const doc = await discover(site);
    assert.equal(doc.spec_version, '0.1');

    const pkce = createPkce();
    assert.equal(pkce.codeChallengeMethod, 'S256');
    const sampleUrl = buildAuthorizeUrl(doc, { appName: 'DemoCLI', defaultQuota: 30, models: ['gpt-4o'] });
    assert.match(sampleUrl, /app_name=DemoCLI/);
    assert.match(sampleUrl, /models=gpt-4o/);

    const result = await loginWithLoopback(doc, {
      appName: 'DemoCLI',
      defaultQuota: 30,
      onAuthorizeUrl: async (authUrl) => {
        const parsed = new URL(authUrl);
        const code = 'code_once_123';
        issued.set(code, {
          challenge: parsed.searchParams.get('code_challenge'),
          redirectUri: parsed.searchParams.get('redirect_uri'),
        });
        const cb = new URL(parsed.searchParams.get('redirect_uri'));
        cb.searchParams.set('code', code);
        cb.searchParams.set('state', parsed.searchParams.get('state'));
        const r = await fetch(cb);
        assert.equal(r.status, 200);
      },
    });
    assert.equal(result.api_key, mockKey);

    const info = await getTokenInfo(doc, result.api_key);
    assert.equal(info.status, 'active');
    assert.equal(info.remaining_quota, 29.5);

    await assert.rejects(getTokenInfo(doc, 'sk-revoked-000000000'), e => e.status === 401);
    // SPEC §7.2 撤销实弹校验：撤销后探测必须当场 401
    const revoked = await verifyRevocation(doc, 'sk-revoked-000000000');
    assert.equal(revoked.revoked, true);
    assert.equal(revoked.status, 401);
    const alive = await verifyRevocation(doc, mockKey);
    assert.equal(alive.revoked, false);
    assert.equal(alive.status, 200);
  } finally {
    provider.close();
  }
});
