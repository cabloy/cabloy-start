import type { ComponentPublicInstance } from 'vue';

import {
  VAlert,
  VCard,
  VCardText,
  VCardTitle,
  VChip,
  VCol,
  VContainer,
  VDivider,
  VList,
  VListItem,
  VRow,
  VTextarea,
} from 'vuetify/components';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZPage } from 'zova-module-home-base';
import { ZButton } from 'zova-module-start-button';
import { ZRowOperations } from 'zova-module-start-table';

import type { ApiSchemaCabloyAiDtoChatHistory } from '../../api/openapi/schemas.ts';

import { ZChatMessages } from '../../.metadata/component/chatMessages.ts';
import { chatImageAccept } from '../../model/chat.ts';

type ChatProposal = NonNullable<ApiSchemaCabloyAiDtoChatHistory['pendingProposal']>;

@Render()
export class RenderPageChat extends BeanRenderBase {
  render() {
    const model = this.$$modelChat;
    const locale = this.scope.locale;
    const account = model.accountGeneration;
    const suppressLateError = () => !this._chatActive || account !== model.accountGeneration;
    const conversations = model.conversations();
    if (!conversations) return <ZPage />;
    const history = model.history();
    const conversation = history?.data?.conversation;
    const proposal = history?.data?.pendingProposal;
    const composerImage = model.composerImage;
    const busy =
      model.creating ||
      model.streaming ||
      model.unsettled ||
      model.deciding ||
      conversation?.activeRunId != null ||
      !!proposal;
    const loadFailed =
      (!conversations.data && conversations.error) || (!history?.data && history?.error);
    const progress = model.agentProgress.filter(
      item => item.status !== 'waiting' || proposal || model.streaming || model.unsettled,
    );
    const progressStatus = {
      running: () => locale.ChatAgentRunning(),
      waiting: () => locale.ChatAgentWaiting(),
      completed: () => locale.ChatAgentCompleted(),
      failed: () => locale.ChatAgentFailed(),
    };
    const pinnedConversations = conversations.data?.filter(item => item.pinned) ?? [];
    const otherConversations = conversations.data?.filter(item => !item.pinned) ?? [];
    const renderConversations = (items: typeof pinnedConversations) =>
      items.map(item => {
        const itemBusy = model.mutating || model.deciding || item.activeRunId != null;
        return (
          <VListItem key={item.id}>
            <div
              class="d-flex align-center ga-1"
              data-testid="ai-chat-conversation"
              data-conversation-id={item.id}
            >
              <ZButton
                class="flex-grow-1 flex-shrink-1 justify-start text-left text-truncate"
                variant={item.id === model.selectedId ? 'tonal' : 'text'}
                color={item.id === model.selectedId ? 'primary' : undefined}
                disabled={model.mutating || model.deciding}
                aria-pressed={item.id === model.selectedId}
                onPerform={() => this.selectConversation(item.id)}
                onError={suppressLateError}
              >
                <span
                  class="text-truncate"
                  title={item.title || this.scope.locale.NewConversation()}
                >
                  {item.pinned && <span aria-hidden="true">📌 </span>}
                  {item.title || this.scope.locale.NewConversation()}
                </span>
              </ZButton>
              <ZRowOperations
                compact
                slotDefault={() => (
                  <>
                    <ZButton
                      variant="text"
                      size="small"
                      data-testid="ai-chat-pin"
                      data-conversation-id={item.id}
                      aria-label={
                        item.pinned
                          ? this.scope.locale.UnpinConversation()
                          : this.scope.locale.PinConversation()
                      }
                      title={
                        item.pinned
                          ? this.scope.locale.UnpinConversation()
                          : this.scope.locale.PinConversation()
                      }
                      disabled={itemBusy}
                      onError={suppressLateError}
                      onPerform={() => model.setPinned(item.id, !item.pinned)}
                      v-slots={{
                        prepend: () => <span aria-hidden="true">{item.pinned ? '📌' : '☆'}</span>,
                      }}
                    >
                      {item.pinned
                        ? this.scope.locale.UnpinConversation()
                        : this.scope.locale.PinConversation()}
                    </ZButton>
                    <ZButton
                      variant="text"
                      size="small"
                      data-testid="ai-chat-rename"
                      data-conversation-id={item.id}
                      aria-label={this.scope.locale.RenameConversation()}
                      title={this.scope.locale.RenameConversation()}
                      disabled={itemBusy}
                      onError={suppressLateError}
                      onPerform={() => this._rename(item)}
                      v-slots={{ prepend: () => <span aria-hidden="true">✎</span> }}
                    >
                      {this.scope.locale.RenameConversation()}
                    </ZButton>
                    <ZButton
                      variant="text"
                      color="error"
                      size="small"
                      data-testid="ai-chat-delete"
                      data-conversation-id={item.id}
                      aria-label={this.scope.locale.DeleteConversation()}
                      title={this.scope.locale.DeleteConversation()}
                      disabled={itemBusy}
                      onError={suppressLateError}
                      onPerform={() => this._delete(item)}
                      v-slots={{ prepend: () => <span aria-hidden="true">×</span> }}
                    >
                      {this.scope.locale.DeleteConversation()}
                    </ZButton>
                  </>
                )}
              />
            </div>
          </VListItem>
        );
      });

    return (
      <ZPage>
        <VContainer data-testid="ai-chat" class="py-6" style={{ maxWidth: '1200px' }}>
          <header class="d-flex flex-wrap align-center ga-2 mb-5">
            <ZButton
              color="primary"
              variant="outlined"
              data-testid="ai-chat-new"
              disabled={model.creating || model.deciding}
              onError={suppressLateError}
              onPerform={async () => {
                await model.create();
              }}
            >
              {this.scope.locale.NewConversation()}
            </ZButton>
            <ZButton
              color="primary"
              variant="outlined"
              class="d-md-none"
              data-testid="ai-chat-conversations-toggle"
              aria-expanded={this.mobileConversationsOpen}
              aria-controls="ai-chat-conversations"
              onPerform={() => {
                this.mobileConversationsOpen = !this.mobileConversationsOpen;
              }}
            >
              {this.scope.locale.Conversations()}
            </ZButton>
          </header>
          <VRow>
            <VCol
              cols="12"
              md="4"
              lg="3"
              class={this.mobileConversationsOpen ? undefined : 'd-none d-md-block'}
            >
              <VCard>
                <VCardText>
                  <nav
                    id="ai-chat-conversations"
                    aria-label={this.scope.locale.Conversations()}
                    class="overflow-y-auto"
                    style={{ maxHeight: '480px' }}
                  >
                    {pinnedConversations.length > 0 && (
                      <section>
                        <h3 class="text-caption text-medium-emphasis px-3 py-2">
                          {this.scope.locale.PinnedConversations()}
                        </h3>
                        <VList density="compact" class="pa-0">
                          {renderConversations(pinnedConversations)}
                        </VList>
                      </section>
                    )}
                    {otherConversations.length > 0 && (
                      <section class={pinnedConversations.length > 0 ? 'mt-3' : undefined}>
                        <h3 class="text-caption text-medium-emphasis px-3 py-2">
                          {this.scope.locale.Recent()}
                        </h3>
                        <VList density="compact" class="pa-0">
                          {renderConversations(otherConversations)}
                        </VList>
                      </section>
                    )}
                    {conversations.data?.length === 0 && (
                      <p class="text-body-2 text-medium-emphasis px-3 py-2">
                        {this.scope.locale.NoSavedConversations()}
                      </p>
                    )}
                  </nav>
                </VCardText>
              </VCard>
            </VCol>
            <VCol cols="12" md="8" lg="9">
              <VCard class="d-flex flex-column">
                <VCardTitle class="d-flex align-center justify-space-between ga-2 text-wrap">
                  <h2 class="text-truncate" style={{ font: 'inherit' }}>
                    {conversation
                      ? conversation.title || this.scope.locale.NewConversation()
                      : this.scope.locale.StartConversation()}
                  </h2>
                  {conversation?.pinned && <VChip size="small">📌</VChip>}
                </VCardTitle>
                <VCardText class="d-flex flex-column">
                  <div
                    class="overflow-y-auto"
                    style={{ minHeight: '256px', maxHeight: '55vh' }}
                    aria-label={this.scope.locale.Messages()}
                    data-testid="ai-chat-messages"
                    onScroll={() => this._handleMessagesScroll()}
                    ref={element => {
                      if (!this.ctx.disposed)
                        this.setMessagesElement?.((element as HTMLDivElement | null) ?? undefined);
                    }}
                  >
                    <div
                      class="d-flex flex-column ga-4"
                      ref={element => {
                        if (!this.ctx.disposed) {
                          this.setMessagesContent?.(
                            (element as HTMLDivElement | null) ?? undefined,
                          );
                        }
                      }}
                    >
                      <ZChatMessages
                        key={account}
                        model={model}
                        saved={history?.data?.messages}
                        markdownClass={this.cMarkdown}
                      />
                      {model.selectedId === undefined && (
                        <p class="text-body-2 text-medium-emphasis">
                          {this.scope.locale.CreateConversationHint()}
                        </p>
                      )}
                    </div>
                  </div>
                  <p
                    class="text-body-2 text-medium-emphasis mt-3 mb-0"
                    role="status"
                    data-testid="ai-chat-status"
                  >
                    {model.streaming
                      ? locale.ReceivingResponse()
                      : model.deciding
                        ? locale.ChatProposalSaving()
                        : proposal
                          ? locale.ChatAgentWaiting()
                          : model.unsettled || conversation?.activeRunId != null
                            ? locale.WaitingForSavedRequestState()
                            : locale.ChatReady()}
                  </p>
                  {progress.length > 0 && (
                    <ul
                      class="text-body-2 text-medium-emphasis mt-2 ps-5"
                      aria-live="polite"
                      data-testid="ai-chat-agent-progress"
                    >
                      {progress.map(item => (
                        <li key={item.id} data-testid="ai-chat-agent-progress-item">
                          {this._toolLabel(item.tool, item.label)}: {progressStatus[item.status]()}
                        </li>
                      ))}
                    </ul>
                  )}
                  {proposal &&
                    conversation &&
                    this._renderProposal(proposal, conversation.id, suppressLateError)}
                  {(model.imageError || model.error || model.mutationError || loadFailed) && (
                    <VAlert
                      type="warning"
                      density="compact"
                      role="alert"
                      class="mt-3"
                      data-testid="ai-chat-error"
                    >
                      <div>
                        {model.error ||
                          model.imageError ||
                          model.mutationError ||
                          locale.ConversationHistoryLoadFailed()}
                      </div>
                      {model.hasConfigurationError && (
                        <a
                          class="text-decoration-underline"
                          href="https://cabloy.com/ai/ai-providers-and-models.html#configure-a-deployment"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {locale.ChatConfigurationGuide()}
                        </a>
                      )}
                    </VAlert>
                  )}
                  <div
                    onKeydown={event => this._handleInputKeydown(event)}
                    onPaste={event => this._handleImagePaste(event)}
                  >
                    <VTextarea
                      class="mt-3"
                      data-testid="ai-chat-input"
                      label={this.scope.locale.ChatMessage()}
                      placeholder={this.scope.locale.TypeMessage()}
                      variant="outlined"
                      rows={4}
                      counter={32000}
                      {...{ maxlength: 32000 }}
                      disabled={busy}
                      modelValue={this.draft}
                      onUpdate:modelValue={value => {
                        this.draft = String(value ?? '');
                      }}
                    />
                  </div>
                  {composerImage && (
                    <div
                      class="d-flex align-center ga-3 mt-3"
                      data-testid="ai-chat-image-attachment"
                    >
                      <img
                        class={this.cImageThumbnail}
                        src={composerImage.url}
                        alt={locale.ChatImageSelected()}
                      />
                      <div class={this.cImageName}>
                        <div class="text-truncate" title={composerImage.name}>
                          {composerImage.name}
                        </div>
                        <div class="text-caption text-medium-emphasis">
                          {locale.ChatImageNotUploaded()}
                        </div>
                      </div>
                      <ZButton
                        variant="text"
                        size="small"
                        disabled={busy}
                        onPerform={() => model.clearImage()}
                      >
                        {locale.ChatImageRemove()}
                      </ZButton>
                    </div>
                  )}
                  <div class="d-flex flex-wrap justify-end ga-2 mt-2">
                    <ClientOnly>
                      <input
                        ref={element => {
                          this._imageInput = (element as HTMLInputElement | null) ?? undefined;
                        }}
                        type="file"
                        hidden
                        accept={chatImageAccept}
                        aria-label={locale.ChatImageAttach()}
                        data-testid="ai-chat-image-input"
                        disabled={busy}
                        onChange={event => this._handleImageSelection(event)}
                      />
                      <ZButton
                        variant="outlined"
                        disabled={busy}
                        onPerform={() => this._imageInput?.click()}
                      >
                        {composerImage ? locale.ChatImageReplace() : locale.ChatImageAttach()}
                      </ZButton>
                    </ClientOnly>
                    {conversation?.activeRunId != null &&
                      !proposal &&
                      !model.streaming &&
                      !model.unsettled &&
                      !model.deciding && (
                        <ZButton
                          variant="outlined"
                          onPerform={() => model.refreshSavedHistory()}
                          onError={suppressLateError}
                        >
                          {this.scope.locale.ChatRefreshSavedState()}
                        </ZButton>
                      )}
                    {model.unsettled && !model.streaming && !proposal && (
                      <ZButton
                        variant="outlined"
                        onPerform={() => this.retry()}
                        onError={suppressLateError}
                      >
                        {this.scope.locale.RetrySameRequest()}
                      </ZButton>
                    )}
                    {model.streaming && (
                      <ZButton
                        variant="outlined"
                        data-testid="ai-chat-stop"
                        onPerform={() => model.stop()}
                        onError={suppressLateError}
                      >
                        {this.scope.locale.ChatStop()}
                      </ZButton>
                    )}
                    <ZButton
                      color="primary"
                      data-testid="ai-chat-send"
                      ref={(element: Element | ComponentPublicInstance | null) => {
                        if (this.ctx.disposed) return;
                        const button = element && '$el' in element ? element.$el : element;
                        this._sendButton = button instanceof HTMLButtonElement ? button : undefined;
                      }}
                      disabled={busy || !this.draft.trim()}
                      onPerform={() => this.send()}
                      onError={suppressLateError}
                    >
                      {this.scope.locale.ChatSend()}
                    </ZButton>
                  </div>
                </VCardText>
              </VCard>
            </VCol>
          </VRow>
        </VContainer>
      </ZPage>
    );
  }

