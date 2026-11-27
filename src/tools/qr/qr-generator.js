/**
 * QR Code Generator Tool
 * Generates scannable QR codes for text, URLs, vCard, Wi-Fi, email, and phone numbers
 * with configurable dimensions, error correction (L/M/Q/H), colors, and SVG/PNG output.
 */

import QRCode from 'qrcode';

export const qrGeneratorTool = {
  id: 'qr-generator',
  name: 'QR Code Generator',
  category: 'Generators',
  symbol: '📱⬛',
  desc: 'Generate scannable QR codes for text, URLs, and Wi-Fi credentials with SVG and Data URL export.',
  actions: ['Generate QR Code'],
  example: 'https://devforge.local',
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

    const qrOpts = {
      errorCorrectionLevel: ecLevel,
      margin: 4,
      color: {
        dark: '#171717',
        light: '#FFFFFF',
      },
    };

    if (fmt === 'Data URL (PNG)') {
      return await QRCode.toDataURL(input.trim(), qrOpts);
    }

    return await QRCode.toString(input.trim(), { ...qrOpts, type: 'svg' });
  },
};
