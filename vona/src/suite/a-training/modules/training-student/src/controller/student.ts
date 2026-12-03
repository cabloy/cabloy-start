import type { TableIdentity } from 'table-identity';
import type {
  TypeQueryInput,
  TypeQueryAggregateInput,
  TypeQueryGroupInput,
} from 'vona-module-a-orm';
import type { IRbacScopeAccess, IRbacScopeOwnerValues } from 'vona-module-a-rbac';
import type { IDecoratorControllerOptions } from 'vona-module-a-web';

import { BeanBase } from 'vona';
import { Core } from 'vona-module-a-core';
import { Api, Mcp, Resource, v } from 'vona-module-a-openapiutils';
import { $compileQuery } from 'vona-module-a-orm';
import { Passport } from 'vona-module-a-user';
import { Arg, Controller, Web } from 'vona-module-a-web';
import { z } from 'zod';

import { $locale } from '../.metadata/locales.ts';
import { DtoStudentAggregateRes } from '../dto/studentAggregateRes.tsx';
import { DtoStudentCreate } from '../dto/studentCreate.tsx';
import { DtoStudentDeleteBulk } from '../dto/studentDeleteBulk.tsx';
import { DtoStudentGroupResItem } from '../dto/studentGroupResItem.tsx';
import { DtoStudentSelectReq, studentQuery } from '../dto/studentSelectReq.tsx';
import { DtoStudentSelectRes } from '../dto/studentSelectRes.tsx';
import { DtoStudentSummary } from '../dto/studentSummary.tsx';
import { DtoStudentUpdate } from '../dto/studentUpdate.tsx';
import { DtoStudentView } from '../dto/studentView.tsx';
import { studentAnalysis } from '../lib/studentAnalysis.ts';

export interface IControllerOptionsStudent extends IDecoratorControllerOptions {}

const studentRelationActions = {
  trainingRecords: {
    controller: 'training-record.controller.record',
    action: 'select',
  },
};

