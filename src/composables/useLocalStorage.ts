import { ref, watch, type Ref } from 'vue'
import type { UserSolution } from '../types'
import { EDITION } from '../edition'

const STORAGE_KEY = `dr-denker-solutions-${EDITION}`
// When each answer was cleared, so a sync doesn't bring an older copy of it back
const CLEARED_KEY = `dr-denker-cleared-${EDITION}`

const solutions: Ref<Map<number, UserSolution>> = ref(new Map())
const cleared: Ref<Map<number, number>> = ref(new Map())

export function useLocalStorage() {
  // Load solutions from localStorage on initialization
  const loadSolutions = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const data: UserSolution[] = JSON.parse(stored)
        solutions.value = new Map(data.map(s => [s.imageId, s]))
      }
      cleared.value = new Map(JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]'))
    } catch (error) {
      console.error('Error loading solutions from localStorage:', error)
    }
  }

  // Save a single solution
  // An empty answer clears the solution; timestamp is set by sync for answers from another device
  const saveSolution = (imageId: number, answer: string, timestamp = Date.now()) => {
    if (!answer.trim()) {
      solutions.value.delete(imageId)
      cleared.value.set(imageId, timestamp)
    } else {
      solutions.value.set(imageId, { imageId, answer: answer.toUpperCase(), timestamp })
      cleared.value.delete(imageId)
    }
    persistToStorage()
  }

  // Time of the last change to a puzzle here (answered or cleared); 0 = never touched
  const changedAt = (imageId: number) =>
    solutions.value.get(imageId)?.timestamp ?? cleared.value.get(imageId) ?? 0

  // Get solution for specific image
  const getSolution = (imageId: number): UserSolution | undefined => {
    return solutions.value.get(imageId)
  }

  // Get all solutions as array
  const getAllSolutions = (): UserSolution[] => {
    return Array.from(solutions.value.values())
  }

  // Clear all solutions
  const clearAll = () => {
    solutions.value.clear()
    cleared.value.clear()
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(CLEARED_KEY)
  }

  // Persist current solutions to localStorage
  const persistToStorage = () => {
    try {
      const data = Array.from(solutions.value.values())
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      localStorage.setItem(CLEARED_KEY, JSON.stringify([...cleared.value]))
    } catch (error) {
      console.error('Error saving solutions to localStorage:', error)
    }
  }

  // Watch for changes and auto-persist
  watch(
    solutions,
    () => {
      persistToStorage()
    },
    { deep: true }
  )

  return {
    solutions,
    loadSolutions,
    saveSolution,
    changedAt,
    getSolution,
    getAllSolutions,
    clearAll
  }
}
