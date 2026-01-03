import ConnectFourGame from "@/components/connectfour/ConnectFourGame";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Connect Four | Tiny Universe Games",
  description: "Play Connect Four against a computer or battle friends online.",
};

export default function ConnectFourPage() {
  return (
    <main className="min-h-screen bg-nexus-dark">
      <Navbar />
      <div className="py-12 sm:py-20 lg:py-24">
        <ConnectFourGame />
      </div>
    </main>
  );
}
