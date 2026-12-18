// Online co-op (WebRTC). Placeholder interface — implemented in net_impl.
import type { Input, Ev } from '../sim/ent';
export class Net {
  role: '' | 'host' | 'client' = '';
  constructor(public g: any) {}
  host() {} join(_code: string) {} leave() {} update(_dt: number) {} preStep(_inputs: (Input | null)[]) {} postStep() {} onEvent(_ev: Ev) {} onLocalJoin(_l: any) {} saveGuest() {}
}
