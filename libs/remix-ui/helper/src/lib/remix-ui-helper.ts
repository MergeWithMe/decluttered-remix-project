import { bytesToHex, toChecksumAddress } from '@ethereumjs/util'
import { BN } from 'bn.js'

/** For the editor and the terminal, which take pixels. Everything else is sized in rem and follows the text size on its own. */
export const scaleTextSize = (pixels: number): number =>
  pixels * (parseFloat(document.documentElement.style.fontSize) || 100) / 100

export const extractNameFromKey = (key: string): string => {
  if (!key) return
  const keyPath = key.split('/')

  return keyPath[keyPath.length - 1]
}

export const extractParentFromKey = (key: string):string => {
  if (!key) return
  const keyPath = key.split('/')

  keyPath.pop()

  return keyPath.join('/')
}

export const checkSpecialChars = (name: string) => {
  if (!name) return false
  return name.match(/[:*?"<>\\'|]/) != null
}

export const checkSlash = (name: string) => {
  return name.match(/\//) != null
}

export const createNonClashingNameAsync = async (name: string, fileManager, prefix = '') => {
  if (!name) name = 'Undefined'
  let _counter
  let ext = 'sol'
  const reg = /(.*)\.([^.]+)/g
  const split = reg.exec(name)
  if (split) {
    name = split[1]
    ext = split[2]
  }
  let exist = true

  do {
    const isDuplicate = await fileManager.exists(name + (_counter || '') + prefix + '.' + ext)

    if (isDuplicate) _counter = (_counter || 0) + 1
    else exist = false
  } while (exist)
  const counter = _counter || ''

  return name + counter + prefix + '.' + ext
}

export const joinPath = (...paths) => {
  paths = paths.filter((value) => value !== '').map((path) => path.replace(/^\/|\/$/g, '')) // remove first and last slash)
  if (paths.length === 1) return paths[0]
  return paths.join('/')
}

const FILE_ICONS = {
  txt: 'far fa-file-alt',
  md: 'fab fa-markdown',
  sol: 'fa-kit fa-solidity-mono',
  js: 'fab fa-js',
  json: 'small fas fa-brackets-curly',
  ts: 'small fa-kit fa-ts-logo',
  toml: 'fad fa-cog'
}

export const getPathIcon = (path: string) => FILE_ICONS[path.split('.').pop()] || 'far fa-file'

export const isNumeric = (value) => {
  return /^\+?(0|[1-9]\d*)$/.test(value)
}

export const shortenAddress = (address, etherBalance?, currency = 'ETH') => {
  if (!address) return
  const len = address.length

  return address.slice(0, 5) + '...' + address.slice(len - 5, len) + (etherBalance ? ' (' + etherBalance.toString() + ' ' + currency + ')' : '')
}

export const addressToString = (address) => {
  if (!address) return null
  if (typeof address !== 'string') {
    address = bytesToHex(address)
  }
  if (address.indexOf('0x') === -1) {
    address = '0x' + address
  }
  return toChecksumAddress(address)
}

export const is0XPrefixed = (value) => {
  return value.substr(0, 2) === '0x'
}

export const isHexadecimal = (value) => {
  return /^[0-9a-fA-F]+$/.test(value) && (value.length % 2 === 0)
}

export const isValidHash = (hash) => { // 0x prefixed, hexadecimal, 64digit
  const hexValue = hash.slice(2, hash.length)
  return is0XPrefixed(hash) && /^[0-9a-fA-F]{64}$/.test(hexValue)
}

export const shortenHexData = (data) => {
  if (!data) return ''
  if (data.length < 5) return data
  const len = data.length
  return data.slice(0, 5) + '...' + data.slice(len - 5, len)
}

export const addSlash = (file: string) => {
  if (!file.startsWith('/'))file = '/' + file
  return file
}

export const shortenProxyAddress = (address: string) => {
  const len = address.length

  return address.slice(0, 5) + '...' + address.slice(len - 5, len)
}

export const shortenDate = (dateString: string) => {
  const date = new Date(dateString)

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ', ' + date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export const getTimeAgo = (timestamp: number, options?: { truncateTimeAgo?: boolean }): string => {
  const { truncateTimeAgo = false } = options || {}
  if (!timestamp) return 'recently'

  const now = Date.now()
  const diffInMs = now - timestamp
  const diffInSeconds = Math.floor(diffInMs / 1000)
  const diffInMinutes = Math.floor(diffInSeconds / 60)
  const diffInHours = Math.floor(diffInMinutes / 60)
  const diffInDays = Math.floor(diffInHours / 24)
  const diffInWeeks = Math.floor(diffInDays / 7)
  const diffInMonths = Math.floor(diffInDays / 30)
  const diffInYears = Math.floor(diffInDays / 365)

  if (diffInYears > 0) return diffInYears === 1 ? (truncateTimeAgo ? '1y' : '1 year ago') : truncateTimeAgo ? `${diffInYears}y` : `${diffInYears} years ago`

  if (diffInMonths > 0) return diffInMonths === 1 ? (truncateTimeAgo ? '1m' : '1 month ago') : truncateTimeAgo ? `${diffInMonths}m` : `${diffInMonths} months ago`

  if (diffInWeeks > 0) return diffInWeeks === 1 ? (truncateTimeAgo ? '1wk' : '1 week ago') : truncateTimeAgo ? `${diffInWeeks}w` : `${diffInWeeks} weeks ago`

  if (diffInDays > 0) return diffInDays === 1 ? (truncateTimeAgo ? '1d' : '1 day ago') : truncateTimeAgo ? `${diffInDays}d` : `${diffInDays} days ago`

  if (diffInHours > 0) return diffInHours === 1 ? (truncateTimeAgo ? '1h' : '1 hour ago') : truncateTimeAgo ? `${diffInHours}h` : `${diffInHours} hours ago`

  if (diffInMinutes > 0) return diffInMinutes === 1 ? (truncateTimeAgo ? '1min' : '1 minute ago') : truncateTimeAgo ? `${diffInMinutes}min` : `${diffInMinutes} minutes ago`

  if (diffInSeconds > 0) return diffInSeconds === 1 ? (truncateTimeAgo ? '1s' : '1 second ago') : truncateTimeAgo ? `${diffInSeconds}s` : `${diffInSeconds} seconds ago`

  return truncateTimeAgo ? '0s' : 'just now'
}

export const getMultiValsString = (values: string[]) => {
  const valArray = values
  let ret = ''
  const valArrayTest = []

  for (let j = 0; j < valArray.length; j++) {
    if (ret !== '') ret += ','
    let elVal = valArray[j] || ''

    valArrayTest.push(elVal)
    elVal = elVal.replace(/(^|,\s+|,)(\d+)(\s+,|,|$)/g, '$1"$2"$3') // replace non quoted number by quoted number
    elVal = elVal.replace(/(^|,\s+|,)(0[xX][0-9a-fA-F]+)(\s+,|,|$)/g, '$1"$2"$3') // replace non quoted hex string by quoted hex string
    if (elVal) {
      try {
        JSON.parse(elVal)
      } catch (e) {
        elVal = '"' + elVal + '"'
      }
    }
    ret += elVal
  }
  const valStringTest = valArrayTest.join('')

  if (valStringTest) {
    return ret
  } else {
    return ''
  }
}

export const extractDataDefault = (item, parent?) => {
  const ret: any = {}

  if (BN.isBN(item)) {
    ret.self = item.toString(10)
    ret.children = []
  } else {
    if (item instanceof Array) {
      ret.children = item.map((item, index) => {
        return { key: index, value: item }
      })
      ret.self = 'Array'
      ret.isNode = true
      ret.isLeaf = false
    } else if (item instanceof Object) {
      ret.children = Object.keys(item).map((key) => {
        return { key: key, value: item[key] }
      })
      ret.self = 'Object'
      ret.isNode = true
      ret.isLeaf = false
    } else {
      ret.self = item
      ret.children = null
      ret.isNode = false
      ret.isLeaf = true
    }
  }
  return ret
}

export const extractRecorderTimestamp = (value: any): string | null => {
  const stamp = /created{(.*)}/g.exec(value)
  if (stamp) {
    return stamp[1]
  }
  return null
}

export const formatBalance = (balance: string | number, decimals: number = 3): string => {
  const balanceStr = balance.toString()

  // Handle scientific notation
  if (balanceStr.includes('e')) {
    const num = parseFloat(balanceStr)
    const multiplier = Math.pow(10, decimals)
    const truncated = Math.floor(num * multiplier) / multiplier
    return truncated.toFixed(decimals)
  }
  const decimalIndex = balanceStr.indexOf('.')

  // If no decimal point, add zeros
  if (decimalIndex === -1) {
    return balanceStr + '.' + '0'.repeat(decimals)
  }
  const integerPart = balanceStr.substring(0, decimalIndex)
  const decimalPart = balanceStr.substring(decimalIndex + 1)
  const truncatedDecimal = decimalPart.substring(0, decimals)
  const paddedDecimal = truncatedDecimal.padEnd(decimals, '0')

  return integerPart + '.' + paddedDecimal
}
