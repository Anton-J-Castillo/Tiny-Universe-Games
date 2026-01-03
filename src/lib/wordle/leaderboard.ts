import { supabase } from "@/lib/supabase";

export interface WordleScore {
  username: string;
  guesses?: number;
  points?: number;
  completed_at?: string;
}

export async function submitWordleScore(
  userId: string,
  username: string,
  guesses: number,
  mode: "daily" | "endless"
) {
  const dayKey = mode === "daily" ? new Date().toDateString() : "endless-total";

  // Scoring: Fewest guesses is better (points = 7 - guesses)
  const points = Math.max(1, 7 - guesses);

  if (mode === "daily") {
    const { error } = await supabase.from("wordle_scores").upsert(
      {
        user_id: userId,
        username: username,
        guesses: guesses,
        points: points,
        day_key: dayKey,
      },
      {
        onConflict: "user_id,day_key",
      }
    );
    return { error };
  } else {
    // Endless: Increment total points and total words guessed
    // We'll use a separate table or a special entry for endless
    const { error } = await supabase.rpc("increment_endless_score", {
      u_id: userId,
      u_name: username,
      pts: points,
    });
    return { error };
  }
}

export async function getLeaderboard(mode: "daily" | "endless") {
  if (mode === "daily") {
    const dayKey = new Date().toDateString();
    const { data, error } = await supabase
      .from("wordle_scores")
      .select("username, guesses, completed_at")
      .eq("day_key", dayKey)
      .order("guesses", { ascending: true })
      .order("completed_at", { ascending: true })
      .limit(10);
    return { data: data as WordleScore[] | null, error };
  } else {
    // Fetch top endless players
    const { data, error } = await supabase
      .from("wordle_endless_scores")
      .select("username, total_points")
      .order("total_points", { ascending: false })
      .limit(10);

    // Map total_points to points for the UI
    const mappedData = data?.map((row) => ({
      username: row.username,
      points: row.total_points,
    }));

    return { data: mappedData as WordleScore[] | null, error };
  }
}
