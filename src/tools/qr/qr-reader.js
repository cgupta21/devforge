/**
 * QR Code Reader Tool
 * Decodes QR code symbols from RGBA pixel buffers using jsqr.
 * Pixel extraction happens locally on the main thread; no image is uploaded.
 */

import jsQR from 'jsqr';

const MAX_PIXELS = 4_000_000;

function readPixelBuffer(options) {
  const { imageData, width, height } = options;
  if (imageData === undefined && width === undefined && height === undefined) {
    return null;
  }
  if (!imageData || width === undefined || height === undefined) {
    throw new Error('Provide image pixels, width and height together.');
  }
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    throw new Error('Image width and height must be positive integers.');
  }
  if (width * height > MAX_PIXELS) {
    throw new Error('Image exceeds the four-megapixel safety limit.');
  }
  if (!ArrayBuffer.isView(imageData) || imageData.length < width * height * 4) {
    throw new Error(
      'Image pixel buffer is too short for the supplied dimensions.',
    );
  }
  return { imageData, width, height };
}

export const qrReaderTool = {
  id: 'qr-reader',
  name: 'QR Code Reader',
  category: 'Testing',
  symbol: '📷🔍',
  desc: 'Decode QR codes from local image pixels extracted in the browser; images are never uploaded.',
  actions: ['Decode QR Code'],
  example:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHQAAAB0CAYAAABUmhYnAAAAAklEQVR4AewaftIAAAKjSURBVO3BQW7kQAwEwSxC//9yro88NSBIM14TjIg/WGMUa5RijVKsUYo1SrFGKdYoxRqlWKMUa5RijVKsUYo1SrFGKdYoxRrl4qEkfJNKl4QnVE6S8E0qTxRrlGKNUqxRLl6m8qYk3KHSJeFNKm9KwpuKNUqxRinWKBcfloQ7VN6k0iWhS0KnckcS7lD5pGKNUqxRijXKxR+n0iXhRGWyYo1SrFGKNcrFH5eEO5JwovKXFWuUYo1SrFEuPkzlk1S6JHQqXRLepPI/KdYoxRqlWKNcvCwJ35SETqVLQqfSJeGOJPzPijVKsUYp1igXD6n8JpVPUvlLijVKsUYp1igXDyWhUzlJwjepnKh0SehUTpLQqXRJuEPliWKNUqxRijVK/MGLkvAmlZMknKh0SXhC5SQJJyqfVKxRijVKsUaJP3ggCScqXRI6lZMknKi8KQknKnck4Q6VJ4o1SrFGKdYoFy9TuSMJJyp3JOEOlU7lJAmdyh0qn1SsUYo1SrFGiT/4oCR0Kl0S7lDpknCi0iXhDpWTJHQqdyShU3miWKMUa5RijXLxYSonKm9S6ZLQqXRJOElCp3KShN9UrFGKNUqxRrl4KAnfpPJNKneo/KZijVKsUYo1ysXLVN6UhDuS0Kl0SThR6ZLQqXQqXRJOVLokdCpPFGuUYo1SrFEuPiwJd6i8KQmdykkSOpUuCZ3KEypvKtYoxRqlWKNcDKPSJeEkCW9S6ZLwTcUapVijFGuUiz9O5USlS0KncodKl4QTlS4JJypPFGuUYo1SrFEuPkzlNyXhiSQ8kYRvKtYoxRqlWKNcvCwJ35SETuWJJHQqf0mxRinWKMUaJf5gjVGsUYo1SrFGKdYoxRqlWKMUa5RijVKsUYo1SrFGKdYoxRqlWKMUa5R/rzQE5Yaxp7oAAAAASUVORK5CYII=',
  options: [],
  run: async (input, action = 'Decode QR Code', options = {}) => {
    const pixels = readPixelBuffer(options);
    if (!pixels) {
      throw new Error(
        'Select an image file or paste a data:image URL, then decode it locally.',
      );
    }

    const code = jsQR(pixels.imageData, pixels.width, pixels.height);
    if (!code) {
      throw new Error('No QR code detected in the provided image buffer.');
    }

    return JSON.stringify(
      {
        detected: true,
        data: code.data,
        location: code.location,
      },
      null,
      2,
    );
  },
};
