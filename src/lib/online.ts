import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Online friend challenges over Supabase Realtime broadcast.
 * No tables, no accounts — ephemeral channels prefixed `cp-game-`.
 *
 * NOTE: temporarily rides the shared Supabase project's Realtime layer
 * (isolated by channel prefix, zero schema contact). Swap URL + key here
 * when Counterplay gets its own project.
 */

const SUPABASE_URL = "https://xydeixpjyfxgcbircnoh.supabase.co";
const SUPABASE_KEY = "sb_publishable_269Khu472OkLpwsO7chdrg_6VMmB3dp";

export type Role = "host" | "guest";

export type GameEvent =
  | { type: "start"; hostColor: "w" | "b" }
  | { type: "ack" }
  | { type: "move"; uci: string }
  | { type: "resign" }
  | { type: "rematch" };

export interface OnlineHandlers {
  onEvent: (e: GameEvent) => void;
  onOpponentPresence: (present: boolean) => void;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no lookalikes

export function newRoomCode(): string {
  let code = "";
  const rand = new Uint32Array(5);
  crypto.getRandomValues(rand);
  for (let i = 0; i < 5; i++) code += CODE_ALPHABET[rand[i] % CODE_ALPHABET.length];
  return code;
}

export class OnlineGame {
  readonly code: string;
  readonly role: Role;
  private client: SupabaseClient;
  private channel: RealtimeChannel;
  private handlers: OnlineHandlers;
  private disposed = false;

  private constructor(
    code: string,
    role: Role,
    client: SupabaseClient,
    channel: RealtimeChannel,
    handlers: OnlineHandlers,
  ) {
    this.code = code;
    this.role = role;
    this.client = client;
    this.channel = channel;
    this.handlers = handlers;
  }

  static async connect(code: string, role: Role, handlers: OnlineHandlers): Promise<OnlineGame> {
    const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false },
    });
    const channel = client.channel(`cp-game-${code}`, {
      config: {
        broadcast: { self: false },
        presence: { key: role },
      },
    });

    const game = new OnlineGame(code, role, client, channel, handlers);

    channel.on("broadcast", { event: "game" }, ({ payload }) => {
      handlers.onEvent(payload as GameEvent);
    });
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const other = role === "host" ? "guest" : "host";
      handlers.onOpponentPresence(Boolean(state[other]?.length));
    });

    await new Promise<void>((resolve, reject) => {
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ at: Date.now() });
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(new Error("Could not reach the game room. Check your connection."));
        }
      });
    });

    return game;
  }

  send(e: GameEvent): void {
    if (this.disposed) return;
    void this.channel.send({ type: "broadcast", event: "game", payload: e });
  }

  dispose(): void {
    this.disposed = true;
    void this.client.removeChannel(this.channel);
  }
}
