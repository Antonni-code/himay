import { describe, expect, it } from 'vitest';
import { parseDeny, refuseAddress, refusePort, splitAuthority } from '../src/index.ts';

const deny = parseDeny(['8.8.4.0/24']);

describe('refuseAddress', () => {
  it.each([
    '0.0.0.0',
    '10.0.0.1',
    '100.64.0.1',
    '100.100.100.200',
    '127.0.0.1',
    '127.255.255.254',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.0.0.1',
    '192.0.2.1',
    '192.168.1.1',
    '198.18.0.1',
    '198.51.100.1',
    '203.0.113.5',
    '224.0.0.1',
    '240.0.0.1',
    '255.255.255.255',
    '168.63.129.16',
    '8.8.4.4',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:8.8.8.8',
    '::127.0.0.1',
    '64:ff9b::7f00:1',
    '64:ff9b:1::1',
    '100::1',
    '2001::1',
    '2001:db8::1',
    '2002:7f00:1::',
    'fc00::1',
    'fd00:ec2::254',
    'fe80::1',
    'fec0::1',
    'ff02::1',
    '5f00::1',
    'fe80::1%eth0',
    'localhost',
    '',
    '127.1.',
    '999.1.1.1',
  ])('refuses %s', (address) => {
    expect(refuseAddress(address, deny)).toEqual(expect.any(String));
  });

  it.each(['8.8.8.8', '1.1.1.1', '93.184.215.14', '2606:4700:4700::1111', '2a00:1450:4001:82a::200e'])(
    'allows %s',
    (address) => {
      expect(refuseAddress(address, deny)).toBeNull();
    },
  );
});

it('allows only the web ports', () => {
  expect(refusePort(80)).toBeNull();
  expect(refusePort(443)).toBeNull();
  for (const port of [22, 25, 5432, 6379, 8080, 9090, 0, 65535]) expect(refusePort(port)).toBe('port');
});

it('splits CONNECT targets strictly', () => {
  expect(splitAuthority('A.Example.:443')).toEqual({ host: 'a.example', port: 443 });
  expect(splitAuthority('[::1]:443')).toEqual({ host: '::1', port: 443 });
  for (const bad of [
    'a.example',
    'user@a.example:443',
    'a:b:443',
    'a.example:443/x',
    '[a.example]:443',
    ':443',
  ]) {
    expect(splitAuthority(bad)).toBeNull();
  }
});
