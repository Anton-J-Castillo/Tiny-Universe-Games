import PoolGame from "@/components/pool/PoolGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "8 Ball Pool | Tiny Universe",
  description:
    "Master the angles and command the cloth in this realistic 2D 8 Ball Pool experience.",
};

export default function PoolPage() {
  return (
    <main className="min-h-screen bg-nexus-dark">
      <PoolGame />
    </main>
  );
}
