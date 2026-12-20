import { describe, it, expect } from 'vitest';
import { WakeLockService } from '../../src/services/WakeLockService';

function fakeNav() {
  const calls: string[] = [];
  const nav = { wakeLock: { request: async () => { calls.push('request'); return { release: async () => { calls.push('release'); }, addEventListener() {} }; } } };
  return { nav: nav as unknown as Navigator, calls };
}

describe('WakeLockService', () => {
  it('does not throw without wakeLock support', async () => {
    const w = new WakeLockService({} as Navigator, document);
    await expect(w.acquire()).resolves.toBeUndefined();
    await expect(w.release()).resolves.toBeUndefined();
  });
  it('re-acquires when the page becomes visible again while active', async () => {
    const { nav, calls } = fakeNav();
    const w = new WakeLockService(nav, document);
    await w.acquire();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve(); await Promise.resolve();
    expect(calls.filter(c => c === 'request')).toHaveLength(2);
  });
  it('does not re-acquire after release', async () => {
    const { nav, calls } = fakeNav();
    const w = new WakeLockService(nav, document);
    await w.acquire(); await w.release();
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(calls.filter(c => c === 'request')).toHaveLength(1);
  });
  it('swallows request errors', async () => {
    const nav = { wakeLock: { request: async () => { throw new Error('NotAllowed'); } } } as unknown as Navigator;
    await expect(new WakeLockService(nav, document).acquire()).resolves.toBeUndefined();
  });
});
