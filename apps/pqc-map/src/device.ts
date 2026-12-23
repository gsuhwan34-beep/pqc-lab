export interface Device {
  state: 'ready' | 'notReady' | 'unknown';
  kex: string;
  country: string | null;
}

const UNKNOWN: Device = { state: 'unknown', kex: '', country: null };

/** Cloudflare's public connection report: which key exchange this very connection used, and the visitor's country. */
export function parseTrace(text: string): Device {
  const get = (k: string) => text.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1].trim() ?? '';
  const kex = get('kex');
  const loc = get('loc');
  if (!kex) return UNKNOWN;
  return { state: /MLKEM|Kyber/i.test(kex) ? 'ready' : 'notReady', kex, country: /^[A-Z]{2}$/.test(loc) && loc !== 'XX' ? loc : null };
}

export async function checkDevice(): Promise<Device> {
  try {
    const r = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000) });
    return r.ok ? parseTrace(await r.text()) : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}
