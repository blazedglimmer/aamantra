import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/src/modules/auth/auth.ts";

const handler = () => toNextJsHandler(auth());
export const GET = (req: Request) => handler().GET(req);
export const POST = (req: Request) => handler().POST(req);
