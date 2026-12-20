import { ref } from 'vue'

// True after a live request (tips, later sync) could not reach the network; false again once the device is online
export const offline = ref(false)
window.addEventListener('online', () => (offline.value = false))

// fetch for features that need the network: a failed connection shows the offline toast
export async function liveFetch(input: RequestInfo | URL, init?: RequestInit) {
  try {
    return await fetch(input, init)
  } catch (err) {
    offline.value = true
    throw err
  }
}
