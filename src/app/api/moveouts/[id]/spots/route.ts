import { z } from "zod";
import { addSpot } from "@/product/moveouts";
import { api } from "@/server/api";

export const POST = api(async ({ ws, params, body }) => { const g = await body(z.object({ room: z.string(), name: z.string() })); return { spot: addSpot(ws, params.id, g.room, g.name) }; });
