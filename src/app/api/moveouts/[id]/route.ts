import { changeMoveout, removeMoveout, whole } from "@/product/moveouts";
import { NewMoveout } from "@/product/types";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => whole(ws, params.id));
export const PATCH = api(async ({ ws, params, body }) => ({ moveout: changeMoveout(ws, params.id, await body(NewMoveout)) }));
export const DELETE = api(({ ws, params }) => removeMoveout(ws, params.id));
