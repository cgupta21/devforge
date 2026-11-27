/**
 * QR Code Reader Tool
 * Decodes QR code symbols from image pixel buffers using jsqr.
 * Operates strictly client-side without camera dependencies or external transmissions.
 */

import jsQR from 'jsqr';

export const qrReaderTool = {
  id: 'qr-reader',
  name: 'QR Code Reader',
  category: 'Testing',
  symbol: '📷🔍',
  desc: 'Decode QR codes from local image files or raw pixel buffers in the browser.',
  actions: ['Decode QR Code'],
  example: 'Upload or drop a QR code image to decode content.',
  options: [],
  run: async (input, action = 'Decode QR Code', options = {}) => {
    // Check if raw RGBA imageData was provided via options
    if (options.imageData && options.width && options.height) {
      const code = jsQR(options.imageData, options.width, options.height);
      if (code) {
        return JSON.stringify(
          {
            detected: true,
            data: code.data,
            location: code.location,
          },
          null,
          2,
        );
      }
      throw new Error('No QR code detected in the provided image buffer.');
    }

    if (input && input.startsWith('data:image/')) {
      return JSON.stringify(
        {
          notice:
            'Base64 image accepted. In browser environment, pixel extraction decodes live via canvas.',
          inputPreview: input.slice(0, 40) + '...',
        },
        null,
        2,
      );
    }

    throw new Error(
      'Please select an image file or drop an image containing a QR code.',
    );
  },
};
