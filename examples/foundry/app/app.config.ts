export default defineAppConfig({
  title: 'Foundry',
  description:
    'Foundry is an open-source website for founders to start from. Make it the front door for you, your brand, your product or your service.',

  url: 'https://foundry.incubrain.org',

  logo: {
    light: '/favicon-96x96.png',
    dark: '/favicon-96x96.png',
    alt: 'Foundry logo',
  },

  content: {
    routeMap: {},
    searchable: ['pages'],
    pagesBackLabel: 'Back',
    defaultAuthor: 'drew-macgibbon',
    routing: {},
  },
})
