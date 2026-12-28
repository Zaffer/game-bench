export type SupportId = 'airstrike' | 'sentry' | 'supply' | 'emp';

export interface SupportDef {
  id: SupportId;
  slotIndex: number;
  name: string;
  shortName: string;
  code: string;
  description: string;
  chargeCost: number; // 0..100 requisition energy (fills with kills + passive)
  cooldown: number;
  color: number;
  cssColor: string;
}

export const SUPPORTS: Record<SupportId, SupportDef> = {
  airstrike: {
    id: 'airstrike',
    slotIndex: 0,
    name: 'A-10 STRAFE RUN',
    shortName: 'AIRSTRIKE',
    code: 'CAS-01',
    description: 'Calls close air support along your aim vector with 5 cascading 30mm GAU-8 & HE impacts.',
    chargeCost: 100,
    cooldown: 16,
    color: 0xff4d2e,
    cssColor: '#ff5d3d',
  },
  sentry: {
    id: 'sentry',
    slotIndex: 1,
    name: 'AUTO-SENTRY TURRET',
    shortName: 'SENTRY',
    code: 'TAC-02',
    description: 'Orbital drop pod deploys a twin-barrel M134 automated turret for 28 seconds.',
    chargeCost: 85,
    cooldown: 18,
    color: 0x38d9ff,
    cssColor: '#38d9ff',
  },
  supply: {
    id: 'supply',
    slotIndex: 2,
    name: 'MED & AMMO DROP',
    shortName: 'RESUPPLY',
    code: 'LOG-03',
    description: 'Air-drops a tactical crate restoring HP, ballistic armor plates, grenades, and instant mag fill.',
    chargeCost: 65,
    cooldown: 14,
    color: 0x4be37a,
    cssColor: '#4be37a',
  },
  emp: {
    id: 'emp',
    slotIndex: 3,
    name: 'EMP MORTAR SALVO',
    shortName: 'EMP SALVO',
    code: 'EW-04',
    description: '3 shock-EMP mortar shells stun hostiles, strip shields, and cripple enemy vehicles/bosses.',
    chargeCost: 90,
    cooldown: 15,
    color: 0xa77bff,
    cssColor: '#b088ff',
  },
};

export const SUPPORT_ORDER: SupportId[] = ['airstrike', 'sentry', 'supply', 'emp'];
