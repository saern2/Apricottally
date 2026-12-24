import { Legal, legalMeta } from "../legal-text";

export const metadata = legalMeta("terms");
export default function Page() {
  return <Legal slug="terms" />;
}
