import earth from '../assets/earth-western-hemisphere.jpg';
import rome from '../assets/rome.webp';
import london from '../assets/london.webp';
import helsinki from '../assets/helsinki.webp';

const demoCovers = {
  '0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b': rome,
  '2b8e5c13-4f6a-4d7b-9c8e-1a2b3c4d5e6f': london,
  '3c9f6d24-5a7b-4e8c-8d9f-2b3c4d5e6f70': helsinki,
};

export const defaultTripCover = earth;

export function getTripCoverImage(trip) {
  return trip?.customCoverUrl ?? demoCovers[trip?.id] ?? trip?.coverPhotoUrl ?? defaultTripCover;
}
