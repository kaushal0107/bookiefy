export function DemoBanner() {
  return (
    <div className="bg-ink-900 px-4 py-2 text-center text-xs text-ink-50 sm:text-sm">
      Demo with sample data saved in this browser. Payments are simulated.{" "}
      <button
        type="button"
        className="font-semibold underline"
        onClick={async () => {
          const { resetDemo } = await import("../demo/backend");
          resetDemo();
          window.location.reload();
        }}
      >
        Reset
      </button>
      {" · "}
      <a className="font-semibold underline" href="https://github.com/kaushal0107/bookiefy">
        Source code
      </a>
    </div>
  );
}
