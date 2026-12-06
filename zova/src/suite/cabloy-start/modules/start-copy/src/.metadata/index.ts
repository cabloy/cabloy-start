// eslint-disable
/** controller: begin */
export * from '../component/copy/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-start-copy' {

        export interface ControllerCopy {
          /** @internal */
          get scope(): ScopeModuleStartCopy;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerCopy } from '../component/copy/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'start-copy.controller.copy': ControllerCopy;
  }
}
/** controller: end */

/** components: begin */
export * from './component/copy.ts';
import { ZCopy } from './component/copy.ts';
export const components = {
  'copy': ZCopy,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'start-copy:copy': ControllerCopy;
}
export interface IZovaComponentRecord {
  'start-copy:copy': typeof ZCopy;
}
}
/** components: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, TypeModuleLocales, TypeLocaleBase } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleStartCopy extends BeanScopeBase {}

export interface ScopeModuleStartCopy {
  util: BeanScopeUtil;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'start-copy': ScopeModuleStartCopy;
  }



  export interface IBeanScopeLocale {
    'start-copy': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `start-copy::${K}` {
  return `start-copy::${key}`;
}
/** scope: end */
