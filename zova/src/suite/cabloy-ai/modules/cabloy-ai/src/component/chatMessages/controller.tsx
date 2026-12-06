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
import { createCopyFeedbackGroup, ZCopy } from 'zova-module-start-copy';

import type { ApiSchemaCabloyAiDtoChatMessage } from '../../api/openapi/schemas.ts';
import type { ChatMessageView, ModelChat } from '../../model/chat.ts';

function calendarDay(format: Intl.DateTimeFormat, date: Date) {
  const parts = format.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(part => part.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
}

function messageTimeFormatter(locale: string, timeZone: string, now: Date) {
  const calendar = new Intl.DateTimeFormat('en', {
    timeZone,
    calendar: 'iso8601',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const today = calendarDay(calendar, now);
  const year = new Date(today).getUTCFullYear();
  const clock = new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(locale, { timeZone, month: 'short', day: 'numeric' });
  const full = new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (value: Date) => {
    const day = calendarDay(calendar, value);
    return {
      dayOffset: (day - today) / 86_400_000,
      clock: clock.format(value),
      date: new Date(day).getUTCFullYear() === year ? date.format(value) : undefined,
      full: full.format(value),
    };
  };
}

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
  private _messageTimes!: Map<Date, { datetime: string; label: string; title: string }>;
  private readonly _copyFeedback = createCopyFeedbackGroup();

  protected __init__() {
    this._markdownCustomId = `cabloy-ai-chat-messages-${useId()}`;
    setCustomComponents(this._markdownCustomId, { link: ChatMarkdownLink });
    this._messageTimes = this.$computed(() => this._formatMessageTimes());
    if (process.env.CLIENT) {
      this.$watch(
        [
          () => this.$props.model.accountGeneration,
          () => this.$props.model.selectedId,
          () => this.$pageHost?.active,
        ],
        () => this._copyFeedback.reset(),
        { flush: 'sync' },
      );
    }
  }

  protected __dispose__() {
    this._copyFeedback.reset();
    removeCustomComponents(this._markdownCustomId);
  }

  private _formatMessageTimes() {
    const times = new Map<Date, { datetime: string; label: string; title: string }>();
    const { model, saved } = this.$props;
    const timestamps = saved?.map(message => message.createdAt) ?? [];
    const sentAt = model.pendingUserSentAt;
    if (sentAt) timestamps.push(sentAt);
    if (!timestamps.length) return times;
    const { current, tz } = this.app.meta.locale;
    // Use the same absolute time on the server and during initial hydration.
    const format = this.$ssr.isRuntimeSsrHydrated
      ? messageTimeFormatter(current, tz, new Date())
      : undefined;
    const absolute = new Intl.DateTimeFormat(current, {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    });
    for (const createdAt of timestamps) {
      if (!createdAt) continue;
      const value = new Date(createdAt);
      if (!Number.isFinite(value.getTime())) continue;
      const local = format?.(value);
      const title = local?.full ?? absolute.format(value);
      const label =
        local?.dayOffset === 0
          ? this.scope.locale.ChatMessageToday(local.clock)
          : local?.dayOffset === -1
            ? this.scope.locale.ChatMessageYesterday(local.clock)
            : local?.date
              ? `${local.date} · ${local.clock}`
              : title;
      times.set(createdAt, { datetime: value.toISOString(), title, label });
    }
    return times;
  }

  private _renderFooter(message: ChatMessageView) {
    const time = message.createdAt && this._messageTimes.get(message.createdAt);
    const canCopy = !!message.text.trim() && (message.role === 'user' || !message.pending);
    if (!time && !canCopy) return;
    return (
      <footer class="d-flex align-center ga-1 text-caption text-medium-emphasis">
        {time && (
          <time datetime={time.datetime} title={time.title}>
            {time.label}
          </time>
        )}
        {canCopy && (
          <ZCopy
            text={message.text}
            label={this.scope.locale.ChatMessageCopy()}
            feedbackGroup={this._copyFeedback}
          />
        )}
      </footer>
    );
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
        {this._renderFooter(message)}
      </article>
    ));
  }
}
