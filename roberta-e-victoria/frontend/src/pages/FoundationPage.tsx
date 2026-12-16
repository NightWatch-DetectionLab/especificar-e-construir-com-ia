import { Gauge, Play, Square, SunMoon, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiStatus } from '@/components/shared/api-status'
import { BrandMark } from '@/components/shared/brand-mark'
import {
  RunHeader,
  type RunState,
  type RunSummary,
} from '@/components/shared/run-header'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Button } from '@/components/ui/button'
import { EventStatusBadge } from '@/components/ui/event-status-badge'
import { RuleBadge } from '@/components/ui/rule-badge'
import { StatePanel } from '@/components/ui/state-panel'
import { TechValue } from '@/components/ui/tech-value'
import { useTheme } from '@/lib/theme'
import type { ErrorDetail } from '@/types/api'

/* Dados sintéticos das amostras oficiais, só para verificação visual. */
const IPV6 = '2001:db8:85a3::8a2e:370:7334'
const LONG_ID = 'evt-2026-12-15T10-00-00Z-0192-auth-batch-sample-0001'
const VALIDATION_DETAILS: ErrorDetail[] = [
  {
    index: 2,
    event_id: 'E03',
    field: 'source_ip',
    message: 'Endereço IP inválido.',
  },
  {
    index: 4,
    event_id: null,
    field: 'username',
    message: 'Campo obrigatório.',
  },
  {
    index: null,
    event_id: null,
    field: 'rules.auth_001.min_failures',
    message: 'Deve ser maior que zero.',
  },
  { index: null, event_id: null, field: null, message: 'Corpo inválido.' },
]

const SHELL_STATES: RunState[] = [
  'idle',
  'ready',
  'running',
  'done',
  'error',
  'cancelled',
]
const SHELL_RUN: RunSummary = {
  number: 3,
  sourceLabel: 'Amostra 01',
  eventCount: 12,
  finishedAtLabel: '10:00 UTC',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="type-section-title mb-3 text-fg">{title}</h2>
      <div className="flex flex-wrap items-center gap-3.5">{children}</div>
    </section>
  )
}

