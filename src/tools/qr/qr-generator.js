/**
 * QR Code Generator Tool
 * Generates scannable QR codes for text, URLs, vCard, Wi-Fi, email, phone, and SMS
 * with configurable dimensions, error correction (L/M/Q/H), colors, quiet zone, and SVG/PNG output.
 */

import QRCode from 'qrcode';

function escapeWifiValue(val) {
  return String(val || '').replace(/([\\;,:"])/g, '\\$1');
}

/**
 * Builds a standardized QR payload string for the selected data type.
 */
export function buildQrPayload(mode, fields = {}) {
  switch (mode) {
    case 'wifi': {
      const ssid = escapeWifiValue(fields.ssid || '');
      if (!ssid) throw new Error('Wi-Fi network name (SSID) is required.');
      const auth = fields.encryption || 'WPA';
      const pass =
        auth === 'nopass' ? '' : escapeWifiValue(fields.password || '');
      const hidden = fields.hidden ? 'true' : 'false';
      return `WIFI:T:${auth};S:${ssid};P:${pass};H:${hidden};;`;
    }
    case 'email': {
      const to = (fields.email || '').trim();
      if (!to) throw new Error('Email address is required.');
      const params = new URLSearchParams();
      if (fields.subject) params.set('subject', fields.subject);
      if (fields.body) params.set('body', fields.body);
      const qs = params.toString();
      return qs ? `mailto:${to}?${qs}` : `mailto:${to}`;
    }
    case 'phone': {
      const phone = (fields.phone || '').trim();
      if (!phone) throw new Error('Phone number is required.');
      return `tel:${phone}`;
    }
    case 'sms': {
      const phone = (fields.phone || '').trim();
      if (!phone) throw new Error('Phone number is required.');
      const msg = (fields.message || '').trim();
      return msg ? `smsto:${phone}:${msg}` : `smsto:${phone}`;
    }
    case 'vcard': {
      const first = (fields.firstName || '').trim();
      const last = (fields.lastName || '').trim();
      const full = [first, last].filter(Boolean).join(' ');
      if (!full) throw new Error('Contact name is required for vCard.');
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${last};${first};;;`,
        `FN:${full}`,
      ];
      if (fields.phone) lines.push(`TEL:${fields.phone.trim()}`);
      if (fields.email) lines.push(`EMAIL:${fields.email.trim()}`);
      if (fields.org) lines.push(`ORG:${fields.org.trim()}`);
      if (fields.url) lines.push(`URL:${fields.url.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'url':
    case 'text':
    default: {
      const text = (fields.text ?? '').trim();
      if (!text)
        throw new Error('Input text or URL for QR code cannot be empty.');
      return text;
    }
  }
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Returns contrast ratio and scannability warnings for QR colors and quiet zone.
 */
export function checkQrScannability(darkHex, lightHex, margin = 4) {
  const l1 = relativeLuminance(hexToRgb(darkHex));
  const l2 = relativeLuminance(hexToRgb(lightHex));
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const warnings = [];
  if (ratio < 3.0) {
    warnings.push(
      `Low color contrast (${ratio.toFixed(1)}:1). Dark foreground on light background is recommended for reliable scanning.`,
    );
  }
  if (Number(margin) < 2) {
    warnings.push(
      'Small quiet zone (< 2 modules) may prevent some mobile cameras from detecting the QR code.',
    );
  }
  return { ratio, warnings };
}

export const qrGeneratorTool = {
  id: 'qr-generator',
  name: 'QR Code Generator',
  category: 'Generators',
  symbol: '📱⬛',
  desc: 'Generate scannable QR codes for text, URLs, and Wi-Fi credentials with SVG and Data URL export.',
  actions: ['Generate QR Code'],
  example: 'https://devforge-tools.pages.dev/',
  options: [
    {
      id: 'errorCorrectionLevel',
      label: 'Error Correction',
      type: 'select',
      choices: [
        'M (Standard - 15%)',
        'L (Low - 7%)',
        'Q (High - 25%)',
        'H (Ultra - 30%)',
      ],
      default: 'M (Standard - 15%)',
    },
    {
      id: 'outputFormat',
      label: 'Output Format',
      type: 'select',
      choices: ['SVG String', 'Data URL (PNG)'],
      default: 'SVG String',
    },
  ],
  run: async (input, action = 'Generate QR Code', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input text or URL for QR code cannot be empty.');
    }

    const ecLevel = (options.errorCorrectionLevel || 'M').slice(0, 1);
    const fmt = options.outputFormat || 'SVG String';
    const margin =
      options.margin !== undefined
        ? Math.max(0, Math.min(10, Number(options.margin)))
        : 4;
    const width = options.width ? Number(options.width) : 256;

    const qrOpts = {
      errorCorrectionLevel: ecLevel,
      margin,
      width,
      color: {
        dark: options.darkColor || '#000000',
        light: options.lightColor || '#FFFFFF',
      },
    };

    if (fmt === 'Data URL (PNG)') {
      return await QRCode.toDataURL(input.trim(), qrOpts);
    }

    return await QRCode.toString(input.trim(), { ...qrOpts, type: 'svg' });
  },
};
