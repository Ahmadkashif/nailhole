import { markSent, reopen } from "@/product/moveouts";
import { Send } from "@/product/types";
import { api } from "@/server/api";

export const POST = api(async ({ ws, params, body }) => { const g = await body(Send); return { moveout: markSent(ws, params.id, g.on, g.how, g.sure) }; });
export const DELETE = api(({ ws, params }) => ({ moveout: reopen(ws, params.id) }));
