// Framed in Polaris (window.parent !== window): forward console, uncaught errors and Ctrl+` to the parent.
// Independent of the token gate; runs before other plugins so early logs are caught. Not framed → no-op.
import { installForwarder } from './console/forward'

export default defineNuxtPlugin({
  name: 'review:console',
  enforce: 'pre',
  setup() {
    installForwarder(window)
  },
})
