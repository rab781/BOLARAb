import { http, HttpResponse } from "msw";

import account from "@/fixtures/account.json";
import detail from "@/fixtures/detail.json";
import matchesInprogress from "@/fixtures/matches-inprogress.json";

export const SPORTSRC_URL = "https://api.sportsrc.org/v3/";

/** Handler default untuk tes yang memakai SPORTSRC_MODE=live. */
export const handlers = [
  http.get(SPORTSRC_URL, ({ request }) => {
    const type = new URL(request.url).searchParams.get("type");
    const headers = { "X-RateLimit-Remaining": "900" };
    if (type === "matches") return HttpResponse.json(matchesInprogress, { headers });
    if (type === "detail") return HttpResponse.json(detail, { headers });
    if (type === "account") return HttpResponse.json(account);
    return HttpResponse.json({ success: false }, { status: 404 });
  }),
];
