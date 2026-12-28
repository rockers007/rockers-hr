import { primaryFrontendUrl } from './frontend-url';

describe('primaryFrontendUrl', () => {
  it('takes the first real address from a CORS list', () => {
    expect(
      primaryFrontendUrl(
        'https://hr.rockerstech.com,https://rockers-hr.vercel.app,https://*.vercel.app,http://localhost:3000',
      ),
    ).toBe('https://hr.rockerstech.com');
  });

  it('skips wildcards, spaces and trailing slashes', () => {
    expect(primaryFrontendUrl(' https://*.vercel.app, https://a.example/ ')).toBe(
      'https://a.example',
    );
  });

  it('falls back to localhost when nothing is set', () => {
    expect(primaryFrontendUrl(undefined)).toBe('http://localhost:3000');
  });
});
