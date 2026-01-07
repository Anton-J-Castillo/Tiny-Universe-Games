import { RoomName, InfiltratorTask } from "./types";

export const TASK_POOL: {
  name: string;
  room: RoomName;
  type:
    | "progress"
    | "wires"
    | "reaction"
    | "instructed"
    | "scrub"
    | "auth"
    | "word_match";
}[] = [
  { name: "Decrypt Comms Data", room: "Bridge", type: "word_match" },
  { name: "Inventory Log Link", room: "Storage", type: "word_match" },
  { name: "Sync Database Fragments", room: "Electrical", type: "word_match" },
  { name: "Translate Alien Script", room: "Main Hall", type: "word_match" },
  { name: "Authorize Nav-Computer", room: "Bridge", type: "auth" },
  { name: "Verify Star Charts", room: "Bridge", type: "progress" },
  { name: "Realign Warp Coils", room: "Engine", type: "wires" },
  { name: "Flush Plasma Manifold", room: "Engine", type: "progress" },
  { name: "Scan Vital Signs", room: "Medbay", type: "progress" },
  { name: "Inspect Sample 042", room: "Medbay", type: "instructed" },
  { name: "Authorize Medical Access", room: "Medbay", type: "auth" },
  { name: "Empty Trash Shute", room: "Cafeteria", type: "progress" },
  { name: "Clean Food Synthesizer", room: "Cafeteria", type: "instructed" },
  { name: "Fix Short Circuit", room: "Electrical", type: "wires" },
  { name: "Download Data Logs", room: "Electrical", type: "progress" },
  { name: "Organize Fuel Pellets", room: "Storage", type: "instructed" },
  { name: "Authorize Cargo Manifest", room: "Storage", type: "auth" },
  { name: "Polish Ship Insignia", room: "Main Hall", type: "scrub" },
  { name: "Secure Bulkhead", room: "Main Hall", type: "instructed" },
  { name: "Connect Logic Gates", room: "Electrical", type: "wires" },
  { name: "Defense Calibration", room: "Bridge", type: "reaction" },
  { name: "Engine Stabilization", room: "Engine", type: "reaction" },
];

export function getRandomTasks(count: number): InfiltratorTask[] {
  const shuffled = [...TASK_POOL].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count).map((t, idx) => ({
    id: `${t.room}-${idx}-${Math.random().toString(36).substr(2, 5)}`,
    name: t.name,
    room: t.room,
    completed: false,
    type: t.type,
  }));
}
