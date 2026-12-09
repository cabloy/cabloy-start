import { RouterLink } from '@cabloy/vue-router';
import { VContainer } from 'vuetify/components';
import { z } from 'zod';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-start-button';

import { legalDocuments, renderLegalDocumentLink } from '../../lib/legalDocumentLinks.tsx';
import { ModelLegal } from '../../model/legal.ts';

export const ControllerPageLegalSchemaQuery = z
  .object({
    document: z.string().optional().catch(''),
    version: z.string().optional().catch(''),
  })
  .transform(({ document, version }) => ({ document, version }));

@Controller()
export class ControllerPageLegal extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  protected async __init__() {
    const selection = this._selection();
    // Use the controller boundary so initial load errors replay consistently during hydration.
    if (selection === undefined) {
      await $QueryEnsureLoaded(() => this.$$modelLegal.usePublication());
    } else if (selection) {
      await $QueryEnsureLoaded(() => this._useDocument(selection));
    }
  }

  protected render() {
    const selection = this._selection();
    return (
      <VContainer tag="main" class="py-10" style={{ maxWidth: '768px' }}>
        {selection === undefined
          ? this._renderIndex()
          : selection
            ? this._renderDocument(selection)
            : this._renderUnavailable()}
      </VContainer>
    );
  }

  private _selection() {
    const { document: kind, version } = this.$query;
    if (kind === undefined && version === undefined) return undefined;
    if ((kind !== 'termsService' && kind !== 'privacyPolicy') || !version) return null;
    return { kind, version } as const;
  }

  private _useDocument({
    kind,
    version,
  }: NonNullable<ReturnType<ControllerPageLegal['_selection']>>) {
    return this.$$modelLegal.useDocument(
      kind,
      version,
      () =>
        this.$pageHost?.active !== false &&
        this.$query.document === kind &&
        this.$query.version === version,
    );
  }

  private _renderIndex() {
    const locale = this.scope.locale;
    const query = this.$$modelLegal.usePublication();
    if (query.isError) return this._renderLoadError(() => query.refetch({ throwOnError: true }));
    if (!query.isSuccess) return <p role="status">{locale.LegalLoading()}</p>;
    const publication = query.data?.publication;
    if (!publication) return <p>{locale.LegalNoPublication()}</p>;
    return (
      <>
        <h1 class="text-h5 mb-3">{locale.LegalDocuments()}</h1>
        <p>{locale.LegalRevision(publication.version)}</p>
        {this._renderDocumentLinks(publication.version)}
      </>
    );
  }

  private _renderDocument(selection: NonNullable<ReturnType<ControllerPageLegal['_selection']>>) {
    const locale = this.scope.locale;
    const query = this._useDocument(selection);
    // Do not display a cached revision while the active URL is being revalidated.
    if (query.isPending || query.isFetching) return <p role="status">{locale.LegalLoading()}</p>;
    if (query.isError) return this._renderLoadError(() => query.refetch({ throwOnError: true }));
    const document = query.data?.document;
    if (!document || document.version !== selection.version) return this._renderUnavailable();
    return (
      <article>
        <h1 class="text-h5 mb-3">
          {selection.kind === 'termsService' ? locale.TermsOfService() : locale.PrivacyPolicy()}
        </h1>
        <p class="mb-4">{locale.LegalRevision(document.version)}</p>
        <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{document.text}</div>
      </article>
    );
  }

  private _renderUnavailable() {
    const locale = this.scope.locale;
    return (
      <>
        <h1 class="text-h5 mb-3">{locale.LegalRevisionUnavailable()}</h1>
        <RouterLink class="text-primary" to={this.$router.getPagePath('/home/legal')}>
          {locale.LegalOpenCurrent()}
        </RouterLink>
      </>
    );
  }

  private _renderLoadError(retry: () => Promise<unknown>) {
    const locale = this.scope.locale;
    return (
      <>
        <p role="alert">{locale.LegalLoadFailed()}</p>
        <ZButton
          class="mt-3"
          variant="outlined"
          onPerform={async () => {
            await retry();
          }}
        >
          {locale.LegalTryAgain()}
        </ZButton>
      </>
    );
  }

  private _renderDocumentLinks(version: string) {
    return (
      <ul class="d-flex flex-wrap ga-4 list-style-none pa-0 mt-3">
        {legalDocuments.map(document => (
          <li key={document}>{renderLegalDocumentLink(this.app, document, version)}</li>
        ))}
      </ul>
    );
  }
}
