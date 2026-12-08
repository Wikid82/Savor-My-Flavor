// @ts-check
import daisyui from 'daisyui';

// Loaded from src/styles/global.css via `@config`. Tailwind v4 reads this
// file only through that directive, so keep it referenced there.
/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      colors: {
        'brand-orange': '#e27844',
        'brand-red': '#65181e',
        // TODO(jeremy): replace with real value picked from the logo in GIMP
        'brand-grey-dark': '#4a4a4a',
        // TODO(jeremy): replace with real value picked from the logo in GIMP
        'brand-grey-light': '#e5e5e5',
      },
    },
  },
  plugins: [daisyui],
};
