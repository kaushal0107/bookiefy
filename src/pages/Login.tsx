import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isDemo } from "../lib/api";
import { Button, Card, Input } from "../components/ui";
import { Field } from "../components/Field";

export function Login({ mode = "signin" }: { mode?: "signin" | "signup" }) {
  const { signIn, signUp, google, configured, signInAsDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const destination = location.state?.from ?? "/books";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") await signUp(email, password, name);
      else await signIn(email, password);
      navigate(destination);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign you in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">
        {mode === "signup" ? "Create an account" : "Welcome back"}
      </h1>

      <Card className="mt-8 p-6">
        {!configured && (
          <div className="mb-6 rounded-xl bg-clay-100 px-4 py-3 text-sm text-clay-500">
            <p className="font-semibold">
              {isDemo ? "Pick a demo account" : "Firebase is not configured."}
            </p>
            <p className="mt-1">
              {isDemo
                ? "Asha owns books and has requests waiting. Rahul is the borrower. Switch between them to see both sides."
                : "Sign in as a seeded account to explore the app, or add Firebase keys to .env."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                $variant="secondary"
                onClick={() => {
                  signInAsDemo("asha");
                  navigate(destination);
                }}
              >
                Continue as Asha
              </Button>
              <Button
                $variant="secondary"
                onClick={() => {
                  signInAsDemo("rahul");
                  navigate(destination);
                }}
              >
                Continue as Rahul
              </Button>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4" hidden={isDemo}>
          {mode === "signup" && (
            <Field label="Your name">
              {(props) => (
                <Input
                  {...props}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  required
                />
              )}
            </Field>
          )}

          <Field label="Email">
            {(props) => (
              <Input
                {...props}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            )}
          </Field>

          <Field label="Password" hint="At least six characters.">
            {(props) => (
              <Input
                {...props}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={6}
              />
            )}
          </Field>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <Button $block type="submit" disabled={busy || !configured}>
            {busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
          </Button>

          <Button
            $block
            type="button"
            $variant="ghost"
            disabled={!configured}
            onClick={async () => {
              try {
                await google();
                navigate(destination);
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Google sign-in failed.");
              }
            }}
          >
            Continue with Google
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-ink-500">
        {mode === "signup" ? (
          <>
            Already have an account? <Link to="/login" className="text-leaf-600 hover:underline">Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link to="/signup" className="text-leaf-600 hover:underline">Create an account</Link>
          </>
        )}
      </p>
    </div>
  );
}
