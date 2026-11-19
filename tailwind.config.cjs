// Semantic colours point at per-theme CSS variables (see index.css), so a component
// written with bg-card / text-fg / border-line is correct in both dark and light.
const c = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

module.exports = {
  content: ['./studio.html', './src/**/*.{js,jsx,ts,tsx}'],
  blocklist: ['[-:–—]'],
  theme: {
    extend: {
      colors: {
        surface: c('bg'),
        panel: c('panel'),
        card: c('card'),
        inset: c('inset'),
        raised: c('raised'),
        'raised-2': c('raised-2'),
        line: c('line'),
        'line-strong': c('line-strong'),
        fg: c('fg'),
        'fg-muted': c('fg-muted'),
        'fg-subtle': c('fg-subtle'),
        accent: c('accent'),
        'accent-strong': c('accent-strong'),
        action: c('action'),
        success: c('success'),
        warn: c('warn'),
        danger: c('danger'),
        // Solid fills that carry white text: the same saturated colour in both themes (all >= 5:1 with white).
        'accent-fill': 'rgb(79 70 229 / <alpha-value>)',
        'success-fill': 'rgb(4 120 87 / <alpha-value>)',
        'danger-fill': 'rgb(180 35 24 / <alpha-value>)',
        'warn-fill': 'rgb(180 83 9 / <alpha-value>)',
      },
    },
  },
  plugins: [],
};
