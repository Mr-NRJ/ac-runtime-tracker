import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates PWA PNG icons from public/icon.svg: `npm run generate-icons`.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#006194' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#006194' } },
  },
  images: ['public/icon.svg'],
});
