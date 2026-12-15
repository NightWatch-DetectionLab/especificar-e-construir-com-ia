import { MotionConfig } from 'motion/react'
import { FoundationPage } from '@/pages/FoundationPage'

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FoundationPage />
    </MotionConfig>
  )
}
