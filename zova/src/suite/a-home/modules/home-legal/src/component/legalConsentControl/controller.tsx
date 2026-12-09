import { useId } from 'vue';
import { VCheckboxBtn } from 'vuetify/components';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

import type { LegalPublication } from '../../model/legal.ts';

import { renderLegalDocumentLink } from '../../lib/legalDocumentLinks.tsx';

export interface ControllerLegalConsentControlProps {
  publication: LegalPublication;
  acceptedVersion?: string;
  onAcceptVersion: (version?: string) => void;
  disabled?: boolean;
}

@Controller()
export class ControllerLegalConsentControl extends BeanControllerBase {
  static $propsDefault = { disabled: false };

  private _checkboxId: string;

  protected async __init__() {
    this._checkboxId = this.$composable(useId);
  }

  protected render() {
    const locale = this.scope.locale;
    const { publication, acceptedVersion, onAcceptVersion, disabled } = this.$props;
    const sentenceId = `${this._checkboxId}-sentence`;
    return (
      <div class="d-flex align-center ga-2">
        <VCheckboxBtn
          id={this._checkboxId}
          class="flex-grow-0"
          density="compact"
          color="primary"
          disabled={disabled}
          aria-labelledby={sentenceId}
          modelValue={acceptedVersion === publication.version}
          onUpdate:modelValue={checked =>
            onAcceptVersion(checked ? publication.version : undefined)
          }
        />
        <span id={sentenceId} class="text-body-2">
          {locale
            .LegalAccept()
            .split(/(\{termsService\}|\{privacyPolicy\})/)
            .map((part, index) => {
              if (part === '{termsService}' || part === '{privacyPolicy}') {
                const document = part === '{termsService}' ? 'termsService' : 'privacyPolicy';
                return renderLegalDocumentLink(this.app, document, publication.version);
              }
              return (
                <label key={index} htmlFor={this._checkboxId} class="cursor-pointer">
                  {part}
                </label>
              );
            })}
        </span>
      </div>
    );
  }
}
