import { Component, type ReactNode } from "react";

type State = { error: Error | null };

/** Last-resort guard: never leave the app as a blank screen. */
export default class RootErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    console.error("[RootErrorBoundary]", error);
  }

  reload = () => {
    const w = window as unknown as { __nqRecover?: ((force: boolean) => void) | undefined };
    if (w.__nqRecover) w.__nqRecover(true);
    else window.location.reload();
  };

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-background text-foreground p-6 text-center">
        <div className="text-lg font-semibold">Nomad Quran was updated</div>
        <div className="text-sm text-muted-foreground">Tap below to load the latest version.</div>
        <button
          onClick={this.reload}
          className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
        >
          Reload App
        </button>
      </div>
    );
  }
}
