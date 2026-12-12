import { BlockType } from '@prisma/client';

/** Historical immutable-version validation ceiling; public legacy presentation uses pilot-theme Noto policy. */
export const LEGACY_CATALOGUE = {
  rendererKey: 'invitation-v1',
  fonts: ['Noto Serif Armenian', 'Cormorant Garamond', 'Inter', 'Mardoto'],
  blocks: [BlockType.HERO, BlockType.STORY, BlockType.COUNTDOWN, BlockType.VENUE, BlockType.MAP,
    BlockType.TIMELINE, BlockType.DRESS_CODE, BlockType.NOTES, BlockType.GALLERY, BlockType.RSVP, BlockType.CONTACT],
  variants: ['full-bleed', 'split', 'stacked'],
  themeKeys: ['headingFont', 'bodyFont', 'palette', 'colors'],
};
