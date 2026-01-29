import DrawItGame from "@/components/draw-it/DrawItGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Draw It | Tiny Universe Games",
  description:
    "Challenge your friends in a real-time drawing and guessing battle!",
};

export default function DrawItPage() {
  return <DrawItGame />;
}
