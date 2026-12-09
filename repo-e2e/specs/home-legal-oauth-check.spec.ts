import type { Page, Response } from '@playwright/test';

import { expect, test } from '../scripts/managedTest.ts';
import { requestApiOk } from './helpers/cabloy-admin-api.ts';

// OAuth redirects and the exchange contain short-lived credentials, even on loopback.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const fixturePort = process.env.CABLOY_LOCAL_OAUTH_CHECK_PORT;
const version = 'e2e-v1';
const previousVersion = 'e2e-v0';
const accountPath = '/home/user/account';
const consentPath = '/home/legal/legalConsent';
const loginApi = '/api/home/user/passport/login/auth-oauth/oauth/github';
const callbackApi = '/api/auth/passport/callback';
const exchangeApi = '/api/home/user/passport/createPassportJwtFromOauthCode';
const continueApi = '/api/home/user/passport/continueSignin';
const publicationApi = '/api/home/legal/publication';
const isPublicationApi = (url: URL) => url.pathname === publicationApi;

const scenarios = [
  { title: 'Web normal exchange', flavor: 'web', mount: '', stale: false },
  { title: 'Web stale publication and continuation', flavor: 'web', mount: '', stale: true },
  {
    title: 'Admin mounted callback and site admission',
    flavor: 'admin',
    mount: '/admin',
    stale: false,
  },
] as const;

test.skip(
  !process.env.VONA_TEST_RUN_ID || !fixturePort || process.env.CABLOY_HOME_LEGAL_E2E !== '1',
  'Run the managed loopback OAuth fixture',
);

function waitForEndpoint(page: Page, method: 'GET' | 'POST', path: string, origin: string) {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      url.origin === origin &&
      url.pathname === path &&
      response.request().method() === method &&
      !response.request().headers()['x-vona-openapi-schema']
    );
  });
}

async function expectConsentLinks(page: Page, mount: string, expectedVersion: string) {
  for (const [name, document] of [
    ['Terms of Service', 'termsService'],
    ['Privacy Policy', 'privacyPolicy'],
  ]) {
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      `${mount}/home/legal?document=${document}&version=${expectedVersion}`,
    );
  }
}

function hasSession(page: Page) {
  return page
    .context()
    .cookies()
    .then(cookies => cookies.some(cookie => cookie.name === 'token'));
}

