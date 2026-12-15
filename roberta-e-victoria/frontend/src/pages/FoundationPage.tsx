import { SunMoon } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

type Theme = 'light' | 'dark'

const MotionButton = motion.create(Button)

export function FoundationPage() {
  const [theme, setTheme] = useState<Theme | null>(null)

  function toggleTheme() {
    const systemDark =
      window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    const isDark = theme === null ? systemDark : theme === 'dark'
    setTheme(isDark ? 'light' : 'dark')
  }

  return (
    <main
      data-theme={theme ?? undefined}
      className="grid min-h-dvh place-items-center bg-background px-6 py-16 text-foreground"
    >
      <section aria-labelledby="page-title" className="w-full max-w-lg">
        <h1
          id="page-title"
          className="text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          NightWatch Detection Lab
        </h1>
        <p className="mt-3 text-muted-foreground">
          Ambiente de frontend configurado.
        </p>
        <MotionButton
          type="button"
          variant="outline"
          className="mt-6"
          whileTap={{ scale: 0.96 }}
          onClick={toggleTheme}
        >
          <SunMoon aria-hidden="true" />
          Alternar tema
        </MotionButton>
      </section>
    </main>
  )
}
