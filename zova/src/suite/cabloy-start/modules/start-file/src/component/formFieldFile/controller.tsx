import type { TableIdentity } from 'table-identity';
import type { IComponentOptions } from 'zova';
import type {
  ControllerFormField,
  IFormFieldComponentOptions,
  IJsxRenderContextFormField,
} from 'zova-module-a-form';
import type { IResourceFormFieldOptionsBase } from 'zova-module-a-openapi';

import { VBtn, VCard, VCardText, VProgressCircular } from 'vuetify/components';
import { BeanControllerBase, ClientOnly, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZFormField } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-start-button';
import { createCompoundFormFieldState, renderCompoundFormField } from 'zova-module-start-form';

import type { ApiApiFilegetUploadPolicyResponseBody } from '../../api/file.ts';
import type { IFileSelectionRules } from '../../lib/fileSelection.ts';
import type { IFilePreviewItem } from '../../types/file.ts';

import { resolveFileSelectionRules, validateFileSelection } from '../../lib/fileSelection.ts';
import {
  formatFileDate,
  formatFileSize,
  inferFileRelationName,
  resolveFileDownloadUrl,
} from '../../lib/index.ts';
import { ModelFile } from '../../model/file.ts';

declare module 'zova-module-a-openapi' {
  export interface IResourceFormFieldRecord {
    'start-file:formFieldFile'?: IResourceFormFieldFileOptions;
  }
}

export interface IResourceFormFieldFileOptions extends IResourceFormFieldOptionsBase {
  fileScene?: string;
  relationName?: string;
  multiple?: boolean;
  maxCount?: number;
  accept?: string | string[];
  mimeTypes?: string[];
  extensions?: string[];
  maxSize?: number;
  minSize?: number;
  placeholder?: string;
}

export interface ControllerFormFieldFileProps extends IFormFieldComponentOptions {
  options?: IResourceFormFieldFileOptions;
}

@Controller()
export class ControllerFormFieldFile extends BeanControllerBase {
  static $propsDefault = {
    options: {
      maxCount: 1,
    },
  };

  static $componentOptions: IComponentOptions = { inheritAttrs: false, deepExtendDefault: true };

  fileInputRef?: HTMLInputElement;
  uploadErrors: string[] = [];
  isUploading = false;
  currentValue?: TableIdentity | TableIdentity[] | string;
  currentOptions: IResourceFormFieldFileOptions = {};
  $$formField?: ControllerFormField;
  private _compoundFormFieldState = createCompoundFormFieldState();
  uploadedPreviewMap: Record<string, IFilePreviewItem> = {};

  @Use()
  $$modelFile: ModelFile;

  @Use({ injectionScope: 'host' })
  $$renderContext: IJsxRenderContextFormField;

  protected async __init__() {}

