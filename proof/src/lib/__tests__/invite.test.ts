import { describe, expect, it } from 'vitest';

import { usernameFromInvite } from '../invite';

describe('usernameFromInvite', () => {
  it('reads the name from every form the link takes', () => {
    expect(usernameFromInvite('proof://add/lena.laeuft')).toBe('lena.laeuft');
    expect(usernameFromInvite('exp://192.168.178.20:8081/--/add/lena.laeuft')).toBe('lena.laeuft');
    expect(usernameFromInvite('https://example.com/add/jonas_rad/')).toBe('jonas_rad');
    expect(usernameFromInvite('proof://add/Mia.Lifts?ref=qr')).toBe('mia.lifts');
    expect(usernameFromInvite('  proof://add/can.kickt \n')).toBe('can.kickt');
  });

  it('ignores anything that is no Proof invite', () => {
    expect(usernameFromInvite('lena.laeuft')).toBeNull();
    expect(usernameFromInvite('https://example.com/')).toBeNull();
    expect(usernameFromInvite('proof://add/')).toBeNull();
    expect(usernameFromInvite('proof://add/a')).toBeNull();
    expect(usernameFromInvite('proof://add/..x')).toBeNull();
    expect(usernameFromInvite('proof://add/lena/extra')).toBeNull();
    expect(usernameFromInvite('proof://add/%E0%A4%A')).toBeNull();
    expect(usernameFromInvite('proof://readd/lena.laeuft')).toBeNull();
  });
});
