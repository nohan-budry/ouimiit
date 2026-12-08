const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const { createApp } = require('../../dist/server/server');
const { openDatabase } = require('../../dist/server/db/database');

async function testMount(t, basePath) {
    const dir = await mkdtemp(path.join(tmpdir(), 'ouimiit-dist-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const database = openDatabase(path.join(dir, 'test.sqlite'));
    t.after(() => database.close());
    const server = createApp(database, { basePath }).listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));
    await once(server, 'listening');

    const origin = `http://127.0.0.1:${server.address().port}`;
    const request = (url, options) => fetch(`${origin}${basePath}${url}`, options);
    if (basePath) {
        const redirect = await request('?id=smoke', { redirect: 'manual' });
        assert.equal(redirect.status, 308);
        assert.equal(redirect.headers.get('location'), `${basePath}/?id=smoke`);
        await redirect.text();
        const outsideMount = await fetch(`${origin}/api/poll?id=smoke`);
        assert.equal(outsideMount.status, 404);
        assert.doesNotMatch(outsideMount.headers.get('content-type'), /application\/json/);
        await outsideMount.text();
    }
    const page = await request('/?id=smoke');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /x-data="planner\(\)"/);
    assert.match(html, /https:\/\/cdn\.tailwindcss\.com/);
    assert.doesNotMatch(html, /cdn\.jsdelivr\.net/);

    const bundle = html.match(/src="(\.\/assets\/[^"\s]+\.js)"/)?.[1];
    const favicon = html.match(/href="(\.\/assets\/[^"\s]+\.svg)"/)?.[1];
    assert.ok(bundle, 'HTML references the built JavaScript bundle');
    assert.ok(favicon, 'HTML references the built favicon');
    for (const [url, contentType] of [[bundle, /javascript/], [favicon, /image\/svg\+xml/]]) {
        const asset = await fetch(new URL(url, page.url));
        assert.equal(asset.status, 200);
        assert.match(asset.headers.get('content-type'), contentType);
        assert.ok((await asset.text()).length > 0);
    }

    const skill = await request('/ouimiit-skill.md');
    assert.equal(skill.status, 200);
    assert.equal(await skill.text(), await readFile(path.join(__dirname, '../../public/ouimiit-skill.md'), 'utf8'));

    const send = (url, method, data) => request(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const date = '2026-12-07';
    const created = await send('/api/poll', 'POST', { id: 'smoke', users: ['Ada'], dates: [date] });
    assert.equal(created.status, 200);
    assert.equal((await created.json()).id, 'smoke');
    const updated = await send('/api/poll?id=smoke', 'PATCH', { user: 'Ada', updates: [{ date, available: true }] });
    assert.equal(updated.status, 200);
    await updated.json();
    const poll = await request('/api/poll?id=smoke');
    assert.equal(poll.status, 200);
    assert.equal((await poll.json()).responses.Ada[date], true);
    const missing = await request('/api/missing');
    assert.equal(missing.status, 404);
    await missing.text();
}

test('the built server works at the root', (t) => testMount(t, ''));
test('the same build works under a configured prefix', (t) => testMount(t, '/ouimiit'));
