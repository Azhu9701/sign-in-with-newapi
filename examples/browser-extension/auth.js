// Chrome / Edge / Firefox WebExtension (Manifest V3) 示例
export async function signInWithNewApi(siteOrigin, appName) {
  const doc = await fetch(`${siteOrigin}/.well-known/newapi-auth.json`).then(r => r.json());
  const redirectUri = chrome.identity.getRedirectURL('siwna');
  const state = crypto.randomUUID();
  const url = new URL(doc.authorization_endpoint);
  url.searchParams.set('app_name', appName);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);

  const callbackUrl = await chrome.identity.launchWebAuthFlow({ url: url.toString(), interactive: true });
  const params = new URL(callbackUrl).searchParams;
  if (params.get('state') !== state) throw new Error('state mismatch');
  const apiKey = params.get('sk');
  await chrome.storage.local.set({ siwnaApiKey: apiKey, siwnaApiBase: doc.api_base });
  return { apiKey, apiBase: doc.api_base };
}
