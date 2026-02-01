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
  rematch_requested_by?: string | null;
  rematch_accepted_by?: string | null;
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
  const roomRef = useRef<GameRoom<T, S> | null>(null);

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
    const currentRoom = room || roomRef.current;
    if (!currentRoom) return;

    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    if (inactivityCheckIntervalRef.current) {
      clearInterval(inactivityCheckIntervalRef.current);
      inactivityCheckIntervalRef.current = null;
    }

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    // Remove player record
    await supabase
      .from("game_players")
      .delete()
      .match({ room_id: currentRoom.id, user_id: userId });

    // Room Cleanup: ONLY delete if the game has actually started or finished.
    // Lobbies should persist even if empty for the "hub" experience.
    const { count } = await supabase
      .from("game_players")
      .select("*", { count: "exact", head: true })
      .eq("room_id", currentRoom.id);

    if (count === 0 && currentRoom.status !== "LOBBY") {
      await supabase.from("game_rooms").delete().eq("id", currentRoom.id);
    }

    setRoom(null);
    roomRef.current = null;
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

        // NEW: If room is empty, reset its state and become host to prevent stale game data
        const { count: activePlayersCount } = await supabase
          .from("game_players")
          .select("*", { count: "exact", head: true })
          .eq("room_id", roomData.id);

        if (activePlayersCount === 0) {
          await supabase
            .from("game_rooms")
            .update({
              status: "LOBBY" as S,
              state: {},
              host_id: userId,
            })
            .eq("id", roomData.id);
          roomData.status = "LOBBY" as S;
          roomData.state = {} as T;
          roomData.host_id = userId;
        }

        setRoom(roomData);
        roomRef.current = roomData;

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
        }, 5000); // Relaxed: 3s -> 5s

        // 5. Inactivity Check & Host Migration (Run by all players to detect dead host)
        inactivityCheckIntervalRef.current = setInterval(async () => {
          const twentySecondsAgo = new Date(Date.now() - 20000).toISOString(); // Relaxed: 10s -> 20s

          // Get latest room and players to check for host health
          const { data: dbRoom } = await supabase
            .from("game_rooms")
            .select("host_id, status")
            .eq("id", roomData!.id)
            .single();

          if (!dbRoom) return;

          // Cleanup inactive players (excluding myself)
          await supabase
            .from("game_players")
            .delete()
            .eq("room_id", roomData!.id)
            .lt("last_seen_at", twentySecondsAgo) // Use relaxed threshold
            .neq("user_id", userId);

          // Refresh players list count to see if room is empty
          const { count: activeCount } = await supabase
            .from("game_players")
            .select("*", { count: "exact", head: true })
            .eq("room_id", roomData!.id);

          if (activeCount === 0 && dbRoom.status !== "LOBBY") {
            await supabase.from("game_rooms").delete().eq("id", roomData!.id);
            if (inactivityCheckIntervalRef.current)
              clearInterval(inactivityCheckIntervalRef.current);
            return;
          }

          // Host Migration: If current host is inactive, promote oldest active player
          const { data: hostPlayer } = await supabase
            .from("game_players")
            .select("last_seen_at")
            .match({ room_id: roomData!.id, user_id: dbRoom.host_id })
            .single();

          if (!hostPlayer || hostPlayer.last_seen_at < twentySecondsAgo) {
            // Find oldest active player to be new host
            const { data: playersList } = await supabase
              .from("game_players")
              .select("user_id")
              .eq("room_id", roomData!.id)
              .gt("last_seen_at", twentySecondsAgo) // Use relaxed threshold
              .order("last_seen_at", { ascending: true })
              .limit(1);

            if (playersList && playersList[0]?.user_id === userId) {
              // I am the new host candidate!
              await supabase
                .from("game_rooms")
                .update({ host_id: userId })
                .eq("id", roomData!.id);

              await supabase
                .from("game_players")
                .update({ is_host: true })
                .match({ room_id: roomData!.id, user_id: userId });
            }
          }
        }, 10000);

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

  const requestRematch = useCallback(async () => {
    if (!room) {
      console.error("[useSupabaseGame] requestRematch: Room is null");
      return;
    }
    console.log(
      "[useSupabaseGame] requestRematch: Sending request into state for room",
      room.id,
    );

    const newState = {
      ...(room.state || {}),
      rematch_requested_by: userId,
      rematch_accepted_by: null,
    };

    const { error } = await supabase
      .from("game_rooms")
      .update({ state: newState })
      .eq("id", room.id);

    if (error) {
      console.error("[useSupabaseGame] requestRematch error:", error);
    } else {
      console.log("[useSupabaseGame] requestRematch: Success");
    }
  }, [room, userId]);

  const acceptRematch = useCallback(async () => {
    if (!room) {
      console.error("[useSupabaseGame] acceptRematch: Room is null");
      return;
    }
    console.log(
      "[useSupabaseGame] acceptRematch: Sending acceptance into state for room",
      room.id,
    );

    const newState = {
      ...(room.state || {}),
      rematch_accepted_by: userId,
    };

    const { error } = await supabase
      .from("game_rooms")
      .update({ state: newState })
      .eq("id", room.id);

    if (error) {
      console.error("[useSupabaseGame] acceptRematch error:", error);
    } else {
      console.log("[useSupabaseGame] acceptRematch: Success");
    }
  }, [room, userId]);

  const declineRematch = useCallback(async () => {
    if (!room) return;
    console.log(
      "[useSupabaseGame] declineRematch: Sending decline (clearing state rematch fields)",
    );

    const newState = {
      ...(room.state || {}),
      rematch_requested_by: null,
      rematch_accepted_by: null,
    };

    const { error } = await supabase
      .from("game_rooms")
      .update({ state: newState })
      .eq("id", room.id);

    if (error) {
      console.error("[useSupabaseGame] declineRematch error:", error);
    }
  }, [room]);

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
      // Attempt to leave room cleanly
      if (roomRef.current) {
        const roomId = roomRef.current.id;
        // We use a fire-and-forget delete here since we're unmounting
        supabase
          .from("game_players")
          .delete()
          .match({ room_id: roomId, user_id: userId })
          .then(() => {
            // If it was a started game and now empty, delete room
            supabase
              .from("game_players")
              .select("*", { count: "exact", head: true })
              .eq("room_id", roomId)
              .then(({ count }) => {
                if (count === 0) {
                  // Note: We can't easily check status here without re-fetching
                }
              });
          });
      }

      if (heartbeatIntervalRef.current)
        clearInterval(heartbeatIntervalRef.current);
      if (inactivityCheckIntervalRef.current)
        clearInterval(inactivityCheckIntervalRef.current);
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, [userId]);

  const findOrCreateMatch = useCallback(
    async (maxPlayers: number = 2) => {
      try {
        const activeThreshold = () => new Date(Date.now() - 7000).toISOString();

        const searchLobbies = async () => {
          const { data: lobbies } = await supabase
            .from("game_rooms")
            .select("code, id, host_id")
            .eq("game_type", gameType)
            .eq("status", "LOBBY")
            .order("id", { ascending: false })
            .limit(20);

          if (!lobbies || lobbies.length === 0) return null;

          // Get player counts for all candidate rooms in one go
          const lobbyIds = lobbies.map((l) => l.id);
          const { data: allPlayers } = await supabase
            .from("game_players")
            .select("room_id, user_id, last_seen_at")
            .in("room_id", lobbyIds)
            .gt("last_seen_at", activeThreshold());

          if (!allPlayers) return null;

          // Organize counts and check host validity
          const statsMap: Record<
            string,
            { count: number; hostActive: boolean }
          > = {};
          allPlayers.forEach((p) => {
            if (!statsMap[p.room_id])
              statsMap[p.room_id] = { count: 0, hostActive: false };
            statsMap[p.room_id].count++;

            // Check if this player is the host for their room
            const lobby = lobbies.find((l) => l.id === p.room_id);
            if (lobby && p.user_id === lobby.host_id) {
              statsMap[p.room_id].hostActive = true;
            }
          });

          const sortedLobbies = lobbies
            .map((l) => ({
              ...l,
              playerCount: statsMap[l.id]?.count || 0,
              hostActive: statsMap[l.id]?.hostActive || false,
            }))
            .filter(
              (l) =>
                l.hostActive && // Must have active host
                l.playerCount < maxPlayers && // Must not be full
                l.id !== room?.id, // Don't return current room
            )
            .sort((a, b) => b.playerCount - a.playerCount); // Prefer fuller rooms

          return sortedLobbies.length > 0 ? sortedLobbies[0].code : null;
        };

        // 1. Initial Search
        let matchCode = await searchLobbies();

        if (!matchCode) {
          // 2. Wait a bit to let other concurrent creations/joins settle
          await new Promise((resolve) =>
            setTimeout(resolve, 500 + Math.random() * 1000),
          );
          // 3. Double Check
          matchCode = await searchLobbies();
        }

        if (matchCode) {
          await joinOrCreateRoom(matchCode);
        } else {
          // 4. Create new room if still nothing
          const newCode = `${gameType.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
          await joinOrCreateRoom(newCode);
        }
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "An unknown error occurred",
        );
      }
    },
    [gameType, joinOrCreateRoom, room?.id],
  );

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
    requestRematch,
    acceptRematch,
    declineRematch,
  } as const;
}
