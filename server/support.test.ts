import { beforeEach, describe, expect, it } from 'vitest';
import * as S from './support';

beforeEach(() => S.resetForTests());
const mk = (now = 1000) => S.createThread({ name: 'Asha', topic: 'refund', message: 'My order was cold', context: 'asked about refunds' }, now);

describe('student side', () => {
  it('creates a waiting thread and hides the token', () => {
    const t = mk();
    expect(t.status).toBe('waiting');
    expect(JSON.stringify(S.studentView(t))).not.toContain(t.token);
    expect(t.messages.map((m) => m.from)).toEqual(['system', 'student']);
  });
  it('rejects empty messages and bad tokens', () => {
    expect(() => S.createThread({ message: '  ' })).toThrow();
    const t = mk();
    expect(() => S.threadFor(t.id, 'wrong')).toThrow();
    expect(() => S.studentSend(t.id, t.token, '')).toThrow();
  });
  it('caps lengths and strips control characters', () => {
    const t = S.createThread({ name: 'x'.repeat(100), message: 'a\u0000b'.repeat(400) });
    expect(t.name.length).toBe(40);
    expect(t.messages[0].text.length).toBeLessThanOrEqual(500);
    expect(t.messages[0].text).not.toContain('\u0000');
  });
  it('stops after the message cap and ends with a rating', () => {
    const t = mk();
    for (let i = t.messages.length; i < S.LIMITS.messages; i++) S.studentSend(t.id, t.token, 'hi');
    expect(() => S.studentSend(t.id, t.token, 'more')).toThrow(/full/);
    S.studentEnd(t.id, t.token, 5);
    expect(t.status).toBe('resolved');
    expect(t.rating).toBe(5);
    expect(() => S.studentSend(t.id, t.token, 'x')).toThrow(/ended/);
  });
  it('expires old chats', () => {
    const t = mk(0);
    S.prune(S.LIMITS.expiryMs + 1);
    expect(() => S.threadFor(t.id, t.token)).toThrow();
  });
});

describe('desk side', () => {
  it('needs the right PIN and locks after repeated misses', () => {
    expect(() => S.deskLogin('0000', 'A', '1234', 0)).toThrow();
    for (let i = 0; i < 4; i++) expect(() => S.deskLogin('x', 'A', '1234', 0)).toThrow();
    expect(() => S.deskLogin('1234', 'A', '1234', 10)).toThrow(/Too many/);
    expect(S.deskLogin('1234', 'A', '1234', S.LIMITS.lockMs + 1)).toBeTruthy();
  });
  it('is honest about who is online and the queue', () => {
    expect(S.status(0)).toEqual({ executivesOnline: 0, waiting: 0 });
    mk(0);
    const tok = S.deskLogin('1234', 'Ravi', '1234', 0);
    expect(S.status(1000)).toEqual({ executivesOnline: 1, waiting: 1 });
    expect(S.status(S.LIMITS.onlineMs + 5).executivesOnline).toBe(0);
    S.deskSession(tok, S.LIMITS.onlineMs + 10);
    expect(S.status(S.LIMITS.onlineMs + 11).executivesOnline).toBe(1);
  });
  it('claim, reply, resolve flow; one executive per chat', () => {
    const t = mk();
    expect(() => S.deskReply(t.id, 'Ravi', 'hi')).toThrow(/Claim/);
    S.deskClaim(t.id, 'Ravi');
    expect(() => S.deskClaim(t.id, 'Meera')).toThrow(/already/);
    S.deskReply(t.id, 'Ravi', 'Sorry about that');
    expect(t.messages.at(-1)).toMatchObject({ from: 'executive', text: 'Sorry about that' });
    S.deskResolve(t.id, 'Ravi');
    expect(S.deskList(5000).find((x) => x.id === t.id)?.status).toBe('resolved');
  });
});
