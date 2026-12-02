import type { TableIdentity } from 'table-identity';
import type { IDecoratorEntityOptions } from 'vona-module-a-orm';

import { text } from 'vona';
import { $makeMetadata, Api, v } from 'vona-module-a-openapiutils';
import { Entity, EntityBase } from 'vona-module-a-orm';
import z from 'zod';
import { ZovaRender } from 'zova-rest-cabloy-start-admin';

import { $locale } from '../.metadata/locales.ts';

export const studentLevelItems = [
  { value: 1, title: $locale('LevelBeginner') },
  { value: 2, title: $locale('LevelIntermediate') },
  { value: 3, title: $locale('LevelAdvanced') },
];

const studentLevelDescription = studentLevelItems
  .map(({ value, title }) => {
    const prefix = `${value}=`;
    return text`${prefix}${title}`;
  })
  .reduce((description, item) => text`${description}; ${item}`);

export interface IEntityOptionsStudent extends IDecoratorEntityOptions {}

@Entity<IEntityOptionsStudent>('trainingStudent', {
  openapi: { title: $locale('Student') },
  fields: {
    id: $makeMetadata(ZovaRender.order(1, 'core'), ZovaRender.column({ width: 70, fixed: 'left' })),
    iid: $makeMetadata(ZovaRender.visible(false)),
    deleted: $makeMetadata(ZovaRender.visible(false)),
    createdAt: $makeMetadata(
      ZovaRender.order(-2, 'max'),
      ZovaRender.column({ align: 'center', width: 180 }),
      ZovaRender.field('start-date:formFieldDate'),
      ZovaRender.cell('start-date:date'),
    ),
    updatedAt: $makeMetadata(
      ZovaRender.order(-1, 'max'),
      ZovaRender.field('start-date:formFieldDate'),
      ZovaRender.cell('start-date:date'),
    ),
  },
})
export class EntityStudent extends EntityBase {
  @Api.field(
    v.title($locale('StudentName')),
    v.required(),
    v.min(2),
    ZovaRender.order(1),
    ZovaRender.column({
      align: 'left',
      width: 240,
      fixed: 'left',
      sortDescFirst: true,
    }),
    ZovaRender.cell('start-table:actionView'),
  )
  name: string;

  @Api.field(
    v.title($locale('Mobile')),
    v.required(),
    v.min(11),
    v.serializerReplace({
      patternFrom: /^(\d{3})\d{4}(\d+)$/,
      patternTo: '$1****$2',
    }),
    ZovaRender.order(3),
  )
  mobile: string;

  @Api.field(
    v.title($locale('StudentImage')),
    v.optional(),
    ZovaRender.order(4),
    ZovaRender.field('start-image:formFieldImage', {
      imageScene: 'training-student:studentImage',
      relationName: 'image',
    }),
    ZovaRender.cell('start-image:image', { relationName: 'image' }),
    v.tableIdentity(),
  )
  imageId?: TableIdentity;

  @Api.field(ZovaRender.visible(false), v.nullable(), v.tableIdentity())
  departmentId: TableIdentity | null;

  @Api.field(ZovaRender.visible(false), v.required(), v.tableIdentity())
  userIdOwner: TableIdentity;

  @Api.field(
    v.title($locale('Level')),
    v.description(studentLevelDescription),
    v.required(),
    ZovaRender.order(5),
    ZovaRender.column({ align: 'center', width: 140 }),
    ZovaRender.field('training-student:formFieldLevel', {
      items: studentLevelItems,
      placeholder: $locale('Level'),
    }),
    ZovaRender.cell('training-student:level', { items: studentLevelItems }),
    z.union([z.literal(1), z.literal(2), z.literal(3)]),
  )
  level: number;
}
