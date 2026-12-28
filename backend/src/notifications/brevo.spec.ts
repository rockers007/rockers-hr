import { parseAddress, sendViaBrevo } from './brevo';

const mail = {
  from: 'Rockers HR <hr@example.com>',
  to: 'emp@example.com',
  subject: 'Hi',
  html: '<p>Hello</p>',
};

describe('brevo', () => {
  afterEach(() => jest.restoreAllMocks());

  it('splits "Name <email>" addresses', () => {
    expect(parseAddress('"Rockers HR" <hr@example.com>')).toEqual({
      name: 'Rockers HR',
      email: 'hr@example.com',
    });
    expect(parseAddress('hr@example.com')).toEqual({ email: 'hr@example.com' });
  });

  it('posts the message and base64 attachments', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 201 }));

    await sendViaBrevo('key', {
      ...mail,
      attachments: [{ filename: 'payslip.pdf', content: Buffer.from('pdf') }],
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init!.headers).toMatchObject({ 'api-key': 'key' });
    expect(JSON.parse(init!.body as string)).toEqual({
      sender: { name: 'Rockers HR', email: 'hr@example.com' },
      to: [{ email: 'emp@example.com' }],
      subject: 'Hi',
      htmlContent: '<p>Hello</p>',
      attachment: [{ name: 'payslip.pdf', content: 'cGRm' }],
    });
  });

  it('throws with the API error when the send is refused', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response('{"code":"unauthorized"}', { status: 401 }),
      );
    await expect(sendViaBrevo('bad', mail)).rejects.toThrow(
      /401.*unauthorized/,
    );
  });
});
