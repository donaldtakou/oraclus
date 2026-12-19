import { Component, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = { children: ReactNode; onReload?: () => void };
type State = { failed: boolean };

export default class PageLoadBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
        <div role="alert" className="w-full max-w-sm space-y-4 text-center">
          <h1 className="text-xl font-semibold">La page n’a pas pu se charger</h1>
          <p className="text-sm text-muted-foreground">
            Vérifiez votre connexion, puis rechargez la page. Si vous avez lancé un paiement,
            vérifiez son historique avant de recommencer.
          </p>
          <Button onClick={this.props.onReload ?? (() => window.location.reload())}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Recharger la page
          </Button>
        </div>
      </main>
    );
  }
}