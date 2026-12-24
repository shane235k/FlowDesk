process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/flowdesk_test';
process.env.JWT_SECRET = 'flowdesk-test-secret-1234567890abcdef';
process.env.JWT_EXPIRES_IN = '24h';
process.env.CLIENT_URL = 'http://localhost:5173';

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/modules/users/user.model.js');
const { requestPasswordReset } = await import('../src/modules/auth/auth.service.js');
const { default: env } = await import('../src/config/env.js');

let server;
let baseUrl;

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
}

describe('FlowDesk Block 1 — Auth & Profile API', () => {
  before(async () => {
    await connectDB(process.env.MONGO_URI);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  after(async () => {
    await User.deleteMany({});
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('1. Successful registration returns 201, sanitized user DTO, and JWT', async () => {
    const { status, data } = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Aryan Singh', email: 'Aryan@FlowDesk.dev', password: 'Password123!' },
    });

    assert.equal(status, 201);
    assert.equal(data.success, true);
    assert.equal(data.data.user.email, 'aryan@flowdesk.dev');
    assert.equal(data.data.user.passwordHash, undefined);
    assert.equal(data.data.user.tokenVersion, undefined);
    assert.ok(data.data.token);
  });

  it('2. Duplicate email registration returns 409', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'User One', email: 'dup@flowdesk.dev', password: 'Password123!' },
    });

    const { status, data } = await api('/auth/register', {
      method: 'POST',
      body: { name: 'User Two', email: 'DUP@flowdesk.dev', password: 'Password123!' },
    });

    assert.equal(status, 409);
    assert.equal(data.success, false);
    assert.equal(data.error.code, 'DUPLICATE_EMAIL');
  });

  it('3. Invalid registration input returns 400 validation error', async () => {
    const { status, data } = await api('/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'not-an-email', password: '123' },
    });

    assert.equal(status, 400);
    assert.equal(data.success, false);
    assert.equal(data.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(data.error.details));
  });

  it('4. Successful login returns 200 and JWT', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'Login User', email: 'login@flowdesk.dev', password: 'Password123!' },
    });

    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: { email: 'login@flowdesk.dev', password: 'Password123!' },
    });

    assert.equal(status, 200);
    assert.equal(data.success, true);
    assert.ok(data.data.token);
    assert.equal(data.data.user.email, 'login@flowdesk.dev');
  });

  it('5. Incorrect password returns 401 with generic message', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'Login User', email: 'wrongpw@flowdesk.dev', password: 'Password123!' },
    });

    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: { email: 'wrongpw@flowdesk.dev', password: 'WrongPassword!' },
    });

    assert.equal(status, 401);
    assert.equal(data.error.message, 'Invalid email or password');
  });

  it('6. Nonexistent email login returns identical 401 generic message', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: { email: 'nobody@flowdesk.dev', password: 'Password123!' },
    });

    assert.equal(status, 401);
    assert.equal(data.error.message, 'Invalid email or password');
  });

  it('7. Missing authentication token returns 401', async () => {
    const { status } = await api('/users/me');
    assert.equal(status, 401);
  });

  it('8. Invalid JWT returns 401', async () => {
    const { status } = await api('/users/me', { token: 'not.a.valid.jwt' });
    assert.equal(status, 401);
  });

  it('9. Expired JWT returns 401', async () => {
    const expiredToken = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), v: 0 },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-1s' }
    );
    const { status } = await api('/users/me', { token: expiredToken });
    assert.equal(status, 401);
  });

  it('10. TokenVersion mismatch invalidates JWT', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Version User', email: 'ver@flowdesk.dev', password: 'Password123!' },
    });
    const userId = reg.data.data.user.id;
    const staleToken = jwt.sign(
      { sub: userId, v: 99 },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '24h' }
    );

    const { status } = await api('/users/me', { token: staleToken });
    assert.equal(status, 401);
  });

  it('11. Successful profile retrieval returns 200 and sanitized DTO', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Profile User', email: 'profile@flowdesk.dev', password: 'Password123!' },
    });

    const { status, data } = await api('/users/me', { token: reg.data.data.token });
    assert.equal(status, 200);
    assert.equal(data.data.user.email, 'profile@flowdesk.dev');
    assert.equal(data.data.user.passwordHash, undefined);
  });

  it('12. Unauthorized profile modification returns 401 and mass assignment is rejected', async () => {
    const unauth = await api('/users/me', {
      method: 'PATCH',
      body: { name: 'Hacker' },
    });
    assert.equal(unauth.status, 401);

    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Safe User', email: 'safe@flowdesk.dev', password: 'Password123!' },
    });

    const massAssign = await api('/users/me', {
      method: 'PATCH',
      token: reg.data.data.token,
      body: { tokenVersion: 999 },
    });
    assert.equal(massAssign.status, 400);
  });

  it('13. Successful password change returns 200', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'PW User', email: 'pwchange@flowdesk.dev', password: 'Password123!' },
    });

    const { status, data } = await api('/users/me/password', {
      method: 'PATCH',
      token: reg.data.data.token,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword456!' },
    });

    assert.equal(status, 200);
    assert.equal(data.success, true);
  });

  it('14. Old token is invalidated after password change', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Invalidate User', email: 'inv@flowdesk.dev', password: 'Password123!' },
    });
    const oldToken = reg.data.data.token;

    await api('/users/me/password', {
      method: 'PATCH',
      token: oldToken,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword456!' },
    });

    const oldCheck = await api('/users/me', { token: oldToken });
    assert.equal(oldCheck.status, 401);

    const newLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'inv@flowdesk.dev', password: 'NewPassword456!' },
    });
    assert.equal(newLogin.status, 200);
  });

  it('15. Expired password-reset token is rejected with 400', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'Reset Exp', email: 'resetexp@flowdesk.dev', password: 'Password123!' },
    });

    const rawToken = 'expired-raw-token-123456';
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await User.updateOne(
      { email: 'resetexp@flowdesk.dev' },
      {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: new Date(Date.now() - 60 * 1000),
      }
    );

    const { status } = await api('/auth/reset-password', {
      method: 'POST',
      body: { token: rawToken, password: 'NewPassword456!' },
    });
    assert.equal(status, 400);
  });

  it('16. Password-reset token is single-use only', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'Reset Once', email: 'resetonce@flowdesk.dev', password: 'Password123!' },
    });

    let loggedLink = '';
    const originalEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    try {
      await requestPasswordReset({ email: 'resetonce@flowdesk.dev' }, (msg) => {
        loggedLink = msg;
      });
    } finally {
      env.NODE_ENV = originalEnv;
    }

    assert.ok(loggedLink.includes('?token='));
    const rawToken = loggedLink.split('?token=')[1].trim();

    const firstReset = await api('/auth/reset-password', {
      method: 'POST',
      body: { token: rawToken, password: 'BrandNewPassword789!' },
    });
    assert.equal(firstReset.status, 200);

    const secondReset = await api('/auth/reset-password', {
      method: 'POST',
      body: { token: rawToken, password: 'AnotherPassword789!' },
    });
    assert.equal(secondReset.status, 400);
  });

  it('17. Forgot-password returns identical generic response for existing and nonexistent emails', async () => {
    await api('/auth/register', {
      method: 'POST',
      body: { name: 'Generic User', email: 'exists@flowdesk.dev', password: 'Password123!' },
    });

    const existingRes = await api('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'exists@flowdesk.dev' },
    });
    const missingRes = await api('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'missing@flowdesk.dev' },
    });

    assert.equal(existingRes.status, 200);
    assert.equal(missingRes.status, 200);
    assert.deepEqual(existingRes.data, missingRes.data);
  });

  it('18. Tutorial dismissal and completion persist on the user profile', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Tour User', email: 'tour@flowdesk.dev', password: 'Password123!' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.data.user.tutorialDismissed, false);
    assert.equal(reg.data.data.user.tutorialCompletedAt, null);

    const token = reg.data.data.token;

    const dismissRes = await api('/users/me', {
      method: 'PATCH',
      token,
      body: { tutorialDismissed: true },
    });
    assert.equal(dismissRes.status, 200);
    assert.equal(dismissRes.data.data.user.tutorialDismissed, true);
    assert.equal(dismissRes.data.data.user.tutorialCompletedAt, null);

    const completeRes = await api('/users/me', {
      method: 'PATCH',
      token,
      body: { tutorialCompleted: true },
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.data.data.user.tutorialDismissed, true);
    assert.ok(completeRes.data.data.user.tutorialCompletedAt);
  });
});
