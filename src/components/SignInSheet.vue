<template>
  <BaseSheet :title="$t(step === 'email' ? 'signIn.title' : 'signIn.codeTitle')" @close="forgetSignIn(); emit('close')">
    <form v-if="step === 'email'" @submit.prevent="send">
      <p>{{ $t('signIn.intro') }}</p>
      <input v-model.trim="email" type="email" autocomplete="email" inputmode="email" required autofocus
        :placeholder="$t('signIn.emailPlaceholder')" :aria-label="$t('signIn.emailPlaceholder')" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy || !validEmail">{{ $t(busy ? 'signIn.sending' : 'signIn.send') }}</button>
    </form>

    <form v-else @submit.prevent="verify">
      <p>{{ $t('signIn.codeIntro', { email }) }}</p>
      <input v-model="code" class="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" autofocus
        aria-label="Code" placeholder="••••••" @input="code = code.replace(/\D/g, '')" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy || code.length !== 6">{{ $t('signIn.verify') }}</button>
      <div class="links">
        <button type="button" @click="step = 'email'; error = ''">{{ $t('signIn.otherEmail') }}</button>
        <button type="button" :disabled="busy || wait > 0" @click="send">
          {{ wait > 0 ? $t('signIn.resendIn', { s: wait }) : $t('signIn.resend') }}
        </button>
      </div>
    </form>
  </BaseSheet>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseSheet from './BaseSheet.vue'
import { sendCode, verifyCode, checkLink, newLinkRequest, pendingSignIn, forgetSignIn, user } from '../composables/useSync'
import { randomName } from '../names'

const emit = defineEmits<{ close: []; done: [] }>()
const { t } = useI18n()

// A sign-in that was waiting when the app reloaded picks up where it was
const pending = pendingSignIn()
const step = ref<'email' | 'code'>(pending ? 'code' : 'email')
const email = ref(pending?.email ?? '')
const code = ref('')
const busy = ref(false)
const error = ref('')
const wait = ref(0)
const validEmail = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value))
const starter = randomName()
const link = pending ?? newLinkRequest()

let timer = 0

// While the code step shows, ask every 2 s (and at once on returning to this tab) whether the e-mail's button was clicked
let polling = 0
async function poll() {
  if (step.value !== 'code' || busy.value) return
  try {
    if (await checkLink(link)) emit('done')
  } catch (err) {
    error.value = explain(err)
  }
}
const onVisible = () => !document.hidden && poll()
watch(step, s => {
  clearInterval(polling)
  if (s === 'code') polling = setInterval(poll, 2000)
}, { immediate: true })
document.addEventListener('visibilitychange', onVisible)
onUnmounted(() => {
  clearInterval(timer)
  clearInterval(polling)
  document.removeEventListener('visibilitychange', onVisible)
})

function explain(err: any) {
  if (!navigator.onLine || err?.name === 'TypeError' || err?.name === 'AuthRetryableFetchError') return t('signIn.errOffline')
  if (err?.code === 'over_email_send_rate_limit' || err?.status === 429) return t('signIn.errTooMany')
  if (err?.code === 'otp_expired' || err?.code === 'invalid_credentials') return t('signIn.errCode')
  if (err?.code === 'email_address_invalid' || err?.code === 'validation_failed') return t('signIn.errEmail')
  return t('signIn.errOther')
}

async function send() {
  busy.value = true
  error.value = ''
  try {
    await sendCode(email.value, starter, link)
    step.value = 'code'
    code.value = ''
    wait.value = 60
    clearInterval(timer)
    timer = setInterval(() => wait.value > 0 && wait.value--, 1000)
  } catch (err) {
    error.value = explain(err)
  } finally {
    busy.value = false
  }
}

async function verify() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await verifyCode(email.value, code.value)
    emit('done')
  } catch (err) {
    error.value = explain(err)
  } finally {
    busy.value = false
  }
}

// Signed in elsewhere: another copy of the app (say a browser tab the e-mail's button opened) used the token, and the session reached this one
watch(user, u => u && emit('done'))

// The sixth digit (or a pasted / autofilled code) signs in straight away
watch(code, c => c.length === 6 && verify())
</script>

<style scoped>
form { display: flex; flex-direction: column; gap: 12px; padding-top: 4px; }
p { margin: 0; line-height: 1.45; }

input {
  height: 48px;
  padding: 0 14px;
  border: 2px solid var(--color-gray-lighter);
  border-radius: var(--radius-md);
  font: inherit;
  font-size: 16px;
  background: var(--color-surface);
}

:root[data-theme="dark"] input { color: var(--color-dark); } /* light keeps the black of the browser */
:root[data-theme="dark"] input::placeholder { color: var(--color-gray-light); }
input:focus { outline: none; border-color: var(--color-info); }
.code { text-align: center; font-size: 26px; font-weight: 700; letter-spacing: 8px; }
.error { color: var(--color-danger-darker); font-size: var(--font-size-sm); }

.primary {
  height: 48px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--color-info);
  color: var(--color-white);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.primary:disabled { opacity: 0.5; cursor: default; }

.links { display: flex; justify-content: space-between; }
.links button { border: none; background: none; font: inherit; font-size: var(--font-size-sm); color: var(--color-link); cursor: pointer; padding: 6px 0; }
.links button:disabled { color: var(--color-gray-light); cursor: default; }
</style>
