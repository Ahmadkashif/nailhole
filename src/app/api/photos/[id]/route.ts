import { photo } from "@/product/moveouts";
import { api, download } from "@/server/api";

export const GET = api(({ ws, params }) => { const f = photo(ws, params.id); return download(new Uint8Array(f.data), f.name, f.type, { inline: true }); });
