import type { ZovaConfigEnv } from 'zova';

import { VCard, VCardText, VCardTitle, VContainer } from 'vuetify/components';
import { BeanControllerPageBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZPage } from 'zova-module-home-base';
import { ZCopy } from 'zova-module-start-copy';

import { getMcpResource } from '../../lib/mcpResource.ts';

const skillsUrl = 'https://github.com/cabloy/cabloy/tree/main/repo-client-governance/skills/';

function normalizeToken(value: string | undefined, fallback: string) {
  const normalized = (value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || fallback;
}

function getConnectionName(env: ZovaConfigEnv) {
  return [
    normalizeToken(env.APP_NAME, 'cabloy'),
    normalizeToken(env.SITE_ID, 'default'),
    normalizeToken(env.META_MODE, 'development'),
  ].join('_');
}

@Controller()
export class ControllerPageQuickStart extends BeanControllerPageBase {
  protected render() {
    const connectionName = getConnectionName(this.sys.env);
    const resource = getMcpResource(this.sys.env);
    const ready = this.$ssr.isRuntimeSsrHydrated;
    let firstPrompt = this.scope.locale.McpQuickStartPrompt1(skillsUrl, connectionName, resource);
    if (ready) {
      // The fallback timezone comes from the browser, not the SSR server.
      const { current, tz } = this.app.meta.locale;
      firstPrompt += `\n   - Headers: { "x-vona-locale" = ${JSON.stringify(current)}, "x-vona-tz" = ${JSON.stringify(tz)} }`;
    }
    const thirdPrompt = this.scope.locale.McpQuickStartPrompt3(connectionName);
    const troubleshootingCommand =
      this.scope.locale.McpQuickStartTroubleshootingCommand(connectionName);

    return (
      <ZPage>
        <VContainer data-testid="mcp-quick-start" class="py-6" style={{ maxWidth: '960px' }}>
          <div class="mb-6">
            <h1 class="text-h4">{this.scope.locale.McpQuickStart()}</h1>
            <p class="text-medium-emphasis mt-2">{this.scope.locale.McpQuickStartIntro()}</p>
          </div>
          <div class="d-flex flex-column ga-4">
            <VCard data-testid="mcp-quick-start-card-1">
              <VCardTitle>1. {this.scope.locale.McpQuickStartCard1()}</VCardTitle>
              <VCardText>
                <div class="d-flex flex-column ga-4">
                  <p>{this.scope.locale.McpQuickStartPromptHelp()}</p>
                  <pre
                    data-testid="mcp-quick-start-prompt-1"
                    data-connection-name={connectionName}
                    data-mcp-resource={resource}
                    class="text-body-2 text-wrap pa-4 bg-surface-variant rounded"
                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                  >
                    <code>{firstPrompt}</code>
                  </pre>
                  <p class="text-body-2 text-medium-emphasis">
                    {this.scope.locale.McpQuickStartNameHelp()}
                  </p>
                  <div>
                    <ZCopy
                      data-testid="mcp-quick-start-copy-prompt-1"
                      mode="text"
                      text={firstPrompt}
                      label={this.scope.locale.McpQuickStartCopy()}
                      disabled={!ready}
                    />
                  </div>
                </div>
              </VCardText>
            </VCard>
            <VCard data-testid="mcp-quick-start-card-2">
              <VCardTitle>2. {this.scope.locale.McpQuickStartCard2()}</VCardTitle>
              <VCardText>{this.scope.locale.McpQuickStartAuthorize()}</VCardText>
            </VCard>
            <VCard data-testid="mcp-quick-start-card-3">
              <VCardTitle>3. {this.scope.locale.McpQuickStartCard3()}</VCardTitle>
              <VCardText>
                <div class="d-flex flex-column align-start ga-4">
                  <pre
                    data-testid="mcp-quick-start-prompt-3"
                    class="text-body-2 text-wrap pa-4 bg-surface-variant rounded"
                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', width: '100%' }}
                  >
                    <code>{thirdPrompt}</code>
                  </pre>
                  <ZCopy
                    data-testid="mcp-quick-start-copy-prompt-3"
                    mode="text"
                    text={thirdPrompt}
                    label={this.scope.locale.McpQuickStartCopy()}
                  />
                </div>
              </VCardText>
            </VCard>
            <VCard data-testid="mcp-quick-start-card-4">
              <VCardTitle>4. {this.scope.locale.McpQuickStartCard4()}</VCardTitle>
              <VCardText>
                <div class="d-flex flex-column align-start ga-4">
                  <p>{this.scope.locale.McpQuickStartTroubleshooting()}</p>
                  <pre
                    data-testid="mcp-quick-start-troubleshooting-command"
                    class="text-body-2 text-wrap pa-4 bg-surface-variant rounded"
                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', width: '100%' }}
                  >
                    <code>{troubleshootingCommand}</code>
                  </pre>
                  <ZCopy
                    data-testid="mcp-quick-start-copy-troubleshooting-command"
                    mode="text"
                    text={troubleshootingCommand}
                    label={this.scope.locale.McpQuickStartCopyCommand()}
                  />
                </div>
              </VCardText>
            </VCard>
          </div>
        </VContainer>
      </ZPage>
    );
  }
}
