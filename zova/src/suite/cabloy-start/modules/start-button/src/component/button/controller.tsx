import type { IComponentOptions } from 'zova';

import { VBtn } from 'vuetify/components';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { IBehaviorOptionsPerform, TypeBehaviorOnError } from '../../bean/behavior.perform.ts';

export interface ControllerButtonProps extends Omit<VBtn['$props'], 'onError'> {
  onPerform?: (e: MouseEvent) => Promise<void> | void;
  onError?: TypeBehaviorOnError;
}

@Controller()
export class ControllerButton extends BeanControllerBase {
  static $propsDefault = {};
  static $componentOptions: IComponentOptions = { inheritAttrs: false };

  private _cLoadingLabel: string;

  protected async __init__() {
    this._cLoadingLabel = this.$style({
      $nest: {
        '&.v-btn--loading:where(:not(.v-btn--icon):not(.v-btn--stacked)) > .v-btn__content': {
          opacity: 1,
        },
      },
    });
  }

  protected render() {
    const { loading, onError, onPerform, ...props } = this.$props as ControllerButtonProps;
    const behaviorPerformOptions: IBehaviorOptionsPerform = {
      isLoading: loading,
      onError,
      onPerform,
    };
    const slots = this.$slots as Record<string, () => unknown>;
    const { default: _slotDefault, ...slotsNamed } = slots;
    if (!slotsNamed.loader && (this.$slotDefault || props.text)) {
      props.class = [props.class, this._cLoadingLabel];
    }
    if (this.$slotDefault) {
      return (
        <VBtn {...props} bs-start-button-perform={behaviorPerformOptions} v-slots={slotsNamed}>
          {this.$slotDefault()}
        </VBtn>
      );
    }
    return (
      <VBtn {...props} bs-start-button-perform={behaviorPerformOptions} v-slots={slotsNamed}></VBtn>
    );
  }
}
