import { Legal, legalMeta } from "../legal-text";

export const metadata = legalMeta("accessibility");
export default function Page() {
  return <Legal slug="accessibility" />;
}
