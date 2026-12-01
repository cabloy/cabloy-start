import { BeanStyleBase } from 'zova';
import { Style } from 'zova-module-a-bean';

import { chatMarkdownStyle } from '../../lib/chatMarkdownStyle.ts';

@Style()
export class StylePageChat extends BeanStyleBase {
  cMarkdown: string;
  cProposalPreview: string;
  cImageName: string;
  cImageThumbnail: string;
  cImageReview: string;

  protected async __init__() {
    this.cMarkdown = this.$style(chatMarkdownStyle());
    this.cProposalPreview = this.$style({
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
      gap: '0.25rem 1rem',
      marginTop: '0.75rem',
      overflowWrap: 'anywhere',
      $nest: { '& dd': { whiteSpace: 'pre-wrap' } },
    });
    this.cImageName = this.$style({ minWidth: 0 });
    this.cImageThumbnail = this.$style({
      width: '4rem',
      height: '4rem',
      flexShrink: 0,
      borderRadius: 'var(--v-border-radius-root)',
      objectFit: 'contain',
    });
    this.cImageReview = this.$style({
      display: 'block',
      maxWidth: '100%',
      maxHeight: '16rem',
      borderRadius: 'var(--v-border-radius-root)',
      objectFit: 'contain',
    });
  }
}
