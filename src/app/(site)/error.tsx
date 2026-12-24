"use client";
import "./site.css";

export default function Failed({ reset }: { reset: () => void }) {
  return <div className="site"><main className="ptop" style={{ minHeight: "100svh" }}><div className="in one"><div><h1>Something went wrong on our side</h1><p>Your details weren’t affected. Please try again in a moment.</p><button className="btn" onClick={reset}>Try again</button></div></div></main></div>;
}
