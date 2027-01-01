import type { Ref } from 'vue'
import type { BlogPost } from '../../../blog/runtime/types'
import { blocksOf, collapse, matchBlock } from '../bridge/blocks'
import { applyDraft, type Draft } from '../bridge/draft'
import { BRIDGE, parentMessage } from '../bridge/messages'
import { blockElements, clearMark, headingInView, mark, pressed, selected } from '../bridge/page'
import type { ContentSourceRuntimeConfig } from '../types'

/**
 * Lets the app that frames a post preview (`foundry.content.previewParents`) show a
 * passage, draft a revision and hear what is pressed. Does nothing until a listed parent
 * says `hello`. Answers with the post to draw: the draft's copy, or the post itself.
 */
export function usePreviewBridge(post: Ref<BlogPost>) {
  const config = useRuntimeConfig().public.foundryContent as ContentSourceRuntimeConfig | undefined
  const parents = config?.previewParents ?? []
  const draft = shallowRef<Draft>()
  const drafted = computed(() => (draft.value ? applyDraft(post.value, draft.value) : undefined))
  const shown = computed(() => drafted.value?.post ?? post.value)

  let origin = ''
  let heading: string | null | undefined
  let showing: { after: string, quote: string | null } | undefined
  const send = (type: string, data: object) => window.parent.postMessage({ ...BRIDGE, type, ...data }, origin)

  function show(scroll: boolean) {
    const blocks = blocksOf(shown.value.body)
    const block = showing && matchBlock(blocks, showing.after)
    const el = block && blockElements()[blocks.indexOf(block)]
    if (el) mark(el, showing!.quote, scroll)
    else clearMark()
  }

  function picked(pick: { index: number, quote: string } | null) {
    const after = pick && blocksOf(shown.value.body)[pick.index]?.text
    if (pick && after) send('picked', { after, quote: pick.quote })
  }

  function onScroll() {
    const now = headingInView()
    if (now !== heading) send('at', { heading: heading = now })
  }

  function onClick(event: MouseEvent) {
    // A link would take the frame off the post.
    if ((event.target as Element).closest?.('a')) {
      event.preventDefault()
      event.stopPropagation()
    }
    if (event.type === 'click' && window.getSelection()?.isCollapsed !== false) picked(pressed(event))
  }
  const onMouseup = () => picked(selected())

  function listen(on: boolean) {
    const toggle = on ? 'addEventListener' : 'removeEventListener'
    document[toggle]('click', onClick as EventListener, true)
    document[toggle]('auxclick', onClick as EventListener, true)
    document[toggle]('mouseup', onMouseup)
    window[toggle]('scroll', onScroll, { passive: true } as AddEventListenerOptions)
    document.documentElement.classList.toggle('foundry-bridged', on)
  }

  function hello(from: string) {
    if (!origin) listen(true)
    origin = from
    const { path, title, description, publishAt, revisedAt, body } = post.value
    const blocks = blocksOf(body).map(({ kind, text }) => ({ kind, text }))
    send('ready', { slug: path.split('/').pop(), title, description: description ?? null, publishAt, revisedAt: revisedAt ?? null, blocks })
    send('at', { heading: heading = headingInView() })
  }

  async function onMessage(event: MessageEvent) {
    const message = parentMessage(event, parents, window.parent)
    if (!message) return
    if (message.type === 'hello') return hello(event.origin)
    if (!origin) hello(event.origin)
    if (message.type === 'show') {
      showing = message.after ? { after: collapse(message.after), quote: message.quote ?? null } : undefined
      await nextTick()
      return show(true)
    }
    draft.value = message
    await nextTick()
    show(false)
    send('drawn', { missing: drafted.value?.missing ?? [] })
  }

  onMounted(() => {
    if (window.parent === window || !parents.length) return
    window.addEventListener('message', onMessage)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('message', onMessage)
    if (!origin) return
    listen(false)
    clearMark()
  })

  return shown
}
