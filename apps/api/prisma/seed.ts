// Demo data that matches the Figma prototype ("A Roman holiday"). See docs/api.md, "Example data".
// Run with `npm run db:seed`. It is safe to run again: it deletes the demo user and recreates everything.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password.js';

/** Development-only demo account. */
export const DEMO_USER = { email: 'alex@example.com', password: 'jadoo-demo-2027', name: 'Alex Morgan' };

/** Fixed ids, so links and tests can refer to the demo records. */
export const DEMO_IDS = {
  user: '5d7f3c1e-8a52-4c3a-9d0e-2b6f1a9c4e11',
  rome: '0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b',
  london: '2b8e5c13-4f6a-4d7b-9c8e-1a2b3c4d5e6f',
  helsinki: '3c9f6d24-5a7b-4e8c-8d9f-2b3c4d5e6f70',
  colosseum: 'e1c0a3f2-6b4d-4c8e-9a1f-3d5e7f9b1c20',
  lunch: 'a77b4e21-8c3d-4f5a-b6e7-9d0c1b2a3e40',
  pantheon: '4d2e8f13-7a6b-4c5d-8e9f-0a1b2c3d4e50',
  sunset: 'c9f1b2a3-5d4e-4f6a-8b7c-9e0d1f2a3b60',
  gelato: '77aa3c5e-9b8d-4e7f-a6c5-1b2d3e4f5a70',
  colosseumPhoto: '9c1e5b7d-3a2f-4e6d-8c9b-0a1f2e3d4c80',
  lunchPhoto: '6b3d8e2f-1c4a-4b5d-9e8f-7a6b5c4d3e90',
  gelatoPhoto: '8f2a6c4e-2d1b-4c3a-8b9e-5f4e3d2c1ba0',
} as const;

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const at = (minutesAfterStart: number) => new Date(Date.UTC(2026, 10, 20, 10, minutesAfterStart));
const photo = (file: string) => readFile(new URL(`./seed-photos/${file}`, import.meta.url));

