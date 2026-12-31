import type { Metadata } from "next";
import { MoveoutForm } from "@/client/moveout-form";
import { today } from "@/product/moveouts";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add a move-out" };
export default async function Page() { await pageWorkspace(); return <><h1>Add a move-out</h1><MoveoutForm today={today()} /></>; }
