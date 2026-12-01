import type {
  IResourceRenderTableActionRowOptionsAction,
  IResourceTableActionRowOptionsBase,
  TypeTableCellRenderComponent,
} from 'zova-module-a-openapi';
import type {
  IJsxRenderContextTableCell,
  ITableCellRender,
  NextTableCellRender,
} from 'zova-module-a-table';

import { Comment, Fragment, isVNode, Text, VNode } from 'vue';
import { BeanBase } from 'zova';
import { IJsxRenderContextTableColumn, TableCell } from 'zova-module-a-table';

import { ZRowOperations } from '../.metadata/component/rowOperations.ts';

declare module 'zova-module-a-openapi' {
  export interface IResourceTableActionRowRecord {
    'start-table:actionOperationsRow'?: ITableCellOptionsActionOperationsRow;
  }
}

export interface ITableCellOptionsActionOperationsRow extends IResourceTableActionRowOptionsBase {
  actions?: IResourceRenderTableActionRowOptionsAction[];
}

@TableCell<ITableCellOptionsActionOperationsRow>()
export class TableCellActionOperationsRow extends BeanBase implements ITableCellRender {
  async checkVisible(
    options: ITableCellOptionsActionOperationsRow,
    renderContext: IJsxRenderContextTableColumn,
  ): Promise<boolean> {
    const { $celScope, $host, $$table } = renderContext;
    const permissions = $celScope.permissions;
    const actions = options.actions;
    if (!actions || actions.length === 0) return false;
    // renders
    const renders: TypeTableCellRenderComponent[] = [];
    for (const action of actions) {
      const actionName = action.name;
      const actionRender = action.render;
      const permissionHint = action.options?.permission;
      if ($host.$passport.checkPermission(permissions, actionName, permissionHint)) {
        if (!actionRender) throw new Error(`should specify action render: ${actionName}`);
        renders.push(actionRender);
      }
    }
    await $$table.cellRenderPrepare(renders);
    return renders.length > 0;
  }

  render(
    options: ITableCellOptionsActionOperationsRow,
    renderContext: IJsxRenderContextTableCell,
    _next: NextTableCellRender,
  ) {
    const { $celScope, $host, $$table } = renderContext;
    const permissions = $celScope.permissions;
    const actions = options.actions;
    if (!actions || actions.length === 0) return;
    const data = renderContext.cellContext.row.original as Record<string, unknown>;
    const domPrimaryActions: VNode[] = [];
    const domOverflowActions: VNode[] = [];
    actions.forEach(action => {
      const actionName = action.name;
      const permissionHint = action.options?.permission;
      if (!$host.$passport.checkPermission(permissions, actionName, permissionHint, data)) return;
      const options2 = Object.assign({ key: actionName }, action.options);
      const domAction = $$table.cellRender(action.render!, options2, renderContext);
      if (!this._hasContent(domAction)) return;
      if (action.options?.placement === 'overflow') {
        domOverflowActions.push(domAction as VNode);
      } else {
        domPrimaryActions.push(domAction as VNode);
      }
    });
    if (domPrimaryActions.length === 0 && domOverflowActions.length === 0) return;
    return (
      <ZRowOperations
        compact={$$table.compact}
        overflow={domOverflowActions.length > 0}
        class={options.class}
        slotPrimary={() => <>{domPrimaryActions}</>}
        slotOverflow={() => <>{domOverflowActions}</>}
      />
    );
  }

  private _hasContent(value: unknown): boolean {
    if (value === undefined || value === null || typeof value === 'boolean') return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.some(item => this._hasContent(item));
    if (!isVNode(value)) return true;
    if (value.type === Comment) return false;
    if (value.type === Text || value.type === Fragment) return this._hasContent(value.children);
    if (typeof value.type === 'string') return this._hasContent(value.children);
    // Component renderers stay opaque: preserve their VNode and runtime ownership.
    return true;
  }
}
