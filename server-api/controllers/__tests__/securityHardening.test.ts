import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Request, Response } from 'express';
import { assertSafeExternalHttpUrl, UnsafeExternalUrlError } from '../../../src/lib/tinyfish';
import { BroadcastController } from '../BroadcastController';
import { sanitizeTelegramPreviewHtml } from '../../../src/components/admin/CommunityBroadcaster';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '8.8.8.8', family: 4 }]),
}));

describe('Security hardening regressions', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.CRON_SECRET;
    delete process.env.ADMIN_SECRET_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('blocks SSRF internal, loopback, link-local IMDS, IPv6, and non-HTTP URLs in tinyfish', async () => {
    const blockedUrls = [
      'http://127.0.0.1:8080/internal',
      'http://localhost:3000/api/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/secret',
      'http://192.168.1.10/router',
      'http://[::1]:5000/',
      'file:///etc/passwd',
      'javascript:alert(1)',
    ];

    for (const url of blockedUrls) {
      await expect(assertSafeExternalHttpUrl(url)).rejects.toThrow(UnsafeExternalUrlError);
    }

    const safeParsed = await assertSafeExternalHttpUrl('https://www.reuters.com/markets/currencies/');
    expect(safeParsed.hostname).toBe('www.reuters.com');
  });

  it('fails closed on BroadcastController.cronAutoBroadcast when secrets are unset and caller is unauthenticated', async () => {
    const req = {
      headers: {},
      query: {},
      body: {},
    } as unknown as Request;

    let statusCode = 0;
    let payload: unknown = null;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: unknown) {
        payload = body;
        return this;
      },
    } as unknown as Response;

    await BroadcastController.cronAutoBroadcast(req, res);
    expect(statusCode).toBe(401);
    expect(payload).toMatchObject({ success: false, error: 'Unauthorized cron secret' });
  });

  it('sanitizes admin Telegram preview HTML to escape script/img tags and strip javascript links while keeping safe links', () => {
    const dirty =
      '<img src=x onerror=alert(1)><script>alert(9)</script><b>Desk Alert</b> <a href="javascript:alert(2)">Bad</a> <a href="https://www.ifxtrades.com/blog">Read</a>';
    const clean = sanitizeTelegramPreviewHtml(dirty);

    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<img');
    expect(clean).toContain('&lt;img');
    expect(clean).toContain('&lt;script&gt;');
    expect(clean).not.toContain('javascript:alert');
    expect(clean).toContain('<b>Desk Alert</b>');
    expect(clean).toContain('href="https://www.ifxtrades.com/blog"');
  });
});
