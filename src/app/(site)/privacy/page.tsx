// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Nailhole keeps, who can see it, and how to delete it." };
export default function Page() {
  return <div className="ruled"><h1>Privacy</h1><p className="lead">We keep what you need to settle a deposit. We don&apos;t sell it, show ads or use trackers.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password</li><li>Your homes, photos, charges, receipts and statements</li><li>Your tenants&apos; names, mailing addresses and answers, as you or they typed them</li><li>A history of who changed what</li><li>Your workspace&apos;s time zone, which your browser tells us</li><li>The network address and browser type of each sign-in, to protect your account</li><li>Messages sent from our contact page</li></ul>
    <h2>Who can see it</h2><p>The people in your workspace. A tenant with a link sees only their own statement and the photos and receipts behind it. If you pay, Stripe handles your card, and we never see its number. The companies that host our servers and send our email handle data for us.</p>
    <h2>Photos</h2><p>Photos are compared in your browser. The copies you save are kept on our servers so you can use them in a statement. Leave out people and belongings where you can.</p>
    <h2>If you are a tenant</h2><p>Your landlord decides what goes in and how long it stays. Ask them first. You can also <Link href="/contact">write to us</Link>.</p>
    <h2>Taking it out or deleting it</h2><p>Download your data from Workspace at any time. Deleting a move-out, workspace or account deletes its data and photos from our live system straight away. A photo or receipt that was in a statement you sent stays with the kept copy until an owner deletes that copy or the move-out. Backups are overwritten later. Sample homes are deleted after 24 hours.</p>
    <h2>Cookies</h2><p>Only the ones that keep you signed in.</p></div>;
}
