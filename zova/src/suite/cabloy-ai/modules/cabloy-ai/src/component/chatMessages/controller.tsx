import type { LinkNodeProps } from 'markstream-vue';
import type { PropType } from 'vue';

import { RouterLink } from '@cabloy/vue-router';
import MarkdownRender, {
  LinkNode,
  removeCustomComponents,
  setCustomComponents,
} from 'markstream-vue';
import 'markstream-vue/index.css';
import { defineComponent, h, useId } from 'vue';
import { VCard } from 'vuetify/components';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { ApiSchemaCabloyAiDtoChatMessage } from '../../api/openapi/schemas.ts';
import type { ModelChat } from '../../model/chat.ts';

function isResourcePagePath(href: string) {
  return (
    /^\/rest\/resource\/[^/?#\s\\]+(?:\/[^/?#\s\\]+(?:\/edit)?)?$/.test(href) &&
    !/\/(?:\.|%2e){1,2}(?:\/|$)/i.test(href)
  );
}

const ChatMarkdownLink = defineComponent({
  props: {
    node: { type: Object as PropType<LinkNodeProps['node']>, required: true },
    indexKey: { type: [String, Number], required: true },
    customId: String,
  },
  setup(props) {
    return () => {
      const { href, title, text, children } = props.node;
      if (!isResourcePagePath(href)) return h(LinkNode, props);
      return h(
        RouterLink,
        { class: 'link-node', to: href, title: title ?? undefined },
        { default: () => text || children.map(child => child.raw).join('') },
      );
    };
  },
});

export interface ControllerChatMessagesProps {
  model: ModelChat;
  saved?: ApiSchemaCabloyAiDtoChatMessage[];
  markdownClass: string;
}

@Controller()
export class ControllerChatMessages extends BeanControllerBase {
  static $propsDefault = {};

  private _markdownCustomId!: string;

  protected __init__() {
    this._markdownCustomId = `cabloy-ai-chat-messages-${useId()}`;
    setCustomComponents(this._markdownCustomId, { link: ChatMarkdownLink });
  }

  protected __dispose__() {
    removeCustomComponents(this._markdownCustomId);
  }

  protected render() {
    const { model, saved, markdownClass } = this.$props;
    const locale = this.scope.locale;
    return model.messages(saved).map(message => (
      <article
        key={message.key}
        class={['d-flex flex-column', message.role === 'user' ? 'align-end' : 'align-start']}
        data-testid={message.role === 'assistant' && message.pending ? 'ai-chat-stream' : undefined}
      >
        <div class="text-caption text-medium-emphasis mb-1">
          {message.role === 'user'
            ? locale.ChatYou()
            : message.pending
              ? locale.ChatAssistantLive()
              : locale.ChatAssistant()}
        </div>
        <VCard
          variant="tonal"
          class={[
            'px-4 py-3 text-body-1 text-wrap overflow-x-auto',
            message.role === 'user' ? 'bg-primary text-white' : undefined,
          ]}
          style={{ maxWidth: '100%' }}
        >
          {message.role === 'user' ? (
            <span style={{ whiteSpace: 'pre-wrap' }}>{message.text}</span>
          ) : (
            <div class={markdownClass}>
              <MarkdownRender
                mode="chat"
                content={message.text}
                final={!message.pending || !model.streaming}
                htmlPolicy="safe"
                customId={this._markdownCustomId}
                isDark={this.$theme.dark}
              />
            </div>
          )}
        </VCard>
      </article>
    ));
  }
}
