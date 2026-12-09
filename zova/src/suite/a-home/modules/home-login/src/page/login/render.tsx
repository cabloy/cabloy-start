import { VBtn, VCard, VCol, VDivider, VRow } from 'vuetify/components';
import { BeanRenderBase } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZForm, ZFormFieldBlank, ZFormFieldPreset } from 'zova-module-a-form';
import { $iconName } from 'zova-module-a-icon';
import { ZLegalConsentControl } from 'zova-module-home-legal';
import { ZButton } from 'zova-module-start-button';

@Render()
export class RenderPageLogin extends BeanRenderBase {
  protected async __init__() {}

  public render() {
    return (
      <div class="pa-4 d-flex align-center justify-center" style={{ minHeight: '100vh' }}>
        <VCard class="elevation-2" style={{ width: '100%', maxWidth: '960px' }}>
          <VRow>
            <VCol
              cols={12}
              md={6}
              style={{
                background: 'var(--v-theme-surface)',
                borderTopLeftRadius: '6px',
                borderBottomLeftRadius: '6px',
              }}
            >
              {this._renderLandingInfo()}
            </VCol>
            <VCol cols={12} md={6} style={{ minWidth: '320px' }}>
              <h2 class="text-center" style={{ marginBottom: '12px' }}>
                {this.scope.locale.Login()}
              </h2>
              <div class="pa-4">
                {this._renderForm()}
                {this._renderAccountLinks()}
                <VDivider style={{ marginTop: '12px', marginBottom: '12px' }}></VDivider>
                {this._renderGithub()}
              </div>
            </VCol>
          </VRow>
        </VCard>
      </div>
    );
  }

  _renderLandingInfo() {
    return (
      <div style={{ minHeight: '100%' }}>
        <div style={{ padding: '48px 0' }}>
          <div style={{ maxWidth: '360px', margin: '0 auto' }}>
            <h1 class="text-center font-bold">{this.sys.env.APP_TITLE}</h1>
            <h2 class="text-center" style={{ opacity: 0.4 }}>
              Less is more, while more is less
            </h2>
          </div>
        </div>
      </div>
    );
  }

  _renderForm() {
    return (
      <ZForm
        class="d-grid"
        data={this.user}
        schema={this.schema}
        onSubmitData={data => {
          return this.submitLogin(data);
        }}
        onShowError={async ({ error }) => {
          await this.$performCommand('start-commands:alert', {
            type: 'error',
            text: error.message,
          });
        }}
      >
        <ZFormFieldPreset
          name="username"
          render="start-input:formFieldInput"
          options={{ type: 'text' }}
          layout={{ iconPrefix: ':daisy:person', label: this.scope.locale.YourUsername() }}
        ></ZFormFieldPreset>
        <ZFormFieldPreset
          name="password"
          render="start-input:formFieldInput"
          options={{ type: 'password' }}
          layout={{ iconPrefix: ':daisy:lock', label: this.scope.locale.YourPassword() }}
        ></ZFormFieldPreset>
        <ZFormFieldPreset
          name="captcha"
          render="start-captcha:formFieldCaptcha"
          layout={{ iconPrefix: ':editor:code-block' }}
        ></ZFormFieldPreset>
        <ZFormFieldBlank
          slotDefault={$$form => {
            return (
              <div class="d-flex flex-column ga-3">
                {this._renderLegal($$form.formState.isSubmitting)}
                <div class="d-flex justify-center">
                  <VBtn
                    disabled={$$form.formState.isSubmitting || this.signinDisabled}
                    type="submit"
                    color="primary"
                  >
                    {this.scope.locale.Login()}
                  </VBtn>
                </div>
              </div>
            );
          }}
        ></ZFormFieldBlank>
      </ZForm>
    );
  }

  _renderLegal(disabled: boolean) {
    if (this.publicationQuery.isError) {
      const locale = this.bean.scope('home-legal').locale;
      return (
        <div role="alert">
          {locale.LegalLoadFailed()}{' '}
          <ZButton variant="text" onPerform={() => this.refreshPublication()}>
            {locale.LegalTryAgain()}
          </ZButton>
        </div>
      );
    }
    const publication = this.publication;
    if (!publication) return;
    return (
      <ZLegalConsentControl
        publication={publication}
        acceptedVersion={this.checkedVersion}
        disabled={disabled}
        onAcceptVersion={version => this.updateConsent(version)}
      />
    );
  }

  _renderAccountLinks() {
    return (
      <div class="d-flex justify-center ga-2 mt-3">
        <VBtn variant="text" nativeOnClick={() => this.gotoRegister()}>
          {this.scope.locale.Register()}
        </VBtn>
        <VBtn variant="text" nativeOnClick={() => this.gotoPasswordResetRequest()}>
          {this.scope.locale.PasswordReset()}
        </VBtn>
      </div>
    );
  }

  _renderGithub() {
    return (
      <div class="d-flex justify-center">
        <ZButton
          color="secondary"
          prependIcon={$iconName(':auth:github')}
          disabled={this.signinDisabled}
          onPerform={() => this.loginGitHub()}
        >
          {this.scope.locale.LoginGitHub()}
        </ZButton>
      </div>
    );
  }
}
