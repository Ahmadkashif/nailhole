// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Nailhole, in plain words." };
export default function Page() {
  return <div className="ruled"><h1>Terms</h1><p className="lead">By using Nailhole you agree to these terms.</p>
    <h2>What it is</h2><p>A tool that helps you prepare a deposit statement. It isn&apos;t legal advice, and we don&apos;t promise that a charge will stand up. The law and the courts come first.</p>
    <h2>What you do</h2><p>You decide and approve every charge, check the deadline, and send the statement and refund yourself. Only charge for what is true, and only add photos you are allowed to take.</p>
    <h2>Your data</h2><p>It stays yours. You let us store it and show it to the people you choose.</p>
    <h2>Paying</h2><p>Plans are paid a year ahead and renew each year until you cancel. Cancel at any time and keep the plan until the year ends. We tell you before a price changes.</p>
    <h2>Ending</h2><p>You can delete your account at any time. We may close an account that breaks the law or harms others, and will give you time to take your data out where we can.</p>
    <h2>Limits</h2><p>We work to keep the rules correct and the service running, but can&apos;t promise it will never be wrong or unavailable. Where the law allows, our responsibility is limited to what you paid us in the past year.</p></div>;
}
