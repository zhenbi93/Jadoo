import { Router } from 'express';
import { getOwnedPhoto } from '../lib/ownership.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';

export const photosRouter = Router();

photosRouter.get('/photos/:photoId/file', requireAuth, async (request, response) => {
  const photo = await getOwnedPhoto(currentUser(request).id, request.params.photoId);
  response.set({
    'Content-Type': photo.mimeType,
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  response.send(Buffer.from(photo.data));
});
