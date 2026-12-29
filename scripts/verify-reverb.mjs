// Runs only against the isolated CI container and its disposable PostgreSQL service.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const WebSocket = require('../frontend/node_modules/ws');
const base = 'http://127.0.0.1:10000';
const suffix = randomBytes(6).toString('hex');

async function request(path, { method = 'GET', token, body, cookie } = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  assert.ok(response.ok, `${method} ${path} returned ${response.status}`);
  return { data, response };
}

function eventQueue(socket) {
  const events = [];
  const listeners = [];
  socket.on('message', (raw) => {
    const event = JSON.parse(raw.toString());
    const match = listeners.find((listener) => listener.name === event.event);
    if (match) {
      listeners.splice(listeners.indexOf(match), 1);
      match.resolve(event);
    } else {
      events.push(event);
    }
  });
  return (name) => {
    const queued = events.find((event) => event.event === name);
    if (queued) {
      events.splice(events.indexOf(queued), 1);
      return Promise.resolve(queued);
    }
    return new Promise((resolve, reject) => {
      const listener = { name, resolve };
      listeners.push(listener);
      setTimeout(() => {
        const index = listeners.indexOf(listener);
        if (index >= 0) {
          listeners.splice(index, 1);
          reject(new Error(`Timed out waiting for ${name}`));
        }
      }, 12000).unref();
    });
  };
}

const socket = new WebSocket('ws://127.0.0.1:10000/app/ci-key?protocol=7&client=js&version=8.4.0&flash=false', {
  headers: { Origin: base },
});
const nextEvent = eventQueue(socket);

try {
  const connected = await nextEvent('pusher:connection_established');
  const socketId = JSON.parse(connected.data).socket_id;

  const password = `Ci${randomBytes(18).toString('hex')}!`;
  const owner = (await request('/owner/register', {
    method: 'POST',
    body: { name: 'CI Owner', email: `ci-${suffix}@example.test`, password, password_confirmation: password },
  })).data;
  assert.ok(owner.token);
  const token = owner.token;
  const restaurant = (await request('/restaurants', {
    method: 'POST', token, body: { name: 'CI Restaurant', slug: `ci-${suffix}` },
  })).data;
  const menu = (await request('/menu/bulk-save', {
    method: 'POST', token, body: { restaurant_id: restaurant.id, menu_version: 0, categories: [{ name: 'Mains', items: [{ name: 'Soup', price: 12.5 }] }] },
  })).data;
  const table = (await request('/tables', {
    method: 'POST', token, body: { restaurant_id: restaurant.id, number: 'CI1' },
  })).data;

  const channel = `private-restaurant.${restaurant.id}.orders`;
  const authResponse = await fetch(`${base}/api/broadcasting/auth`, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ socket_id: socketId, channel_name: channel }),
  });
  assert.equal(authResponse.status, 200, 'Private channel authorization failed');
  const auth = await authResponse.json();
  socket.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: auth.auth, channel } }));
  await nextEvent('pusher_internal:subscription_succeeded');

  const publicPath = `/r/${restaurant.slug}/${table.qr_token}`;
  const { data: placed, response } = await request(`${publicPath}/order`, {
    method: 'POST', body: { items: [{ menu_item_id: menu.categories[0].items[0].id, quantity: 2 }] },
  });
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie?.startsWith('qurve_guest_device='));
  const placedEvent = await nextEvent('App\\Events\\OrderPlaced');
  assert.equal(JSON.parse(placedEvent.data).order.id, placed.order_id);

  const progress = await request(`/orders/${placed.order_id}`, { method: 'PATCH', token, body: { status: 'in_progress' } });
  assert.equal(progress.data.status, 'in_progress');
  const statusEvent = await nextEvent('App\\Events\\OrderStatusUpdated');
  assert.equal(JSON.parse(statusEvent.data).order.status, 'in_progress');
  const guestStatus = await request(`${publicPath}/orders/${placed.order_id}/status`, { cookie });
  assert.equal(guestStatus.data.status, 'in_progress');

  console.log('Private channel delivered placed and updated order events; guest status matched.');
} finally {
  socket.close();
}
