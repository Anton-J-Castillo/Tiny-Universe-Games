"use client";

import { useCallback, useEffect, useState } from "react";
import { HangmanDrawing } from "./HangmanDrawing";
import { WordDisplay } from "./WordDisplay";
import { Keyboard } from "./Keyboard";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import { motion, AnimatePresence } from "framer-motion";

type WordItem = {
  word: string;
  category: string;
};

type GameMode = "SOLO" | "ONLINE" | null;
type Role = "maker" | "guesser" | null;

const WORDS: WordItem[] = [
  // Roblox Games
  { word: "adopt me", category: "Roblox Game" },
  { word: "brookhaven", category: "Roblox Game" },
  { word: "bloxburg", category: "Roblox Game" },
  { word: "jailbreak", category: "Roblox Game" },
  { word: "murder mystery", category: "Roblox Game" },
  { word: "royale high", category: "Roblox Game" },
  { word: "piggy", category: "Roblox Game" },
  { word: "meepcity", category: "Roblox Game" },
  { word: "bedwars", category: "Roblox Game" },
  { word: "pet simulator", category: "Roblox Game" },
  { word: "tower of hell", category: "Roblox Game" },
  { word: "arsenal", category: "Roblox Game" },
  { word: "doors", category: "Roblox Game" },
  { word: "bee swarm simulator", category: "Roblox Game" },
  { word: "natural disaster survival", category: "Roblox Game" },

  // Video Games
  { word: "minecraft", category: "Video Game" },
  { word: "fortnite", category: "Video Game" },
  { word: "grand theft auto", category: "Video Game" },
  { word: "call of duty", category: "Video Game" },
  { word: "super mario", category: "Video Game" },
  { word: "zelda", category: "Video Game" },
  { word: "among us", category: "Video Game" },
  { word: "league of legends", category: "Video Game" },
  { word: "valorant", category: "Video Game" },
  { word: "overwatch", category: "Video Game" },
  { word: "elden ring", category: "Video Game" },
  { word: "cyberpunk", category: "Video Game" },
  { word: "roblox", category: "Video Game" },
  { word: "genshin impact", category: "Video Game" },
  { word: "stardew valley", category: "Video Game" },
  { word: "rocket league", category: "Video Game" },

  // Sports
  { word: "basketball", category: "Sport" },
  { word: "soccer", category: "Sport" },
  { word: "football", category: "Sport" },
  { word: "baseball", category: "Sport" },
  { word: "tennis", category: "Sport" },
  { word: "volleyball", category: "Sport" },
  { word: "hockey", category: "Sport" },
  { word: "cricket", category: "Sport" },
  { word: "rugby", category: "Sport" },
  { word: "golf", category: "Sport" },
  { word: "badminton", category: "Sport" },
  { word: "swimming", category: "Sport" },
  { word: "skateboarding", category: "Sport" },
  { word: "boxing", category: "Sport" },

  // Countries
  { word: "united states", category: "Country" },
  { word: "united kingdom", category: "Country" },
  { word: "australia", category: "Country" },
  { word: "canada", category: "Country" },
  { word: "germany", category: "Country" },
  { word: "france", category: "Country" },
  { word: "japan", category: "Country" },
  { word: "brazil", category: "Country" },
  { word: "south africa", category: "Country" },
  { word: "italy", category: "Country" },
  { word: "switzerland", category: "Country" },
  { word: "argentina", category: "Country" },
  { word: "mexico", category: "Country" },
  { word: "thailand", category: "Country" },

  // Animals
  { word: "elephant", category: "Animal" },
  { word: "giraffe", category: "Animal" },
  { word: "kangaroo", category: "Animal" },
  { word: "platypus", category: "Animal" },
  { word: "chimpanzee", category: "Animal" },
  { word: "crocodile", category: "Animal" },
  { word: "penguin", category: "Animal" },
  { word: "hippopotamus", category: "Animal" },
  { word: "leopard", category: "Animal" },
  { word: "octopus", category: "Animal" },
  { word: "dolphin", category: "Animal" },
  { word: "jellyfish", category: "Animal" },

  // Movies
  { word: "star wars", category: "Movie" },
  { word: "the godfather", category: "Movie" },
  { word: "pulp fiction", category: "Movie" },
  { word: "inception", category: "Movie" },
  { word: "the matrix", category: "Movie" },
  { word: "jurassic park", category: "Movie" },
  { word: "avengers endgame", category: "Movie" },
  { word: "interstellar", category: "Movie" },
  { word: "parasite", category: "Movie" },
  { word: "the dark knight", category: "Movie" },
  { word: "titanic", category: "Movie" },

  // Anime
  { word: "naruto", category: "Anime" },
  { word: "one piece", category: "Anime" },
  { word: "attack on titan", category: "Anime" },
  { word: "demon slayer", category: "Anime" },
  { word: "dragon ball z", category: "Anime" },
  { word: "death note", category: "Anime" },
  { word: "my hero academia", category: "Anime" },
  { word: "jujutsu kaisen", category: "Anime" },
  { word: "fullmetal alchemist", category: "Anime" },
  { word: "hunter x hunter", category: "Anime" },
  { word: "chainsaw man", category: "Anime" },
  { word: "a silent voice", category: "Anime" },
  { word: "one punch man", category: "Anime" },

  // Complex Words
  { word: "extraordinary", category: "Complex Word" },
  { word: "phenomenon", category: "Complex Word" },
  { word: "revolutionary", category: "Complex Word" },
  { word: "misunderstanding", category: "Complex Word" },
  { word: "communication", category: "Complex Word" },
  { word: "unbelievable", category: "Complex Word" },
  { word: "architecture", category: "Complex Word" },
  { word: "transportation", category: "Complex Word" },
  { word: "intelligence", category: "Complex Word" },
  { word: "development", category: "Complex Word" },
  { word: "congratulations", category: "Complex Word" },
  { word: "opportunity", category: "Complex Word" },
  { word: "perspective", category: "Complex Word" },

  // Programming
  { word: "javascript", category: "Programming" },
  { word: "python", category: "Programming" },
  { word: "typescript", category: "Programming" },
  { word: "react framework", category: "Programming" },
  { word: "web development", category: "Programming" },
  { word: "artificial intelligence", category: "Programming" },
  { word: "database system", category: "Programming" },
  { word: "server side", category: "Programming" },
  { word: "algorithm", category: "Programming" },
  { word: "cybersecurity", category: "Programming" },

  // Fruits
  { word: "pomegranate", category: "Fruit" },
  { word: "dragonfruit", category: "Fruit" },
  { word: "strawberry", category: "Fruit" },
  { word: "watermelon", category: "Fruit" },
  { word: "pineapple", category: "Fruit" },
  { word: "blueberry", category: "Fruit" },
  { word: "raspberry", category: "Fruit" },
  { word: "avocado", category: "Fruit" },
  { word: "coconut", category: "Fruit" },
  { word: "mango", category: "Fruit" },
  { word: "kiwi", category: "Fruit" },
  { word: "blackberry", category: "Fruit" },

  // Dishes
  { word: "spaghetti carbonara", category: "Dish" },
  { word: "beef wellington", category: "Dish" },
  { word: "sushi roll", category: "Dish" },
  { word: "fish and chips", category: "Dish" },
  { word: "chicken curry", category: "Dish" },
  { word: "hamburger", category: "Dish" },
  { word: "pizza margherita", category: "Dish" },
  { word: "lasagna", category: "Dish" },
  { word: "caesar salad", category: "Dish" },
  { word: "ramen", category: "Dish" },
  { word: "pad thai", category: "Dish" },

  // Board Games
  { word: "monopoly", category: "Board Game" },
  { word: "scrabble", category: "Board Game" },
  { word: "catan", category: "Board Game" },
  { word: "chess", category: "Board Game" },
  { word: "checkers", category: "Board Game" },
  { word: "battleship", category: "Board Game" },
  { word: "clue", category: "Board Game" },
  { word: "risk", category: "Board Game" },
  { word: "ticket to ride", category: "Board Game" },
  { word: "candy land", category: "Board Game" },
  { word: "dungeons and dragons", category: "Board Game" },

  // Mythology
  { word: "zeus", category: "Mythology" },
  { word: "poseidon", category: "Mythology" },
  { word: "hercules", category: "Mythology" },
  { word: "medusa", category: "Mythology" },
  { word: "minotaur", category: "Mythology" },
  { word: "odin", category: "Mythology" },
  { word: "thor", category: "Mythology" },
  { word: "anubis", category: "Mythology" },
  { word: "phoenix", category: "Mythology" },
  { word: "centaur", category: "Mythology" },

  // NBA Teams
  { word: "lakers", category: "NBA Team" },
  { word: "warriors", category: "NBA Team" },
  { word: "bulls", category: "NBA Team" },
  { word: "celtics", category: "NBA Team" },
  { word: "heat", category: "NBA Team" },
  { word: "knicks", category: "NBA Team" },
  { word: "nets", category: "NBA Team" },
  { word: "bucks", category: "NBA Team" },
  { word: "suns", category: "NBA Team" },
  { word: "jazz", category: "NBA Team" },
  { word: "mavericks", category: "NBA Team" },
  { word: "nuggets", category: "NBA Team" },

  // Car Brands
  { word: "lamborghini", category: "Car Brand" },
  { word: "ferrari", category: "Car Brand" },
  { word: "porsche", category: "Car Brand" },
  { word: "mercedes benz", category: "Car Brand" },
  { word: "bmw", category: "Car Brand" },
  { word: "audi", category: "Car Brand" },
  { word: "toyota", category: "Car Brand" },
  { word: "honda", category: "Car Brand" },
  { word: "ford", category: "Car Brand" },
  { word: "chevrolet", category: "Car Brand" },
  { word: "bugatti", category: "Car Brand" },
  { word: "mclaren", category: "Car Brand" },

  // Companies
  { word: "microsoft", category: "Company" },
  { word: "google", category: "Company" },
  { word: "apple", category: "Company" },
  { word: "amazon", category: "Company" },
  { word: "facebook", category: "Company" },
  { word: "netflix", category: "Company" },
  { word: "disney", category: "Company" },
  { word: "tesla", category: "Company" },
  { word: "cocacola", category: "Company" },
  { word: "nike", category: "Company" },
  { word: "samsung", category: "Company" },
  { word: "spacex", category: "Company" },

  // Superheroes
  { word: "spiderman", category: "Superhero" },
  { word: "batman", category: "Superhero" },
  { word: "superman", category: "Superhero" },
  { word: "wonder woman", category: "Superhero" },
  { word: "iron man", category: "Superhero" },
  { word: "captain america", category: "Superhero" },
  { word: "black panther", category: "Superhero" },
  { word: "wolverine", category: "Superhero" },
  { word: "deadpool", category: "Superhero" },
  { word: "the flash", category: "Superhero" },

  // Long Words (Super Long)
  { word: "pneumoultramicroscopicosilicovolcaniosis", category: "Long Word" },
  { word: "supercalifragilisticexpialidocious", category: "Long Word" },
  { word: "antidisestablishmentarianism", category: "Long Word" },
  { word: "hippopotomonstrosesquippedaliophobia", category: "Long Word" },
  { word: "floccinaucinihilipilification", category: "Long Word" },
  { word: "pseudopseudohypoparathyroidism", category: "Long Word" },
  { word: "incomprehensibilities", category: "Long Word" },
];

