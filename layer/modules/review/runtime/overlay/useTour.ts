// What the card shows: the walk, the operator's own comments, or nothing; when it opens by itself; and how a review ends.
import { computed, reactive, ref, watch } from 'vue'
import { SINCE } from '../token'
import { isHeld, statusOf } from './sitting'
import { fromLogs, type ReviewCtx } from './types'
import { useFinish } from './useFinish'
import { useFresh } from './useFresh'
import { useMine } from './useMine'
import { usePlace } from './usePlace'
import { useWalk } from './useWalk'
import type { Review } from './useReview'

export function useTour({ api, threads, route, state, picker, added, refresh }: Review, ctx: ReviewCtx) {
  const open = ref<'walk' | 'mine' | null>(null)
  const ended = ref<{ sent: boolean } | null>(null)
  const walk = useWalk(api, ctx, threads, refresh)
  const mine = useMine(threads)
  const place = usePlace(computed(() => (open.value === 'walk' ? walk.stop.value : open.value === 'mine' ? mine.stop.value : null)), ctx, route, useFresh(threads))

  /** By itself only over nothing: never over a comment being written, or a card they are reading. */
  const start = () => {
    if (!open.value && !picker.active.value) open.value = 'walk'
  }
  let ready = false
  void Promise.all([refresh(), walk.load()]).then(() => {
    ready = true
    walk.grow()
    if (walk.stops.value.length || ctx.since) start()
  })
  watch(threads, () => {
    if (!ready) return
    const before = walk.left.value.length
    walk.grow()
    if (walk.left.value.length > before) start()
  })

  let fromWalk = false
  const leave = () => {
    open.value = open.value === 'mine' && fromWalk ? 'walk' : null
    fromWalk = false
  }
  const show = (id: string) => {
    const inWalk = walk.stops.value.some(s => s.id === id)
    fromWalk = !inWalk && (fromWalk || open.value === 'walk')
    picker.active.value = false // commenting hides the card
    if (inWalk) walk.show(id)
    else mine.open(id)
    open.value = inWalk ? 'walk' : 'mine'
  }
  watch(() => mine.list.value.length, n => !n && open.value === 'mine' && leave())

  const finish = useFinish(api, {
    unsent: async () => {
      await refresh()
      return (state.value?.unsent ?? mine.list.value.length) > 0
    },
    changed: refresh,
    found: () => show(mine.list.value.find(s => fromLogs(s.thread!.root))?.id ?? ''),
    done: (sent) => {
      walk.reset()
      sessionStorage.removeItem(SINCE)
      ended.value = { sent }
    },
  })

  const answers = computed(() => walk.stops.value.map(s => walk.said.value[s.id]).filter(a => !!a))
  const again = computed(() => answers.value.filter(a => !a.right).length)
  return reactive({
    open, ended, walk, mine, place, finish, leave, show, start,
    counts: computed(() => ({ right: answers.value.length - again.value, again: again.value, added: Math.max(0, (state.value?.unsent ?? 0) - again.value) })),
    status: computed(() => statusOf(state.value)),
    /** Theirs until an agent has it; Polaris refuses a change after that anyway. */
    editable: computed(() => !!mine.stop.value && (!isHeld(state.value) || added.has(mine.stop.value.id))),
  })
}
export type Tour = ReturnType<typeof useTour>
