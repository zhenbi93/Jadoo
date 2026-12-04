
import express, { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { photoMetaSelect, toPhotoMeta } from '../lib/serialize.js';
import { getOwnedEventDetail, getOwnedPhoto } from '../lib/ownership.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';

export const photosRouter = Router();

const maxFileSize = 10 * 1024 * 1024;
const acceptedTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

type PreparedPhoto = {
  data: Uint8Array<ArrayBuffer>;
  mimeType: string;
  byteSize: number;
};

// Validate image file signatures
function matchesImageType(data: Buffer, mime: string) {
  if (mime === 'image/jpeg') {
    return (
      data.length >= 3 &&
      data[0] === 0xff &&
      data[1] === 0xd8 &&
      data[2] === 0xff
    );
  }

  if (mime === 'image/png') {
    return data.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
  }

  if (mime === 'image/webp') {
    return (
      data.length >= 12 &&
      data.toString('ascii', 0, 4) === 'RIFF' &&
      data.toString('ascii', 8, 12) === 'WEBP'
    );
  }

  return false;
}

// GET: Retrieve a photo
photosRouter.get(
  '/photos/:photoId/file',
  requireAuth,
  async (request, response) => {
    const photo = await getOwnedPhoto(
      currentUser(request).id,
      request.params.photoId
    );

    response.set({
      'Content-Type': photo.mimeType,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });

    response.send(Buffer.from(photo.data));
  }
);

// POST: Upload photos
photosRouter.post(
  '/events/:eventId/photos',
  requireAuth,

  async (request, _response, next) => {
    await getOwnedEventDetail(
      currentUser(request).id,
      request.params.eventId
    );

    if (!request.is('multipart/form-data')) {
      throw new HttpError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Use multipart/form-data.'
      );
    }

    next();
  },

  express.raw({
    type: 'multipart/form-data',
    limit: 102 * 1024 * 1024,
  }),

  async (request, response) => {
    const event = await getOwnedEventDetail(
      currentUser(request).id,
      request.params.eventId
    );

    let form: FormData;

    try {
      if (!Buffer.isBuffer(request.body)) {
        throw new Error('Missing body');
      }

      form = await new Response(
        new Uint8Array(request.body),
        {
          headers: {
            'Content-Type': request.get('content-type')!,
          },
        }
      ).formData();
    } catch {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Invalid multipart form.'
      );
    }

    const files = form.getAll('photos');

    if (
      !files.length ||
      files.length > 10 ||
      files.some(file => typeof file === 'string')
    ) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Upload one to ten image files in the photos field.'
      );
    }

    const prepared: PreparedPhoto[] = [];

    for (const file of files) {
      if (typeof file === 'string') {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Expected an image file.'
        );
      }

      if (file.size > maxFileSize) {
        throw new HttpError(
          413,
          'FILE_TOO_LARGE',
          'Each photo must be at most 10 MB.'
        );
      }

      if (!acceptedTypes.has(file.type)) {
        throw new HttpError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Choose JPEG, PNG or WebP.'
        );
      }

      const data = Buffer.from(await file.arrayBuffer());

      if (!matchesImageType(data, file.type)) {
        throw new HttpError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Image content does not match its file type.'
        );
      }

      prepared.push({
        data: new Uint8Array(data),
        mimeType: file.type,
        byteSize: data.length,
      });
    }

    // Save photos to PostgreSQL
    const photos = await prisma.$transaction(async tx => {
      const order = await tx.photo.aggregate({
        where: {
          eventId: event.id,
        },
        _max: {
          sortOrder: true,
        },
      });

      const first = (order._max.sortOrder ?? -1) + 1;

      return Promise.all(
        prepared.map((photo, index) =>
          tx.photo.create({
            data: {
              ...photo,
              eventId: event.id,
              sortOrder: first + index,
            },
            select: photoMetaSelect,
          })
        )
      );
    });

    response.status(201).json({
      photos: photos.map(toPhotoMeta),
    });
  }
);

// PATCH: Update photo caption or display order
photosRouter.patch(
  '/photos/:photoId',
  requireAuth,
  async (request, response) => {
    const photo = await getOwnedPhoto(
      currentUser(request).id,
      request.params.photoId
    );

    const body = z.object({
      caption: z.string().max(200).nullable().optional(),
      sortOrder: z.number().int().min(0).max(2147483647).optional(),
    }).parse(request.body);

    const updated = await prisma.photo.update({
      where: {
        id: photo.id,
      },
      data: body,
      select: photoMetaSelect,
    });

    response.json({
      photo: toPhotoMeta(updated),
    });
  }
);

// DELETE: Remove a photo
photosRouter.delete(
  '/photos/:photoId',
  requireAuth,
  async (request, response) => {
    const photo = await getOwnedPhoto(
      currentUser(request).id,
      request.params.photoId
    );

    await prisma.photo.delete({
      where: {
        id: photo.id,
      },
    });

    response.status(204).end();
  }
);
