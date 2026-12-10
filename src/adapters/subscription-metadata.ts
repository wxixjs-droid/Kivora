import type { Provider } from '../features/profiles/profile-state.ts';

// Subscription-Userinfo: https://docs.sanaei.dev/docs/config/subscription/
export function subscriptionProvider(header: string | null): Provider | undefined {
  if (!header || header.length > 2000) return undefined;
  const values = new Map<string, number>();
  for (const part of header.split(';')) {
    const match = /^\s*(upload|download|total|expire)\s*=\s*(\d+)\s*$/i.exec(part);
    if (!match) continue;
    const value = Number(match[2]);
    if (Number.isSafeInteger(value)) values.set(match[1].toLowerCase(), value);
  }
  const provider: Provider = {};
  const upload = values.get('upload');
  const download = values.get('download');
  if (upload !== undefined && download !== undefined && Number.isSafeInteger(upload + download)) provider.usedBytes = upload + download;
  if (values.has('total')) provider.limitBytes = values.get('total');
  const expiry = values.get('expire');
  if (expiry !== undefined && Number.isFinite(new Date(expiry * 1000).getTime())) provider.expiresAt = expiry * 1000;
  return Object.keys(provider).length ? provider : undefined;
}
