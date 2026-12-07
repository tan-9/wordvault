import { apiPost, apiGet } from "../client";

export const validateWord = async (word, roomId, token) => {
  return apiPost("/check_word", { word, roomId }, token);
};

export const getGameResults = async (roomId, token) => {
  return apiGet(`/game-results/${roomId}`, token);
};

export const createRoom = async (player) => {
  return apiPost("/create-room", { player });
};

export const joinRoom = async (roomId, player) => {
  return apiPost("/join-game-room", { roomId, player });
};
