import { addMoveout } from "@/product/moveouts";
import { type MoveoutRow, NewMoveout } from "@/product/types";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ moveouts: ws.data.list<MoveoutRow>("moveout", { desc: true }) }));
export const POST = api(async ({ ws, body }) => ({ moveout: addMoveout(ws, await body(NewMoveout)) }));
