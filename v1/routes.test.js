import { expect, test } from 'bun:test';
import { legacyRedirect, isDownloadRequest } from './routes.js';

const origin = 'https://yitao.moe';
const redirect = path => legacyRedirect(new URL(path, origin))?.href;

test('historical links use slugs, not new database row ids', () => {
  expect(redirect('/feed/2?ref=rss')).toBe(`${origin}/post/2?ref=rss`);
  expect(redirect('/feed/1')).toBe(`${origin}/about`);
  expect(redirect('/about')).toBeUndefined();
  expect(redirect('/hashtag/abc')).toBe(`${origin}/tags/abc`);
  expect(redirect('/api/blob/images/avatar.gif')).toBe(`${origin}/blob/images/avatar.gif`);
});

test('only the isolated verification and attachment endpoints reach v0', () => {
  const file = `/api/blob/images/attachments/${'a'.repeat(40)}.zip`;
  expect(redirect(file)).toBeUndefined();
  expect(isDownloadRequest('GET', file)).toBe(true);
  expect(isDownloadRequest('GET', '/api/storage/download-config')).toBe(true);
  expect(isDownloadRequest('POST', '/api/storage/download-verify')).toBe(true);
  expect(isDownloadRequest('GET', '/api/storage/download-verify')).toBe(false);
  expect(isDownloadRequest('PUT', file)).toBe(false);
  expect(isDownloadRequest('GET', '/api/blob/cache/client.config.json')).toBe(false);
  expect(isDownloadRequest('GET', '/api/export')).toBe(false);
});
