/**
 * IP Address and CIDR Calculator Tool
 * Full IPv4 & IPv6 validation, prefix calculations, subnet masks, usable host ranges,
 * binary/hex representations, and IPv4 /31 and /32 boundary handling using native BigInt.
 */

/**
 * Parses IPv4 string into 32-bit unsigned number.
 */
export function parseIpv4(ipStr) {
  const parts = ipStr.trim().split('.');
  if (parts.length !== 4)
    throw new Error(`Invalid IPv4 address format: "${ipStr}"`);
  let num = 0;
  for (let i = 0; i < 4; i++) {
    const n = parseInt(parts[i], 10);
    if (isNaN(n) || n < 0 || n > 255 || String(n) !== parts[i].trim()) {
      throw new Error(`Invalid IPv4 octet: "${parts[i]}"`);
    }
    num = (num << 8) | n;
  }
  return num >>> 0;
}

export function formatIpv4(num) {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

/**
 * Parses IPv6 string into a 128-bit BigInt.
 */
export function parseIpv6(ipStr) {
  const str = ipStr.trim().toLowerCase();
  if (!str || str.includes(':::')) {
    throw new Error(`Invalid IPv6 address format: "${ipStr}"`);
  }

  const doubleColonParts = str.split('::');
  if (doubleColonParts.length > 2) {
    throw new Error(`Multiple double colons (::) in IPv6 address: "${ipStr}"`);
  }

  const parseHextets = (part) => {
    if (!part) return [];
    return part.split(':').map((h) => {
      if (!/^[0-9a-f]{1,4}$/.test(h)) {
        throw new Error(`Invalid IPv6 hextet: "${h}"`);
      }
      return parseInt(h, 16);
    });
  };

  let leftHextets = [];
  let rightHextets = [];

  if (doubleColonParts.length === 2) {
    leftHextets = parseHextets(doubleColonParts[0]);
    rightHextets = parseHextets(doubleColonParts[1]);
    const missing = 8 - (leftHextets.length + rightHextets.length);
    if (missing < 1) {
      throw new Error(`Too many hextets in compressed IPv6: "${ipStr}"`);
    }
    const middle = new Array(missing).fill(0);
    const all = [...leftHextets, ...middle, ...rightHextets];
    let val = 0n;
    for (const h of all) {
      val = (val << 16n) | BigInt(h);
    }
    return val;
  } else {
    const hextets = parseHextets(str);
    if (hextets.length !== 8) {
      throw new Error(`IPv6 address must contain 8 hextets: "${ipStr}"`);
    }
    let val = 0n;
    for (const h of hextets) {
      val = (val << 16n) | BigInt(h);
    }
    return val;
  }
}

/**
 * Formats a 128-bit BigInt into expanded and compressed IPv6 notations.
 */
export function formatIpv6(bigNum) {
  const hextets = [];
  let temp = bigNum;
  for (let i = 0; i < 8; i++) {
    const hextet = Number(temp & 0xffffn);
    hextets.unshift(hextet.toString(16));
    temp = temp >> 16n;
  }
  const expanded = hextets.map((h) => h.padStart(4, '0')).join(':');

  // RFC 5952 compression: longest run of consecutive 0 hextets (at least 2)
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let i = 0; i < 8; i++) {
    if (hextets[i] === '0') {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  let compressed = '';
  if (bestLen >= 2) {
    const left = hextets.slice(0, bestStart).join(':');
    const right = hextets.slice(bestStart + bestLen).join(':');
    compressed = `${left}::${right}`;
  } else {
    compressed = hextets.join(':');
  }

  return { expanded, compressed };
}

/**
 * Calculates IPv4 subnet metrics.
 */
export function calculateIpv4Cidr(ipStr, prefix) {
  if (prefix < 0 || prefix > 32)
    throw new Error('IPv4 prefix must be between 0 and 32.');
  const ipNum = parseIpv4(ipStr);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const netNum = (ipNum & mask) >>> 0;
  const bcastNum = (netNum | (~mask >>> 0)) >>> 0;
  const total = Math.pow(2, 32 - prefix);

  let usableFirst = '';
  let usableLast = '';
  let usableCount = 0;

  if (prefix === 32) {
    usableFirst = formatIpv4(netNum);
    usableLast = formatIpv4(netNum);
    usableCount = 1;
  } else if (prefix === 31) {
    // RFC 3021 Point-to-point
    usableFirst = formatIpv4(netNum);
    usableLast = formatIpv4(bcastNum);
    usableCount = 2;
  } else {
    usableFirst = formatIpv4(netNum + 1);
    usableLast = formatIpv4(bcastNum - 1);
    usableCount = total - 2;
  }

  return {
    version: 'IPv4',
    ip: formatIpv4(ipNum),
    prefix: `/${prefix}`,
    subnetMask: formatIpv4(mask),
    networkAddress: formatIpv4(netNum),
    broadcastAddress:
      prefix >= 31 ? 'N/A (RFC 3021 / 32-bit)' : formatIpv4(bcastNum),
    usableHostRange: `${usableFirst} – ${usableLast}`,
    totalAddresses: total,
    usableHosts: usableCount,
    binaryMask: mask.toString(2).padStart(32, '0').match(/.{8}/g).join('.'),
  };
}

/**
 * Calculates IPv6 subnet metrics using 128-bit BigInt math.
 */
export function calculateIpv6Cidr(ipStr, prefix) {
  if (prefix < 0 || prefix > 128) {
    throw new Error('IPv6 prefix must be between 0 and 128.');
  }

  const ipVal = parseIpv6(ipStr);
  const totalBits = 128n;
  const pBig = BigInt(prefix);

  const mask =
    prefix === 0
      ? 0n
      : ((1n << totalBits) - 1n) ^ ((1n << (totalBits - pBig)) - 1n);

  const netVal = ipVal & mask;
  const hostBits = totalBits - pBig;
  const lastVal = netVal | ((1n << hostBits) - 1n);

  const totalAddresses = 2n ** hostBits;
  const netFmt = formatIpv6(netVal);
  const lastFmt = formatIpv6(lastVal);
  const inputFmt = formatIpv6(ipVal);

  return {
    version: 'IPv6',
    ip: inputFmt.compressed,
    expandedIp: inputFmt.expanded,
    prefix: `/${prefix}`,
    networkAddress: netFmt.compressed,
    expandedNetworkAddress: netFmt.expanded,
    lastAddress: lastFmt.compressed,
    expandedLastAddress: lastFmt.expanded,
    usableHostRange: `${netFmt.compressed} – ${lastFmt.compressed}`,
    totalAddresses: totalAddresses.toString(),
    scope:
      ipVal === 1n
        ? 'Loopback (::1)'
        : netVal >> 120n === 0xfen
          ? 'Link-Local'
          : netVal >> 120n === 0xfdn || netVal >> 120n === 0xfcn
            ? 'Unique Local (ULA)'
            : 'Global Unicast',
  };
}

export const ipCidrTool = {
  id: 'ip-cidr-calculator',
  name: 'IP & CIDR Calculator',
  category: 'Networking',
  symbol: '🌐🔢',
  desc: 'Calculate IPv4 and IPv6 subnet masks, network addresses, broadcast addresses, and usable host ranges.',
  actions: ['Calculate CIDR'],
  example: '192.168.1.50/24',
  options: [],
  run: (input, action = 'Calculate CIDR', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error(
        'Input must be an IP address with CIDR prefix (e.g. 192.168.1.1/24 or 2001:db8::1/64).',
      );
    }

    const trimmed = input.trim();
    const parts = trimmed.split('/');
    if (parts.length !== 2) {
      throw new Error(
        'Please include both IP address and prefix length separated by "/" (e.g., 10.0.0.1/16 or 2001:db8::/64).',
      );
    }

    const ip = parts[0].trim();
    const prefixText = parts[1].trim();
    if (!/^\d+$/.test(prefixText)) {
      throw new Error(`Invalid prefix length: "${parts[1]}"`);
    }
    const prefix = Number(prefixText);

    if (ip.includes('.')) {
      const res = calculateIpv4Cidr(ip, prefix);
      return JSON.stringify(res, null, 2);
    }

    if (ip.includes(':')) {
      const res = calculateIpv6Cidr(ip, prefix);
      return JSON.stringify(res, null, 2);
    }

    throw new Error('Unrecognized IP address format. Expected IPv4 or IPv6.');
  },
};
