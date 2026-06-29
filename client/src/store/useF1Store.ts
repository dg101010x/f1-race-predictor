import { create } from 'zustand'

type F1State = {
  selectedRound?: number
  h2hDriverA?: string
  h2hDriverB?: string
  selectedCircuit?: string
  sidebarOpen: boolean
  profileDriverId?: string
  setSelectedRound: (round: number) => void
  setH2HDriverA: (driverId: string) => void
  setH2HDriverB: (driverId: string) => void
  setSelectedCircuit: (circuitId: string) => void
  setSidebarOpen: (open: boolean) => void
  openProfile: (driverId: string) => void
  closeProfile: () => void
}

export const useF1Store = create<F1State>((set) => ({
  sidebarOpen: false,
  setSelectedRound: (round) => set({ selectedRound: round }),
  setH2HDriverA: (driverId) => set({ h2hDriverA: driverId }),
  setH2HDriverB: (driverId) => set({ h2hDriverB: driverId }),
  setSelectedCircuit: (circuitId) => set({ selectedCircuit: circuitId }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  openProfile: (driverId) => set({ profileDriverId: driverId }),
  closeProfile: () => set({ profileDriverId: undefined }),
}))
