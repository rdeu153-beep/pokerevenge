import { DiscordAPIError, type User, type MessageCreateOptions } from "discord.js";

const missingResourceCodes = new Set([10003, 10007, 10008, 10011, 10013, 10026]);
const unavailableDmCode = 50007;

export async function fetchIfExists<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof DiscordAPIError && missingResourceCodes.has(Number(error.code))) return null;
    throw error;
  }
}

export async function sendDmIfPossible(user: User, options: string | MessageCreateOptions): Promise<boolean> {
  try {
    await user.send(typeof options === "string" ? { content: options } : options);
    return true;
  } catch (error) {
    if (error instanceof DiscordAPIError && Number(error.code) === unavailableDmCode) return false;
    throw error;
  }
}
