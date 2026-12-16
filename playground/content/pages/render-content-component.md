---
title: Render Content Component
description: Content page whose body uses an MDC component that ships as its own JS chunk.
---

# Content Component Heading

content-component: the stats below come from `StatGroup`, which Nuxt Content loads as a separate chunk.

::stat-group
---
stats:
  - value: "42"
    label: Content component stat
---
::
