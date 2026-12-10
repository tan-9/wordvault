import { useQuery } from "@tanstack/react-query";
import { getGameResults } from "../../api/services/wordvaultService";

export const useGameResult = (roomId, token, roundEndsAt) => {
  return useQuery({
    queryKey: ["game-results", roomId, roundEndsAt],
    queryFn: () => getGameResults(roomId, token),
    enabled: !!roomId && !!token,
    retry: (failureCount, error) => error.status !== 404 && failureCount < 3,
  });
};
