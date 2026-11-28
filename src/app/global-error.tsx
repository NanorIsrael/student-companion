"use client";

/**
 * Last-resort error page when the root layout itself fails. It renders its own
 * document, so it uses inline styles instead of the app's stylesheet.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          padding: 16,
        }}
      >
        <title>Something went wrong · Student Companion</title>
        <main style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
          <p>Student Companion couldn&apos;t load. Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ minHeight: 44, padding: "0 16px", fontSize: 14, fontWeight: 600 }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
