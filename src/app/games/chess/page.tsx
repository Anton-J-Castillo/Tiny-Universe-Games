import ChessGame from "@/components/chess/ChessGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chess | Tiny Universe Games",
  description: "The Battle of Kings. A Game for Sages.",
};

export default function ChessPage() {
  return (
    <main className="min-h-screen bg-nexus-dark">
      <ChessGame />
    </main>
  );
}
