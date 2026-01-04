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
    const scoreData: Record<string, unknown> = {
      user_id: userId,
      username: username,
      guesses: guesses,
      day_key: dayKey,
      completed_at: new Date().toISOString(),
      points: points,
    };

    const { error } = await supabase
      .from("wordle_scores")
      .upsert(scoreData, { onConflict: "user_id,day_key" });

    if (error) {
      console.error("Supabase Daily Score Error:", error);
      const errorMsg =
        error.message ||
        (typeof error === "string" ? error : JSON.stringify(error));
      return { error: errorMsg };
    }
    return { error: null };
  } else {
    // Endless: Increment total points and total words guessed
    const { error } = await supabase.rpc("increment_endless_score", {
      u_id: userId,
      u_name: username,
      pts: points,
    });
    return { error: error ? error.message || JSON.stringify(error) : null };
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
