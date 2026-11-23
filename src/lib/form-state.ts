import type { FieldErrors } from "@/lib/validation/account";

/** Result returned by form server actions and read with useActionState. */
export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: FieldErrors;
  /** Non-sensitive submitted values, so the form keeps them after an error. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

/** Reads text fields from FormData (files and missing fields become ""). */
export function formValues<K extends string>(formData: FormData, keys: readonly K[]) {
  const values = {} as Record<K, string>;
  for (const key of keys) {
    const value = formData.get(key);
    values[key] = typeof value === "string" ? value : "";
  }
  return values;
}
