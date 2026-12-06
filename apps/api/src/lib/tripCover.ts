import { z } from 'zod';

const maxBytes = 5 * 1024 * 1024;
const maxBase64Length = 4 * Math.ceil(maxBytes / 3);

const signatures = {
  'image/jpeg': (data: Buffer) => data.length >= 5
    && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
    && data.at(-2) === 0xff && data.at(-1) === 0xd9,
  'image/png': (data: Buffer) => data.length >= 33
    && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && data.toString('ascii', 12, 16) === 'IHDR',
  'image/webp': (data: Buffer) => data.length >= 20
    && data.toString('ascii', 0, 4) === 'RIFF'
    && data.toString('ascii', 8, 12) === 'WEBP'
    && ['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('ascii', 12, 16)),
};

export const tripCoverUpload = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().min(1).max(maxBase64Length, 'Choose a photo up to 5 MB.'),
}).transform(({ mimeType, data: encoded }, context) => {
  const data = Buffer.from(encoded, 'base64');
  if (data.length > maxBytes || data.toString('base64') !== encoded || !signatures[mimeType](data)) {
    context.addIssue({ code: 'custom', message: 'Choose a valid JPEG, PNG, or WebP photo up to 5 MB.' });
    return z.NEVER;
  }
  return { mimeType, data };
});

export const tripCoverMetadata = { cover: { select: { updatedAt: true } } } as const;