for (const { title, flavor, mount, stale } of scenarios) {
  test(
    `Home Legal OAuth: ${title}`,
    { tag: ['@account', `@${flavor}`, '@flow'] },
    async ({ page, request, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      const providerOrigin = `http://127.0.0.1:${fixturePort}`;
      const callbackPath = `${mount}/home/base/authCallback`;
      const initialVersion = stale ? previousVersion : version;
      const loginUrl = `${mount}/login?${new URLSearchParams({ returnTo: accountPath })}`;
      const publication = await request.get(publicationApi, {
        headers: { Accept: 'application/json' },
      });
      expect(publication.ok()).toBe(true);
      expect((await publication.json()).data).toEqual({ publication: { version } });

      let accessToken: string | undefined;
      let fixtureUsername: string | null = null;
      async function completeSignin(response: Response) {
        expect(response.ok(), `Sign-in returned ${response.status()}`).toBe(true);
        const { data } = await response.json();
        expect(data.passport.user.name === fixtureUsername, 'signed in to the owned fixture').toBe(
          true,
        );
        accessToken = data.jwt.accessToken;
        expect(Boolean(accessToken), 'sign-in returned an access token').toBe(true);
        expect(data.legalAcceptance?.legalVersion).toBe(version);
        return data.passport.roles as Array<{ siteIds: string[] }>;
      }

      try {
        if (stale) {
          // Only the browser holds the previous version; Vona keeps its real publication throughout.
          await page.route(isPublicationApi, route =>
            route.fulfill({
              json: { code: 0, data: { publication: { version: previousVersion } } },
            }),
          );
          // Client-side navigation ensures the login starts from that browser query rather than SSR data.
          await page.goto(`/home/login/register?${new URLSearchParams({ returnTo: accountPath })}`);
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
          await page.getByRole('button', { name: 'Login', exact: true }).click();
        } else {
          await page.goto(loginUrl);
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', flavor);
        }
        const consent = page.getByRole('checkbox', { name: /I have read and agree/ });
        const github = page.getByRole('button', { name: 'Sign in with GitHub', exact: true });
        await expectConsentLinks(page, mount, initialVersion);
        await expect(consent).not.toBeChecked();
        await expect(github).toBeDisabled();
        await consent.check();
        const begin = waitForEndpoint(page, 'POST', loginApi, origin);
        await github.click();
        const start = await begin;
        expect(start.status()).toBe(302);
        expect(start.request().headers().origin).toBe(origin);
        const input = new URLSearchParams(start.request().postData()!);
        expect(input.get('legalVersion')).toBe(initialVersion);
        expect(input.has('browserProof')).toBe(true);
        const provider = new URL((await start.headerValue('location'))!);
        expect(provider.origin).toBe(providerOrigin);
        expect(provider.pathname).toBe('/authorize');
        expect(provider.searchParams.get('redirect_uri')).toBe(`${origin}${callbackApi}`);
        expect(provider.searchParams.has('browserProof')).toBe(false);
        const nonceCookie = (await start.headerValues('set-cookie')).find(cookie =>
          cookie.startsWith('vona-oauth-browser='),
        );
        expect(
          Boolean(
            nonceCookie && /; httponly/i.test(nonceCookie) && /; samesite=lax/i.test(nonceCookie),
          ),
        ).toBe(true);

        const release = page.getByRole('button', { name: 'Return to Cabloy', exact: true });
        await expect(release).toBeVisible();
        expect(new URL(page.url()).origin).toBe(providerOrigin);
        fixtureUsername = await release.getAttribute('data-fixture-account');
        expect(fixtureUsername).toMatch(/^e2e-fixture-home-legal-oauth-\d+$/);
        const callback = waitForEndpoint(page, 'GET', callbackApi, origin);
        const callbackPage = waitForEndpoint(page, 'GET', callbackPath, origin);
        const exchange = stale ? undefined : waitForEndpoint(page, 'POST', exchangeApi, origin);
        await release.click();
        const returned = await callback;
        expect(returned.status()).toBe(302);
        const target = new URL((await returned.headerValue('location'))!);
        expect(target.origin).toBe(origin);
        expect(target.pathname).toBe(callbackPath);
        expect(target.searchParams.get('returnTo')).toBe(accountPath);
        expect(new URLSearchParams(target.hash.slice(1)).has('x-vona-signin-challenge')).toBe(
          stale,
        );
        expect(target.searchParams.has('x-vona-oauth-code')).toBe(!stale);
        expect((await callbackPage).ok()).toBe(true);

        let roles: Array<{ siteIds: string[] }>;
        if (stale) {
          await expect.poll(() => new URL(page.url()).pathname).toBe(consentPath);
          expect(await hasSession(page)).toBe(false);
          await expectConsentLinks(page, mount, previousVersion);
          await expect(consent).not.toBeChecked();
          const onward = page.getByRole('button', { name: 'Accept and continue', exact: true });
          await expect(onward).toBeDisabled();
          await consent.check();
          await page.unroute(isPublicationApi);
          const rejection = waitForEndpoint(page, 'POST', continueApi, origin);
          await onward.click();
          const rejected = await rejection;
          expect(rejected.status()).toBe(409);
          expect(rejected.request().postDataJSON().legalVersion).toBe(previousVersion);
          expect(await hasSession(page)).toBe(false);
          await expectConsentLinks(page, mount, version);
          await expect(consent).not.toBeChecked();
          await expect(onward).toBeDisabled();
          await consent.check();
          const continuation = waitForEndpoint(page, 'POST', continueApi, origin);
          await onward.click();
          roles = await completeSignin(await continuation);
        } else {
          roles = await completeSignin(await exchange!);
        }

        const adminDenied =
          flavor === 'admin' &&
          !roles.some(role => role.siteIds.includes('admin') || role.siteIds.includes('*'));
        const destination = adminDenied
          ? '/admin/home/base/errorAccessDenied'
          : `${mount}${accountPath}`;
        await expect.poll(() => new URL(page.url()).pathname).toBe(destination);
        const finalUrl = new URL(page.url());
        expect(finalUrl.searchParams.has('x-vona-oauth-code') || finalUrl.hash !== '').toBe(false);
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', flavor);
        if (adminDenied) {
          await expect(page.getByText('Access denied.', { exact: true })).toBeVisible();
        } else {
          await expect(
            page.getByRole('heading', { name: 'Account Settings', exact: true }),
          ).toBeVisible();
        }
        expect(await hasSession(page)).toBe(true);
      } finally {
        if (accessToken) {
          await requestApiOk(
            request,
            'DELETE',
            '/api/home/user/passportTest/removeCurrentFixture',
            {
              accessToken,
            },
          );
        }
      }
    },
  );
}
