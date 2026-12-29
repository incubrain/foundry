// The walk: every fix to check, then every change since the last review. Its place and answers are kept in sessionStorage, so
// leaving, a reload or a full page load goes on from the same stop.
import { computed, ref, type Ref } from 'vue'
import { useSessionStorage } from '@vueuse/core'
import { buildAnchor } from './anchor'
import { aboutChange, changeStop, commentStop, isFixed, type Stop } from './stops'
import type { ReviewApi } from './api'
import type { Change, ReviewCtx, Thread } from './types'

/** `fix`: the fix it was said of, so a new one is asked about again. `row`: the comment an Iterate on a change left. */
interface Answer { right: boolean, note?: string, fix?: string, row?: string }
interface Saved { since: string | null, ids: string[], at: string, said: Record<string, Answer> }
const LAST = 'last'
const blank = (since: string | null): Saved => ({ since, ids: [], at: '', said: {} })

export function useWalk(api: ReviewApi, ctx: ReviewCtx, threads: Ref<Thread[]>, changed: () => Promise<unknown>) {
  const since = ctx.since ?? null
  const saved = useSessionStorage<Saved>('polaris_review_walk', blank(since))
  if (saved.value.since !== since) saved.value = blank(since)
  const changes = ref<Change[]>([])
  const unread = ref(false)
  const busy = ref(false)
  const failed = ref(false)

  const known = computed(() => new Map([...threads.value.map(commentStop), ...changes.value.map(changeStop)].map(s => [s.id, s])))
  const stops = computed(() => saved.value.ids.map(id => known.value.get(id)).filter((s): s is Stop => !!s))
  const said = computed(() => saved.value.said)
  const left = computed(() => stops.value.filter(s => !said.value[s.id]))
  const index = computed(() => {
    const i = stops.value.findIndex(s => s.id === saved.value.at)
    return i >= 0 ? i : left.value.length ? stops.value.indexOf(left.value[0]!) : stops.value.length
  })
  /** Null on the last screen. */
  const stop = computed(() => stops.value[index.value] ?? null)
  const answer = computed(() => (stop.value ? said.value[stop.value.id] ?? null : null))

  /** New fixes and changes join at the end, so `2 of 4` stays the second; a comment fixed once more is asked about once more. */
  function grow() {
    const walk = saved.value
    for (const t of threads.value) if (isFixed(t) && walk.said[t.root.id] && walk.said[t.root.id]!.fix !== t.root.done_in) Reflect.deleteProperty(walk.said, t.root.id)
    const live = [...threads.value.filter(isFixed).map(t => t.root.id), ...changes.value.map(c => c.id)]
    const ids = walk.ids.filter(id => known.value.has(id) && (walk.said[id] || live.includes(id)))
    walk.ids = [...ids, ...live.filter(id => !ids.includes(id))]
  }
  async function load() {
    const got = since ? await api.changes(since) : []
    unread.value = !got
    changes.value = got ?? []
  }

  const go = (to: number) => void (saved.value.at = stops.value[to]?.id ?? left.value[0]?.id ?? LAST)
  const back = () => index.value > 0 && go(index.value - 1)
  const show = (id: string) => void (saved.value.at = id)

  async function say(s: Stop, a: Answer, done: Promise<unknown>) {
    busy.value = true
    failed.value = !(await done)
    busy.value = false
    if (failed.value) return
    saved.value.said[s.id] = { ...a, fix: s.thread?.root.done_in }
    go(stops.value.findIndex(x => x.id === s.id) + 1)
    void changed()
  }

  async function right() {
    const [s, was] = [stop.value, answer.value]
    if (!s || busy.value) return
    if (was?.right) return go(index.value + 1)
    await say(s, { right: true }, s.thread ? api.verify(s.id, 'ok') : was?.row ? api.remove(was.row) : Promise.resolve(true))
  }

  /** On a comment it is sent back with the note; on a change it is a new comment at the change's place. */
  async function iterate(note: string, voice: boolean, el: Element | null) {
    const [s, was] = [stop.value, answer.value]
    if (!s || busy.value || !note.trim()) return
    if (s.thread) return say(s, { right: false, note }, api.verify(s.id, 'reopen', note))
    const text = aboutChange(note, s.change)
    if (was?.row) return say(s, { right: false, note, row: was.row }, api.edit(was.row, text))
    const answered: Answer = { right: false, note }
    await say(s, answered, api.add({ route: location.pathname, text, voice, anchor: el ? buildAnchor(el, undefined, ctx.root) : null }).then(row => (answered.row = row?.id)))
  }

  const reset = () => void (saved.value = blank(since))
  const isMine = (id: string) => saved.value.ids.includes(id) || Object.values(said.value).some(a => a.row === id)
  return { stops, stop, index, left, said, answer, unread, busy, failed, load, grow, back, show, right, iterate, reset, isMine }
}
