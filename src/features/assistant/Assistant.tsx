import { useMutation } from '@tanstack/react-query'
import { Send, Sparkles } from 'lucide-react'
import { useState } from 'react'
import Markdown from 'react-markdown'
import { Link, useLocation } from 'react-router'
import remarkGfm from 'remark-gfm'
import { api, ApiError, data } from '@/api/client'
import type { components } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/useAuth'
import { cn } from '@/lib/utils'

type Answer = components['schemas']['Answer']
export type Exchange = { question: string; answer: Answer }

const prose =
  'flex flex-col gap-2 leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2 [&_ul]:list-disc [&_ul]:pl-5'

/// The guide excerpts behind an answer, numbered as the answer cites them ([1], [2], ...).
function Sources({ sources, showProduct }: { sources: Answer['sources']; showProduct: boolean }) {
  if (sources.length === 0) return null
  return (
    <div className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-muted-foreground">Sources</span>
      <ol className="flex flex-col gap-1">
        {sources.map((s, i) => (
          <li key={i} className="text-muted-foreground">
            [{i + 1}]{' '}
            {showProduct && (
              <>
                <Link to={`/products/${s.productId}`} className="text-foreground underline-offset-2 hover:underline">
                  {s.productName}
                </Link>
                {' - '}
              </>
            )}
            {s.section}
          </li>
        ))}
      </ol>
    </div>
  )
}

/// Question box and the session's questions and answers; scoped to one product's guide when `productId` is given.
export function AssistantChat({
  productId,
  history,
  onAnswer,
  className,
}: {
  productId?: number
  history: Exchange[]
  onAnswer: (exchange: Exchange) => void
  className?: string
}) {
  const { signedIn } = useAuth()
  const { pathname, search } = useLocation()
  const [question, setQuestion] = useState('')
  const ask = useMutation({
    mutationFn: (question: string) => data(api.POST('/api/v1/ai/ask', { body: { question, productId } })),
    onSuccess: (answer, question) => {
      onAnswer({ question, answer })
      setQuestion('')
    },
  })

  if (!signedIn)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        <Link
          to={`/login?returnTo=${encodeURIComponent(pathname + search)}`}
          className="font-medium text-foreground underline underline-offset-2"
        >
          Sign in
        </Link>{' '}
        to ask the assistant.
      </p>
    )

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {history.map((e, i) => (
        <div key={i} className="flex flex-col gap-2">
          <p className="self-end rounded-lg bg-primary px-3 py-2 text-primary-foreground">{e.question}</p>
          <div className={prose} aria-label="Answer">
            <Markdown remarkPlugins={[remarkGfm]}>{e.answer.answer}</Markdown>
          </div>
          <Sources sources={e.answer.sources} showProduct={productId === undefined} />
        </div>
      ))}
      {ask.isPending && (
        <div className="flex flex-col gap-2" aria-busy="true">
          <p className="self-end rounded-lg bg-primary px-3 py-2 text-primary-foreground">{ask.variables}</p>
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      )}
      {ask.error && (
        <p role="alert" className="text-sm text-destructive">
          {ask.error instanceof ApiError ? (ask.error.detail ?? ask.error.message) : 'The assistant is not available'}
        </p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (question.trim()) ask.mutate(question.trim())
        }}
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={productId ? 'Ask about this product' : 'Ask about our products'}
          aria-label="Question"
          disabled={ask.isPending}
        />
        <Button type="submit" size="icon" aria-label="Ask" disabled={ask.isPending || !question.trim()}>
          <Send />
        </Button>
      </form>
    </div>
  )
}

/// The assistant in a side sheet, opened from the header; its questions and answers stay while the app is open.
export function AssistantSheet() {
  const [history, setHistory] = useState<Exchange[]>([])
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Ask AI">
          <Sparkles />
          <span className="hidden sm:inline">Ask AI</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Shopping assistant</SheetTitle>
          <SheetDescription>Answers come from our product guides.</SheetDescription>
        </SheetHeader>
        <AssistantChat
          history={history}
          onAnswer={(e) => setHistory((h) => [...h, e])}
          className="overflow-y-auto px-4 pb-4"
        />
      </SheetContent>
    </Sheet>
  )
}
