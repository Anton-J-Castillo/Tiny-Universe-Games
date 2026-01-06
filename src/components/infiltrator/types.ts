export type InfiltratorPhase = "HOME" | "LOBBY" | "GAME" | "MEETING" | "RESULT";

export interface InfiltratorPlayer {
  id: string; // User ID or unique session ID
  username: string;
  isHost: boolean;
  role?: "CREW" | "INFILTRATOR";
  isDead: boolean;
  color: string; // Hex color for avatar
  avatarId: number; // 1-8 for sprite selection
  position?: { roomId: string }; // Which room they are in
}

export interface InfiltratorRoom {
  code: string;
  name: string;
  hostId: string;
  host: string;
  status: "LOBBY" | "PLAYING";
  players: InfiltratorPlayer[];
  playerCount: number;
  isPrivate: boolean;
  password?: string;
  settings: {
    impostorCount: number;
    discussionTime: number;
    votingTime: number;
  };
}
