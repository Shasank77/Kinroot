import { contactEmailUrl } from '../contact';

describe('contact email', () => {
  it('fills in the address, subject and message', () => {
    const url = contactEmailUrl('help@example.com', 'problem', ' Tasks & lists?\nBoth #1 = 50% \n', 'Kinroot 1.0 on web');
    const [address, query] = url.split('?');
    const [subject, body] = query.split('&').map((part) => decodeURIComponent(part.split('=')[1]));
    expect(address).toBe('mailto:help@example.com');
    expect(subject).toBe('Kinroot: Something isn’t working');
    expect(body).toBe('Tasks & lists?\r\nBoth #1 = 50%\r\n\r\nKinroot 1.0 on web');
  });

  it('writes spaces as %20, because email apps show a plus sign as it is', () => {
    expect(contactEmailUrl('a@b.c', 'idea', 'one two', 'x')).toContain('one%20two');
  });
});
