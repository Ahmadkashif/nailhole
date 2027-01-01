import type { Metadata } from "next";
import { MoveoutForm } from "@/client/moveout-form";
import { countFromAll } from "@/product/state-day";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add a move-out" };
export default async function Page() { const ws = await pageWorkspace(); return <><h1>Add a move-out</h1><MoveoutForm from={countFromAll(ws)} /></>; }
