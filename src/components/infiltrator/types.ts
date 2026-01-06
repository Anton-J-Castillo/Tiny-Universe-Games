export type InfiltratorPhase =
  | "HOME"
  | "LOBBY"
  | "PLAYING"
  | "MEETING"
  | "RESULT";

export type RoomName =
  | "Bridge"
  | "Engine"
  | "Medbay"
  | "Cafeteria"
  | "Electrical"
  | "Storage"
  | "Main Hall";

export type InfiltratorRole =
  | "INFILTRATOR"
  | "ASSASSIN"
  | "SHERIFF"
  | "SEER"
  | "DOCTOR"
  | "DETECTIVE"
  | "CREW";

export type GameSubPhase = "TASKS" | "LIGHTS_OUT";

export interface InfiltratorTask {
  id: string;
  name: string;
  room: RoomName;
  completed: boolean;
  type: "progress" | "wires" | "reaction" | "instructed" | "scrub" | "auth";
}

export interface MovementLog {
  playerId: string;
  room: RoomName;
  timestamp: string; // ISO string
}

export interface InfiltratorPlayer {
  id: string; // User ID
  username: string;
  isHost: boolean;
  role: InfiltratorRole;
  isDead: boolean;
  color: string;
  avatarId: number;
  currentRoom: RoomName;
  tasks: InfiltratorTask[];
  // Role specific states
  hasUsedAbilityThisPhase: boolean;
  hasUsedOneTimeAbility: boolean;
  protectedBy?: string; // Player ID
  isRevealed?: boolean;
}

export interface InfiltratorRoom {
  code: string;
  name: string;
  hostId: string;
  status: "LOBBY" | "PLAYING" | "DISCUSSION" | "VOTING" | "ENDED";
  subPhase: GameSubPhase;
  phaseTimer: number; // Countdown for TASKS or LIGHTS_OUT
  players: InfiltratorPlayer[];
  playerCount: number;
  isPrivate: boolean;
  settings: {
    impostorCount: number;
    discussionTime: number;
    votingTime: number;
    tasksTime: number;
    lightsOutTime: number;
  };
  movementLogs: MovementLog[];
  lastKillOutcome?: {
    victimId: string;
    wasProtected: boolean;
    killerId: string;
  };
}

export interface InfiltratorNotification {
  id: string;
  type: "NOTE" | "ALERT";
  message: string;
  senderId?: string;
  isDropped?: boolean;
}

export interface NoteEventPayload {
  senderId: string;
  targetId: string;
  message: string;
  isDropped: boolean;
  roomName: RoomName;
}
