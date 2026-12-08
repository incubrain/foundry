<!-- app/components/content/BookingLink.vue -->
<!--
  Deterministic booking link (product-validator-2z0.1): a prefilled wa.me,
  tel: or booking-page link built from config/site.yml business facts — an
  action any person or agent can follow. The identity plugin emits
  booking_click for it (runtime/utils/booking.ts); renders nothing when the
  facts cannot support the channel.
-->
<script setup lang="ts">
import type { Ref } from 'vue'
import { bookingHref } from '../../../shared/business-facts'
import type { BookingChannel, BusinessFacts } from '../../../shared/business-facts'

const props = withDefaults(defineProps<{
  channel?: BookingChannel
  label?: string
  message?: string
}>(), { channel: 'whatsapp', label: undefined, message: undefined })

const site = inject<Ref<{ business?: BusinessFacts } | null>>('site_config', ref(null))
const business = computed(() => site.value?.business)
const href = computed(() => bookingHref(business.value, props.channel, props.message))

const VERB: Record<BookingChannel, string> = { whatsapp: 'Book on WhatsApp', tel: 'Call to book', url: 'Book online' }
const text = computed(() => props.label ?? VERB[props.channel])
const ariaLabel = computed(() => business.value?.name ? `${text.value} with ${business.value.name}` : text.value)
const icon = computed(() => ({ whatsapp: 'i-lucide-message-circle', tel: 'i-lucide-phone', url: 'i-lucide-calendar-check' })[props.channel])
</script>

<template>
  <UButton
    v-if="href"
    :to="href"
    :external="true"
    :target="channel === 'tel' ? undefined : '_blank'"
    rel="noopener"
    :icon="icon"
    :label="text"
    :aria-label="ariaLabel"
    :data-booking="channel"
    data-testid="booking-link"
  />
</template>
