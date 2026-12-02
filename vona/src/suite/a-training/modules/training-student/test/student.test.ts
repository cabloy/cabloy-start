import type { DtoStudentSelectRes, EntityStudent } from 'vona-module-training-student';

import assert from 'node:assert';
import { describe, it } from 'node:test';
import { app } from 'vona-mock';
import { createControllerToolCatalog } from 'vona-module-a-ssr';
import {
  DtoStudentCreate,
  DtoStudentDeleteBulk,
  DtoStudentSelectResItem,
  DtoStudentUpdate,
  DtoStudentView,
} from 'vona-module-training-student';

import { DtoDetailRecordResItem } from '../src/dto/detailRecordResItem.tsx';
import { DtoStudentSummary } from '../src/dto/studentSummary.tsx';

describe('student.test.ts', { concurrency: false }, () => {
  it('publishes localized training stage labels in the create tool contract', async () => {
    for (const [locale, description] of [
      ['en-us', '1=Foundation Track; 2=Progress Track; 3=Advanced Workshop'],
      ['zh-cn', '1=基础班; 2=提升班; 3=高级研修班'],
    ] as const) {
      await app.bean.executor.mockCtx(
        async () => {
          const catalog = await createControllerToolCatalog(app, {
            ssrSiteId: 'admin',
            usage: 'agentFunction',
            includeTool: ({ controller, action }) =>
              controller === 'training-student.controller.student' && action === 'create',
          });
          const entry = catalog.tools.get('training-student_student_create');
          assert.ok(entry);
          assert.equal(entry.inputContract.properties?.level?.description, description);
          assert.equal(entry.declaration.inputSchema.properties?.level?.description, description);
        },
        { locale },
      );
    }
  });

  it('action:student:formLayoutMetadata', async () => {
    await app.bean.executor.mockCtx(async () => {
      for (const DtoClass of [DtoStudentCreate, DtoStudentUpdate, DtoStudentView]) {
        const apiJson = await app.bean.openapi.generateJsonOfClass(DtoClass);
        const component = Object.values(apiJson.components!.schemas as any).find(item => {
          return (item as any).properties?.trainingRecords;
        });
        const blocks = (component as any)?.rest?.blocks;
        const formLayout =
          blocks?.[0]?.options?.blocks?.[0]?.options?.blocks?.[0]?.options?.formLayout;
        const tabs = formLayout?.children[0];
        const profileGroup = tabs?.children[0]?.children[0];
        const profileSection = profileGroup?.children[0];
        const descriptionGroup = tabs?.children[0]?.children[1];
        const descriptionSection = descriptionGroup?.children[0];
        const trainingRecordsSection = tabs?.children[1]?.children[1];
        assert.equal(tabs?.type, 'tabs');
        assert.equal(tabs?.id, undefined);
        assert.equal(tabs?.children[1]?.type, 'tab');
        assert.equal(tabs?.children[1]?.id, undefined);
        assert.deepEqual(profileSection?.columns, { default: 1, md: 2 });
        assert.equal(profileGroup?.type, 'group');
        assert.deepEqual(
          profileSection?.children.map(item => item.name),
          ['name', 'mobile', 'imageId'],
        );
        assert.equal(descriptionGroup?.type, 'group');
        assert.deepEqual(
          descriptionSection?.children.map(item => item.name),
          [DtoClass === DtoStudentView ? '_descriptionMarkdown' : 'content'],
        );
        if (DtoClass === DtoStudentView) {
          assert.ok((component as any)?.properties?._descriptionMarkdown?.type?.includes('string'));
          assert.equal(
            (component as any)?.properties?._descriptionMarkdown?.rest?.fieldSource,
            'content.descriptionMarkdown',
          );
          assert.equal(
            (component as any)?.properties?._descriptionMarkdown?.rest?.form?.render,
            'start-markdown:formFieldMarkdown',
          );
          assert.equal((component as any)?.required?.includes('_descriptionMarkdown'), false);
        } else {
          assert.equal(
            (component as any)?.properties?.content?.properties?.descriptionMarkdown?.rest?.form
              ?.render,
            'start-markdown:formFieldMarkdown',
          );
        }
        assert.equal(tabs?.children[1]?.children[0]?.name, 'level');
        assert.deepEqual(
          trainingRecordsSection?.children.map(item => item.name),
          ['trainingRecords'],
        );
      }
    });
  });

  it('action:student:imageScenePolicy', async () => {
    await app.bean.executor.mockCtx(async () => {
      const policy = await app.bean.imageUploadPolicy.resolveSceneUploadPolicy({
        imageScene: 'training-student:studentImage',
      });
      assert.equal(policy.public, true);
      assert.equal(policy.maxSize, 2 * 1024 * 1024);
      assert.deepEqual(policy.mimeTypes, ['image/png', 'image/jpeg', 'image/webp']);
      assert.deepEqual(policy.processing, {
        enableCrop: true,
        cropAspectRatio: 1,
        resize: {
          width: 512,
          height: 512,
          fit: 'cover',
          format: 'jpeg',
          quality: 90,
        },
      });
      for (const DtoClass of [DtoStudentCreate, DtoStudentUpdate, DtoStudentView]) {
        const apiJson = await app.bean.openapi.generateJsonOfClass(DtoClass);
        const component = Object.values(apiJson.components!.schemas as any).find(item => {
          return (item as any).properties?.trainingRecords;
        }) as any;
        const form = component?.properties?.imageId?.rest?.form;
        assert.equal(form?.render, 'start-image:formFieldImage');
        assert.deepEqual(form?.options, {
          imageScene: 'training-student:studentImage',
          relationName: 'image',
        });
      }
    });
  });

  it('action:student:nestedDisplayFieldsReadonly', async () => {
    await app.bean.executor.mockCtx(async () => {
      const input = {
        name: 'Readonly display fields',
        mobile: '13800138000',
        level: 1,
        trainingRecords: [
          {
            id: 101,
            deleted: false,
            name: 'Record',
            sceneImageIds: [201],
            dossierFileIds: [301],
            sceneImages: [{ id: 201 }],
            dossierFiles: [{ id: 301 }],
            trainingRecordSubjects: [{ id: 102, deleted: true, name: 'Math', score: 95 }],
          },
        ],
      };
      const original = structuredClone(input);
      for (const DtoClass of [DtoStudentCreate, DtoStudentUpdate]) {
        const result = await app.bean.validator.validate(DtoClass, input);
        const record = result.trainingRecords?.[0];
        assert.ok(record);
        assert.equal('sceneImages' in record, false);
        assert.equal('dossierFiles' in record, false);
        assert.deepEqual(record.sceneImageIds, [201]);
        assert.deepEqual(record.dossierFileIds, [301]);
        const update = DtoClass === DtoStudentUpdate;
        assert.equal((record as any).id, update ? 101 : undefined);
        assert.equal((record as any).deleted, update ? false : undefined);
        assert.equal((record.trainingRecordSubjects?.[0] as any).id, update ? 102 : undefined);
        assert.equal(
          (record.trainingRecordSubjects?.[0] as any).deleted,
          update ? true : undefined,
        );
        assert.equal(record.trainingRecordSubjects?.[0]?.score, 95);
      }
      assert.deepEqual(input, original);

      for (const DtoClass of [DtoStudentCreate, DtoStudentUpdate, DtoStudentView]) {
        const document = JSON.parse(
          JSON.stringify(await app.bean.openapi.generateJsonOfClass(DtoClass)),
        );
        const resolveSchema = (schema: any): any =>
          schema?.$ref
            ? resolveSchema(document.components.schemas[schema.$ref.split('/').pop()])
            : schema;
        const root = Object.values(document.components.schemas).find(
          (schema: any) => schema.properties?.trainingRecords,
        ) as any;
        const record = resolveSchema(resolveSchema(root.properties.trainingRecords).items);
        for (const field of ['sceneImages', 'dossierFiles']) {
          const property = resolveSchema(record.properties[field]);
          assert.ok([property.type].flat().includes('array'));
          assert.equal(property.rest.readonly, true);
          assert.equal(property.rest.visible, false);
          assert.equal(record.required?.includes(field), false);
        }
        for (const field of ['sceneImageIds', 'dossierFileIds']) {
          assert.ok(record.properties[field]);
          assert.notEqual(resolveSchema(record.properties[field]).rest?.readonly, true);
        }
      }
    });
  });

  it('action:student:bulkDeleteMetadata', async () => {
    await app.bean.executor.mockCtx(async () => {
      const dtoApiJson = await app.bean.openapi.generateJsonOfClass(DtoStudentDeleteBulk);
      const dtoComponent = Object.values(dtoApiJson.components!.schemas as any).find(item => {
        return (item as any).properties?.ids;
      }) as any;
      assert.ok(dtoComponent);
      assert.equal(dtoComponent.required?.includes('ids'), true);
      assert.equal(dtoComponent.properties.ids.minItems, 1);
      assert.equal(dtoComponent.properties.ids.maxItems, 100);

      const apiJson = await app.bean.openapi.generateJsonOfClass(DtoStudentSelectResItem);
      const component = Object.values(apiJson.components!.schemas as any).find(item => {
        return (item as any).properties?._operationsRow;
      }) as any;
      const actions = component.rest.blocks[0].options.blocks[1].options.actions;
      assert.equal(actions.length, 4);
      assert.equal(actions[0].render, 'start-table:actionCreate');
      assert.equal(actions[1].render, 'start-table:actionDeleteBulk');
      assert.deepEqual(actions[1].options, {
        requiresSelection: true,
        selectedMaxIds: 100,
      });
      assert.equal(actions[2].render, 'start-table:actionRefresh');
      assert.deepEqual(actions[2].options, {
        permission: { public: true },
        placement: 'end',
      });
      assert.equal(actions[2].options.requiresSelection, undefined);
      assert.equal(actions[2].options.selectedMaxIds, undefined);
      assert.equal(actions[3].render, 'start-table:actionColumnConfig');
      assert.deepEqual(actions[3].options, {
        permission: { public: true },
        placement: 'end',
      });
    });
  });

  it('action:student:filterFormLayoutMetadata', async () => {
    await app.bean.executor.mockCtx(async () => {
      const apiJson = await app.bean.openapi.generateJsonOfClass(DtoStudentSelectResItem);
      const component = Object.values(apiJson.components!.schemas as any).find(item => {
        return (item as any).properties?._operationsRow;
      });
      const filterBlock = (component as any)?.rest?.blocks?.[0]?.options?.blocks?.[0];
      assert.equal(filterBlock?.render, 'start-page:blockFilter');
      assert.equal(filterBlock?.options?.formFieldLayout?.inline, true);
      assert.deepEqual(
        filterBlock?.options?.blocks?.map(item => item.render),
        ['start-form:blockFormLayout'],
      );
      const formLayout = filterBlock?.options?.blocks?.[0]?.options?.formLayout;
      const filterLayoutChildren = formLayout?.children[0]?.children;
      assert.equal(formLayout?.children[0]?.layout, 'flow');
      assert.equal(formLayout?.children[0]?.columns, undefined);
      assert.equal(filterLayoutChildren?.length, 4);
      assert.deepEqual(
        filterLayoutChildren?.map(item => item.type),
        ['field', 'field', 'field', 'block'],
      );
      assert.deepEqual(
        filterLayoutChildren?.slice(0, 3).map(item => item.name),
        ['name', 'level', 'createdAt'],
      );
      assert.equal(filterLayoutChildren?.[2]?.span, undefined);
      assert.equal(filterLayoutChildren?.[3]?.block?.render, 'start-page:blockFilterActions');
    });
  });

  it('action:student:tableColumnMetadata', async () => {
    await app.bean.executor.mockCtx(async () => {
      const apiJson = await app.bean.openapi.generateJsonOfClass(DtoStudentSelectResItem);
      const component = Object.values(apiJson.components!.schemas as any).find(item => {
        return (item as any).properties?._operationsRow;
      }) as any;
      assert.equal(component.properties.id.rest.table.width, 70);
      assert.equal(component.properties.id.rest.table.enableSorting, undefined);
      assert.deepEqual(
        {
          align: component.properties.name.rest.table.align,
          width: component.properties.name.rest.table.width,
          fixed: component.properties.name.rest.table.fixed,
          enableSorting: component.properties.name.rest.table.enableSorting,
        },
        { align: 'left', width: 240, fixed: 'left', enableSorting: undefined },
      );
      assert.deepEqual(
        {
          align: component.properties.level.rest.table.align,
          width: component.properties.level.rest.table.width,
          enableSorting: component.properties.level.rest.table.enableSorting,
        },
        { align: 'center', width: 140, enableSorting: undefined },
      );
      assert.deepEqual(
        {
          align: component.properties.createdAt.rest.table.align,
          width: component.properties.createdAt.rest.table.width,
          enableSorting: component.properties.createdAt.rest.table.enableSorting,
        },
        { align: 'center', width: 180, enableSorting: undefined },
      );
      assert.deepEqual(
        {
          align: component.properties._operationsRow.rest.table.align,
          width: component.properties._operationsRow.rest.table.width,
          fixed: component.properties._operationsRow.rest.table.fixed,
        },
        { align: 'center', width: 240, fixed: 'right' },
      );
    });
  });

  it('action:student:serverSorting', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      const studentIds: string[] = [];
      const names = ['__StudentSortA__', '__StudentSortZ__'];
      try {
        for (const [index, name] of names.entries()) {
          const studentId = await app.bean.executor.performAction('post', '/training/student', {
            innerAccess: false,
            body: {
              name,
              mobile: `13812345${678 + index}`,
              level: 1,
            },
          });
          studentIds.push(studentId);
          const student = await app.scope('training-student').model.student.getById(studentId);
          assert.equal(student?.departmentId, null);
          assert.equal(String(student?.userIdOwner), String(app.bean.passport.currentUser!.id));
        }
        const ascending: DtoStudentSelectRes = await app.bean.executor.performAction(
          'get',
          '/training/student',
          {
            innerAccess: false,
            query: { name: '__StudentSort', orders: [{ field: 'name', direction: 'asc' }] },
          },
        );
        const descending: DtoStudentSelectRes = await app.bean.executor.performAction(
          'get',
          '/training/student',
          {
            innerAccess: false,
            query: { name: '__StudentSort', orders: [{ field: 'name', direction: 'desc' }] },
          },
        );
        const ascendingIndexes = names.map(name =>
          ascending.list.findIndex(item => item.name === name),
        );
        const descendingIndexes = names.map(name =>
          descending.list.findIndex(item => item.name === name),
        );
        assert.equal(
          ascendingIndexes.every(index => index >= 0),
          true,
        );
        assert.equal(
          descendingIndexes.every(index => index >= 0),
          true,
        );
        assert.equal(ascendingIndexes[0] < ascendingIndexes[1], true);
        assert.equal(descendingIndexes[0] > descendingIndexes[1], true);

        const canonical: DtoStudentSelectRes = await app.bean.executor.performAction(
          'get',
          '/training/student',
          {
            innerAccess: false,
            query: {
              name: '__StudentSort',
              where: { field: 'id', op: 'eq', value: String(studentIds[0]) },
            },
          },
        );
        assert.equal(canonical.total, '1');
        assert.deepEqual(
          canonical.list.map(item => String(item.id)),
          [String(studentIds[0])],
        );
        const conflicting: DtoStudentSelectRes = await app.bean.executor.performAction(
          'get',
          '/training/student',
          {
            innerAccess: false,
            query: {
              name: names[1],
              where: { field: 'id', op: 'eq', value: String(studentIds[0]) },
            },
          },
        );
        assert.equal(conflicting.total, '0');
        assert.deepEqual(conflicting.list, []);
      } finally {
        for (const studentId of studentIds.reverse()) {
          await app
            .scope('training-student')
            .model.studentContent.delete({ studentId }, { disableDeleted: true });
          await app
            .scope('training-student')
            .model.student.deleteById(studentId, { disableDeleted: true });
        }
        await app.bean.passport.signout();
      }
    });
  });

  it('action:student:rejects legacy and internal public query controls', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      try {
        for (const query of [
          { where: { level: { _gte_: 2 } } },
          { where: {} },
          { where: { field: 'mobile', op: 'eq', value: '13812345678' } },
          { where: { field: 'level', op: 'lt', value: 2 } },
          { orders: 'name,desc' },
          { orders: [['name', 'desc']] },
          { orders: [{ field: 'name', order: 'desc' }] },
          { columns: ['name'] },
          { limit: 1 },
          { offset: 1 },
          { joins: [] },
          { include: { content: true } },
          { userIdOwner: 'other-owner' },
          { unknownFilter: 'ignored-before' },
        ]) {
          await assert.rejects(
            () =>
              app.bean.executor.performAction('get', '/training/student', {
                innerAccess: false,
                query,
              }),
            (error: { code?: number }) => error.code === 422,
            JSON.stringify(query),
          );
        }
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:student:emittedDtoSchemas', async () => {
    await app.bean.executor.mockCtx(async () => {
      const summaryApiJson = await app.bean.openapi.generateJsonOfClass(DtoStudentSummary);
      const summaryComponent = Object.values(summaryApiJson.components!.schemas as any).find(
        item => {
          return (item as any).properties?.summaryText;
        },
      ) as any;
      assert.ok(summaryComponent);
      assert.deepEqual(
        Object.keys(summaryComponent.properties).sort(),
        [
          'id',
          'name',
          'mobile',
          'level',
          'descriptionMarkdown',
          'descriptionHtml',
          'levelTitle',
          'descriptionLength',
          'summaryText',
        ].sort(),
      );

      const detailRecordApiJson =
        await app.bean.openapi.generateJsonOfClass(DtoDetailRecordResItem);
      const detailRecordComponent = Object.values(
        detailRecordApiJson.components!.schemas as any,
      ).find(item => (item as any).properties?._lineNumber) as any;
      assert.ok(detailRecordComponent?.properties?._lineNumber);
      assert.equal(detailRecordComponent.required?.includes('_lineNumber'), false);
    });
  });

  it('action:student', async () => {
    await app.bean.executor.mockCtx(async () => {
      // data
      const mobile = '13812345678';
      const maskedMobile = '138****5678';
      const mobileUpdate = '13987654321';
      const maskedMobileUpdate = '139****4321';
      const trainingTime = new Date('2026-03-10T08:00:00.000Z');
      const trainingTimeUpdate = new Date('2026-04-18T13:20:00.000Z');
      const description = `# Student profile

This Markdown description verifies that a Student can retain content beyond the former 255-character storage limit. It includes **bold text**, _emphasis_, a [reference link](https://cabloy.com), and a practical training overview.

- Build foundational knowledge
- Complete guided exercises
- Record outcomes for each session

> Keep this long-form source intact when saving and viewing Student details.`;
      const descriptionUpdate = `## Updated student profile

This replacement Markdown source is intentionally longer than 255 characters and confirms the update path does not truncate rich content. It has a numbered plan, a code sample, and enough prose to exercise the text database column.

1. Review feedback
2. Practice the topic
3. Share the final result

\`\`\`ts
const trainingComplete = true;
\`\`\`

The stored value must round-trip exactly through the API, model, and summary response.`;
      assert.ok(description.length > 255);
      assert.ok(descriptionUpdate.length > 255);
      const data = {
        name: '__Tom__',
        content: { descriptionMarkdown: description },
        mobile,
        level: 1,
        trainingRecords: [
          {
            name: '__Record__',
            subjectCount: 1,
            totalScore: 88,
            averageScore: 88,
            trainingTime,
            description: 'This is a record',
            trainingRecordSubjects: [
              {
                name: '__Math__',
                score: 95,
                description: 'Math subject',
              },
            ],
          },
        ],
      } as any as DtoStudentCreate;
      // login
      await app.bean.passport.signinMock();
      // create
      const studentId = await app.bean.executor.performAction('post', '/training/student', {
        innerAccess: false,
        body: data,
      });
      assert.equal(!!studentId, true);
      // findMany
      const selectRes: DtoStudentSelectRes = await app.bean.executor.performAction(
        'get',
        '/training/student',
        { innerAccess: false },
      );
      const studentItem = selectRes.list.find(item => item.name === data.name);
      assert.equal(!!studentItem, true);
      assert.equal(studentItem!.level, data.level);
      assert.equal(studentItem!.mobile, maskedMobile);
      assert.equal((studentItem as any).content, undefined);
      // findMany: level filter
      const selectResByLevel: DtoStudentSelectRes = await app.bean.executor.performAction(
        'get',
        '/training/student',
        {
          innerAccess: false,
          query: {
            level: data.level,
          },
        },
      );
      assert.equal(
        selectResByLevel.list.some(item => item.name === data.name),
        true,
      );
      assert.equal(
        selectResByLevel.list.every(item => item.level === data.level),
        true,
      );
      // findOne and nested create check
      let student: any = await app.bean.executor.performAction('get', '/training/student/:id', {
        innerAccess: false,
        params: { id: studentId },
      });
      const record = student.trainingRecords?.[0];
      const recordSubject = record?.trainingRecordSubjects?.[0];
      assert.equal(student.trainingRecords?.length, 1);
      assert.equal(record?.name, '__Record__');
      assert.equal(record?.subjectCount, 1);
      assert.equal(record?.totalScore, 88);
      assert.equal(Number(record?.averageScore), 88);
      assert.equal(new Date(record?.trainingTime).toISOString(), trainingTime.toISOString());
      assert.equal(record?.trainingRecordSubjects?.length, 1);
      assert.equal(recordSubject?.name, '__Math__');
      assert.equal(recordSubject?.score, 95);
      assert.equal(student.content?.descriptionMarkdown, description);
      assert.equal(student.content?.descriptionHtml, undefined);
      // update
      const dataUpdate = {
        name: '__TomNew__',
        content: {
          descriptionMarkdown: descriptionUpdate,
          descriptionHtml: '<script>forged</script>',
        },
        mobile: mobileUpdate,
        level: 2,
        trainingRecords: [
          {
            id: record.id,
            name: '__RecordNew__',
            subjectCount: 2,
            totalScore: 183,
            averageScore: 91.5,
            trainingTime: trainingTimeUpdate,
            description: 'This is an updated record',
            trainingRecordSubjects: [
              {
                id: recordSubject.id,
                name: '__MathNew__',
                score: 96,
                description: 'Updated math subject',
              },
              {
                name: '__English__',
                score: 87,
                description: 'English subject',
              },
            ],
          },
        ],
      } as any as DtoStudentUpdate;
      const updateRes = await app.bean.executor.performAction('patch', '/training/student/:id', {
        innerAccess: false,
        params: { id: studentId },
        body: dataUpdate,
      });
      assert.equal(updateRes, null);
      // findOne after nested update
      student = await app.bean.executor.performAction('get', '/training/student/:id', {
        innerAccess: false,
        params: { id: studentId },
      });
      const updatedRecord = student.trainingRecords?.[0];
      const [updatedMathSubject, updatedEnglishSubject] =
        updatedRecord?.trainingRecordSubjects ?? [];
      assert.equal(student.name, dataUpdate.name);
      assert.equal(student.content?.descriptionMarkdown, descriptionUpdate);
      assert.equal(student.content?.descriptionHtml, undefined);
      assert.equal(student.level, dataUpdate.level);
      assert.equal(student.mobile, maskedMobileUpdate);
      assert.equal(student.trainingRecords?.length, 1);
      assert.equal(updatedRecord?.name, '__RecordNew__');
      assert.equal(updatedRecord?.subjectCount, 2);
      assert.equal(updatedRecord?.totalScore, 183);
      assert.equal(Number(updatedRecord?.averageScore), 91.5);
      assert.equal(
        new Date(updatedRecord?.trainingTime).toISOString(),
        trainingTimeUpdate.toISOString(),
      );
      assert.equal(updatedRecord?.trainingRecordSubjects?.length, 2);
      assert.equal(updatedMathSubject?.name, '__MathNew__');
      assert.equal(updatedMathSubject?.score, 96);
      assert.equal(updatedEnglishSubject?.name, '__English__');
      assert.equal(updatedEnglishSubject?.score, 87);
      const studentRaw = await app.bean.scope('training-student').model.student.getById(studentId, {
        disableDeleted: true,
      });
      assert.equal(studentRaw!.mobile, mobileUpdate);
      const studentContentRaw = await app.bean
        .scope('training-student')
        .model.studentContent.get({ studentId }, { disableDeleted: true });
      assert.equal(studentContentRaw!.descriptionMarkdown, descriptionUpdate);
      assert.equal(studentContentRaw!.descriptionHtml?.includes('<script>'), false);
      assert.equal(
        studentContentRaw!.descriptionHtml?.includes('<h2>Updated student profile</h2>'),
        true,
      );
      // summary
      const summary: DtoStudentSummary = await app.bean.executor.performAction(
        'get',
        '/training/student/summary/:id',
        { innerAccess: false, params: { id: studentId } },
      );
      assert.equal(summary.name, dataUpdate.name);
      assert.equal(summary.mobile, maskedMobileUpdate);
      assert.equal(summary.level, dataUpdate.level);
      assert.equal(summary.descriptionMarkdown, descriptionUpdate);
      assert.equal(summary.descriptionHtml, studentContentRaw!.descriptionHtml);
      assert.equal(summary.descriptionLength, descriptionUpdate.length);
      assert.equal(typeof summary.levelTitle, 'string');
      assert.equal(typeof summary.summaryText, 'string');
      // delete
      const deleteRes = await app.bean.executor.performAction('delete', '/training/student/:id', {
        innerAccess: false,
        params: { id: student.id },
      });
      assert.equal(deleteRes, null);
      const studentContentDeleted = await app.bean
        .scope('training-student')
        .model.studentContent.get({ studentId }, { disableDeleted: true });
      assert.equal(studentContentDeleted?.deleted, true);
      assert.equal(
        await app.bean.scope('training-student').model.studentContent.get({ studentId }),
        undefined,
      );
      // findOne
      student = await app.bean.executor.performAction('get', '/training/student/:id', {
        innerAccess: false,
        params: { id: student.id },
      });
      assert.equal(student, undefined);
      // create again for force delete
      const studentIdForce = await app.bean.executor.performAction('post', '/training/student', {
        innerAccess: false,
        body: data,
      });
      const deleteForceRes = await app.bean.executor.performAction(
        'delete',
        '/training/student/deleteForce/:id',
        {
          innerAccess: false,
          params: { id: studentIdForce },
        },
      );
      assert.equal(deleteForceRes, null);
      const studentForce: EntityStudent | undefined = await app.bean
        .scope('training-student')
        .model.student.getById(studentIdForce, {
          disableDeleted: true,
        });
      assert.equal(studentForce, undefined);
      const studentContentForceDeleted = await app.bean
        .scope('training-student')
        .model.studentContent.get({ studentId: studentIdForce }, { disableDeleted: true });
      assert.equal(studentContentForceDeleted, undefined);
      // logout
      await app.bean.passport.signout();
    });
  });

  it('action:student:maskedMobileUpdate', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      let studentId: string | number | undefined;
      const studentModel = app.scope('training-student').model.student;
      const contentModel = app.scope('training-student').model.studentContent;
      try {
        studentId = await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Masked Mobile__',
            mobile: '13812345678',
            level: 1,
            content: { descriptionMarkdown: '# Original profile' },
            trainingRecords: [],
          },
        });
        assert.ok(studentId);
        const original = await studentModel.getById(studentId);
        assert.ok(original);
        const student: DtoStudentView = await app.bean.executor.performAction(
          'get',
          '/training/student/:id',
          { innerAccess: false, params: { id: studentId } },
        );
        assert.equal(student.mobile, '138****5678');
        const updateRes = await app.bean.executor.performAction('patch', '/training/student/:id', {
          innerAccess: false,
          params: { id: studentId },
          body: {
            name: '__Masked Mobile Updated__',
            mobile: student.mobile,
            level: 2,
            content: { descriptionMarkdown: '## Updated profile' },
            trainingRecords: [],
          },
        });
        assert.equal(updateRes, null);
        const maskedUpdate = await studentModel.getById(studentId);
        assert.equal(maskedUpdate?.mobile, original.mobile);
        assert.equal(maskedUpdate?.name, '__Masked Mobile Updated__');
        assert.equal(maskedUpdate?.level, 2);
        assert.equal(String(maskedUpdate?.departmentId), String(original.departmentId));
        assert.equal(String(maskedUpdate?.userIdOwner), String(original.userIdOwner));
        const updatedContent = await contentModel.get({ studentId });
        assert.equal(updatedContent?.descriptionMarkdown, '## Updated profile');
        assert.equal(updatedContent?.descriptionHtml, '<h2>Updated profile</h2>');

        await assert.rejects(
          () =>
            app.bean.executor.performAction('patch', '/training/student/:id', {
              innerAccess: false,
              params: { id: studentId },
              body: { name: '__Invalid Mobile__', mobile: '1391234567', level: 3 },
            }),
          (error: { code?: number }) => error.code === 422,
        );
        assert.equal((await studentModel.getById(studentId))?.mobile, original.mobile);
        assert.equal((await studentModel.getById(studentId))?.name, '__Masked Mobile Updated__');

        const normalUpdateRes = await app.bean.executor.performAction(
          'patch',
          '/training/student/:id',
          {
            innerAccess: false,
            params: { id: studentId },
            body: { name: '__Normal Mobile Updated__', mobile: '13987654321', level: 3 },
          },
        );
        assert.equal(normalUpdateRes, null);
        const normalUpdate = await studentModel.getById(studentId);
        assert.equal(normalUpdate?.mobile, '13987654321');
        assert.equal(normalUpdate?.name, '__Normal Mobile Updated__');
        assert.equal(normalUpdate?.level, 3);
        const preservedContent = await contentModel.get({ studentId });
        assert.equal(preservedContent?.descriptionMarkdown, updatedContent?.descriptionMarkdown);
        assert.equal(preservedContent?.descriptionHtml, updatedContent?.descriptionHtml);
        const reloaded: DtoStudentView = await app.bean.executor.performAction(
          'get',
          '/training/student/:id',
          { innerAccess: false, params: { id: studentId } },
        );
        assert.equal(reloaded.mobile, '139****4321');
      } finally {
        try {
          if (studentId) {
            await contentModel.delete({ studentId }, { disableDeleted: true });
            await studentModel.deleteById(studentId, { disableDeleted: true });
          }
        } finally {
          await app.bean.passport.signout();
        }
      }
    });
  });

  it('action:student:emptyContentAndBulkDelete', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      try {
        const emptyStudentId = await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Empty Content__',
            mobile: '13612345678',
            level: 1,
          },
        });
        const bulkStudentId = await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Bulk Content__',
            content: { descriptionMarkdown: 'Bulk content' },
            mobile: '13712345678',
            level: 1,
          },
        });
        const studentContentModel = app.bean.scope('training-student').model.studentContent;
        const emptyContent = await studentContentModel.get(
          { studentId: emptyStudentId },
          { disableDeleted: true },
        );
        assert.equal(emptyContent?.descriptionMarkdown, '');
        assert.equal(emptyContent?.descriptionHtml, '');
        const emptySummary: DtoStudentSummary = await app.bean.executor.performAction(
          'get',
          '/training/student/summary/:id',
          { innerAccess: false, params: { id: emptyStudentId } },
        );
        assert.equal(emptySummary.descriptionHtml, '');

        await app.bean.executor.performAction('patch', '/training/student/:id', {
          innerAccess: false,
          params: { id: emptyStudentId },
          body: {
            name: '__Empty Content Updated__',
            mobile: '13612345678',
            level: 1,
          },
        });
        const preservedContent = await studentContentModel.get(
          { studentId: emptyStudentId },
          { disableDeleted: true },
        );
        assert.equal(preservedContent?.descriptionMarkdown, '');
        assert.equal(preservedContent?.descriptionHtml, '');
        assert.ok(await app.bean.scope('training-student').model.student.getById(emptyStudentId));
        assert.ok(await app.bean.scope('training-student').model.student.getById(bulkStudentId));

        const bulkDeleteRes = await app.bean.executor.performAction(
          'post',
          '/training/student/bulk/delete',
          { innerAccess: false, body: { ids: [emptyStudentId, bulkStudentId] } },
        );
        assert.equal(bulkDeleteRes, null);
        assert.equal(
          (await studentContentModel.get({ studentId: emptyStudentId }, { disableDeleted: true }))
            ?.deleted,
          true,
        );
        assert.equal(
          (await studentContentModel.get({ studentId: bulkStudentId }, { disableDeleted: true }))
            ?.deleted,
          true,
        );
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:student:bulkDelete rejects invalid selections atomically', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      const studentIds: Array<string | number> = [];
      try {
        for (const [index, name] of ['__Bulk Atomic A__', '__Bulk Atomic B__'].entries()) {
          studentIds.push(
            await app.bean.executor.performAction('post', '/training/student', {
              innerAccess: false,
              body: {
                name,
                mobile: `13912345${678 + index}`,
                level: 1,
              },
            }),
          );
        }
        for (const ids of [[], [undefined], [''], [1, '1'], ['missing']]) {
          await assert.rejects(async () => {
            await app.bean.executor.performAction('post', '/training/student/bulk/delete', {
              innerAccess: false,
              body: { ids },
            });
          });
        }
        await assert.rejects(async () => {
          await app.bean.executor.performAction('post', '/training/student/bulk/delete', {
            innerAccess: false,
            body: { ids: [studentIds[0], 'missing'] },
          });
        });
        for (const studentId of studentIds) {
          assert.ok(await app.bean.scope('training-student').model.student.getById(studentId));
        }
        await assert.rejects(async () => {
          await app.bean.executor.performAction('post', '/training/student/bulk/delete', {
            innerAccess: false,
            body: { ids: Array.from({ length: 101 }, (_, index) => index + 1) },
          });
        });
      } finally {
        for (const studentId of studentIds.reverse()) {
          await app.bean
            .scope('training-student')
            .model.studentContent.delete({ studentId }, { disableDeleted: true });
          await app.bean
            .scope('training-student')
            .model.student.deleteById(studentId, { disableDeleted: true });
        }
        await app.bean.passport.signout();
      }
    });
  });

  it('action:student:systemAdmin', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      try {
        app.bean.passport.current!.roles = [];
        const actions = [
          'create',
          'select',
          'group',
          'aggregate',
          'view',
          'update',
          'summary',
          'delete',
          'deleteBulk',
          'deleteForce',
        ];
        for (const action of actions) {
          assert.equal(
            await app.bean.permission.checkPermissionAction('training-student:student', action),
            false,
          );
        }
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:student:level invalid', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      await assert.rejects(async () => {
        await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Tom__',
            content: { descriptionMarkdown: 'This is a test' },
            mobile: '13812345678',
            level: 4,
          },
        });
      });
      await app.bean.passport.signout();
    });
  });

  it('action:student:mobile required', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      await assert.rejects(async () => {
        await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Tom__',
            content: { descriptionMarkdown: 'This is a test' },
            level: 1,
          },
        });
      });
      await app.bean.passport.signout();
    });
  });

  it('action:student:mobile too short', async () => {
    await app.bean.executor.mockCtx(async () => {
      await app.bean.passport.signinMock();
      await assert.rejects(async () => {
        await app.bean.executor.performAction('post', '/training/student', {
          innerAccess: false,
          body: {
            name: '__Tom__',
            content: { descriptionMarkdown: 'This is a test' },
            mobile: '1381234567',
            level: 1,
          },
        });
      });
      await app.bean.passport.signout();
    });
  });
});
