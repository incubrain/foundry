// Framed in Polaris (window.parent !== window): forward console, uncaught errors and Ctrl+` to the parent.
// Independent of the token gate; runs before other plugins so early logs are caught. Not framed → no-op.
// A review token (framed or in a tab) also captures warn/error for the log watcher (console/tap.ts).
import { installForwarder } from './console/forward'
import { reviewToken } from './token'

export default defineNuxtPlugin({
  name: 'review:console',
  enforce: 'pre',
  setup() {
    installForwarder(window, !!reviewToken())
  },
})
