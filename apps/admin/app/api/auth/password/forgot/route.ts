import type { NextRequest } from "next/server";
import { recoveryProxy } from "../../../../../lib/recovery-proxy";

export function POST(req: NextRequest) {
  return recoveryProxy(req, "forgot");
}
