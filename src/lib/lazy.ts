import {
  Component,
  createElement,
  lazy,
  type ComponentType,
  type LazyExoticComponent,
  type ReactElement,
  type ReactNode,
} from "react"

export type LazyModule<P extends object> = {
  readonly default: ComponentType<P>
}

export type RetryableLazy<P extends object = Record<string, never>> = {
  readonly preload: () => Promise<LazyModule<P>>
  readonly warm: () => void
  readonly getComponent: () => LazyExoticComponent<ComponentType<P>>
  readonly getGeneration: () => number
  readonly reset: () => number
  readonly Component: (props: P) => ReactElement
}

/**
 * Wraps `React.lazy` with a retryable loader and generation-based reset.
 *
 * React 19 caches rejected `React.lazy` payloads permanently on the wrapper
 * object (`_status = Rejected`). Only pre-mount `warm()`/`preload()` failures
 * (before `getComponent()` creates a `React.lazy` wrapper) auto-clear the
 * cached promise; once mounted, the rejected wrapper stays intact so React 19
 * propagates the error into `LazyErrorBoundary` instead of looping on Suspense.
 * Calling `reset()` clears both the cached promise and wrapper so the next
 * render or retry attempt calls `loader()` cleanly.
 */
export function createRetryableLazy<P extends object = Record<string, never>>(
  loader: () => Promise<LazyModule<P>>
): RetryableLazy<P> {
  let promise: Promise<LazyModule<P>> | null = null
  let generation = 0
  let component: LazyExoticComponent<ComponentType<P>> | null = null

  function preload(): Promise<LazyModule<P>> {
    if (!promise) {
      let pending: Promise<LazyModule<P>>
      try {
        pending = Promise.resolve(loader())
      } catch (err) {
        pending = Promise.reject(err)
      }
      const tracked = pending.catch((err: unknown) => {
        if (promise === tracked && component === null) {
          promise = null
        }
        throw err
      })
      promise = tracked
    }
    return promise
  }

  function warm(): void {
    void preload().catch(() => {})
  }

  function getComponent(): LazyExoticComponent<ComponentType<P>> {
    component ??= lazy(() => preload())
    return component
  }

  function reset(): number {
    promise = null
    component = null
    generation += 1
    return generation
  }

  function RetryableLazyComponent(props: P): ReactElement {
    return createElement(getComponent(), props)
  }

  return {
    preload,
    warm,
    getComponent,
    getGeneration: () => generation,
    reset,
    Component: RetryableLazyComponent,
  }
}

export type LazyErrorFallbackContext = {
  readonly error: unknown
  readonly retry: () => void
}

export type LazyErrorBoundaryProps = {
  readonly children?: ReactNode
  readonly fallback?:
    ReactNode | ((context: LazyErrorFallbackContext) => ReactNode)
  readonly onError?: (error: unknown) => void
  readonly onRetry?: () => void
  readonly resetKey?: unknown
}

type LazyErrorBoundaryState = {
  readonly hasError: boolean
  readonly error: unknown
  readonly resetKey: unknown
}

/**
 * Scoped error boundary for lazy chunks: isolates chunk load failures from the
 * rest of Studio and supports both silent popup resets (`onError`) and inline
 * retry UI (`fallback` render prop + `onRetry`).
 */
export class LazyErrorBoundary extends Component<
  LazyErrorBoundaryProps,
  LazyErrorBoundaryState
> {
  override state: LazyErrorBoundaryState

  constructor(props: LazyErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      resetKey: props.resetKey,
    }
  }

  static getDerivedStateFromError(
    error: unknown
  ): Pick<LazyErrorBoundaryState, "hasError" | "error"> {
    return { hasError: true, error }
  }

  static getDerivedStateFromProps(
    props: LazyErrorBoundaryProps,
    state: LazyErrorBoundaryState
  ): LazyErrorBoundaryState | null {
    if (Object.is(props.resetKey, state.resetKey)) {
      return null
    }
    return {
      hasError: false,
      error: null,
      resetKey: props.resetKey,
    }
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError?.(error)
  }

  private readonly handleRetry = (): void => {
    this.props.onRetry?.()
    this.setState({ hasError: false, error: null })
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      const { fallback } = this.props
      if (typeof fallback === "function") {
        return fallback({
          error: this.state.error,
          retry: this.handleRetry,
        })
      }
      return fallback ?? null
    }
    return this.props.children
  }
}
