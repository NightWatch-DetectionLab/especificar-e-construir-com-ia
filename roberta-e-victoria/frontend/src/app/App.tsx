import { MotionConfig } from 'motion/react'
import { AnalysisPage } from '@/pages/AnalysisPage'
import { FoundationPage } from '@/pages/FoundationPage'

/** Página de verificação do design system: só em desenvolvimento, em `#verificacao`. */
function isFoundationRequested(): boolean {
  return import.meta.env.DEV && window.location.hash === '#verificacao'
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      {isFoundationRequested() ? (
        <FoundationPage />
      ) : (
        <AnalysisPage autoStartDemo />
      )}
    </MotionConfig>
  )
}
