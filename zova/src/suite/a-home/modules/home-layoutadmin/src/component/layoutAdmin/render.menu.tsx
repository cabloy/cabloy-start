import type { VNode } from 'vue';
import type { IIconRecord } from 'zova-module-a-icon';

import { VDivider } from 'vuetify/components';
import { VList, VListSubheader } from 'vuetify/components';
import { BeanRenderBase } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZItemLink } from 'zova-module-home-base';

import { TypeMenuItem, TypeMenuTree } from '../../.metadata/index.ts';

@Render()
export class RenderMenu extends BeanRenderBase {
  _renderMenuItem(item: TypeMenuItem) {
    const titleLocale = item.title ?? '';
    if (item.folder) {
      let domChildren: VNode[] = [];
      domChildren.push(<VListSubheader key={`folder:${item.title}`}>{titleLocale}</VListSubheader>);
      const domChildren2 = this._renderMenuItems(item.children);
      if (domChildren2) {
        domChildren = domChildren.concat(domChildren2);
      }
      return domChildren;
    }
    if (item.separator) {
      return <VDivider></VDivider>;
    }
    const link = item.link ?? undefined;
    let to: any;
    if (!item.external) {
      to = {};
      if (this.$router.isRouterName(link)) {
        to.name = link;
      } else {
        to.path = link;
      }
      if (item.meta?.params && to.name) {
        to.params = item.meta?.params;
      }
      if (item.meta?.query) to.query = item.meta?.query;
    }
    return (
      <ZItemLink
        key={item.title ?? item.name}
        title={titleLocale}
        description={item.description ?? undefined}
        icon={(item.icon ?? undefined) as keyof IIconRecord | undefined}
        href={item.external ? link : undefined}
        to={to}
      ></ZItemLink>
    );
  }

  _renderMenuItems(items?: TypeMenuTree) {
    if (!items) return;
    const domItems: VNode[] = [];
    for (const item of items) {
      const domChildren = this._renderMenuItem(item);
      if (Array.isArray(domChildren)) {
        domItems.push(...domChildren);
      } else {
        domItems.push(domChildren);
      }
    }
    return domItems;
  }

  public render() {
    const menuTree = this.$$modelMenu.menuTree;
    if (!menuTree) return;
    const domItems = this._renderMenuItems(menuTree);
    return <VList>{domItems}</VList>;
  }
}
