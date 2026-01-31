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

export interface GameRoom<T = Record<string, unknown>, S = string> {
  id: string;
  code: string;
  game_type: string;
  status: S;
  state: T;
  host_id: string;
  phase_ends_at: string | null;
}

export function useSupabaseGame<
  T extends Record<string, unknown> = Record<string, unknown>,
  PM extends Record<string, unknown> = Record<string, unknown>,
  S extends string = "LOBBY" | "PLAYING" | "FINISHED",
>(gameType: string, userId: string, username: string) {
  const [room, setRoom] = useState<GameRoom<T, S> | null>(null);
  const [players, setPlayers] = useState<GamePlayer<PM>[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const globalPresenceRef = useRef<RealtimeChannel | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const inactivityCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Global Presence Tracker
  useEffect(() => {
    const globalChannel = supabase.channel(`global-presence:${gameType}`, {
      config: { presence: { key: userId } },
    });

    globalChannel
      .on("presence", { event: "sync" }, () => {
        const state = globalChannel.presenceState();
        setOnlineCount(Object.keys(state).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await globalChannel.track({
            userId,
            username,
            online_at: new Date().toISOString(),
          });
        }
      });

    globalPresenceRef.current = globalChannel;
    return () => {
      globalChannel.unsubscribe();
    };
  }, [gameType, userId, username]);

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

        let roomData: GameRoom<T, S> | null = existingRoom as GameRoom<
          T,
          S
        > | null;

        if (roomError && roomError.code === "PGRST116") {
          // Room doesn't exist, create it
          const { data: newRoom, error: createError } = await supabase
            .from("game_rooms")
            .insert({
              code: code.toUpperCase(),
              game_type: gameType,
              status: "LOBBY" as S,
              state: {},
              host_id: userId,
            })
            .select("*")
            .single();

          if (createError) throw createError;
          roomData = newRoom as GameRoom<T, S>;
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
              setRoom(payload.new as GameRoom<T, S>);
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
                .order("last_seen_at", { ascending: true });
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
          .order("last_seen_at", { ascending: true });
        if (initialPlayers) setPlayers(initialPlayers as GamePlayer<PM>[]);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "An unknown error occurred",
        );
      }
    },
    [gameType, userId, username],
  );

  const updateRoom = useCallback(
    async (updates: { status?: S; state?: Partial<T> }) => {
      if (!room) return;
      const finalUpdates: { status?: S; state?: T } = {};
      if (updates.status) finalUpdates.status = updates.status;
      if (updates.state) {
        finalUpdates.state = { ...room.state, ...updates.state };
      }

      const { error: updateError } = await supabase
        .from("game_rooms")
        .update(finalUpdates)
        .eq("id", room.id);
      if (updateError) setError(updateError.message);
    },
    [room],
  );

  const updateRoomState = useCallback(
    async (newState: Partial<T>) => {
      await updateRoom({ state: newState });
    },
    [updateRoom],
  );

  const updateRoomStatus = useCallback(
    async (status: S) => {
      await updateRoom({ status });
    },
    [updateRoom],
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

  // Unmount cleanup
  useEffect(() => {
    return () => {
      if (heartbeatIntervalRef.current)
        clearInterval(heartbeatIntervalRef.current);
      if (inactivityCheckIntervalRef.current)
        clearInterval(inactivityCheckIntervalRef.current);
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, []);

  const findOrCreateMatch = useCallback(async () => {
    try {
      // 1. Find the most recently created lobby for this game type
      const { data: lobbies, error: findError } = await supabase
        .from("game_rooms")
        .select("code, id")
        .eq("game_type", gameType)
        .eq("status", "LOBBY")
        .order("id", { ascending: false })
        .limit(20); // Increased limit to find more potential matches

      if (findError) throw findError;

      let joined = false;
      if (lobbies && lobbies.length > 0) {
        // Try to join one that isn't full (exclude current user stale records)
        const tenSecondsAgo = new Date(Date.now() - 10000).toISOString();
        for (const lobby of lobbies) {
          const { count } = await supabase
            .from("game_players")
            .select("*", { count: "exact", head: true })
            .eq("room_id", lobby.id)
            .gt("last_seen_at", tenSecondsAgo)
            .neq("user_id", userId);

          // Join if room has exactly one other active player (perfect match)
          // AND it's not the room the user might already be in (if they are re-matching)
          if (count === 1 && lobby.id !== room?.id) {
            await joinOrCreateRoom(lobby.code);
            joined = true;
            break;
          }
        }

        // If we didn't find a perfect match, try joining any non-full room that isn't ours
        if (!joined) {
          for (const lobby of lobbies) {
            const { count } = await supabase
              .from("game_players")
              .select("*", { count: "exact", head: true })
              .eq("room_id", lobby.id)
              .gt("last_seen_at", tenSecondsAgo)
              .neq("user_id", userId);

            // Allow joining an empty room (count === 0) if it exists (maybe creator dropped)
            // But prefer rooms with 1 player first (handled above)
            if ((count || 0) < 2 && lobby.id !== room?.id) {
              await joinOrCreateRoom(lobby.code);
              joined = true;
              break;
            }
          }
        }
      }

      if (!joined) {
        // Random delay (500-1500ms) to reduce race condition where two players
        // search at exact same time, find nothing, and both create rooms.
        await new Promise((resolve) =>
          setTimeout(resolve, 500 + Math.random() * 1000),
        );

        // Double check one last time before creating?
        // For simplicity, just create. The delay helps significantly.
        const newCode = `${gameType.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
        await joinOrCreateRoom(newCode);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred",
      );
    }
  }, [gameType, userId, joinOrCreateRoom, room?.id]);

  return {
    room,
    players,
    onlineCount,
    error,
    joinOrCreateRoom,
    findOrCreateMatch,
    leaveRoom,
    updateRoom,
    updateRoomState,
    updateRoomStatus,
    setReady,
    setPlayerMetadata,
  } as const;
}
