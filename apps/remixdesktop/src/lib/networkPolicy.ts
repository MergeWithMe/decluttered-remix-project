import { isLocalUrl } from '../../../../libs/remix-lib/src/network-policy'

/**
 * What the desktop app may load and connect to: its own bundled files plus loopback and
 * private LAN addresses. The address rules are the ones of the web build. This file only
 * decides, networkLock.ts applies the decisions to Electron.
 */

export const APP_SCHEME = 'app'
export const APP_HOST = 'remix-local'
export const BUNDLED_APP_URL = `${APP_SCHEME}://${APP_HOST}/index.html`

/** Nothing listens on the discard port, so whatever is sent to this proxy goes nowhere. */
export const DEAD_PROXY = 'http://127.0.0.1:9'

// Loopback and link-local addresses bypass a proxy implicitly in Chromium, onBeforeRequest rejects the latter.
const LAN_RANGES = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7']

const parse = (url: string): URL | null => {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** True if both urls belong to the same scheme, host and port. `URL.origin` is "null" for custom schemes. */
export const isSameOrigin = (url: string, other: string): boolean => {
  const a = parse(url)
  const b = parse(other)
  return !!a && !!b && a.protocol === b.protocol && a.host === b.host
}

/** Decides about every request of the renderer, including redirects, frames, workers and websockets. */
export const isAllowedRequest = (url: string): boolean => {
  const parsed = parse(url)
  if (!parsed) return false
  switch (parsed.protocol) {
  case 'blob:':
  case 'data:':
    return true
  case 'devtools:':
    // devtools://devtools/remote/ would be fetched from a Google server
    return parsed.host === 'devtools' && parsed.pathname.startsWith('/bundled/')
  default:
    return isSameOrigin(url, BUNDLED_APP_URL) || isLocalUrl(url)
  }
}

/** Decides where a window or a frame inside of it may navigate to. */
export const isAllowedNavigation = (url: string, appUrl: string, isMainFrame: boolean): boolean => {
  if (isSameOrigin(url, appUrl)) return true
  return !isMainFrame && ['blob:', 'about:'].includes(parse(url)?.protocol ?? '')
}

/**
 * Makes every hostname except `localhost` unresolvable, without a DNS query.
 *
 * The obvious `MAP *` would also hit IP literals, and excluding those again with patterns such as
 * `10.*` would let the hostname `10.example.com` through. A hostname always contains a letter, `-` or
 * `_`, IPv4 literals contain none of them, and only IPv6 literals contain a colon.
 */
export const hostResolverRules = (): string => [
  ...[...'abcdefghijklmnopqrstuvwxyz-_'].map((char) => `MAP *${char}* ~NOTFOUND`),
  'EXCLUDE localhost',
  'EXCLUDE *:*'
].join(', ')

/** Chromium command line, has to be set before the app is ready. */
export const chromiumSwitches = (): [name: string, value?: string][] => [
  ['host-resolver-rules', hostResolverRules()],
  // Catches what does not pass webRequest (for example WebRTC over TCP) and keeps a system proxy out of the loop.
  ['proxy-server', DEAD_PROXY],
  ['proxy-bypass-list', LAN_RANGES.join(';')],
  ['force-webrtc-ip-handling-policy', 'disable_non_proxied_udp'],
  ['disable-quic'],
  ['dns-prefetch-disable'],
  ['no-pings'],
  ['disable-background-networking'],
  ['disable-component-update'],
  ['disable-domain-reliability'],
  ['disable-breakpad'],
  ['disable-features', [
    'DnsOverHttps',
    // These would put a permission prompt or a CORS preflight in front of local nodes.
    'BlockInsecurePrivateNetworkRequests',
    'PrivateNetworkAccessSendPreflights',
    'LocalNetworkAccessChecks'
  ].join(',')]
]

const ALLOWED_PERMISSIONS = ['clipboard-read', 'clipboard-sanitized-write', 'deprecated-sync-clipboard-read']

export const isAllowedPermission = (permission: string): boolean => ALLOWED_PERMISSIONS.includes(permission)
