import { describe, expect, it } from 'vitest';
import { searchBuildings, splitMatch } from './search';
import type { Node } from '@/types';

const node = (id: string, name: string, shortName: string): Node => ({
  id,
  name,
  shortName,
  x: 0,
  y: 0,
  type: 'academic',
  latitude: 0,
  longitude: 0,
  elevation: 0,
});

const nodes = [
  node('eb', 'Engineering Building', 'EB'),
  node('muc', 'Morris University Center', 'MUC'),
  node('lib', 'Lovejoy Library', 'LL'),
  node('ps', 'Parking Lot E', 'E'),
  node('sew', 'Science East Building', 'SE'),
];

describe('searchBuildings', () => {
  it('ranks an exact code above name matches', () => {
    expect(searchBuildings(nodes, 'eb').map((n) => n.id)).toEqual(['eb']);
    expect(searchBuildings(nodes, 'muc')[0].id).toBe('muc');
  });

  it('ranks a name prefix above a later word', () => {
    expect(searchBuildings(nodes, 'e').map((n) => n.id).slice(0, 3)).toEqual(['ps', 'eb', 'sew']);
  });

  it('matches words inside the name', () => {
    expect(searchBuildings(nodes, 'library').map((n) => n.id)).toEqual(['lib']);
    expect(searchBuildings(nodes, 'univ').map((n) => n.id)).toEqual(['muc']);
  });

  it('returns nothing for an empty query or no match', () => {
    expect(searchBuildings(nodes, '  ')).toEqual([]);
    expect(searchBuildings(nodes, 'zzz')).toEqual([]);
  });
});

describe('splitMatch', () => {
  it('splits around the match, keeping original case', () => {
    expect(splitMatch('Lovejoy Library', 'lib')).toEqual(['Lovejoy ', 'Lib', 'rary']);
    expect(splitMatch('Lovejoy Library', 'x')).toEqual(['Lovejoy Library', '', '']);
  });
});
