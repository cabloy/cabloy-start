import type { IResourceTableCellOptionsBase } from 'zova-module-a-openapi';
import type { IJsxRenderContextTableCell, ITableCellRender } from 'zova-module-a-table';

import { VAvatar } from 'vuetify/components';
import { BeanBase } from 'zova';
import { TableCell } from 'zova-module-a-table';
import { resolveImagePreviewUrl } from 'zova-module-start-image';

declare module 'zova-module-a-openapi' {
  export interface IResourceTableCellRecord {
    'start-username:userName'?: ITableCellOptionsUserName;
  }
}

export interface ITableCellOptionsUserName extends IResourceTableCellOptionsBase {
  relationName?: string;
}

interface IUserNameValue {
  displayName?: unknown;
  name?: unknown;
  avatar?: unknown;
}

function nonBlank(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

@TableCell<ITableCellOptionsUserName>({ class: 'd-inline-flex align-center ga-2 mw-100' })
export class TableCellUserName extends BeanBase implements ITableCellRender {
  render(
    options: ITableCellOptionsUserName,
    { cellContext, $celScope }: IJsxRenderContextTableCell,
  ) {
    let user: unknown = cellContext.getValue();
    const row = cellContext.row.original;
    if (!this._isUserNameValue(user)) {
      if (options.relationName) {
        user = row[options.relationName];
      } else if (cellContext.column.id === 'name') {
        user = { name: user, avatar: row.avatar };
      }
    }
    if (!this._isUserNameValue(user)) return $celScope.fallbackValue;
    const name = nonBlank(user.displayName) ?? nonBlank(user.name);
    if (!name) return $celScope.fallbackValue;
    const avatar = nonBlank(user.avatar);
    const src = avatar
      ? resolveImagePreviewUrl(avatar, this.sys.config.api.baseURL)
      : this.bean.scope('home-base').config.avatar.empty;
    return (
      <div class={options.class}>
        <VAvatar image={src} size={24} />
        <span class="text-truncate">{name}</span>
      </div>
    );
  }

  private _isUserNameValue(value: unknown): value is IUserNameValue {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
