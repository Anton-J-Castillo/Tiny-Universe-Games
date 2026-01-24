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
  | "SHAMAN"
  | "WITCH"
  | "DETECTIVE"
  | "JESTER"
  | "CREW";

export type GameSubPhase = "TASKS" | "LIGHTS_OUT";

export interface InfiltratorTask {
  id: string;
  name: string;
  room: RoomName;
  completed: boolean;
  type:
    | "progress"
    | "wires"
    | "reaction"
    | "instructed"
    | "scrub"
    | "auth"
    | "word_match";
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
  spellTargetId?: string; // For Shaman
  witchBlockTargetId?: string; // For Witch
  isWitchBlocked?: boolean; // Temporary state for a phase
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface InfiltratorRoom {
  code: string;
  name: string;
  hostId: string;
  hostName?: string;
  status: "LOBBY" | "PLAYING" | "MEETING" | "DISCUSSION" | "VOTING" | "ENDED";
  subPhase: GameSubPhase;
  phaseTimer: number; // Countdown for TASKS or LIGHTS_OUT
  players: InfiltratorPlayer[];
  playerCount: number;
  totalTasks: number;
  tasksNeeded: number;
  readyPlayers: string[];
  isPrivate: boolean;
  settings: InfiltratorSettings;
  movementLogs: MovementLog[];
  lastKillOutcome?: {
    victimId: string;
    wasProtected: boolean;
    killerId: string;
  };
  messages: ChatMessage[];
  votes: Record<string, string>;
  assignments?: Record<
    string,
    { role: InfiltratorRole; tasks: InfiltratorTask[] }
  >;
}

export interface InfiltratorSettings {
  impostorCount: number;
  discussionTime: number;
  votingTime: number;
  tasksTime: number;
  lightsOutTime: number;
  forcedRoles?: Record<string, InfiltratorRole>;
}

export interface InfiltratorNotification {
  id: string;
  type: "NOTE" | "ALERT" | "SYSTEM";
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
