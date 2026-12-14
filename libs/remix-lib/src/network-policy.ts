/**
 * The single place that decides which network endpoints this build may talk to:
 * loopback and private LAN addresses, nothing else.
 *
 * Hostnames other than `localhost` are rejected on purpose. A name has to be
 * resolved before its address can be judged, which would leak a DNS query and
 * allow rebinding to a public address after the check.
 */

const ALLOWED_PROTOCOLS = ['http:', 'https:', 'ws:', 'wss:']

const parseIPv4 = (host: string): number[] | null => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!match) return null
  const octets = match.slice(1).map(Number)
  return octets.every((octet) => octet <= 255) ? octets : null
}

const isLocalIPv4 = ([a, b]: number[]): boolean =>
  a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)

/** @param host hostname as returned by `new URL(...).hostname` */
export const isLocalHost = (host: string): boolean => {
  if (!host) return false
  const name = host.toLowerCase()
  if (name === 'localhost') return true
  if (name.startsWith('[') && name.endsWith(']')) {
    const ipv6 = name.slice(1, -1)
    // loopback and unique local addresses (fc00::/7)
    return ipv6 === '::1' || /^f[cd][0-9a-f]{2}:/.test(ipv6)
  }
  const octets = parseIPv4(name)
  return octets !== null && isLocalIPv4(octets)
}

export const isLocalUrl = (url: string): boolean => {
  try {
    // URL normalises tricks such as 0x7f.1, 2130706433 or user@host before we look at the host
    const { protocol, hostname } = new URL(url)
    return ALLOWED_PROTOCOLS.includes(protocol) && isLocalHost(hostname)
  } catch {
    return false
  }
}

export const LOCAL_ONLY_MESSAGE = 'Only local nodes are allowed: use localhost, 127.0.0.1 or a private LAN address (10.x, 172.16-31.x, 192.168.x).'

/** Returns the url unchanged, or throws if it does not point to a local address. */
export const assertLocalUrl = (url: string): string => {
  if (!isLocalUrl(url)) throw new Error(`Blocked connection to "${url}". ${LOCAL_ONLY_MESSAGE}`)
  return url
}
