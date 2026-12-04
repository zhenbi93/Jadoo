import './setup.js';
import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import request from 'supertest';
import { DEMO_IDS, DEMO_USER, seedDemoData } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
const date = '2027-06-13';
const trip = `/api/trips/${DEMO_IDS.rome}`;
const visit = { visitDate: date, visitTime: '14:30', actualCostCents: 850, reflection: 'A nice stop.', expenseItems: [{label:'Coffee and cake',quantity:1,unitAmountCents:850}] };
const unplanned = { name: 'Coffee', category: 'food_drink', place: { name: 'Café', address: 'Rome, Italy', lat: 41.9, lng: 12.48 }, ...visit };
before(async () => { await seedDemoData(prisma); });
after(async () => { await prisma.$disconnect(); });
async function login() {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({email:DEMO_USER.email,password:DEMO_USER.password}).expect(200);
  return agent;
}

test('Journal reads planned and unplanned events in order; authentication and date validation', async () => {
  await request(app).get(`${trip}/journal?date=${date}`).expect(401);
  const agent=await login();
  await agent.get(`${trip}/journal`).expect(400);
  await agent.get(`${trip}/journal?date=2027-02-30`).expect(400);
  const result=await agent.get(`${trip}/journal?date=${date}`).expect(200);
  assert.deepEqual(result.body.events.map((e:{id:string})=>e.id),[DEMO_IDS.colosseum,DEMO_IDS.lunch,DEMO_IDS.pantheon,DEMO_IDS.sunset,DEMO_IDS.gelato]);
});

test('save skipped and reset preserve original plan and photos', async () => {
  const agent=await login();
  const path=`/api/events/${DEMO_IDS.colosseum}/visit`;
  try {
    const skipped=await agent.put(path).send({...visit,status:'skipped'}).expect(200);
    assert.equal(skipped.body.event.visit.actualCostCents,0);
    assert.equal(skipped.body.event.visit.expenseItems.length,0);
    assert.equal(skipped.body.event.estimatedCostCents,1800);
    const reset=await agent.delete(path).expect(200);
    assert.equal(reset.body.event.status,'planned');
    assert.equal(reset.body.event.visit,null);
    assert.equal(reset.body.event.photoCount,1);
  } finally { await seedDemoData(prisma); }
});

test('add, update and delete unplanned event with persisted visit, expenses and photos', async () => {
  const agent=await login();
  await agent.post(`${trip}/visits`).send({...unplanned,actualCostCents:1}).expect(400);
  const created=await agent.post(`${trip}/visits`).send(unplanned).expect(201);
  const event=created.body.event;
  assert.equal(event.origin,'unplanned');
  assert.equal(event.plannedDate,null);
  const base=`/api/events/${event.id}`;
  try {
    const detail=await agent.get(base).expect(200);
    assert.equal(detail.body.event.visit.actualCostCents,850);
    await agent.put(`${base}/visit`).send({...visit,status:'skipped'}).expect(400);
    await agent.delete(`${base}/visit`).expect(409);
    const updated=await agent.patch(`${base}/unplanned-visit`).send({...unplanned,name:'Coffee with friends',reflection:'Updated.'}).expect(200);
    assert.equal(updated.body.event.name,'Coffee with friends');
    assert.equal(updated.body.event.visit.reflection,'Updated.');
    const jpeg=await prisma.photo.findUniqueOrThrow({where:{id:DEMO_IDS.colosseumPhoto}});
    await agent.post(`${base}/photos`).attach('photos',Buffer.from('not a photo'),{filename:'invalid.jpg',contentType:'image/jpeg'}).expect(415);
    const upload=await agent.post(`${base}/photos`).attach('photos',Buffer.from(jpeg.data),{filename:'coffee.jpg',contentType:'image/jpeg'}).expect(201);
    const photo=upload.body.photos[0];
    await agent.get(photo.url).expect(200).expect('Content-Type',/image\/jpeg/);
    const edited=await agent.patch(`/api/photos/${photo.id}`).send({caption:'Coffee',sortOrder:1}).expect(200);
    assert.equal(edited.body.photo.caption,'Coffee');
    await agent.delete(`/api/photos/${photo.id}`).expect(204);
    await agent.get(photo.url).expect(404);
    const second=await agent.post(`${base}/photos`).attach('photos',Buffer.from(jpeg.data),{filename:'coffee.jpg',contentType:'image/jpeg'}).expect(201);
    await agent.delete(`${base}/unplanned-visit`).expect(204);
    await agent.get(base).expect(404);
    assert.equal(await prisma.photo.count({where:{id:second.body.photos[0].id}}),0);
    assert.equal(await prisma.visit.count({where:{eventId:event.id}}),0);
  } finally { await prisma.event.deleteMany({where:{id:event.id}}); }
});