@Controller<IControllerOptionsStudent>('student', {
  summary: $locale('StudentController'),
})
@Resource()
export class ControllerStudent extends BeanBase {
  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentCreateDescription'),
    readOnly: false,
    resourceMutationOperation: 'create',
  })
  @Web.post('', { summary: $locale('StudentCreate') })
  @Api.body(v.tableIdentity())
  @Passport.rbac({ dataScope: true })
  async create(
    @Arg.body() student: DtoStudentCreate,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<TableIdentity> {
    return (
      await this.scope.service.student.create(
        this._prepareStudentCreateData(student, rbacScopeCurrent),
      )
    ).id;
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentSelectDescription'),
    readOnly: true,
    discovery: { output: [['list', 'items']] },
  })
  @Web.get('', { summary: $locale('StudentSelect') })
  @Api.body(DtoStudentSelectRes)
  @Core.serializer()
  @Passport.rbac({ dataScope: true })
  async select(
    @Arg.filter(DtoStudentSelectReq) params: TypeQueryInput<typeof studentQuery>,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<DtoStudentSelectRes> {
    return await this.scope.service.student.select(
      $compileQuery(this.scope.model.student, studentQuery, params, {
        scopeWhere: rbacScopeCurrent.where(),
        relationScopes: await this.bean.permission.authorizeQueryRelations(
          params.where,
          studentRelationActions,
        ),
      }),
    );
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentGroupDescription'),
    readOnly: true,
  })
  @Web.get('group', { summary: $locale('StudentGroup') })
  @Api.body(v.array(DtoStudentGroupResItem))
  @Passport.rbac({ dataScope: true, actionInherit: 'select' })
  async group(
    @Arg.filter(DtoStudentSelectReq, { mode: 'group' })
    params: TypeQueryGroupInput<typeof studentQuery, typeof studentAnalysis>,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<DtoStudentGroupResItem[]> {
    return await this.scope.service.student.group(
      $compileQuery(this.scope.model.student, studentQuery, params, {
        mode: 'group',
        analysis: studentAnalysis,
        scopeWhere: rbacScopeCurrent.where(),
        relationScopes: await this.bean.permission.authorizeQueryRelations(
          params.where,
          studentRelationActions,
        ),
      }),
    );
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentAggregateDescription'),
    readOnly: true,
  })
  @Web.get('aggregate', { summary: $locale('StudentAggregate') })
  @Api.body(DtoStudentAggregateRes)
  @Passport.rbac({ dataScope: true, actionInherit: 'select' })
  async aggregate(
    @Arg.filter(DtoStudentSelectReq, { mode: 'aggregate' })
    params: TypeQueryAggregateInput<typeof studentQuery, typeof studentAnalysis>,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<DtoStudentAggregateRes> {
    return await this.scope.service.student.aggregate(
      $compileQuery(this.scope.model.student, studentQuery, params, {
        mode: 'aggregate',
        analysis: studentAnalysis,
        scopeWhere: rbacScopeCurrent.where(),
        relationScopes: await this.bean.permission.authorizeQueryRelations(
          params.where,
          studentRelationActions,
        ),
      }),
    );
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentViewDescription'),
    readOnly: true,
  })
  @Web.get(':id', { summary: $locale('StudentView') })
  @Api.body(v.optional(), v.object(DtoStudentView))
  @Core.serializer()
  @Passport.rbac({ dataScope: true })
  async view(
    @Arg.param('id', v.tableIdentity()) id: TableIdentity,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<DtoStudentView | undefined> {
    const data = await this.scope.service.student.view(id);
    rbacScopeCurrent.checkEntry(data);
    return data;
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentUpdateDescription'),
    readOnly: false,
    resourceMutationOperation: 'update',
  })
  @Web.patch(':id', { summary: $locale('StudentUpdate') })
  @Api.body(z.null())
  @Passport.rbac({ dataScope: true })
  async update(
    @Arg.param('id', v.tableIdentity()) id: TableIdentity,
    @Arg.body() student: DtoStudentUpdate,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<void> {
    const data = await this.scope.model.student.getById(id);
    if (!data) this.app.throw(404, 'Student not found');
    rbacScopeCurrent.checkEntry(data);
    await this.scope.service.student.update(id, {
      ...student,
      trainingRecords: this._prepareTrainingRecords(student.trainingRecords, {
        departmentId: data.departmentId,
        userIdOwner: data.userIdOwner,
      }),
    });
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentSummaryDescription'),
    readOnly: true,
    output: {
      pick: ['id', 'name', 'level', 'levelTitle', 'descriptionLength', 'summaryText'],
    },
  })
  @Web.get('summary/:id', { summary: $locale('StudentSummary') })
  @Api.body(v.optional(), v.object(DtoStudentSummary))
  @Core.serializer()
  @Passport.rbac({ dataScope: true, actionInherit: 'view' })
  async summary(
    @Arg.param('id', v.tableIdentity()) id: TableIdentity,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<DtoStudentSummary | undefined> {
    const data = await this.scope.model.student.getById(id);
    rbacScopeCurrent.checkEntry(data);
    return await this.scope.service.student.summary(id);
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentDeleteDescription'),
    readOnly: false,
    resourceMutationOperation: 'delete',
  })
  @Web.delete(':id', { summary: $locale('StudentDelete') })
  @Api.body(z.null())
  @Passport.rbac({ dataScope: true })
  async delete(
    @Arg.param('id', v.tableIdentity()) id: TableIdentity,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<void> {
    const data = await this.scope.model.student.getById(id);
    rbacScopeCurrent.checkEntry(data);
    await this.scope.service.student.delete(id);
  }

  @Web.delete('deleteForce/:id', { summary: $locale('StudentDeleteForce') })
  @Api.body(z.null())
  @Passport.rbac({ dataScope: true, actionInherit: 'delete' })
  async deleteForce(
    @Arg.param('id', v.tableIdentity()) id: TableIdentity,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<void> {
    const data = await this.scope.model.student.getById(id, { disableDeleted: true });
    rbacScopeCurrent.checkEntry(data);
    await this.scope.service.student.deleteForce(id);
  }

  @Mcp.tool({
    ssrSites: ['start-siteadmin:admin'],
    description: $locale('StudentDeleteBulkDescription'),
    readOnly: false,
    resourceMutationOperation: 'delete',
  })
  @Web.post('bulk/delete', { summary: $locale('StudentDeleteBulk') })
  @Api.body(z.null())
  @Passport.rbac({ dataScope: true, actionInherit: 'delete' })
  async deleteBulk(
    @Arg.body() command: DtoStudentDeleteBulk,
    @Arg.rbacScopeCurrent() rbacScopeCurrent: IRbacScopeAccess,
  ): Promise<void> {
    const students = await this.bean.rbacResourceBulk.entries(
      command.ids,
      async ids => {
        return await this.scope.model.student.select({
          where: rbacScopeCurrent.where({ id: ids }),
        });
      },
      rbacScopeCurrent,
    );
    await this.scope.service.student.deleteBulk(students.map(student => student.id));
  }

  private _prepareStudentCreateData(student: DtoStudentCreate, rbacScopeCurrent: IRbacScopeAccess) {
    const ownerValues = rbacScopeCurrent.ownerValues();
    return {
      ...student,
      ...ownerValues,
      trainingRecords: this._prepareTrainingRecords(student.trainingRecords, ownerValues),
    };
  }

  private _prepareTrainingRecords<T extends object>(
    trainingRecords: T[] | undefined,
    ownerValues: IRbacScopeOwnerValues | undefined,
  ): T[] | undefined {
    if (!trainingRecords) return undefined;
    if (!ownerValues) this.app.throw(500, 'Student scope owner values are unavailable');
    return trainingRecords.map(item => ({
      ...item,
      ...ownerValues,
    }));
  }
}
