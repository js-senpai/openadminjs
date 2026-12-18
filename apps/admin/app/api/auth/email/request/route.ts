import type { NextRequest } from "next/server";
import { emailVerificationProxy } from "../../../../../lib/email-verification-proxy";
export function POST(req: NextRequest) { return emailVerificationProxy(req, "request"); }
