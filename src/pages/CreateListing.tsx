import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, RequestError } from "../lib/api";
import { uploadCover, firebaseConfigured } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { Button, Card, Input, Select, Textarea } from "../components/ui";
import { Field } from "../components/Field";

const conditions = ["new", "good", "fair", "worn"] as const;

export function CreateListing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const rupeesToPaise = (value: FormDataEntryValue | null) =>
      Math.round(Number(value ?? 0) * 100);

    try {
      let coverImageUrl = "";
      if (file && firebaseConfigured && user) {
        coverImageUrl = await uploadCover(user.uid, file);
      }

      const body = {
        title: String(form.get("title") ?? ""),
        author: String(form.get("author") ?? ""),
        isbn: String(form.get("isbn") ?? ""),
        description: String(form.get("description") ?? ""),
        genres: String(form.get("genres") ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        tags: String(form.get("tags") ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        language: String(form.get("language") ?? "English"),
        condition: String(form.get("condition") ?? "good"),
        coverImageUrl,
        pricePerWeek: rupeesToPaise(form.get("pricePerWeek")),
        depositAmount: rupeesToPaise(form.get("depositAmount")),
        location: {
          city: String(form.get("city") ?? ""),
          pincode: String(form.get("pincode") ?? ""),
        },
      };

      const created = (await api.books.create(body)) as { id: string };
      navigate(`/books/${created.id}`);
    } catch (caught) {
      if (caught instanceof RequestError) {
        setFieldErrors(caught.fieldErrors);
        setError(Object.keys(caught.fieldErrors).length ? null : caught.message);
      } else {
        setError("Could not save that listing.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">List a book</h1>
      <p className="mt-2 text-ink-500">
        Set a weekly rate and a deposit. The deposit is returned when the book comes back.
      </p>

      <Card className="mt-8 p-6">
        <form onSubmit={submit} className="space-y-5">
          <Field label="Title" error={fieldErrors.title}>
            {(props) => <Input {...props} name="title" required />}
          </Field>

          <Field label="Author" error={fieldErrors.author}>
            {(props) => <Input {...props} name="author" required />}
          </Field>

          <Field label="ISBN" hint="Optional." error={fieldErrors.isbn}>
            {(props) => <Input {...props} name="isbn" placeholder="9780465050659" />}
          </Field>

          <Field
            label="Description"
            hint="Condition, markings, anything a borrower should know."
            error={fieldErrors.description}
          >
            {(props) => <Textarea {...props} name="description" required />}
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Genres" hint="Comma separated." error={fieldErrors.genres}>
              {(props) => <Input {...props} name="genres" placeholder="fiction, literary" required />}
            </Field>
            <Field label="Tags" hint="Comma separated, optional." error={fieldErrors.tags}>
              {(props) => <Input {...props} name="tags" placeholder="classic" />}
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Condition" error={fieldErrors.condition}>
              {(props) => (
                <Select {...props} name="condition" defaultValue="good">
                  {conditions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Language" error={fieldErrors.language}>
              {(props) => <Input {...props} name="language" defaultValue="English" />}
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Rent per week (₹)" error={fieldErrors.pricePerWeek}>
              {(props) => (
                <Input {...props} name="pricePerWeek" type="number" min="0" step="1" required />
              )}
            </Field>
            <Field label="Deposit (₹)" error={fieldErrors.depositAmount}>
              {(props) => (
                <Input {...props} name="depositAmount" type="number" min="0" step="1" required />
              )}
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="City" error={fieldErrors["location.city"]}>
              {(props) => <Input {...props} name="city" required />}
            </Field>
            <Field label="Pincode" hint="Optional." error={fieldErrors["location.pincode"]}>
              {(props) => <Input {...props} name="pincode" inputMode="numeric" />}
            </Field>
          </div>

          <div>
            <label htmlFor="cover" className="mb-1 block text-sm font-semibold text-ink-600">
              Cover photo
            </label>
            {!firebaseConfigured && (
              <p className="mb-2 text-xs text-clay-500">
                Uploads need Firebase Storage configured. The listing works without one.
              </p>
            )}
            <input
              id="cover"
              type="file"
              accept="image/*"
              disabled={!firebaseConfigured}
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                setFile(selected);
                setPreview(selected ? URL.createObjectURL(selected) : null);
              }}
              className="block w-full text-sm text-ink-500 file:mr-3 file:rounded-full file:border-0 file:bg-ink-100 file:px-4 file:py-2 file:text-sm file:font-medium"
            />
            {preview && (
              <img
                src={preview}
                alt="Cover preview"
                className="mt-3 h-40 w-full rounded-xl object-cover"
              />
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {Object.keys(fieldErrors).length > 0 && (
            <p role="alert" className="text-sm text-red-600">
              Please correct the highlighted fields.
            </p>
          )}

          <Button $block type="submit" disabled={busy}>
            {busy ? "Publishing…" : "Publish listing"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