export default function HangmanGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [mode, setMode] = useState<GameMode>(null);
  const [isHub, setIsHub] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [gameId, setGameId] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<Role>(null);
  const [opponentName, setOpponentName] = useState("");
  const [amIReady, setAmIReady] = useState(false);
  const [isOpponentReady, setIsOpponentReady] = useState(false);

  const [currentWord, setCurrentWord] = useState<WordItem>(() => {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
  });

  const [guessedLetters, setGuessedLetters] = useState<string[]>([]);
  const [customWord, setCustomWord] = useState("");
  const [customCategory, setCustomCategory] = useState("Custom Word");
  const [isMakerReady, setIsMakerReady] = useState(false);

  const supabaseMissing =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const incorrectLetters = guessedLetters.filter(
    (letter) => !currentWord.word.includes(letter)
  );

  const isLoser = incorrectLetters.length >= 6;
  const isWinner = currentWord.word
    .split("")
    .every((letter) => letter === " " || guessedLetters.includes(letter));

  const addGuessedLetter = useCallback(
    (letter: string) => {
      if (guessedLetters.includes(letter) || isLoser || isWinner) return;

      if (mode === "ONLINE" && myRole !== "guesser") return;

      if (mode === "ONLINE" && gameId) {
        supabase.channel(gameId).send({
          type: "broadcast",
          event: "guess",
          payload: { letter },
        });
      }

      setGuessedLetters((current) => [...current, letter]);
    },
    [guessedLetters, isLoser, isWinner, mode, myRole, gameId]
  );

  const submitCustomWord = useCallback(() => {
    if (!customWord.trim() || !gameId) return;

    const wordItem = {
      word: customWord.toLowerCase().trim(),
      category: customCategory,
    };
    setCurrentWord(wordItem);
    setIsMakerReady(true);

    supabase.channel(gameId).send({
      type: "broadcast",
      event: "init_word",
      payload: { wordItem },
    });
  }, [customWord, customCategory, gameId]);

  const resetGameLocally = useCallback(() => {
    setGuessedLetters([]);
    setIsMakerReady(false);
    setCustomWord("");
    setCustomCategory("Custom Word");
    setAmIReady(false);
    setIsOpponentReady(false);
    if (mode === "SOLO") {
      setCurrentWord(WORDS[Math.floor(Math.random() * WORDS.length)]);
    }
  }, [mode]);

  const resetGame = useCallback(() => {
    if (mode !== "ONLINE") {
      resetGameLocally();
      return;
    }

    if (gameId && mode === "ONLINE" && !supabaseMissing) {
      setAmIReady(true);
      supabase
        .channel(gameId)
        .send({
          type: "broadcast",
          event: "rematch_ready",
          payload: { username },
        });
    }
  }, [gameId, mode, resetGameLocally, supabaseMissing, username]);

  const [onlinePlayers, setOnlinePlayers] = useState(0);

  // Presence Tracking
  useEffect(() => {
    if (supabaseMissing) return;

    const channel = supabase.channel("hangman-global", {
      config: { presence: { key: username || "anonymous" } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOnlinePlayers(Object.keys(state).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, username]);

  // Online Listeners
  useEffect(() => {
    if (mode !== "ONLINE" || !gameId || supabaseMissing) return;

    const channel = supabase.channel(gameId);

    channel
      .on("broadcast", { event: "init_word" }, ({ payload }) => {
        setCurrentWord(payload.wordItem);
        setIsMakerReady(true);
      })
      .on("broadcast", { event: "guess" }, ({ payload }) => {
        setGuessedLetters((curr) => [...curr, payload.letter]);
      })
      .on("broadcast", { event: "reset" }, () => {
        resetGameLocally();
      })
      .on("broadcast", { event: "rematch_ready" }, ({ payload }) => {
        if (payload.username !== username) {
          setIsOpponentReady(true);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mode, gameId, supabaseMissing, resetGameLocally, username]);

  // Handle mutual rematch & ROLE SWAP
  useEffect(() => {
    if (amIReady && isOpponentReady) {
      const timer = setTimeout(() => {
        if (mode === "ONLINE") {
          setMyRole((prev) => (prev === "maker" ? "guesser" : "maker"));
        }
        resetGameLocally();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [amIReady, isOpponentReady, resetGameLocally, mode]);

  // Matchmaking
  useEffect(() => {
    if (mode !== "ONLINE" || isHub || supabaseMissing || !!gameId) return;

    const matchmakingChannel = supabase.channel("hangman-matchmaking");

    matchmakingChannel
      .on("broadcast", { event: "match" }, ({ payload }) => {
        if (payload.opponent === username && !gameId) {
          setGameId(payload.gameId);
          setMyRole("guesser");
          setOpponentName(payload.inviter);
          setIsSearching(false);
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        if (payload.username !== username && !gameId) {
          const newGameId = payload.channelId;
          setGameId(newGameId);
          setMyRole("maker");
          setOpponentName(payload.username);
          setIsSearching(false);

          matchmakingChannel.send({
            type: "broadcast",
            event: "match",
            payload: {
              gameId: newGameId,
              opponent: payload.username,
              inviter: username,
            },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && isSearching) {
          const channelId = `hangman-${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          matchmakingChannel.send({
            type: "broadcast",
            event: "search",
            payload: { username, channelId },
          });
        }
      });

    return () => {
      supabase.removeChannel(matchmakingChannel);
    };
  }, [mode, isHub, isSearching, gameId, supabaseMissing, username]);

  // Keyboard support for solo/online-guesser
  useEffect(() => {
    if (mode === "ONLINE" && myRole !== "guesser") return;
    if (mode === "ONLINE" && !isMakerReady) return;
    if (isHub) return;

    const handler = (e: KeyboardEvent) => {
      const key = e.key;
      if (!key.match(/^[a-z]$/)) return;

      e.preventDefault();
      addGuessedLetter(key);
    };

    document.addEventListener("keypress", handler);

    return () => {
      document.removeEventListener("keypress", handler);
    };
  }, [guessedLetters, addGuessedLetter, mode, myRole, isMakerReady, isHub]);

  if (isHub) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <div className="text-center space-y-4">
          <h1 className="text-5xl font-black bg-linear-to-r from-orange-400 to-red-600 bg-clip-text text-transparent italic tracking-tighter">
            HANGMAN
          </h1>
          <p className="text-gray-400 font-medium">Classic or PvP?</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md">
          <button
            onClick={() => {
              setMode("SOLO");
              setIsHub(false);
            }}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-nexus-cyan/50 hover:bg-white/10 transition-all text-left group"
          >
            <div className="text-nexus-cyan font-black text-xl mb-1">SOLO</div>
            <div className="text-gray-500 text-xs">
              Play against the machine
            </div>
          </button>

          <button
            onClick={() => {
              setMode("ONLINE");
              setIsSearching(true);
              setIsHub(false);
            }}
            disabled={isSearching || !user}
            className={`p-6 rounded-2xl border transition-all text-left group ${
              user
                ? "bg-white/5 border-white/10 hover:border-nexus-violet/50 hover:bg-white/10"
                : "bg-black/40 border-dashed border-white/5 opacity-50 cursor-not-allowed"
            }`}
          >
            <div className="text-nexus-violet font-black text-xl mb-1 flex items-center justify-between">
              PVP
              {isSearching && (
                <div className="h-2 w-2 rounded-full bg-nexus-violet animate-ping" />
              )}
            </div>
            <div className="text-gray-500 text-xs text-wrap">
              {user
                ? isSearching
                  ? "Searching for players..."
                  : "Maker vs Guesser"
                : "Login to Play PVP"}
            </div>
          </button>
        </div>

        <Link
          href="/"
          className="text-gray-500 hover:text-white transition-colors text-sm font-bold mt-4"
        >
          Return to Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 items-center max-w-4xl mx-auto w-full px-4">
      {/* Game Header */}
      <div className="w-full flex justify-between items-center">
        <button
          onClick={() => {
            setIsHub(true);
            setMode(null);
            setGameId(null);
            setIsSearching(false);
          }}
          className="flex items-center text-gray-500 hover:text-white transition-colors text-sm font-bold"
        >
          <svg
            className="w-4 h-4 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Leave Game
        </button>

        {mode === "ONLINE" ? (
          <div className="text-xs font-black text-nexus-violet bg-nexus-violet/10 px-4 py-1.5 rounded-full border border-nexus-violet/30 uppercase tracking-widest">
            Opponent: {opponentName || "Connecting..."}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[10px] font-black text-nexus-cyan uppercase tracking-widest bg-nexus-cyan/5 px-3 py-1.5 rounded-full border border-nexus-cyan/20">
            <div className="h-1.5 w-1.5 rounded-full bg-nexus-cyan animate-pulse" />
            {onlinePlayers} Playing Solo
          </div>
        )}
      </div>

      <div className="bg-nexus-dark/50 p-6 sm:p-10 rounded-3xl border border-white/5 flex flex-col items-center gap-8 w-full shadow-2xl relative overflow-hidden">
        {/* PvP Word Choice View for Maker */}
        {mode === "ONLINE" && myRole === "maker" && !isMakerReady && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl p-8 text-center animate-in zoom-in duration-300">
            <h3 className="text-2xl font-black text-white mb-6 uppercase tracking-tight">
              Choose your word
            </h3>
            <div className="w-full max-w-sm space-y-4">
              <input
                type="text"
                placeholder="Enter word..."
                value={customWord}
                onChange={(e) =>
                  setCustomWord(
                    e.target.value.replace(/[^a-zA-Z ]/g, "").toLowerCase()
                  )
                }
                className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 text-white font-bold focus:outline-none focus:border-nexus-violet transition-all uppercase tracking-widest"
              />
              <input
                type="text"
                placeholder="Category (e.g. Movies)"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 text-white/50 text-sm font-bold focus:outline-none focus:border-nexus-violet transition-all"
              />
              <button
                onClick={submitCustomWord}
                disabled={!customWord.trim()}
                className="w-full py-4 bg-linear-to-r from-nexus-violet to-nexus-blue rounded-xl font-black text-white hover:scale-105 transition-all disabled:opacity-50 shadow-lg"
              >
                READY TO PLAY
              </button>
            </div>
          </div>
        )}

        {/* Guesser Waiting for Maker */}
        {mode === "ONLINE" && myRole === "guesser" && !isMakerReady && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl p-8 text-center">
            <div className="relative mb-8">
              <div className="h-20 w-20 rounded-full border-4 border-nexus-violet/20 border-t-nexus-violet animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-nexus-violet font-black">
                ?
              </div>
            </div>
            <h3 className="text-xl font-black text-white mb-2 uppercase tracking-tight italic">
              Waiting for Maker
            </h3>
            <p className="text-gray-500 text-sm">
              Your opponent is choosing a word to stump you...
            </p>
          </div>
        )}

        {/* Victory/Defeat Overlays (Enhanced) */}
        <AnimatePresence>
          {(isWinner || isLoser) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/90 backdrop-blur-2xl p-8 text-center"
            >
              <div
                className={`text-5xl sm:text-7xl font-black mb-6 italic tracking-tighter ${
                  isWinner ? "text-green-500" : "text-red-500"
                }`}
              >
                {isWinner ? "VICTORY!" : "DEFEATED"}
              </div>

              <div className="mb-10 p-6 rounded-2xl bg-white/5 border border-white/5 w-full max-w-xs">
                <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.2em] mb-2">
                  The Word Was
                </p>
                <p className="text-3xl font-black text-white uppercase tracking-widest">
                  {currentWord.word}
                </p>
              </div>

              {/* Only allow reset if not waiting for opponent */}
              <button
                onClick={resetGame}
                disabled={amIReady}
                className={`px-10 py-4 bg-white text-black font-black rounded-2xl transition-all shadow-xl text-lg ${
                  amIReady
                    ? "opacity-50 cursor-wait"
                    : "hover:scale-110 active:scale-95"
                }`}
              >
                {amIReady ? "Waiting..." : "PLAY AGAIN"}
              </button>
              {amIReady && !isOpponentReady && (
                <p className="mt-4 text-nexus-cyan font-bold text-sm animate-pulse">
                  Ready! Waiting for {opponentName}...
                </p>
              )}
              {isOpponentReady && !amIReady && (
                <p className="mt-4 text-green-500 font-bold text-sm animate-pulse">
                  {opponentName} is ready for a rematch!
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Category Brackets */}
        <div className="flex gap-2 mb-4">
          <div className="px-4 py-1 rounded-full bg-nexus-cyan/10 border border-nexus-cyan/20 text-nexus-cyan text-[10px] font-black uppercase tracking-widest">
            {currentWord.category}
          </div>
        </div>

        {/* Drawing */}
        <div className="scale-90 sm:scale-100 mb-4 transition-transform duration-500">
          <HangmanDrawing numberOfGuesses={incorrectLetters.length} />
        </div>

        {isSearching ? (
          <div className="w-full h-[400px] flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-3xl gap-6 animate-in fade-in zoom-in duration-500">
            <div className="relative">
              <div className="h-24 w-24 border-4 border-nexus-violet/20 border-t-nexus-violet rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-12 w-12 bg-nexus-violet/20 rounded-full animate-pulse" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-black text-white italic tracking-tight uppercase">
                Searching for Players...
              </h3>
              <p className="text-gray-500 text-sm font-bold uppercase tracking-widest">
                Waiting for opponent to join
              </p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-nexus-violet/10 border border-nexus-violet/30 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-nexus-violet opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-nexus-violet"></span>
              </span>
              <span className="text-[10px] text-nexus-violet font-black uppercase tracking-tighter">
                {onlinePlayers} Players Online
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Hidden Word Display */}
            <WordDisplay
              reveal={isLoser}
              wordToGuess={currentWord.word}
              guessedLetters={guessedLetters}
            />

            {/* Maker Role Indicator */}
            {mode === "ONLINE" && myRole === "maker" && (
              <div className="mt-8 px-6 py-2 rounded-xl bg-nexus-violet/20 border border-nexus-violet/30 text-nexus-violet text-xs font-bold animate-pulse">
                YOU ARE THE MAKER • WATCH THEM GUESS
              </div>
            )}
          </>
        )}
      </div>

      {/* Keyboard - Only for Guesser or Solo */}
      <div
        className={`w-full transition-opacity duration-300 ${
          mode === "ONLINE" && myRole === "maker"
            ? "opacity-30 pointer-events-none"
            : "opacity-100"
        }`}
      >
        <Keyboard
          disabled={
            isWinner ||
            isLoser ||
            (mode === "ONLINE" && myRole === "maker") ||
            (mode === "ONLINE" && !isMakerReady)
          }
          activeLetters={guessedLetters.filter((letter) =>
            currentWord.word.includes(letter)
          )}
          inactiveLetters={incorrectLetters}
          addGuessedLetter={addGuessedLetter}
        />
      </div>
    </div>
  );
}