export function FoundationPage() {
  const { theme, preference, setTheme, toggleTheme } = useTheme()

  return (
    <main
      data-theme={preference ?? undefined}
      className="min-h-dvh bg-background px-4 py-10 text-foreground md:px-6"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <header>
          <h1 className="type-page-title">NightWatch Detection Lab</h1>
          <p className="type-body mt-2 text-muted-foreground">
            Ambiente de frontend configurado.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              icon={<SunMoon />}
              onClick={toggleTheme}
            >
              Alternar tema
            </Button>
            <span className="type-badge inline-flex h-[22px] items-center rounded-sm border border-border bg-inset px-2 text-fg">
              Dados demonstrativos
            </span>
          </div>
        </header>

        <Section title="Button · variantes">
          <Button variant="primary" icon={<Play />}>
            Primário
          </Button>
          <Button variant="secondary" icon={<Upload />}>
            Secundário
          </Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger-outline" icon={<Square />}>
            Cancelar
          </Button>
        </Section>

        <Section title="Button · tamanhos (32, 36 e 40 px)">
          <Button size="sm">Pequeno</Button>
          <Button size="md">Médio</Button>
          <Button size="lg" icon={<Play />}>
            Executar análise
          </Button>
        </Section>

        <Section title="Button · desabilitado e carregando">
          <Button disabled>Primário</Button>
          <Button variant="secondary" disabled>
            Secundário
          </Button>
          <Button variant="ghost" disabled>
            Fantasma
          </Button>
          <Button variant="danger-outline" disabled>
            Cancelar
          </Button>
          <Button size="lg" icon={<Play />} loading loadingLabel="Analisando…">
            Executar análise
          </Button>
        </Section>

        <Section title="TechValue · tabela e detalhe">
          <TechValue value="192.0.2.45" kind="ip" context="table" />
          <TechValue value="usuario1" kind="username" context="table" />
          <TechValue value="E01" kind="event-id" context="table" />
          <TechValue value={IPV6} kind="ip" context="table" />
          <TechValue value={LONG_ID} kind="event-id" context="table" />
          <TechValue
            value="2026-12-15T10:00:00Z"
            kind="timestamp"
            context="detail"
            suffix="UTC"
          />
          <TechValue
            value="rules.auth_001.min_failures"
            kind="param"
            context="detail"
          />
          <span className="type-code text-fg">{'-> >= != &&'}</span>
        </Section>

        <Section title="RuleBadge">
          <RuleBadge ruleId="AUTH-001" />
          <RuleBadge ruleId="AUTH-002" />
          <RuleBadge ruleId="AUTH-003" />
          <RuleBadge ruleId="AUTH-001" showName />
          <RuleBadge ruleId="AUTH-002" showName />
          <RuleBadge ruleId="AUTH-003" showName />
        </Section>

        <Section title="EventStatusBadge">
          <EventStatusBadge status="success" />
          <EventStatusBadge status="failure" />
        </Section>

        <section
          aria-labelledby="state-panels"
          className="flex flex-col gap-3.5"
        >
          <h2 id="state-panels" className="type-section-title text-fg">
            StatePanel · variantes
          </h2>
          <StatePanel
            variant="empty"
            icon={Gauge}
            headingLevel={3}
            title="Nenhuma análise executada"
            description="Carregue um lote e execute a análise para ver métricas e alertas."
          />
          <StatePanel
            variant="no-alerts"
            headingLevel={3}
            title="Nenhum alerta nesta execução"
            description="As regras configuradas não encontraram padrões suspeitos nos eventos deste lote."
          />
          <StatePanel
            variant="import-error"
            headingLevel={3}
            title="Não foi possível ler o arquivo"
            description="O arquivo não é um JSON válido. Confira o conteúdo e tente novamente."
            actions={
              <Button variant="secondary" size="sm">
                Escolher outro arquivo
              </Button>
            }
          />
          <StatePanel
            variant="validation-error"
            headingLevel={3}
            title="A API recusou o lote"
            description="Corrija os itens abaixo e execute a análise de novo."
            details={VALIDATION_DETAILS}
            requestId="req-7f3a9c2e-4b1d-4e8a-9c55-0d6f2a1b8e47"
          />
          <StatePanel
            variant="communication-error"
            headingLevel={3}
            title="Sem comunicação com a API"
            description="Verifique se a API local está em execução e tente novamente."
            actions={<Button size="sm">Tentar novamente</Button>}
          />
          <StatePanel
            variant="unexpected-error"
            headingLevel={3}
            title="Erro inesperado"
            description="A API respondeu de forma inesperada. Tente novamente em instantes."
            requestId="req-0d6f2a1b"
          />
          <StatePanel
            variant="cancelled"
            headingLevel={3}
            title="Análise cancelada"
            description="Nenhum resultado foi produzido para esta execução."
          />
        </section>

        <section className="flex flex-col gap-3.5 rounded-lg border border-border bg-card p-4">
          <h2 className="type-section-title text-fg">
            App Shell · componentes (dados demonstrativos)
          </h2>
          <div className="flex flex-wrap items-center gap-3.5">
            <ThemeToggle theme={theme} onThemeChange={setTheme} />
            <ApiStatus status="checking" onRetry={() => undefined} />
            <ApiStatus
              status="online"
              version="0.1.0"
              onRetry={() => undefined}
            />
            <ApiStatus status="offline" onRetry={() => undefined} />
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center rounded-md bg-nav-bg p-3">
              <BrandMark />
            </span>
            <span className="inline-flex items-center rounded-md bg-nav-bg p-3">
              <BrandMark variant="symbol" />
            </span>
          </div>
          {SHELL_STATES.map((runState) => (
            <RunHeader
              key={runState}
              headingLevel={2}
              viewTitle={`RunHeader · ${runState}`}
              runState={runState}
              run={
                runState === 'idle' || runState === 'ready'
                  ? undefined
                  : SHELL_RUN
              }
              draftChanged={runState === 'done'}
              canRun={runState !== 'idle'}
              onRun={() => undefined}
              onCancel={() => undefined}
              className="static rounded-lg border"
            />
          ))}
        </section>
      </div>
    </main>
  )
}
