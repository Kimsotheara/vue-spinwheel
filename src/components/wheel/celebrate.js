import confetti from 'canvas-confetti'
import { playBoom, playCongrats } from './wheelAudio.js'

const COLORS = ['#FF6B6B', '#FFC93C', '#6BCB77', '#4D96FF', '#C77DFF', '#FF85A1']

// "Boom!" — a confetti explosion from the centre, then side cannons, with a bang, the victory fanfare and applause.
export const celebrate = () => {
  playBoom()
  setTimeout(playCongrats, 150)

  const base = { colors: COLORS, zIndex: 100, disableForReducedMotion: true }

  confetti({ ...base, particleCount: 160, spread: 100, startVelocity: 55, origin: { x: 0.5, y: 0.6 } })
  confetti({ ...base, particleCount: 40, spread: 360, startVelocity: 30, shapes: ['star'], scalar: 1.4, origin: { x: 0.5, y: 0.45 } })

  setTimeout(() => {
    confetti({ ...base, particleCount: 80, angle: 60,  spread: 60, startVelocity: 60, origin: { x: 0, y: 0.8 } })
    confetti({ ...base, particleCount: 80, angle: 120, spread: 60, startVelocity: 60, origin: { x: 1, y: 0.8 } })
  }, 250)
}
