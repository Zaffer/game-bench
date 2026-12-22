import type { App } from "./main";
export class Net { on = false; host = false; code = ""; status = ""; typed = ""; constructor(public app: App) {} open() {} join(_c: string) {} leave() {} frame(_dt: number) {} send(_a: string, _b: string) {} }
