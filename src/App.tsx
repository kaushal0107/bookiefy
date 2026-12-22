import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuth";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { BookDetail } from "./pages/BookDetail";
import { CreateListing } from "./pages/CreateListing";
import { MyBorrows } from "./pages/MyBorrows";
import { MyListings } from "./pages/MyListings";
import { IncomingRequests } from "./pages/IncomingRequests";
import { Login } from "./pages/Login";

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="books" element={<Browse />} />
            <Route path="books/:id" element={<BookDetail />} />
            <Route path="login" element={<Login mode="signin" />} />
            <Route path="signup" element={<Login mode="signup" />} />

            <Route element={<RequireAuth />}>
              <Route path="list" element={<CreateListing />} />
              <Route path="dashboard/borrows" element={<MyBorrows />} />
              <Route path="dashboard/requests" element={<IncomingRequests />} />
              <Route path="dashboard/listings" element={<MyListings />} />
            </Route>

            <Route
              path="*"
              element={
                <div className="mx-auto max-w-3xl px-4 py-24">
                  <h1 className="text-3xl font-bold text-ink-900">Page not found</h1>
                  <p className="mt-3 text-ink-500">That page does not exist.</p>
                </div>
              }
            />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