  private _renderProposal(
    proposal: ChatProposal,
    conversationId: NonNullable<typeof this.$$modelChat.selectedId>,
    suppressLateError: () => boolean,
  ) {
    const model = this.$$modelChat;
    const locale = this.scope.locale;
    const deadline = new Date(proposal.expiresAt);
    const disabled = model.deciding || model.streaming;
    const titleId = `ai-chat-proposal-${proposal.id}-title`;
    return (
      <VCard
        key={proposal.id}
        tag="section"
        variant="outlined"
        color="warning"
        class="my-3 text-high-emphasis"
        aria-labelledby={titleId}
        data-testid="ai-chat-pending-proposal"
      >
        <VCardTitle class="text-wrap">
          <h3 id={titleId} class="text-h6">
            {proposal.image ? locale.ChatImageTitle() : locale.ChatProposalTitle()}
          </h3>
        </VCardTitle>
        <VCardText class="pt-0">
          {proposal.image ? (
            this._renderImageProposal(proposal, suppressLateError)
          ) : (
            <>
              <p>{locale.ChatProposalDescription()}</p>
              {this._renderProposalPreview([
                {
                  field: locale.ChatProposalTool(),
                  value: model.proposalDisplayLabel(proposal) ?? proposal.toolName,
                },
                ...proposal.preview,
              ])}
            </>
          )}
          <VDivider class="my-3" />
          <footer>
            <p class="font-weight-medium">{locale.ChatProposalDeadline()}</p>
            <p class="text-medium-emphasis">{locale.ChatProposalDeadlineDescription()}</p>
            <time datetime={deadline.toISOString()}>
              {deadline.toLocaleString(this.app.meta.locale.current, {
                timeZone: this.app.meta.locale.tz,
              })}
            </time>
          </footer>
          <div class="d-flex flex-wrap justify-end ga-2 mt-3">
            <ZButton
              variant="outlined"
              data-testid="ai-chat-reject"
              disabled={disabled}
              onPerform={() => model.decideProposal(conversationId, proposal.id, 'reject')}
              onError={suppressLateError}
            >
              {locale.ChatProposalReject()}
            </ZButton>
            {proposal.image ? (
              <ZButton
                color="primary"
                data-testid="ai-chat-confirm-image"
                disabled={
                  disabled ||
                  model.imagePreparing ||
                  model.imageConfirmationUncertain(proposal) ||
                  !model.reviewedImage(proposal)
                }
                onPerform={() => model.confirmImage(proposal)}
                onError={suppressLateError}
              >
                {locale.ChatImageConfirm()}
              </ZButton>
            ) : (
              <ZButton
                color="primary"
                data-testid="ai-chat-confirm"
                disabled={disabled}
                onPerform={() => model.decideProposal(conversationId, proposal.id, 'confirm')}
                onError={suppressLateError}
              >
                {locale.ChatProposalConfirm()}
              </ZButton>
            )}
          </div>
        </VCardText>
      </VCard>
    );
  }

