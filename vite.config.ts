import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Readability is a product-wide requirement, not a per-card exception.
// Keep explicit hidden-text rules (0) intact and preserve all larger sizes.
const minimumReadableFont = {
  postcssPlugin: 'intune-minimum-readable-font',
  Declaration(declaration: { prop: string; value: string }) {
    const property = declaration.prop.toLowerCase();
    if (property === 'font-size') {
      const value = declaration.value.trim();
      const px = value.match(/^([\d.]+)px$/i);
      if (px) {
        const size = Number(px[1]);
        if (size > 0 && size < 14) declaration.value = '14px';
        return;
      }
      if (/^(?:small|x-small|xx-small|xxx-small)$/i.test(value)) {
        declaration.value = '14px';
        return;
      }
      if (/^smaller$/i.test(value)) {
        declaration.value = 'max(14px, .8333em)';
        return;
      }
      if (/^(?:[\d.]+(?:rem|em|%|pt|vw|vh|vmin|vmax)|(?:var|calc|clamp|min)\(.+\))$/i.test(value) && !/^0(?:\.0+)?(?:rem|em|%|pt|vw|vh|vmin|vmax)$/i.test(value)) {
        declaration.value = `max(14px, ${value})`;
      }
    } else if (property === 'font') {
      // The first explicit pixel size is the size, not the optional line height.
      const updated = declaration.value.replace(/(^|\s)([\d.]+)px(?=\s|\/|$)/i, (match, prefix, number) => {
        const size = Number(number);
        return size > 0 && size < 14 ? prefix + '14px' : match;
      });
      if (updated !== declaration.value) declaration.value = updated;
    }
  },
};

export default defineConfig({
  plugins: [react(), {
    name: 'intune-privacy-content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'",
        },
        injectTo: 'head-prepend',
      }],
    },
  }],
  base: '/',
  css: { postcss: { plugins: [minimumReadableFont] } },
});
