import Link from "next/link";
import { Brand } from "@/client/brand";
export default function NotFound() { return <main className="door"><Link href="/" aria-label="Nailhole home"><Brand /></Link><h1>This page doesn&apos;t exist</h1><p>The link may be old, or mistyped.</p><p><Link className="button" href="/">Go to the home page</Link></p></main>; }
