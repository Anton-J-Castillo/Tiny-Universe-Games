import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";

export interface GamePlayer<PM = Record<string, unknown>> {
  user_id: string;
  username: string;
  is_host: boolean;
  is_ready: boolean;
  last_seen_at: string;
  metadata: PM;
}

export interface GameRoom<T = Record<string, unknown>> {
  id: string;
  code: string;
  game_type: string;
  status: "LOBBY" | "PLAYING" | "FINISHED";
  state: T;
  host_id: string;
  phase_ends_at: string | null;
}

export function useSupabaseGame<
  T extends Record<string, unknown> = Record<string, unknown>,
  PM extends Record<string, unknown> = Record<string, unknown>,
>(gameType: string, userId: string, username: string) {
  const [room, setRoom] = useState<GameRoom<T> | null>(null);
  const [players, setPlayers] = useState<GamePlayer<PM>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const inactivityCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const leaveRoom = useCallback(async () => {
    if (!room) return;

    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }
    if (inactivityCheckIntervalRef.current) {
      clearInterval(inactivityCheckIntervalRef.current);
    }

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    // Remove player record
    await supabase
      .from("game_players")
      .delete()
      .match({ room_id: room.id, user_id: userId });

    setRoom(null);
    setPlayers([]);
  }, [room, userId]);

  const joinOrCreateRoom = useCallback(
    async (code: string) => {
      try {
        // 1. Get or Create Room
        const { data: existingRoom, error: roomError } = await supabase
          .from("game_rooms")
          .select("*")
          .eq("code", code.toUpperCase())
          .eq("game_type", gameType)
          .single();

        let roomData: GameRoom<T> | null = existingRoom as GameRoom<T> | null;

        if (roomError && roomError.code === "PGRST116") {
          // Room doesn't exist, create it
          const { data: newRoom, error: createError } = await supabase
            .from("game_rooms")
            .insert({
              code: code.toUpperCase(),
              game_type: gameType,
              status: "LOBBY",
              state: {},
              host_id: userId,
            })
            .select("*")
            .single();

          if (createError) throw createError;
          roomData = newRoom as GameRoom<T>;
        } else if (roomError) {
          throw roomError;
        }

        if (!roomData) throw new Error("Could not load or create room");
        setRoom(roomData);

        // 2. Add/Update Player
        const { error: playerError } = await supabase
          .from("game_players")
          .upsert(
            {
              room_id: roomData.id,
              user_id: userId,
              username,
              is_host: roomData.host_id === userId,
              last_seen_at: new Date().toISOString(),
            },
            { onConflict: "room_id,user_id" },
          );

        if (playerError) throw playerError;

        // 3. Subscribe to Realtime
        const channel = supabase
          .channel(`game:${roomData.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "game_rooms",
              filter: `id=eq.${roomData.id}`,
            },
            (payload) => {
              setRoom(payload.new as GameRoom<T>);
            },
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "game_players",
              filter: `room_id=eq.${roomData.id}`,
            },
            async () => {
              // Refresh players list
              const { data: activePlayers } = await supabase
                .from("game_players")
                .select("*")
                .eq("room_id", roomData!.id)
                .order("created_at", { ascending: true });
              if (activePlayers) setPlayers(activePlayers as GamePlayer<PM>[]);
            },
          )
          .subscribe();

        channelRef.current = channel;

        // 4. Start Heartbeat
        heartbeatIntervalRef.current = setInterval(async () => {
          await supabase
            .from("game_players")
            .update({ last_seen_at: new Date().toISOString() })
            .match({ room_id: roomData!.id, user_id: userId });
        }, 5000);

        // 5. Host Migration & Inactivity Check (Host only)
        if (roomData.host_id === userId) {
          inactivityCheckIntervalRef.current = setInterval(async () => {
            const fiveSecondsAgo = new Date(Date.now() - 15000).toISOString();

            // Delete inactive players
            await supabase
              .from("game_players")
              .delete()
              .eq("room_id", roomData!.id)
              .lt("last_seen_at", fiveSecondsAgo);
          }, 10000);
        }

        // Initial players load
        const { data: initialPlayers } = await supabase
          .from("game_players")
          .select("*")
          .eq("room_id", roomData.id)
          .order("created_at", { ascending: true });
        if (initialPlayers) setPlayers(initialPlayers as GamePlayer<PM>[]);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "An unknown error occurred",
        );
      }
    },
    [gameType, userId, username],
  );

  const updateRoomState = useCallback(
    async (newState: Partial<T>) => {
      if (!room) return;
      const { error: updateError } = await supabase
        .from("game_rooms")
        .update({ state: { ...room.state, ...newState } })
        .eq("id", room.id);
      if (updateError) setError(updateError.message);
    },
    [room],
  );

  const updateRoomStatus = useCallback(
    async (status: GameRoom["status"]) => {
      if (!room) return;
      await supabase.from("game_rooms").update({ status }).eq("id", room.id);
    },
    [room],
  );

  const setReady = useCallback(
    async (isReady: boolean) => {
      if (!room) return;
      await supabase
        .from("game_players")
        .update({ is_ready: isReady })
        .match({ room_id: room.id, user_id: userId });
    },
    [room, userId],
  );

  const setPlayerMetadata = useCallback(
    async (metadata: Partial<PM>) => {
      if (!room) return;

      const { data: currentP } = await supabase
        .from("game_players")
        .select("metadata")
        .match({ room_id: room.id, user_id: userId })
        .single();

      const newMetadata =
        typeof metadata === "object" && metadata !== null
          ? {
              ...((currentP?.metadata as Record<string, unknown>) || {}),
              ...metadata,
            }
          : metadata;

      await supabase
        .from("game_players")
        .update({ metadata: newMetadata })
        .match({ room_id: room.id, user_id: userId });
    },
    [room, userId],
  );

  // Monitor room for host changes
  useEffect(() => {
    if (room && players.length > 0) {
      const activeHost = players.find((p) => p.user_id === room.host_id);
      if (!activeHost) {
        // Host is gone! Oldest player becomes new host.
        const newHost = players[0];
        if (newHost && newHost.user_id === userId) {
          // I am the new host!
          supabase
            .from("game_rooms")
            .update({ host_id: userId })
            .eq("id", room.id)
            .then(() => {
              supabase
                .from("game_players")
                .update({ is_host: true })
                .match({ room_id: room.id, user_id: userId });
            });
        }
      }
    }
  }, [room, players, userId]);

  return {
    room,
    players,
    error,
    joinOrCreateRoom,
    leaveRoom,
    updateRoomState,
    updateRoomStatus,
    setReady,
    setPlayerMetadata,
  };
}
