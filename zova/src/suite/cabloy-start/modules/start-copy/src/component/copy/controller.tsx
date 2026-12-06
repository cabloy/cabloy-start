import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $iconName } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-start-button';

import type { CopyFeedbackGroup } from '../../lib/copyFeedbackGroup.ts';

import { createCopyFeedbackGroup } from '../../lib/copyFeedbackGroup.ts';

export interface ControllerCopyProps {
  'text': string;
  'label'?: string;
  'mode'?: 'icon' | 'text';
  'disabled'?: boolean;
  'data-testid'?: string;
  'feedbackGroup'?: CopyFeedbackGroup;
}

@Controller()
export class ControllerCopy extends BeanControllerBase {
  static $propsDefault = {};

  private readonly _owner = Symbol('copy button');
  private readonly _localFeedback = createCopyFeedbackGroup();
  private _revision = 0;

  protected __init__() {
    if (process.env.CLIENT) {
      this.$watch(
        [
          () => this.$props.text,
          () => this._feedbackGroup,
          () => (this.$props.feedbackGroup ? undefined : this.$pageHost?.active),
        ],
        (_current, [, previousGroup]) => this._invalidate(previousGroup),
        { flush: 'sync' },
      );
    }
  }

  protected __dispose__() {
    this._invalidate(this._feedbackGroup);
  }

  private get _feedbackGroup() {
    return this.$props.feedbackGroup ?? this._localFeedback;
  }

  private _invalidate(group: CopyFeedbackGroup) {
    ++this._revision;
    group.clear(this._owner);
  }

  private async _copy(
    text: string,
    group: CopyFeedbackGroup,
    generation: number,
    revision: number,
  ) {
    const isCurrent = () =>
      revision === this._revision &&
      generation === group.generation &&
      this.$pageHost?.active !== false;
    if (!isCurrent()) return;
    group.clear();
    try {
      await this.$performCommand('start-commands:copy', { text });
    } catch (error) {
      if (isCurrent()) throw error;
      return;
    }
    if (!isCurrent()) return;
    this.$logger.debug('clipboard text copied');
    group.show(this._owner);
  }

  protected render() {
    const { text, label = this.scope.locale.CopyText(), mode, disabled } = this.$props;
    const group = this._feedbackGroup;
    const generation = group.generation;
    const revision = this._revision;
    const copied = group.isCopied(this._owner);
    const icon = $iconName(copied ? '::done' : ':outline:copy-outline');
    const showLabel = mode === 'text';
    return (
      <span class="d-inline-flex position-relative">
        <ZButton
          data-testid={this.$props['data-testid']}
          icon={showLabel ? undefined : icon}
          prependIcon={showLabel ? icon : undefined}
          text={showLabel ? label : undefined}
          size="small"
          variant={showLabel ? 'outlined' : 'text'}
          disabled={disabled}
          aria-label={label}
          title={showLabel || copied ? undefined : label}
          onPerform={() => this._copy(text, group, generation, revision)}
        />
        <span
          class={
            copied
              ? 'position-absolute right-0 bg-surface-variant rounded px-2 py-1 text-no-wrap text-caption'
              : 'd-sr-only'
          }
          style={copied ? { bottom: '100%', pointerEvents: 'none' } : undefined}
          role="status"
        >
          {copied ? this.scope.locale.CopyTextDone() : ''}
        </span>
      </span>
    );
  }
}
