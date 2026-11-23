import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth/auth";

// Better Auth endpoints (sign-in, sign-out, password reset callback, …).
export const { GET, POST } = toNextJsHandler(auth);
