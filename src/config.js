// Web address used in share links. Empty = use the address the game was opened from (the Android build sets VITE_PUBLIC_URL).
export const PUBLIC_URL = (import.meta.env || {}).VITE_PUBLIC_URL || '';
export const RELAY = 'wss://broker.hivemq.com:8884/mqtt';
export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
/** Phones can only play together when they move people the same way: raise this with every change to the rules or messages. */
export const VER = 9;
/** What people read on the first screen. VER only goes up when old and new phones can no longer play together. */
export const SHOWN = '9.2';
