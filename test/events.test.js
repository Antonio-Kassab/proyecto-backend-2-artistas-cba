import test, { mock } from 'node:test';
import assert from 'node:assert';
import app from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { generateToken } from '../src/utils/jwt.js';

const ORGANIZER_A_ID = '64a1b2c3d4e5f60000000101';
const ORGANIZER_B_ID = '64a1b2c3d4e5f60000000102';
const ADMIN_ID = '64a1b2c3d4e5f60000000103';
const USER_ID = '64a1b2c3d4e5f60000000104';
const EVENT_ID = '64a1b2c3d4e5f60000000201';

const createAuthCookie = (user) => {
  const token = generateToken(user);
  return `currentUser=${token}`;
};

const validEventPayload = {
  title: 'Casting Teatro Independiente',
  description: 'Audición abierta para obra dramática en Córdoba',
  category: 'Teatro',
  date: '2026-11-20T18:00:00.000Z',
  location: 'Teatro Real, Córdoba Capital',
  capacity: 40,
  price: 0,
  status: 'published'
};

test('POST /api/events debe devolver 401 si no se envía cookie de sesión', async () => {
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validEventPayload)
    });

    assert.strictEqual(response.status, 401);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No autenticado');
  } finally {
    server.close();
  }
});

test('POST /api/events debe devolver 403 si el usuario autenticado tiene rol user', async () => {
  const cookie = createAuthCookie({ id: USER_ID, email: 'ana@mail.com', role: 'user' });
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify(validEventPayload)
    });

    assert.strictEqual(response.status, 403);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No tenés permisos para realizar esta acción');
  } finally {
    server.close();
  }
});

test('POST /api/events debe devolver 201 si el rol es organizer y asignar su id como organizer', async () => {
  const createMock = mock.method(Event, 'create', async (data) => ({
    _id: EVENT_ID,
    ...data
  }));
  const cookie = createAuthCookie({
    id: ORGANIZER_A_ID,
    email: 'director@casting.com',
    role: 'organizer'
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify(validEventPayload)
    });

    assert.strictEqual(response.status, 201);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.id, EVENT_ID);
    assert.strictEqual(body.payload.title, validEventPayload.title);
    assert.strictEqual(body.payload.organizer, ORGANIZER_A_ID);
  } finally {
    createMock.mock.restore();
    server.close();
  }
});

test('POST /api/events debe devolver 201 si el rol es admin', async () => {
  const createMock = mock.method(Event, 'create', async (data) => ({
    _id: EVENT_ID,
    ...data
  }));
  const cookie = createAuthCookie({ id: ADMIN_ID, email: 'admin@casting.com', role: 'admin' });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify(validEventPayload)
    });

    assert.strictEqual(response.status, 201);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.organizer, ADMIN_ID);
  } finally {
    createMock.mock.restore();
    server.close();
  }
});

test('PUT /api/events/:eid debe devolver 403 si un organizer intenta modificar un evento ajeno', async () => {
  const findByIdMock = mock.method(Event, 'findById', async () => ({
    _id: EVENT_ID,
    ...validEventPayload,
    organizer: ORGANIZER_A_ID
  }));
  const cookie = createAuthCookie({
    id: ORGANIZER_B_ID,
    email: 'otro@casting.com',
    role: 'organizer'
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events/${EVENT_ID}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify({ title: 'Título editado sin permiso' })
    });

    assert.strictEqual(response.status, 403);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No tenés permisos para modificar este evento');
  } finally {
    findByIdMock.mock.restore();
    server.close();
  }
});

test('PUT /api/events/:eid debe devolver 200 si un organizer modifica su propio evento', async () => {
  const findByIdMock = mock.method(Event, 'findById', async () => ({
    _id: EVENT_ID,
    ...validEventPayload,
    organizer: ORGANIZER_A_ID
  }));
  const updateMock = mock.method(Event, 'findByIdAndUpdate', async (_id, data) => ({
    _id: EVENT_ID,
    ...validEventPayload,
    ...data,
    organizer: ORGANIZER_A_ID
  }));
  const cookie = createAuthCookie({
    id: ORGANIZER_A_ID,
    email: 'director@casting.com',
    role: 'organizer'
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events/${EVENT_ID}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify({ title: 'Casting Actualizado' })
    });

    assert.strictEqual(response.status, 200);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.title, 'Casting Actualizado');
    assert.strictEqual(body.payload.organizer, ORGANIZER_A_ID);
  } finally {
    findByIdMock.mock.restore();
    updateMock.mock.restore();
    server.close();
  }
});

test('PUT /api/events/:eid debe devolver 200 si un admin modifica el evento de cualquier organizer', async () => {
  const findByIdMock = mock.method(Event, 'findById', async () => ({
    _id: EVENT_ID,
    ...validEventPayload,
    organizer: ORGANIZER_A_ID
  }));
  const updateMock = mock.method(Event, 'findByIdAndUpdate', async (_id, data) => ({
    _id: EVENT_ID,
    ...validEventPayload,
    ...data,
    organizer: ORGANIZER_A_ID
  }));
  const cookie = createAuthCookie({ id: ADMIN_ID, email: 'admin@casting.com', role: 'admin' });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events/${EVENT_ID}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie
      },
      body: JSON.stringify({ capacity: 80 })
    });

    assert.strictEqual(response.status, 200);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.capacity, 80);
  } finally {
    findByIdMock.mock.restore();
    updateMock.mock.restore();
    server.close();
  }
});

test('PATCH /api/events/:eid/cancel debe devolver 403 si un organizer intenta cancelar evento ajeno', async () => {
  const findByIdMock = mock.method(Event, 'findById', async () => ({
    _id: EVENT_ID,
    ...validEventPayload,
    organizer: ORGANIZER_A_ID
  }));
  const cookie = createAuthCookie({
    id: ORGANIZER_B_ID,
    email: 'otro@casting.com',
    role: 'organizer'
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events/${EVENT_ID}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: cookie }
    });

    assert.strictEqual(response.status, 403);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No tenés permisos para modificar este evento');
  } finally {
    findByIdMock.mock.restore();
    server.close();
  }
});

test('PATCH /api/events/:eid/cancel debe devolver 200 si el organizer dueño cancela su evento', async () => {
  const findByIdMock = mock.method(Event, 'findById', async () => ({
    _id: EVENT_ID,
    ...validEventPayload,
    organizer: ORGANIZER_A_ID
  }));
  const updateMock = mock.method(Event, 'findByIdAndUpdate', async (_id, data) => ({
    _id: EVENT_ID,
    ...validEventPayload,
    ...data,
    organizer: ORGANIZER_A_ID
  }));
  const cookie = createAuthCookie({
    id: ORGANIZER_A_ID,
    email: 'director@casting.com',
    role: 'organizer'
  });

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/events/${EVENT_ID}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: cookie }
    });

    assert.strictEqual(response.status, 200);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.status, 'cancelled');
  } finally {
    findByIdMock.mock.restore();
    updateMock.mock.restore();
    server.close();
  }
});
