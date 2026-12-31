import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Nailhole about your account, a state rule that looks wrong, or a state you need." };
export default function Page() { return <div className="contact"><div><h1>Write to us</h1><p>About your account, a rule that looks wrong, or a state you need.</p><h2>A rule looks wrong</h2><p>Name the state and the line of the law. We check it against the official text and correct it.</p><h2>What we can&apos;t answer</h2><p>Whether a charge will stand up, or what to do about a tenant. A local lawyer or landlord association can.</p></div><ContactForm /></div>; }
