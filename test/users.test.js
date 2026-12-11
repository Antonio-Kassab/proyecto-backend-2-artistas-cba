import test, { mock } from 'node:test';
import assert from 'node:assert';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { generateToken } from '../src/utils/jwt.js';

const createAuthCookie = (user) => {
  const token = generateToken(user);
  return `currentUser=${token}`;
};

test('GET /api/users debe devolver 401 si no se envía cookie de sesión', async () => {
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/users`);

    assert.strictEqual(response.status, 401);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No autenticado');
  } finally {
    server.close();
  }
});

test('GET /api/users debe devolver 403 si el usuario tiene rol user', async () => {
  const cookie = createAuthCookie({
    id: '64a1b2c3d4e5f60000000104',
    email: 'ana@mail.com',
    role: 'user'
  });
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/users`, {
      headers: { Cookie: cookie }
    });

    assert.strictEqual(response.status, 403);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No tenés permisos para realizar esta acción');
  } finally {
    server.close();
  }
});

test('GET /api/users debe devolver 403 si el usuario tiene rol organizer', async () => {
  const cookie = createAuthCookie({
    id: '64a1b2c3d4e5f60000000101',
    email: 'director@casting.com',
    role: 'organizer'
  });
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/users`, {
      headers: { Cookie: cookie }
    });

    assert.strictEqual(response.status, 403);

    const body = await response.json();
    assert.strictEqual(body.status, 'error');
    assert.strictEqual(body.message, 'No tenés permisos para realizar esta acción');
  } finally {
    server.close();
  }
});

test('GET /api/users debe devolver 200 sin exponer password cuando el rol es admin', async () => {
  const findMock = mock.method(User, 'find', async () => [
    {
      _id: '64a1b2c3d4e5f60000000104',
      first_name: 'Ana',
      last_name: 'Perez',
      email: 'ana@mail.com',
      password: 'hash_que_no_debe_salir',
      role: 'user'
    },
    {
      _id: '64a1b2c3d4e5f60000000103',
      first_name: 'Admin',
      last_name: 'Sistema',
      email: 'admin@casting.com',
      role: 'admin'
    }
  ]);

  const cookie = createAuthCookie({
    id: '64a1b2c3d4e5f60000000103',
    email: 'admin@casting.com',
    role: 'admin'
  });
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/users`, {
      headers: { Cookie: cookie }
    });

    assert.strictEqual(response.status, 200);

    const body = await response.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(body.payload.length, 2);
    assert.strictEqual(body.payload[0].password, undefined);
    assert.deepStrictEqual(body.payload[0], {
      id: '64a1b2c3d4e5f60000000104',
      first_name: 'Ana',
      last_name: 'Perez',
      email: 'ana@mail.com',
      role: 'user'
    });
  } finally {
    findMock.mock.restore();
    server.close();
  }
});

test('POST /api/sessions/register debe ignorar role del body y asignar user por defecto', async () => {
  const findOneMock = mock.method(User, 'findOne', async () => null);
  const createMock = mock.method(User, 'create', async (userData) => ({
    _id: '64a1b2c3d4e5f60000000199',
    ...userData,
    role: 'user'
  }));

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const response = await fetch(`http://localhost:${port}/api/sessions/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: 'Intruso',
        last_name: 'Test',
        email: 'intruso@mail.com',
        password: 'Password123',
        role: 'admin'
      })
    });

    assert.strictEqual(response.status, 201);

    const savedArg = createMock.mock.calls[0].arguments[0];
    assert.strictEqual(savedArg.role, undefined);

    const body = await response.json();
    assert.strictEqual(body.payload.role, 'user');
  } finally {
    findOneMock.mock.restore();
    createMock.mock.restore();
    server.close();
  }
});