  protected render() {
    return (
      <ZFormField
        {...this.$props}
        slotDefault={(renderContext, $$formField) => {
          const { propsBucket } = renderContext;
          this.$$formField = $$formField;
          this.currentValue = propsBucket.value as TableIdentity | TableIdentity[] | string;
          this.currentOptions = (propsBucket.options ?? {}) as IResourceFormFieldFileOptions;
          const query = this._getUploadPolicyQuery(this.currentOptions);
          const policy = query?.data;
          const multiple = this._getEffectiveMultiple(this.currentOptions, policy);
          const accept = resolveFileSelectionRules(this.currentOptions, policy).accept;
          const items = this._getPreviewItems(this.currentValue);
          const maxCount = this._getMaxCount(this.currentOptions, multiple);
          const readonly = !!propsBucket.readonly;
          return renderCompoundFormField(renderContext, $$formField, {
            state: this._compoundFormFieldState,
            renderControl: ({ disabled, readonly: fieldReadonly }) => {
              if (readonly) {
                return (
                  <div class="d-flex flex-column ga-3">
                    {!items.length ? (
                      <span class="text-medium-emphasis">{this.scope.locale.NoFileSelected()}</span>
                    ) : (
                      items.map((item, index) => this._renderPreview(item, index, true))
                    )}
                  </div>
                );
              }
              const policyPending =
                !!query && policy === undefined && (query.isPending || query.isFetching);
              const uploadDisabled = disabled || fieldReadonly || this.isUploading || policyPending;
              return (
                <div class="d-flex flex-column ga-3">
                  <ClientOnly>
                    <input
                      ref={ref => {
                        this.fileInputRef = ref as HTMLInputElement;
                      }}
                      class="d-none"
                      type="file"
                      accept={accept}
                      multiple={multiple}
                      onClick={event => {
                        event.stopPropagation();
                      }}
                      onChange={event => {
                        void this._handleFileChange(event, propsBucket.disableNotifyChanged);
                      }}
                    />
                  </ClientOnly>
                  <div class="d-flex flex-wrap align-center ga-3">
                    {(!multiple || items.length < maxCount) && (
                      <VBtn
                        color="primary"
                        disabled={uploadDisabled}
                        nativeOnClick={() => {
                          if (uploadDisabled) return;
                          this.fileInputRef?.click();
                        }}
                      >
                        {this._getUploadButtonText(items.length, multiple)}
                      </VBtn>
                    )}
                    {this.isUploading && (
                      <span class="d-inline-flex align-center ga-2 text-medium-emphasis">
                        <VProgressCircular
                          indeterminate
                          color="primary"
                          size={20}
                        ></VProgressCircular>
                        {this.scope.locale.Uploading()}
                      </span>
                    )}
                    {!items.length && !this.isUploading && (
                      <span class="text-medium-emphasis">
                        {this.currentOptions.placeholder ?? this.scope.locale.NoFileSelected()}
                      </span>
                    )}
                  </div>
                  {this.uploadErrors.length > 0 && (
                    <ul class="text-error text-body-small ml-4" role="alert">
                      {this.uploadErrors.map((message, index) => (
                        <li key={index}>{message}</li>
                      ))}
                    </ul>
                  )}
                  {items.map((item, index) =>
                    this._renderPreview(
                      item,
                      index,
                      false,
                      propsBucket.disableNotifyChanged,
                      uploadDisabled,
                    ),
                  )}
                </div>
              );
            },
          });
        }}
      ></ZFormField>
    );
  }

  private _renderPreview(
    item: IFilePreviewItem,
    index: number,
    readonly: boolean,
    disableNotifyChanged?: boolean,
    disabled = false,
  ) {
    const downloadUrl = item.downloadUrl ? this._resolveDownloadUrl(item.downloadUrl) : undefined;
    return (
      <VCard key={`${item.id}-${index}`} variant="tonal">
        <VCardText class="d-flex flex-wrap align-center justify-space-between ga-3 py-3">
          <div class="d-flex flex-column overflow-hidden">
            <span class="text-truncate font-weight-medium">
              {item.filename ?? `#${String(item.id)}`}
            </span>
            <span class="text-caption text-medium-emphasis">
              {item.contentType ?? '-'} · {formatFileSize(item.size)} ·{' '}
              {this.scope.locale.UploadedAt()}: {formatFileDate(item.uploadedAt)}
            </span>
          </div>
          <div class="d-flex flex-wrap ga-2">
            {downloadUrl && (
              <ZButton
                variant="text"
                size="small"
                onPerform={async () => {
                  await this._openDownloadUrl(downloadUrl);
                }}
              >
                {this.scope.locale.DownloadFile()}
              </ZButton>
            )}
            {!readonly && (
              <VBtn
                color="error"
                variant="text"
                size="small"
                disabled={disabled}
                nativeOnClick={() => {
                  this._removeItem(item.id, disableNotifyChanged);
                }}
              >
                {this.scope.locale.RemoveFile()}
              </VBtn>
            )}
          </div>
        </VCardText>
      </VCard>
    );
  }

