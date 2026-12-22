import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Button } from "./ui";
import { DemoBanner } from "./DemoBanner";
import { useAuth } from "../hooks/useAuth";
import { isDemo } from "../lib/api";

const links = [
  { to: "/books", label: "Browse" },
  { to: "/dashboard/borrows", label: "My borrows", auth: true },
  { to: "/dashboard/requests", label: "Requests", auth: true },
  { to: "/dashboard/listings", label: "My listings", auth: true },
];

export function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col">
      {isDemo && <DemoBanner />}
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-ink-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <Link to="/" className="text-lg font-bold tracking-tight text-ink-900">
            Bookie<span className="text-leaf-500">FY</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {links
              .filter((link) => !link.auth || user)
              .map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `rounded-full px-3 py-1.5 text-sm transition-colors ${
                      isActive ? "bg-ink-100 text-ink-900" : "text-ink-500 hover:text-ink-900"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <>
                <Link to="/list">
                  <Button $variant="primary">List a book</Button>
                </Link>
                <Button
                  $variant="ghost"
                  onClick={async () => {
                    await signOut();
                    navigate("/");
                  }}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <Link to="/login">
                <Button $variant="primary">Sign in</Button>
              </Link>
            )}
          </div>
        </div>

        <nav
          aria-label="Primary mobile"
          className="flex gap-1 overflow-x-auto border-t border-ink-100 px-4 py-2 md:hidden"
        >
          {links
            .filter((link) => !link.auth || user)
            .map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${
                    isActive ? "bg-ink-100 text-ink-900" : "text-ink-500"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-ink-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>BookieFY — borrow books from people near you.</p>
          <p>{isDemo ? "Payments are simulated in this demo." : "Payments run in test mode."}</p>
        </div>
      </footer>
    </div>
  );
}