  private _renderImageProposal(proposal: ChatProposal, suppressLateError: () => boolean) {
    const model = this.$$modelChat;
    const locale = this.scope.locale;
    const image = proposal.image;
    if (!image) return;
    const source = model.proposalImage(proposal);
    const reviewed = model.reviewedImage(proposal);
    const uncertain = model.imageConfirmationUncertain(proposal);
    const needsPreview = !!source && !reviewed && !uncertain;
    const disabled = model.streaming || model.deciding || model.imagePreparing || uncertain;
    return (
      <div
        data-testid="ai-chat-image-proposal"
        onPaste={event => {
          if (!disabled) this._handleImagePaste(event, proposal);
        }}
      >
        <p>{locale.ChatImageDescription()}</p>
        {this._renderProposalPreview([
          {
            field: locale.ChatImageScene(),
            value: image.policy.imageScene,
            testId: 'ai-chat-image-scene',
          },
          {
            field: locale.ChatImageVisibility(),
            value: image.policy.public ? locale.ChatImagePublic() : locale.ChatImagePrivate(),
          },
        ])}
        {image.create ? (
          <VCard
            tag="section"
            variant="outlined"
            class="mt-3 pa-3"
            data-testid="ai-chat-image-create"
          >
            <h4 class="font-weight-medium">{locale.ChatImageCreateTitle()}</h4>
            <p class="mt-1">{locale.ChatImageCreateDescription()}</p>
            {this._renderProposalPreview([
              { field: locale.ChatProposalTool(), value: image.create.tool },
              { field: locale.ChatImageCreateField(), value: image.create.field },
              ...proposal.preview,
            ])}
          </VCard>
        ) : (
          proposal.preview.length > 0 && (
            <VCard
              tag="section"
              variant="outlined"
              class="mt-3 pa-3"
              data-testid="ai-chat-image-replace"
            >
              <h4 class="font-weight-medium">{locale.ChatImageReplaceTitle()}</h4>
              <p class="mt-1">{locale.ChatImageReplaceDescription()}</p>
              {this._renderProposalPreview(proposal.preview)}
            </VCard>
          )
        )}
        <ClientOnly>
          {source ? (
            <div class="d-flex align-center ga-3 mt-3">
              <img class={this.cImageThumbnail} src={source.url} alt={locale.ChatImageSelected()} />
              <span class={[this.cImageName, 'text-truncate']} title={source.name}>
                {source.name}
              </span>
            </div>
          ) : (
            <p class="mt-3">{locale.ChatImageReselect()}</p>
          )}
          {reviewed && (
            <figure class="mt-3" data-testid="ai-chat-image-review">
              <img class={this.cImageReview} src={reviewed.url} alt={locale.ChatImagePreview()} />
              <figcaption class="text-caption text-medium-emphasis mt-1">
                {`${reviewed.width} × ${reviewed.height} · ${reviewed.mimeType} · ${reviewed.size.toLocaleString(this.app.meta.locale.current)} B`}
              </figcaption>
            </figure>
          )}
          {needsPreview && (
            <p class="mt-3 text-body-2" id="ai-chat-image-preview-hint">
              {locale.ChatImagePreviewHint()}
            </p>
          )}
          <div class="d-flex flex-wrap ga-2 mt-3">
            <input
              ref={element => {
                this._proposalImageInput = (element as HTMLInputElement | null) ?? undefined;
              }}
              type="file"
              hidden
              accept={chatImageAccept}
              aria-label={locale.ChatImageChoose()}
              data-testid="ai-chat-proposal-image-input"
              disabled={disabled}
              onChange={event => this._handleImageSelection(event, proposal)}
            />
            {source && (
              <ZButton
                variant={needsPreview ? 'flat' : 'outlined'}
                color={needsPreview ? 'primary' : undefined}
                size="small"
                data-testid="ai-chat-prepare-image"
                aria-describedby={needsPreview ? 'ai-chat-image-preview-hint' : undefined}
                disabled={disabled}
                onPerform={() => model.prepareImage(proposal)}
                onError={suppressLateError}
              >
                {locale.ChatImagePreviewAction()}
              </ZButton>
            )}
            <ZButton
              variant={source || uncertain ? 'outlined' : 'flat'}
              color={source || uncertain ? undefined : 'primary'}
              size="small"
              disabled={disabled}
              onPerform={() => this._proposalImageInput?.click()}
            >
              {source ? locale.ChatImageReplace() : locale.ChatImageChoose()}
            </ZButton>
          </div>
        </ClientOnly>
        {uncertain && (
          <VAlert type="warning" density="compact" role="alert" class="mt-3">
            <p>{locale.ChatImageConfirmUncertain()}</p>
            <ZButton
              variant="outlined"
              size="small"
              class="mt-2"
              onPerform={() => model.refresh()}
              onError={suppressLateError}
            >
              {locale.ChatRefreshSavedState()}
            </ZButton>
          </VAlert>
        )}
      </div>
    );
  }

  private _renderProposalPreview(preview: { field: string; value: string; testId?: string }[]) {
    return (
      <dl class={this.cProposalPreview}>
        {preview.map(({ field, value, testId }, index) => (
          <>
            <dt key={`${index}:field`} class="font-weight-medium">
              {field}
            </dt>
            <dd key={`${index}:value`} data-testid={testId}>
              {value}
            </dd>
          </>
        ))}
      </dl>
    );
  }

  private _toolLabel(tool: string, label?: string) {
    const locale = this.scope.locale;
    switch (tool) {
      case 'cabloy_tool_contract':
        return locale.ChatAgentContract();
      case 'cabloy_load_skill':
        return locale.ChatAgentSkill();
      case 'cabloy_prepare_image':
        return locale.ChatImagePrepare();
      case 'cabloy_resource_page_links':
        return locale.ChatAgentResourcePageLinks();
      default:
        return label ?? tool;
    }
  }
}
