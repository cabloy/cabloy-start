// eslint-disable
/** tableCell: begin */
export * from '../bean/tableCell.userName.tsx';
import { ITableCellOptionsUserName } from '../bean/tableCell.userName.tsx';
import 'zova-module-a-table';
declare module 'zova-module-a-table' {

    export interface ITableCellRecord {
      'start-username:userName': ITableCellOptionsUserName;
    }


}
declare module 'zova-module-start-username' {

        export interface TableCellUserName {
          /** @internal */
          get scope(): ScopeModuleStartUsername;
        }

        export interface TableCellUserName {
          get $beanFullName(): 'start-username.tableCell.userName';
          get $onionName(): 'start-username:userName';
          get $onionOptions(): ITableCellOptionsUserName;
        }
}
/** tableCell: end */
/** tableCell: begin */
import type { TableCellUserName } from '../bean/tableCell.userName.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'start-username.tableCell.userName': TableCellUserName;
  }
}
/** tableCell: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleStartUsername extends BeanScopeBase {}

export interface ScopeModuleStartUsername {
  util: BeanScopeUtil;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'start-username': ScopeModuleStartUsername;
  }






}

/** scope: end */
