import { SchemaObject } from 'openapi3-ts/oas31';
import { VAlert, VBtn, VCard, VCardText, VCardTitle, VContainer } from 'vuetify/components';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { TypeFormOnSubmitData, ZForm } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ApiApiHomeUserPassportregisterRequestBody } from 'zova-module-home-api';
import { ModelLegal, ZLegalConsentControl } from 'zova-module-home-legal';
import { ZButton } from 'zova-module-start-button';

@Controller()
export class ControllerPageRegister extends BeanControllerPageBase {
  @Use()
  $$modelLegal: ModelLegal;

  acceptedVersion?: string;
  submitted = false;
  schemaRegister?: SchemaObject;
  user: ApiApiHomeUserPassportregisterRequestBody = {
    username: '',
    email: '',
    password: '',
    passwordConfirm: '',
    captcha: {
      id: '',
      token: '',
    },
    consumerUrl: '',
  };

  get apiSchemasRegister() {
    return this.$apiSchema.homeUserPassport.register({ authToken: false });
  }

  protected async __init__() {
    await $QueryEnsureLoaded(() => this.apiSchemasRegister.sdk);
    this.schemaRegister = this.$computed(() => {
      return omitSchemaProperties(this.apiSchemasRegister.requestBody, [
        'consumerUrl',
        'legalVersion',
      ]);
    });
  }

  get publicationQuery() {
    return this.$$modelLegal.usePublication();
  }

  get publication() {
    return this.publicationQuery.data?.publication;
  }

  get registerDisabled() {
    const query = this.publicationQuery;
    if (!query.data || query.isError) return true;
    const version = query.data.publication?.version;
    return !!version && version !== this.acceptedVersion;
  }

  async submitRegister(data: TypeFormOnSubmitData<ApiApiHomeUserPassportregisterRequestBody>) {
    if (this.registerDisabled) {
      throw new Error(this.bean.scope('home-legal').locale.LegalReviewRequired());
    }
    const consumerUrl = this.$router.getPagePath('/home/user/activation', undefined, true);
    if (!consumerUrl) throw new Error('activation consumer route is unavailable');
    try {
      const result = await this.$api.homeUserPassport.register(
        { ...data.value, consumerUrl, legalVersion: this.publication?.version },
        { authToken: false },
      );
      if (this.$passport.isPassportSiteAdmitted(result.passport)) {
        await this.$passport.afterLogin(result);
        return;
      }
      await this.$passport.rememberLegalSignin(result);
      this.submitted = true;
    } catch (error: any) {
      if (error.code === 409) await this.refreshPublication();
      throw error;
    }
  }

  async refreshPublication() {
    this.acceptedVersion = undefined;
    await this.publicationQuery.refetch();
  }

  private _renderLegal(disabled: boolean) {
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
        acceptedVersion={this.acceptedVersion}
        disabled={disabled}
        onAcceptVersion={version => (this.acceptedVersion = version)}
      />
    );
  }

  gotoLogin() {
    return this.app.$gotoPage('/home/login', {
      query: { [this.sys.env.ROUTER_KEY_RETURNTO]: this.app.$getReturnTo() },
    });
  }

  protected render() {
    return (
      <VContainer class="py-6 d-flex align-center" style={{ minHeight: '100vh' }}>
        <VCard class="mx-auto" style={{ width: '100%', maxWidth: '560px' }}>
          <VCardTitle>{this.scope.locale.Register()}</VCardTitle>
          <VCardText class="d-flex flex-column ga-4">
            <p>{this.scope.locale.RegisterHelp()}</p>
            {this.submitted ? (
              <>
                <VAlert type="success">{this.scope.locale.RegisterActivationPending()}</VAlert>
                <VBtn color="primary" nativeOnClick={() => this.gotoLogin()}>
                  {this.scope.locale.BackToLogin()}
                </VBtn>
              </>
            ) : (
              <>
                <ZForm
                  data={this.user}
                  schema={this.schemaRegister}
                  onSubmitData={data => this.submitRegister(data)}
                  onShowError={async ({ error }) => {
                    await this.$performCommand('start-commands:alert', {
                      type: 'error',
                      text: error.message,
                    });
                  }}
                  slotFooter={$$form => (
                    <div class="d-flex flex-column ga-3">
                      {this._renderLegal($$form.formState.isSubmitting)}
                      <div class="d-flex justify-center">
                        <VBtn
                          disabled={$$form.formState.isSubmitting || this.registerDisabled}
                          type="submit"
                          color="primary"
                        >
                          {this.scope.locale.Register()}
                        </VBtn>
                      </div>
                    </div>
                  )}
                />
                <div class="d-flex align-center justify-center ga-2">
                  <span>{this.scope.locale.AlreadyHaveAccount()}</span>
                  <VBtn variant="text" nativeOnClick={() => this.gotoLogin()}>
                    {this.scope.locale.Login()}
                  </VBtn>
                </div>
              </>
            )}
          </VCardText>
        </VCard>
      </VContainer>
    );
  }
}

function omitSchemaProperties(schema: SchemaObject | undefined, omitted: string[]) {
  if (!schema) return;
  const properties = { ...schema.properties };
  for (const name of omitted) delete properties[name];
  return {
    ...schema,
    properties,
    required: schema.required?.filter(item => !omitted.includes(item)),
  };
}
