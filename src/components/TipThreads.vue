<template>
  <div class="tip-threads">
    <article v-for="{ first, replies } in threads" :key="first.id" class="thread">
      <TipItem :tip="first" />
      <template v-if="replies.length">
        <button class="toggle" @click="toggle(first.id)">
          {{ open.has(first.id) ? '▾ ' + $t('tips.hideReplies') : '▸ ' + $t('tips.replies', replies.length) }}
        </button>
        <div v-if="open.has(first.id)" class="replies">
          <TipItem v-for="r in replies" :key="r.id" :tip="r" />
        </div>
      </template>
    </article>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed, defineComponent, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { toThreads, type ForumTip } from '../composables/useForumTips'
import { FORUM_URL } from '../edition'

const props = defineProps<{ tips: ForumTip[] }>()
const { t, locale } = useI18n()

const threads = computed(() => toThreads(props.tips))

// Threads start folded: the first comment shows how many replies it has, a tap unfolds them
const open = reactive(new Set<number>())
const toggle = (id: number) => (open.has(id) ? open.delete(id) : open.add(id))

const when = (date: string) =>
  new Date(date).toLocaleString(locale.value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// "Reageer" opens the comment on roderik.net, where its own reply button works (their site ignores ?replytocom=)
const TipItem = defineComponent({
  props: { tip: { type: Object as () => ForumTip, required: true } },
  setup: p => () => h('div', { class: 'tip' }, [
    h('div', { class: 'meta' }, `${p.tip.author || t('tips.anonymous')} · ${when(p.tip.date)}`),
    h('p', [
      p.tip.text + ' ',
      h('a', { class: 'reply-link', href: `${FORUM_URL}#comment-${p.tip.id}`, target: '_blank', rel: 'noopener' }, t('tips.reply')),
    ]),
  ]),
})
</script>

<style scoped>
.thread { padding: 10px 0; border-bottom: 1px solid var(--color-gray-lightest); }
.tip-threads :deep(.meta) { font-size: 12px; color: var(--color-gray); margin-bottom: 2px; }
.tip-threads :deep(p) { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
.tip-threads :deep(.reply-link) { font-size: 13px; color: var(--color-info-dark); text-decoration: none; white-space: nowrap; }
.replies { margin-left: 16px; }
.replies :deep(.tip) { padding: 8px 0 0; }
.toggle { margin-top: 4px; padding: 2px 0; border: none; background: none; color: var(--color-gray); font-size: 13px; font-weight: 600; cursor: pointer; }
</style>
