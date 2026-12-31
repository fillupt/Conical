import { createFileRoute } from "@tanstack/react-router";
import { Phoropter } from "@/components/phoropter";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Phoropter />;
}