export async function seedDemoData(prisma: PrismaClient) {
  const [colosseumJpeg, lunchJpeg, gelatoJpeg] = await Promise.all([
    photo('colosseum.jpg'),
    photo('lunch-in-trastevere.jpg'),
    photo('gelato.jpg'),
  ]);
  const passwordHash = await hashPassword(DEMO_USER.password);

  await prisma.$transaction(async (tx) => {
    // Cascading deletes remove the demo user's sessions, trips, events, visits, and photos.
    await tx.user.deleteMany({ where: { OR: [{ id: DEMO_IDS.user }, { email: DEMO_USER.email }] } });

    await tx.user.create({
      data: { id: DEMO_IDS.user, email: DEMO_USER.email, name: DEMO_USER.name, passwordHash, createdAt: at(0) },
    });

    await tx.trip.createMany({
      data: [
        {
          id: DEMO_IDS.rome, userId: DEMO_IDS.user, name: 'A Roman holiday',
          city: 'Rome', region: 'Lazio', countryCode: 'IT', countryName: 'Italy', lat: 41.8933, lng: 12.4829,
          startDate: day('2027-06-12'), endDate: day('2027-06-16'), createdAt: at(1),
        },
        {
          id: DEMO_IDS.london, userId: DEMO_IDS.user, name: 'A weekend in London',
          city: 'London', region: 'England', countryCode: 'GB', countryName: 'United Kingdom', lat: 51.5072, lng: -0.1276,
          startDate: day('2027-09-09'), endDate: day('2027-09-12'), currency: 'GBP', createdAt: at(2),
        },
        {
          id: DEMO_IDS.helsinki, userId: DEMO_IDS.user, name: 'Nordic summer',
          city: 'Helsinki', region: 'Uusimaa', countryCode: 'FI', countryName: 'Finland', lat: 60.1699, lng: 24.9384,
          startDate: day('2026-08-18'), endDate: day('2026-08-22'), createdAt: at(3),
        },
      ],
    });

    const rome = { tripId: DEMO_IDS.rome, plannedDate: day('2027-06-13') };

    await tx.event.create({
      data: {
        ...rome, id: DEMO_IDS.colosseum, name: 'Colosseum', category: 'SIGHTSEEING', placeName: 'Colosseum',
        address: 'Piazza del Colosseo, 1, 00184 Roma RM, Italy', lat: 41.8902, lng: 12.4922,
        planningNote: 'Book the morning entry. Bring water.', estimatedCostCents: 1800, sortOrder: 0, createdAt: at(10),
        visit: {
          create: {
            status: 'VISITED', visitDate: day('2027-06-13'), visitTime: '09:00', actualCostCents: 1800,
            reflection: 'Even better than I imagined. The morning light through the arches was worth the early start.',
            expenseItems: { create: [{ label: 'Admission', quantity: 1, unitAmountCents: 1800, sortOrder: 0 }] },
          },
        },
        photos: {
          create: [{
            id: DEMO_IDS.colosseumPhoto, mimeType: 'image/jpeg', byteSize: colosseumJpeg.length,
            data: colosseumJpeg, caption: 'Morning at the arena', sortOrder: 0,
          }],
        },
      },
    });

    await tx.event.create({
      data: {
        ...rome, id: DEMO_IDS.lunch, name: 'Lunch in Trastevere', category: 'FOOD_DRINK', placeName: 'Da Enzo al 29',
        address: 'Via dei Vascellari, 29, 00153 Roma RM, Italy', lat: 41.8885, lng: 12.4772,
        planningNote: 'A long lunch. A little people-watching.', estimatedCostCents: 2500, sortOrder: 1, createdAt: at(11),
        visit: {
          create: {
            status: 'VISITED', visitDate: day('2027-06-13'), visitTime: '13:00', actualCostCents: 3200,
            reflection: 'Stayed for another hour. The cacio e pepe was worth the wait.',
            expenseItems: {
              create: [
                { label: 'Cacio e pepe', quantity: 1, unitAmountCents: 1400, sortOrder: 0 },
                { label: 'Carciofi alla giudia', quantity: 1, unitAmountCents: 1000, sortOrder: 1 },
                { label: 'House wine', quantity: 2, unitAmountCents: 400, sortOrder: 2 },
              ],
            },
          },
        },
        photos: {
          create: [{
            id: DEMO_IDS.lunchPhoto, mimeType: 'image/jpeg', byteSize: lunchJpeg.length,
            data: lunchJpeg, caption: 'A table in the shade', sortOrder: 0,
          }],
        },
      },
    });

    await tx.event.create({
      data: {
        ...rome, id: DEMO_IDS.pantheon, name: 'Pantheon', category: 'SIGHTSEEING', placeName: 'Pantheon',
        address: 'Piazza della Rotonda, 00186 Roma RM, Italy', lat: 41.8986, lng: 12.4769,
        planningNote: 'Check entry availability before you go.', estimatedCostCents: 500, sortOrder: 2, createdAt: at(12),
        visit: {
          create: {
            status: 'SKIPPED', visitDate: day('2027-06-13'), actualCostCents: 0,
            reflection: 'The weather was not good, so we saved it for another day.',
          },
        },
      },
    });

    await tx.event.create({
      data: {
        ...rome, id: DEMO_IDS.sunset, name: 'Sunset by the Tiber', category: 'ACTIVITIES', placeName: 'Ponte Sisto',
        address: 'Ponte Sisto, 00186 Roma RM, Italy', lat: 41.8923, lng: 12.4708,
        planningNote: 'Leave space for a slow evening.', estimatedCostCents: 0, sortOrder: 3, createdAt: at(13),
      },
    });

    await tx.event.create({
      data: {
        tripId: DEMO_IDS.rome, id: DEMO_IDS.gelato, origin: 'UNPLANNED', name: 'Gelato on a whim', category: 'FOOD_DRINK',
        address: 'Via del Governo Vecchio, 00186 Roma RM, Italy', lat: 41.8984, lng: 12.4705,
        sortOrder: 0, createdAt: at(14),
        visit: {
          create: {
            status: 'VISITED', visitDate: day('2027-06-13'), visitTime: '15:30', actualCostCents: 500,
            reflection: 'The best detour. Unplanned.',
            expenseItems: { create: [{ label: 'Two scoops', quantity: 1, unitAmountCents: 500, sortOrder: 0 }] },
          },
        },
        photos: {
          create: [{
            id: DEMO_IDS.gelatoPhoto, mimeType: 'image/jpeg', byteSize: gelatoJpeg.length,
            data: gelatoJpeg, caption: 'Pistachio and stracciatella', sortOrder: 0,
          }],
        },
      },
    });
  });
}

// Run only when executed directly (npm run db:seed), not when imported by the tests.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const prisma = new PrismaClient();
  try {
    await seedDemoData(prisma);
    console.log(`Seeded the demo account ${DEMO_USER.email} with 3 trips.`);
  } finally {
    await prisma.$disconnect();
  }
}
