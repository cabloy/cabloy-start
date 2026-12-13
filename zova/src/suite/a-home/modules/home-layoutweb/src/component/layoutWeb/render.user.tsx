import { VBtn, VAvatar, VList, VListItem, VListSubheader, VMenu } from 'vuetify/components';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-start-button';
import { resolveImagePreviewUrl } from 'zova-module-start-image';

@Render()
export class RenderUser extends BeanRenderBase {
  public render() {
    const accountName = () =>
      this.$passport.isAuthenticated ? this.$passport.displayName : this.scope.locale.NotLoggedIn();
    const slots = {
      activator: ({ props }) => (
        <VBtn
          {...props}
          class="header-action"
          data-header-action="account"
          icon
          variant="text"
          aria-label={this.scope.locale.Account()}
          title={this.scope.locale.Account()}
        >
          <ClientOnly
            v-slots={{
              placeholder: () => <VAvatar image={this.$scopeBase.config.avatar.empty} size={24} />,
              default: () => (
                <VAvatar
                  image={
                    resolveImagePreviewUrl(
                      this.$passport.user?.avatar,
                      this.sys.config.api.baseURL,
                    ) || this.$scopeBase.config.avatar.empty
                  }
                  size={24}
                />
              ),
            }}
          />
          <span class="header-action-label header-account-name">
            <ClientOnly v-slots={{ default: accountName }} />
          </span>
        </VBtn>
      ),
    };
    return (
      <VMenu eager {...this.getHeaderMenuProps('account')} v-slots={slots}>
        <ClientOnly>
          <VList width="10rem" maxWidth="100%">
            <VListSubheader class="border-b mb-1" data-testid="web-account-menu-title">
              <span style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                {accountName()}
              </span>
            </VListSubheader>
            {this.$passport.isAuthenticated ? (
              <>
                <VListItem
                  title={this.scope.locale.AccountSettings()}
                  to={this.$router.getPagePath('/home/user/account')}
                  activeClass="text-primary"
                  onClick={() => {
                    this.closeHeaderActions(true);
                  }}
                />
                <VListItem>
                  <ZButton
                    block
                    variant="text"
                    class="justify-start text-none"
                    onPerform={async () => {
                      this.closeHeaderActions(true);
                      await this.$passport.logout().mutateAsync();
                    }}
                  >
                    {this.scope.locale.Logout()}
                  </ZButton>
                </VListItem>
              </>
            ) : (
              <VListItem
                title={this.scope.locale.Login()}
                to={this.app.$getPagePathLogin(true)}
                activeClass="text-primary"
                onClick={() => {
                  this.closeHeaderActions(true);
                }}
              />
            )}
          </VList>
        </ClientOnly>
      </VMenu>
    );
  }
}
