import React from 'react';
import Icon, { type IconName } from './Icon';

/** Older names used by the regulations page, now drawn from the shared icon set. */
const names = {
  powerbank: 'powerbank', battery: 'battery', liquid: 'liquid', sharp: 'scissors', meat: 'meat', plant: 'plant', medicine: 'medicine',
  carry: 'carry', checked: 'checked', entry: 'shield', search: 'search', all: 'grid', rules: 'rules',
} as const satisfies Record<string, IconName>;
export type PictogramName = keyof typeof names;

export function Pictogram({ name, size = 24 }: { name: PictogramName; size?: number }) {
  return <Icon name={names[name]} size={size} />;
}
