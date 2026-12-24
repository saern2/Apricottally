/* eslint-disable @next/next/no-html-link-for-pages -- see shell.tsx */
import { PageTop, Shell } from "./(site)/shell";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return <Shell path="" book="none"><PageTop title="This page doesn’t add up" book={false}>The address may be wrong, or the page may have moved. <a href="/">Go to the homepage</a> or <a href="/book">book a health check</a>.</PageTop></Shell>;
}
