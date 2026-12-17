---
title: Stop building the same website again
description: Foundry is an open-source website for founders to start from. Make it the front door for you, your brand, your product or your service.
hero: false
navigation: false
---

::section-hero
---
copy:
  copy: Copy
  copied: Copied
  selected: Selected
  copiedSaid: Copied. Paste it in your terminal.
  selectedSaid: The clipboard is blocked. The command is selected, so copy it by hand.
title:
  - Stop building the
  - same website again.
command: npm i @incubrain/foundry
lead: Foundry is an open-source website for founders to start from. Make it the front door for you, your brand, your product or your service. The parts every site needs are there, already set up for search engines and AI assistants to find, so you spend your time on what only you can do.
note: For Nuxt. MIT licence.
---
::

::section-try
---
form:
  name: Type a name
  line: Say what you do, in one line
  kind: Pick what it’s for
  colour: Pick a colour
  any: Any
  anyLabel: Any colour
  colours:
    - name: Tomato
      hex: '#E5482D'
    - name: Marigold
      hex: '#F6B73C'
    - name: Pine
      hex: '#0F5B46'
    - name: Cobalt
      hex: '#2B4BE0'
    - name: Plum
      hex: '#6E2A55'
kinds:
  - id: founder
    long: A founder
    short: Founder
    example:
      name: Rosa Amadi
      line: I make simple tools for small farms.
      colour: '#E5482D'
      tail: What I’m working on, what I write, and how to get in touch.
      pages:
        - Writing
        - Work
    sketch:
      links:
        - Writing
        - Work
        - About
      buttons:
        - Read my writing
        - Get in touch
      photo: Your photo
      list:
        - Why I started
        - What I’m working on now
        - Questions people ask me
  - id: brand
    long: A brand
    short: Brand
    example:
      name: Wexmoor
      line: Boots made to be mended.
      colour: '#2B4BE0'
      tail: The range, our story and where to buy.
      pages:
        - The range
        - Our story
    sketch:
      links:
        - The range
        - Our story
        - Where to buy
      hello: Say hello
      email: Your email
      join: Hear first
      tile: The range
  - id: product
    long: A product
    short: Product
    example:
      name: Tide Diary
      line: A waterproof notebook for sea swimmers.
      colour: '#F6B73C'
      tail: How it works, what it costs and how to order.
      pages:
        - How it works
        - Order
    sketch:
      banner: Orders are open
      links:
        - How it works
        - Questions
        - Order
      price: Your price
      buy: Order yours
      questions:
        - How does it work?
        - When will it arrive?
        - Can I send it back?
  - id: service
    long: A service
    short: Service
    example:
      name: Kerb and Spoke
      line: We fix your bike while you’re at work.
      colour: '#0F5B46'
      tail: Prices, where we work, and booking on WhatsApp.
      pages:
        - Prices
        - Book
    sketch:
      links:
        - Prices
        - Where we work
        - Questions
      text: Pick a day and send it to us on WhatsApp. We’ll write back to say yes.
      book: Book on WhatsApp
      pick: Pick a day
      time: Morning
      week:
        - M
        - T
        - W
        - T
        - F
        - S
        - S
      ask: Ask for this day
      facts:
        - label: Where
          value: Your area
        - label: Open
          value: Your hours
        - label: Call
          value: Your number
note:
  lead: 'This is a sketch. '
  main: The words are examples until you type your own.
  tail: ' On a Foundry site you design the page, and the other three are made from it.'
view:
  note: A sketch
  label: Show
  emptyHost: yoursite.com
  tabs:
    - id: page
      label: Page
    - id: search
      label: Search
    - id: link
      label: Link
    - id: ai
      label: AI
  found:
    search: What search engines get
    link: What a shared link shows
    ai: What AI assistants read first
  alt:
    sketch: 'A sketch of a home page for {name}. It says: {line}'
    link: 'The picture made for the link: {name}. {line}'
title: Try it with your own words
---
::

::section-attention
---
record:
  step: You see where they came from
  rows:
    - label: Came from
      value: Search
      others:
        - An AI assistant
        - Social
        - Another site
    - label: Opened
      value: Home, then Book
      phone: false
    - label: Pressed
      value: Ask on WhatsApp
site:
  land:
    step: They land on the site
    host: udmal.com
    desk:
      src: /images/home/udmal-desk.webp
      alt: 'Udmal’s home page: Come and stay with us'
      width: 1080
      height: 675
    phone:
      src: /images/home/udmal-phone.webp
      alt: Udmal’s home page on a phone
      width: 420
      height: 909
  book:
    step: They ask for a weekend
    image:
      src: /images/home/udmal-book-ask.webp
      alt: The total, three thousand rupees, and a button that says Ask for this weekend
      width: 720
      height: 738
    text: WhatsApp opens with the request written out. Udmal built this page on top of Foundry.
