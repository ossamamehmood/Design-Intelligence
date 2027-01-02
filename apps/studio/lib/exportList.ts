/** Every export in the Studio's Export panel, by id. The landing page counts these; a test keeps the list in step. */
export const EXPORTS = ['di', 'figma', 'figma-json', 'photoshop', 'illustrator', 'copy-photoshop', 'copy-illustrator', 'pptx', 'png', 'jpeg', 'pdf', 'print', 'svg', 'adset', 'og', 'video', 'reel', 'promo', 'hyperframes', 'lottie', 'logokit', 'html', 'html-offline', 'copy-html', 'react', 'tokens-css', 'tokens-json', 'tokens-tailwind', 'tokens-md'] as const;
/** The ones that move. */
export const MOTION_EXPORTS: ReadonlyArray<(typeof EXPORTS)[number]> = ['video', 'reel', 'promo', 'hyperframes', 'lottie', 'logokit'];
