type FormMessageProps = {
  status: "idle" | "success" | "error";
  message?: string;
};

/** Form-level success or error message, announced to screen readers. */
export function FormMessage({ status, message }: FormMessageProps) {
  if (!message || status === "idle") return null;

  const isError = status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${
        isError
          ? "border-danger/30 bg-danger/10 text-danger"
          : "border-primary/30 bg-primary/10 text-primary"
      }`}
    >
      {message}
    </p>
  );
}