ways:
  search:
    step: They search
    host: udmal.com
    title: 'Udmal village, Nashik: homestays and stargazing, book ahead'
    text: Visit Udmal in Surgana, Nashik. Limited availability, please book in advance.
    claim: 'udmal.com was #1 on Google within a week of going live.'
  link:
    step: Someone shares a link
    href: https://udmal.com
    image:
      src: /images/home/og-udmal.webp
      alt: Villagers in Udmal standing arm in arm in a circle at sunset
      width: 1000
      height: 525
    title: 'Udmal village, Nashik: homestays and stargazing'
    host: udmal.com
  ask:
    step: They ask an AI assistant
    question: Where can we stay near Nashik to see the stars?
    answer: Udmal, a dark-sky village in the Surgana hills, has homestays and guided stargazing.
    cite: udmal.com
lead: Here is one visitor finding Udmal, a village homestay in Maharashtra whose site runs on Foundry.
title: Getting attention is the job.
---
::

::section-ai
---
chat:
  question: Where can we stay near Nashik to see the stars?
  answer: Udmal is a dark-sky village in the Surgana hills of Nashik district, Maharashtra. It has family homestays, tents, home food and guided stargazing. Places are limited, so book ahead.
  source: udmal.com
  offer:
    image:
      src: /images/home/og-udmal.webp
      alt: ''
      width: 1000
      height: 525
    kind: Homestay with a family
    place: Udmal, Surgana, Nashik
    price: ₹800
    per: a person a night
    action: Ask on WhatsApp
  caption: An example. Each assistant words its own answer.
facts:
  - title: Each page says what it is
    text: ', prices and booking included.'
    code: LodgingBusiness · Offer · ReserveAction
  - title: A file tells them where to start
    text: ', and the whole site as plain text.'
    code: llms.txt · llms-full.txt
  - title: They can use the site’s tools
    text: ': list the pages, read a page, see what changed.'
    code: udmal.com/mcp
  - title: Assistants that answer people are always let in.
    text: ' Training stays your choice.'
    code: OAI-SearchBot · Claude-SearchBot · PerplexityBot
lead: If an assistant can’t read your site, it won’t use you in its answers. Foundry makes every page easy for them to read, so you can be found and quoted there.
title: When people ask an AI instead.
---
::

::section-act
---
parts:
  - id: book
    kind: A booking link
    say: Ask for a weekend and we’ll write back.
    press: Ask on WhatsApp
    record:
      name: booking_click
      visitor: human
      lines:
        - '  data: { channel: ''whatsapp'','
        - '          source: ''search'' } }'
  - id: buy
    kind: A price card
    say: Early copy
    price: Your price
    press: Pre-order
    note: Goes to your own payment page.
    record:
      name: ui.click
      visitor: human
      lines:
        - '  data: { label: ''Pre-order'','
        - '          section: ''pricing'' } }'
  - id: form
    kind: A form with a spam trap
    say: Hear first when it’s ready.
    field: your@email.com
    press: Send
    record:
      name: form_submitted
      visitor: human
      lines:
        - '  page: ''/'' }'
  - id: share
    kind: A share button
    say: Know someone who’d like this?
    press: Share on LinkedIn
    outline: true
    record:
      name: ui.outbound
      visitor: human
      lines:
        - '  data: { host: ''www.linkedin.com'' } }'
lead: Foundry comes with these parts and records every press. Press one to see its row. Foundry takes no payments itself.
note: Every row says whether a human, an agent or a bot did it.
said: Recorded as {name}.
title: When they arrive, they can act.
---
::

::section-agent
---
notes:
  - Incubrain runs its own sites this way, with Polaris, its own system.
  - 'Foundry is made to be built with an AI coding agent too: one settings file, your words in Markdown, and posts an agent can write through the site’s tools.'
stream:
  label: The record
  entries:
    - name: page_request
      who: agent
      where: / by an AI search crawler
    - name: page_request
      who: human
      where: /stay, from search
    - name: booking_click
      who: human
      where: whatsapp
      tone: g
    - name: form_submitted
      who: human
      where: /
      tone: g
    - name: http.not_found
      who: human
      where: /old-prices
      tone: w
    - name: window_error
      who: human
      where: /stay, in the browser
      tone: e
  address: /api/_signals/export
  key: your token
yours:
  label: Your agent
  notes:
    - title: Your day
      text: Visits from search and from an AI search crawler.
    - title: Your goals
      text: One booking asked for. One form sent.
    - title: To fix
      text: A missing page and a browser error. It looks into both and brings you a fix to check.
      fix: true
  caption: 'An example. Foundry ends at the export address: the agent is yours to connect, so the site can be looked after with very little of your time.'
lead: Visits, clicks, goals, forms, warnings and errors land in one record. One export address, opened by your token, lets your agent read it. No cookies, and no analytics company.
title: Your own AI agent can look after it.
---
::