  private _getUploadPolicyQuery(options?: IResourceFormFieldFileOptions) {
    return this.$$modelFile.getUploadPolicy(options?.fileScene);
  }

  private _getEffectiveMultiple(
    options: IResourceFormFieldFileOptions,
    policy?: ApiApiFilegetUploadPolicyResponseBody,
  ) {
    return !!(options.multiple ?? policy?.multiple);
  }

  private async _handleFileChange(event: Event, disableNotifyChanged?: boolean) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length || this.isUploading) return;
    this.uploadErrors = [];
    const options = this.currentOptions;
    this.isUploading = true;
    try {
      const fileScene = options.fileScene;
      if (!fileScene) throw new Error('should specify file upload scene');
      const query = await $QueryEnsureLoaded(() => this._getUploadPolicyQuery(options));
      const policy = query?.data;
      const multiple = this._getEffectiveMultiple(options, policy);
      const currentIds = this._normalizeFileIds(this.currentValue);
      const filesToUpload = multiple ? files : files.slice(0, 1);
      const maxCount = this._getMaxCount(options, multiple);
      const nextCountCandidate = multiple
        ? currentIds.length + filesToUpload.length
        : filesToUpload.length;
      if (nextCountCandidate > maxCount) {
        this.uploadErrors = [this.scope.locale.TooManyFiles(maxCount)];
        return;
      }
      const rules = resolveFileSelectionRules(options, policy);
      const uploadedIds: TableIdentity[] = [];
      for (const file of filesToUpload) {
        const message = this._validateFile(file, rules);
        if (message) {
          this.uploadErrors.push(`${file.name}: ${message}`);
          continue;
        }
        try {
          const uploaded = await this._uploadFile(fileScene, file, policy?.directUpload ?? false);
          const item: IFilePreviewItem = {
            id: uploaded.id as TableIdentity,
            filename: uploaded.filename ?? undefined,
            contentType: uploaded.contentType ?? undefined,
            size: uploaded.size ?? undefined,
            uploadedAt: uploaded.uploadedAt,
            downloadUrl: uploaded.url ?? undefined,
            public: uploaded.public ?? undefined,
            signed: uploaded.signed ?? undefined,
          };
          this.uploadedPreviewMap[String(item.id)] = item;
          uploadedIds.push(item.id);
        } catch (error) {
          this.$logger.debug('file.upload.itemFailed');
          this.uploadErrors.push(`${file.name}: ${this._getUploadErrorMessage(error)}`);
        }
      }
      if (!uploadedIds.length) return;
      const nextIds = multiple ? [...currentIds, ...uploadedIds] : uploadedIds;
      this._setFieldValue(nextIds, disableNotifyChanged, multiple);
      if (!multiple) {
        for (const id of currentIds) delete this.uploadedPreviewMap[String(id)];
      }
    } catch (error) {
      this.$logger.debug('file.upload.batchFailed');
      this.uploadErrors.push(this._getUploadErrorMessage(error));
    } finally {
      this.isUploading = false;
    }
  }

  private async _uploadFile(fileScene: string, file: File, directUpload: boolean) {
    if (!directUpload) return await this.scope.api.file.upload({ fileScene, file });
    const response = await this.scope.api.file.createDirectUpload({
      fileScene,
      filename: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
    });
    const uploadResponse = await fetch(response.uploadUrl, {
      method: response.method ?? 'PUT',
      headers: response.headers ?? undefined,
      body: file,
    });
    if (!uploadResponse.ok) throw new Error(`file direct upload failed: ${uploadResponse.status}`);
    return await this.scope.api.file.finalizeDirectUpload({ fileId: response.id });
  }

  private _getUploadErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message;
    return this.scope.locale.FileUploadFailed();
  }

  private _removeItem(fileId: TableIdentity, disableNotifyChanged?: boolean) {
    if (this.isUploading) return;
    const multiple = this._getEffectiveMultiple(
      this.currentOptions,
      this._getUploadPolicyQuery(this.currentOptions)?.data,
    );
    const fileIds = this._normalizeFileIds(this.currentValue).filter(
      id => String(id) !== String(fileId),
    );
    delete this.uploadedPreviewMap[String(fileId)];
    this._setFieldValue(fileIds, disableNotifyChanged, multiple);
  }

  private _setFieldValue(
    fileIds: TableIdentity[],
    disableNotifyChanged: boolean | undefined,
    multiple: boolean,
  ) {
    const value = multiple ? fileIds : (fileIds[0] ?? '');
    this.currentValue = value;
    this._syncRelationField(fileIds, multiple);
    this.$$formField?.setValue(value, disableNotifyChanged);
    this.$$formField?.handleBlur();
  }

  private _syncRelationField(fileIds: TableIdentity[], multiple: boolean) {
    const relationName = this._getRelationName();
    if (!relationName) return;
    const relationItems = this._getRelationPreviewMap();
    const value = fileIds.map(
      id => this.uploadedPreviewMap[String(id)] ?? relationItems[String(id)] ?? { id },
    );
    this.$$renderContext.$$form.setFieldValue(
      relationName as never,
      (multiple ? value : value[0]) as never,
      true,
    );
  }

  private _getPreviewItems(value: unknown) {
    const fileIds = this._normalizeFileIds(value);
    const relationItems = this._getRelationPreviewMap();
    if (!fileIds.length) return Object.values(relationItems);
    return fileIds.map(
      id => this.uploadedPreviewMap[String(id)] ?? relationItems[String(id)] ?? { id },
    );
  }

  private _getRelationName() {
    return inferFileRelationName(this.$props.name, this.currentOptions.relationName);
  }

  private _getRelationPreviewMap() {
    const relationName = this._getRelationName();
    if (!relationName) return {} as Record<string, IFilePreviewItem>;
    const value = this.$$renderContext.$$form.getFieldValue(relationName as never);
    const items = Array.isArray(value) ? value : value ? [value] : [];
    const previewItems = items.filter(
      (item): item is IFilePreviewItem => !!item && typeof item === 'object' && 'id' in item,
    );
    return Object.fromEntries(previewItems.map(item => [String(item.id), item]));
  }

  private _normalizeFileIds(value: unknown): TableIdentity[] {
    if (Array.isArray(value)) {
      return value.filter(
        item => item !== undefined && item !== null && item !== '',
      ) as TableIdentity[];
    }
    return value ? [value as TableIdentity] : [];
  }

  private _getMaxCount(options: IResourceFormFieldFileOptions, multiple: boolean) {
    return multiple ? Math.max(options.maxCount ?? 1, 1) : 1;
  }

  private _getUploadButtonText(itemCount: number, multiple: boolean) {
    if (itemCount === 0) return this.scope.locale.SelectFile();
    if (multiple) return this.scope.locale.AddFile();
    return this.scope.locale.ReplaceFile();
  }

  private _validateFile(file: File, rules: IFileSelectionRules) {
    switch (validateFileSelection(file, rules)) {
      case 'type':
        return this.scope.locale.InvalidFileType();
      case 'maxSize':
        return this.scope.locale.FileTooLarge(formatFileSize(rules.maxSize));
      case 'minSize':
        return this.scope.locale.FileTooSmall(formatFileSize(rules.minSize));
    }
    return undefined;
  }

  private async _openDownloadUrl(downloadUrl: string) {
    if (!process.env.CLIENT) return;
    const passportCode = await this.$passport.ensureFreshTempAuthToken({
      path: `${this.sys.config.api.prefix ?? '/api'}/file/download`,
      staleTime: 30 * 1000,
    });
    const url = this._resolveDownloadUrl(downloadUrl, passportCode);
    if (url) globalThis.open?.(url, '_blank', 'noopener,noreferrer');
  }

  private _resolveDownloadUrl(url: string, passportCode?: string) {
    return resolveFileDownloadUrl(url, this.sys.config.api.baseURL, passportCode);
  }
}
