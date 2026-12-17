import { VCard, VCardText, VCardTitle, VCol, VRow } from 'vuetify/components';
import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

interface SitePage {
  label: 'Home' | 'Account' | 'Mcp' | 'AiChat';
  path: string;
}

const sitePages: SitePage[] = [
  { label: 'Home', path: '/' },
  { label: 'Account', path: '/home/user/account' },
  { label: 'Mcp', path: '/cabloy/mcp/quickStart' },
  { label: 'AiChat', path: '/cabloy/ai/chat' },
];

@Controller()
export class ControllerSiteEntryTables extends BeanControllerBase {
  protected render() {
    const locale = this.scope.locale;
    const sites = [
      { title: locale.SiteWeb(), basePath: '' },
      { title: locale.SiteAdmin(), basePath: '/admin' },
    ];
    const groups = [
      { title: locale.VonaIntegratedSsr(), origin: 'http://localhost:7102' },
      { title: locale.ZovaStandaloneSsr(), origin: 'http://localhost:9000' },
    ];
    const pageLabels = {
      Home: locale.Home(),
      Account: locale.SiteAccount(),
      Mcp: locale.SiteMcp(),
      AiChat: locale.SiteAiChat(),
    };

    return (
      <VRow>
        {groups.map(group => (
          <VCol key={group.origin} cols={12}>
            <VCard tag="section" variant="flat" border>
              <VCardTitle tag="h2">{group.title}</VCardTitle>
              <VCardText>
                <VRow>
                  {sites.map(site => (
                    <VCol key={site.basePath} cols={12} md={6}>
                      <section class="border rounded pa-4">
                        <h3 class="text-subtitle-1 font-weight-bold mb-2">{site.title}</h3>
                        <ul class="d-flex flex-column ga-2">
                          {sitePages.map(page => {
                            const href = `${group.origin}${site.basePath}${page.path}`;
                            return (
                              <li key={page.path}>
                                <a
                                  class="text-primary text-decoration-none"
                                  href={href}
                                  rel="noreferrer"
                                >
                                  {pageLabels[page.label]}{' '}
                                  <span
                                    class="text-medium-emphasis"
                                    style={{ overflowWrap: 'anywhere' }}
                                  >
                                    ({href})
                                  </span>
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    </VCol>
                  ))}
                </VRow>
              </VCardText>
            </VCard>
          </VCol>
        ))}
      </VRow>
    );
  }
}
