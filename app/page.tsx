import Landing from "@/components/Landing";

// Root always shows the public landing page, logged in or out.
// The check app lives at /check (auth-protected).
export default function HomePage() {
  return <Landing />;
}
