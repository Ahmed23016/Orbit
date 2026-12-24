import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { t } from "@/lib/i18n";
import { logError } from "@/services/errorLog";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Keeps one broken screen from blanking the whole app: the tab shows a calm message with Try again
 * and Reload, the tab bar keeps working, and the error goes to the on-device log for feedback.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const where = info.componentStack?.split("\n").find((line) => line.trim())?.trim();
    logError("render", `${error.message}${where ? ` ${where}` : ""}`);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="orbit-fade flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-o-accent-soft text-o-accent">
          <TriangleAlert className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-semibold">{t("Something went wrong")}</h2>
        <p className="max-w-xs text-sm text-o-muted">
          {t("This screen couldn't be shown. The rest of Orbit still works, and the error was saved for feedback.")}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="orbit-touch flex h-10 items-center gap-2 rounded-full bg-o-accent px-4 text-sm font-medium text-o-on-accent"
          >
            <RotateCcw className="h-4 w-4" />
            {t("Try again")}
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="orbit-touch h-10 rounded-full bg-o-surface-2 px-4 text-sm font-medium"
          >
            {t("Reload app")}
          </button>
        </div>
      </div>
    );
  }
}