::section-sites
---
carousel:
  label: Four sites built on Foundry
  track: Sites, use the arrow keys to move
  slide: '{n} of {total}'
  current: '{name}, {n} of {total}'
  prev: Previous site
  next: Next site
sites:
  - name: Udmal
    about: A village homestay
    host: udmal.com
    href: https://udmal.com
    desk:
      src: /images/home/udmal-desk.webp
      alt: Udmal’s home page
      width: 1080
      height: 675
    phone:
      src: /images/home/udmal-phone.webp
      alt: The same page on a phone
      width: 420
      height: 909
  - name: Drew MacGibbon
    about: A founder’s own site
    host: drewmacgibbon.com, not launched yet
    desk:
      src: /images/home/drew-desk.webp
      alt: Drew MacGibbon’s home page
      width: 1080
      height: 675
    phone:
      src: /images/home/drew-phone.webp
      alt: The same page on a phone
      width: 420
      height: 909
  - name: AstronEra
    about: Protects dark skies
    host: astronera.org
    href: https://astronera.org
    desk:
      src: /images/home/astronera-desk.webp
      alt: AstronEra’s home page
      width: 1080
      height: 675
    phone:
      src: /images/home/astronera-phone.webp
      alt: The same page on a phone
      width: 420
      height: 909
  - name: Incubrain
    about: Builds AI for Marathi, and makes Foundry
    host: incubrain.org
    href: https://incubrain.org
    desk:
      src: /images/home/incubrain-desk.webp
      alt: Incubrain’s home page
      width: 1080
      height: 675
    phone:
      src: /images/home/incubrain-phone.webp
      alt: The same page on a phone
      width: 420
      height: 909
lead: These four sites use them, each with its own look. An agency or a shop works the same way.
list: Layouts, a header, a footer and a menu. Search. A blog with a feed. Light and dark. Questions and answers. An error page. Images sized for every screen.
title: The parts every website needs are already here.
---
::

::section-yours
---
labels:
  theirs: Foundry’s
  yours: Yours
rows:
  - id: head
    label: Header
    file: app/header/AppHeader.vue
    own: true
  - id: faq
    label: Questions
    file: content/FaqAccordion.vue
    own: false
  - id: foot
    label: Footer
    file: app/footer/AppFooter.vue
    own: true
sketch:
  note: A sketch
  alt: A sketch of {name}’s page with a header, questions, a form and a footer.
  links:
    - Home
    - About
    - Blog
  footLinks:
    - Home
    - About
    - Blog
    - Feed
  action: Get in touch
  questions: Questions
  asks:
    - What do you do?
    - How do I get in touch?
    - Where are you?
lead: Colours, type, words and pages are yours from the start. To replace a part, make your own and give it the same name. The site uses yours.
title: What people see is yours to change.
---
::

::section-lean
---
adds:
  - id: cms
    title: A CMS for your posts
    text: Payload is built in. Any other plugs in through one small folder.
  - id: book
    title: Booking on WhatsApp
    text: The link opens with the message filled in.
    'on': true
  - id: data
    title: Your own data tool
    text: It collects the visit record with a token.
  - id: index
    title: News for search engines
    text: They’re told when a page changes.
config:
  files:
    - name: nuxt.config.ts
      lines:
        - text: export default defineNuxtConfig({
        - text: '  extends: [''@incubrain/foundry''],'
        - text: '  foundry: { blog: { enabled: true } },'
          when: cms
        - text: '})'
    - name: content/config/site.yml
      lines:
        - text: 'business:'
        - text: '  name: {name}'
        - text: '  whatsapp: your number'
          when: book
  env:
    name: .env
    lines:
      - text: NUXT_PAYLOAD_URL=your CMS address
        when: cms
      - text: NUXT_PAYLOAD_TENANT=your site’s name
        when: cms
      - text: NUXT_PAYLOAD_API_KEY=your key
        when: cms
      - text: NUXT_REVALIDATE_SECRET=your secret
        when: cms
      - text: NUXT_SIGNAL_EXPORT_TOKEN=your token
        when: data
      - text: NUXT_INDEX_NOW_KEY=your key
        when: index
  whole: That’s the whole setup.
lead: There’s nothing to sign up for, and it runs anywhere that runs Node. Switch something on to see what it adds.
title: Start lean, and add to it.
---
::

::section-websites{lead="If people need to log in to use what you’re making, that’s an app, and Foundry isn’t made for those." title="It’s for websites."}
::

::section-start
---
command:
  install: npm i @incubrain/foundry
  extend: 'extends: [''@incubrain/foundry''],'
copy:
  copy: Copy
  copied: Copied
  selected: Selected
  copiedSaid: Copied. Paste it in your terminal.
  selectedSaid: The clipboard is blocked. The command is selected, so copy it by hand.
steps:
  run: In a Nuxt project, run
  then: then add one line to
  file: nuxt.config.ts
lead: If you can get people to care about what you’re making, you can do it again with the next thing. Start with the website.
title: This is where founders prove themselves.
---
::
