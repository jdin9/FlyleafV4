import type { Metadata } from "next";
import { Designer } from "@/components/designer/Designer";

export const metadata: Metadata = {
  title: "Designer — Flyleaf Frames",
  description: "Design custom covers for your books.",
};

export default function DesignerPage() {
  return <Designer />;
}
